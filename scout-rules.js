"use strict";

const ScoutRules = (() => {
  const compass = ["N","E","S","W"];
  const offsets = {F:0,R:1,B:2,L:3};

  function validate(rule) {
    if (!rule || typeof rule !== "object" || Array.isArray(rule) || Reflect.ownKeys(rule).length !== 2
      || !Object.prototype.hasOwnProperty.call(rule,"order") || !Object.prototype.hasOwnProperty.call(rule,"memory"))
      throw Error("Invalid scout rule");
    const {order,memory} = rule;
    if (!["RFL","RLF","FRL","FLR","LRF","LFR"].includes(order)
      || !["none","fresh","least","stack"].includes(memory)) throw Error("Invalid scout rule");
    return Object.freeze({order,memory});
  }

  function exits(state,position,heading,order,counts) {
    const forward = compass.indexOf(heading), n = state.size, delta = [-n,1,n,-1];
    const choices = [];
    for (const relative of order+"B") {
      const index = (forward + offsets[relative]) % 4, bit = 1 << index;
      if ((state.known[position] & bit) && !(state.walls[position] & bit)) {
        choices.push({dir:compass[index],relative,visits:counts[position+delta[index]]});
      }
    }
    return choices;
  }

  function choose(choices,memory,stack) {
    if (memory === "stack") {
      const next = choices.find(c=>!c.visits);
      if (next) { stack.push(next.dir); return next.dir; }
      if (!stack.length) throw Error("No reachable scout goal");
      return compass[(compass.indexOf(stack.pop())+2)%4];
    }
    if (choices.length === 1 || memory === "none") return choices[0].dir;
    const onward = choices.filter(c=>c.relative !== "B");
    if (memory === "fresh") return (onward.find(c=>!c.visits) ?? onward[0]).dir;
    return onward.reduce((best,c)=>c.visits < best.visits ? c : best).dir;
  }

  function run(id,rule) {
    rule = validate(rule);
    const book = ScoutBook.create(id), stack = [], seen = new Map();
    const counts = new Uint16Array(book.state.size ** 2);
    let loopStart = null;
    while (!book.state.history.length) {
      const s = book.state, heading = s.heading ?? "N";
      // Visits only accumulate. Every new cell starts a different visited set.
      counts[s.position]++;
      if (rule.memory === "fresh" && counts[s.position] === 1) seen.clear();
      if (rule.memory === "none" || rule.memory === "fresh") {
        const key = s.position*4+compass.indexOf(heading);
        if (seen.has(key)) { loopStart = seen.get(key); break; }
        seen.set(key,book.actions.length);
      }
      const choices = exits(s,s.position,heading,rule.order,counts);
      ScoutBook.play(book,choose(choices,rule.memory,stack));
    }
    const s = book.state, result = s.history[0] ?? s;
    Object.freeze(book.actions);
    Object.freeze(book);
    return Object.freeze({id,rule,book,steps:result.path.length-1,turns:result.turns,seconds:s.used,
      visited:s.visited.filter(Boolean).length,reason:result.reason ?? "loop",loopStart});
  }

  function at(run,k) {
    if (!Number.isInteger(k) || k<0 || k>run.steps) throw RangeError("Invalid scout rule frame");
    const {book,rule} = run, end = k === run.steps;
    // A final unfinished move can exhaust the clock without adding a cell to the path.
    const state = ScoutBook.at(book,end ? book.actions.length : k);
    const path = state.history[0]?.path ?? state.path;
    const position = path.at(-1), heading = k ? book.actions[k-1] : "N";
    const counts = new Uint16Array(state.size ** 2);
    for (const p of path) counts[p]++;
    const choices = exits(state,position,heading,rule.order,counts);
    const action = end ? null : book.actions[k];
    const backtrack = rule.memory === "stack" && choices.some(c=>c.dir === action && c.visits>0);
    return {state,position,heading,path,choices,action,backtrack};
  }

  return Object.freeze({run,at});
})();

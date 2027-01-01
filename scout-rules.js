"use strict";

const ScoutRules = (() => {
  const compass = ["N","E","S","W"];
  const offsets = {F:0,R:1,B:2,L:3};
  const orders = Object.freeze(["RFL","RLF","FRL","FLR","LRF","LFR"]);
  const fields = (value,names) => !!value && typeof value==="object" && !Array.isArray(value)
    && Reflect.ownKeys(value).length===names.length
    && names.every(key=>Object.prototype.propertyIsEnumerable.call(value,key));

  function edit(source,change) {
    const plan = Scout.copy(source), n = plan.size;
    if (!fields(change,change?.kind==="wall" ? ["kind","cell","dir","closed"] : ["kind","cell"]))
      throw Error("Invalid scout edit");
    const {kind,cell,dir,closed} = change;
    if (!Number.isInteger(cell) || cell<0 || cell>=n*n) throw Error("Invalid scout cell");
    if (kind==="start" && !plan.goals.includes(cell)) plan.start = cell;
    else if (kind==="goal" && plan.start!==cell) plan.goals = [cell];
    else if (kind==="wall" && compass.includes(dir) && typeof closed==="boolean") {
      const i = compass.indexOf(dir), other = cell + [-n,1,n,-1][i];
      if (other<0 || other>=n*n || Math.abs(cell%n-other%n)>1) {
        if (!closed) throw Error("Cannot open the boundary");
        return plan;
      }
      const bit = 1<<i, reverse = 1<<((i+2)%4);
      plan.walls[cell] = closed ? plan.walls[cell]|bit : plan.walls[cell]&~bit;
      plan.walls[other] = closed ? plan.walls[other]|reverse : plan.walls[other]&~reverse;
    } else throw Error("Invalid scout edit");
    return plan;
  }

  function reachable(source) {
    const {size,start,goals,walls} = Scout.copy(source);
    const grid = {size,P:start,goalCells:new Set(goals),edgeWalls:walls,costs:Array(size*size).fill(1)};
    return Maze.Engine.search(grid,{algo:"bfs"}).found;
  }

  function validate(rule) {
    const conditional = fields(rule,["order","memory","conditions"]);
    if (!conditional && !fields(rule,["order","memory"])) throw Error("Invalid scout rule");
    const {order,memory} = rule;
    if (!orders.includes(order) || !["none","fresh","least","stack"].includes(memory))
      throw Error("Invalid scout rule");
    if (!conditional) return Object.freeze({order,memory});
    const list = rule.conditions;
    if (!Array.isArray(list) || list.length>8 || Reflect.ownKeys(list).length!==list.length+1)
      throw Error("Invalid scout conditions");
    const conditions = Array.from(list,c=>{
      if (!fields(c,["when","order"])) throw Error("Invalid scout condition");
      const {when,order} = c;
      if (!["right","left","front","cross","revisit","fresh"].includes(when) || !orders.includes(order))
        throw Error("Invalid scout condition");
      return Object.freeze({when,order});
    });
    return Object.freeze({order,memory,conditions:Object.freeze(conditions)});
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

  function decide(state,position,heading,rule,counts,end=false) {
    const choices = exits(state,position,heading,rule.order,counts);
    let condition = -1, order = rule.order;
    if (!end && rule.conditions?.length) {
      const paths = choices.filter(c=>c.relative!=="B");
      if (paths.length>=2) {
        const facts = {right:paths.some(c=>c.relative==="R"),left:paths.some(c=>c.relative==="L"),
          front:paths.some(c=>c.relative==="F"),cross:paths.length===3,
          revisit:counts[position]>1,fresh:paths.some(c=>!c.visits)};
        condition = rule.conditions.findIndex(c=>facts[c.when]);
        if (condition>=0) {
          order = rule.conditions[condition].order;
          const priority = order+"B";
          choices.sort((a,b)=>priority.indexOf(a.relative)-priority.indexOf(b.relative));
        }
      }
    }
    return {choices,condition,order};
  }

  function choose(choices,memory,stack) {
    if (!choices.length) return null;
    if (memory === "stack") {
      const next = choices.find(c=>!c.visits);
      if (next) { stack.push(next.dir); return next.dir; }
      if (!stack.length) return null;
      return compass[(compass.indexOf(stack.pop())+2)%4];
    }
    if (choices.length === 1 || memory === "none") return choices[0].dir;
    const onward = choices.filter(c=>c.relative !== "B");
    if (memory === "fresh") return (onward.find(c=>!c.visits) ?? onward[0]).dir;
    return onward.reduce((best,c)=>c.visits < best.visits ? c : best).dir;
  }

  function run(id,rule) {
    rule = validate(rule);
    if (typeof id!=="string") {
      id = Scout.copy(id);
      Object.freeze(id.walls);
      Object.freeze(id.goals);
      Object.freeze(id);
    }
    const book = ScoutBook.create(id), stack = [], seen = new Map();
    const counts = new Uint16Array(book.state.size ** 2);
    const revisits = rule.conditions?.some(c=>c.when==="revisit");
    const tracksVisits = rule.memory==="fresh" || revisits || rule.conditions?.some(c=>c.when==="fresh");
    let loopStart = null;
    while (!book.state.history.length) {
      const s = book.state, heading = s.heading ?? "N";
      // Visits only accumulate. Every new cell starts a different visited set.
      counts[s.position]++;
      if (tracksVisits && counts[s.position] === 1) seen.clear();
      if (rule.memory === "none" || rule.memory === "fresh") {
        const key = s.position*8+compass.indexOf(heading)*2+(revisits && counts[s.position]>1 ? 1 : 0);
        if (seen.has(key)) { loopStart = seen.get(key); break; }
        seen.set(key,book.actions.length);
      }
      const {choices} = decide(s,s.position,heading,rule,counts);
      const action = choose(choices,rule.memory,stack);
      if (!action) break;
      ScoutBook.play(book,action);
    }
    const s = book.state, result = s.history[0] ?? s;
    Object.freeze(book.actions);
    Object.freeze(book);
    return Object.freeze({id,rule,book,steps:result.path.length-1,turns:result.turns,seconds:s.used,
      visited:s.visited.filter(Boolean).length,reason:result.reason ?? (loopStart===null ? "blocked" : "loop"),loopStart});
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
    const {choices,condition,order} = decide(state,position,heading,rule,counts,end);
    const action = end ? null : book.actions[k];
    const backtrack = rule.memory === "stack" && choices.some(c=>c.dir === action && c.visits>0);
    return {state,position,heading,path,choices,action,backtrack,condition,order};
  }

  return Object.freeze({run,at,orders,blank:Scout.blank,copy:Scout.copy,edit,reachable});
})();

"use strict";

const Voyages = (() => {
  // 所有数值均为课堂设定。两项计时任务各自使用同一时刻作为零点。
  const plans = {
    fish: [
      { name:["西驿","West"], legs:[120,135,165,150], ready:345 },
      { name:["东驿","East"], legs:[120,165,195,150], ready:0 }
    ],
    ice: [
      { name:["薄层","Thin"], load:180, melt:5 },
      { name:["中层","Medium"], load:150, melt:3 },
      { name:["厚层","Thick"], load:115, melt:2 }
    ],
    tea: [
      { name:["近闸","Near"], sail:30, open:40, close:45 },
      { name:["远闸","Far"], sail:55, open:60, close:100 }
    ]
  };
  const limit = { fish:120, ice:30, tea:90 };
  const cycle = 720, lock = 10;
  const heat = [3, 2, 4, 3];
  function fish(plan, delay) {
    const [first, second, third, last] = plan.legs;
    const fork = delay + first;
    const arrival = fork + second;
    const leave = Math.max(arrival, plan.ready);
    const join = leave + third;
    return { trace:[delay, fork, arrival, leave, join, join + last], wait:leave - arrival, score:join + last };
  }
  function ice(plan, extra) {
    const trace = [plan.load];
    for (const [i, units] of heat.entries()) {
      const loss = (units + (i === 2 ? extra : 0)) * plan.melt;
      trace.push(Math.max(0, trace[trace.length - 1] - loss));
    }
    return { trace, loss:plan.load - trace[trace.length - 1], score:trace[trace.length - 1] };
  }
  function tea(plan, delay) {
    const arrival = delay + plan.sail;
    const period = Math.max(0, Math.ceil((arrival - plan.close) / cycle));
    const entry = Math.max(arrival, period * cycle + plan.open);
    return { trace:[delay, arrival, entry, entry + lock], wait:entry - arrival, score:entry + lock };
  }
  function maximum(id) {
    if (typeof id !== "string" || !Object.prototype.hasOwnProperty.call(limit, id))
      throw new RangeError("Invalid voyage conditions");
    return limit[id];
  }
  function compare(id, value) {
    if (!Number.isInteger(value) || value < 0 || value > maximum(id))
      throw new RangeError("Invalid voyage conditions");
    const run = { fish, ice, tea }[id];
    const rows = plans[id].map(plan => run(plan, value));
    const best = (id === "ice" ? Math.max : Math.min)(...rows.map(r => r.score));
    return { rows, winners:rows.flatMap((r, i) => r.score === best ? [i] : []) };
  }
  function ranges(id) {
    const groups = [], max = maximum(id);
    for (let v = 0; v <= max; v++) {
      const {winners} = compare(id, v);
      const last = groups[groups.length - 1];
      if (last && last.winners.join() === winners.join()) last.to = v;
      else groups.push({from:v, to:v, winners});
    }
    return groups;
  }
  return {plans, limit, heat, cycle, lock, compare, ranges};
})();

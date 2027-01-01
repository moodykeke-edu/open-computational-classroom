"use strict";

const VoyagesCapacity = (() => {
  // 两幅地理图共用此顺序。编号 3 是连接两条干线的单向转运段。
  const edges = ["SA","SB","AT","AB","BT"];
  const routes = [[0,2],[0,3,4],[1,4]];
  const max = 10;
  function check(value) {
    if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError("Invalid load or capacity");
  }
  function capacities(q) {
    check(q);
    return [6,4,4,5,q];
  }
  function measure(q, loads) {
    const cap = capacities(q);
    if (!Array.isArray(loads) || loads.length !== routes.length) throw new RangeError("Expected three route loads");
    const used = cap.map(() => 0);
    let total = 0;
    routes.forEach((route,i)=>{
      const load=loads[i];
      check(load);
      total+=load;
      for(const edge of route) used[edge]+=load;
    });
    const over=used.flatMap((amount,i)=>amount>cap[i] ? [i] : []);
    return {used,over,total};
  }
  function solve(q) {
    const cap = capacities(q);
    const limits = routes.map(r => Math.min(...r.map(i=>cap[i])));
    const single = Math.max(...limits);
    const winners = limits.flatMap((n,i)=>n===single ? [i] : []);
    // 固定转运量后，两条直运线路互不抢占余下的容量，各取能通过的最大值。
    const trials = [];
    for (let transfer=0; transfer<=limits[1]; transfer++) {
      const land = Math.min(cap[0]-transfer,cap[2]);
      const water = Math.min(cap[1],cap[4]-transfer);
      trials.push({loads:[land,transfer,water], total:land+transfer+water});
    }
    const split = Math.max(...trials.map(row=>row.total));
    const example = trials.find(row=>row.total===split).loads;
    return {single,split,winners,example,limits,trials};
  }
  return {edges,routes,max,capacities,measure,solve};
})();

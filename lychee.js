"use strict";

const Lychee = (() => {
  // 示意图中的位置只供绘图。各段模拟小时含换马、转运等停留，不能从图上量取里程。
  const places = {
    fu: ["涪州", "Fuzhou", 151, 584],
    dian: ["垫江", "Dianjiang", 130, 506],
    liang: ["梁山", "Liangshan", 194, 449],
    xin: ["新宁", "Xinning", 217, 385],
    tong: ["通州", "Tongzhou", 158, 322],
    wan: ["万州", "Wanzhou", 362, 449],
    kai: ["开州", "Kaizhou", 332, 369],
    xi: ["西乡", "Xixiang", 222, 194],
    zi: ["子午谷", "Ziwu Pass", 338, 119],
    capital: ["长安", "Chang’an", 391, 51],
    jiang: ["江陵", "Jiangling", 809, 513],
    xiang: ["襄阳", "Xiangyang", 775, 275],
    wu: ["武关", "Wu Pass", 602, 136]
  };
  const routes = [
    { title: ["垫江陆路", "Dianjiang road"], path: ["fu","dian","liang","xin","tong","xi","zi","capital"] },
    { title: ["万州转陆", "Wanzhou transfer"], path: ["fu","wan","kai","tong","xi","zi","capital"] },
    { title: ["江陵绕行", "Jiangling bypass"], path: ["fu","wan","jiang","xiang","wu","capital"] }
  ];
  const legs = [
    ["fu","dian",8], ["dian","liang",5], ["liang","xin",4], ["xin","tong",6],
    ["fu","wan",7,"boat"], ["wan","kai",11], ["kai","tong",11],
    ["tong","xi",17,"ridge"], ["xi","zi",18,"ridge"], ["zi","capital",6],
    ["wan","jiang",28,"boat"], ["jiang","xiang",16], ["xiang","wu",22,"ridge"], ["wu","capital",12]
  ];
  const start = "fu", end = "capital";
  function network({ mud = 0, pass = false, gorge = false } = {}) {
    if (!Number.isInteger(mud) || mud < 0 || mud > 12 || typeof pass !== "boolean" || typeof gorge !== "boolean")
      throw Error("Invalid route conditions");
    const edges = legs.map(([from,to,base,kind="road"]) => {
      const closed = (to === "zi" && pass) || (to === "jiang" && gorge);
      const hours = base + (to === "liang" ? mud : 0);
      return {from, to, kind, base, hours, closed};
    });
    const options = id => edges.filter(e => e.from === id && !e.closed);
    const graph = {P:start, B:end, neighbors:id => options(id).map(e => [e.to,e.hours])};
    function measure(path) {
      if (!Array.isArray(path) || path[0] !== start) throw Error("Invalid origin");
      let hours = 0;
      const trip = [];
      for (let i=1; i<path.length; i++) {
        const leg = edges.find(e => e.from === path[i-1] && e.to === path[i]);
        if (!leg) throw Error("Invalid leg");
        if (leg.closed) return {hours, trip, closed:leg, arrived:false};
        hours += leg.hours;
        trip.push(leg);
      }
      return {hours, trip, closed:null, arrived:path.at(-1) === end};
    }
    function compare() {
      const local = [start];
      while (options(local.at(-1)).length) {
        const cheapest = options(local.at(-1)).reduce((a,b) => a.hours <= b.hours ? a : b);
        local.push(cheapest.to);
      }
      const bfs = Maze.Engine.searchGraph(graph,{algo:"bfs"});
      const best = Maze.Engine.searchGraph(graph,{algo:"dijkstra",record:true});
      return {local,bfs,best};
    }
    return {edges,options,graph,measure,compare};
  }
  return {places, routes, start, end, network};
})();

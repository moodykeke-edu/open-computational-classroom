"use strict";

const AtlasModel = (() => {
  const limits = { stops: 32, roads: 90, lines: 24, samples: 600 };
  const blank = id => ({
    version: "occ-atlas-1", id, ink: [], stops: [0, 1], extra: [], roads: [], prediction: "", note: ""
  });
  const example = scene => ({
    ...blank(scene.id), stops: scene.points.map((_, i) => i),
    roads: scene.roads.map(({from, to, cost}) => ({from, to, cost, closed: false}))
  });
  const integer = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const pair = p => Array.isArray(p) && p.length === 2 && integer(p[0], 920) && integer(p[1], 650);
  const edge = (roads, a, b) => roads.find(r => r.from === a && r.to === b);
  function point(scene, book, i) {
    if (i < scene.points.length) return scene.points[i];
    const j = i - scene.points.length;
    const [x, y] = book.extra[j];
    return {x, y, name: ["自选点 " + (j+1), "Stop " + (j+1)]};
  }

  function restore(data) {
    const check = ok => { if (!ok) throw Error("Invalid route sketch"); };
    check(data?.version === "occ-atlas-1");
    const scene = AtlasScenes.get(data.id);
    const book = blank(scene.id);
    for (const key of ["prediction", "note"]) {
      check(typeof data[key] === "string" && data[key].length <= (key === "note" ? 480 : 160));
      book[key] = data[key];
    }
    const {ink, extra, stops, roads} = data;
    check(Array.isArray(ink) && ink.length <= limits.lines);
    book.ink = ink.map(line => {
      check(Array.isArray(line) && line.length >= 2 && line.length <= limits.samples && line.every(pair));
      return line.map(p => p.slice());
    });
    check(Array.isArray(extra) && extra.length + scene.points.length <= limits.stops && extra.every(pair));
    book.extra = extra.map(p => p.slice());
    const n = scene.points.length + extra.length;
    check(Array.isArray(stops) && stops.length <= n && stops[0] === 0 && stops[1] === 1
      && new Set(stops).size === stops.length && stops.every(i => integer(i, n-1))
      && extra.every((_, j) => stops.includes(j + scene.points.length)));
    book.stops = stops.slice();
    check(Array.isArray(roads) && roads.length <= limits.roads);
    for (const r of roads) {
      check(r && stops.includes(r.from) && stops.includes(r.to) && r.from !== r.to
        && !edge(book.roads, r.from, r.to) && integer(r.cost, 99) && r.cost > 0 && typeof r.closed === "boolean");
      book.roads.push({from:r.from, to:r.to, cost:r.cost, closed:r.closed});
    }
    return book;
  }

  function remove(scene, book, i) {
    if (i < 2 || !book.stops.includes(i)) return;
    book.stops = book.stops.filter(k => k !== i);
    book.roads = book.roads.filter(r => r.from !== i && r.to !== i);
    if (i >= scene.points.length) {
      book.extra.splice(i-scene.points.length, 1);
      const shift = k => k > i ? k-1 : k;
      book.stops = book.stops.map(shift);
      for (const r of book.roads) { r.from = shift(r.from); r.to = shift(r.to); }
    }
  }

  // 逐段投影，稀疏的触屏采样也能识别笔画中间经过的地标。
  function trace(scene, book, line) {
    const order = [];
    for (let j = 1; j < line.length; j++) {
      const [x, y] = line[j-1], dx = line[j][0]-x, dy = line[j][1]-y;
      const hits = [];
      for (let i = 0; i < scene.points.length + book.extra.length; i++) {
        const p = point(scene, book, i);
        if (j > 1 && Math.hypot(p.x-x, p.y-y) <= 28) continue;
        const t = Math.min(1, Math.max(0, ((p.x-x)*dx + (p.y-y)*dy) / (dx*dx + dy*dy || 1)));
        if (Math.hypot(p.x-x-t*dx, p.y-y-t*dy) <= 28) hits.push({i, t});
      }
      hits.sort((a,b) => a.t-b.t).forEach(({i}) => {
        if (order[order.length-1] !== i) order.push(i);
      });
    }
    return order;
  }

  function solve(book) {
    const graph = {P:0, B:1, neighbors: u => book.roads
      .filter(r => !r.closed && r.from === u).map(r => [r.to, r.cost])};
    return ["bfs","dijkstra"].map(algo => Maze.Engine.searchGraph(graph, {algo, record:true}));
  }
  function compare(scene, book) {
    const missing = scene.roads.filter(r => !edge(book.roads, r.from, r.to));
    const added = book.roads.filter(r => !edge(scene.roads, r.from, r.to));
    const changed = book.roads.filter(r => {
      const ref = edge(scene.roads, r.from, r.to);
      return ref && (ref.cost !== r.cost || r.closed);
    });
    return {missing, added, changed};
  }
  return {limits, blank, example, restore, point, edge, remove, trace, solve, compare};
})();

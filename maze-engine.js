/**
 * [INPUT]: 零外部依赖，纯标准 JavaScript 数学与图搜索内核
 * [OUTPUT]: 对外提供全局常量 Maze（经典 5×5 API + 统一网格搜索内核 Maze.Engine + 地图任务/电子鼠运动学引擎）
 * [POS]: 单元一三课（maze-lab.html 与 mission.html）及自动化测试的唯一共享数学与搜索真相源
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

const Maze = (() => {
  // A. 经典 5×5 网格
  const P = 21, A = 0, B = 14;
  const ids = Array.from({ length: 25 }, (_, i) => i);
  const labels = { [P]: "P", [A]: "A", [B]: "B" };
  const maps = {
    line: [], grid: [], left: [16, 17, 18, 19], right: [15, 16, 17, 18],
    ring: [6, 7, 8, 11, 12, 13, 16, 17, 18], sealed: [15, 16, 17, 18, 19]
  };

  function entry(hash, lesson = null) {
    const east = hash === "#trial-right";
    const direct = lesson === "2" || hash === "#trial-left" || east;
    return {
      version: "occ-maze-1", lesson: direct ? "search" : "distance",
      map: direct ? "ring" : "line", walls: direct ? maps.ring.slice() : [],
      east, guess: null, revealed: false, shade: false, tick: 0
    };
  }

  const x = i => i % 5;
  const y = i => Math.floor(i / 5);
  const coord = i => "(" + x(i) + ", " + y(i) + ")";
  const squared = (p, q) => (x(p) - x(q)) ** 2 + (y(p) - y(q)) ** 2;
  const winner = (a, b) => a === b ? (a === Infinity ? "none" : "tie") : a < b ? "A" : "B";

  function neighbors(i, walls, east = false) {
    const west = x(i) > 0 ? i - 1 : -1, right = x(i) < 4 ? i + 1 : -1;
    return [east ? right : west, i - 5, east ? west : right, i + 5]
      .filter(j => j >= 0 && j < 25 && !walls.has(j));
  }

  function pathTo(parent, i) {
    const path = [];
    let j = i;
    while (j !== undefined) { path.push(j); j = parent.get(j); }
    return path.reverse();
  }

  function breadth(walls, east = false, start = P, target = B) {
    const queue = [start], depth = new Map([[start, 0]]), parent = new Map(), frames = [];
    if (target !== null) frames.push({ action: "ready", front: [start], depth: new Map(depth), path: [] });
    while (true) {
      const i = queue.shift();
      if (i === undefined) break;
      if (i !== target) {
        const distance = depth.get(i);
        if (distance === undefined) throw Error("Missing distance for queued point");
        for (const j of neighbors(i, walls, east)) {
          if (depth.has(j)) continue;
          depth.set(j, distance + 1);
          parent.set(j, i);
          queue.push(j);
        }
      }
      if (target === null) continue;
      const action = i === target ? "found" : queue.length ? "visit" : "blocked";
      frames.push({ action, i, front: queue.slice(), depth: new Map(depth), path: action === "blocked" ? [] : pathTo(parent, i) });
      if (i === target) break;
    }
    return { frames, depth, parent };
  }

  function depthFirst(walls, east = false) {
    const stack = [], depth = new Map();
    const frames = [{ action: "ready", front: [], depth: new Map(), path: [] }];
    do {
      const top = stack.at(-1);
      const i = top === undefined ? P : neighbors(top, walls, east).find(j => !depth.has(j));
      let action, point;
      if (i === undefined) {
        point = stack.pop();
        action = stack.length ? "back" : "blocked";
      } else {
        point = i;
        depth.set(i, stack.length);
        stack.push(i);
        action = i === B ? "found" : "visit";
      }
      frames.push({ action, i: point, front: stack.slice(), depth: new Map(depth), path: stack.slice() });
      if (action === "found") break;
    } while (stack.length);
    return frames;
  }

  function compare(walls, east = false) {
    const bfs = breadth(walls, east).frames, dfs = depthFirst(walls, east);
    return { bfs, dfs, last: Math.max(bfs.length, dfs.length) - 1 };
  }

  function measure(walls, line = false) {
    const toA = breadth(walls, false, A, null), toB = breadth(walls, false, B, null);
    const a = i => line ? squared(i, A) : toA.depth.get(i) ?? Infinity;
    const b = i => line ? squared(i, B) : toB.depth.get(i) ?? Infinity;
    const route = station => line ? [P, station] : pathTo(station === A ? toA.parent : toB.parent, P);
    return {
      a: line ? Math.sqrt(a(P)) : a(P), b: line ? Math.sqrt(b(P)) : b(P),
      aPath: a(P) === Infinity ? [] : route(A), bPath: b(P) === Infinity ? [] : route(B),
      colors: ids.map(i => winner(a(i), b(i))), winner: winner(a(P), b(P))
    };
  }

  function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function validWalls(value) {
    if (!Array.isArray(value) || value.length > 22) return false;
    for (const i of value) {
      if (typeof i !== "number" || !ids.includes(i) || Object.hasOwn(labels, i)) return false;
    }
    return new Set(value).size === value.length;
  }

  function restore(record) {
    if (!isRecord(record) || record.version !== "occ-maze-1"
      || typeof record.map !== "string" || !Object.hasOwn(maps, record.map)
      || (record.lesson !== "distance" && record.lesson !== "search")
      || (record.guess !== null && record.guess !== "A" && record.guess !== "B" && record.guess !== "tie" && record.guess !== "none")
      || typeof record.east !== "boolean" || typeof record.shade !== "boolean" || typeof record.revealed !== "boolean"
      || !validWalls(record.walls)
      || (record.map === "line" && record.walls.length)
      || typeof record.tick !== "number" || !Number.isInteger(record.tick) || record.tick < 0
      || record.tick > compare(new Set(record.walls), record.east).last) throw Error("Invalid OCC map");
    return {
      version: "occ-maze-1", map: record.map, lesson: record.lesson, walls: record.walls.slice(),
      guess: record.guess, east: record.east, shade: record.shade, revealed: record.revealed, tick: record.tick
    };
  }

  const mutable = ids.filter(i => !Object.hasOwn(labels, i)).sort((a, b) => Math.abs(y(a) - 3) - Math.abs(y(b) - 3));
  function wallTrial(initial, round) {
    const n = BigInt.asUintN(mutable.length, round);
    const mask = n ^ (n >> 1n);
    const prior = BigInt.asUintN(mutable.length, round - 1n);
    const delta = mask ^ (prior ^ (prior >> 1n));
    const flip = mutable[31 - Math.clz32(Number(delta))];
    const walls = mutable.filter((cell, bit) => initial.includes(cell) !== Boolean(mask & (1n << BigInt(bit))));
    return { walls, flip };
  }

  // B. 共享网格与搜索内核
  const Engine = (() => {
    const idx = (n, cx, cy) => cy * n + cx;
    const gx = (n, i) => i % n;
    const gy = (n, i) => Math.floor(i / n);
    const gcoord = (n, i) => "(" + gx(n, i) + ", " + gy(n, i) + ")";
    const d2sq = (n, u, v) => (gx(n, u) - gx(n, v)) ** 2 + (gy(n, u) - gy(n, v)) ** 2;

    function heuristic(n, u, v, kind) {
      if (kind === "0") return 0;
      const dx = Math.abs(gx(n, u) - gx(n, v)), dy = Math.abs(gy(n, u) - gy(n, v));
      if (kind === "L1") return dx + dy;
      if (kind === "Linf") return Math.max(dx, dy);
      return Math.hypot(dx, dy);
    }

    const DIRS4 = [[1, 0], [0, -1], [-1, 0], [0, 1]];
    const DIRS8 = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]];
    const wallBit = (dx, dy) => dx === 1 ? 2 : dx === -1 ? 8 : dy === 1 ? 4 : 1;

    function nbrs(grid, i, blocked = -1) {
      const n = grid.size, cx = gx(n, i), cy = gy(n, i), dirs = grid.diag ? DIRS8 : DIRS4, out = [];
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || nx >= n || ny < 0 || ny >= n) continue;
        if (grid.edgeWalls && (grid.edgeWalls[i] & wallBit(dx,dy))) continue;
        const j = ny * n + nx;
        if (j === blocked || grid.costs[j] === 0) continue;
        out.push(j);
      }
      return out;
    }

    function rebuild(parent, end) {
      const p = [];
      for (let u = end; u !== undefined; u = parent.get(u)) p.push(u);
      return p.reverse();
    }

    function pathCost(grid, path) {
      let c = 0;
      for (let k = 1; k < path.length; k++) c += grid.costs[path[k]];
      return c;
    }

    /** 统一搜索：支持 bfs / dfs / dijkstra / astar，输出 closed/open 与逐拍帧 */
    function search(grid, opts = {}) {
      const { algo = "dijkstra", h = "0", w = 1, start = grid.P, target = grid.B, record = false, sample = 1 } = opts;
      const n = grid.size, total = n * n, parent = new Map(), frames = [];
      const stride = Math.max(1, Math.floor(sample));
      let stepTick = 0, candidateChecks = 0, peakFrontier = 0;
      const pushFrame = (current, open, closed, force = false) => {
        if (!record) return;
        if (stepTick++ % stride !== 0 && !force) return;
        const path = current < 0 ? [] : algo === "dfs" ? open.slice() : rebuild(parent, current);
        frames.push({ current, open: [...open], closed: new Set(closed), path });
      };
      const finishTrace = closed => {
        if (record && frames.at(-1).closed.size !== closed.size) pushFrame(-1, [], closed, true);
      };

      if (algo === "bfs") {
        const dist = new Map([[start, 0]]), q = [start], closed = new Set();
        pushFrame(start, q, closed, true);
        let found = false, end = target;
        while (q.length) {
          if (opts.stats) {
            candidateChecks++;
            peakFrontier = Math.max(peakFrontier, q.length);
          }
          const u = q.shift();
          closed.add(u);
          if (grid.goalCells ? grid.goalCells.has(u) : u === target) {
            end = u;
            found = true;
            pushFrame(u, q, closed, true);
            break;
          }
          for (const v of nbrs(grid, u)) {
            if (dist.has(v)) continue;
            dist.set(v, dist.get(u) + 1);
            parent.set(v, u);
            q.push(v);
          }
          pushFrame(u, q, closed);
        }
        if (!found) finishTrace(closed);
        const path = found ? rebuild(parent, end) : [];
        const result = { algo, found, path, steps: found ? path.length - 1 : Infinity, cost: found ? pathCost(grid, path) : Infinity, expanded: closed.size, closed, open: new Set(q), g: dist, frames };
        if (opts.stats) result.stats = { candidateChecks, peakFrontier, bufferBytes: 0 };
        return result;
      }

      if (algo === "dfs") {
        const seen = new Set([start]), stack = [start], closed = new Set();
        let found = false;
        pushFrame(start, stack, closed, true);
        while (stack.length) {
          const u = stack[stack.length - 1];
          closed.add(u);
          if (u === target) {
            found = true;
            pushFrame(u, stack, closed, true);
            break;
          }
          const next = nbrs(grid, u).find(v => !seen.has(v));
          if (next !== undefined) {
            seen.add(next);
            parent.set(next, u);
            stack.push(next);
            pushFrame(next, stack, closed);
          } else {
            stack.pop();
            pushFrame(u, stack, closed);
          }
        }
        if (!found) finishTrace(closed);
        const path = found ? stack.slice() : [];
        return { algo, found, path, steps: found ? path.length - 1 : Infinity, cost: found ? pathCost(grid, path) : Infinity, expanded: closed.size, closed, open: new Set(stack), g: new Map(), frames };
      }

      // 最佳优先统一内核：Dijkstra 即 h='0', w=0；A* 即 f = g + w·h
      const g = new Float64Array(total).fill(Infinity);
      const closed = new Set();
      const hKind = algo === "dijkstra" ? "0" : h, weight = algo === "dijkstra" ? 0 : w;
      g[start] = 0;
      const open = new Set([start]);
      const gMap = () => { const m = new Map(); for (let i = 0; i < total; i++) if (g[i] < Infinity) m.set(i, g[i]); return m; };
      const estimates = new Float64Array(total), abs = Math.abs;
      if (hKind !== "0") for (let u = 0; u < total; u++) estimates[u] = heuristic(n, u, target, hKind);
      pushFrame(start, open, closed, true);
      let found = false;
      while (open.size) {
        if (opts.stats) {
          candidateChecks += open.size;
          peakFrontier = Math.max(peakFrontier, open.size);
        }
        let best = -1, bf = Infinity, bh = Infinity;
        for (const u of open) {
          const hv = estimates[u], f = g[u] + weight * hv;
          if (f < bf - 1e-9 || (abs(f - bf) <= 1e-9 && (hv < bh - 1e-9 || (abs(hv - bh) <= 1e-9 && u < best)))) {
            bf = f; bh = hv; best = u;
          }
        }
        open.delete(best);
        closed.add(best);
        if (best === target) {
          found = true;
          pushFrame(best, open, closed, true);
          break;
        }
        for (const v of nbrs(grid, best)) {
          if (closed.has(v)) continue;
          const cand = g[best] + grid.costs[v];
          if (cand < g[v] - 1e-9) {
            g[v] = cand;
            parent.set(v, best);
            open.add(v);
          }
        }
        pushFrame(best, open, closed);
      }
      if (!found) finishTrace(closed);
      const path = found ? rebuild(parent, target) : [];
      const result = { algo, found, path, steps: found ? path.length - 1 : Infinity, cost: found ? g[target] : Infinity, expanded: closed.size, closed, open, g: gMap(), frames };
      if (opts.stats) result.stats = { candidateChecks, peakFrontier, bufferBytes: g.byteLength + estimates.byteLength };
      return result;
    }

    function costMap(grid, source, reverseEntry = false) {
      const n = grid.size, total = n * n, dist = new Float64Array(total).fill(Infinity);
      if (grid.costs[source] === 0) return dist;
      dist[source] = 0;
      const open = new Set([source]);
      while (open.size) {
        let u = -1, best = Infinity;
        for (const k of open) if (dist[k] < best) { best = dist[k]; u = k; }
        open.delete(u);
        for (const v of nbrs(grid, u)) {
          const step = reverseEntry ? grid.costs[u] : grid.costs[v];
          const cand = dist[u] + step;
          if (cand < dist[v]) { dist[v] = cand; open.add(v); }
        }
      }
      return dist;
    }

    function cutVertices(grid, start, target) {
      const base = search(grid, { algo: "bfs", start, target });
      if (!base.found || base.path.length <= 2) return [];
      const cuts = [];
      for (let k = 1; k < base.path.length - 1; k++) {
        const cand = base.path[k];
        const seen = new Set([start]), q = [start];
        let reaches = false;
        while (q.length) {
          const u = q.shift();
          if (u === target) { reaches = true; break; }
          for (const v of nbrs(grid, u, cand)) {
            if (!seen.has(v)) { seen.add(v); q.push(v); }
          }
        }
        if (!reaches) cuts.push(cand);
      }
      return cuts;
    }

    function threeRulers(size, p, a, b) {
      const out = {};
      for (const k of ["L2", "L1", "Linf"]) {
        const da = k === "L2" ? d2sq(size, p, a) : heuristic(size, p, a, k);
        const db = k === "L2" ? d2sq(size, p, b) : heuristic(size, p, b, k);
        out[k] = { a: k === "L2" ? Math.sqrt(da) : da, b: k === "L2" ? Math.sqrt(db) : db, winner: winner(da, db) };
      }
      return out;
    }

    function makeGrid(size, pXY, aXY, bXY, opts = {}) {
      const costs = new Array(size * size).fill(1);
      for (const [cx, cy] of opts.walls || []) costs[idx(size, cx, cy)] = 0;
      for (const [cx, cy] of opts.mud || []) costs[idx(size, cx, cy)] = 3;
      for (const [cx, cy] of opts.hill || []) costs[idx(size, cx, cy)] = 5;
      const g = { size, P: idx(size, ...pXY), A: idx(size, ...aXY), B: idx(size, ...bXY), diag: Boolean(opts.diag), costs };
      g.costs[g.P] = 1; g.costs[g.A] = 1; g.costs[g.B] = 1;
      return g;
    }

    // C. 地图模型、逐帧轨迹与电子鼠运动学
    const trialSizes = Object.freeze([9, 17, 27, 45, 81]);
    function trialGrid(size, density, seed) {
      if (!trialSizes.includes(size)) throw RangeError("Invalid trial size");
      if (!Number.isInteger(density) || density < 0 || density > 60) throw RangeError("Invalid trial density");
      if (!Number.isInteger(seed) || seed < 1 || seed > 999999) throw RangeError("Invalid trial seed");
      const grid = makeGrid(size, [0, 0], [0, 0], [size - 1, size - 1]);
      // 按坐标独立取样，扩图时原有格子的随机值不变。仅跳过起终点。
      for (let i = 1; i < grid.B; i++) {
        let v = seed ^ Math.imul(gx(size, i) + 1, 0x9e3779b1) ^ Math.imul(gy(size, i) + 1, 0x85ebca6b);
        v = Math.imul(v ^ (v >>> 16), 0x7feb352d);
        v = Math.imul(v ^ (v >>> 15), 0x846ca68b);
        if (((v ^ (v >>> 16)) >>> 0) % 100 < density) grid.costs[i] = 0;
      }
      return grid;
    }

    function trialSample(size, density, seed, h) {
      if (!["L1", "L2", "Linf", "0"].includes(h)) throw RangeError("Invalid trial heuristic");
      const grid = trialGrid(size, density, seed);
      const run = algo => search(grid, { algo, h, w: 1, stats: true });
      const d = run("dijkstra"), a = run("astar");
      if (d.found !== a.found || d.cost !== a.cost) throw Error("Trial search results disagree");
      const counts = ({ expanded, stats: { candidateChecks, peakFrontier } }) => ({ expanded, candidateChecks, peakFrontier });
      const walls = grid.costs.reduce((n, cost) => n + (cost === 0 ? 1 : 0), 0);
      return { size, seed, walls, reachable: d.found, cost: d.found ? d.cost : null, dijkstra: counts(d), astar: counts(a) };
    }

    function cityRegion(size) {
      if (![9, 27, 81].includes(size)) throw Error("Invalid city region size");
      if (size === 9) return { ...presets.l3Toll(), river: new Set() };
      const offset = size / 3, inner = cityRegion(offset), mid = (size - 1) / 2;
      const margin = size === 27 ? 1 : 2;
      const grid = makeGrid(size, [margin, mid], [margin, 0], [size - 1 - margin, mid]);
      grid.river = new Set();
      const hubs = size === 27 ? [[-6, -3, 3], [7, -2, 3], [9, 7, 2], [-10, 9, 1]]
        : [[-22, 4, 5], [-31, -8, 4], [16, -3, 6], [29, -7, 5], [18, 15, 3], [-30, 26, 4], [5, -25, 5]];
      for (let y = -mid; y <= mid; y++) {
        const bank = -9 + Math.round(1.6 * Math.sin(y / 3));
        const west = -27 + Math.round(2.6 * Math.sin(y / 4));
        const east = 21 + Math.round(3.2 * Math.cos(y / 5));
        for (let x = -mid; x <= mid; x++) {
          const id = idx(size, x + mid, y + mid), cx = x + mid - offset, cy = y + mid - offset;
          if (cx >= 0 && cx < offset && cy >= 0 && cy < offset) {
            const old = idx(offset, cx, cy);
            grid.costs[id] = inner.costs[old];
            if (inner.river.has(old)) grid.river.add(id);
          } else if (x === bank || x === bank + 1) {
            grid.river.add(id);
            grid.costs[id] = [-23, -3, 7, 24].includes(y) ? 1 : 0;
          } else if ((Math.abs(x - west) <= 1 && ![-19, 5, 26].includes(y)) ||
                     (Math.abs(x - east) <= 2 && ![-24, -2, 15].includes(y))) {
            grid.costs[id] = 0;
          } else for (const [hx, hy, radius] of hubs) {
            const d = Math.hypot(x - hx, y - hy);
            if (d <= radius) grid.costs[id] = d <= radius / 2 ? 5 : 3;
          }
        }
      }
      return grid;
    }
    function missionGrid(plan, size, diag = false) {
      if (![9, 27, 45].includes(size) || !isRecord(plan)) throw Error("Invalid mission grid");
      const { start, end, terrain } = plan;
      const validCoord = k => Number.isInteger(k) && k >= 0 && k < 9;
      const validPoint = p => Array.isArray(p) && p.length === 2 && validCoord(p[0]) && validCoord(p[1]);
      if (!validPoint(start) || !validPoint(end) || !Array.isArray(terrain) || terrain.length !== 81) throw Error("Invalid mission plan");
      for (const cost of terrain) if (![0, 1, 3, 5].includes(cost)) throw Error("Invalid mission terrain");
      const from = idx(9, ...start), to = idx(9, ...end);
      if (from === to || terrain[from] !== 1 || terrain[to] !== 1) throw Error("Invalid mission endpoints");
      const scale = size / 9;
      const center = point => point.map(c => c * scale + (scale - 1) / 2);
      const p = center(start);
      const grid = makeGrid(size, p, p, center(end), { diag });
      for (let cy = 0; cy < size; cy++) {
        for (let cx = 0; cx < size; cx++) {
          grid.costs[idx(size, cx, cy)] = terrain[idx(9, Math.floor(cx / scale), Math.floor(cy / scale))];
        }
      }
      return grid;
    }

    function compareMission(plan, size, opts = {}) {
      const { h = "L1", w = 1, diag = false } = opts;
      const grid = missionGrid(plan, size, diag);
      const rows = ["bfs", "dfs", "dijkstra", "astar"].map(algo => {
        const { found, steps, cost, expanded, path, closed, open } = search(grid, { algo, h, w });
        return { algo, found, steps, cost, expanded, path, closed, open };
      });
      return { grid, rows };
    }

    function traceMission(plan, size, algo, opts = {}) {
      const { h = "L1", w = 1, diag = false } = opts;
      const grid = missionGrid(plan, size, diag);
      const sample = size === 9 ? 1 : size === 27 ? 6 : 18;
      return search(grid, { algo, h, w, record: true, sample });
    }

    function missionPlan(key) {
      if (key === "city") {
        const { size, P: start, B: end, costs } = presets.l3Toll();
        const pt = i => [gx(size, i), gy(size, i)];
        return { start: pt(start), end: pt(end), terrain: costs.slice() };
      }
      if (key === "tower") {
        const terrain = Array.from({ length: 81 }, (_, i) => {
          const cx = gx(9, i), cy = gy(9, i);
          if (cx === 4 && cy !== 3 && cy !== 7) return 0;
          const range = Math.hypot(cx - 4, cy - 2);
          return range < 1.6 ? 5 : range < 2.4 ? 3 : 1;
        });
        return { start: [1, 2], end: [7, 4], terrain };
      }
      if (key === "palace") {
        const terrain = Array.from({ length: 81 }, (_, i) => {
          const cx = gx(9, i), cy = gy(9, i);
          if (cx > 0 && cx < 8 && cy > 0 && cy < 8) return 0;
          return cy === 0 && cx >= 3 && cx <= 5 ? 5 : 1;
        });
        return { start: [0, 3], end: [8, 3], terrain };
      }
      if (key === "house") {
        const rooms = [
          "000001000", "001111110", "133301111", "133301111",
          "001000100", "055501100", "055501100", "011111111", "000100000"
        ];
        return { start: [2, 1], end: [2, 7], terrain: Array.from(rooms.reverse().join(""), Number) };
      }
      return { start: [1, 1], end: [7, 7], terrain: Array(81).fill(1) };
    }

    function blankMissionPlan(key) {
      const ref = missionPlan(key);
      return { start: [...ref.start], end: [...ref.end], terrain: Array(81).fill(1) };
    }

    function mousePlan() {
      const terrain = new Array(81).fill(0);
      for (let cx = 0; cx < 9; cx++) {
        terrain[idx(9, cx, 8)] = 1;
        if (cx !== 3) terrain[idx(9, cx, 2)] = 1;
        if (cx >= 2 && cx <= 4) terrain[idx(9, cx, 1)] = 1;
      }
      for (let cy = 3; cy < 8; cy++) terrain[idx(9, 0, cy)] = terrain[idx(9, 8, cy)] = 1;
      return { start: [0, 2], end: [8, 2], terrain };
    }

    function mouseGrid(plan) {
      if (plan?.size === undefined || plan.size === 9) return missionGrid(plan,9);
      const { size, pitch, start, goals, walls } = plan, total = size * size;
      const cell = id => Number.isInteger(id) && id >= 0 && id < total;
      if (![16,32].includes(size) || ![0.18,0.09].includes(pitch) || !cell(start)
        || !Array.isArray(goals) || !goals.length || !Array.from(goals).every(cell)
        || !(Array.isArray(walls) || ArrayBuffer.isView(walls)) || walls.length !== total)
        throw Error("Invalid mouse maze");
      for (let i = 0; i < total; i++) {
        const mask = walls[i];
        if (!Number.isInteger(mask) || mask < 0 || mask > 15
          || (i % size && Boolean(mask & 8) !== Boolean(walls[i - 1] & 2))
          || (i >= size && Boolean(mask & 1) !== Boolean(walls[i - size] & 4)))
          throw Error("Invalid mouse walls");
      }
      return { size, P:start, goalCells:new Set(goals), edgeWalls:walls, costs:new Array(total).fill(1) };
    }

    function mouseKinematics(config, plan) {
      const { mass, force, grip, speed, turn } = config ?? {};
      const n = plan?.size ?? 9, pitch = n === 9 ? 0.18 : plan.pitch;
      const within = (value, lo, hi) => Number.isFinite(value) && value >= lo && value <= hi;
      if (![9,16,32].includes(n) || ![0.18,0.09].includes(pitch)
        || !within(mass, 40, 200) || !within(force, 0.1, 1) || !within(grip, 1, 16)
        || !within(speed, 0.4, 4) || !within(turn, 0, 0.6)) throw Error("Invalid mouse configuration");
      const accel = Math.min(force * 1000 / mass, grip);
      const runs = Array.from({ length: n - 1 }, (_, i) => {
        const distance = (i + 1) * pitch;
        const peak = Math.min(speed, Math.sqrt(accel * distance));
        return { distance, peak, seconds: distance / peak + peak / accel };
      });
      function timing(path) {
        if (!Array.isArray(path) || !path.length) throw Error("Invalid mouse path");
        for (let i = 0; i < path.length; i++) {
          const p = path[i];
          const prev = path[i - 1];
          if (!Number.isInteger(p) || p < 0 || p >= n * n || (i && d2sq(n,prev,p) !== 1)
            || (i && n !== 9 && plan.walls && (plan.walls[prev] & wallBit(gx(n,p)-gx(n,prev),gy(n,p)-gy(n,prev)))))
            throw Error("Invalid mouse path");
        }
        const segments = [];
        let straight = 0, turns = 0;
        for (let i = 0; i < path.length - 1;) {
          const delta = path[i + 1] - path[i];
          if (i > 0) turns += path[i + 1] === path[i - 1] ? 2 : 1;
          let j = i + 1;
          while (j + 1 < path.length && path[j + 1] - path[j] === delta) j++;
          const run = runs[j - i - 1];
          segments.push({ from: path[i], to: path[j], ...run });
          straight += run.seconds;
          i = j;
        }
        const turning = turns * turn;
        return { path: path.slice(), steps: path.length - 1, turns, seconds: straight + turning, straight, turning, segments };
      }
      return { accel, runs, timing };
    }

    function mouseTiming(path, config, plan) {
      return mouseKinematics(config,plan).timing(path);
    }

    function mouseRace(plan, config) {
      const grid = mouseGrid(plan), n = grid.size;
      const goal = id => grid.goalCells ? grid.goalCells.has(id) : id === grid.B;
      const { accel, runs, timing } = mouseKinematics(config,plan);
      const { turn } = config;
      const bfs = search(grid, { algo: "bfs" });
      if (!bfs.found) return { accel, shortest: null, fastest: null, outer: null };
      function expand(corners) {
        const path = [corners[0]];
        for (let k = 1; k < corners.length; k++) {
          const from = corners[k - 1], to = corners[k];
          const delta = Math.sign(to - from) * (gx(n, from) === gx(n, to) ? n : 1);
          for (let i = from + delta; i !== to + delta; i += delta) path.push(i);
        }
        return path;
      }
      // 状态升维：每个状态 = (路口位置, 到达朝向)，起点不计转向
      const launch = -1, open = new Set([launch]), parent = new Map(), elapsed = new Map([[launch, 0]]);
      let fastest = null;
      while (open.size) {
        let key, best = Infinity;
        for (const k of open) if (elapsed.get(k) < best) { key = k; best = elapsed.get(k); }
        open.delete(key);
        const u = key === launch ? grid.P : Math.floor(key / 4);
        if (goal(u)) {
          const corners = rebuild(parent, key).map(k => k === launch ? grid.P : Math.floor(k / 4));
          fastest = timing(expand(corners));
          break;
        }
        for (const [dir, [dx, dy]] of DIRS4.entries()) {
          if (key !== launch && key % 2 === dir % 2) continue;
          let cx = gx(n, u), cy = gy(n, u);
          for (const run of runs) {
            if (grid.edgeWalls && (grid.edgeWalls[idx(n,cx,cy)] & wallBit(dx,dy))) break;
            cx += dx; cy += dy;
            if (cx < 0 || cx >= n || cy < 0 || cy >= n) break;
            const v = idx(n, cx, cy);
            if (!grid.costs[v]) break;
            const next = v * 4 + dir;
            const candidate = best + run.seconds + (key === launch ? 0 : turn);
            if (candidate < (elapsed.get(next) ?? Infinity)) {
              elapsed.set(next, candidate);
              parent.set(next, key);
              open.add(next);
            }
            if (goal(v)) break;
          }
        }
      }
      let outer = null;
      if (n === 9 && grid.P === idx(9, 0, 2) && grid.B === idx(9, 8, 2)) {
        const path = expand([grid.P, idx(9, 0, 8), idx(9, 8, 8), grid.B]);
        if (path.every(i => grid.costs[i] !== 0)) outer = timing(path);
      }
      return { accel, shortest: timing(bfs.path), fastest, outer };
    }

    // D. 地图预设
    const presets = {
      l1Flip: () => makeGrid(5, [0, 4], [3, 4], [2, 2]),
      l1Triple: () => makeGrid(9, [2, 6], [7, 6], [6, 3]),
      l2Left: () => makeGrid(5, [1, 4], [0, 0], [4, 2], { walls: [[1, 3], [2, 3], [3, 3], [4, 3]] }),
      l2Double: () => makeGrid(9, [4, 8], [1, 1], [7, 1], { walls: [[0, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [8, 4]] }),
      l2Snake: () => makeGrid(9, [0, 8], [0, 0], [8, 0], { walls: [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [8, 6], [0, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3]] }),
      l2Fort: () => {
        const w = [];
        for (let cx = 0; cx < 13; cx++) if (cx !== 10) w.push([cx, 9]);
        for (let cx = 0; cx < 13; cx++) if (cx !== 2 && cx !== 11) w.push([cx, 5]);
        for (let cy = 1; cy <= 4; cy++) if (cy !== 2) w.push([6, cy]);
        return makeGrid(13, [1, 11], [1, 1], [11, 1], { walls: w });
      },
      l3Toll: () => makeGrid(9, [1, 4], [1, 0], [7, 4], {
        hill: [[3, 3], [4, 3], [5, 3], [3, 4], [4, 4], [5, 4], [3, 5], [4, 5], [5, 5]],
        mud: [[2, 4], [6, 4], [4, 2]]
      }),
      l3Mud: () => makeGrid(9, [4, 7], [1, 1], [7, 1], {
        hill: [[5, 5], [6, 5], [7, 5], [5, 4], [6, 4], [7, 4], [5, 3], [6, 3], [7, 3]],
        mud: [[4, 4], [4, 3], [2, 4]]
      }),
      l3Dual: () => makeGrid(9, [1, 7], [1, 1], [7, 7], {
        hill: [[4, 8], [4, 7], [4, 6], [4, 5]],
        mud: [[1, 5], [1, 4], [2, 4], [4, 4], [4, 3]]
      }),
      l3Blank: () => makeGrid(9, [1, 4], [1, 0], [7, 4]),
      l4U: () => {
        const w = [];
        for (let cy = 3; cy <= 9; cy++) w.push([8, cy]);
        for (let cx = 4; cx <= 8; cx++) { w.push([cx, 9]); w.push([cx, 3]); }
        return makeGrid(13, [2, 6], [1, 1], [11, 6], { walls: w });
      },
      l4Maze: () => {
        const w = [];
        for (let cy = 2; cy <= 12; cy++) w.push([3, cy]);
        for (let cy = 0; cy <= 10; cy++) w.push([6, cy]);
        for (let cy = 2; cy <= 12; cy++) w.push([9, cy]);
        return makeGrid(13, [1, 11], [1, 1], [11, 1], { walls: w });
      },
      l4Canyon: () => {
        const h = [], m = [], w = [];
        for (let cx = 3; cx <= 9; cx++) {
          h.push([cx, 6], [cx, 5], [cx, 7]);
          m.push([cx, 4], [cx, 8]);
        }
        for (let cx = 4; cx <= 8; cx++) w.push([cx, 10]);
        return makeGrid(13, [1, 6], [1, 1], [11, 6], { hill: h, mud: m, walls: w });
      },
      l4Diag: () => {
        const w = [], m = [[5, 6], [6, 6]];
        for (let cy = 0; cy <= 12; cy++) if (cy !== 6 && cy !== 11) w.push([6, cy]);
        return makeGrid(13, [1, 6], [1, 1], [11, 6], { diag: true, walls: w, mud: m });
      }
    };

    // E. 六边形蜂巢与轨道网络
    function searchGraph(graph, opts = {}) {
      const { algo = "dijkstra", h = "admissible", w = 1, record = false, sample = 1 } = opts;
      const start = graph.P, target = graph.B, parent = new Map(), frames = [], stride = Math.max(1, Math.floor(sample));
      let tick = 0;
      const snap = (frame, force = false) => { if (record && (force || tick % stride === 0)) frames.push(frame); tick++; };
      const edgeCost = (u, v) => { for (const [nb, wt] of graph.neighbors(u)) if (nb === v) return wt; return Infinity; };
      const sumPath = p => { let s = 0; for (let k = 1; k < p.length; k++) s += edgeCost(p[k - 1], p[k]); return s; };

      if (algo === "bfs") {
        const seen = new Set([start]), q = [start], closed = new Set();
        snap({ current: start, open: q.slice(), closed: new Set(), path: [start] }, true);
        let found = false;
        while (q.length) {
          const u = q.shift(); closed.add(u);
          if (u === target) { found = true; snap({ current: u, open: q.slice(), closed: new Set(closed), path: rebuild(parent, u) }, true); break; }
          for (const [v] of graph.neighbors(u)) if (!seen.has(v)) { seen.add(v); parent.set(v, u); q.push(v); }
          snap({ current: u, open: q.slice(), closed: new Set(closed), path: rebuild(parent, u) });
        }
        const path = found ? rebuild(parent, target) : [];
        return { algo, found, path, steps: found ? path.length - 1 : Infinity, cost: found ? sumPath(path) : Infinity, expanded: closed.size, closed, open: new Set(q), frames };
      }
      if (algo === "dfs") {
        const seen = new Set([start]), stack = [start], closed = new Set();
        let found = false;
        snap({ current: start, open: stack.slice(), closed: new Set(), path: [start] }, true);
        while (stack.length) {
          const u = stack[stack.length - 1]; closed.add(u);
          if (u === target) { found = true; snap({ current: u, open: stack.slice(), closed: new Set(closed), path: stack.slice() }, true); break; }
          const next = graph.neighbors(u).find(([v]) => !seen.has(v));
          if (next) { seen.add(next[0]); parent.set(next[0], u); stack.push(next[0]); } else stack.pop();
          snap({ current: u, open: stack.slice(), closed: new Set(closed), path: stack.slice() });
        }
        const path = found ? stack.slice() : [];
        return { algo, found, path, steps: found ? path.length - 1 : Infinity, cost: found ? sumPath(path) : Infinity, expanded: closed.size, closed, open: new Set(stack), frames };
      }
      const gScore = new Map([[start, 0]]), closed = new Set(), openSet = new Set([start]);
      const hVal = u => algo === "astar" && h !== "0" ? w * graph.heuristic(u, target, h) : 0;
      const fScore = new Map([[start, hVal(start)]]);
      snap({ current: start, open: [start], closed: new Set(), path: [start] }, true);
      let found = false;
      while (openSet.size) {
        let u = -1, bestF = Infinity, bestG = Infinity;
        for (const c of openSet) {
          const f = fScore.get(c) ?? Infinity, gc = gScore.get(c) ?? Infinity;
          if (f < bestF - 1e-9 || (Math.abs(f - bestF) <= 1e-9 && gc < bestG)) { u = c; bestF = f; bestG = gc; }
        }
        openSet.delete(u); closed.add(u);
        if (u === target) { found = true; snap({ current: u, open: [...openSet], closed: new Set(closed), path: rebuild(parent, u) }, true); break; }
        for (const [v, wt] of graph.neighbors(u)) {
          if (closed.has(v)) continue;
          const cand = bestG + wt;
          if (cand < (gScore.get(v) ?? Infinity)) { parent.set(v, u); gScore.set(v, cand); fScore.set(v, cand + hVal(v)); openSet.add(v); }
        }
        snap({ current: u, open: [...openSet], closed: new Set(closed), path: rebuild(parent, u) });
      }
      const path = found ? rebuild(parent, target) : [];
      return { algo, found, path, steps: found ? path.length - 1 : Infinity, cost: found ? gScore.get(target) : Infinity, expanded: closed.size, closed, open: openSet, frames };
    }

    const HEX_EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
    const HEX_ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
    function hexDist(cols, u, v) {
      const c1 = u % cols, r1 = Math.floor(u / cols), q1 = c1 - ((r1 - (r1 & 1)) >> 1);
      const c2 = v % cols, r2 = Math.floor(v / cols), q2 = c2 - ((r2 - (r2 & 1)) >> 1);
      return Math.max(Math.abs(q1 - q2), Math.abs(r1 - r2), Math.abs((-q1 - r1) - (-q2 - r2)));
    }
    function hexPlan() {
      const terrain = Array(49).fill(1);
      for (const [c, r] of [[0, 0], [6, 0], [2, 2], [4, 4], [0, 6], [6, 6]]) terrain[r * 7 + c] = 0;
      for (const [c, r] of [[2, 3], [2, 4], [4, 2]]) terrain[r * 7 + c] = 3;
      for (const [c, r] of [[3, 2], [3, 3], [4, 3], [3, 4]]) terrain[r * 7 + c] = 5;
      return { kind: "hex", size: 7, start: [1, 3], end: [5, 3], terrain };
    }
    const blankHexPlan = () => ({ kind: "hex", size: 7, start: [1, 3], end: [5, 3], terrain: Array(49).fill(1) });
    function hexGraph(plan, scale = 1) {
      const cols = 7 * scale, rows = cols, off = Math.floor((scale - 1) / 2);
      // 保留奇数行的半格偏移，从各粗格中心同时扩张，让细格继承最近中心的地形。
      const center = (c, r) => idx(cols, c * scale + Math.floor(((r & 1) * scale + off) / 2), r * scale + off);
      const P = center(...plan.start), B = center(...plan.end);
      const adjacent = Array.from({ length: cols * rows }, (_, u) => {
        const c = u % cols, r = Math.floor(u / cols), out = [];
        for (const [dc, dr] of (r & 1) ? HEX_ODD : HEX_EVEN) {
          const nc = c + dc, nr = r + dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) out.push(idx(cols, nc, nr));
        }
        return out;
      });
      const owner = Array(cols * rows), queue = Array.from({ length: 49 }, (_, i) => center(i % 7, Math.floor(i / 7)));
      queue.forEach((u, i) => { owner[u] = i; });
      for (const u of queue) for (const v of adjacent[u]) if (owner[v] === undefined) {
        owner[v] = owner[u];
        queue.push(v);
      }
      const terrain = owner.map(i => plan.terrain[i]);
      const neighbors = u => adjacent[u].filter(v => terrain[v] > 0).map(v => [v, terrain[v]]);
      const heuristic = (u, target, kind) => kind === "0" ? 0 : hexDist(cols, u, target) * (kind === "L1" ? 1.35 : 1);
      return { kind: "hex", cols, rows, scale, count: cols * rows, P, B, terrain, neighbors, heuristic };
    }

    const METRO_NODES = [
      { id: 0, x: 52, y: 225, zh: "西站", en: "West", hub: true }, { id: 1, x: 142, y: 225, zh: "古街", en: "Old St" },
      { id: 2, x: 225, y: 225, zh: "钟楼", en: "Bell Tower", hub: true }, { id: 3, x: 308, y: 256, zh: "东市", en: "East Mkt" },
      { id: 4, x: 398, y: 225, zh: "东站", en: "East", hub: true }, { id: 5, x: 108, y: 122, zh: "北湖", en: "North Lake" },
      { id: 6, x: 215, y: 78, zh: "科技园", en: "Tech Park", hub: true }, { id: 7, x: 326, y: 106, zh: "金融岛", en: "Fin Island" },
      { id: 8, x: 108, y: 332, zh: "云港", en: "Cloud Port" }, { id: 9, x: 196, y: 374, zh: "书院", en: "Academy" },
      { id: 10, x: 290, y: 374, zh: "美术馆", en: "Museum" }, { id: 11, x: 364, y: 324, zh: "南湾", en: "South Bay" },
      { id: 12, x: 170, y: 158, zh: "江北", en: "North Bank" }, { id: 13, x: 356, y: 162, zh: "新桥", en: "New Bridge" }
    ];
    const METRO_EDGES = [
      [0, 1, 6, "old"], [1, 2, 7, "old"], [2, 4, 6, "old"],
      [0, 5, 2, "exp"], [5, 6, 2, "exp"], [6, 7, 2, "exp"], [7, 13, 2, "exp"], [13, 4, 2, "exp"],
      [0, 8, 3, "south"], [8, 9, 3, "south"], [9, 10, 3, "south"], [10, 11, 3, "south"], [11, 4, 3, "south"],
      [1, 8, 4, "cross"], [1, 12, 3, "cross"], [12, 6, 3, "cross"], [2, 12, 5, "cross"], [2, 3, 4, "cross"], [3, 4, 4, "cross"], [3, 11, 3, "cross"], [2, 9, 5, "cross"]
    ];
    const metroPlan = () => ({ kind: "metro", start: 0, end: 4, blocked: [], weights: METRO_EDGES.map(e => e[2]) });
    const blankMetroPlan = () => ({ kind: "metro", start: 0, end: 4, blocked: [], weights: METRO_EDGES.map(() => 1) });
    function metroGraph(plan, scale = 1) {
      const blocked = new Set(plan.blocked || []), nodes = METRO_NODES.map(n => ({ ...n, sub: false })), adj = Array.from({ length: nodes.length }, () => []), segments = [];
      let vMax = 1e-6;
      const pushEdge = (u, v, wt, line) => {
        adj[u].push([v, wt]); adj[v].push([u, wt]); segments.push([u, v, wt, line]);
        if (wt > 0) vMax = Math.max(vMax, Math.hypot(nodes[u].x - nodes[v].x, nodes[u].y - nodes[v].y) / wt);
      };
      METRO_EDGES.forEach(([u, v, , line], i) => {
        const wt = plan.weights[i];
        if (!wt || blocked.has(u) || blocked.has(v)) return;
        let prev = u;
        for (let k = 1; k <= scale; k++) {
          let next = v;
          if (k < scale) {
            const frac = k / scale; next = nodes.length;
            nodes.push({ id: next, x: nodes[u].x + (nodes[v].x - nodes[u].x) * frac, y: nodes[u].y + (nodes[v].y - nodes[u].y) * frac, zh: "", en: "", sub: true });
            adj.push([]);
          }
          pushEdge(prev, next, wt, line); prev = next;
        }
      });
      const heuristic = (u, target, kind) => kind === "0" ? 0
        : (kind === "L1" ? Math.abs(nodes[u].x - nodes[target].x) + Math.abs(nodes[u].y - nodes[target].y) : Math.hypot(nodes[u].x - nodes[target].x, nodes[u].y - nodes[target].y)) / vMax;
      return { kind: "metro", scale, count: nodes.length, P: plan.start, B: plan.end, nodes, segments, blocked, neighbors: u => adj[u] || [], heuristic };
    }

    function compareGraph(graph, opts = {}) {
      const { h = "admissible", w = 1 } = opts;
      return {
        graph,
        rows: ["bfs", "dfs", "dijkstra", "astar"].map(algo => {
          const r = searchGraph(graph, { algo, h: algo === "astar" ? h : "0", w: algo === "astar" ? w : 1 });
          return { algo, found: r.found, path: r.path, steps: r.steps, cost: r.cost, expanded: r.expanded };
        })
      };
    }
    function traceGraph(graph, algo, opts = {}) {
      const { h = "admissible", w = 1 } = opts;
      return searchGraph(graph, { algo, h: algo === "astar" ? h : "0", w: algo === "astar" ? w : 1, record: true, sample: graph.count > 220 ? 12 : graph.count > 90 ? 4 : 1 });
    }

    return {
      idx, gx, gy, gcoord, d2sq, heuristic, nbrs, search, costMap, cutVertices, threeRulers,
      makeGrid, trialSizes, trialGrid, trialSample, cityRegion, missionGrid, compareMission, traceMission, missionPlan, blankMissionPlan,
      mousePlan, mouseKinematics, mouseTiming, mouseRace, presets,
      searchGraph, compareGraph, traceGraph, hexDist, hexPlan, blankHexPlan, hexGraph,
      METRO_NODES, METRO_EDGES, metroPlan, blankMetroPlan, metroGraph
    };
  })();

  return { P, A, B, ids, labels, maps, entry, x, y, coord, squared, winner, neighbors, measure, compare, restore, wallTrial, Engine };
})();

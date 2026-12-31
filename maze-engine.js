/**
 * [INPUT]: 零外部依赖，纯标准 JavaScript 数学与图搜索内核
 * [OUTPUT]: 对外提供全局常量 Maze（经典 5×5 API + 统一网格搜索内核 Maze.Engine + 地图任务/电子鼠运动学引擎）
 * [POS]: 单元一三课（maze-lab.html 与 mission.html）及自动化测试的唯一共享数学与搜索真相源
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
"use strict";

const Maze = (() => {
  /* =========================================================================
   * A. 经典 5×5 核心 API（兼容 occ-maze-1 与第 1/2 课历史验证门禁）
   * ========================================================================= */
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

  /* =========================================================================
   * B. 统一多级网格图与搜索内核 Engine（共享给第 1/2 课与独立实践课）
   * ========================================================================= */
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

    function nbrs(grid, i, blocked = -1) {
      const n = grid.size, cx = gx(n, i), cy = gy(n, i), dirs = grid.diag ? DIRS8 : DIRS4, out = [];
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || nx >= n || ny < 0 || ny >= n) continue;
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
      let stepTick = 0;
      const pushFrame = (frame, force = false) => {
        if (!record) return;
        if (force || stepTick % stride === 0) frames.push(frame);
        stepTick++;
      };

      if (algo === "bfs") {
        const dist = new Map([[start, 0]]), q = [start], closed = new Set();
        pushFrame({ current: start, open: q.slice(), closed: new Set(), path: [start] }, true);
        let found = false;
        while (q.length) {
          const u = q.shift();
          closed.add(u);
          if (u === target) {
            found = true;
            pushFrame({ current: u, open: q.slice(), closed: new Set(closed), path: rebuild(parent, u) }, true);
            break;
          }
          for (const v of nbrs(grid, u)) {
            if (dist.has(v)) continue;
            dist.set(v, dist.get(u) + 1);
            parent.set(v, u);
            q.push(v);
          }
          pushFrame({ current: u, open: q.slice(), closed: new Set(closed), path: rebuild(parent, u) });
        }
        if (record && !found && frames.length) {
          const last = frames.at(-1);
          if (last.closed.size !== closed.size) pushFrame({ current: -1, open: [], closed: new Set(closed), path: [] }, true);
        }
        const path = found ? rebuild(parent, target) : [];
        return { algo, found, path, steps: found ? path.length - 1 : Infinity, cost: found ? pathCost(grid, path) : Infinity, expanded: closed.size, closed, open: new Set(q), g: dist, frames };
      }

      if (algo === "dfs") {
        const seen = new Set([start]), stack = [start], closed = new Set();
        let found = false;
        pushFrame({ current: start, open: stack.slice(), closed: new Set(), path: [start] }, true);
        while (stack.length) {
          const u = stack[stack.length - 1];
          closed.add(u);
          if (u === target) {
            found = true;
            pushFrame({ current: u, open: stack.slice(), closed: new Set(closed), path: stack.slice() }, true);
            break;
          }
          const next = nbrs(grid, u).find(v => !seen.has(v));
          if (next !== undefined) {
            seen.add(next);
            parent.set(next, u);
            stack.push(next);
            pushFrame({ current: next, open: stack.slice(), closed: new Set(closed), path: stack.slice() });
          } else {
            stack.pop();
            pushFrame({ current: u, open: stack.slice(), closed: new Set(closed), path: stack.slice() });
          }
        }
        if (record && !found && frames.length) {
          const last = frames.at(-1);
          if (last.closed.size !== closed.size) pushFrame({ current: -1, open: [], closed: new Set(closed), path: [] }, true);
        }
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
      const rank = u => { const hv = heuristic(n, u, target, hKind); return [g[u] + weight * hv, hv, u]; };
      pushFrame({ current: start, open: [start], closed: new Set(), path: [start] }, true);
      let found = false;
      while (open.size) {
        let best = -1, bf = Infinity, bh = Infinity;
        for (const u of open) {
          const [f, hv] = rank(u);
          if (f < bf - 1e-9 || (Math.abs(f - bf) <= 1e-9 && (hv < bh - 1e-9 || (Math.abs(hv - bh) <= 1e-9 && u < best)))) {
            bf = f; bh = hv; best = u;
          }
        }
        open.delete(best);
        closed.add(best);
        if (best === target) {
          found = true;
          pushFrame({ current: best, open: [...open], closed: new Set(closed), path: rebuild(parent, best) }, true);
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
        pushFrame({ current: best, open: [...open], closed: new Set(closed), path: rebuild(parent, best) });
      }
      if (record && !found && frames.length) {
        const last = frames.at(-1);
        if (last.closed.size !== closed.size) pushFrame({ current: -1, open: [], closed: new Set(closed), path: [] }, true);
      }
      const path = found ? rebuild(parent, target) : [];
      return { algo, found, path, steps: found ? path.length - 1 : Infinity, cost: found ? g[target] : Infinity, expanded: closed.size, closed, open, g: gMap(), frames };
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

    /* -----------------------------------------------------------------------
     * C. 独立实践课地图模型、多尺度比较、逐帧轨迹与电子鼠运动学
     * ----------------------------------------------------------------------- */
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

    function mouseKinematics(config) {
      const { mass, force, grip, speed, turn } = config ?? {};
      const within = (value, lo, hi) => Number.isFinite(value) && value >= lo && value <= hi;
      if (!within(mass, 40, 200) || !within(force, 0.1, 1) || !within(grip, 1, 16)
        || !within(speed, 0.4, 4) || !within(turn, 0, 0.6)) throw Error("Invalid mouse configuration");
      const accel = Math.min(force * 1000 / mass, grip);
      const runs = Array.from({ length: 8 }, (_, i) => {
        const distance = (i + 1) * 0.18;
        const peak = Math.min(speed, Math.sqrt(accel * distance));
        return { distance, peak, seconds: distance / peak + peak / accel };
      });
      function timing(path) {
        if (!Array.isArray(path) || !path.length) throw Error("Invalid mouse path");
        for (let i = 0; i < path.length; i++) {
          const p = path[i];
          if (!Number.isInteger(p) || p < 0 || p >= 81 || (i && d2sq(9, path[i - 1], p) !== 1)) throw Error("Invalid mouse path");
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

    function mouseTiming(path, config) {
      return mouseKinematics(config).timing(path);
    }

    function mouseRace(plan, config) {
      const grid = missionGrid(plan, 9);
      const { accel, runs, timing } = mouseKinematics(config);
      const { turn } = config;
      const bfs = search(grid, { algo: "bfs" });
      if (!bfs.found) return { accel, shortest: null, fastest: null, outer: null };
      function expand(corners) {
        const path = [corners[0]];
        for (let k = 1; k < corners.length; k++) {
          const from = corners[k - 1], to = corners[k];
          const delta = Math.sign(to - from) * (gx(9, from) === gx(9, to) ? 9 : 1);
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
        if (u === grid.B) {
          const corners = rebuild(parent, key).map(k => k === launch ? grid.P : Math.floor(k / 4));
          fastest = timing(expand(corners));
          break;
        }
        for (const [dir, [dx, dy]] of DIRS4.entries()) {
          if (key !== launch && key % 2 === dir % 2) continue;
          let cx = gx(9, u), cy = gy(9, u);
          for (const run of runs) {
            cx += dx; cy += dy;
            if (cx < 0 || cx >= 9 || cy < 0 || cy >= 9) break;
            const v = idx(9, cx, cy);
            if (!grid.costs[v]) break;
            const next = v * 4 + dir;
            const candidate = best + run.seconds + (key === launch ? 0 : turn);
            if (candidate >= (elapsed.get(next) ?? Infinity)) continue;
            elapsed.set(next, candidate);
            parent.set(next, key);
            open.add(next);
          }
        }
      }
      let outer = null;
      if (grid.P === idx(9, 0, 2) && grid.B === idx(9, 8, 2)) {
        const path = expand([grid.P, idx(9, 0, 8), idx(9, 8, 8), grid.B]);
        if (path.every(i => grid.costs[i] !== 0)) outer = timing(path);
      }
      return { accel, shortest: timing(bfs.path), fastest, outer };
    }

    /* -----------------------------------------------------------------------
     * D. 预设地图库（第 1 课 L1/L2 + 迁移进阶预设）
     * ----------------------------------------------------------------------- */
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

    return {
      idx, gx, gy, gcoord, d2sq, heuristic, nbrs, search, costMap, cutVertices, threeRulers,
      makeGrid, missionGrid, compareMission, traceMission, missionPlan, blankMissionPlan,
      mousePlan, mouseKinematics, mouseTiming, mouseRace, presets
    };
  })();

  return { P, A, B, ids, labels, maps, entry, x, y, coord, squared, winner, neighbors, measure, compare, restore, wallTrial, Engine };
})();

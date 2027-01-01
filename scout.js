"use strict";

const Scout = (() => {
  const {Engine} = Maze, probe = 0.05, maxStarts = 5;
  const directions = ["N","E","S","W"];
  const defaults = Object.freeze({mass:100, force:0.4, grip:6, speed:2, turn:0.30});
  const memo = new WeakMap(), maps = new Map(), drafts = new WeakMap();
  const deltas = n => [-n,1,n,-1];
  const active = s => s.path.length > 1;
  const done = s => s.used >= s.limit || (!active(s) && s.starts >= maxStarts);
  const connected = s => s.goals.some(g => s.known[g] & ~s.walls[g]);
  const frozen = Object.freeze;

  function boundary(n) {
    return Array.from({length:n*n},(_,i) =>
      (i<n ? 1 : 0) | (i%n===n-1 ? 2 : 0) | (i>=n*n-n ? 4 : 0) | (i%n===0 ? 8 : 0));
  }

  function blank(size=8) {
    if (!Number.isInteger(size) || size<4 || size>12) throw Error("Invalid scout size");
    return {size,pitch:0.18,start:size*(size-1),goals:[size-1],walls:boundary(size)};
  }

  function copy(source) {
    const plan = typeof source === "string" ? MouseContests.get(source) : source;
    const fields = ["size","pitch","start","goals","walls"];
    if (typeof source !== "string" && (!plan || typeof plan !== "object" || Array.isArray(plan)
      || Reflect.ownKeys(plan).length !== fields.length
      || fields.some(k=>!Object.prototype.propertyIsEnumerable.call(plan,k)))) throw Error("Invalid scout maze");
    const {size:n,pitch,start,goals,walls} = plan;
    const cell = i => Number.isInteger(i) && i>=0 && i<n*n;
    if (!Number.isInteger(n) || !((n>=4 && n<=12) || n===16 || n===32)
      || !(pitch===0.18 && n<=16 || pitch===0.09 && n>=16) || !cell(start)
      || !Array.isArray(goals) || !goals.length || goals.length>=n*n || Reflect.ownKeys(goals).length!==goals.length+1
      || !Array.isArray(walls) || walls.length!==n*n || Reflect.ownKeys(walls).length!==walls.length+1)
      throw Error("Invalid scout maze");
    const targets = [...goals], edges = [...walls], border = boundary(n);
    if (targets.includes(start) || !targets.every(cell) || new Set(targets).size!==targets.length)
      throw Error("Invalid scout goals");
    for (let i=0; i<edges.length; i++) {
      const mask = edges[i];
      if (!Number.isInteger(mask) || mask<0 || mask>15 || (mask & border[i])!==border[i]
        || (i%n && !!(mask&8)!==!!(edges[i-1]&2)) || (i>=n && !!(mask&1)!==!!(edges[i-n]&4)))
        throw Error("Invalid scout walls");
    }
    return {size:n,pitch,start,goals:targets,walls:edges};
  }

  function scan(s) {
    const {position:p, size:n} = s;
    if (s.visited[p]) return;
    const mask = (drafts.get(s.goals) ?? maps.get(s.id)).walls[p];
    const known = [...s.known], walls = [...s.walls], visited = [...s.visited];
    visited[p] = true;
    for (const [i,delta] of deltas(n).entries()) {
      const edge = 1 << i, opposite = 1 << ((i+2)%4);
      if (known[p] & edge) continue;
      s.unknown--;
      known[p] |= edge;
      known[p+delta] |= opposite;
      if (mask & edge) {
        walls[p] |= edge;
        walls[p+delta] |= opposite;
      }
    }
    s.known = frozen(known);
    s.walls = frozen(walls);
    s.visited = frozen(visited);
  }

  function create(id,config = defaults) {
    const custom = typeof id !== "string";
    if (!custom && !maps.has(id)) maps.set(id,MouseContests.get(id));
    const plan = custom ? copy(id) : maps.get(id), {size:n, pitch, start, goals} = plan;
    const {runs} = Engine.mouseKinematics(config,n<16 ? undefined : plan);
    const {mass,force,grip,speed,turn} = config;
    const border = boundary(n);
    const state = {
      id:custom ? "custom" : id, size:n, pitch, start, goals:frozen(goals.slice()), config:frozen({mass,force,grip,speed,turn}),
      known:border, walls:border, visited:Array(n*n).fill(false), unknown:2*n*(n-1),
      position:start, path:frozen([start]), heading:null, turns:0, elapsed:0, verifying:false,
      cellSeconds:runs[0].seconds + probe, used:0, limit:pitch === 0.18 ? 420 : 600,
      starts:0, best:null, history:frozen([])
    };
    if (custom) drafts.set(state.goals,plan);
    scan(state);
    return frozen(state);
  }

  function confirmedWalls(s) {
    return s.known.map((mask,i) => (15 ^ mask) | s.walls[i]);
  }

  function fastest(s,walls) {
    const {size,pitch,start,goals} = s;
    let plan = {size,pitch,start,goals,walls};
    if (size<16) {
      // Keep the small maze sealed inside the engine's standard 16-cell frame.
      const embed = p => Math.floor(p/size)*16 + p%size;
      const padded = Array(256).fill(15);
      walls.forEach((mask,p)=>{ padded[embed(p)] = mask; });
      plan = {size:16,pitch,start:embed(start),goals:goals.map(embed),walls:padded};
    }
    const {fastest:route} = Engine.mouseRace(plan,s.config);
    if (route) {
      if (size<16) {
        const local = p => Math.floor(p/16)*size + p%16;
        route.path = route.path.map(local);
        for (const segment of route.segments) {
          segment.from = local(segment.from);
          segment.to = local(segment.to);
        }
      }
      frozen(route.path);
      route.segments.forEach(frozen);
      frozen(route.segments);
    }
    return frozen(route);
  }

  function confirmed(s) {
    return connected(s) ? (memo.get(s)?.confirmed ?? fastest(s,confirmedWalls(s))) : null;
  }

  function walk(s,edgeWalls) {
    const grid = {size:s.size, P:s.position, edgeWalls, goalCells:new Set(s.goals), costs:Array(s.size**2).fill(1)};
    return Engine.search(grid,{algo:"bfs"}).path;
  }

  function guidePath(s,safe,hope) {
    if (!safe || (active(s) && !s.verifying)) return walk(s,s.walls);
    if (hope.seconds >= safe.seconds - 1e-9) return active(s) ? walk(s,confirmedWalls(s)) : [s.start];
    const at = hope.path.indexOf(s.position);
    // A newly detected wall can shift the best route far away. Explore locally instead of retracing the entire maze.
    return at >= 0 ? hope.path.slice(at) : walk(s,s.walls);
  }

  function view(s) {
    const cached = memo.get(s);
    if (cached?.view) return cached.view;
    const safe = confirmed(s), hope = cached?.optimistic ?? fastest(s,s.walls);
    const finished = done(s), remaining = s.limit-s.used;
    const options = finished ? [] : directions.filter((_,i) => !(s.walls[s.position] & (1 << i)));
    const guide = finished ? [s.position] : guidePath(s,safe,hope);
    const hint = guide.length>1 ? directions[deltas(s.size).indexOf(guide[1]-s.position)] : null;
    const result = frozen({
      options:frozen(options), guide:frozen(guide), hint, confirmed:safe, optimistic:hope,
      canScout:options.length>0, canReturn:active(s), canSprint:!!safe && !active(s) && !finished && safe.seconds <= remaining,
      done:finished, remaining, unknown:s.unknown
    });
    memo.set(s,{view:result,confirmed:safe,optimistic:hope});
    return result;
  }

  function finish(s,kind,reason) {
    const {path,turns,elapsed:seconds} = s;
    const history = frozen([...s.history,frozen({kind,reason,path,turns,seconds})]);
    return {...s,history,position:s.start,path:frozen([s.start]),heading:null,turns:0,elapsed:0,verifying:false};
  }

  function travel(s,action) {
    const i = directions.indexOf(action);
    if (i<0 || (s.walls[s.position] & (1 << i))) throw Error("Invalid scout move");
    const turns = !s.heading || s.heading === action ? 0 : (directions.indexOf(s.heading)+2)%4 === i ? 2 : 1;
    return {delta:deltas(s.size)[i],turns,cost:s.cellSeconds + turns*s.config.turn};
  }

  function advance(s,action) {
    const {delta,turns,cost} = travel(s,action);
    const next = {...s,starts:s.starts + Number(!active(s)),verifying:active(s) ? s.verifying : connected(s)};
    if (cost > s.limit-s.used) {
      next.elapsed += s.limit-s.used;
      next.used = s.limit;
      return finish(next,"scout","timeout");
    }
    next.position += delta;
    next.heading = action;
    next.path = frozen([...s.path,next.position]);
    next.turns += turns;
    next.elapsed += cost;
    next.used += cost;
    scan(next);
    if (s.goals.includes(next.position)) return finish(next,"scout","goal");
    return next.used >= s.limit ? finish(next,"scout","timeout") : next;
  }

  function step(s,action) {
    if (done(s)) throw Error("Scout session finished");
    let next;
    if (action === "return") {
      if (!active(s)) throw Error("No scout run");
      next = finish(s,"scout","return");
    } else if (action === "sprint") {
      if (active(s)) throw Error("Sprint unavailable");
      const route = confirmed(s);
      if (!route || route.seconds > s.limit-s.used) throw Error("Sprint unavailable");
      next = finish({...s,path:route.path,turns:route.turns,elapsed:route.seconds,starts:s.starts+1,
        best:Math.min(s.best ?? Infinity,route.seconds),used:s.used+route.seconds},"sprint","goal");
    } else next = advance(s,action === "auto" ? view(s).hint : action);
    // Removing unused edges leaves the previous optimistic optimum valid.
    const cache = memo.get(s);
    if (cache) {
      const hopeful = cache.optimistic, moves = deltas(s.size);
      const valid = hopeful && (s.walls === next.walls || hopeful.path.every((p,i,path) =>
        i===0 || !(next.walls[path[i-1]] & (1 << moves.indexOf(p-path[i-1])))));
      memo.set(next,{confirmed:s.known === next.known ? cache.confirmed : null, optimistic:valid ? hopeful : null});
    }
    return frozen(next);
  }

  return frozen({create,view,step,travel,defaults,probe,maxStarts,copy,blank});
})();

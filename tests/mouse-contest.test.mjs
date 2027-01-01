import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const E = runInNewContext(readFileSync(new URL('../maze-engine.js',import.meta.url),'utf8') + '\nMaze.Engine');
const contests = runInNewContext(readFileSync(new URL('../mission-scenes.js',import.meta.url),'utf8') + '\nMouseContests');
const config = {mass:100,force:0.4,grip:6,speed:2,turn:0.3};

function sealed(size) {
  const walls = size === 16 ? new Array(size*size) : new Uint8Array(size*size);
  return {size,pitch:size === 16 ? 0.18 : 0.09,start:0,goals:[size*size-1],walls:walls.fill(15)};
}

function openRoute({size,walls}, path) {
  const bits = new Map([[1,[2,8]],[-1,[8,2]],[size,[4,1]],[-size,[1,4]]]);
  for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i], [out,back] = bits.get(b-a);
    walls[a] &= ~out;
    walls[b] &= ~back;
  }
  return path;
}

for (const n of [16,32]) {
  test(n + '×' + n + ' uses real pitch and follows all four wall directions over full-length straights', () => {
    const plan = sealed(n), path = [0];
    const lengths = [n-1,n-1,n-1,n-2];
    for (const [i,delta] of [1,n,-1,-n].entries())
      for (let j = 0; j < lengths[i]; j++) path.push(path.at(-1) + delta);
    openRoute(plan,path);
    plan.goals = [path.at(-1)];
    const before = [...plan.walls];
    const {accel,shortest,fastest,outer} = E.mouseRace(plan,config);
    assert.equal(outer,null);
    assert.equal(accel,4);
    assert.deepEqual([...fastest.path],path);
    assert.deepEqual(shortest,fastest);
    assert.deepEqual(fastest,E.mouseTiming(fastest.path,config,plan));
    assert.deepEqual([...plan.walls],before);
    assert.equal(fastest.turns,3);
    assert.deepEqual(Array.from(fastest.segments,s=>s.distance),lengths.map(x => x*plan.pitch));
    const straight = lengths.reduce((t,x) => t + x*plan.pitch/config.speed + config.speed/accel,0);
    assert.ok(Math.abs(fastest.seconds - (straight+3*config.turn)) < 1e-10);
    assert.throws(() => E.mouseTiming([0,n],config,plan),/Invalid mouse path/);
    assert.throws(() => E.mouseTiming([n-1,n],config,plan),/Invalid mouse path/);
  });

  test(n + '×' + n + ' can finish at different goals for fewest steps and least time, always stopping on entry', () => {
    const plan = sealed(n), p = plan.start = 5*n+2;
    const short = openRoute(plan,[p,p+1,p+1-n,p+2-n,p+2-2*n]);
    const straight = openRoute(plan,Array.from({length:10},(_,i)=>p+i));
    plan.goals = [straight[9],straight[6],short.at(-1)];
    const {shortest,fastest,outer} = E.mouseRace(plan,config);
    assert.equal(outer,null);
    assert.deepEqual([...shortest.path],short);
    assert.deepEqual([...fastest.path],straight.slice(0,7));
    assert.ok(shortest.steps < fastest.steps && shortest.seconds > fastest.seconds);
    assert.equal(fastest.turns,0);
    for (const {path} of [shortest,fastest]) {
      assert.ok(plan.goals.includes(path.at(-1)));
      assert.ok(path.slice(0,-1).every(id => !plan.goals.includes(id)));
    }
  });
}

test('competition searches handle sealed and already reached goals and reject invalid or asymmetric walls', () => {
  const plan = sealed(16);
  const unreachable = E.mouseRace(plan,config);
  assert.deepEqual([unreachable.shortest,unreachable.fastest,unreachable.outer],[null,null,null]);
  const here = E.mouseRace({...plan,goals:[255,0]},config);
  assert.equal(here.shortest.steps,0);
  assert.equal(here.fastest.seconds,0);
  for (const patch of [
    {size:12},{pitch:0},{start:256},{goals:[]},{goals:[-1]},{goals:[3.5]},{walls:[15]},
    ...[16,-1,1.5,13,11].map(mask => ({walls:[mask,...plan.walls.slice(1)]}))
  ]) assert.throws(() => E.mouseRace({...plan,...patch},config),/Invalid mouse/);
});

test('all paths on small embedded track networks agree with the two race optima', () => {
  const n = 16, cells = [0,1,2,n,n+1,n+2,2*n,2*n+1,2*n+2];
  const edges = cells.flatMap(a => [a+1,a+n].filter(b=>cells.includes(b)).map(b=>[a,b]));
  for (let seed = 0; seed < 48; seed++) {
    const plan = sealed(n), adj = new Map(cells.map(c=>[c,[]]));
    plan.goals = [n+2,2*n+1];
    const mask = (seed * 2711) & 4095;
    edges.forEach(([a,b],i) => {
      if (!(mask & (1<<i))) return;
      openRoute(plan,[a,b]);
      adj.get(a).push(b);
      adj.get(b).push(a);
    });
    let steps = Infinity, seconds = Infinity;
    function visit(path) {
      const at = path.at(-1);
      if (plan.goals.includes(at)) {
        steps = Math.min(steps,path.length-1);
        seconds = Math.min(seconds,E.mouseTiming(path,config,plan).seconds);
        return;
      }
      for (const neighbor of adj.get(at)) if (!path.includes(neighbor)) visit([...path,neighbor]);
    }
    visit([plan.start]);
    const race = E.mouseRace(plan,config);
    assert.equal(race.shortest?.steps ?? Infinity,steps);
    assert.equal(race.fastest?.seconds ?? Infinity,seconds);
  }
});

// Independent reference: relax travel times by next axis, using a FIFO worklist.
function bestTime({size:n,start,goals,walls,pitch}, {mass,force,grip,speed,turn}) {
  const a = Math.min(force/(mass/1000),grip);
  const dist = new Float64Array(2*n*n).fill(Infinity);
  const queue = [2*start,2*start+1];
  dist[2*start] = dist[2*start+1] = 0;
  for (let i=0; i<queue.length; i++) {
    const key = queue[i], from = key >> 1, axis = key & 1;
    for (const [wall,step] of axis ? [[1,-n],[4,n]] : [[2,1],[8,-1]]) {
      let at = from;
      for (let length=1; !(walls[at] & wall); length++) {
        at += step;
        const d = length*pitch;
        const travel = d < speed**2/a ? 2*Math.sqrt(d/a) : 2*speed/a+(d-speed**2/a)/speed;
        const cost = dist[key] + (from === start ? 0 : turn) + travel, next = 2*at+1-axis;
        const goal = goals.includes(at);
        if (cost < dist[next]) {
          dist[next] = cost;
          if (!goal) queue.push(next);
        }
        if (goal) break;
      }
    }
  }
  return Math.min(...goals.flatMap(id => [dist[id*2],dist[id*2+1]]));
}

const official = [
  ['jp22c',16,0.18,7,8,202,85],
  ['jp22s',16,0.09,4,5,198,61],
  ['jp22',32,0.09,14,16,840,240]
];
test('all three MM2022 maps have independent reference cases', () => {
  assert.deepEqual([...contests.ids],official.map(([id])=>id));
  assert.throws(() => contests.get('__proto__'),/Unknown contest map/);
});
for (const [id,n,pitch,low,high,wallCount,steps] of official) {
  test(id + ' matches its start, finish square, wall count and step count, and reaches the time optimum', () => {
    const plan = contests.get(id), {walls,goals} = plan;
    assert.deepEqual([plan.size,plan.pitch,plan.start,walls.length],[n,pitch,n*(n-1),n*n]);
    const expected = new Set();
    for (let x=low; x<=high; x++) for (let y=low; y<=high; y++) expected.add(x+','+y);
    assert.equal(goals.length,expected.size);
    assert.deepEqual(new Set(goals.map(cell => (cell%n)+','+(n-1-Math.floor(cell/n)))),expected);
    let count = 0;
    for (let i=0; i<walls.length; i++) {
      const mask = walls[i];
      assert.ok(Number.isInteger(mask) && mask >= 0 && mask <= 15);
      if (i < n) assert.ok(mask & 1);
      if (i%n === 0) assert.ok(mask & 8);
      if (i%n === n-1) assert.ok(mask & 2);
      else {
        assert.equal(!!(mask & 2),!!(walls[i+1] & 8));
        if (mask & 2) count++;
      }
      if (i+n >= n*n) assert.ok(mask & 4);
      else {
        assert.equal(!!(mask & 4),!!(walls[i+n] & 1));
        if (mask & 4) count++;
      }
    }
    assert.equal(count,wallCount);
    const direction = new Map([[-n,1],[1,2],[n,4],[-1,8]]);
    for (const settings of [config,{...config,turn:0,speed:0.5},{...config,turn:0.6,grip:1}]) {
      const {shortest,fastest,outer} = E.mouseRace(plan,settings);
      assert.equal(outer,null);
      assert.equal(shortest.steps,steps);
      assert.ok(Math.abs(fastest.seconds-bestTime(plan,settings)) < 1e-9);
      for (const {path} of [shortest,fastest]) {
        assert.equal(path[0],plan.start);
        assert.ok(goals.includes(path.at(-1)));
        for (let k=1; k<path.length; k++) {
          const from = path[k-1], bit = direction.get(path[k]-from);
          assert.ok(bit && !(walls[from]&bit));
          assert.ok(!goals.includes(from));
        }
      }
    }
  });
}

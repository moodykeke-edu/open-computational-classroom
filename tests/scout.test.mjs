import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = ['maze-engine.js','mission-scenes.js','scout.js']
  .map(file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')).join('\n');
const load = () => runInNewContext(source + '\n({Scout,MouseContests,Engine:Maze.Engine})');
const {Scout,MouseContests,Engine} = load();
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+' vs '+b);

function checkKnowledge(state,truth) {
  const {size:n,known,walls,visited} = state;
  let unknown = 0;
  for (let p=0; p<n*n; p++) {
    const x = p%n, y = Math.floor(p/n);
    const expected = (y===0 || visited[p-n] ? 1 : 0) | (x===n-1 || visited[p+1] ? 2 : 0)
      | (y===n-1 || visited[p+n] ? 4 : 0) | (x===0 || visited[p-1] ? 8 : 0);
    assert.equal(known[p],visited[p] ? 15 : expected);
    assert.equal(walls[p],known[p] & truth.walls[p]);
    if (!(known[p]&2)) unknown++;
    if (!(known[p]&4)) unknown++;
  }
  assert.equal(state.unknown,unknown);
}

function checkRoute(s,path,confirmed) {
  const moves = [-s.size,1,s.size,-1];
  assert.ok(s.goals.includes(path.at(-1)));
  for (let i=1; i<path.length; i++) {
    const from = path[i-1], dir = moves.indexOf(path[i]-from);
    assert.ok(dir>=0 && !(s.walls[from] & (1<<dir)));
    assert.ok(!s.goals.includes(from));
    if (confirmed) assert.ok(s.known[from] & (1<<dir));
  }
}

test('only arrivals consult the true maze, and start sensing is free and local', () => {
  const {Scout:S,MouseContests:maps} = load(), get = maps.get, reads = [];
  maps.get = id => {
    const plan = get(id);
    plan.walls = new Proxy(plan.walls,{get(target,key){
      reads.push(Number(key));
      return target[key];
    }});
    return plan;
  };
  for (const id of maps.ids) {
    reads.length = 0;
    const truth = get(id), initial = S.create(id), hint = S.view(initial);
    assert.deepEqual(reads,[truth.start]);
    assert.deepEqual([...hint.options],['N']);
    assert.equal(initial.unknown,2*truth.size*(truth.size-1)-2);
    assert.equal(initial.visited.filter(Boolean).length,1);
    assert.equal(initial.used,0);
    assert.equal(initial.starts,0);
    assert.equal(hint.confirmed,null);
    assert.equal(hint.canSprint,false);
    checkKnowledge(initial,truth);
    const one = S.step(initial,'auto');
    assert.equal(one.position,initial.start-truth.size);
    assert.deepEqual(reads,[truth.start,one.position]);
    checkKnowledge(one,truth);
    const stopped = S.step(one,'return');
    S.view(stopped);
    assert.deepEqual(reads,[truth.start,one.position]);
    assert.equal(stopped.known,one.known);
    assert.equal(stopped.position,initial.start);
    assert.equal(stopped.history[0].reason,'return');
    assert.equal(initial.starts,0);
    assert.ok(Object.isFrozen(initial.walls) && Object.isFrozen(initial));
  }
});

test('manual takeover charges per-cell stops, probes and two turns on reversal, with atomic rejection', () => {
  const config = {...Scout.defaults,turn:0.1};
  const initial = Scout.create('jp22s',config);
  config.turn = 0.5;
  const before = JSON.stringify(initial);
  for (const action of ['S','E','W','return','sprint','north',null])
    assert.throws(()=>Scout.step(initial,action));
  assert.equal(JSON.stringify(initial),before);
  assert.throws(()=>Scout.create('unknown'));
  assert.throws(()=>Scout.create('jp22',{...config,mass:0}));
  const first = Scout.step(initial,'auto'), back = Scout.step(first,'S');
  assert.equal(back.position,initial.start);
  assert.equal(back.turns,2);
  assert.equal(back.starts,1);
  near(back.used,2*(2*Math.sqrt(0.09/4)+Scout.probe)+0.2);
  assert.equal(Scout.view(back).canReturn,true);
  const settled = Scout.step(back,'return');
  assert.equal(settled.history[0].turns,2);
  assert.equal(settled.history[0].seconds,back.elapsed);
  assert.equal(settled.elapsed,0);
  assert.equal(settled.heading,null);
  assert.deepEqual([...settled.path],[initial.start]);
});

test('an active fifth launch continues until settled, and a timeout cannot expose another cell', () => {
  let s = Scout.create('jp22c');
  for (let i=1;i<=5;i++) {
    s = Scout.step(s,'N');
    assert.equal(s.starts,i);
    assert.ok(Scout.view(s).canScout);
    s = Scout.step(s,'return');
  }
  assert.equal(Scout.view(s).done,true);
  assert.throws(()=>Scout.step(s,'N'));
  s = Scout.create('jp22c');
  const moves = [];
  while (s.used < s.limit) {
    const previous = s;
    const direction = s.position===s.start ? 'N' : 'S';
    s = Scout.step(s,direction);
    if (s.history.length) {
      assert.equal(s.visited,previous.visited);
      break;
    }
    moves.push(direction);
    assert.ok(moves.length<1000);
  }
  assert.equal(s.history[0].reason,'timeout');
  assert.equal(s.history[0].seconds,420);
  assert.equal(s.history[0].path.length,moves.length+1);
  assert.equal(Scout.view(s).remaining,0);
  assert.equal(Scout.view(s).canReturn,false);
  assert.throws(()=>Scout.step(s,'N'));
});

for (const [id,limit,lengths] of [
  ['jp22c',420,[115,121,105]],
  ['jp22s',600,[115,83,77,69]],
  ['jp22',600,[256,294,332,252]]
]) {
  test(id+' offers an early score and improves it through verification within the clock and launch cap', () => {
    let s = Scout.create(id), early;
    const truth = MouseContests.get(id), optimum = Engine.mouseRace(truth,s.config).fastest;
    const actions = [];
    assert.equal(s.limit,limit);
    for (const [run,steps] of lengths.entries()) {
      for (let i=0; i<steps; i++) {
        const v = Scout.view(s);
        assert.ok(v.canScout && v.options.includes(v.hint));
        assert.equal(v.guide[0],s.position);
        checkRoute(s,v.guide,false);
        assert.ok(v.optimistic.seconds <= optimum.seconds+1e-9);
        assert.ok(!v.confirmed || v.confirmed.seconds >= optimum.seconds-1e-9);
        if (i>0) assert.equal(v.canSprint,false);
        actions.push(v.hint);
        const next = Scout.step(s,v.hint);
        assert.ok(next.unknown<=s.unknown && next.used>s.used);
        assert.equal(next.starts,run+1);
        s = next;
      }
      const view = Scout.view(s), last = s.history.at(-1);
      assert.equal(last.reason,'goal');
      assert.equal(last.kind,'scout');
      assert.equal(last.path.length,steps+1);
      near(last.seconds,steps*s.cellSeconds+last.turns*s.config.turn);
      assert.equal(s.best,null);
      assert.equal(s.position,s.start);
      assert.ok(view.canSprint);
      checkKnowledge(s,truth);
      checkRoute(s,view.confirmed.path,true);
      if (!run) {
        early = Scout.step(s,'sprint');
        assert.equal(early.best,view.confirmed.seconds);
        assert.equal(early.starts,2);
        assert.equal(early.known,s.known);
        assert.equal(Scout.step(early,'sprint').best,early.best);
        assert.throws(()=>Scout.step(Scout.step(s,'N'),'sprint'));
      }
    }
    const v = Scout.view(s);
    s = Scout.step(s,'sprint');
    assert.equal(s.history.at(-1).kind,'sprint');
    assert.equal(s.history.at(-1).reason,'goal');
    near(s.best,Engine.mouseTiming(s.history.at(-1).path,s.config,truth).seconds);
    near(s.best,v.confirmed.seconds);
    assert.ok(s.best < early.best);
    assert.ok(s.used<=s.limit && s.starts<=5);
    near(s.used,s.history.reduce((sum,h)=>sum+h.seconds,0));
    if (id!=='jp22s') near(s.best,optimum.seconds);
    if (s.starts===5) assert.ok(Scout.view(s).done);
    const replay = [...actions,'sprint'].reduce(Scout.step,Scout.create(id));
    assert.deepEqual(replay,s);
    assert.deepEqual(Scout.view(replay),Scout.view(s));
  });
}

test('exploring after a sprint cannot erase a score or start a sprint that exceeds the time left', () => {
  let s = Scout.create('jp22c');
  for (let i=0;i<115;i++) s = Scout.step(s,'auto');
  s = Scout.step(s,'sprint');
  const best = s.best;
  const move = () => { s = Scout.step(s,s.position===s.start ? 'N' : 'S'); };
  while (s.limit-s.used > best-1) move();
  s = Scout.step(s,'return');
  const v = Scout.view(s);
  assert.ok(v.confirmed && v.remaining>0 && !v.canSprint);
  assert.throws(()=>Scout.step(s,'sprint'),/Sprint unavailable/);
  while (s.used<s.limit) move();
  assert.equal(s.history.at(-1).reason,'timeout');
  assert.equal(s.best,best);
});

test('manual action replay is independent of guidance and never computes a race to advance one cell', () => {
  const {Scout:S,Engine:E} = load();
  let s = S.create('jp22');
  E.mouseRace = () => { throw Error('unexpected full race'); };
  for (let i=0;i<50;i++) s = S.step(s,i%2 ? 'S' : 'N');
  s = S.step(s,'return');
  assert.equal(s.history[0].path.length,51);
});

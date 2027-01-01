import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const model = ['maze-engine.js','mission-scenes.js','scout.js'].map(read).join('\n');
const rules = ['scout-book.js','scout-rules.js'].map(read).join('\n');
const {MouseContests,ScoutBook,ScoutRules} = runInNewContext(model+'\n'+rules+'\n({MouseContests,ScoutBook,ScoutRules})');
const {run,at} = ScoutRules;
const right = {order:'RFL',memory:'none'};
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+' vs '+b);

test('rule validation requires an exact permutation and one of the four memory choices', () => {
  for (const rule of [null,undefined,[],{},'RFL',Object.create(right),{...right,bonus:true},
    {order:'RFL'},{memory:'none'},...[null,[],['RFL'],'RLL','RFB','RFL ','rfl','toString'].map(order=>({...right,order})),
    ...[null,['fresh'],false,'__proto__','none ','FRESH'].map(memory=>({...right,memory}))])
    assert.throws(()=>run('jp22c',rule),/Invalid scout rule/);
  assert.throws(()=>run('missing',right));
  const original = {...right}, r = run('jp22c',original);
  original.order = 'LFR';
  assert.equal(r.rule.order,'RFL');
  for (const k of [NaN,null,-1,1.5,'2',r.steps+1]) assert.throws(()=>at(r,k),{name:'RangeError'});
});

test('the rules read no hidden edges and never invoke route guidance', () => {
  const {Scout,MouseContests:maps} = runInNewContext(model+'\n({Scout,MouseContests})');
  const get = maps.get, reads = [];
  maps.get = id => {
    const plan = get(id);
    plan.walls = new Proxy(plan.walls,{get(target,key) {
      reads.push(Number(key));
      return target[key];
    }});
    return plan;
  };
  const local = runInNewContext(rules+'\nScoutRules',{
    Scout:{...Scout,view(){throw Error('Unexpected guidance');}}
  });
  for (const memory of ['none','fresh','least','stack']) {
    reads.length = 0;
    const r = local.run('jp22s',{...right,memory}), last = local.at(r,r.steps);
    assert.deepEqual(reads,[...new Set(last.path)]);
    const earlier = local.at(r,4);
    assert.equal(earlier.state.visited.filter(Boolean).length,5);
    assert.ok(earlier.state.unknown>last.state.unknown);
    for (const c of earlier.choices) assert.equal(c.visits,c.relative==='B' ? 1 : 0);
  }
});

for (const [id,k,position,heading,action,steps,turns,visited] of [
  ['jp22c',5,211,'E','S',247,110,183],
  ['jp22s',4,176,'N','E',111,48,100],
  ['jp22',1,960,'N','E',263,68,253]
]) {
  test(id+' first junction and proof of a right-hand cycle', () => {
    const r = run(id,right), start = at(r,0), fork = at(r,k), last = at(r,r.steps);
    assert.deepEqual([r.reason,r.loopStart,r.steps,r.turns,r.visited],['loop',1,steps,turns,visited]);
    assert.deepEqual([start.position,start.heading,start.action],[start.state.start,'N','N']);
    for (let j=0;j<k;j++) assert.equal(at(r,j).choices.filter(c=>c.relative!=='B').length,1);
    assert.deepEqual([fork.position,fork.heading,fork.action],[position,heading,action]);
    assert.deepEqual(Array.from(fork.choices,c=>c.relative),['R','F','B']);
    assert.deepEqual(Array.from(fork.choices,c=>c.visits),[0,0,1]);
    assert.equal(last.action,null);
    assert.equal(last.backtrack,false);
    const earlier = at(r,r.loopStart);
    assert.deepEqual([last.position,last.heading],[earlier.position,earlier.heading]);
    assert.ok(last.state.unknown<earlier.state.unknown);
  });
}

test('fresh remembers the visited set, so matching position and heading alone do not prove a loop', () => {
  const r = run('jp22s',{...right,memory:'fresh'});
  const first = at(r,1), again = at(r,111);
  assert.deepEqual([first.position,first.heading],[again.position,again.heading]);
  assert.notDeepEqual(first.state.visited,again.state.visited);
  assert.deepEqual([r.reason,r.steps,r.loopStart],['goal',199,null]);
  for (const [id,start,end] of [['jp22c',253,267],['jp22',890,970]]) {
    const loop = run(id,{...right,memory:'fresh'});
    assert.deepEqual([loop.reason,loop.loopStart,loop.steps],['loop',start,end]);
    const a = at(loop,start), b = at(loop,end);
    assert.equal(a.position,b.position);
    assert.equal(a.heading,b.heading);
    assert.deepEqual(a.state.visited,b.state.visited);
  }
});

test('a partial timed-out move consumes time but does not change the final cell, facing or distance', () => {
  const r = run('jp22',{...right,memory:'least'});
  assert.deepEqual([r.reason,r.steps,r.turns,r.seconds,r.loopStart],['timeout',1309,471,600,null]);
  assert.equal(r.book.actions.length,r.steps+1);
  const before = ScoutBook.at(r.book,r.steps), end = at(r,r.steps);
  assert.equal(end.state,r.book.state);
  assert.equal(end.state.used,end.state.limit);
  assert.ok(before.used<r.seconds);
  assert.deepEqual(end.path,before.path);
  assert.deepEqual([end.position,end.heading,end.action],[before.position,before.heading,null]);
  assert.deepEqual(end.state.visited,before.visited);
});

test('DFS backs up cell by cell and stops on the first goal even after the recorder resets', () => {
  for (const [id,firstBack,steps] of [['jp22c',33,275],['jp22s',24,241],['jp22',13,1056]]) {
    const r = run(id,{...right,memory:'stack'}), end = at(r,steps);
    assert.deepEqual([r.reason,r.steps],['goal',steps]);
    assert.equal(end.state.position,end.state.start);
    assert.ok(end.state.goals.includes(end.position));
    assert.equal(end.action,null);
    assert.equal(end.backtrack,false);
    assert.equal(at(r,firstBack-1).backtrack,false);
    assert.equal(at(r,firstBack).backtrack,true);
    assert.equal(at(r,firstBack+1).position,at(r,firstBack-1).position);
    assert.deepEqual(ScoutBook.open(ScoutBook.save(r.book)).state,end.state);
  }
});

test('all 72 map, order and memory combinations follow local priorities and replay deterministically', () => {
  const compass = 'NESW', relative = 'FRBL';
  for (const id of MouseContests.ids) {
    const {walls,size:n} = MouseContests.get(id), delta = [-n,1,n,-1];
    for (const order of ['RFL','RLF','FRL','FLR','LRF','LFR']) for (const memory of ['none','fresh','least','stack']) {
      const r = run(id,{order,memory}), final = at(r,r.steps), {path} = final;
      assert.equal(path.length,r.steps+1);
      const seen = new Map(), counts = new Map(), stack = [path[0]];
      let turns = 0, facing = 0;
      for (let i=0;i<=r.steps;i++) {
        const p = path[i];
        counts.set(p,(counts.get(p)??0)+1);
        if (memory==='none' || memory==='fresh') {
          const key = [p,facing,memory==='fresh' ? counts.size : 0].join('/');
          if (r.reason==='loop' && i===r.steps) assert.equal(seen.get(key),r.loopStart);
          else assert.equal(seen.has(key),false);
          seen.set(key,i);
        }
        if (i===r.steps) break;
        assert.ok(!final.state.goals.includes(p));
        const dir = delta.indexOf(path[i+1]-p);
        assert.equal(compass[dir],r.book.actions[i]);
        const exits = delta.map((d,index)=>({index,cell:p+d,visits:counts.get(p+d)??0,
          rel:relative[(index-facing+4)%4]})).filter(e=>!(walls[p]&(1<<e.index)));
        const available = exits.filter(e=>exits.length===1 || e.rel!=='B');
        const rank = e => memory==='least' ? e.visits : memory==='none' ? 0 : Number(e.visits>0);
        available.sort((a,b)=>rank(a)-rank(b) || order.indexOf(a.rel)-order.indexOf(b.rel));
        if (memory==='stack' && available[0].visits>0) {
          stack.pop();
          assert.equal(path[i+1],stack.at(-1));
        } else {
          assert.equal(dir,available[0].index);
          if (memory==='stack') stack.push(path[i+1]);
        }
        if (i && dir!==facing) turns += Math.abs(dir-facing)===2 ? 2 : 1;
        facing = dir;
      }
      assert.equal(turns,r.turns);
      assert.equal(counts.size,r.visited);
      assert.equal(final.heading,compass[facing]);
      if (r.reason!=='timeout') close(r.seconds,r.steps*final.state.cellSeconds+r.turns*final.state.config.turn);
      const k = Math.floor(r.steps/2), frame = at(r,k);
      assert.deepEqual(frame.state,ScoutBook.at(r.book,k));
      assert.deepEqual(frame.path,path.slice(0,k+1));
      assert.equal(frame.action,r.book.actions[k]);
      for (const c of frame.choices)
        assert.equal(c.visits,frame.path.filter(p=>p===frame.position+delta[compass.indexOf(c.dir)]).length);
    }
  }
});

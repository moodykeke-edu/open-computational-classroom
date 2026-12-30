import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const html=readFileSync(new URL('../life-lab.html',import.meta.url),'utf8');
const source=html.match(/<script id="life-model">([\s\S]*?)<\/script>/)[1];
const Life=runInNewContext(source+'\nLife');
const {block,blinker}=Life.presets;
const plain=value=>JSON.parse(JSON.stringify(value));
const single=(step,seed=block)=>({version:'occ-life-1',step,seed});
const pair=(step,reference=block,seed=reference,origin=47)=>({...single(step,seed),reference,origin});
const save=run=>plain({history:run.checkpoint(),states:run.snapshots().slice(1)});
const first=run=>plain(run.firstDifference);

test('the first discrepancy uses actual coordinates ordered by y then x, not population or input order',()=>{
  const a=[[3,1],[-9,0],[8,-2],[9,-5]],b=[[9,-5],[-10,0],[-7,-2],[7,-2]];
  const run=Life.timeline(pair(0,a,b));
  const expected={step:0,x:-7,y:-2,a:false,b:true,nA:null,nB:null,count:6};
  assert.deepEqual(first(run),expected);
  run.firstDifference.x=5;
  run.checkpoint().firstDifference.y=0;
  assert.deepEqual(first(run),expected);
  run.advance();
  assert.deepEqual(first(run),expected);
  assert.equal(run.current.layer.difference,0);
  assert.equal(Life.timeline(single(0)).firstDifference,null);
  assert.equal(Life.timeline(pair(0,a,[...a].reverse())).firstDifference,null);
});

test('eight neighbors exclude the cell itself and the comparison clock stays exact beyond safe integers',()=>{
  const square=Array.from({length:9},(_,i)=>[i%3-1,Math.floor(i/3)-1]);
  const start=Number.MAX_SAFE_INTEGER,step='9007199254740992';
  const base=pair(start,square),run=Life.timeline(base);
  run.append(pair(step,[[0,0],[1,0]],[]));
  const expected={step,x:0,y:0,a:true,b:false,nA:8,nB:8,count:2};
  assert.deepEqual(first(run),expected);
  assert.equal(Life.absolute(run.current.state),'9007199254741039');
  const {history,states}=save(run);
  const copy=Life.reopen(base,history,states);
  assert.deepEqual(first(copy),expected);
  assert.ok(copy.seek(BigInt(start)));
  assert.equal(copy.firstDifference,null);
  assert.ok(copy.seek(BigInt(step)));
  assert.deepEqual(first(copy),expected);
});

test('rewinding, saving and branching never reveal a future event or keep a discarded one',()=>{
  const base=pair(0),run=Life.timeline(base);
  run.append(pair(1));
  run.append(pair(2));
  run.append(pair(3,block,block.slice(1)));
  run.append(pair(4));
  const old={step:3,x:0,y:0,a:true,b:false,nA:3,nB:3,count:1};
  assert.deepEqual(first(run),old);
  assert.ok(run.seek(1n));
  const {history,states}=save(run);
  assert.equal(run.firstDifference,null);
  assert.equal(history.firstDifference,null);
  assert.throws(()=>Life.reopen(base,{...history,firstDifference:old},states));
  const restored=Life.reopen(base,history,states);
  assert.equal(restored.firstDifference,null);
  assert.ok(restored.seek(3n));
  assert.deepEqual(first(restored),old);
  restored.seek(1n);
  restored.advance();
  assert.equal(restored.seek(3n),false);
  restored.append(pair(3));
  assert.equal(restored.firstDifference,null);
  restored.append(pair(4,[],[[8,-2]]));
  assert.deepEqual(first(restored),{step:4,x:8,y:-2,a:false,b:true,nA:0,nB:0,count:1});
  restored.seek(2n);
  restored.append(pair(3,block,[]));
  assert.deepEqual(first(restored),{...old,count:4});
});

test('the first witness survives loss of its predecessor and eviction from the 512-frame window',()=>{
  const base=pair(0),run=Life.timeline(base);
  run.append(pair(1,block,block.slice(1)));
  const expected=first(run);
  for(let i=2;i<=512;i++)run.append(pair(i));
  const boundary=save(run);
  assert.equal(boundary.history.first.step,1);
  const copy=Life.reopen(base,boundary.history,boundary.states);
  assert.deepEqual(first(copy),expected);
  const wrong={...expected,nA:4,nB:4};
  assert.throws(()=>Life.reopen(base,{...boundary.history,firstDifference:wrong},boundary.states));
  copy.append(pair(513));
  const {history,states}=save(copy);
  assert.equal(history.first.step,2);
  assert.deepEqual(history.firstDifference,expected);
  const expired=Life.reopen(base,history,states);
  assert.ok(expired.seek(2n));
  assert.deepEqual(first(expired),expected);
  expired.advance();
  assert.deepEqual(first(expired),expected);
  for(const patch of [{nA:9,nB:9},{nA:1,nB:2},{a:false},{count:0},{x:1.5},{step:-1}]){
    const firstDifference={...expected,...patch};
    assert.throws(()=>Life.reopen(base,{...history,firstDifference},states));
  }
});

test('a legacy checkpoint beginning midway reports only what its retained window shows',()=>{
  const base=pair(0,block,[]),history={first:pair(10),count:3,cursor:2};
  const identical=Life.reopen(base,history);
  assert.equal(identical.firstDifference,null);
  const custom=Life.reopen(base,history,[pair(11),pair(12,[],[[1,1]])]);
  assert.deepEqual(first(custom),{step:12,x:1,y:1,a:false,b:true,nA:3,nB:3,count:1});
  const partial=Life.reopen(base,{...history,first:pair(10,[],blinker)});
  const expected={step:10,x:-1,y:0,a:false,b:true,nA:null,nB:null,count:3};
  assert.deepEqual(first(partial),expected);
  assert.deepEqual(first(Life.reopen(base,plain(partial.checkpoint()))),expected);
  assert.equal(Life.reopen(single(0),{first:single(10),count:1,cursor:0}).firstDifference,null);
});

test('reopening checks retained evidence against the actual paired frames, even after reconvergence',()=>{
  const base=pair(0),run=Life.timeline(base);
  run.append(pair(1,block,[]));
  run.append(pair(2));
  const {history,states}=save(run);
  for(const patch of [{step:2},{step:0},{x:1},{y:1},{a:false,b:true},{count:3},{extra:42},
    {nA:1,nB:1},{nA:null,nB:null},{nA:3.5,nB:3.5}]){
    const firstDifference={...history.firstDifference,...patch};
    assert.throws(()=>Life.reopen(base,{...history,firstDifference},states));
  }
  assert.throws(()=>Life.reopen(base,{...history,firstDifference:null},states));
  assert.throws(()=>Life.reopen(base,history,[pair(1),pair(2)]));
  assert.deepEqual(first(Life.reopen(base,history,states)),history.firstDifference);
});

test('custom frames have one version, mode, clock origin and consecutive elapsed times',()=>{
  const base=pair(0),history={first:base,count:3,cursor:0},last=pair(2);
  const valid=[pair(1),last];
  for(const broken of [single(2),{...last,version:'occ-life-2'},{...last,origin:48},{...last,step:1},
    {...last,step:3},{...last,step:'2'},{...last,unknown:true},{...last,reference:[[1,1],[1,1]]},
    {...last,seed:[[0.5,1]]},{...last,reference:[[Number.MAX_SAFE_INTEGER,0]]}]){
    assert.throws(()=>Life.reopen(base,history,[pair(1),broken]));
  }
  assert.throws(()=>Life.reopen(base,history,valid.slice(1)));
  assert.throws(()=>Life.reopen(single(0),{...history,first:single(0)},valid));
  const restored=Life.reopen(base,history,valid);
  assert.equal(restored.firstDifference,null);
  assert.equal(restored.history().max,2n);
  const sparse=Array.from({length:65537},(_,i)=>[i,0]);
  assert.throws(()=>Life.reopen(base,{...history,count:2},[pair(1,sparse)]),/budget/);
});

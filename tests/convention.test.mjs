import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const source=["world-grid.js","convention.js"].map(file=>readFileSync(new URL("../"+file,import.meta.url),"utf8")).join("\n");
const {lab,random}=runInNewContext(source+"\n({lab:occConvention,random:WorldGrid.random})");
const defaults=lab.initial();

test("signal trials bound inputs before evolution and isolate runs from edits",()=>{
  for(const bad of [null,{},[],{seed:0x100000000},{seed:-1},{seed:"42"},{seed:1.5},
    {generations:0},{generations:129},{generations:NaN},{symbols:0},{symbols:5},{symbols:2.1},
    {noise:-1},{noise:101},{noise:true},{cost:Infinity},{cost:31},{cost:-1},{cost:null}]){
    const trial=bad&&Object.keys(bad).length?{...defaults,...bad}:bad;
    assert.throws(()=>lab.compare(trial),/conditions/);
  }
  const input=Object.freeze({...defaults,seed:0xffffffff,generations:128});
  const result=lab.compare(input);
  assert.equal(result.history.length,129);
  assert.equal(result.otherSeed,0);
  assert.deepEqual(result.other,lab.run({...input,seed:0}).history.at(-1));
  const original=JSON.stringify(result.history[1]);
  result.options.symbols=1;
  result.history[0].read.fill(7);
  result.history[0].send.fill(7);
  assert.equal(JSON.stringify(result.history[1]),original);
  const rerun=lab.compare(JSON.parse(JSON.stringify(input)));
  assert.equal(JSON.stringify(rerun.history[1]),original);
  assert.deepEqual(rerun,lab.compare(input));
});

// Independently enumerate all possible replacement symbols on each of the four targets.
function wins(send,read,noise){
  let count=0;
  for(let goal=0;goal<4;goal++){
    for(let replacement=0;replacement<read.length;replacement++){
      if(read[send[goal]]===goal)count+=100-noise;
      if(read[replacement]===goal)count+=noise;
    }
  }
  return count;
}

test("founders compete against the entire opposing group, vocabulary cost affects senders only",()=>{
  for(const options of [defaults,{seed:6,symbols:3,generations:1,noise:71,cost:23},
    {seed:7,symbols:2,generations:1,noise:28,cost:4},{...defaults,noise:100,cost:30}]){
    const {seed,symbols,noise,cost}=options;
    const rng=random(seed);
    const found=(length,n)=>Array.from({length:12},()=>Array.from({length},()=>Math.floor(rng()*n)));
    const senders=found(4,symbols),readers=found(symbols,4);
    const units=400*symbols;
    const total=xs=>xs.reduce((a,b)=>a+b,0);
    const scores=senders.map(send=>readers.map(read=>wins(send,read,noise)));
    const sending=scores.map((row,i)=>total(row)-cost*(new Set(senders[i]).size-1)*units*12/100);
    const reading=readers.map((_,j)=>total(scores.map(row=>row[j])));
    const first=lab.run(options).history[0];
    assert.deepEqual([...first.send],senders[sending.indexOf(Math.max(...sending))]);
    assert.deepEqual([...first.read],readers[reading.indexOf(Math.max(...reading))]);
    assert.equal(first.mean,total(scores.flat())/(units*144));
  }
});

test("balanced targets, clean and noisy pairs, capacity bounds and frozen swaps agree with channel enumeration",()=>{
  for(const symbols of [1,2,3,4]){
    for(const noise of [0,19,80,100]){
      const input={...defaults,symbols,noise,seed:symbols+noise};
      const {options,history,other,swap,swapMean,cut}=lab.compare(input);
      assert.deepEqual({...options},input);
      assert.equal(history.length,input.generations+1);
      const chance=(send,read,p)=>wins(send,read,p)/(400*symbols);
      for(const [i,row] of history.entries()){
        assert.equal(row.generation,i);
        assert.equal(row.send.length,4);
        assert.equal(row.read.length,symbols);
        assert.ok(row.send.every(v=>Number.isInteger(v)&&v>=0&&v<symbols));
        assert.ok(row.read.every(v=>Number.isInteger(v)&&v>=0&&v<4));
        assert.equal(row.used,new Set(row.send).size);
        assert.equal(row.clean,chance(row.send,row.read,0));
        assert.ok(row.clean<=row.used/4);
        assert.equal(row.pair,chance(row.send,row.read,noise));
        assert.ok(row.mean>=0&&row.mean<=((100-noise)*symbols+noise)/400);
        if(symbols===1||noise===100){
          assert.equal(row.pair,0.25);
          assert.equal(row.mean,0.25);
        }
      }
      const last=history.at(-1);
      assert.equal(swap,chance(last.send,other.read,noise));
      assert.equal(cut,chance([0,0,0,0],last.read,noise));
      assert.equal(cut,0.25);
      const home=lab.run(input),guest=lab.run({...input,seed:input.seed+1});
      assert.deepEqual(history,home.history);
      assert.deepEqual(other,guest.history.at(-1));
      let cross=0;
      for(const sender of home.senders)for(const reader of guest.readers)cross+=wins(sender,reader,noise);
      assert.equal(swapMean,cross/(144*400*symbols));
    }
  }
});

test("truncating a trial preserves its prefix, and uniform replacement preserves cost-free rankings below total noise",()=>{
  const trial=lab.run(defaults);
  assert.deepEqual(lab.run({...defaults,generations:7}).history,trial.history.slice(0,8));
  const noisy=lab.run({...defaults,noise:99});
  for(const [i,row] of trial.history.entries()){
    assert.deepEqual(noisy.history[i].send,row.send);
    assert.deepEqual(noisy.history[i].read,row.read);
  }
  assert.equal(trial.history[0].pair,0.25);
  assert.equal(trial.history[0].mean,145/576);
  assert.equal(trial.history.at(-1).pair,1);
  assert.equal(trial.history.at(-1).mean,420/576);
  const costly=lab.run({...defaults,cost:30}).history.at(-1);
  assert.equal(costly.used,1);
  assert.equal(costly.pair,0.25);
  const lowCost={...defaults,cost:5};
  const quiet=lab.run(lowCost).history.at(-1);
  const interference=lab.run({...lowCost,noise:50}).history.at(-1);
  assert.equal(quiet.used,4);
  assert.equal(interference.used,3);
  assert.equal(interference.pair,0.5);
});

test("two perfect pairs can fail every exchanged target or share a convention, and convergence is not guaranteed",()=>{
  for(const [seed,expected] of [[0,0],[13,1]]){
    const {history,other,swap}=lab.compare({...defaults,seed});
    assert.equal(history.at(-1).pair,1);
    assert.equal(other.pair,1);
    assert.equal(swap,expected);
  }
  assert.equal(lab.run({...defaults,seed:9}).history.at(-1).pair,0.75);
  const early=lab.compare({...defaults,seed:20,generations:1});
  assert.equal(early.history[1].pair,0.75);
  assert.equal(early.other.pair,0.75);
  assert.equal(early.swap,1);
});

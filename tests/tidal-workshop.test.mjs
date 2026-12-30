import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const read=name=>readFileSync(new URL(name,import.meta.url),"utf8").replaceAll("\r\n","\n");
const {Tide,Workshop}=runInNewContext(read("../tidal-engine.js")+"\n"+read("../tidal-workshop.js")+"\n({Tide,Workshop})");
const plain=x=>JSON.parse(JSON.stringify(x));

test("the endgame challenge is reachable and both paths reproduce all five rounds",()=>{
  for(const save of [false,true]){
    const trial=Workshop.trial(save);
    assert.deepEqual(plain(trial.before.score),[18,18]);
    assert.deepEqual(plain(trial.before.energy),[3,4]);
    assert.deepEqual(plain(trial.fourth.points),save?[9,3]:[9,2]);
    assert.deepEqual(plain(trial.fourth.next.energy),save?[5,2]:[2,2]);
    assert.equal(trial.plans,save?630:90);
    const last=trial.last.next.score;
    assert.deepEqual(plain(last),save?[42,23]:[38,22]);
    const back=trial.moves.reduce((w,[left,right])=>Tide.step(w,left,right).next,Tide.initial());
    assert.deepEqual(back,trial.last.next);
    const s=trial.fourth.next,b=trial.moves[4][1];
    const margins=Tide.legal(s,0).map(a=>Tide.step(s,a,b).points.reduce((x,y)=>x-y));
    assert.equal(Math.max(...margins),save?13:9);
  }
});
test("moving one opposing light reverses the value of splitting",()=>{
  const {before,moves}=Workshop.trial(true),[a,b]=moves[3];
  assert.equal(Tide.legal(before,0).length,360);
  for(const [rivalLights,expected,margin] of [[[1,1,0],8,7],[[0,2,0],11,9]]){
    const rival={...b,lights:rivalLights};
    assert.deepEqual(plain(Tide.step(before,a,rival).points),[9,3]);
    assert.deepEqual(plain(Tide.step(before,{...a,ships:[3,0,1]},rival).points),[expected,3]);
    assert.equal(Tide.best(before,0,rival).margin,margin);
  }
});

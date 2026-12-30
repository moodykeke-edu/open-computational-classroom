import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

function read(name,object){
  return runInNewContext(readFileSync(new URL("../"+name,import.meta.url),"utf8")+"\n"+object);
}
const lab=read("evidence.js","evidenceLab");
const pilot=read("teacher.js","pilotLog");

test("both wirings fit all 256 passive histories, interventions distinguish them only where recorded",()=>{
  for(let i=0;i<256;i++){
    const base={...lab.initial(),source:i.toString(2).padStart(8,"0")};
    for(const mode of ["sequence","odd","count"]){
      assert.equal(lab.compare({...base,mode}).distinguishable,false);
      for(let j=0;j<8;j++){
        const result=lab.compare({...base,mode,mask:1<<j});
        assert.equal(result.distinguishable,mode!=="odd"||j%2===0);
        assert.equal(result.baseline,base.source);
        assert.equal(result.flag[j],String(1-Number(base.source[j])));
      }
    }
  }
});

test("a paired swap is visible in order and invisible in totals, replay verifies readings",()=>{
  const trial={...lab.initial(),mask:3,prediction:"A < B",revision:"same count"};
  const full=lab.pack(trial);
  assert.equal(full.expected.a,"10101001");
  assert.equal(full.expected.b,"01101001");
  const count=lab.pack({...trial,mode:"count"});
  assert.equal(count.expected.a,"4");
  assert.equal(count.expected.b,"4");
  assert.equal(count.expected.distinguishable,false);
  assert.deepEqual(lab.restore(JSON.parse(JSON.stringify(count))),count.trial);
  for(const [k,v] of Object.entries({a:"3",baseline:"00000000",b:4,flag:"1",distinguishable:true})){
    assert.throws(()=>lab.restore({...count,expected:{...count.expected,[k]:v}}));
  }
  for(const bad of [{source:"01010102"},{source:""},{mask:0},{mask:256},{mask:.5},{mode:"other"},{revision:"x".repeat(601)}]){
    assert.throws(()=>lab.pack({...trial,...bad}));
  }
});

const observation={lesson:"flags",support:"dry",device:"mixed",obstacle:"measure",
  prep:6,duration:15,total:6,predict:5,replay:4,transfer:3,help:1};
test("teacher-only pilot report recomputes independent counts and rejects unobserved or false results",()=>{
  const report=pilot.record({...observation,student:"drop",school:"drop"});
  assert.equal(report.rates.replay,66.7);
  assert.equal(report.rates.transfer,50);
  assert.equal(JSON.stringify(report).includes("drop"),false);
  assert.deepEqual({...pilot.read(JSON.parse(JSON.stringify(report)))},observation);
  assert.throws(()=>pilot.read({...report,rates:{...report.rates,help:0}}));
  for(const bad of [{total:0},{predict:undefined},{transfer:7},{help:-1},{support:"alone",duration:0},
    {device:"private"},{lesson:"__proto__"},{prep:"10"},{duration:2.5}]){
    assert.throws(()=>pilot.record({...observation,...bad}));
  }
});

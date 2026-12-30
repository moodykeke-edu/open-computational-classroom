import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const source=["../tidal-engine.js","../tidal-horizon.js"].map(name=>readFileSync(new URL(name,import.meta.url),"utf8")).join("\n");
const {Tide,Horizon}=runInNewContext(source+"\n({Tide,Horizon})");
const near=(a,b,tolerance=2e-9)=>assert.ok(Math.abs(a-b)<tolerance,a+" vs "+b);

// Collapse only equivalent remaining budgets. Children still use the real simultaneous settlement.
function tag(state,i) {
  const e=Math.min(state.energy[i],12-2*(state.round-1));
  const b=state.blocked[i];
  return state.round===5 && e<3 ? 0 : e*10+(Tide.cost(b)<=e?b:0);
}
function delivery(x,y,prices) {
  let sum=0;
  for(let k=0;k<3;k++){
    const inLane=x.ships[k]+(x.t===k+1?2:0)-y.lights[k]-(y.t===k+4?2:0);
    sum+=prices[k]*Math.min(3,Math.max(0,inLane));
  }
  return sum;
}
function audit(root,budget) {
  const table=new Map(),counts=[0,0,0,0,0];
  let largest=0,pivots=0;
  function visit(s){
    if(s.round===6)return {lower:0,upper:0};
    const x=tag(s,0),y=tag(s,1);
    if(x>y){
      const state={round:s.round,energy:[...s.energy].reverse(),blocked:[...s.blocked].reverse(),score:[...s.score].reverse()};
      const v=visit(state);
      return {lower:-v.upper,upper:-v.lower};
    }
    const id=[s.round,x,y].join("/");
    if(table.has(id))return table.get(id);
    const a=Horizon.solve(s,0,budget),b=Horizon.solve(s,1,budget);
    near(a.lower,-b.upper);
    near(b.lower,-a.upper);
    assert.ok(a.lower<=a.upper);
    counts[s.round-1]++;
    pivots=Math.max(pivots,a.pivots);
    largest=Math.max(largest,a.upper-a.lower);
    const prices=Tide.values(s.round);
    const actions=[a,b].map(sol=>{
      near(sol.probs.reduce((x,y)=>x+y,0),1);
      assert.ok(sol.probs.every(p=>Number.isFinite(p)&&p>=0));
      assert.equal(sol.pairs,a.actions.length*b.actions.length);
      assert.ok(sol.reducedPairs>0&&sol.reducedPairs<=sol.pairs);
      assert.ok(sol.pivots<=budget);
      return sol.actions.map((action,i)=>({...action,p:sol.probs[i]}));
    });
    const tactics=actions.map(list=>new Map(list.map(action=>[action.t,action])));
    const future=[];
    for(const [t,left] of tactics[0]){
      future[t]=[];
      for(const [u,right] of tactics[1])future[t][u]=visit(Tide.step(s,left,right).next);
    }
    const pos=actions.map(list=>list.filter(move=>move.p>0));
    const delta=(left,right)=>delivery(left,right,prices)-delivery(right,left,prices);
    // Check ALL original pure responses, including every split.
    let lower=Infinity,upper=-Infinity;
    for(const right of actions[1]){
      let value=0;
      for(const left of pos[0])value+=left.p*(delta(left,right)+future[left.t][right.t].lower);
      lower=Math.min(lower,value);
    }
    for(const left of actions[0]){
      let value=0;
      for(const right of pos[1])value+=right.p*(delta(left,right)+future[left.t][right.t].upper);
      upper=Math.max(upper,value);
    }
    near(a.lower,lower,2e-10);
    near(a.upper,upper,2e-10);
    const result={lower:a.lower,upper:a.upper};
    table.set(id,result);
    return result;
  }
  const bounds=visit(root);
  return {counts,largest,pivots,...bounds};
}

test("backward induction bounds survive every original pure response at all reachable canonical states",t=>{
  const state=Tide.initial(),before=JSON.stringify(state);
  const start=performance.now(),opening=Horizon.solve(state,0);
  t.diagnostic("Cold opening "+(performance.now()-start).toFixed(1)+" ms");
  assert.equal(opening.iterations,2048);
  assert.equal(opening.pairs,396900);
  assert.ok(opening.reducedPairs<opening.pairs);
  const split=opening.actions.reduce((p,a,i)=>a.ships.includes(4)?p:p+opening.probs[i],0);
  assert.ok(split>0.5);
  assert.deepEqual(opening.actions,Tide.legal(state,0));
  assert.ok(opening.lower<=0&&opening.upper>=0);
  const auditResult=audit(state,2048);
  t.diagnostic(JSON.stringify(auditResult));
  assert.deepEqual(auditResult.counts,[1,28,190,231,78]);
  assert.ok(auditResult.largest<1e-7);
  assert.equal(JSON.stringify(state),before);
  const action=Tide.sample(opening,1-Number.EPSILON);
  Tide.step(state,action,Tide.sample(Horizon.solve(state,1),.5));
  opening.probs.fill(0);
  opening.actions[0].ships[0]=100;
  assert.deepEqual(Horizon.solve(state,0),Horizon.solve(state,0,2048));
});

test("limited pivots propagate a wider but valid bound even on asymmetric subgames",()=>{
  const s={round:4,energy:[2,7],blocked:[1,4],score:[10,2]};
  const limited=audit(s,1),sol=Horizon.solve(s,0);
  assert.ok(limited.lower<=sol.lower+1e-9 && limited.upper>=sol.upper-1e-9);
  assert.ok(limited.upper-limited.lower>1);
  assert.deepEqual(sol,Horizon.solve({...s,score:[5,16]},0));
  const mirror=Horizon.solve({round:4,energy:[7,2],blocked:[4,1],score:[2,10]},1);
  assert.deepEqual(sol,mirror);
  const restored=Horizon.solve({...s,energy:[2,6],blocked:[0,4]},0);
  assert.deepEqual(sol,restored);
});

test("final round ignores reserve value and validates terminal states, sides and pivot caps",()=>{
  const s={round:5,energy:[4,4],blocked:[0,2],score:[13,22]};
  const a=Horizon.solve(s,0);
  assert.deepEqual(a,Horizon.solve({...s,energy:[12,4]},0));
  near(a.lower,21/85);
  near(a.upper,21/85);
  for(const n of [0,-1,1.25,NaN,65537])assert.throws(()=>Horizon.solve(s,0,n));
  assert.throws(()=>Horizon.solve(s,2));
  assert.throws(()=>Horizon.solve({...s,round:6},0));
  assert.throws(()=>Horizon.solve({...s,energy:[13,8]},0));
});

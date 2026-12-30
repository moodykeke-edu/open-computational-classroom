import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const Tide = runInNewContext(readFileSync(new URL("../tidal-engine.js",import.meta.url),"utf8")+"\nTide");
const plain = value => JSON.parse(JSON.stringify(value));
const move = (t=0,ships=[2,1,1],lights=[0,2,0]) => ({ships,lights,t});
const close = (left,right) => assert.ok(Math.abs(left-right)<1e-9, left+" vs "+right);

test("symmetric opening, independent values, all distinct legal allocations and resource tiers",()=>{
  const s = Tide.initial();
  assert.deepEqual(plain(s),{round:1,energy:[8,8],blocked:[0,0],score:[0,0]});
  const lanes = [[3,2,1],[1,3,3],[2,2,2],[3,1,2],[1,3,2]];
  assert.deepEqual(lanes.map((_,i)=>plain(Tide.values(i+1))),lanes);
  Tide.values(1)[0]=1;
  assert.deepEqual(plain(Tide.values(1)),lanes[0]);
  assert.deepEqual([0,1,2,3,4,5,6].map(Tide.cost),[0,4,4,4,3,3,3]);
  const keys = xs=>new Set(xs.map(x=>JSON.stringify(x))).size;
  const xs = Tide.legal(s,0);
  assert.equal(keys(xs),630);
  assert.equal(keys(xs.map(a=>a.ships)),15);
  assert.equal(keys(xs.map(a=>a.lights)),6);
  assert.deepEqual(xs,Tide.legal(s,1));
  xs[0].ships[0]=99;
  assert.equal(xs[1].ships[0],4);
  for(const [energy,blocked,count] of [[0,0,90],[2,1,90],[3,1,360],[3,6,270],[4,3,540],[12,0,630]]){
    const list=Tide.legal({...s,energy:[8,energy],blocked:[0,blocked]},1);
    assert.equal(list.length,count);
    for(const a of list)assert.ok(!a.t||a.t!==blocked&&Tide.cost(a.t)<=energy);
  }
});

test("simultaneous interception includes reinforcements and opposing spotlights, with no input mutation",()=>{
  const s=Tide.initial(),a=move(1),b=move(4,[1,2,1],[1,0,1]);
  const before=plain([s,a,b]);
  const result=Tide.step(s,a,b);
  assert.deepEqual(plain(result),{
    next:{round:2,blocked:[1,4],energy:[6,7],score:[5,4]},
    points:[5,4],through:[[1,1,0],[1,0,1]],caught:[[3,0,1],[0,2,0]],spent:[4,3]
  });
  assert.deepEqual(plain([s,a,b]),before);
  const reverse=Tide.step(s,b,a);
  for(const key of ["points","through","caught","spent"])assert.deepEqual(reverse[key],result[key].slice().reverse());
  assert.throws(()=>Tide.step(result.next,a,move()));
  assert.throws(()=>Tide.step(result.next,move(),b));
  const again=Tide.step(result.next,move(),move()).next;
  assert.deepEqual(plain(again.blocked),[0,0]);
  assert.doesNotThrow(()=>Tide.step(again,a,b));
});

test("the five-round budget only funds four boosts and no recharge occurs after the final round",()=>{
  let state=Tide.initial();
  for(const [t,energy] of [[1,[6,10]],[2,[4,12]],[3,[2,12]],[0,[4,12]],[1,[0,12]]]){
    if(state.round===4){
      assert.equal(Tide.legal(state,0).length,90);
      assert.throws(()=>Tide.step(state,move(1),move()));
      assert.throws(()=>Tide.step(state,move(5),move()));
    }
    const {next,points}=Tide.step(state,move(t),move());
    assert.deepEqual(plain(next.energy),energy);
    assert.deepEqual(next.score,state.score.map((v,i)=>v+points[i]));
    state=next;
  }
  assert.equal(state.round,6);
  assert.equal(Tide.legal(state,1).length,0);
  assert.throws(()=>Tide.step(state,move(),move()));
  assert.throws(()=>Tide.solve(state,0,1));
  assert.throws(()=>Tide.best(state,1,move()));
});

test("invalid state, side, action and iteration inputs fail before resolution",()=>{
  const s=Tide.initial(),a=move();
  for(const b of [null,{},move(7),move(-1),move(1.5),move("0"),move(0,[4,0]),move(0,[1,2,2]),
    move(0,[-1,1,4]),move(0,[1,1,2,0]),move(0,[1.5,1.5,1]),move(0,[1,,3]),move(0,[NaN,2,2]),
    move(0,[0,0,4],[1,0,0]),move(0,[4,0,0],[1,0,1,0])]){
    assert.throws(()=>Tide.step(s,b,a));
    assert.throws(()=>Tide.step(s,a,b));
    assert.throws(()=>Tide.best(s,0,b));
  }
  for(const patch of [{round:0},{round:7},{round:1.5},{energy:[-1,8]},{energy:[8,13]},{score:[0,Infinity]},
    {blocked:[1,7]},{blocked:[0]},{score:[,0]}])assert.throws(()=>Tide.legal({...s,...patch},0));
  for(const side of [2,-1,0.5,"1"])assert.throws(()=>Tide.solve(s,side,1));
  for(const n of [0,1.5,-1,NaN,Infinity])assert.throws(()=>Tide.solve(s,1,n));
  assert.throws(()=>Tide.values(6));
  assert.throws(()=>Tide.cost(7));
});

test("best responds to a revealed move using raw points, including cooldown on the other team",()=>{
  const state={...Tide.initial(),round:4,energy:[3,7],blocked:[5,2]};
  for(const side of [0,1]){
    const enemy=move(side===0?4:6);
    const score=a=>{
      const pts=side===0?Tide.step(state,a,enemy).points:Tide.step(state,enemy,a).points;
      return pts[side]-pts[1-side];
    };
    const reply=Tide.best(state,side,enemy);
    assert.equal(reply.margin,Math.max(...Tide.legal(state,side).map(score)));
    assert.equal(score(reply.action),reply.margin);
  }
  assert.throws(()=>Tide.best(state,0,move(2)));
  assert.throws(()=>Tide.best(state,1,move(1)));
});

test("sampling uses half-open intervals and never selects zero probability",()=>{
  const solution={actions:[move(0),move(1),move(2),move(3)],probs:[0,.25,.75,0]};
  assert.deepEqual([0,.249,.25,1-Number.EPSILON].map(x=>Tide.sample(solution,x).t),[1,1,2,2]);
  for(const unit of [-1,1,NaN,Infinity,"0"])assert.throws(()=>Tide.sample(solution,unit));
  assert.throws(()=>Tide.sample({...solution,probs:[0,0,0,0]},0));
  assert.throws(()=>Tide.sample({...solution,probs:[-.2,1,0,.2]},0));
});

// Independently price every pair of raw orders. The two solve calls must certify each other's bounds.
function verify(state){
  const start=performance.now();
  const a=Tide.solve(state,0,2048),elapsed=performance.now()-start;
  const b=Tide.solve(state,1,2048);
  for(const [side,sol] of [a,b].entries()){
    assert.deepEqual(sol.actions,Tide.legal(state,side));
    assert.equal(sol.iterations,2048);
    assert.equal(sol.pairs,a.actions.length*b.actions.length);
    assert.equal(sol.probs.length,sol.actions.length);
    assert.ok(sol.probs.every(x=>Number.isFinite(x)&&x>=0));
    close(sol.probs.reduce((x,y)=>x+y,0),1);
  }
  const prices=Tide.values(state.round);
  const points=(x,y)=>{
    let sum=0;
    for(let k=0;k<3;k++){
      const ships=x.ships[k]+(x.t===k+1?2:0), lamps=y.lights[k]+(y.t===k+4?2:0);
      sum+=prices[k]*Math.min(3,Math.max(0,ships-lamps));
    }
    return sum;
  };
  const remaining=(side,x)=>state.energy[side]-(x.t===0?0:x.t<4?4:3);
  const rows=new Float64Array(a.actions.length),cols=new Float64Array(b.actions.length);
  for(const [i,x] of a.actions.entries()){
    for(const [j,y] of b.actions.entries()){
      const reserve=state.round===5?0:(remaining(0,x)-remaining(1,y))/2;
      const payoff=points(x,y)-points(y,x)+reserve;
      rows[i]+=payoff*b.probs[j];
      cols[j]+=payoff*a.probs[i];
    }
  }
  close(a.lower,Math.min(...cols));
  close(a.upper,Math.max(...rows));
  close(b.lower,-a.upper);
  close(b.upper,-a.lower);
  assert.ok(a.upper>=a.lower-1e-10 && a.upper-a.lower<.001);
  return {a,elapsed};
}

test("2048 iterations certify all pure responses with full and asymmetric matrices, including capped and final energy",t=>{
  for(const [round,energy,blocked] of [[1,[8,8],[0,0]],[2,[6,10],[1,0]],[3,[12,9],[0,4]],
    [4,[2,7],[3,2]],[5,[3,4],[4,1]],[5,[12,4],[0,0]]]){
    const state={...Tide.initial(),round,energy,blocked};
    const {a,elapsed}=verify(state);
    t.diagnostic("round "+round+" · "+a.pairs+" pairs · "+elapsed.toFixed(1)+" ms · gap "+(a.upper-a.lower).toFixed(6));
    if(round===1||round===5&&energy[0]===12)assert.ok(a.lower<=1e-10&&a.upper>=-1e-10);
    if(round===1){
      assert.deepEqual(a,Tide.solve(state,0,2048));
      assert.equal(a.pairs,396900);
    }
  }
});

test("each lane scores at most three arrivals independently while recording every arrival",()=>{
  const s=Tide.initial();
  const north=move(1,[4,0,0],[0,0,2]);
  const middle=move(2,[0,4,0],[0,0,2]);
  const result=Tide.step(s,north,middle);
  assert.deepEqual(plain(result.through),[[6,0,0],[0,6,0]]);
  assert.deepEqual(plain(result.caught),[[0,0,0],[0,0,0]]);
  assert.deepEqual(plain(result.points),[9,6]);
  const split=move(1,[1,3,0],[0,0,2]);
  const other=Tide.step(s,split,middle);
  assert.deepEqual(plain(other.through),[[3,3,0],[0,6,0]]);
  assert.deepEqual(plain(other.points),[15,6]);
  const shield=move(4,[0,4,0],[2,0,0]);
  const defended=Tide.step(s,north,shield);
  assert.deepEqual(plain(defended.caught),[[4,0,0],[0,0,0]]);
  assert.deepEqual(plain(defended.points),[6,6]);
  const answer=Tide.best(s,0,middle);
  assert.equal(answer.margin,9);
  assert.ok(!answer.action.ships.includes(4));
});

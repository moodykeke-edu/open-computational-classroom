import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import test from "node:test";

const read=file=>readFileSync(new URL("../"+file+".js",import.meta.url),"utf8");
const {P,H,M}=runInNewContext(["territory","world-grid","world-route","tidal-league","harbor-map","harbor","harbor-blocks","harbor-program"]
  .map(read).join("\n")+"\n({P:HarborProgram,H:Harbor,M:HarborMap})");
const plain=o=>JSON.parse(JSON.stringify(o));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+" ≠ "+b);
const move=(lane,fleet="swift",build="none",slot=0)=>({lane,fleet,build,slot,target:"first"});
const block=changes=>({...P.block(),...changes});

test("a real completed match can reverse or tie on cost and loss limits without changing its official result",()=>{
  const team=P.preset(4),game=P.match(1,[team,P.preset(3)],true,{life:36});
  const before=plain(P.encode(game,team)),s=game.state;
  const rule={hp:2,energy:1,limit:null},judge=patch=>P.judge(s,{...rule,...patch});
  assert.deepEqual(plain(judge()),{rows:[
    {left:19,spent:36,loss:17,eligible:true,score:2},
    {left:18,spent:33,loss:18,eligible:true,score:3}
  ],winner:1});
  assert.equal(judge({hp:3}).winner,"draw");
  assert.equal(judge({hp:4}).winner,0);
  assert.equal(judge({energy:0}).winner,0);
  assert.equal(judge({hp:0,energy:0}).winner,"draw");
  assert.equal(judge({limit:18}).winner,1);
  assert.equal(judge({limit:17}).winner,0);
  assert.equal(judge({limit:16}).winner,"none");
  assert.throws(()=>P.judge(game.history[0].state,rule));
  for(const patch of [{hp:11},{energy:1.5},{limit:49},{limit:-1},{limit:"17"},{hp:NaN},{energy:Infinity}])
    assert.throws(()=>judge(patch));
  assert.equal(P.passed(s,0,before.lesson.mission),true);
  assert.deepEqual(plain(P.encode(game,team)),before);
  assert.deepEqual(plain(P.judge(P.decode(before).game.state,rule)),plain(judge()));
});

test("gaps and automatic pads follow the actual path when a fleet bends away from its lane",()=>{
  for(const side of [0,1]){
    const state=H.create(13,{grid:M.fresh(13),life:48});
    state.towers[1-side][1]={kind:"bolt",level:1};
    const top=M.route(state,side,0).path;
    assert.equal(top.some(cell=>M.covers(H.slots[1-side][1],cell)),false);
    assert.equal(P.decide(state,side,P.preset(1)).order.lane,0);
    const fork=H.create(3,{grid:M.fresh(3)});
    const path=M.route(fork,1-side,0).path;
    assert.deepEqual(plain(H.slots[side].map(id=>path.filter(cell=>M.covers(id,cell)).length)),[3,0,5,3]);
    assert.equal(P.decide(fork,side,P.preset(1)).order.slot,2);
    const at=value=>P.program([block({sensor:"health",value}),block()]);
    assert.equal(P.decide(state,side,at(48)).index,0);
    assert.throws(()=>at(49));
  }
});

test("only bounded programs with a final unconditional rule and legal field values compile",()=>{
  const fallback=block(),condition=block({sensor:"round"});
  const source=[...Array(P.limit-1).fill(condition),fallback];
  const rows=P.program(source);
  assert.equal(rows.length,P.limit);
  assert.deepEqual(plain(rows),source);
  source[0].route="top";
  assert.equal(rows[0].route,"gap");
  for(const bad of [null,{},[],Array(1),[null],[condition],[fallback,fallback],
    [fallback,condition],[condition,...source],...[NaN,Infinity,-1,1.5,H.life+1,"1"].map(value=>[block({value})])]){
    assert.throws(()=>P.program(bad));
  }
  for(const field of Object.keys(P.fields)){
    assert.throws(()=>P.program([block({[field]:"unknown"})]));
    const row=block();
    delete row[field];
    assert.throws(()=>P.program([row]));
  }
  assert.throws(()=>P.preset(5));
});

test("rules read the last revealed wave, select the first true condition and use the fallback otherwise",()=>{
  const game=P.play(P.start(13),[move(0),move(2,"armor")]);
  const {state,history:[last]}=game;
  const rows=P.program([
    block({sensor:"loss",op:"ge",value:8,route:"echo",site:"track",write:"track"}),
    block({sensor:"health",op:"le",value:22,route:"bottom"}),
    block({route:"top"})
  ]);
  const first=P.decide(state,0,rows,2,last);
  assert.deepEqual(plain(first.values),{round:2,health:20,energy:9,loss:8,enemy:3,memory:2});
  assert.equal(first.index,0);
  assert.equal(first.order.lane,2);
  assert.equal(first.order.slot,2);
  assert.equal(first.next,3);
  const second=P.decide(state,1,rows,1,last);
  assert.deepEqual(plain(second.values),{round:2,health:22,energy:9,loss:6,enemy:1,memory:1});
  assert.equal(second.index,1);
  const fresh=P.decide(H.create(13),0,rows);
  assert.equal(fresh.index,2);
  assert.equal(fresh.order.lane,0);
  for(const [sensor,value] of Object.entries(first.values)){
    const check=n=>P.decide(state,0,P.program([block({sensor,value:n}),block()]),2,last).index;
    assert.equal(check(value),0);
    assert.equal(check(value+1),1);
  }
});

test("both captains keep separate one-based lane memories across complete matches",()=>{
  const code=write=>[block({route:"memory",build:"none",write})];
  const g=P.match(13,[code("next"),code("keep")]);
  assert.deepEqual(plain(g.history.map(r=>r.orders[0].lane)),[0,1,2,0,1]);
  assert.ok(g.history.every(r=>r.orders[1].lane===0));
  for(const [write,next] of [["zero",1],["track",3],["keep",3],["next",1]]){
    const action=P.decide(H.create(),1,code(write),3);
    assert.equal(action.next,next);
    assert.equal(action.order.lane,2);
  }
  assert.equal(P.decide(H.create(),0,[block({route:"echo"})]).order.lane,1);
});

test("a fleet still sails when the build is too expensive, blocked, or already at maximum level",()=>{
  const spendAll=move(2,"armor","splash");
  const state=P.play(P.start(1),[spendAll,spendAll]).state;
  assert.deepEqual(plain(state.energy),[6,6]);
  const decide=changes=>P.decide(state,0,[block(changes)]).order;
  assert.equal(decide({fleet:"armor",site:"two"}).build,"none");
  assert.equal(decide({fleet:"armor",site:"two"}).fleet,"armor");
  assert.equal(decide({site:"one"}).build,"none");
  assert.equal(decide({site:"two",build:"up"}).build,"none");
  assert.equal(decide({site:"one",build:"up"}).build,"up");
  const fill=level=>Array.from({length:4},()=>({kind:"bolt",level}));
  const full=level=>P.decide({...state,towers:[fill(level),fill(level)]},0,[block()]).order;
  assert.equal(full(1).build,"up");
  assert.equal(full(2).build,"none");
  assert.deepEqual(plain(decide({})),move(2,"swift","bolt",2));
});

test("mirrored programs swap health, orders, damage, energy and spending on every wave",()=>{
  for(const seed of [0,13,7919,9999])for(const index of [0,1,2,3,4]){
    const pair=[P.preset(index),P.preset((index+1)%5)];
    const left=P.match(seed,pair,true),right=P.match(seed,[...pair].reverse());
    assert.equal(left.history.length,right.history.length);
    for(const [j,r] of left.history.entries()){
      const mirror=right.history[j];
      for(const key of ["orders","damage"])assert.deepEqual(plain(r[key]),plain(mirror[key]).reverse());
      for(const key of ["hp","spent","energy","towers"])
        assert.deepEqual(plain(r.state[key]),plain(mirror.state[key]).reverse());
      assert.ok(r.frames.length>0);
      assert.equal(mirror.frames.length,0);
    }
  }
});

test("the three counter-strategies win in a cycle on the same twenty charts",()=>{
  for(const [a,b] of [[1,2],[2,3],[3,1]]){
    const teams=[P.preset(a),P.preset(b)];
    let wins=0,losses=0;
    for(let i=0;i<20;i++){
      const seed=(13+7919*i)%10000;
      const {hp:[x,y]}=P.match(seed,teams).state;
      if(x>y)wins++;
      if(y>x)losses++;
      if(i===0)assert.ok(x>y,a+" vs "+b);
      if(i===4||i===19)assert.ok(wins>losses,a+" vs "+b+" on "+(i+1)+" maps");
    }
  }
});

test("search compares legal public actions, respects symmetry and does not observe a pending order",t=>{
  const initial=P.start(13);
  const simulate=t.mock.method(H,"step");
  const answer=P.search(initial.state,1);
  assert.equal(answer.trials,9*2*(1+3*4)*3);
  assert.equal(simulate.mock.callCount(),answer.trials);
  assert.ok(simulate.mock.calls.every(({arguments:[s,,trace]})=>s===initial.state&&trace===false));
  simulate.mock.restore();
  assert.ok(H.valid(initial.state,1,answer.order));
  assert.deepEqual(P.search(initial.state,0),answer);
  const seen=P.play(initial,[move(2,"armor","splash"),move(0,"swift","frost")],false);
  const mirror=P.play(initial,[...seen.history[0].orders].reverse(),false);
  const before=plain(seen),expected=P.search(seen.state,1,seen.history[0]);
  assert.deepEqual(P.search(mirror.state,0,mirror.history[0]),expected);
  assert.ok(H.valid(seen.state,1,expected.order));
  for(const lane of [0,1,2]){
    const pending=move(lane,"armor");
    const cpu=P.search({...seen.state,pending},1,seen.history[0]);
    assert.deepEqual(cpu,expected);
    const trial=P.play(seen,[pending,cpu.order],false);
    assert.deepEqual(plain(trial.history.at(-1).orders[1]),plain(expected.order));
  }
  assert.deepEqual(plain(seen),before);
});

test("the arena plays every unordered pair once per chart and recomputes rankings and fuel",()=>{
  for(const maps of [1,5,20]){
    const {rows,payoff,teams,results,spent}=P.arena(9999,P.preset(0),maps);
    assert.equal(results.length,10*maps);
    const energy=Array(5).fill(0),points=Array(5).fill(0),margin=Array(5).fill(0);
    const totals=teams.map(()=>Array(5).fill(0)),pairs=new Set();
    for(const [i,{seed,a,b,score}] of results.entries()){
      assert.equal(seed,(9999+Math.floor(i/10)*7919)%10000);
      const key=seed+"/"+[a,b].sort().join("/");
      assert.notEqual(a,b);
      assert.ok(!pairs.has(key));
      pairs.add(key);
      const game=P.match(seed,[teams[a],teams[b]]);
      assert.deepEqual(plain(score),plain(game.state.hp));
      for(const [from,to,k] of [[a,b,0],[b,a,1]]){
        const delta=score[k]-score[1-k];
        const award=delta>0?3:delta===0?1:0;
        totals[from][to]+=award;
        points[from]+=award;
        margin[from]+=delta;
        for(const {orders} of game.history)energy[from]+=H.fees[orders[k].fleet]+H.fees[orders[k].build];
      }
    }
    assert.deepEqual(plain(spent),energy);
    for(const [i,row] of rows.entries()){
      assert.equal(row.played,4*maps);
      assert.equal(row.diff,margin[row.team]);
      assert.equal(row.points,points[row.team]);
      if(i)assert.ok(row.points<=rows[i-1].points);
      for(let j=0;j<5;j++)close(payoff[row.team][j],row.team===j?1:totals[row.team][j]/maps);
    }
    assert.doesNotThrow(()=>P.evolve(payoff,[1,1,1,1,1],20));
  }
  for(const seed of [-1,10000,1.2,"13"])assert.throws(()=>P.arena(seed,P.preset(0)));
  for(const maps of [0,2,21,"5"])assert.throws(()=>P.arena(13,P.preset(0),maps));
});

test("population updates reproduce hand-calculated ratios and conserve one total share",()=>{
  const scores=[[1,3],[0,1]],counts=[3,1];
  const samples=P.evolve(scores,counts,2);
  assert.equal(samples.length,3);
  // With the baseline included, the first generation has fitness 5/2 versus 5/4.
  for(const [i,x] of [3/4,6/7,12/13].entries()){
    close(samples[i][0],x);
    close(samples[i][1],1-x);
  }
  assert.deepEqual(counts,[3,1]);
  const cycle=[[1,3,0],[0,1,3],[3,0,1]];
  const run=P.evolve(cycle,[5,3,2],100);
  for(const [i,n] of [120,57,54].entries())close(run[1][i],n/231);
  for(const population of run){
    close(population.reduce((a,b)=>a+b,0),1);
    assert.ok(population.every(n=>n>=0&&n<=1));
  }
  for(const row of P.evolve(cycle,[1,1,1],20))for(const x of row)close(x,1/3);
  for(const bad of [[],[[1],[1]],[[1,2]],[[1,2],[3,NaN]],[[1,-1],[2,3]],[[1,4],[1,2]]])
    assert.throws(()=>P.evolve(bad,counts,1));
  for(const bad of [[0,1],[-1,1],[1,Infinity],[1],[1e308,1e308]])assert.throws(()=>P.evolve(scores,bad,1));
  for(const bad of [0,1.2,101])assert.throws(()=>P.evolve(scores,counts,bad));
  assert.throws(()=>P.evolve([],[],1));
});

test("every suggested alternative changes one legal field, leaves the rival fixed and replays its gain",()=>{
  const history=P.match(13,[P.preset(0),P.preset(4)]).history;
  const before=plain(history);
  const choices={lane:[0,1,2],fleet:H.fleets,build:H.builds,slot:[0,1,2,3],target:H.targets};
  for(const r of history)for(const side of [0,1]){
    const old=r.orders[side],rival=1-side;
    const possible=new Set();
    for(const [key,values] of Object.entries(choices)){
      if(key==="slot"&&old.build==="none")continue;
      for(const value of values){
        if(value!==old[key]&&H.valid(r.before,side,{...old,[key]:value}))possible.add(key+"/"+value);
      }
    }
    const options=P.alternatives(r,side);
    for(const [i,{key,value,trial,damage,gain,cost}] of options.entries()){
      assert.ok(possible.delete(key+"/"+value));
      assert.deepEqual(plain(trial[rival]),plain(r.orders[rival]));
      assert.deepEqual(plain(trial[side]),{...old,[key]:value});
      const result=H.step(r.before,trial,false);
      assert.deepEqual(plain(damage),plain(result.damage));
      const margin=hp=>hp[side]-hp[rival];
      assert.equal(gain,margin(result.state.hp)-margin(r.state.hp));
      assert.equal(cost,result.state.spent[side]-r.state.spent[side]);
      if(i)assert.ok(gain<options[i-1].gain||gain===options[i-1].gain&&cost>=options[i-1].cost);
    }
    assert.equal(possible.size,0);
  }
  assert.deepEqual(plain(history),before);
});

test("imports re-simulate every wave, reject forged health, costs or damage and do not alias live objects",()=>{
  const rows=[block({fleet:"armor",build:"none"})];
  const game=P.match(13,[rows,rows],true);
  assert.ok(game.history.length<H.waves);
  const before=plain(game),encoded=P.encode(game,rows);
  for(const count of [0,1,game.history.length]){
    const data=plain(encoded);
    data.waves.length=count;
    const {game:loaded,rows:rules}=P.decode(data);
    assert.deepEqual(plain(rules),rows);
    assert.deepEqual(plain(loaded.history),before.history.slice(0,count));
    if(count){
      data.waves[0].orders[0].lane=2;
      assert.deepEqual(plain(loaded.history[0]),before.history[0]);
    }
  }
  for(const corrupt of [
    d=>{d.seed=10000;},d=>{d.format="unsupported";},d=>{d.program[0].sensor="round";},
    d=>{d.waves[0].orders[0].lane=3;},d=>{d.waves[0].orders.pop();},
    d=>{d.waves.push(d.waves[0]);},d=>{d.waves[0].orders[0].fleet="swift";},
    ...["hp","spent","damage"].map(key=>d=>{d.waves[1][key][0]++;})
  ]){
    const data=plain(encoded);
    corrupt(data);
    assert.throws(()=>P.decode(data));
  }
  encoded.waves[0].orders[0].lane=2;
  for(const k of ["hp","spent","damage"])encoded.waves[0][k][0]++;
  encoded.program[0].fleet="swarm";
  assert.deepEqual(plain(game),before);
  assert.equal(rows[0].fleet,"armor");
});

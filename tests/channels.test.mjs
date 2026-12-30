import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const read=n=>readFileSync(new URL("../"+n,import.meta.url),"utf8");
const order=["territory","world-grid","world-route","channel-map","channels"];
const {C,M}=runInNewContext(order.map(n=>read(n+".js")).join("\n")+"\n({C:Channels,M:ChannelMap})");
const plain=x=>JSON.parse(JSON.stringify(x));
const route=(s,i,stops)=>{
  const path=[s.pos[i]];
  for(const goal of stops)path.push(...M.plan(s.map,path.at(-1),goal).astar.path.slice(1));
  return path;
};

test("one cheapest leg can make the whole three-beacon trip unaffordable",()=>{
  const s=C.create();
  assert.equal(s.par,18);
  const detour=C.step(s,[route(s,0,[38])]);
  assert.equal(detour.fuel[0],11);
  assert.equal(C.hint(detour).par,24);
  const best=route(s,0,[13,38,57]);
  const won=C.step(s,[best]);
  assert.equal(won.status,"win");
  assert.equal(won.fuel[0],2);
  best.pop();
  assert.equal(won.paths[0].at(-1),57);
  assert.throws(()=>C.step(won,[[57]]));
  assert.throws(()=>C.hint(won));
});

test("the minimum tank supports real one-stop and multi-stop missions start to finish",()=>{
  for(const mode of ["solo","coop"])for(const seed of [0,1,13,69,617,1416,3333,9999]){
    let s=C.create({mode,seed});
    const {stops,par}=C.hint(s);
    assert.equal(par,s.par);
    assert.ok(s.fuel.every(f=>f===par+2));
    for(let k=0;k<3&&s.status==="playing";k++){
      const paths=Array.from(stops,(goals,i)=>route(s,i,goals.splice(0,k===2?5:1)));
      s=C.step(s,paths);
    }
    assert.equal(s.status,"win");
    assert.equal(Math.min(...s.fuel),2);
    assert.equal(C.score(s).lit,s.goals.length);
  }
});

test("a co-op hint cannot send an already committed boat out again on the last round",()=>{
  let s=C.create({mode:"coop"});
  for(let i=0;i<2;i++)s=C.step(s,[[33],[43]]);
  const hint=C.hint(s,[[33]]);
  assert.equal(hint.stops[0].length,0);
  assert.equal(hint.stops[1].length,5);
  assert.ok(hint.par>s.fuel[1]);
  assert.equal(C.step(s,[[33],[43]]).status,"fail");
});

test("the same beacon splits on equal energy and stays claimed, including after re-entry",()=>{
  const s=C.create({mode:"duel"});
  const a=route(s,0,[38]),b=route(s,1,[38]);
  const start=C.step(s,[a.slice(0,-1),b.slice(0,-1)]);
  assert.equal(start.owners[38],0);
  const next=C.step(start,[[49,38,49,38],[49,38]]);
  assert.equal(next.owners[38],3);
  assert.equal(C.score(next).points[0],C.score(next).points[1]);
  const end=C.step(next,[[38],[38,49,38]]);
  assert.equal(end.status,"draw");
  assert.equal(end.owners[38],3);
  assert.equal(C.score(end).lit,1);
  const late=C.step(start,[[49,50,49,38],[49,38]]);
  assert.equal(late.owners[38],2);
});

test("cumulative time beats fewer moves and replay never changes the public board",()=>{
  const s=C.create({mode:"duel"});
  const source={...s,pos:[12,33],owners:Array(77).fill(0)};
  const slow=[12,1,0],fast=[33,22,11,0];
  const before=plain(source);
  const {frames,owners,spent}=C.timeline(source,[slow,fast]);
  assert.deepEqual(plain(source),before);
  assert.deepEqual(plain(spent),[8,5]);
  assert.equal(owners[0],2);
  assert.deepEqual(plain(frames.map(f=>f.time)),[1,2,5,8]);
  assert.equal(frames[1].owners[0],0);
  assert.equal(frames[2].owners[0],2);
});

test("a hidden order never changes the next rival's suggested destination",()=>{
  let s=C.create({mode:"duel"});
  for(const [a,b] of [[13,19],[57,63]])s=C.step(s,[route(s,0,[a]),route(s,1,[b])]);
  for(const side of [0,1]){
    const locked=[];
    locked[1-side]=route(s,1-side,[38]);
    assert.equal(C.target(s,side,locked),38);
    assert.equal(C.target(s,side),38);
    assert.equal(C.target({...s,mode:"coop"},side,locked),s.pos[side]);
  }
});

test("reserve is capped and CPU cannot see human moves or receive a supplied second order",()=>{
  const duel=C.create({mode:"duel"});
  const banked=C.step(duel,[[33],[43]]);
  assert.deepEqual(plain(banked.fuel),[10,10]);
  assert.throws(()=>C.computer(duel));
  for(const seed of [0,13,1416,9999]){
    let s=C.create({mode:"cpu",seed});
    for(let k=0;k<3;k++){
      const before=plain(s),cpu=C.computer(s);
      assert.throws(()=>C.step(s,[[s.pos[0]],cpu]));
      const stay=C.step(s,[[s.pos[0]]]);
      const go=C.step(s,[route(s,0,[13]).slice(0,2)]);
      assert.deepEqual(go.paths[1],cpu);
      assert.deepEqual(stay.paths[1],cpu);
      assert.deepEqual(plain(s),before);
      assert.ok(M.energy(s.map,cpu)<=s.fuel[1]);
      s=stay;
    }
    assert.equal(s.status,"b");
    assert.throws(()=>C.computer(s));
  }
});

test("over-budget, forged, diagonal, incomplete and blocked moves fail without mutation",()=>{
  assert.throws(()=>C.create({mode:"other"}));
  const s=C.create({mode:"duel"}),before=plain(s);
  for(const bad of [null,[],[[33]],[[33],[]],[[33],[42]],[[33,23],[43]],
    [[33,34,35],[43]],[[33,34,33,34],[43]],[[33],[43],[38]],[[33],null]]){
    assert.throws(()=>C.step(s,bad));
    assert.deepEqual(plain(s),before);
  }
});

test("mystery solutions admit every search still consistent with the exact observed prefix",()=>{
  const r=M.plan(M.create(),33,38);
  assert.equal(M.evidence(r,"astar",2).answer,"unknown");
  assert.deepEqual(plain(M.evidence(r,"astar",2).matches),["dijkstra","astar"]);
  assert.equal(M.evidence(r,"bfs",2).answer,"bfs");
  assert.equal(M.evidence(r,"astar",3).answer,"astar");
  assert.equal(M.evidence(r,"dijkstra",3).answer,"dijkstra");
  for(const key of ["bfs","dijkstra","astar"]){
    const result=M.plan(M.create(),33,22);
    assert.ok(M.evidence(result,key,result[key].events.length).matches.includes(key));
    assert.throws(()=>M.evidence(result,key,0));
    assert.throws(()=>M.evidence(result,key,500));
  }
});

test("all chart actions target unique local elements in an offline page with a paper view",()=>{
  const html=read("channels.html"),ui=read("channels-ui.js");
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const [,id] of ui.matchAll(/(?:\$|put)\("([\w-]+)"/g))assert.ok(ids.includes(id),id);
  assert.doesNotMatch(html+ui+order.map(n=>read(n+".js")).join(""),/https?:\/\/|\b(fetch|XMLHttpRequest|WebSocket|eval)\s*\(/i);
  assert.match(html,/@media print/);
});

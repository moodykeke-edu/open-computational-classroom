import {readFileSync} from "node:fs";
import {runInNewContext,Script} from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";

const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const model=read("world-grid.js")+"\n"+read("cargo.js");
const C=runInNewContext(model+"\nCargo");
const plain=x=>JSON.parse(JSON.stringify(x));
const seeds=[0,1,13,83,99,273,615,7411,9999];
const sorted=[1,2,3,4,5,6];

test("all crews get identical jobs and each seed has three clock constraints",()=>{
  for(const seed of seeds){
    const game=C.create({seed});
    const n=C.inversions(game.row);
    assert.ok(n>=4&&n<=15);
    assert.deepEqual([...game.row].sort(),sorted);
    for(const mode of C.modes){
      const {row,budget,deadline}=C.create({mode,seed});
      assert.deepEqual(row,game.row);
      assert.equal(budget,game.budget);
      assert.equal(deadline,game.deadline);
    }
    assert.ok(game.deadline>C.create({seed,level:2}).deadline);
    assert.ok(C.create({seed,level:2}).deadline>C.create({seed,level:3}).deadline);
  }
  for(const bad of [{seed:-1},{seed:10000},{seed:1.1},{seed:"13"},{mode:"team"},{level:0},{level:4}])
    assert.throws(()=>C.create(bad));
});

test("only inverted neighbours can move, with travel metered from the previous gap",()=>{
  const game=C.create(),s=C.start(game.row),before=plain(s);
  assert.deepEqual(plain(s.row),[5,2,1,3,6,4]);
  assert.deepEqual(plain(C.quote(s,4,true)),{i:4,boost:true,distance:4,load:10,ticks:1,energy:17});
  const next=C.step(s,4,true);
  assert.deepEqual(plain(next.row),[5,2,1,3,4,6]);
  assert.equal(C.quote(next,0).ticks,5);
  assert.equal(C.quote(next,0).energy,11);
  assert.equal(C.quote(next,0,true).ticks,1);
  for(const move of [[0,true],[5],[-1],[2],[0.5],["0"],[1,1]])assert.throws(()=>C.step(s,...move));
  for(const bad of [null,[{i:1}],[{i:0,boost:true}],Array(16).fill({i:1,boost:false})])
    assert.throws(()=>C.trial(game,bad));
  assert.deepEqual(plain(s),before);
});

test("same six exchanges by count, different gantry paths and energy on manifest 13",()=>{
  const game=C.create({mode:"cpu"});
  const stats=Array.from(C.algorithms,k=>{
    const r=C.auto(game,k);
    return [r.moves.map(m=>m.i+1).join(""),r.state.energy,r.state.ticks,r.stars];
  });
  assert.deepEqual(stats,[["123514",54,17,1],["121354",50,13,3],["123541",51,14,2],["121354",50,13,3]]);
  assert.equal(C.rank(C.auto(game,"insertion"),C.rival(game)),-1);
  assert.equal(C.rank(C.rival(game),C.auto(game,"insertion")),1);
  assert.throws(()=>C.rank(C.trial(game,[]),C.rival(game)));
  const tight=C.create({mode:"cpu",level:3});
  assert.equal(C.auto(tight,"bubble").won,false);
  assert.equal(C.rival(tight).won,true);
  assert.equal(C.rank(C.auto(tight,"optimal"),C.rival(tight)),0);
  assert.equal(C.best({...C.start(tight.row),ticks:3},tight.deadline),null);
});

// Independent forward enumeration, retaining the cheapest arrival at each
// (permutation, hook position, tick). The production solver works backwards.
function forward(row,deadline){
  let front=[{row,at:0,t:0,e:0}];
  while(front.length){
    if(front[0].row.join("")==="123456")return front.sort((a,b)=>a.e-b.e||a.t-b.t)[0];
    const next=new Map();
    for(const v of front){
      for(let i=1;i<row.length;i++){
        const a=v.row[i-1],b=v.row[i];
        if(a<b)continue;
        const ordered=[...v.row];
        ordered[i-1]=b;
        ordered[i]=a;
        const d=Math.abs(v.at-i+1);
        for(const [dt,de] of [[d+1,0],[1,3]]){
          const t=v.t+dt,e=v.e+a+b+d+de;
          const id=ordered.join("")+"/"+(i-1)+"/"+t;
          if(t<=deadline&&(!next.has(id)||next.get(id).e>e))next.set(id,{row:ordered,at:i-1,t,e});
        }
      }
    }
    front=[...next.values()];
  }
  throw new Error("Unreachable job");
}

test("exact minimum energy and time agree with independent forward enumeration",()=>{
  for(const seed of seeds)for(const level of [1,2,3]){
    const game=C.create({seed,level});
    const ref=forward(game.row,game.deadline);
    assert.equal(game.optimal.energy,ref.e);
    assert.equal(game.optimal.ticks,ref.t);
    assert.equal(C.auto(game,"optimal").stars,3);
    for(const algorithm of C.algorithms){
      const run=C.auto(game,algorithm);
      assert.ok(run.complete);
      assert.deepEqual(plain(run.state.row),sorted);
      assert.equal(run.state.moves,C.inversions(game.row));
      assert.ok(run.state.ticks<=game.deadline);
      assert.ok(run.state.energy>=ref.e);
      for(let k=1;k<run.frames.length;k++){
        const prev=run.frames[k-1],next=run.frames[k];
        assert.equal(C.inversions(next.row),C.inversions(prev.row)-1);
        const distance=Math.abs(prev.crane-next.crane);
        const moved=prev.row.filter((v,i)=>v!==next.row[i]);
        assert.equal(moved.length,2);
        assert.equal(next.energy-prev.energy,distance+moved[0]+moved[1]+3*Number(run.moves[k-1].boost));
        assert.equal(next.ticks-prev.ticks,run.moves[k-1].boost?1:distance+1);
      }
    }
  }
});

test("the yard remains printable, bilingual and entirely local",()=>{
  const html=read("cargo.html"),ui=read("cargo-ui.js");
  const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
  assert.deepEqual(scripts,["world-grid.js","cargo.js","editor-runner.js","idea-bench.js","cargo-ui.js"]);
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,id] of ui.matchAll(/(?:\$|put)\("([\w-]+)"/g))assert.ok(ids.includes(id),id);
  assert.match(html,/@media print/);
  assert.match(ui,/en\?"en":"zh-CN"/);
  assert.doesNotMatch(html+model+ui,/https?:\/\/|\b(?:fetch|XMLHttpRequest|WebSocket|eval)\s*\(/);
  new Script(model+"\n"+ui);
});

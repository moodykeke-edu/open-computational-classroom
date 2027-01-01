import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {test} from "node:test";
import assert from "node:assert/strict";

const read=n=>readFileSync(new URL("../"+n,import.meta.url),"utf8");
const scripts=["world-grid","coordinates","oracle"];
const O=runInNewContext(scripts.map(id=>read(id+".js")).join("\n")+"\nOracle");
const labs=["signal","life","range"];
const rules=[0,1,2,3,4,5,6,7];
const inputs=lab=>Array.from({length:O.labs[lab].size},(_,i)=>i);
function expected(lab,i){
  if(lab==="signal"){
    const [a,b,c]=i.toString(2).padStart(3,"0").split("").map(Number);
    const n=a+b+c;
    return [n>=1,n===1,n>=2,n===2,n%2,a!==c,a&&b,b||a&&c];
  }
  if(lab==="life"){
    const alive=i>=9,n=i%9;
    return [n===3||alive&&n===2,!alive&&n===2,n===3,n>=4,n===2||n===3,n%2,alive&&n>=2&&n<=4,alive||n>=5];
  }
  const x=i%6,y=Math.floor(i/6);
  return [x+y<=3,x+y<=4,x<=2&&y<=2,x<=3&&y<=3,x<=4&&y<=4,
    Math.hypot(x,y)<=3,Math.hypot(x,y)<=4,Math.hypot(x,2*y)<=4];
}

test("all 496 input-rule pairs match direct switch, neighbor and distance calculations",()=>{
  assert.deepEqual(Object.keys(O.labs),labs);
  for(const lab of labs){
    const s=O.create({lab});
    for(const i of inputs(lab)){
      const [off,on]=O.split(s,i);
      assert.equal(off&on,0);
      assert.equal(off|on,255);
      for(const j of rules)assert.equal(Boolean(on&1<<j),Boolean(expected(lab,i)[j]));
    }
    for(const [zh,en] of O.labs[lab].rules)assert.ok(zh.length&&en.length);
  }
});

test("the recommended question achieves the optimal worst-case depth for every nonempty subset",()=>{
  for(const lab of labs){
    const rows=inputs(lab).map(i=>expected(lab,i));
    const cache=new Map();
    const split=(set,i)=>[set.filter(j=>!rows[i][j]),set.filter(j=>rows[i][j])];
    function depth(set){
      if(set.length<=1)return 0;
      const id=set.join("");
      if(!cache.has(id)){
        const choices=inputs(lab).map(i=>split(set,i)).filter(parts=>parts.every(p=>p.length));
        cache.set(id,Math.min(...choices.map(parts=>1+Math.max(...parts.map(depth)))));
      }
      return cache.get(id);
    }
    const s=O.create({lab});
    assert.equal(s.limit,3);
    for(let mask=1;mask<=255;mask++){
      const possible=rules.filter(j=>mask&1<<j);
      const best=O.best({...s,mask});
      assert.equal(best.depth,depth(possible));
      if(possible.length===1)assert.equal(best.input,null);
      else {
        const parts=split(possible,best.input);
        assert.ok(parts.every(p=>p.length));
        assert.equal(1+Math.max(...parts.map(depth)),best.depth);
      }
    }
  }
});

test("both human roles can solve every fixed rule, then must forecast an unseen case",()=>{
  for(const lab of labs)for(const mode of ["solo","coop"]){
    const found=new Set();
    for(let seed=0;seed<64;seed++){
      let s=O.create({lab,mode,seed});
      while(s.phase==="probe"){
        const {input}=O.best(s);
        s=O.probe(s,input);
        const left=O.ids(s.mask);
        assert.equal(s.phase,"judge");
        s=O.judge(s,left.length===1?left[0]:null);
      }
      found.add(s.claim);
      assert.equal(s.phase,"predict");
      assert.equal(s.log.length,3);
      for(const {input,out} of s.log){
        assert.equal(out,Number(expected(lab,input)[s.claim]));
        assert.notEqual(input,s.sample);
      }
      const correct=Number(expected(lab,s.sample)[s.claim]);
      assert.equal(O.predict(s,correct).phase,"won");
      assert.equal(O.predict(s,1-correct).phase,"missed");
    }
    assert.equal(found.size,8);
  }
});

test("the keeper may resist but every transcript retains a single consistent explanation or more",()=>{
  for(const lab of labs){
    const s=O.create({lab,mode:"duel"});
    let visited=0;
    function tree(state){
      if(state.phase==="predict"){visited++;return;}
      const pending=O.probe(state,O.best(state).input);
      assert.equal(pending.phase,"defend");
      assert.equal(pending.mask,state.mask);
      for(const reply of [0,1]){
        const observed=O.reply(pending,reply);
        const remaining=rules.filter(j=>observed.log.every(e=>Number(expected(lab,e.input)[j])===e.out));
        assert.deepEqual(Array.from(O.ids(observed.mask)),remaining);
        tree(O.judge(observed,remaining.length===1?remaining[0]:null));
      }
    }
    tree(s);
    assert.equal(visited,8);
  }
});

test("CPU chooses a hardest consistent branch and can exhaust wasted turns",()=>{
  for(const lab of labs){
    const s=O.create({lab,mode:"cpu"});
    for(const input of inputs(lab)){
      const after=O.probe(s,input);
      assert.deepEqual(O.probe(s,input),after);
      const depths=O.split(s,input).filter(Boolean).map(mask=>O.best({...s,mask}).depth);
      assert.equal(O.best(after).depth,Math.max(...depths));
    }
  }
  let s=O.create({mode:"cpu"});
  for(const input of [0,1,2]){
    s=O.probe(s,input);
    if(s.phase==="judge")s=O.judge(s,null);
  }
  assert.equal(s.phase,"budget");
  assert.ok(O.ids(s.mask).length>1);
  assert.throws(()=>O.probe(s,3));
});

test("invalid probes, repeated experiments, phase jumps and contradictions are atomic",()=>{
  for(const config of [{mode:"teacher"},{lab:"__proto__"},{lab:"constructor"},{seed:10000},{seed:-1},{seed:"0"}])
    assert.throws(()=>O.create(config));
  const s=O.create({mode:"duel"});
  for(const bad of ["1",1.5,-1,8,undefined])assert.throws(()=>O.probe(s,bad));
  const pending=O.probe(s,0);
  assert.throws(()=>O.reply(pending,1));
  assert.throws(()=>O.reply(pending,false));
  assert.throws(()=>O.reply(s,0));
  assert.throws(()=>O.judge(pending,null));
  assert.throws(()=>O.predict(pending,1));
  const clue=O.reply(pending,0);
  assert.throws(()=>O.judge(clue,8));
  assert.equal(O.judge(clue,0).phase,"rejected");
  assert.throws(()=>O.probe(O.judge(clue,null),0));
  assert.deepEqual(s,O.create({mode:"duel"}));
});

test("bilingual offline controls and the printable worksheet use local scripts only",()=>{
  const html=read("oracle.html"),ui=read("oracle-ui.js");
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,id] of ui.matchAll(/(?:\$|put|move)\("([\w-]+)"/g))assert.ok(ids.includes(id),id);
  assert.deepEqual([...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]),scripts.concat("editor-runner","idea-bench","oracle-ui").map(n=>n+".js"));
  assert.doesNotMatch(html+ui+read("oracle.js"),/https?:\/\/|\b(fetch|XMLHttpRequest|WebSocket|eval)\s*\(/i);
  assert.match(html,/@media print/);
  assert.match(ui,/beforeprint/);
});

function desk(search){
  const ids=[...read("oracle.html").matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  const ui=Object.fromEntries(ids.map(id=>[id,{}]));
  const events={};
  const window={addEventListener:(type,fn)=>{events[type]=fn;},print:()=>events.beforeprint()};
  runInNewContext(scripts.concat("oracle-ui").map(n=>read(n+".js")).join("\n"),{
    document:{documentElement:{},getElementById:id=>ui[id]},location:{search},URLSearchParams,
    window,matchMedia:()=>({matches:false})
  });
  function click(id,key,value){
    const node={dataset:{[key]:String(value)}};
    ui[id].onclick({target:{...node,closest:()=>node},detail:1});
  }
  return {ui,act:value=>click("actions","action",value),click};
}

test("default cases traverse hints, two inconclusive findings, prediction, free comparison and printing",()=>{
  for(const [lab,rule,out] of [["signal",5,0],["life",3,1],["range",2,0]]){
    const {ui,act,click}=desk("?mode=coop&lab="+lab+"&seed=13");
    assert.match(ui.phase.textContent,/^A/);
    for(let k=0;k<3;k++){
      act("hint");
      act("test");
      assert.ok(ui.phase.textContent.startsWith(k%2?"A":"B"));
      assert.equal(ui.more.hidden,false);
      if(k<2)ui.more.onclick();
    }
    click("choices","rule",rule);
    assert.match(ui.phase.textContent,/预测/);
    ui.lang.onclick();
    assert.match(ui.phase.textContent,/Predict/);
    const before=ui.history.innerHTML;
    act(out);
    assert.match(ui.phase.textContent,/Case solved/);
    act("review");
    click("pad","input",1);
    assert.match(ui.choiceTitle.textContent,/Compare all outputs/);
    assert.equal(ui.history.innerHTML,before);
    ui.print.onclick();
    assert.match(ui.paper.innerHTML,/The keeper/);
    assert.doesNotMatch(ui.paper.innerHTML,/Case solved|Only one rule/);
  }
});

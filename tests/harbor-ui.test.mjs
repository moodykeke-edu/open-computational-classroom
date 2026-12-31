import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {test} from "node:test";
import assert from "node:assert/strict";

const read=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
const html=read("harbor.html");
const scripts=Array.from(html.matchAll(/<script src="([^"]+)"/g),m=>read(m[1]));
const source=scripts.join("\n");
const {H,P}=runInNewContext(scripts.slice(0,-1).join("\n")+"\n({H:Harbor,P:HarborProgram})");

function desk(search="",reduced=true){
  const elements={},events={},timers=new Map(),pending=[];
  let serial=0;
  function el(id){
    return elements[id]??={id,innerHTML:"",dataset:{},value:"",hidden:false,
      addEventListener:(k,fn)=>events[id+"-"+k]=fn,contains:target=>target.board};
  }
  const document={documentElement:{},getElementById:el,addEventListener:(k,fn)=>events[k]=fn,
    querySelector:sel=>{assert.equal(sel,'[data-field="what"]');return el("what");}};
  runInNewContext(source,{
    document,location:{search},URLSearchParams,
    window:{addEventListener:(k,fn)=>events[k]=fn,
      matchMedia:media=>({matches:reduced&&media.includes("reduced-motion")})},
    performance:{now:()=>0},setTimeout:fn=>pending.push(fn),
    setInterval:fn=>{timers.set(++serial,fn);return serial;},
    clearInterval:id=>timers.delete(id)
  });
  const act=act=>events.click({target:{closest:()=>({dataset:{act}})}});
  const change=(field,value)=>events.change({target:{dataset:{field},value:String(value)}});
  const pick=dataset=>events.click({target:{board:true,closest:s=>s==="[data-act]"?null:{dataset}}});
  const load=async input=>{
    el("file").files=[{size:2048,text:async()=>JSON.stringify(input)}];
    await events["file-change"]();
  };
  const controls=()=>el("controls").innerHTML;
  return {el,act,change,pick,controls,events,load,timers,pending};
}

test("Fog Harbor opens directly, scans once per wave, replays and preserves the normal board",()=>{
  const {act,el,change}=desk("?mode=fog&lang=en");
  const lab=()=>el("lab").innerHTML;
  assert.match(lab(),/Fog Harbor · Wave 1/);
  for(let i=1;i<=6;i++){
    if(i>1){act("fog:scan");assert.match(lab(),/Scanned/);}
    act("path:dfs");change("fog:lane",i%3);act("fog:sail");
    assert.match(lab(),/Coral predicted/);
    if(lab().includes("Rematch"))break;
    act("fog:next");
  }
  assert.match(lab(),/Rematch/);
  act("fog:again");assert.match(lab(),/Wave 1/);
  act("pane:fight");assert.match(el("scores").innerHTML,/Wave 1 \/ 6/);
});

test("PageDown keeps the final replay and requires an explicit rematch in both games",()=>{
  for(const fog of [true,false]){
    const {act,el,events}=desk(fog?"?mode=fog&lang=en":"?lang=en");
    const report=()=>el(fog?"lab":"controls").innerHTML;
    const pageDown=()=>events.keydown({key:"PageDown",target:{},preventDefault(){}});
    for(let i=0;i<H.waves;i++){
      act(fog?"fog:sail":"commit");
      if(report().includes("Rematch"))break;
      pageDown();
    }
    const last=report();
    assert.match(last,/Rematch/);
    pageDown();
    assert.equal(report(),last);
    act(fog?"fog:again":"advance");
    assert.doesNotMatch(report(),/Rematch/);
  }
});

test("compute comparison replays paid waves, respects edits and leaves the battle intact",()=>{
  const {act,change,el,controls}=desk();
  const lab=()=>el("lab").innerHTML;
  act("detour");const start=controls();
  act("pane:code");act("blocks");act("meter");
  assert.match(lab(),/其中算力/);
  act("bill:1");act("end");
  assert.match(controls(),/本波算力费/);
  act("advance");act("language");assert.match(lab(),/Metered/);
  change("rate",8);assert.doesNotMatch(lab(),/Metered/);
  act("meter");change("opponent",3);assert.doesNotMatch(lab(),/Metered/);
  act("meter");act("rules");assert.doesNotMatch(lab(),/Metered/);
  act("language");act("pane:fight");assert.equal(controls(),start);
});

test("the three-wave shortcut is playable as soon as the file opens in either language",()=>{
  for(const en of [false,true]){
    const {act,el,controls}=desk(en?"?lang=en":"");
    assert.match(el("rail").innerHTML,/data-act="detour"/);
    act("detour");
    assert.match(controls(),en?/North Bay Detour · Damage ≥ 8/:/上湾绕行 · 造成伤害至少 8/);
    assert.match(el("scores").innerHTML,/1 \/ 3/);
    act("classic");assert.match(el("scores").innerHTML,/1 \/ 6/);
    act("detour");act("pane:code");act("blocks");
    assert.match(el("lab").innerHTML,/harborBlocks/);
    act("use");act("commit");act("advance");
    assert.match(el("scores").innerHTML,/2 \/ 3/);
  }
});

test("teacher tasks survive printing, low income, block play, museum comparison and restore",()=>{
  const {act,el,change,events,controls}=desk();
  const lab=()=>el("lab").innerHTML;
  act("pane:design");
  const text=(text,value)=>events.input({target:{dataset:{text},value}});
  text("title","Delta <A>");text("goal","记下耗能");
  change("desk:waves",3);change("desk:income",5);change("desk:bank",0);
  change("desk:mission","strike");change("desk:value",8);
  act("desk:straight");act("desk:install");events.beforeprint();
  assert.match(el("paper").innerHTML,/Delta &lt;A&gt; 记下耗能 · 造成伤害至少 8/);
  assert.match(controls(),/船 2 ＋ 塔 0/);
  assert.doesNotMatch(controls(),/还缺/);
  act("pane:design");act("desk:fresh");act("desk:install");
  assert.match(el("rail").innerHTML,/首船预计 11 拍/);
  act("pane:code");act("blocks");act("race");
  assert.match(lab(),/harborBlocks/);act("use");act("commit");act("advance");
  const scores=el("scores").innerHTML;
  act("pane:museum");act("desk:store");act("pane:code");act("rules");
  act("pane:museum");act("desk:store");act("desk:compare");
  assert.match(lab(),/2 \/ 24/);assert.match(lab(),/胜 \/ 平 \/ 负/);
  act("desk:return:0");act("advance");
  assert.equal(el("scores").innerHTML,scores);
  assert.match(controls(),/Delta &lt;A&gt;/);
  act("pane:code");assert.match(lab(),/harborBlocks/);
});

test("an interrupted experiment cannot overwrite the next run, its transfer result or its replay",()=>{
  const {act,el,pending,controls}=desk("?lang=en");
  const lab=()=>el("lab").innerHTML;
  act("pane:breed");act("desk:breed");act("desk:cancel");act("desk:breed");
  pending.shift()();
  assert.match(lab(),/0 \/ 648/);pending.shift()();
  assert.match(lab(),/Final champion vs Echo/);
  act("desk:transfer");assert.match(lab(),/40 games each/);
  act("desk:gen:0");act("desk:keep");act("desk:probe");assert.match(controls(),/Back to lab/);
  act("advance");assert.match(lab(),/40 games each/);
  act("pane:museum");assert.match(lab(),/Generation 1 #/);
});

test("co-op reserves only ship energy on handoff and never changes a partner's lane",()=>{
  const {act,controls,pick}=desk("?mode=coop");
  pick({lane:"2"});act("set:fleet:armor");act("commit");
  pick({lane:"0"});
  assert.match(controls(),/搭档选定 · 下路 3 · 装甲舰/);
  pick({side:"0",slot:"3"});act("set:build:splash");act("commit");
  assert.match(controls(),/下路 3 · 装甲舰 · #4 浪涌塔/);
  act("advance");act("set:fleet:armor");act("commit");
  assert.match(controls(),/搭档 B/);
  assert.match(controls(),/出航　4 \/ 6/);
  act("set:build:splash");
  assert.match(controls(),/还缺 3 点/);
  assert.match(controls(),/data-act="commit"[^>]*disabled/);
  act("commit");assert.match(controls(),/搭档 B/);
  act("set:build:none");act("commit");
  assert.match(controls(),/第 2 波战报/);
});

test("duel removes previews during the pass, then reveals both orders together",()=>{
  const {act,pick,controls,el}=desk("?mode=duel");
  pick({lane:"2"});pick({side:"0",slot:"1"});act("set:fleet:swarm");act("set:build:frost");
  act("commit");
  assert.equal(el("workspace").hidden,true);
  assert.equal(el("footer").hidden,true);
  assert.doesNotMatch(el("curtain").innerHTML,/冰塔|下路|蜂群/);
  assert.equal(el("board").innerHTML,"");
  assert.equal(controls(),"");
  act("pass");
  assert.doesNotMatch(el("board").innerHTML,/青方塔位 [1-4] · 冰塔/);
  assert.match(el("board").innerHTML,/青方塔位 2 · 空位/);
  assert.match(el("mast").innerHTML,/data-act="pane:code"[^>]+disabled/);
  pick({lane:"1"});act("set:fleet:armor");act("commit");
  assert.match(controls(),/下路 3 · 蜂群 · #2 冰塔/);
  assert.match(controls(),/中路 2 · 装甲舰/);
  assert.match(controls(),/28 ∶ 22/);
  assert.equal(el("footer").hidden,false);
});

test("animation, pause, single tick, end and one-change trials never overwrite the real wave",()=>{
  const {el,act,timers,controls}=desk("",false);
  act("set:lane:2");act("set:slot:2");act("set:fleet:swarm");act("set:build:splash");
  act("commit");
  assert.equal(timers.size,1);
  assert.doesNotMatch(controls(),/本波结束耐久/);
  const [advance]=timers.values();advance();
  assert.equal(el("time").value,1);
  act("play");assert.equal(timers.size,0);
  act("step");assert.equal(el("time").value,2);
  act("end");assert.match(controls(),/20 ∶ 22/);
  const original=controls();
  act("try");act("end");
  assert.match(controls(),/净伤害变化 \+2/);
  act("restore");assert.equal(controls(),original);
  act("advance");advance();
  assert.match(controls(),/青港 · 7 能量/);
  assert.equal(timers.size,0);
  act("wave:0");act("end");assert.equal(controls().includes("20 ∶ 22"),true);
  act("advance");assert.match(controls(),/青港 · 7 能量/);
});

test("English program editing, independent matches and ecology return to the same board",()=>{
  const {act,el,change,controls}=desk("?lang=en&seed=43");
  const lab=()=>el("lab").innerHTML;
  change("level","5");act("apply");act("commit");
  assert.match(controls(),/702 combinations/);
  act("advance");const start=el("scores").innerHTML;
  act("pane:code");act("add");change("code:2:sensor","memory");change("code:2:value","2");
  assert.match(lab(),/Memory M/);
  change("code:2:value","10000");assert.match(el("message").textContent,/integer/);
  act("up:2");act("down:1");act("delete:2");act("race");
  assert.match(lab(),/Watch waves/);
  act("watch");act("advance");act("arena");change("maps","20");change("boost","3");
  assert.match(lab(),/200 matches/);assert.match(lab(),/60.0%/);
  change("review","199");act("review");
  assert.match(controls(),/Back to lab/);
  act("advance");act("pane:fight");assert.equal(start,el("scores").innerHTML);
  el("seed").value="-1";act("reset");assert.equal(el("scores").innerHTML,start);
  assert.match(el("message").textContent,/9999/);
});

test("the coin worksheet and the actual opening wave agree on positions, costs and reloads",()=>{
  assert.ok(html.startsWith("<!doctype html>"));
  const {events,el,act,controls}=desk();
  events.beforeprint();
  const sheet=el("paper").innerHTML;
  assert.match(sheet,/放在 4、6/);
  const ticks=Array.from(sheet.matchAll(/<tr><td>(\d+)<\/td><td>([\d·])<\/td><td>([\d·])<\/td>/g),m=>m.slice(1));
  const path=arrivals=>Array.from({length:12},(_,i)=>String(arrivals[15+i]??"·"));
  assert.deepEqual(ticks.map(r=>r[1]),path({15:3,18:2,20:1,22:0}));
  assert.deepEqual(ticks.map(r=>r[2]),path({15:5,17:4,19:3,22:2,24:1,26:0}));
  const state=H.create(13);
  const foe=P.decide(state,1,P.preset(2)).order;
  const trial=build=>H.step(state,[{slot:0,lane:0,fleet:"swift",target:"first",build},foe]);
  const shots=r=>Array.from(r.frames.filter(f=>f.shots.some(s=>s.from===24)),f=>f.tick);
  assert.deepEqual(shots(trial("bolt")),[15,17,19,21,23,25]);
  assert.deepEqual(shots(trial("frost")),[15,18,21,24]);
  assert.deepEqual(["bolt","frost","splash"].map(k=>trial(k).damage[1]),[4,0,8]);
  assert.equal(H.fees.bolt,H.fees.frost);
  act("commit");assert.match(controls(),/24 ∶ 28/);
  assert.match(controls(),/速射塔 → 冰塔/);
  act("language");events.beforeprint();assert.match(el("paper").innerHTML,/Two coins at Teal Harbor/);
});

test("solo victories advance the quest and a lost replay cannot replace a verified file",async()=>{
  const {act,el,load,controls,events}=desk("?mode=solo");
  act("pane:code");el("seed").value="13";act("reset");
  act("pane:fight");
  // Ironclad has a reproducible win against the first opponent.
  act("pane:code");
  const change=events.change;
  change({target:{dataset:{field:"preset"},value:"2"}});
  act("pane:fight");
  for(let i=0;i<H.waves;i++){
    act("apply");act("commit");
    if(controls().includes("进入下一关"))break;
    act("advance");
  }
  assert.match(controls(),/进入下一关/);act("advance");
  assert.match(controls(),/第 2 关/);
  events.beforeprint();assert.match(el("paper").innerHTML,/双方耐久/);
  events.afterprint();assert.equal(el("paper").innerHTML,"");
  const rules=P.preset(1);
  const data=P.encode(P.match(67,[rules,P.preset(2)]),rules);
  await load(data);assert.match(el("message").textContent,/已逐波核对/);
  assert.match(el("scores").innerHTML,/海图 67/);
  const before=controls();
  data.waves.at(-1).hp[0]--;
  await load(data);
  assert.equal(controls(),before);assert.match(el("message").textContent,/原局已保留/);
});

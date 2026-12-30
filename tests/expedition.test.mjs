import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext, Script} from "node:vm";

const read=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8").replaceAll("\r\n","\n");
const html=read("expedition.html");
const order=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
const source=order.map(read).join("\n");
const model=source.slice(0,source.lastIndexOf("\n(()=>{"));
const {concepts,conceptDrills,expeditionCards,Expedition:E,Logbook:L}=runInNewContext(
  model+"\n({concepts,conceptDrills,expeditionCards,Expedition,Logbook})");
const ids=Object.keys(concepts),plain=value=>JSON.parse(JSON.stringify(value));

test("Twin Harbors starts against the CPU, then follows explicit game and language choices",()=>{
  function launch(search){
    const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>
      [id,{value:"",setAttribute(){},querySelector(){return this;}}]));
    const listeners={};
    const document={documentElement:{},getElementById:id=>nodes[id],addEventListener:(name,fn)=>listeners[name]=fn};
    runInNewContext(source,{document,location:{search,hash:"#state"},URLSearchParams,window:{addEventListener(){}}});
    const click=go=>listeners.click({target:{closest:()=>({dataset:{go}})}});
    return {link:nodes.harbor,click};
  }
  for(const search of ["","?mode=other"]){
    const {link,click}=launch(search);
    assert.equal(link.href,"harbor.html?mode=cpu&lang=zh");
    assert.match(link.innerHTML,/双港塔防.*挑战电脑/);
    for(const mode of E.modes){
      click("mode:"+mode);
      assert.equal(link.href,"harbor.html?mode="+mode+"&lang=zh");
      click("lang");
      assert.equal(link.href,"harbor.html?mode="+mode+"&lang=en");
      assert.match(link.innerHTML,/Twin Harbors/);
      click("lang");
    }
  }
  for(const mode of E.modes)for(const lang of ["zh","en"]){
    const {link}=launch("?lang="+lang+"&mode="+mode);
    assert.equal(link.href,"harbor.html?mode="+mode+"&lang="+lang);
  }
});

test("every concept has its own printable challenge, both languages and a live route",()=>{
  new Script(source);
  assert.equal(ids.length,56);
  assert.deepEqual(Object.keys(expeditionCards),ids);
  for(const id of ids){
    assert.ok(E.tracks[conceptDrills[id].lab]);
    const card=expeditionCards[id];
    assert.equal(card.length,4);
    for(const [zh,en] of card){
      assert.match(zh,/\p{Script=Han}/u);
      assert.match(en,/[a-z]/i);
      assert.doesNotMatch(zh+en,/<(script|img|iframe)\b/i);
    }
  }
  for(const lang of [0,1])for(let i=0;i<4;i++){
    assert.equal(new Set(ids.map(id=>expeditionCards[id][i][lang])).size,ids.length);
  }
});

test("448 bilingual tasks have integer solutions, distinct distractors and stable dealing",()=>{
  for(const id of ids){
    const tasks=Array.from({length:8},(_,k)=>E.question(id,k));
    for(const lang of [0,1])assert.equal(new Set(tasks.map(t=>t.text[lang])).size,8,id);
    for(const t of tasks){
      assert.ok(t.work.length);
      for(const n of [t.value,t.trap])assert.ok(Number.isSafeInteger(n)&&Math.abs(n)<=999999,id);
      assert.notEqual(t.value,t.trap,id);
    }
    for(let seed=0;seed<25;seed++){
      const draw=[0,1,2].map(round=>E.turn(id,"coop",seed,round));
      const full=draw.flatMap(({task,next})=>[task,next]);
      assert.equal(new Set(full.map(t=>t.text[0])).size,6,id);
      assert.equal(new Set(draw.map(t=>t.rival===t.task.value)).size,2,id);
      assert.deepEqual(draw[2],E.turn(id,"coop",seed,2));
    }
  }
});

test("tree expansion, neighbourhood bits, distances and solid measures agree with independent checks",()=>{
  for(let i=0;i<8;i++){
    const a=2+i,b=[3,9,7,2,4,6,8,5][i],m=i+3;
    assert.equal(E.question("bfs",i).value,i+3);
    assert.equal(E.question("dfs",i).value,i+3+b);
    assert.equal(E.question("metric",i).value,Math.hypot(3*a,4*a));
    assert.equal(E.question("xor",i).value,i.toString(2).split("1").length%2===0?1:0);
    assert.equal(E.question("volume",i).value,a*b*m);
    assert.equal(E.question("normal",i).value+a,0);
    assert.equal(E.question("euler",i).value+2*m-3*m,2);
  }
});

test("solo, cooperative, simultaneous duel and correction games score independently on all topics",()=>{
  const plays=[];
  for(const id of ids)for(const mode of E.modes){
    const answers=[0,1,2].map(round=>{
      const {task,next}=E.turn(id,mode,42,round);
      const second=mode==="coop"?next:task;
      const one=mode==="solo"||mode==="cpu";
      const good=one?[task.value]:[task.value,second.value];
      assert.deepEqual(plain(E.judge(id,mode,42,round,good)),[1,Number(mode==="duel")]);
      const wrong=one?[task.trap]:[task.value,second.trap];
      assert.deepEqual(plain(E.judge(id,mode,42,round,wrong)),[Number(mode==="duel"),Number(mode==="cpu")]);
      return good;
    });
    plays.push({id,mode,seed:42,answers});
  }
  const data={format:"occ-expedition-1",plays};
  const book=L.decode(data);
  assert.equal(book.size,224);
  assert.deepEqual(plain(L.encode(book)),data);
  for(const rec of book.values())assert.equal(L.score(rec)[0],3);
});

test("saved totals are ignored, malformed, duplicate and unknown records fail before restore",()=>{
  const pack=(...plays)=>({format:"occ-expedition-1",plays});
  const valid={id:"point",mode:"solo",seed:8,answers:[[1000],[1000],[1000]]};
  const retained=L.decode(pack({...valid,total:999}));
  assert.deepEqual(plain(L.score(retained.get("point/solo"))),[0,0]);
  assert.deepEqual(plain(L.encode(retained)),pack(valid));
  for(const bad of [{id:"__proto__"},{id:"unknown"},{id:["point"]},{mode:"other"},{seed:-1},{seed:1.2},
    {answers:[[1,2],[2],[3]]},{answers:[[null],[2],[3]]},{answers:[["3"],[4],[3]]},{answers:[[1]]}]){
    assert.throws(()=>L.decode(pack({...valid,...bad})));
  }
  assert.throws(()=>L.decode(pack(valid,valid)));
  assert.throws(()=>L.decode({format:"other",plays:[]}));
  assert.equal(retained.size,1);
});

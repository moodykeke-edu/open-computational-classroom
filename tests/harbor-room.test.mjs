import assert from "node:assert/strict";
import test from "node:test";
import {visit,login,render} from "./room-client.mjs";
import {startRoom} from "../tools/channel_room.mjs";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const source=["territory","world-grid","world-route","harbor-map","harbor"]
  .map(k=>readFileSync(new URL("../"+k+".js",import.meta.url),"utf8")).join("\n");
const {H,M}=runInNewContext(source+"\n({H:Harbor,M:HarborMap})");
const lesson={format:"occ-harbor-lesson-1",seed:99,title:"7 < 9 > 5",goal:"</script><img src=x onerror=alert(1)>",
  config:{grid:M.fresh(99),waves:3,life:48,risk:5,bank:1,income:8},mission:{type:"strike",value:22}};
const order=(changes={})=>({lane:0,fleet:"swift",slot:0,build:"none",target:"first",...changes});
const lock=(turn,move=order())=>({action:"lock",turn,...move});
const reveal=(turn,table=0)=>({action:"reveal",turn,table});
const next=(turn,custom="")=>({action:"next",turn,confirm:"yes",seed:35,lesson:custom});
const plain=x=>JSON.parse(JSON.stringify(x));

async function classroom(t,opt={}){
  const room=await startRoom({game:"harbor",...opt});
  t.after(()=>room.close());
  const cookies={host:await login(room,"host",room.teacherKey)};
  const read=path=>visit(room,"/"+path,{cookie:cookies[path.split("?")[0]]});
  const send=(role,form)=>visit(room,"/"+role,{cookie:cookies[role],form});
  const host=form=>send("host",form);
  const {html}=await read("host");
  const codes=[...html.matchAll(/<code>([a-f0-9]+)<\/code>/g)].map(m=>m[1]);
  assert.equal(new Set(codes).size,2*(opt.tables??2));
  for(const [i,code] of codes.entries()){
    const role=(i%2?"b":"a")+(1+Math.floor(i/2));
    cookies[role]=await login(room,role,code);
  }
  return {room,read,send,host,codes,cookies};
}

test("the host bounds table count, keeps seats isolated and rejects wrong origins",async t=>{
  for(const tables of [0,1.5,13,"2"])await assert.rejects(startRoom({game:"harbor",tables}),/tables/);
  await assert.rejects(startRoom({game:"fake"}),/game/);
  const {room,cookies,codes,read}=await classroom(t);
  assert.equal(room.origin,room.studentOrigin);
  const entry=await read("?lang=en");
  assert.match(entry.html,/Twin Harbors/);
  for(const role of ["a1","b1","a2","b2"])assert.ok(entry.html.includes("/"+role+"?lang=en"));
  for(const invalid of ["a","a01","a3","b13","other"])assert.equal((await read(invalid)).status,404);
  assert.equal((await visit(room,"/b1",{form:{code:codes[0]}})).status,403);
  assert.equal((await visit(room,"/a2",{cookie:cookies.a1,form:lock("1.2.0")})).status,403);
  assert.equal((await visit(room,"/host",{cookie:cookies.host,form:reveal("1.0"),origin:"null"})).status,403);
  assert.equal((await visit(room,"/watch",{form:reveal("1.0")})).status,403);
  const other=await classroom(t,{tables:1});
  assert.equal((await visit(other.room,"/a1",{cookie:cookies.a1})).data,null);
});

test("neither teacher nor projector sees locked orders and all-table reveal is atomic",async t=>{
  const {room,read,host,send,codes}=await classroom(t);
  const secret=order({lane:2,build:"splash",fleet:"armor",target:"strong",slot:2});
  const orders=[["a1","1.1.0",secret],["b1","1.1.0",order()],["a2","1.2.0",order()]];
  for(const [role,turn,move] of orders)assert.equal((await send(role,lock(turn,move))).status,303);
  assert.equal((await host(reveal("1.0"))).status,409);
  assert.equal((await host(reveal("1.0",2))).status,409);
  for(const path of ["host","a1","a2","b1","b2","watch","clock"]){
    const {data,html}=await read(path);
    assert.ok(!html.includes(room.teacherKey));
    if(path!=="host")for(const code of codes)assert.ok(!html.includes(code));
    assert.doesNotMatch(html,/\b(fetch|WebSocket|XMLHttpRequest|EventSource|sendBeacon)\s*\(/);
    assert.ok(!html.includes(JSON.stringify(secret)));
    assert.deepEqual((data||JSON.parse(html)).ready,["11","10"]);
    if(data){
      assert.deepEqual(data.history,[]);
      assert.ok(data.scores.every(x=>x.spent.join()==="0,0"));
    }
  }
  assert.equal((await send("b2",lock("1.2.0"))).status,303);
  const res=await Promise.all([host(reveal("1.0")),host(reveal("1.0"))]);
  assert.deepEqual(res.map(r=>r.status).sort(),[303,409]);
  const {data}=await read("watch");
  assert.deepEqual(data.history,[[secret,order()]]);
  assert.deepEqual(data.ready,["00","00"]);
  assert.deepEqual(data.scores.map(s=>s.spent),[[9,2],[2,2]]);
  assert.deepEqual((await read("a2")).data.history,[[order(),order()]]);
});

test("malformed, stale, tampered or conflicting orders do not displace a reconnected team",async t=>{
  const {room,read,host,send,codes}=await classroom(t);
  const turn="1.1.0";
  for(const change of [{slot:"01"},{lane:-1},{lane:"1e0"},{fleet:"a"},{target:"all"},{build:"up"}]){
    assert.equal((await send("a1",lock(turn,order(change)))).status,400);
  }
  const bad=new URLSearchParams(lock(turn));
  bad.append("slot","1");
  for(const form of [bad,{...lock(turn),hp:100},reveal(turn),next(turn)]){
    assert.equal((await send("a1",form)).status,403);
  }
  assert.equal((await send("a1",lock("1.2.0"))).status,409);
  assert.equal((await send("a1",lock(turn))).status,303);
  const cookie=await login(room,"a1",codes[0]);
  assert.equal((await read("a1")).data,null);
  assert.equal((await send("a1",lock(turn))).status,403);
  const again=form=>visit(room,"/a1",{cookie,form});
  assert.equal((await again(lock(turn))).status,303);
  assert.equal((await again(lock(turn,order({lane:1})))).status,409);
  assert.equal((await send("b1",lock(turn))).status,303);
  assert.equal((await host(reveal("1.0",1))).status,303);
  assert.equal((await again(lock(turn))).status,409);
  assert.equal((await host({turn:"1.1",action:"focus",table:2})).status,303);
  assert.equal((await read("watch")).data.id,2);
  assert.equal((await read("watch")).data.history.length,0);
  assert.equal((await read("b1")).data.history.length,1);
  assert.equal((await send("b2",lock("1.2.0"))).status,303);
  assert.equal((await host(next("1.2"))).status,303);
  assert.equal((await send("a2",lock("1.2.0"))).status,409);
  const {data}=await read("watch");
  assert.equal(data.seed,35);
  assert.deepEqual(data.ready,["00","00"]);
  assert.deepEqual(data.history,[]);
});

test("a completed table stays final while its peers continue to the last wave",async t=>{
  const {read,host,send}=await classroom(t);
  const armor=order({fleet:"armor"});
  for(let i=0;i<6;i++){
    if(i<4)for(const role of ["a1","b1"])assert.equal((await send(role,lock("1.1."+i,armor))).status,303);
    const defense=order({build:i===0?"bolt":"none"});
    for(const role of ["a2","b2"])assert.equal((await send(role,lock("1.2."+i,defense))).status,303);
    assert.equal((await host(reveal("1."+i))).status,303);
  }
  assert.equal((await send("a1",lock("1.1.4"))).status,409);
  assert.equal((await host(reveal("1.6"))).status,409);
  const {data}=await read("watch");
  assert.deepEqual(data.scores.map(s=>[s.round,s.done]),[[4,true],[6,true]]);
  assert.deepEqual(data.scores[0].hp,[0,0]);
  assert.match(render(await read("host")).score1.textContent,/平局/);
  assert.equal(render(await read("host")).revealAll.disabled,true);
});

test("24 teams can lock concurrently across twelve tables and every order replays at its own table",async t=>{
  const {host,send,read}=await classroom(t,{tables:12});
  const all=Array.from({length:12},(_,i)=>[order({lane:i%3}),order({lane:(i+1)%3,slot:i%4,build:"bolt"})]);
  const replies=await Promise.all(all.flatMap((pair,i)=>pair.map((move,side)=>
    send((side?"b":"a")+(i+1),lock("1."+(i+1)+".0",move)))));
  assert.ok(replies.every(r=>r.status===303));
  assert.equal(render(await read("host")).revealAll.disabled,false);
  assert.equal((await host(reveal("1.0"))).status,303);
  const views=await Promise.all(all.map((_,i)=>read("a"+(i+1))));
  for(const [i,{data}] of views.entries())assert.deepEqual(data.history,[all[i]]);
});

test("lesson imports are validated before replacing play, replay custom tides and score both goals",async t=>{
  const {read,send,host}=await classroom(t,{tables:1});
  assert.equal((await send("a1",lock("1.1.0"))).status,303);
  for(const file of ["{","null",...[
    {format:"bad"},{seed:10000},{title:"x".repeat(41)},{goal:"x".repeat(161)},
    {mission:{type:"strike",value:49}},{config:{grid:Array(77).fill(0)}},{config:{waves:12}}
  ].map(c=>JSON.stringify({...lesson,...c}))]){
    assert.equal((await host(next("1.0",file))).status,400);
    assert.deepEqual((await read("watch")).data.ready,["10"]);
  }
  assert.equal((await host(next("1.0",JSON.stringify(lesson)))).status,303);
  const initial=await read("watch?lang=en");
  assert.equal(initial.data.seed,lesson.seed);
  assert.ok(!initial.html.includes(lesson.goal));
  const page=render(initial);
  assert.equal(page.subject.textContent,lesson.title);
  assert.ok(page.goal.textContent.includes(lesson.goal));
  let state=H.create(lesson.seed,lesson.config);
  const pair=[order({fleet:"armor"}),order()];
  for(let i=0;i<3;i++){
    state=H.step(state,pair).state;
    for(const [k,role] of ["a1","b1"].entries())assert.equal((await send(role,lock("2.1."+i,pair[k]))).status,303);
    assert.equal((await host(reveal("2."+i))).status,303);
    const {data}=await read("watch");
    assert.deepEqual(data.scores[0].hp,plain(state.hp));
    assert.deepEqual(data.scores[0].spent,plain(state.spent));
  }
  const result=await read("watch?lang=en");
  assert.deepEqual(result.data.scores[0].passed,[true,false]);
  assert.match(render(result).message.textContent,/Teal wins.*Pass Teal$/);
});

test("generated student maps, budget hints, live clocks and projection replays run in both languages",async t=>{
  const {read,send,host}=await classroom(t);
  let reloads=0;
  const ui=render(await read("a1"),{reload:()=>reloads++});
  const teacher=render(await read("host"));
  assert.match(ui.sea.innerHTML,/data-lane="2"/);
  assert.match(ui.sea.innerHTML,/<style nonce="test">/);
  assert.equal(ui.lock.disabled,false);
  const click=dataset=>ui.sea.onclick({target:{closest:()=>({dataset})}});
  click({slot:"2",side:"0"});click({lane:"2"});
  assert.equal(ui.slot.value,"2");
  assert.equal(ui.lane.value,"2");
  ui.build.value="up";ui.build.onchange();
  assert.equal(ui.lock.disabled,true);
  ui.build.value="splash";ui.fleet.value="armor";ui.fleet.onchange();
  assert.match(ui.budget.textContent,/9 \/ 9/);
  assert.equal(ui.lock.disabled,false);
  const sync=async page=>{
    page.clock.contentDocument={body:{textContent:(await read("clock")).html}};
    page.clock.onload();
  };
  assert.equal((await send("b1",lock("1.1.0"))).status,303);
  await sync(ui);
  assert.equal(reloads,0);
  assert.match(ui.message.textContent,/赤港已锁定/);
  assert.equal((await send("a1",lock("1.1.0",order({lane:2,slot:2,build:"splash",fleet:"armor"})))).status,303);
  await sync(ui);await sync(teacher);
  assert.equal(reloads,1);
  assert.equal(teacher.reveal1.disabled,false);
  assert.equal(teacher.revealAll.disabled,true);
  assert.equal((await host(reveal("1.0",1))).status,303);
  const watch=render(await read("watch?lang=en"));
  assert.equal(watch.review.hidden,false);
  watch.time.value="1";watch.time.oninput();
  assert.match(watch.sea.innerHTML,/Twin Harbors · Replay/);
  assert.match(watch.detail.textContent,/Armor.*Spent 9/);
  watch.live.onclick();
  assert.match(watch.title.textContent,/Wave 2/);
  const student=render(await read("a1"));
  student.fleet.value="armor";student.build.value="splash";student.fleet.onchange();
  assert.equal(student.lock.disabled,true);
});

import assert from "node:assert/strict";
import {visit,login,render} from "./room-client.mjs";
import test from "node:test";
import {startRoom} from "../tools/channel_room.mjs";

async function open(t){
  const room=await startRoom();
  t.after(()=>room.close());
  assert.equal(room.origin,room.studentOrigin);
  return room;
}

async function seats(t){
  const room=await open(t);
  const host=await login(room,"host",room.teacherKey);
  const privateView=await visit(room,"/host",{cookie:host});
  const codes=[...privateView.html.matchAll(/<code>([a-f0-9]+)<\/code>/g)].map(m=>m[1]);
  assert.equal(codes.length,2);
  assert.notEqual(codes[0],codes[1]);
  const a=await login(room,"a",codes[0]),b=await login(room,"b",codes[1]);
  const read=role=>visit(room,"/"+role,{cookie:{host,a,b}[role]});
  const submit=(role,form)=>visit(room,"/"+role,{form,cookie:{host,a,b}[role]});
  return {room,host,a,b,codes,read,submit};
}

const lock=(turn,path)=>({turn,action:"lock",path});
const reveal=turn=>({turn,action:"reveal"});
const next=(turn,seed=15)=>({turn,action:"next",seed,confirm:"yes"});

test("the classroom opens on loopback and rejects public or wildcard bindings before startup",async t=>{
  const room=await open(t);
  assert.equal(new URL(room.origin).hostname.split(".")[0],"127");
  for(const lan of ["0.0.0.0","::","203.0.113.8","example.invalid",""]){
    await assert.rejects(startRoom({lan}),/private IPv4/);
  }
  await assert.rejects(startRoom({port:65536}),/port/);
  await assert.rejects(startRoom({seed:10000}),/setup/);
  const {html,headers}=await visit(room,"/?lang=en");
  assert.match(html,/Watch live/);
  assert.ok(!html.includes(room.teacherKey));
  assert.equal(headers["cache-control"],"no-store");
  assert.match(headers["content-security-policy"],/default-src 'none'/);
  assert.equal((await visit(room,"/watch",{headers:{host:"unrelated.invalid"}})).status,403);
  assert.equal((await visit(room,"/outside")).status,404);
  const form={code:room.teacherKey};
  assert.equal((await visit(room,"/host",{form,origin:"null"})).status,403);
  assert.equal((await visit(room,"/host",{form,headers:{"content-type":"text/plain"}})).status,415);
  assert.equal((await visit(room,"/host",{form:{code:"a".repeat(1025)}})).status,413);
});

test("unrevealed paths and codes stay off the projector, teachers and opposite team",async t=>{
  const {room,codes,read,submit}=await seats(t);
  assert.equal((await read("watch")).data.turn,"1.0");
  assert.equal((await submit("a",lock("1.0","33,22,23,24,13"))).status,303);
  assert.equal((await submit("host",reveal("1.0"))).status,409);
  assert.equal((await visit(room,"/clock")).html,"1.0|10");
  for(const role of ["a","b","host","watch"]){
    const {html,data}=await read(role);
    assert.deepEqual(data.history,[]);
    assert.deepEqual(data.points,[1,1]);
    assert.equal(data.ready,"10");
    assert.ok(!html.includes("33,22,23,24,13"));
    assert.ok(!html.includes(room.teacherKey));
    if(role!=="host")for(const code of codes)assert.ok(!html.includes(code));
    assert.doesNotMatch(html,/\b(fetch|WebSocket|XMLHttpRequest|EventSource|sendBeacon)\s*\(/);
  }
  assert.equal((await submit("b",lock("1.0","43,32,31,30,19"))).status,303);
  assert.deepEqual((await read("watch")).data.history,[]);
  assert.equal((await submit("a",reveal("1.0"))).status,403);
  const result=await Promise.all([submit("host",reveal("1.0")),submit("host",reveal("1.0"))]);
  assert.deepEqual(result.map(r=>r.status).sort(),[303,409]);
  const {data}=await read("watch");
  assert.equal(data.turn,"1.1");
  assert.equal(data.ready,"00");
  assert.deepEqual(data.points,[9,9]);
  assert.deepEqual(data.history,[[[33,22,23,24,13],[43,32,31,30,19]]]);
});

test("illegal routes, conflicting edits, stale requests and tampered scores cannot change a locked move",async t=>{
  const {room,a,submit,read}=await seats(t);
  for(const path of ["","33,35","33,34,35","43","33,33","33,34,33,34","33,77","33,1e2","33,-1"]){
    assert.equal((await submit("a",lock("1.0",path))).status,400,path);
  }
  assert.equal((await submit("a",{...lock("1.0","33"),points:100})).status,403);
  assert.equal((await submit("a",new URLSearchParams("turn=1.0&action=lock&path=33&path=33"))).status,403);
  assert.equal((await visit(room,"/b",{cookie:a,form:lock("1.0","43")})).status,403);
  assert.equal((await read("watch")).data.ready,"00");
  assert.equal((await submit("a",lock("1.0","33"))).status,303);
  assert.equal((await submit("a",lock("1.0","33"))).status,303);
  assert.equal((await submit("a",lock("1.0","33,22"))).status,409);
  assert.equal((await submit("b",next("1.0"))).status,403);
  assert.equal((await submit("host",next("1.0","-2"))).status,400);
  assert.equal((await read("watch")).data.ready,"10");
  assert.equal((await submit("host",next("1.0"))).status,303);
  assert.equal((await submit("a",lock("1.0","33"))).status,409);
  const {data}=await read("a");
  assert.equal(data.seed,15);
  assert.equal(data.turn,"2.0");
  assert.equal(data.ready,"00");
});

test("rejoining replaces a seat without unlocking it, and a completed match can start again",async t=>{
  const {room,codes,read,submit}=await seats(t);
  const separate=await open(t);
  assert.equal((await visit(separate,"/a",{form:{code:codes[0]}})).status,403);
  await submit("a",lock("1.0","33"));
  const cookie=await login(room,"a",codes[0]);
  assert.equal((await read("a")).data,null);
  assert.equal((await submit("a",lock("1.0","33"))).status,403);
  assert.equal((await visit(room,"/a",{cookie})).data.ready,"10");
  for(let i=0;i<3;i++){
    const turn="1."+i;
    assert.equal((await visit(room,"/a",{cookie,form:lock(turn,"33")})).status,303);
    assert.equal((await submit("b",lock(turn,"43"))).status,303);
    assert.equal((await submit("host",reveal(turn))).status,303);
  }
  assert.equal((await read("watch")).data.history.length,3);
  assert.equal((await submit("b",lock("1.3","43"))).status,409);
  assert.equal((await submit("host",next("1.3",9999))).status,303);
  const {data}=await visit(room,"/a?lang=en",{cookie});
  assert.equal(data.en,true);
  assert.equal(data.seed,9999);
  assert.deepEqual(data.history,[]);
});

test("repeated failed sign-ins do not disable another team or the teacher",async t=>{
  const room=await open(t);
  const bad={form:{code:""}};
  for(let i=0;i<10;i++)assert.equal((await visit(room,"/a",bad)).status,403);
  assert.equal((await visit(room,"/a",bad)).status,429);
  assert.equal((await visit(room,"/b",bad)).status,403);
  assert.ok(await login(room,"host",room.teacherKey));
});

test("generated team and projection pages execute shared routing, lock controls and replay",async t=>{
  const {read,submit}=await seats(t);
  const ui=render(await read("a"));
  const english=render(await read("watch?lang=en"));
  assert.match(english.teal.innerHTML,/1 pt</);
  assert.match(ui.board.innerHTML,/data-cell="38"/);
  ui.algorithm.value="astar";
  const click=id=>ui.board.onclick({target:{closest:()=>({dataset:{cell:String(id)}})}});
  click(13);
  assert.equal(ui.path.value,"33,22,23,24,13");
  click(48);
  assert.ok(ui.path.value.length>14);
  ui.back.onclick();
  ui.clear.onclick();
  assert.equal(ui.path.value,"33");
  click(13);
  await submit("a",lock("1.0",ui.path.value));
  await submit("b",lock("1.0","43"));
  const host=render(await read("host"));
  assert.equal(host.reveal.disabled,false);
  await submit("host",reveal("1.0"));
  const watch=render(await read("watch"));
  assert.match(watch.teal.innerHTML,/9 分/);
  assert.equal(watch.review.hidden,false);
  watch.time.value=0;
  watch.time.oninput();
  assert.match(watch.teal.innerHTML,/1 分/);
  watch.now.onclick();
  assert.match(watch.teal.innerHTML,/9 分/);
});

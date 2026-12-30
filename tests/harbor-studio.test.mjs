import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const read=file=>readFileSync(new URL("../"+file+".js",import.meta.url),"utf8");
const {P,H,M,B,S}=runInNewContext(["territory","world-grid","world-route","tidal-league","harbor-map","harbor",
  "harbor-blocks","harbor-program","harbor-evolution","harbor-view","harbor-studio"].map(read).join("\n")+
  "\n({P:HarborProgram,H:Harbor,M:HarborMap,B:HarborBlocks,S:HarborStudio})");
const plain=o=>JSON.parse(JSON.stringify(o));
const order=(lane,fleet,build="none",slot=0)=>({lane,fleet,build,slot,target:"first"});
const collection=(...entries)=>({format:S.bookFormat,entries});
const exhibit=(save,title="",note="")=>({save,title,note});

// First two waves from the original Ice Sail vs Southerly save, independent of the new encoder.
function legacy(){
  return {format:"occ-harbor-1",seed:13,
    program:[{value:1,sensor:"always",op:"eq",route:"gap",fleet:"swift",site:"cover",build:"frost",target:"first",write:"next"}],
    waves:[
      {orders:[order(0,"swift","frost"),order(2,"swarm","splash")],damage:[2,6],hp:[22,26],spent:[6,8]},
      {orders:[order(2,"swift","frost",2),order(2,"swarm","none",2)],damage:[6,3],hp:[19,20],spent:[12,11]}
    ]};
}
function studio(context){
  const out={};
  const desk=S.open({
    context:()=>({...context,en:true}),t:(_,en)=>en,n:k=>k,lane:i=>i+1,
    each:(list,fn)=>list.map(fn).join(""),button:(_,label)=>label,choice:()=>"",
    refresh:()=>{},tip:text=>out.tip=text,download:(data,name)=>{out.data=plain(data);out.name=name;},
    install:(task,loaded)=>{out.task=task;out.loaded=loaded;},assign:rows=>out.rows=rows,replay:g=>out.game=g
  });
  function exportData(key){
    out.data=null;
    desk.act(key);
    return out.data;
  }
  return {desk,out,level:()=>exportData("export"),album:()=>exportData("collection")};
}

test("a lesson normalizes and owns its terrain, mission and text at the declared boundaries",()=>{
  const fresh=P.course();
  assert.deepEqual(plain(fresh),{format:"occ-harbor-lesson-1",seed:13,title:"",goal:"",
    mission:{type:"win",value:0},config:plain(H.defaults)});
  const course=P.course(9999,{grid:M.fresh(7),life:12,waves:10});
  const data={...course,title:"图".repeat(40),goal:"问".repeat(160),mission:{type:"strike",value:12}};
  const checked=P.lesson(data);
  data.config.grid[11]=0;
  data.mission.value=5;
  assert.equal(checked.config.grid[11],1);
  assert.equal(checked.mission.value,12);
  const valid=[["win",0],["save",126],["survive",1],["strike",12]];
  for(const [type,value] of valid){
    const mission={type,value};
    assert.deepEqual(plain(P.lesson({...checked,mission}).mission),mission);
  }
  for(const [type,value] of [["win",1],["save",127],["save",-1],["survive",13],["strike",0],
    ["strike",12.5],["survive","1"],["unknown",1]])assert.throws(()=>P.lesson({...checked,mission:{type,value}}));
  for(const bad of [null,{format:"wrong"},{seed:-1},{seed:10000},{seed:"13"},{config:null},{config:[]},
    {config:{grid:[1]}},{title:true},{title:"x".repeat(41)},{goal:"x".repeat(161)},{mission:null}])
    assert.throws(()=>P.lesson(bad===null?bad:{...checked,...bad}));
});

test("goal checks use final actual HP, damage and energy from the requested port",()=>{
  const config={life:48,waves:3},turn=[order(0,"armor"),order(2,"swift")];
  let game=P.start(0,config);
  const met=(side,type,value=0)=>P.passed(game.state,side,{type,value});
  game=P.play(game,turn);
  for(const [type,value] of [["win",0],["survive",1],["strike",1],["save",40]])assert.equal(met(0,type,value),false);
  game=P.play(P.play(game,turn),turn);
  assert.deepEqual(plain(game.state.hp),[30,24]);
  assert.deepEqual(plain(game.state.spent),[12,6]);
  assert.equal(met(0,"win"),true);
  assert.equal(met(1,"win"),false);
  assert.equal(met(0,"save",12),true);
  assert.equal(met(0,"save",11),false);
  assert.equal(met(1,"save",6),false);
  assert.equal(met(1,"survive",24),true);
  assert.equal(met(1,"survive",25),false);
  assert.equal(met(0,"strike",24),true);
  assert.equal(met(1,"strike",18),true);
  assert.equal(met(1,"strike",19),false);
  game=P.match(0,[P.preset(1),P.preset(1)],false,config);
  assert.equal(game.state.hp[0],game.state.hp[1]);
  assert.equal(met(0,"win"),false);
  assert.equal(met(1,"save",100),false);
});

test("an original v1 save replays under classic rules and upgrades without trusting past scores",()=>{
  const save=legacy(),{game,rows,task}=P.decode(save);
  assert.deepEqual(task,P.course(13));
  assert.equal(game.state.round,3);
  assert.deepEqual(plain(game.state.hp),[19,20]);
  assert.deepEqual(plain(game.state.energy),[9,9]);
  assert.deepEqual(plain(rows),save.program);
  assert.ok(game.history.every(r=>r.frames.length>1&&r.frames.some(f=>f.shots.length)));
  const upgraded=P.encode(game,rows,task);
  assert.equal(upgraded.format,"occ-harbor-2");
  assert.deepEqual(plain(upgraded.waves),save.waves);
  assert.deepEqual(P.decode(upgraded).game,game);
  assert.throws(()=>P.encode(game,rows,P.course(14)));
  assert.throws(()=>P.encode(game,rows,P.course(13,{waves:7})));
  assert.throws(()=>P.decode({...upgraded,lesson:P.course(14)}));
  assert.throws(()=>P.decode({...upgraded,lesson:P.course(13,{life:27})}));
  for(const field of ["damage","hp","spent"]){
    const bad=legacy();
    bad.waves[1][field][1]++;
    assert.throws(()=>P.decode(bad));
  }
  save.waves[0].orders[0].lane=2;
  assert.equal(game.history[0].orders[0].lane,0);
});

test("museum imports are canonical, deduplicated and atomic for a bad late entry or capacity overflow",()=>{
  const {desk,album}=studio(P.decode(legacy()));
  assert.equal(desk.append(legacy()),true);
  const original=album();
  assert.equal(original.entries[0].save.format,"occ-harbor-2");
  assert.equal(desk.append(original),false);
  const first=exhibit(legacy(),"A");
  for(const bad of [exhibit(legacy(),"x".repeat(41)),exhibit(legacy(),"","x".repeat(241)),exhibit(legacy(),null),
    ...["damage","hp","spent"].map(key=>{
      const save=legacy();save.waves[1][key][0]++;
      return exhibit(save,"B");
    })]){
    assert.throws(()=>desk.append(collection(first,bad)));
    assert.deepEqual(album(),original);
  }
  assert.throws(()=>desk.append(collection()));
  assert.throws(()=>desk.append({format:S.bookFormat,entries:{}}));
  const entries=Array.from({length:22},(_,i)=>exhibit(legacy(),"v"+i));
  assert.equal(desk.append(collection(...entries)),true);
  const before=album();
  assert.equal(before.entries.length,23);
  entries[0].save.program[0].route="bottom";
  entries[0].save.waves[0].spent[0]=99;
  assert.deepEqual(album(),before);
  assert.throws(()=>desk.append(collection(first,exhibit(legacy(),"B"))),/limit/);
  assert.deepEqual(album(),before);
  assert.equal(desk.append(collection(first)),true);
  assert.equal(desk.append(collection(first)),false);
  assert.equal(album().entries.length,24);
});

test("level drafts validate before replacement and escape input and textarea values without changing exports",()=>{
  const {desk,out,level}=studio(P.decode(legacy()));
  const title='A"><b>海 & 船</b>',goal='</textarea><i>风 & 潮</i>';
  const lesson={...P.course(42,{grid:M.fresh(42)}),title,goal,mission:{type:"survive",value:25}};
  desk.load(lesson);
  assert.throws(()=>desk.load({...lesson,config:{bank:7}}));
  const html=desk.design();
  assert.ok(html.includes('value="A&quot;&gt;&lt;b&gt;海 &amp; 船&lt;/b&gt;"'));
  assert.ok(html.includes('&lt;/textarea&gt;&lt;i&gt;风 &amp; 潮&lt;/i&gt;'));
  assert.ok(!html.includes(title)&&!html.includes(goal));
  assert.deepEqual(level(),plain(lesson));
  assert.equal(out.name,"OCC-Level-42");
  desk.change("waves","11");
  assert.deepEqual(level(),plain(lesson));
  desk.paint(12);
  assert.deepEqual(level(),plain(lesson));
  desk.change("life","16");
  assert.equal(level().mission.value,16);
  desk.act("undo");
  assert.deepEqual(level(),plain(lesson));
  desk.act("straight");
  assert.equal(level().config.grid,null);
  desk.act("install");
  assert.deepEqual(plain(out.task),level());
});

test("undo restores terrain and settings while keeping the most recent title and question",()=>{
  const {desk,level}=studio(P.decode(legacy()));
  const task=P.course(16,{grid:M.fresh(16)});
  desk.load(task);
  desk.act("straight");
  assert.equal(level().config.grid,null);
  desk.text("title","星海");
  desk.text("goal","躲避冰塔");
  desk.act("undo");
  assert.deepEqual(level(),{...plain(task),title:"星海",goal:"躲避冰塔"});
  desk.change("waves","7");
  assert.equal(level().config.waves,7);
  desk.text("goal","绕行需要多花几拍？");
  desk.act("undo");
  assert.deepEqual(level(),{...plain(task),title:"星海",goal:"绕行需要多花几拍？"});
});

test("collection export, copy, replay and restore keep original metadata and escape both gallery label sources",()=>{
  const title='"><em>关卡</em>&',goal='</textarea><b>描述</b>';
  const task={...P.course(16,{life:32,waves:3}),title,goal};
  const rows=B.preset(1),game=P.match(16,[rows,P.preset(3)],true,task.config);
  const {desk,out,album}=studio({task,game,rows});
  const work='"><u>组别</u>&',note='</textarea><p>批注 & 证据</p>';
  desk.text("work",work);desk.text("note",note);
  const form=desk.museum();
  assert.ok(form.includes('value="&quot;&gt;&lt;u&gt;组别&lt;/u&gt;&amp;"'));
  assert.ok(form.includes('&lt;/textarea&gt;&lt;p&gt;批注 &amp; 证据&lt;/p&gt;'));
  desk.act("store");
  desk.act("store");
  const saved=album();
  assert.equal(out.name,"OCC-Museum");
  assert.equal(saved.format,S.bookFormat);
  assert.equal(saved.entries.length,2);
  assert.equal(saved.entries[0].title,work);
  assert.equal(saved.entries[0].note,note);
  assert.deepEqual(saved.entries[1].save.lesson,plain(task));
  const mirror=studio(P.decode(legacy()));
  mirror.desk.append(saved);
  assert.deepEqual(mirror.album(),saved);
  const gallery=mirror.desk.museum();
  for(const value of [work,note,title,goal]){
    assert.ok(!gallery.includes(value));
    assert.ok(gallery.includes(S.escape(value)));
  }
  mirror.desk.act("copy","0");
  assert.deepEqual(plain(mirror.out.rows),plain(rows));
  mirror.desk.act("replay","0");
  assert.deepEqual(plain(mirror.out.game),plain(game));
  mirror.desk.act("return","0");
  assert.deepEqual(plain(mirror.out.task),plain(task));
  assert.deepEqual(plain(mirror.out.loaded.game),plain(game));
  mirror.desk.act("remove","0");
  assert.match(mirror.desk.museum(),/Confirm/);
  assert.deepEqual(mirror.album(),saved);
  assert.doesNotMatch(mirror.desk.museum(),/Confirm/);
  mirror.desk.act("remove","0");
  mirror.desk.act("remove","0");
  assert.deepEqual(mirror.album().entries,[saved.entries[1]]);
});

test("a comparison replays both versions from both ports against four rivals on the active terrain",()=>{
  const grid=M.edit(M.fresh(),12,3,false);
  const task=P.course(87,{grid,risk:5,waves:4,life:35,income:7,bank:2});
  const blocks=P.encode(P.start(18),B.preset(2));
  const entries=S.merge([],collection(exhibit(legacy()),exhibit(blocks)));
  const before=plain(entries);
  const expected=before.map(({save})=>{
    const totals={wins:0,draws:0,losses:0,diff:0,spent:0};
    for(const rival of [1,2,3,4])for(const side of [0,1]){
      const teams=[save.program,P.preset(rival)];
      if(side)teams.reverse();
      const {state}=P.match(task.seed,teams,true,task.config);
      const margin=state.hp[side]-state.hp[1-side];
      totals[margin>0?"wins":margin<0?"losses":"draws"]++;
      totals.diff+=margin;
      totals.spent+=state.spent[side];
    }
    return totals;
  });
  assert.notDeepEqual(expected[0],expected[1]);
  assert.deepEqual(plain(S.compare(task,entries)),expected);
  assert.deepEqual(plain(entries),before);
  const {desk,out}=studio({task});
  desk.append(collection(...entries));
  desk.act("versus");
  const duel=P.match(task.seed,entries.map(x=>x.save.program),true,task.config);
  assert.deepEqual(plain(out.game),plain(duel));
  assert.equal(out.game.history.length,4);
});

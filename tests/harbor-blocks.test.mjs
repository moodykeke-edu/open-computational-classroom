import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import test from "node:test";

const read=file=>readFileSync(new URL("../"+file+".js",import.meta.url),"utf8");
const {P,H,M,B}=runInNewContext(["territory","world-grid","world-route","tidal-league","harbor-map","harbor","harbor-blocks","harbor-program"]
  .map(read).join("\n")+"\n({P:HarborProgram,H:Harbor,M:HarborMap,B:HarborBlocks})");
const plain=o=>JSON.parse(JSON.stringify(o));
const b=(cmd,arg,options={})=>({...B.block(cmd,arg),...options});
const source=(main,A=[],Bfunc=[])=>({format:B.format,main,A,B:Bfunc});
const move=(lane,fleet="swift")=>({lane,fleet,slot:0,build:"none",target:"first"});

test("metered races charge actual steps and unique scans before buying ships and banking",()=>{
  const config={grid:M.fresh(13),waves:3},pair=[B.preset(2),P.preset(2)];
  const run=rate=>P.match(13,pair,true,config,rate);
  assert.deepEqual(plain(run(0).state.hp),[12,16]);
  const paid=run(4);
  assert.deepEqual(plain(paid.state.hp),[4,16]);
  assert.deepEqual(plain(paid.state.spent),[18,19]);
  assert.throws(()=>P.encode(paid,pair[0]));
  for(const rate of [-1,1,3,"8",null])assert.throws(()=>run(rate));
  for(const rate of P.rates){
    const game=run(rate),spent=[0,0],energy=[9,9];
    for(const r of game.history){
      for(const [i,m] of r.meter.entries()){
        assert.equal(m.available,energy[i]);
        assert.equal(m.steps,i?1:10);
        assert.equal(m.scans,i?0:3);
        assert.equal(m.fee,Math.ceil((i?1:16)/rate));
        assert.equal(r.before.energy[i],energy[i]-m.fee);
        const cost=m.fee+H.cost(r.orders[i]);
        spent[i]+=cost;
        energy[i]=r.state.done?energy[i]-cost:6+Math.min(3,energy[i]-cost);
        assert.equal(r.state.spent[i],spent[i]);
        assert.equal(r.state.energy[i],energy[i]);
        assert.ok(energy[i]>=0);
      }
    }
    assert.deepEqual(game.state,P.match(13,pair,false,config,rate).state);
  }
  const short=B.edit(pair[0],"main.3.drop");
  const cheaper=P.match(13,[short,pair[1]],true,config,4);
  assert.deepEqual(plain(cheaper.state.hp),[12,22]);
  assert.equal(cheaper.history[0].meter[0].fee,3);
  assert.equal(cheaper.history[0].orders[0].build,"frost");
  const mission={type:"strike",value:8};
  assert.equal(P.passed(paid.state,0,mission),true);
  assert.equal(P.passed(cheaper.state,0,mission),false);
  assert.deepEqual(plain(run(8).state.hp),[12,16]);
  assert.deepEqual(plain(run(16).history.map(r=>r.meter[0].reason)),["ok","ok","ok"]);
});

test("overruns roll back memory and leave enough for a legal launch",()=>{
  const long=source([b("memory",9),b("x","cost1",{count:6}),b("x","cost1",{count:6}),b("route","bottom")]);
  const armor=source([b("fleet","armor",{count:6})]);
  const g=P.match(13,[long,armor],true,{income:5,bank:0,waves:3},4);
  for(const r of g.history){
    const [a,b]=r.meter;
    assert.equal(a.reason,"timeout");assert.equal(a.scans,1);assert.equal(a.fee,3);
    assert.equal(a.next,1);assert.equal(a.order.lane,0);
    assert.equal(b.reason,"swift");assert.equal(b.fee,2);
    assert.ok(r.orders.every((o,i)=>o.fleet==="swift"&&H.valid(r.before,i,o)));
  }
});

test("block compiler copies only well-formed scripts and rejects invalid or hidden operands",()=>{
  const original=B.preset(),copy=P.program(original);
  original.main[0].arg=99;
  assert.equal(copy.main[0].arg,"memory");
  assert.equal(B.is(copy),true);
  assert.equal(B.is(P.preset(1)),false);
  for(const bad of [null,[],{},source([]),source(Array(1)),source([null]),source([{}]),
    {...copy,A:null},{...copy,format:"other"},{...copy,extra:true},source(Array(25).fill(b()))]){
    assert.throws(()=>B.compile(bad));
  }
  for(const patch of [{cmd:"__proto__"},{arg:"constructor"},{when:"script"},{when:"x",cmp:"toString"},
    {rhs:7},{when:"loss",rhs:-1},{count:7},{count:1.1},{count:0},{count:"1"},{op:"divide"},
    {op:"mod",arg:0},{op:"mod",arg:"round"},{cmd:"route",arg:"A"},{cmd:"build",arg:"memory"},
    {cmd:"call",arg:"main"},{cmd:"call",arg:"B",op:"add"},{arg:NaN},{arg:100},{arg:-1},{arg:"1"},{hidden:true}]){
    assert.throws(()=>P.program(source([b("x",1,patch)])));
  }
  for(const m of [null,NaN,-1,1.5,100,"1"])assert.throws(()=>P.decide(H.create(),0,copy,m));
  assert.throws(()=>B.view(source([b("x",'<img onerror="x">')]),{}));
});

test("recursion and expanded calls are checked before execution, including dormant branches",()=>{
  const A=b("call","A"),Bcall=b("call","B");
  assert.throws(()=>B.program(source([b()],[A])),/recursive/);
  assert.throws(()=>B.program(source([A],[Bcall],[A])),/recursive/);
  const heavy=b("call","A",{when:"round",cmp:"gt",rhs:99,count:6});
  assert.throws(()=>B.program(source([heavy],[{...Bcall,count:6}],[b("x",1,{count:6})])),/budget/);
  const max=source([{...A,count:6},b("x",1,{count:4})],[b("y",1,{count:6}),b("x",1,{count:3})]);
  assert.equal(B.compile(max).steps,64);
  assert.equal(P.decide(H.create(),0,max).trace.length,64);
  max.main[1].count++;
  assert.throws(()=>P.decide(H.create(),0,max),/budget/);
});

test("nested functions share registers, check each iteration and freeze a lane before M changes",()=>{
  const rows=source(
    [b("call","A",{count:3}),b("route","memory"),b("memory",99),b("site","y"),b("build","frost"),b("fleet","armor"),b("target","strong")],
    [b("x",1,{op:"add",count:2,when:"x",cmp:"lt",rhs:3}),b("call","B")],
    [b("y","x",{op:"add"}),b("memory","y",{when:"y",cmp:"le",rhs:2})]);
  const state=H.create(22),snapshot=plain({state,rows});
  const a=P.decide(state,0,rows);
  assert.deepEqual(plain({state,rows}),snapshot);
  assert.equal(a.next,99);
  assert.deepEqual(plain(a.order),{lane:1,slot:3,build:"frost",fleet:"armor",target:"strong"});
  assert.equal(a.cost,8);
  assert.equal(a.trace.length,24);
  const x=a.trace.filter(s=>s.name==="A"&&!s.index);
  assert.deepEqual(plain(x.map(s=>[s.x,s.hit])),[[1,true],[2,true],[3,true],[3,false],[3,false],[3,false]]);
  assert.deepEqual(plain(a.trace.filter(s=>s.name==="B"&&!s.index).map(s=>s.y)),[2,5,8]);
  assert.equal(a.trace[0].draft.build,"none");
  assert.equal(a.trace.at(-1).draft.build,"frost");
});

test("integer arithmetic saturates and the editor applies a single transactional change",()=>{
  const rows=source([b("x",12),b("x",10,{op:"mul"}),b("x",8,{op:"mod"}),b("x",10,{op:"sub"}),
    b("y","x",{when:"x",cmp:"ne",rhs:"memory"}),b("route","x")]);
  const a=P.decide(H.create(),0,rows);
  assert.deepEqual(plain(a.trace.map(s=>s.x)),[12,99,3,0,0,0]);
  assert.equal(a.order.lane,0);
  assert.equal(a.trace[4].hit,true);
  const revised=B.edit(rows,"main.2.arg","5");
  assert.equal(revised.main[2].arg,5);
  assert.equal(rows.main[2].arg,8);
  const moved=B.edit(revised,"main.2.up");
  assert.equal(moved.main[1].op,"mod");
  assert.deepEqual(plain(B.edit(moved,"main.1.down")),plain(revised));
  const added=B.edit(B.edit(rows,"A.add"),"A.0.cmd","call");
  assert.equal(added.A[0].arg,"B");
  assert.deepEqual(plain(B.edit(added,"A.0.drop")),rows);
  assert.throws(()=>B.edit(added,"A.0.arg","A"),/recursive/);
  for(const v of ["","-1"," 2","2.5","0","100","NaN","round"])assert.throws(()=>B.edit(rows,"main.2.arg",v));
  for(const key of ["__proto__.add","main.0.up","main.0.__proto__","main.0.cmd.extra","main.98.down"])
    assert.throws(()=>B.edit(rows,key,1));
});

test("sensors only use the last revealed orders, and each side carries its own M across real waves",()=>{
  const {state,history:[last]}=P.play(P.start(17),[move(0),move(2,"armor")]);
  const watch=B.preset(1),a=P.decide(state,0,watch,1,last),b=P.decide(state,1,watch,0,last);
  assert.deepEqual(plain([a.values.enemy,a.values.enemyFleet,a.values.damage,a.values.loss]),[3,3,6,8]);
  assert.deepEqual(plain([b.values.enemy,b.values.enemyFleet,b.values.damage,b.values.loss]),[1,1,8,6]);
  assert.equal(a.next,0);
  assert.equal(a.order.lane,2);
  assert.equal(a.order.fleet,"armor");
  assert.equal(a.order.build,"none");
  const opening=P.decide(H.create(),0,watch);
  assert.equal(opening.trace.some(s=>s.name==="A"),false);
  assert.equal(opening.steps,4);
  assert.equal(opening.maxSteps,12);
  const relay=B.preset(),stay=B.edit(relay,"main.1.count","3");
  const game=P.match(17,[relay,stay]);
  assert.deepEqual(plain(game.history.slice(0,3).map(r=>r.orders.map(o=>o.lane))),[[0,0],[2,0],[1,0]]);
  assert.equal(game.state.done,true);
});

test("students can construct a working function and repeated call starting from the fresh editor",()=>{
  let rows=B.edit(B.preset(),"new");
  const changes=[["A.add"],["A.0.cmd","memory"],["A.0.op","add"],["A.0.arg","2"],
    ["main.0.cmd","call"],["main.0.count","2"],["main.add"],["main.1.cmd","route"],
    ["main.1.arg","memory"],["main.add"],["main.2.cmd","build"],["main.2.arg","frost"],
    ["main.2.when","energy"],["main.2.cmp","ge"],["main.2.rhs","7"]];
  for(const [key,value] of changes){
    const html=B.view(rows,P.decide(H.create(),0,rows),true);
    assert.ok(html.includes('data-hb="'+key+'"'),key);
    rows=B.edit(rows,key,value);
  }
  const game=P.match(15,[rows,P.preset(1)]);
  const [first,second]=game.history;
  assert.equal(first.orders[0].lane,1);
  assert.equal(first.orders[0].build,"frost");
  assert.equal(second.orders[0].lane,2);
  assert.equal(P.decide(H.create(15,{bank:0}),0,rows).order.build,"none");
});

test("surveyor chooses the least skiff time plus route risk on actual charts for either port",()=>{
  const visited=new Set();
  for(let seed=0;seed<12;seed++){
    const state=H.create(seed,{grid:M.fresh(seed),risk:5});
    state.towers[1][0]={kind:"frost",level:1};
    for(const side of [0,1]){
      const a=P.decide(state,side,B.preset(2));
      const costs=[0,1,2].map(lane=>{
        const route=M.route(state,side,lane,"swift");
        return route.time+route.risk;
      });
      assert.deepEqual([a.values.cost1,a.values.cost2,a.values.cost3],costs);
      assert.equal(a.order.lane,costs.indexOf(Math.min(...costs)));
      visited.add(a.order.lane);
    }
  }
  assert.equal(visited.size,3);
});

test("energy and occupancy fallback match the rules engine, preserving the intended order in the trace",()=>{
  const rows=source([b("fleet","armor"),b("build","splash"),b("site","two")]);
  const state=H.create(6,{income:5,bank:0});
  const a=P.decide(state,0,rows);
  assert.equal(a.trace.at(-1).cost,9);
  assert.equal(a.cost,4);
  assert.equal(a.order.build,"none");
  assert.ok(H.valid(state,0,a.order));
  assert.match(B.view(rows,a,true),/Not enough energy/);
  const full=H.create();
  full.towers[0].fill({kind:"bolt",level:1});
  const fixed=P.decide(full,0,rows);
  assert.equal(fixed.order.build,"none");
  assert.match(B.view(rows,fixed),/没有可用塔位/);
  const auto=P.decide(full,0,B.edit(rows,"main.2.arg","cover"));
  assert.equal(auto.order.build,"up");
  assert.equal(auto.cost,7);
});

test("all examples run against original captains, replay exactly and reject tampered imports",()=>{
  const config={grid:M.fresh(8),life:48,income:5,bank:0,waves:10};
  for(const i of [0,1,2]){
    const rows=B.preset(i),teams=[rows,P.preset(i+1)],game=P.match(8,teams,true,config);
    assert.ok(game.state.done);
    assert.deepEqual(plain(P.match(8,teams,false,config).state),plain(game.state));
    let memory=1,spent=0;
    game.history.forEach((r,j)=>{
      const a=P.decide(r.before,0,rows,memory,game.history[j-1]);
      assert.deepEqual(plain(a.order),plain(r.orders[0]));
      assert.ok(a.cost<=r.before.energy[0]);
      assert.equal(a.steps,a.trace.length);
      assert.ok(a.steps<=a.maxSteps&&a.maxSteps<=B.budget);
      memory=a.next;
      spent+=a.cost;
    });
    assert.equal(spent,game.state.spent[0]);
    const file=plain(P.encode(game,rows)),decoded=P.decode(file);
    assert.deepEqual(plain(decoded.rows),plain(rows));
    assert.deepEqual(plain(decoded.game.state),plain(game.state));
    file.program.A[0]=b("call","A");
    assert.throws(()=>P.decode(file),/recursive/);
    assert.deepEqual(plain(decoded.rows),plain(rows));
  }
});

test("localized block controls and trace navigation work through the scoped editor events",()=>{
  const rows=B.preset(),a=P.decide(H.create(),0,rows);
  const html=B.view(rows,a,true);
  assert.match(html,/Tidal relay/);
  assert.match(html,/data-hb="main.1.count"/);
  assert.doesNotMatch(html,/undefined|data-act=|data-field=/);
  assert.match(B.view(rows,a,false),/单步追踪/);
  const frames=Array.from(html.matchAll(/data-hb-frame="(\w+)"/g),m=>({dataset:{hbFrame:m[1]}}));
  assert.equal(frames.length,a.trace.length);
  const events={},notice={},lines=[],buttons=["first","prev","next","last"].map(walk=>({dataset:{walk}}));
  const root={querySelectorAll:sel=>({"[data-hb-frame]":frames,"[data-hb-line]":lines,"[data-walk]":buttons}[sel]||[]),
    addEventListener:(name,fn)=>events[name]=fn};
  const doc={getElementById:id=>id==="harborBlocks"?root:notice};
  let saved=null;
  B.bind(doc,rows,next=>{saved=next;},true);
  const click=button=>events.click({target:{closest:()=>button}});
  click(buttons[2]);
  assert.equal(frames[0].hidden,true);
  assert.equal(frames[1].hidden,false);
  click(buttons[3]);
  assert.equal(frames.at(-1).hidden,false);
  assert.equal(buttons[2].disabled,true);
  const target={dataset:{hb:"main.1.count",was:"2"},value:"7"};
  events.change({target});
  assert.equal(saved,null);
  assert.equal(target.value,"2");
  assert.match(notice.textContent,/1 to 6/);
  target.value="3";
  events.change({target});
  assert.equal(saved.main[1].count,3);
  click({dataset:{hb:"preset.2"}});
  assert.deepEqual(plain(saved),plain(B.preset(2)));
});

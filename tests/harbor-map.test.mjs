import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const read=file=>readFileSync(new URL("../"+file+".js",import.meta.url),"utf8");
const {T,H,M,V}=runInNewContext(["territory","world-grid","world-route","harbor-map","harbor","harbor-view"]
  .map(read).join("\n")+"\n({T:Territory,H:Harbor,M:HarborMap,V:HarborView})");
const plain=v=>JSON.parse(JSON.stringify(v));
const order=(lane=0,build="none",slot=0,fleet="swift")=>({lane,build,slot,fleet,target:"first"});
const seeds=[0,1,2,13,87,531,4671,9999];

test("fog charges the chosen expansion count, keeps hidden towers out of the plan and sails the locked route",()=>{
  const s=H.create(13,{grid:M.fresh(13),income:8});
  s.towers[1][1]={kind:"bolt",level:1};
  const move=order(0,"bolt");
  const hidden=H.scout(s,0,move,"astar",false),seen=H.scout(s,0,move,"astar",true);
  assert.equal(hidden.time,11);assert.equal(seen.time,14);
  assert.equal(hidden.towers[1][1],null);
  assert.equal(seen.fee,Math.ceil(seen.expanded/18)+1);
  assert.deepEqual(plain(M.algorithms.map(k=>H.scout(s,0,move,k,false).expanded)),[11,30,11,29]);
  for(const seed of seeds){
    const state=H.create(seed,{grid:M.fresh(seed),income:8});
    for(const key of M.algorithms){
      const p=H.scout(state,0,move,key,false),r=H.patrol(state,[],move,key,false);
      assert.equal(p.fee,Math.ceil(p.expanded/18));
      assert.equal(new Set(p.path).size,p.path.length);
      assert.ok(p.path.every((id,j)=>state.config.grid[id]&&(!j||T.distance(id,p.path[j-1])===1)));
      assert.deepEqual(r.routes[0],p.path);
      assert.equal(r.state.spent[0],H.cost(move)+p.fee);
      assert.equal(r.state.energy[0],8+Math.min(3,11-r.state.spent[0]));
    }
  }
  assert.throws(()=>H.patrol(s,[],move,"unknown",false));
});

test("Coral predicts only from the three previous reveals and never from a new order",()=>{
  const s=H.create(13,{grid:M.fresh(),income:8});
  const past=[0,2,2,1].map(i=>({orders:[order(i,"none",0,i===2?"armor":"swift")]}));
  const a=H.patrol(s,past,order(0),"astar",true),b=H.patrol(s,past.slice(1),order(1),"dfs",false);
  assert.equal(a.expected,2);assert.equal(a.kind,"armor");
  assert.equal(a.orders[1].build,"frost");assert.equal(a.orders[1].slot,2);
  assert.deepEqual(a.orders[1],b.orders[1]);
  assert.notEqual(H.patrol(s,[],order(),"astar",false).orders[1].lane,a.orders[1].lane);
});

test("configuration defaults and limits preserve straight-lane play, including final-wave rules",()=>{
  const classic=H.create();
  assert.deepEqual(classic,H.create(13,{}));
  assert.deepEqual(M.config({}),classic.config);
  assert.deepEqual(plain(M.route(classic,1,0)),{path:[21,20,19,18,17,16,15,14,13,12,11],time:12,risk:0});
  for(const input of [null,[],{map:[]},{life:11},{life:49},{life:"20"},{bank:7},{bank:-1},
    {income:4},{income:13},{waves:2},{waves:11},{risk:1},{risk:null},{grid:new Array(77)},{grid:[1]}])
    assert.throws(()=>H.create(13,input));
  const custom=H.create(0,{life:48,income:5,bank:0,waves:3});
  assert.deepEqual(plain(custom.hp),[48,48]);
  assert.deepEqual(plain(custom.energy),[5,5]);
  assert.equal(H.valid(custom,0,order(0,"bolt")),false);
  let game=custom;
  for(let wave=1;wave<=3;wave++){
    const next=H.step(game,[order(),order()]);
    assert.equal(next.frames[0].ships[0].max,wave===3?6:3);
    assert.equal(next.state.energy[0],wave===3?3:5);
    assert.equal(next.state.done,wave===3);
    game=next.state;
  }
  const high=H.create(5,{waves:10,income:12,bank:6,life:48,risk:5});
  assert.equal(high.energy[0],18);
  assert.equal(H.fleet("armor",10,10).hp,17);
  assert.equal(H.fleet("armor",6,10).hp,13);
});

test("free charts lock tower pads and coasts, support one-sided edits and reject isolated berths atomically",()=>{
  const grid=M.fresh();
  assert.equal(grid.length,77);
  for(const seed of [-1,10000,null,"13"])assert.throws(()=>M.fresh(seed));
  for(const id of [-1,11,21,22,24,26,28,46,48,52,77,1.5])assert.throws(()=>M.edit(grid,id,3,false));
  for(const [id,value] of [[24,1],[11,0],[12,2],[0,1],[5,-1]]){
    const tampered=grid.slice();
    tampered[id]=value;
    assert.throws(()=>M.config({grid:tampered}));
  }
  const before=plain(grid);
  assert.throws(()=>M.edit(grid,12,0,false),/cut/);
  assert.throws(()=>M.edit(grid,12,1,"false"));
  const one=M.edit(grid,12,3,false);
  assert.equal(one[12],3);
  assert.equal(one[20],1);
  const both=M.edit(grid,12,3,true);
  assert.equal(both[12],3);
  assert.equal(both[20],3);
  assert.deepEqual(plain(grid),before);
  const s=H.create(13,{grid:one});
  one[12]=1;
  assert.equal(s.config.grid[12],3);
  assert.ok(s.slow.includes(12));
});

// Independent relaxation with explicit coast restrictions and local entry costs.
function minimum(s,side,lane,kind){
  const start=11+22*lane+side*10,goal=T.mirror(start),{grid,risk}=s.config;
  const d=Array(77).fill(Infinity);
  d[start]=0;
  let changed=true;
  while(changed){
    changed=false;
    for(let id=0;id<77;id++){
      if(!grid[id]||id!==goal&&(id%11===0||id%11===10))continue;
      let near=Infinity;
      for(const j of [id+11,id-11,id-1,id+1])if(Math.abs(id%11-j%11)<=1)near=Math.min(near,d[j]??Infinity);
      let weight=(kind==="armor"?2:1)+Number(grid[id]===3);
      s.towers[1-side].forEach((tower,slot)=>{
        const pad=H.slots[1-side][slot];
        if(tower&&Math.abs(id%11-pad%11)<=1&&Math.abs(Math.floor(id/11)-Math.floor(pad/11))<=1)
          weight+=tower.level*risk;
      });
      const next=near+Math.min(9,weight);
      if(next<d[id]){d[id]=next;changed=true;}
    }
  }
  return d[goal];
}

test("weighted minimum, mirror ties and fresh caches agree across power, pace and asymmetric maps",()=>{
  for(const seed of seeds){
    const base=M.fresh(seed);
    assert.deepEqual(base,M.fresh(seed));
    assert.deepEqual(base,base.map((_,i)=>base[T.mirror(i)]));
    for(const risk of [0,2,5]){
      const grid=risk===5?M.edit(base,12,3,false):base;
      const s=H.create(seed,{grid,risk});
      for(const team of s.towers){
        team[0]={kind:"frost",level:1};
        team[1]={kind:"bolt",level:2};
        team[3]={kind:"splash",level:1};
      }
      for(const lane of [0,1,2])for(const kind of ["swift","armor"])for(const side of [0,1]){
        const plan=M.route(s,side,lane,kind),{path}=plan;
        assert.equal(path[0],11+22*lane+side*10);
        assert.equal(path.at(-1),T.mirror(path[0]));
        assert.ok(path.every((id,i)=>grid[id]&&(!i||T.distance(id,path[i-1])===1)));
        assert.ok(path.slice(1,-1).every(id=>id%11!==0&&id%11!==10));
        assert.equal(plan.time+plan.risk,minimum(s,side,lane,kind));
        assert.equal(plan.time,(path.length-1)*(kind==="swift"?1:2)+path.filter(i=>grid[i]===3).length);
        if(risk!==5)assert.deepEqual(path.map(T.mirror),M.route(s,1-side,lane,kind).path);
        path[0]=-1;
        assert.notEqual(M.route(s,side,lane,kind).path[0],-1);
      }
    }
  }
});

test("orders reroute in the wave a tower is built or upgraded and can change actual harbor losses",()=>{
  const grid=M.fresh(),orders=[order(),order(0,"bolt",1)];
  const safe=H.create(13,{grid}),fast=H.create(13,{grid,risk:0});
  const a=H.step(safe,orders),b=H.step(fast,orders);
  assert.equal(M.route(safe,0,0).time,11);
  assert.equal(M.route(a.state,0,0).time,14);
  assert.equal(a.damage[0],6);
  assert.equal(b.damage[0],0);
  assert.equal(a.frames.find(frame=>frame.hp[1]<H.life).tick,14);
  assert.notDeepEqual(a.routes[0],b.routes[0]);
  const before=H.step(safe,[order(1),order(1,"bolt")]);
  const after=H.step(before.state,[order(1),order(1,"up")]);
  assert.notDeepEqual(after.routes[0],before.routes[0]);
  assert.equal(M.route(before.state,0,1).risk,10);
  assert.equal(M.route(after.state,0,1).risk,12);
  assert.equal(after.state.towers[1][0].level,2);
});

test("ships follow the published paths with real slow cells, frost, reloads and harbor arrivals",()=>{
  let icy=0,shots=0,vertical=0;
  for(const seed of seeds){
    const s=H.create(seed,{grid:M.fresh(seed),risk:0});
    for(const kind of H.fleets)for(const build of ["none","frost","bolt","splash"]){
      const orders=[order(1,build,0,kind),order(0,build,1,kind)];
      const run=H.step(s,orders),fast=H.step(s,orders,false);
      assert.deepEqual(fast.routes,run.routes);
      assert.deepEqual(fast.state,run.state);
      assert.deepEqual(fast.damage,run.damage);
      assert.equal(fast.frames.length,0);
      const last=new Map(),prior=new Map(),hp=s.hp.slice();
      for(const frame of run.frames){
        assert.deepEqual(frame.routes,run.routes);
        for(const ship of frame.ships){
          const path=run.routes[ship.side],index=path.indexOf(ship.cell),old=prior.get(ship.id);
          assert.ok(index>=0);
          if(old){
            assert.ok(index===old.index||index===old.index+1);
            if(Math.abs(ship.cell-old.cell)===11)vertical++;
            if(old.frozen){assert.equal(ship.cell,old.cell);icy++;}
          }
          prior.set(ship.id,{...ship,index});
          if(index===path.length-1)hp[1-ship.side]-=H.fleet(kind,1).damage;
        }
        assert.deepEqual(frame.hp,hp);
        for(const shot of frame.shots){
          assert.ok(M.covers(shot.from,shot.to));
          if(last.has(shot.from))assert.ok(frame.tick-last.get(shot.from)>=H.tower(build,1).cooldown);
          last.set(shot.from,frame.tick);
          shots++;
        }
      }
      if(build==="none")for(let i=0;i<2;i++){
        const plan=M.route(s,i,orders[i].lane,kind);
        assert.equal(run.frames.find(f=>f.hp[1-i]<s.hp[1-i]).tick,plan.time);
      }
    }
  }
  assert.ok(icy&&shots&&vertical);
});

test("editable SVG exposes only mutable cells, and real traces replace pre-commit guesses",()=>{
  const s=H.create(13,{grid:M.fresh(),life:36});
  const editor=V.draw(s,null,{edit:true,en:true,routes:[M.route(s,0,0).path]});
  const ids=[...editor.matchAll(/data-cell="(\d+)"/g)].map(m=>Number(m[1]));
  assert.equal(ids.length,55);
  assert.ok(ids.every(M.editable));
  assert.match(editor,/data-route="0"/);
  assert.match(editor,/36 \/ 36/);
  assert.doesNotMatch(editor,/data-slot=|data-lane=|NaN|undefined/);
  const o=order(0,"bolt",1),result=H.step(s,[order(),o]);
  assert.match(V.draw(s,null,{order:o}),/预览/);
  const play=V.draw(result.state,result.frames[2]);
  assert.match(play,/data-route="1"/);
  assert.doesNotMatch(play,/data-cell|NaN|undefined/);
  const bad=V.draw(result.state,null,{order:o,side:1});
  assert.doesNotMatch(bad,/预览/);
});

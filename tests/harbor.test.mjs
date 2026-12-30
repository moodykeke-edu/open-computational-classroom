import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const read=n=>readFileSync(new URL("../"+n+".js",import.meta.url),"utf8");
const {H,T,G}=runInNewContext(["territory","world-grid","harbor"].map(read).join("\n")+
  "\n({H:Harbor,T:Territory,G:WorldGrid})");
const plain=x=>JSON.parse(JSON.stringify(x));
const order=(fleet="swift",build="none",slot=0,lane=0,target="first")=>({fleet,build,slot,lane,target});

test("both harbors share a reproducible mirrored tide and the same opening choices",()=>{
  for(const seed of [0,1,13,689,9999]){
    const s=H.create(seed);
    assert.deepEqual(s,H.create(seed));
    assert.equal(s.slow.length,6);
    assert.equal(new Set(s.slow).size,6);
    for(const id of s.slow){
      assert.ok(s.slow.includes(T.mirror(id)));
      assert.ok([1,3,5].includes(Math.floor(id/T.width)));
      assert.ok(id%11>0&&id%11<10);
    }
  }
  assert.deepEqual(plain(H.slots[0]),[24,26,46,48]);
  assert.deepEqual(H.slots[1],H.slots[0].map(T.mirror));
  const s=H.create();
  let choices=0;
  for(const f of H.fleets)for(const b of H.builds)for(const target of H.targets)
    for(let lane=0;lane<3;lane++)for(let slot=0;slot<(b==="none"?1:4);slot++){
      const o=order(f,b,slot,lane,target);
      assert.equal(H.valid(s,0,o),H.valid(s,1,o));
      if(H.valid(s,0,o)){
        assert.equal(H.cost(o),H.fees[f]+H.fees[b]);
        choices++;
      }
    }
  assert.equal(choices,351);
  for(const seed of [-1,1.5,10000,"13",null])assert.throws(()=>H.create(seed));
});

test("orders must be legal for the public board before either port spends energy",()=>{
  let s=H.create();
  const costly=order("armor","splash"),upgrade=order("swift","up");
  assert.equal(H.valid(s,0,upgrade),false);
  s=H.step(s,[costly,order()]).state;
  assert.deepEqual(plain(s.energy),[6,9]);
  assert.deepEqual(plain(s.spent),[9,2]);
  const before=plain(s);
  const bad=[null,{},order("swift","bolt"),order("armor","frost",1),order("other"),
    order("swift","missing"),order("swift","none",4),order("swift","none",0,-1),
    order("swift","none",1,0,"unknown"),{...order(),lane:"1"}];
  for(const entry of bad){
    assert.equal(H.valid(s,0,entry),false);
    assert.throws(()=>H.step(s,[entry,order()]));
    assert.deepEqual(plain(s),before);
  }
  for(const entries of [[],[order()],[order(),order(),order()],null])assert.throws(()=>H.step(s,entries));
  const next=H.step(s,[upgrade,order()]).state;
  assert.deepEqual(plain(next.towers[0][0]),{kind:"splash",level:2});
  assert.equal(H.valid(next,0,upgrade),false);
  assert.deepEqual(plain(next.energy),[7,9]);
  assert.deepEqual(plain(s),before);
  assert.throws(()=>H.cost(order("toString")));
  assert.throws(()=>H.tower("unknown",1));
  assert.throws(()=>H.fleet("swarm",7));
});

test("each tower has a distinct counter and only guards the two adjoining lanes",()=>{
  const s=H.create();
  for(const [tower,damage] of [["none",[6,6,8]],["bolt",[0,1,4]],["frost",[4,3,0]],["splash",[2,0,8]]]){
    const actual=Array.from(H.fleets,f=>H.step(s,[order(f),order("swift",tower)]).damage[0]);
    assert.deepEqual(actual,damage);
  }
  for(let i=0;i<4;i++)for(let lane=0;lane<3;lane++){
    const expected=lane===1||(i<2)===(lane===0);
    const r=H.step(s,[order("swift","none",0,lane),order("swift","bolt",i)]);
    assert.equal(r.frames.some(frame=>frame.shots.length>0),expected);
    assert.equal(r.damage[0],expected?0:6);
  }
  const hits=Array.from(H.targets,target=>H.step(s,[order(),order("swift","frost",0,0,target)]).damage[0]);
  assert.deepEqual(hits,[4,4,6]);
});

test("tides delay movement, ice stacks with a shoal and splash can sink several ships per shot",()=>{
  const s=H.create(),frozen=H.step(s,[order(),order("swift","frost")]);
  const lead=frames=>frames.map(f=>f.ships.find(u=>u.side===0&&u.id===frames[0].ships[0].id));
  const route=lead(frozen.frames);
  assert.deepEqual(plain(route.slice(0,11).map(ship=>ship.cell)),[11,12,13,14,14,15,16,17,18,18,18]);
  assert.equal(route[8].frozen,true);
  assert.equal(route[8].hp,1);
  const salvo=H.step(s,[order("swarm"),order("swift","splash")]);
  assert.equal(salvo.frames.flatMap(f=>f.shots).length,2);
  assert.equal(salvo.damage[0],0);
  assert.equal(salvo.frames[8].ships.filter(u=>u.side===0).length,3);
});

test("a final surge strengthens all hulls, keeps building history and never pays a seventh wave",()=>{
  for(const [kind,hp] of [["swift",[3,4,6]],["swarm",[2,3,5]],["armor",[11,13,17]]])
    assert.deepEqual([1,4,6].map(r=>H.fleet(kind,r).hp),hp);
  let s=H.create();
  const loss=[];
  for(let k=1;k<=6;k++){
    assert.equal(s.round,k);
    assert.ok(!s.done);
    const o=order("armor",k===1?"frost":"none");
    const r=H.step(s,[o,o]);
    loss.push(r.damage[0]);
    if(k<6)assert.notDeepEqual(r.state.slow,s.slow);
    s=r.state;
    assert.equal(s.towers[0][0].kind,"frost");
    assert.equal(s.towers[1][0].level,1);
  }
  assert.deepEqual(loss,[0,0,0,4,4,4]);
  assert.deepEqual(plain(s.hp),[16,16]);
  assert.equal(s.round,H.waves);
  assert.equal(s.done,true);
  assert.deepEqual(plain(s.energy),[5,5]);
  assert.deepEqual(plain(s.spent),[28,28]);
  assert.throws(()=>H.step(s,[order(),order()]));
});

test("both convoys resolve even if a faster ship destroys the opposite harbor first",()=>{
  let s=H.create();
  for(let k=0;k<3;k++)s=H.step(s,[order("armor"),order("armor")]).state;
  assert.deepEqual(plain(s.hp),[4,4]);
  const r=H.step(s,[order("swift"),order("armor")]);
  assert.ok(r.frames.some(f=>f.hp[1]===0&&f.hp[0]>0));
  assert.deepEqual(plain(r.state.hp),[0,0]);
  assert.deepEqual(plain(r.damage),[4,4]);
  assert.equal(r.state.round,4);
  assert.equal(r.state.done,true);
  assert.deepEqual(plain(r.frames.at(-1).hp),[0,0]);
});

test("most legal-order trials reach the last wave and more than half still inflict damage",()=>{
  const random=G.random(13),pick=items=>items[Math.floor(random()*items.length)];
  function sample(s,side){
    const choices=[];
    for(const kind of H.fleets)for(const build of H.builds)for(let j=0;j<(build==="none"?1:4);j++){
      const o=order(kind,build,j,pick([0,1,2]),pick(H.targets));
      if(H.valid(s,side,o))choices.push(o);
    }
    return pick(choices);
  }
  let finals=0,damage=0;
  for(let seed=0;seed<1000;seed++){
    let s=H.create(seed);
    while(!s.done){
      const r=H.step(s,[sample(s,0),sample(s,1)],false);
      if(s.round===H.waves){
        finals++;
        if(r.damage.some(Boolean))damage++;
      }
      s=r.state;
    }
  }
  assert.ok(finals>900,finals);
  assert.ok(damage*2>finals,damage+" / "+finals);
});

test("fast trials match visible combat, first arrivals and mirror images for six-wave tactics",()=>{
  const random=G.random(73);
  const pick=list=>list[Math.floor(random()*list.length)];
  for(let seed=0;seed<32;seed++){
    let s=H.create(seed);
    while(!s.done){
      const orders=[0,1].map(i=>{
        const slot=pick([0,1,2,3]),base=s.towers[i][slot];
        const build=!base?pick(["bolt","frost","splash"]):base.level===1?"up":"none";
        const o=order(pick(H.fleets),build,slot,pick([0,1,2]),pick(H.targets));
        return H.valid(s,i,o)?o:{...o,build:"none"};
      });
      const r=H.step(s,orders),fast=H.step(s,orders,false);
      assert.deepEqual(fast.state,r.state);
      assert.deepEqual(fast.damage,r.damage);
      assert.equal(fast.frames.length,0);
      const flip=board=>({...board,towers:board.towers.slice().reverse(),energy:board.energy.slice().reverse(),
        hp:board.hp.slice().reverse(),spent:board.spent.slice().reverse()});
      const reverse=H.step(flip(s),orders.slice().reverse());
      assert.deepEqual(plain(reverse.state),plain(flip(r.state)));
      const live=s.hp.slice(),lastFire=new Map();
      assert.ok(r.frames.length<60);
      for(const [tick,f] of r.frames.entries()){
        const backwards=reverse.frames[tick];
        assert.equal(f.tick,tick);
        assert.equal(f.ships.length,backwards.ships.length);
        assert.equal(new Set(f.ships.map(u=>u.id)).size,f.ships.length);
        for(const ship of f.ships){
          const {side,kind,cell,hp,max}=ship;
          const mirror=backwards.ships.find(u=>u.side!==side&&u.id%10===ship.id%10);
          assert.equal(mirror.cell,T.mirror(cell));
          assert.equal(mirror.hp,hp);
          assert.ok(hp>0&&hp<=max);
          assert.equal(Math.floor(cell/T.width),1+2*orders[side].lane);
          if(cell%T.width===(side?0:10))live[1-side]=Math.max(0,live[1-side]-H.fleet(kind,s.round).damage);
        }
        assert.deepEqual(f.hp,live);
        assert.deepEqual(backwards.hp,live.slice().reverse());
        for(const {from,to,kind} of f.shots){
          assert.ok(Math.abs(from%11-to%11)<=1);
          assert.equal(Math.abs(Math.floor(from/11)-Math.floor(to/11)),1);
          const defender=H.slots[0].includes(from)?0:1;
          const tower=r.state.towers[defender][H.slots[defender].indexOf(from)];
          assert.equal(tower.kind,kind);
          if(lastFire.has(from))assert.ok(tick-lastFire.get(from)>=H.tower(kind,tower.level).cooldown);
          lastFire.set(from,tick);
          assert.ok(backwards.shots.some(shot=>shot.from===T.mirror(from)&&shot.to===T.mirror(to)));
        }
      }
      assert.deepEqual(r.state.hp,live);
      s=r.state;
    }
  }
});

import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const {ChannelMap:M,Territory:G}=runInNewContext([
  ...["territory.js","world-grid.js","world-route.js","channel-map.js"].map(read),
  "({ChannelMap,Territory})"
].join("\n"));
const mirror=i=>i+10-2*(i%11);
const keys=["bfs","dijkstra","astar"];
const seeds=[0,1,2,13,33,79,617,8234,9999];

test("channels add reproducible symmetric currents to the same islands and keep ports and beacons clear",()=>{
  for(const seed of seeds){
    const map=M.create(seed),base=G.create({mode:"duel",seed});
    assert.deepEqual(M.create(seed),map);
    assert.deepEqual(map.starts,G.starts);
    assert.deepEqual(map.goals,base.goals);
    assert.equal(map.costs.length,77);
    for(const id of [...map.starts,...map.goals])assert.equal(map.costs[id],1);
    map.costs.forEach((c,i)=>{
      assert.equal(c,map.costs[mirror(i)]);
      assert.ok(base.owners[i]===-1?c===0:[1,3,5].includes(c));
    });
  }
  for(const seed of [-1,10000,1.5,"13"])assert.throws(()=>M.create(seed));
});

test("the first crossing trades two extra steps for six units of energy",()=>{
  const map=M.create(),result=M.plan(map,33,38);
  assert.equal(map.seed,13);
  assert.deepEqual(keys.map(k=>[result[k].path.length-1,result[k].cost,result[k].events.length]),
    [[7,15,20],[9,9,21],[9,9,13]]);
  assert.deepEqual(result.dijkstra.path,result.astar.path);
  assert.equal(M.energy(map,[33]),0);
  assert.equal(M.energy(map,[33,34,33]),6);
  for(const path of [null,[],[35],[33,34,35],[33,38],[33,33],[10,11],[-1],[77],[33,"34"],[33,34.1]])
    assert.throws(()=>M.energy(map,path));
  for(const args of [[35,33],[33,35],[33,77],[33,"38"],[null,33]])
    assert.throws(()=>M.plan(map,...args));
  assert.throws(()=>M.plan({costs:[1]},0,0));
  assert.throws(()=>M.plan({costs:Array(77).fill(4)},0,0));
});

// Independent repeated relaxation on the rectangular chart, with and without weights.
function distances(costs,start,weighted){
  const d=Array(77).fill(Infinity);
  d[start]=0;
  let changed=true;
  while(changed){
    changed=false;
    for(let i=0;i<77;i++){
      if(!costs[i])continue;
      const best=Math.min(d[i-11]??Infinity,d[i+11]??Infinity,
        i%11?d[i-1]:Infinity,i%11<10?d[i+1]:Infinity)+(weighted?costs[i]:1);
      if(d[i]>best){d[i]=best;changed=true;}
    }
  }
  return d;
}

test("BFS minimizes steps and both weighted searches minimize actual entry costs",()=>{
  for(const seed of seeds){
    const map=M.create(seed);
    for(const start of [33,43,38]){
      const moves=distances(map.costs,start,false),cost=distances(map.costs,start,true);
      for(const goal of map.goals){
        const result=M.plan(map,start,goal);
        assert.equal(result.bfs.path.length-1,moves[goal]);
        assert.equal(result.dijkstra.cost,cost[goal]);
        assert.equal(result.astar.cost,cost[goal]);
        for(const key of keys){
          const {path}=result[key];
          assert.equal(path[0],start);
          assert.equal(path.at(-1),goal);
          assert.equal(M.energy(map,path),result[key].cost);
        }
      }
    }
  }
});

test("opposite ports see reflected routes, ties, frontiers and replay costs in chart coordinates",()=>{
  for(const seed of [0,13,9999]){
    const map=M.create(seed);
    for(const [a,b] of [[33,38],[38,13],[13,63]]){
      const left=M.plan(map,a,b),right=M.plan(map,mirror(a),mirror(b));
      for(const key of keys){
        const n=left[key].events.length;
        assert.equal(n,right[key].events.length);
        for(let i=0;i<=n;i++){
          const step=M.inspect(map,left,key,i),other=M.inspect(map,right,key,i);
          const current=i?left[key].events[i-1].id:-1;
          assert.equal(step.current,current);
          assert.equal(other.current,i?mirror(current):-1);
          assert.equal(step.closed.filter(Boolean).length,i);
          assert.equal(step.g,i?M.energy(map,step.path):0);
          const from=i?current:a;
          assert.equal(step.h,Math.floor(Math.hypot(from%11-b%11,Math.floor(from/11)-Math.floor(b/11))));
          assert.deepEqual([other.g,other.h],[step.g,step.h]);
          assert.deepEqual(other.path,step.path.map(mirror));
          for(const group of ["open","closed"])
            assert.deepEqual(other[group],step[group].map((_,j)=>step[group][mirror(j)]));
          if(i===n)assert.deepEqual(step.path,left[key].path);
        }
        assert.throws(()=>M.inspect(map,left,key,n+1));
      }
      assert.throws(()=>M.inspect(map,left,"dfs",0));
    }
  }
});

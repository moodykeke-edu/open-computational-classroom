import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext,Script} from "node:vm";

const read=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
const G=runInNewContext(read("territory.js")+"\nTerritory");
const plain=x=>JSON.parse(JSON.stringify(x));
function finish(s){
  while(s.status==="playing") {
    assert.ok(s.tick<s.limit);
    s=G.step(s);
  }
  return s;
}

function adjacent(i) {
  return [i-1,i+1,i-11,i+11].filter(j=>j>=0&&j<77&&
    Math.abs(i%11-j%11)+Math.abs(Math.floor(i/11)-Math.floor(j/11))===1);
}
function distances(s) {
  const queue=[33], depth=new Map([[33,0]]);
  for(const i of queue) for(const j of adjacent(i)) if(s.owners[j]>=0&&!depth.has(j)){
    queue.push(j);
    depth.set(j,depth.get(i)+1);
  }
  return depth;
}
const mirror=id=>id+10-2*(id%11);
const seeds=[0,1,2,5,13,19,72,86,291,3321,5119,9216,9999];
test("maps are connected, mirrored and repeatable with legal ports and lighthouse targets",()=>{
  for(const seed of seeds){
    const s=G.create({seed,mode:"duel"});
    assert.deepEqual(s,G.create({seed,mode:"duel"}));
    assert.equal(s.owners.length,77);
    const d=distances(s);
    assert.equal(d.size,s.owners.filter(owner=>owner>=0).length);
    assert.equal(s.goals.length,5);
    for(const id of s.goals){
      assert.equal(s.owners[id],0);
      assert.ok(s.goals.includes(mirror(id)));
    }
    for(let id=0;id<77;id++){
      assert.equal(s.owners[id]===-1,s.owners[mirror(id)]===-1);
      assert.deepEqual(plain(G.neighbors(id,0)).sort(),adjacent(id).sort());
    }
  }
  assert.notDeepEqual(G.create({seed:13}).owners,G.create({seed:14}).owners);
});

test("BFS choices exactly match the next unvisited distance layer even if ties are reversed",()=>{
  for(const seed of [0,13,78,1555]){
    let s=G.create({strategy:"bfs",seed});
    const d=distances(s);
    while(s.status==="playing"){
      const free=[...d.keys()].filter(id=>!s.owners[id]);
      const depth=Math.min(...free.map(id=>d.get(id)));
      const cells=G.frontier(s,0);
      assert.ok(cells.every(c=>c.depth===depth));
      assert.deepEqual(plain(cells.map(c=>c.id)).sort(),free.filter(id=>d.get(id)===depth).sort());
      s=G.step(s,[cells.at(-1).id]);
    }
  }
});

test("DFS retreats to the most recent open fork without claiming an extra tick",()=>{
  let s=G.create({strategy:"dfs"}), retreats=0;
  const stack=[33];
  while(s.status==="playing"){
    let from=stack.at(-1);
    while(!adjacent(from).some(id=>!s.owners[id])){
      stack.pop();
      retreats++;
      from=stack.at(-1);
    }
    const list=G.frontier(s,0);
    assert.ok(list.every(cell=>cell.from===from));
    assert.deepEqual(plain(list.map(c=>c.id)).sort(),adjacent(from).filter(i=>!s.owners[i]).sort());
    stack.push(list[0].id);
    s=G.step(s);
  }
  assert.ok(retreats>0);
  assert.equal(s.tick,28);
  assert.equal(s.status,"fail");
});

test("greedy ranks every boundary island against the remaining beacons",()=>{
  let s=G.create({strategy:"greedy"});
  while(s.status==="playing"){
    const goals=s.goals.filter(id=>!s.owners[id]);
    const boundary=Array.from({length:77},(_,i)=>i)
      .filter(id=>!s.owners[id]&&adjacent(id).some(j=>s.owners[j]===1));
    const h=id=>Math.min(...goals.map(j=>Math.abs(id%11-j%11)+
      Math.abs(Math.floor(id/11)-Math.floor(j/11))));
    const best=Math.min(...boundary.map(h));
    assert.deepEqual(plain(G.frontier(s,0).map(c=>c.id)).sort(),boundary.filter(i=>h(i)===best).sort());
    s=G.step(s);
  }
  assert.equal(s.tick,13);
  assert.equal(s.status,"win");
});

test("solo and cooperative missions are attainable, including a longer cooperative crossing",()=>{
  assert.equal(finish(G.create()).tick,28);
  assert.equal(finish(G.create()).status,"win");
  assert.equal(finish(G.create({mode:"coop"})).status,"win");
  assert.equal(finish(G.create({mode:"coop",strategy:"dfs"})).status,"fail");
  assert.equal(G.create({mode:"coop",seed:2}).limit,20);
  for(const mode of ["solo","coop"]) for(const seed of seeds){
    const s=finish(G.create({mode,strategy:"greedy",rival:"greedy",seed}));
    assert.equal(s.status,"win");
    assert.equal(G.score(s).lit,s.goals.length);
    assert.throws(()=>G.step(s));
  }
});

test("simultaneous moves split a lighthouse, count it once and preserve mirrored fairness",()=>{
  for(const strategy of G.algorithms){
    let s=G.create({mode:"duel",strategy,rival:strategy});
    while(s.status==="playing"){
      assert.equal(mirror(G.choose(s,0)),G.choose(s,1));
      s=G.step(s);
      const {points,islands,lit}=G.score(s);
      assert.equal(points[0]+points[1],islands+4*lit);
      assert.equal(points[0],points[1]);
      if(strategy==="dfs"&&s.tick===7){
        assert.equal(s.owners[38],3);
        assert.equal(s.order[38],7);
        assert.equal(lit,1);
        assert.equal(islands,15);
        assert.equal(points[0],9.5);
      }
    }
    assert.equal(s.status,"draw");
  }
  const s=finish(G.create({mode:"duel",seed:5}));
  assert.ok(s.visits[0].length<s.tick+1);
  assert.equal(s.visits[1].length,s.tick+1);
  assert.equal(s.status,"b");
  assert.equal(finish(G.create({mode:"duel",strategy:"greedy",rival:"bfs"})).status,"a");
});

test("CPU chooses from public state regardless of human pick and can win or lose",()=>{
  const s=G.create({mode:"cpu"});
  const opponent=G.choose(s,1);
  const snapshot=plain(s);
  for(const {id} of G.frontier(s,0)){
    const next=G.step(s,[id]);
    assert.equal(next.visits[0][1].id,id);
    assert.equal(next.visits[1][1].id,opponent);
  }
  assert.deepEqual(plain(s),snapshot);
  assert.equal(finish(s).status,"b");
  assert.equal(finish(G.create({mode:"cpu",strategy:"dfs"})).status,"a");
  assert.throws(()=>G.step(s,[34,opponent]));
});

test("unsupported modes, extra picks, occupied land and non-frontier choices are rejected atomically",()=>{
  for(const input of [{seed:-1},{seed:10000},{seed:1.5},{seed:"4"},{mode:"teams"},{strategy:"jump"},{rival:"jump"}]){
    assert.throws(()=>G.create(input));
  }
  const s=G.create({mode:"coop"}),before=plain(s);
  for(const choices of [null,{},[33],[34,43],[34,42,1],[34,-2],[38],["34"],[NaN],[null]]){
    assert.throws(()=>G.step(s,choices));
    assert.deepEqual(plain(s),before);
  }
});

test("the comparison traces share reefs and reproduce actual single player steps",()=>{
  for(const seed of [0,13,619,9999]){
    const {runs,end,fork}=G.compare(seed);
    assert.equal(runs.length,3);
    for(const [i,trace] of runs.entries()){
      let s={...G.create({mode:"solo",strategy:G.algorithms[i],seed}),task:"beacons",targets:[]};
      assert.deepEqual(trace[0].owners,runs[0][0].owners);
      for(const [t,frame] of trace.entries()){
        if(t)s=G.step(s);
        assert.deepEqual(plain(frame),plain(s));
      }
      assert.notEqual(s.status,"playing");
      assert.ok(s.tick<=end);
    }
    if(seed===13){
      assert.equal(end,28);
      assert.equal(fork,2);
      assert.deepEqual(plain(runs.map(t=>t.at(-1).status)),["win","fail","win"]);
      assert.deepEqual(plain(runs.map(t=>t.at(-1).tick)),[28,28,13]);
      assert.deepEqual(plain(runs.map(t=>G.name(t[fork].visits[0].at(-1).id))),["A3","B3","B3"]);
    }
  }
});

test("changing only the win condition gives three winners without changing any search prefix",()=>{
  const all=["beacons","survey","east"].map(task=>G.compare(13,task));
  const finishTimes=all.map(({runs})=>runs.map(frames=>frames.at(-1).status==="win"?frames.length-1:null));
  assert.deepEqual(plain(finishTimes),[[28,null,13],[6,null,null],[null,13,19]]);
  for(let i=0;i<3;i++){
    const trials=all.map(x=>x.runs[i]);
    const longest=trials.reduce((a,b)=>a.length>b.length?a:b);
    for(const frames of trials)for(const s of frames){
      assert.deepEqual(s.order,longest[s.tick].order);
      assert.equal(G.progress(s).done,s.status==="win");
    }
  }
  assert.throws(()=>G.compare(13,"missing"));
});

test("offline island page uses its two classic scripts in order and has working DOM targets",()=>{
  const html=read("territory.html"), ui=read("territory-ui.js");
  assert.deepEqual([...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]),
    ["territory.js","editor-runner.js","idea-bench.js","territory-ui.js"]);
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,id] of ui.matchAll(/(?:\$|put)\("([\w-]+)"/g)) assert.ok(ids.includes(id),id);
  assert.doesNotMatch(html+ui+read("territory.js"),/https?:\/\/|\b(?:fetch|XMLHttpRequest|WebSocket|eval)\s*\(/i);
  assert.match(html,/@media print/);
  new Script(read("territory.js")+"\n"+ui);
});

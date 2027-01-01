import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';

const html = readFileSync(new URL('../maze-lab.html', import.meta.url), 'utf8');
const missionHtml = readFileSync(new URL('../mission.html', import.meta.url), 'utf8');
const engineSrc = readFileSync(new URL('../maze-engine.js', import.meta.url), 'utf8');
const mazeViewSrc = readFileSync(new URL('../maze-view.js', import.meta.url), 'utf8');
const mazeUiSrc = readFileSync(new URL('../maze-ui.js', import.meta.url), 'utf8');
const missionScenesSrc = readFileSync(new URL('../mission-scenes.js', import.meta.url), 'utf8');
const missionArtSrc = readFileSync(new URL('../mission-art.js', import.meta.url), 'utf8');
const missionUiSrc = readFileSync(new URL('../mission-ui.js', import.meta.url), 'utf8');
const missionScaleSrc = readFileSync(new URL('../mission-scale.js', import.meta.url), 'utf8');
const toolbar = readFileSync(new URL('../records.js', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const missionScripts = [...missionHtml.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const lab = engineSrc + '\n' + mazeViewSrc + '\n' + mazeUiSrc;
const missionLabCode = engineSrc + '\n' + missionScenesSrc + '\n' + missionArtSrc + '\n' + missionUiSrc + '\n' + missionScaleSrc;
const m = runInNewContext(engineSrc + '\nMaze');

test('the shared search engine and toolbar power both maze-lab and mission cleanly', () => {
  assert.equal(scripts.length, 6);
  assert.deepEqual(scripts.map(([,attrs])=>attrs.trim()),
    ['src="maze-engine.js"','src="maze-view.js"','src="maze-ui.js"','src="editor-runner.js"','src="idea-bench.js"','src="records.js" data-lab="maze"']);
  assert.equal(missionScripts.length, 8);
  assert.deepEqual(missionScripts.map(([,attrs])=>attrs.trim()),
    ['src="maze-engine.js"','src="mission-scenes.js"','src="mission-art.js"','src="mission-ui.js"','src="mission-scale.js"','src="editor-runner.js"','src="idea-bench.js"','src="records.js" data-lab="mission"']);
  new Script(lab+'\n'+toolbar);
  new Script(missionLabCode+'\n'+toolbar);
  for (const page of [html, missionHtml]) {
    assert.doesNotMatch(page, /<link[^>]+stylesheet|@import|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
    assert.doesNotMatch(page, /<details(?! data-explain)/);
  }
});

test('the four classroom cases give B, a tie, A, then B', () => {
  assert.deepEqual([m.coord(m.P), m.coord(m.A), m.coord(m.B)], ['(1, 4)', '(0, 0)', '(4, 2)']);
  for (const [name, a, b, answer] of [
    ['line', Math.sqrt(17), Math.sqrt(13), 'B'],
    ['grid', 5, 5, 'tie'],
    ['left', 5, 7, 'A'],
    ['right', 11, 5, 'B']
  ]) {
    const measured = m.measure(new Set(m.maps[name]), name === 'line');
    assert.deepEqual([measured.a, measured.b, measured.winner], [a, b, answer]);
    assert.equal(measured.colors[m.P], answer);
    assert.equal(measured.colors[m.A], 'A');
    assert.equal(measured.colors[m.B], 'B');
    if (name === 'left' || name === 'right') {
      const gap = name === 'left' ? 15 : 19;
      assert.ok(measured.aPath.includes(gap) && measured.bPath.includes(gap));
    }
  }
});

test('mission refinement keeps the same terrain, lower-left coordinates and centered endpoints', () => {
  const E=m.Engine;
  const terrain=Array.from({length:81},(_,id)=>[1,0,3,5][id%4]);
  const plan={start:[0,0],end:[8,8],terrain};
  for(const size of [9,27,45]) {
    const g=E.missionGrid(plan,size),scale=size/9,offset=(scale-1)/2;
    assert.equal(g.diag,false);
    assert.equal(g.P,offset*(size+1));
    assert.equal(g.B,size*size-1-g.P);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      assert.equal(g.costs[y*size+x],terrain[Math.floor(y/scale)*9+Math.floor(x/scale)]);
    }
    g.costs[0]=5;
    assert.equal(terrain[0],1);
  }
});

test('city traffic rewards a longer but cheaper route at every mission scale', () => {
  const E=m.Engine;
  const city=E.presets.l3Toll();
  const plan={start:[1,4],end:[7,4],terrain:city.costs};
  for(const [size,optimal] of [[9,10],[27,28],[45,46]]) {
    const {grid,rows}=E.compareMission(plan,size);
    assert.deepEqual(Array.from(rows,r=>r.algo),['bfs','dfs','dijkstra','astar']);
    for(const r of rows) {
      assert.equal(r.found,true);
      assert.equal(r.path[0],grid.P);
      assert.equal(r.path.at(-1),grid.B);
      assert.equal(r.steps,r.path.length-1);
      assert.ok(r.expanded>=r.path.length&&r.expanded<=size*size);
      assert.equal('frames' in r,false);
      let sum=0;
      for(let k=1;k<r.path.length;k++) {
        const prev=r.path[k-1],node=r.path[k];
        assert.equal(E.d2sq(size,prev,node),1);
        assert.ok(grid.costs[node]>0);
        sum+=grid.costs[node];
      }
      assert.equal(r.cost,sum);
    }
    const [bfs,,dijkstra,astar]=rows;
    assert.deepEqual([bfs.steps,bfs.cost],[6*(size/9),22*(size/9)]);
    assert.deepEqual([dijkstra.cost,astar.cost],[optimal,optimal]);
    assert.ok(astar.expanded<dijkstra.expanded);
    assert.ok(bfs.steps<astar.steps&&bfs.cost>astar.cost);
  }
});

test('mission barriers cannot be crossed diagonally and malformed sketches are rejected', () => {
  const E=m.Engine;
  const plan={start:[0,0],end:[1,1],terrain:Array(81).fill(1)};
  plan.terrain[1]=plan.terrain[9]=0;
  for(const size of [9,27,45]) {
    for(const r of E.compareMission(plan,size).rows) {
      assert.equal(r.found,false);
      assert.equal(r.path.length,0);
      assert.equal(r.expanded,(size/9)**2);
      assert.equal(r.cost,Infinity);
      assert.equal(r.steps,Infinity);
    }
  }
  for(const size of [0,18,46,'9']) assert.throws(()=>E.missionGrid(plan,size),/Invalid mission/);
  for(const patch of [
    {start:[1,1]},{start:[1,0]},{end:[0,1]},{end:[0,9]},{end:[0,-1]},{start:[1.5,0]},
    {start:[0]},{terrain:Array(80).fill(1)},{terrain:Array(81)},{terrain:Array(81).fill(3)},
    {terrain:plan.terrain.with(80,2)},{terrain:plan.terrain.with(0,5)}
  ]) assert.throws(()=>E.missionGrid({...plan,...patch},9),/Invalid mission/);
});

const mouseConfig={mass:100,force:0.4,grip:6,speed:2,turn:0.3};

test('the mouse gains time on a longer route until turns or acceleration become fast enough',()=>{
  const E=m.Engine,plan=E.mousePlan();
  const {shortest,fastest,outer,accel}=E.mouseRace(plan,mouseConfig);
  assert.equal(accel,4);
  assert.deepEqual([shortest.steps,shortest.turns,fastest.steps,fastest.turns],[10,4,20,2]);
  assert.deepEqual(fastest,outer);
  assert.ok(Math.abs(shortest.seconds-4.097056274847714)<1e-10);
  assert.ok(Math.abs(outer.seconds-3.9)<1e-10);
  assert.deepEqual([outer.straight,outer.turning],[3.3,0.6]);
  assert.ok(outer.straight>shortest.straight&&outer.seconds<shortest.seconds);
  for(const patch of [{turn:0.1},{mass:50,force:0.8,grip:16}]) {
    const race=E.mouseRace(plan,{...mouseConfig,...patch});
    assert.deepEqual(race.fastest.path,shortest.path);
    assert.deepEqual(race.outer.path,outer.path);
    assert.ok(race.shortest.seconds<race.outer.seconds);
  }
  const gripLimited=E.mouseRace(plan,{...mouseConfig,force:0.8});
  assert.equal(gripLimited.accel,6);
  assert.deepEqual(E.mouseRace(plan,{...mouseConfig,force:1}),gripLimited);
});

test('student paths use the same stopped turns, triangular acceleration and speed cap as the race',()=>{
  const E=m.Engine,plan=E.mousePlan();
  const path=[0,1,2,11,20,29,38,47,56,65,74];
  const r=E.mouseTiming(path,mouseConfig);
  assert.deepEqual([r.steps,r.turns,r.turning],[10,1,0.3]);
  assert.deepEqual({...r.segments[0]},{from:0,to:2,distance:0.36,peak:1.2,seconds:0.6});
  assert.deepEqual({...r.segments[1]},{from:2,to:74,distance:1.44,peak:2,seconds:1.22});
  assert.equal(E.mouseTiming([0,1,0],mouseConfig).turns,2);
  assert.equal(E.mouseTiming([0],mouseConfig).seconds,0);
  const race=E.mouseRace(plan,mouseConfig);
  for(const row of E.compareMission(plan,9).rows) {
    const result=E.mouseTiming(row.path,mouseConfig);
    assert.ok(result.seconds>=race.fastest.seconds);
    if(row.algo==='bfs') assert.deepEqual(result,race.shortest);
  }
  for(const bad of [[],[0,0],[0,10],[8,9],[0,2],[80,81],[0,1.5]]) {
    assert.throws(()=>E.mouseTiming(bad,mouseConfig),/Invalid mouse path/);
  }
  for(const patch of [{mass:0},{mass:201},{force:0},{grip:17},{speed:0.3},{turn:-1},{turn:NaN}]) {
    assert.throws(()=>E.mouseRace(plan,{...mouseConfig,...patch}),/Invalid mouse configuration/);
  }
});

test('the mouse treats all passable terrain alike and respects closures without changing the sketch',()=>{
  const E=m.Engine,plan=E.mousePlan();
  const original=E.mouseRace(plan,mouseConfig);
  plan.terrain[11]=3;
  plan.terrain[76]=5;
  const snapshot=JSON.stringify(plan);
  assert.deepEqual(E.mouseRace(plan,mouseConfig),original);
  assert.equal(JSON.stringify(plan),snapshot);
  plan.terrain[76]=0;
  const detourClosed=E.mouseRace(plan,mouseConfig);
  assert.equal(detourClosed.outer,null);
  assert.deepEqual(detourClosed.fastest.path,original.shortest.path);
  plan.terrain[11]=0;
  const blocked=E.mouseRace(plan,mouseConfig);
  assert.deepEqual([blocked.shortest,blocked.fastest,blocked.outer],[null,null,null]);
});

test('time-optimal mouse search agrees with all simple paths on every 3×3 wall layout',()=>{
  const E=m.Engine;
  for(let mask=0;mask<128;mask++) {
    const terrain=Array(81).fill(0);
    terrain[0]=terrain[20]=1;
    [1,2,9,10,11,18,19].forEach((id,i)=>{terrain[id]=(mask>>i)&1;});
    const plan={start:[0,0],end:[2,2],terrain};
    const grid=E.missionGrid(plan,9);
    let optimum=Infinity;
    function visit(path) {
      const cell=path.at(-1);
      if(cell===grid.B) {
        optimum=Math.min(optimum,E.mouseTiming(path,mouseConfig).seconds);
        return;
      }
      for(const next of E.nbrs(grid,cell)) if(!path.includes(next)) visit([...path,next]);
    }
    visit([grid.P]);
    const {fastest}=E.mouseRace(plan,mouseConfig);
    if(!Number.isFinite(optimum)) assert.equal(fastest,null);
    else {
      assert.ok(fastest.path.every(id=>terrain[id]===1));
      assert.ok(Math.abs(fastest.seconds-optimum)<1e-10);
    }
  }
});

test('closing the only gap terminates both searches, with DFS backtracking', () => {
  const walls = new Set([...m.maps.left, 15]);
  const measured = m.measure(walls);
  assert.deepEqual([measured.a, measured.b, measured.winner], [Infinity, Infinity, 'none']);
  assert.equal(measured.aPath.length + measured.bPath.length, 0);
  const { bfs, dfs } = m.compare(walls);
  for (const seq of [bfs, dfs]) {
    const end = seq.at(-1);
    assert.equal(end.action, 'blocked');
    assert.equal(end.depth.size, 5);
    assert.equal(end.path.length + end.front.length, 0);
  }
  assert.equal(dfs.filter(f => f.action === 'back').length, 4);
  assert.equal(bfs[0].depth.size, 1);
  assert.equal(dfs[0].depth.size, 0);
});

test('one connected ring has two first paths, reversed preference only changes DFS length', () => {
  const walls = new Set(m.maps.ring);
  const west = m.compare(walls);
  const east = m.compare(walls, true);
  assert.deepEqual([...west.bfs.at(-1).path], [21, 22, 23, 24, 19, 14]);
  assert.deepEqual([...west.dfs.at(-1).path], [21, 20, 15, 10, 5, 0, 1, 2, 3, 4, 9, 14]);
  assert.equal(east.bfs.at(-1).path.length, 6);
  assert.equal(east.dfs.at(-1).path.length, 6);
  assert.deepEqual([west.bfs,west.dfs,east.bfs,east.dfs].map(frames => frames.length - 1), [11,12,10,6]);
  assert.deepEqual([west.bfs,west.dfs,east.bfs,east.dfs].map(frames => frames.at(-1).depth.size), [12,12,11,6]);
});

test('ring trial links open on tick zero, without a revealed path or leaked changes',()=>{
  for(const query of ['', '?lang=en', '?lesson=2&lang=en']){
    for(const [hash,east,evidence] of [['#trial-left',false,[[5,11],[11,12]]],['#trial-right',true,[[5,10],[5,6]]]]){
      const url=new URL(query+hash,'https://example.org/maze-lab.html');
      const state=m.entry(url.hash,url.searchParams.get('lesson'));
      const expected={version:'occ-maze-1',map:'ring',lesson:'search',walls:m.maps.ring.slice(),
        guess:null,east,shade:false,revealed:false,tick:0};
      assert.deepEqual({...m.restore(state)},expected);
      const {bfs,dfs}=m.compare(new Set(state.walls),state.east);
      for(const frames of [bfs,dfs]){
        assert.equal(frames[state.tick].action,'ready');
        assert.equal(frames[state.tick].path.length,0);
      }
      assert.deepEqual([bfs,dfs].map(seq=>[seq.at(-1).path.length-1,seq.length-1]),evidence);
      state.walls.pop();
      state.tick=3;
      assert.deepEqual({...m.entry(hash)},expected);
    }
  }
  for(const hash of ['', '#trial-left/', '#trial-right?east=true', '#trial-%72ight', '#trial-triple', '#constructor']){
    assert.equal(m.entry(hash).lesson,'distance');
    assert.equal(m.entry(hash).map,'line');
    assert.deepEqual({...m.entry(hash,'2')},{...m.entry('#trial-left')});
  }
});

test('enclosing one station does not disconnect the other', () => {
  const onlyB = m.measure(new Set([1, 5]));
  const onlyA = m.measure(new Set([9, 13, 19]));
  assert.deepEqual([onlyB.a, onlyB.b, onlyB.winner], [Infinity, 5, 'B']);
  assert.deepEqual([onlyA.a, onlyA.b, onlyA.winner], [5, Infinity, 'A']);
});

test('all 32 gate patterns and both turn orders respect shortest paths and visit bounds', () => {
  for (let mask = 0; mask < 32; ++mask) {
    const walls = new Set([15, 16, 17, 18, 19].filter(i => mask & (1 << (i - 15))));
    const gaps = [0, 1, 2, 3, 4].filter(i => !walls.has(i + 15));
    const expectedA = Math.min(...gaps.map(x => Math.abs(1 - x) + 4 + x));
    const expectedB = Math.min(...gaps.map(x => Math.abs(1 - x) + 2 + 4 - x));
    const measured = m.measure(walls);
    assert.deepEqual([measured.a, measured.b], [expectedA, expectedB]);
    for (const east of [false, true]) {
      const { bfs, dfs, last } = m.compare(walls, east);
      assert.equal(last, Math.max(bfs.length, dfs.length) - 1);
      assert.ok(last <= 2 * (25 - walls.size));
      let previous = -1;
      for (const frame of bfs.slice(1)) {
        const depth = frame.depth.get(frame.i);
        assert.ok(depth >= previous);
        previous = depth;
        assert.equal(new Set(frame.front).size, frame.front.length);
      }
      for (const seq of [bfs, dfs]) {
        const end = seq.at(-1);
        assert.equal(end.action, expectedB === Infinity ? 'blocked' : 'found');
        if (end.action === 'blocked') continue;
        assert.equal(end.path[0], m.P);
        assert.equal(end.path.at(-1), m.B);
        assert.equal(new Set(end.path).size, end.path.length);
        for (const [i, point] of end.path.entries()) {
          assert.ok(!walls.has(point));
          if (i) assert.equal(m.squared(point, end.path[i - 1]), 1);
        }
        if (seq === bfs) assert.equal(end.path.length - 1, expectedB);
        else assert.ok(end.path.length - 1 >= expectedB);
      }
    }
  }
});

test('record round-trip preserves an edited map, prediction, turn order and playback position', () => {
  const input = {
    version: 'occ-maze-1', map: 'left', lesson: 'search', walls: [16, 17, 18],
    guess: 'tie', east: true, shade: true, revealed: true, tick: 3
  };
  const restored = m.restore(JSON.parse(JSON.stringify({ ...input, accidentalField: 42 })));
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), input);
  for (const patch of [
    { version: 'future' }, { map: '__proto__' }, { map: 'line' }, { lesson: 'other' },
    { walls: [0] }, { walls: [14] }, { walls: [21] }, { walls: [25] }, { walls: [1, 1] },
    { walls: ['2'] }, { walls: null }, { east: 'false' }, { guess: 'X' },
    { tick: -1 }, { tick: 0.5 }, { tick: 1000 }
  ]) {
    assert.throws(() => m.restore({ ...input, ...patch }));
  }
});

function openMaze(hash='') {
  const node=()=>({
    dataset:{},children:[],
    append(...nodes){ this.children.push(...nodes); },
    replaceChildren(...nodes){ this.children=nodes; },
    setAttribute(name,value){ this[name]=String(value); },
    addEventListener(name,fn){ this[name]=fn; }
  });
  const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,node()]));
  const buttons=key=>[...html.matchAll(new RegExp('data-'+key+'="([^"]+)"','g'))]
    .map(([,value])=>({...node(),dataset:{[key]:value}}));
  const maps=buttons('map'),guesses=buttons('guess');
  let timer=null;
  const app={
    document:{...node(),documentElement:{},getElementById:id=>ids[id],
      querySelectorAll:s=>s==='[data-map]'?maps:s==='[data-guess]'?guesses:[],
      createElement:node,createElementNS:node},
    window:{...node(),scrollTo(){}},location:{hash,search:''},URLSearchParams,
    setInterval(fn){ assert.equal(timer,null);timer=fn;return 1; },
    clearInterval(id){ assert.equal(id,1);timer=null; }
  };
  runInNewContext(lab,app);
  return {app,ids,maps,guesses,advance:()=>timer(),paused:()=>timer===null};
}

const fullMazeRecord=app=>JSON.parse(JSON.stringify(app.mazeRecord(true)));

function openMission(search='?mission=city') {
  const node=()=>({
    dataset:{},children:[],style:{},
    append(...nodes){ this.children.push(...nodes); },
    replaceChildren(...nodes){ this.children=nodes; },
    setAttribute(name,value){ this[name]=String(value); },
    addEventListener(name,fn){ this[name==='close'?'onclose':name]=fn; },
    showModal(){ this.open=true; },
    close(){ this.open=false;this.onclose?.(); }
  });
  const ids={},labels=[];
  for(const [,attrs,content] of missionHtml.matchAll(/<[a-z][a-z0-9]*(\s[^>]*)>([^<]*)/gi)){
    const item=node(),id=attrs.match(/\sid="([^"]+)"/)?.[1],en=attrs.match(/\sdata-en="([^"]+)"/)?.[1];
    item.hidden=/\shidden(?:\s|$)/.test(attrs);
    item.disabled=/\sdisabled(?:\s|$)/.test(attrs);
    if(id)ids[id]=item;
    if(en){item.dataset.en=en;item.textContent=content;labels.push(item);}
  }
  const jobs=new Map();
  let timer=null,serial=0;
  const tick=()=>{
    const [id,fn]=jobs.entries().next().value;
    jobs.delete(id);fn();
  };
  const finish=()=>{
    for(let i=0;jobs.size;i++){assert.ok(i<500,'batch did not stop');tick();}
  };
  const app={
    document:{...node(),documentElement:{},getElementById:id=>ids[id],
      querySelectorAll:s=>s==='[data-en]'?labels:[],createElement:node,createElementNS:node},
    window:{...node(),scrollTo(){}},location:{hash:'',search},URLSearchParams,Blob,
    setTimeout(fn){ jobs.set(++serial,fn);return serial; },clearTimeout(id){ jobs.delete(id); },
    setInterval(fn){ timer=fn;return 1; },clearInterval(){ timer=null; }
  };
  runInNewContext(missionLabCode,app);
  const buttons=n=>n.children.flatMap(c=>c.onclick?[c]:buttons(c));
  const press=(label,host=ids.missionTools)=>{
    const button=buttons(host).find(b=>b.textContent===label);
    assert.ok(button&&!button.disabled,label);
    button.onclick();
  };
  const scene=label=>press(label,ids.missionTabs);
  const step=n=>ids.missionSteps.children[n-1].onclick();
  const cell=id=>ids.missionCells.children.find(b=>b.dataset.point===String(id)).onclick();
  const row=label=>{
    const rows=ids.missionTools.children.filter(c=>c.className==='map-table').flatMap(t=>t.children.slice(1));
    const tr=rows.find(({children:[c]})=>(c.children[0]?.textContent??c.textContent)===label);
    assert.ok(tr,label);
    return tr.children.slice(1).map(c=>c.textContent);
  };
  const result=()=>ids.missionResult.textContent;
  return {app,ids,press,scene,step,cell,row,result,jobs,tick,finish,advance:()=>timer&&timer()};
}

test('idea samples follow the visible guess, trial position, reveal and search tick',()=>{
  const {app,ids}=openMaze(),sample=()=>structuredClone(app.occIdeaSample());
  ids.stBody.children.find(c=>c.className==='st-guess').children[2].onclick();
  assert.deepEqual(sample().rows,[[0,0,0],[0,0,0],[1,0,0]]);
  ids.st4.onclick();
  assert.deepEqual(sample().rows.map(r=>r.slice(0,2)),[[1,4],[3,2]]);
  ids.cells.children.find(b=>b.dataset.cell===20).click();
  assert.deepEqual(sample().rows.map(r=>r.slice(0,2)),[[0,4],[4,2]]);
  ids.st5.onclick();
  assert.equal(sample().labels[2][1],'Approaches');
  ids.reveal.onclick();
  assert.deepEqual(sample().rows.map(r=>r[2]),[5,5]);
  ids.reveal.onclick();
  assert.equal(sample().labels[2][1],'Approaches');
  const search=openMaze('#trial-left');
  search.ids.next.onclick();
  const before=fullMazeRecord(search.app);
  assert.deepEqual(structuredClone(search.app.occIdeaSample().rows).map(r=>r.slice(1)),[[1,0],[1,0]]);
  assert.deepEqual(fullMazeRecord(search.app),before);
});

test('mission samples keep predictions separate from solved and scaled route costs',()=>{
  const {app,press,step,cell}=openMission(),sample=()=>structuredClone(app.occIdeaSample());
  press('绕远路');
  assert.deepEqual(sample().rows,[[0,0,0],[1,0,0],[0,0,0]]);
  step(2);
  assert.deepEqual(sample().rows[0],[9,0,0]);
  cell(0);
  assert.deepEqual(sample().rows[0],[8,0,1]);
  press('套用参考模型继续');
  assert.equal(sample().labels[2][1],'Blocked');
  [38,39,40,41,42,43].forEach(cell);
  assert.deepEqual(sample().rows.at(-1),[6,1,22]);
  step(4);
  assert.deepEqual(sample().rows[0],[1,22,44]);
  step(5);
  press('27×27 (9×)');
  const before=fullMazeRecord(app);
  assert.deepEqual(sample().rows[3],[1,28/3,92]);
  assert.deepEqual(fullMazeRecord(app),before);
  step(1);
  assert.equal(sample().labels[0][1],'My vote');
});

test('map mission pairs each illustrated scene with its own route comparison',()=>{
  const {app,ids,scene,step,row}=openMission();
  for(const [label,key,landmarks,direct,detour] of [
    ['城市送件','city',['湖滨公园'],['6','22'],['10','10']],
    ['塔防补给','tower',['北桥','南桥','敌方炮台'],['8','28'],['14','14']],
    ['房屋通行','house',['薄地毯','厚地毯'],['6','18'],['14','14']],
    ['故宫外绕','palace',['神武门','午门','西华门','东华门'],['14','26'],['18','18']]
  ]) {
    scene(label);
    const record=fullMazeRecord(app);
    assert.deepEqual([record.mission,record.step],[key,1]);
    const collectText=n=>[n.textContent,...(n.children||[]).flatMap(collectText)].filter(Boolean);
    const labels=collectText(ids.missionDrawing.children[0]);
    for(const name of ['P','B',...landmarks]) assert.ok(labels.includes(name),name);
    step(4);
    assert.deepEqual(row('BFS').slice(0,2),direct);
    assert.deepEqual(row('Dijkstra').slice(0,2),detour);
  }
});

test('map mission supports C1 blank sketch, C2 Closed/Open trace, DFS (4,4) counterexample & clear-terrain scale control',()=>{
  const {app,ids,press,cell,row,result}=openMission();
  press('走近路');
  ids.missionNext.onclick(); // Step 2: starts blank with layer peel toggles
  assert.equal(ids.missionCells.children.length,81);
  assert.match(result(),/禁行 0 格，慢区 0 格/);
  press('👁 建筑与绿化');
  press('对照参考模型');
  assert.match(result(),/对照参考模型/);
  ids.missionNext.onclick(); // Step 3: auto-uses reference traffic when blank untouched
  cell(47);
  assert.deepEqual(fullMazeRecord(app).route,[]);
  [38,39,40,41,42,43].forEach(cell);
  assert.match(result(),/6 步 · 22 分钟 · 已到达/);
  ids.missionNext.onclick(); // Step 4: visible Closed/Open + DFS (4,4) counterexample
  assert.deepEqual(row('BFS'),['6','22','44']);
  assert.deepEqual(row('DFS'),['6','22','7']);
  assert.deepEqual(row('Dijkstra'),['10','10','65']);
  assert.deepEqual(row('A*'),['10','10','17']);
  assert.match(ids.missionTools.children.find(c=>c.className==='live-strip').innerHTML,/Closed.*65/);
  press('A*');
  assert.match(ids.missionTools.children.find(c=>c.className==='live-strip').innerHTML,/Closed.*17/);
  press('反例：封正中 (4,4)');
  assert.deepEqual(row('BFS').slice(0,2),['8','26']);
  assert.deepEqual(row('DFS').slice(0,2),['48','80']);
  press('撤销封 (4,4)');
  assert.deepEqual(row('DFS').slice(0,2),['6','22']);
  ids.missionNext.onclick(); // Step 5: 1x/9x/25x scale + clear-terrain control + DFS caution
  for(const [label,steps,cost,exp] of [['27×27 (9×)','28','9.33','92'],['45×45 (25×)','46','9.2','226'],['9×9 (1×)','10','10','17']]) {
    press(label);
    assert.equal(fullMazeRecord(app).pick,null);
    assert.deepEqual(row('A*'),[steps,cost,exp]);
    press('A*');
    assert.match(result(),/选择成立/);
  }
  press('步数最少');
  press('DFS');
  assert.match(result(),/不是算法保证.*48 步/);
  press('BFS');
  assert.match(result(),/选择成立/);
  press('对照：清空全部路况');
  for(const label of ['9×9 (1×)','27×27 (9×)','45×45 (25×)']) {
    press(label);
    assert.equal(row('Dijkstra')[1],'6');
    assert.equal(row('A*')[1],'6');
  }
  assert.match(ids.paperState.textContent,/原猜想.*走近路/);
});

test('heterogeneous topologies (hex honeycomb & irregular metro graph) share the same search algorithms and 3 artistic lenses',()=>{
  const {app,ids,scene,step,press,row,result}=openMission();
  // Hexagonal Archipelago (6-connected)
  scene('群岛海图');
  step(2);
  assert.deepEqual(structuredClone(app.occIdeaSample().rows),Array.from({length:7},()=>[7,0,0]));
  step(4);
  assert.equal(ids.missionViewBar.hidden,false);
  assert.deepEqual(row('BFS').slice(0,2),['4','14']);
  assert.deepEqual(row('Dijkstra'),['7','7','36']);
  assert.deepEqual(row('A*'),['7','7','17']);
  press('反例：封海峡 (3,3)');
  assert.deepEqual(row('BFS').slice(0,2),['5','13']);
  assert.deepEqual(row('DFS').slice(0,2),['29','43']);
  press('撤销封 (3,3)');
  // Switch across all 3 visual lenses without changing math
  for(const label of ['◈ 3D 沙盘','◇ 拓扑图','◫ 绘景图']) {
    press(label,ids.missionViewBar);
    assert.deepEqual(row('A*'),['7','7','17']);
    assert.equal(ids.missionDrawing.children.length,1);
  }
  step(5);
  press('对照：清空全部路况');
  for(const label of ['7×7 (1×)','14×14 (4×)','21×21 (9×)']) {
    press(label);
    assert.equal(row('Dijkstra')[1],'4');
    assert.equal(row('A*')[1],'4');
  }
  // Irregular Metro Network G=(V,E,w)
  scene('轨道网络');
  step(3);
  assert.deepEqual(structuredClone(app.occIdeaSample().rows[0]),[6,0,0]);
  [1,2,4].forEach(id=>app.missionCellClick(id));
  assert.deepEqual(structuredClone(app.occIdeaSample().rows),[[1,6,6],[2,7,13],[3,6,19]]);
  step(4);
  assert.deepEqual(row('BFS').slice(0,2),['3','19']);
  assert.deepEqual(row('Dijkstra'),['5','10','11']);
  assert.deepEqual(row('A*'),['5','10','7']);
  press('反例：封中枢 钟楼');
  assert.deepEqual(row('BFS').slice(0,2),['5','10']);
  assert.deepEqual(row('DFS').slice(0,2),['6','22']);
  press('撤销封钟楼');
  for(const label of ['◈ 3D 沙盘','◇ 拓扑图','◫ 绘景图']) {
    press(label,ids.missionViewBar);
    assert.deepEqual(row('A*'),['5','10','7']);
  }
  step(5);
  press('对照：清空全部路况');
  for(const label of ['14站 (1×)','56站 (3×)','98站 (5×)']) {
    press(label);
    assert.equal(row('Dijkstra')[1],'3');
    assert.equal(row('A*')[1],'3');
  }
  // Round-trip save/restore of hex & metro records
  const rec=fullMazeRecord(app);
  const restored=openMission();
  restored.app.loadMazeRecord(rec,true);
  assert.deepEqual(fullMazeRecord(restored.app),rec);
});

test('map mission restores evidence, strips it from setups and rejects invalid imports atomically',async()=>{
  const {app,ids,press,step,cell}=openMission();
  press('绕远路');
  step(2);
  press('套用参考模型继续');
  step(3);
  [38,39,40,41,42,43].forEach(cell);
  step(5);
  press('27×27 (9×)');
  press('步数最少');
  press('BFS');
  ids.missionNote.value='我选保证步数最少的 BFS。';
  ids.missionNote.oninput();
  const record=fullMazeRecord(app);
  assert.deepEqual([record.step,record.size,record.goal,record.guess,record.pick,record.note],
    [5,27,'steps','detour','bfs',ids.missionNote.value]);
  let file;
  app.Blob=Blob;
  app.experimentLog={download:blob=>{file=blob;}};
  ids.save.onclick();
  const restored=openMission();
  restored.ids.file.files=[file];
  await restored.ids.file.onchange();
  assert.deepEqual(fullMazeRecord(restored.app),record);
  assert.equal(restored.ids.missionNote.value,record.note);
  assert.match(restored.ids.paperState.textContent,/6 步 · 22 分钟 · 已到达/);
  restored.app.restoreSetup(app.readSetup());
  assert.deepEqual(fullMazeRecord(restored.app),{...record,step:2,route:[],guess:null,pick:null,note:''});
  const active=openMission();
  active.scene('塔防补给');
  active.step(4);
  const before=fullMazeRecord(active.app),shown=active.result();
  const plan=structuredClone(record.plan);
  plan.terrain[39]=0;
  for(const patch of [{plan},{route:[47]},{route:[...record.route,42]},{mission:'__proto__'},
    {algo:'constructor'},{pick:'__proto__'},{size:10},{goal:'speed'},{note:'x'.repeat(481)}]) {
    assert.throws(()=>active.app.loadMazeRecord({...record,...patch},true),/Invalid/);
    assert.deepEqual(fullMazeRecord(active.app),before);
    assert.equal(active.result(),shown);
  }
});

test('the optional final race defaults to classic track, hides times until revealed and reverses on turn time alone',()=>{
  const {app,ids,step,press,result,row}=openMission();
  step(5);
  press('A*');
  const baseline=fullMazeRecord(app);
  ids.missionNext.onclick();
  assert.equal(ids.missionSteps.hidden,true);
  assert.equal(fullMazeRecord(app).track,'classic');
  assert.deepEqual(row('近路'),['10','4','—','—']);
  assert.deepEqual(structuredClone(app.occIdeaSample().rows),[[10,4,.3],[20,2,.3]]);
  press('看用时');
  assert.equal(app.occIdeaSample().rows[1][2].toFixed(3),'3.900');
  assert.match(result(),/外圈快了 0\.197/);
  assert.deepEqual(row('外圈'),['20','2','3.300','3.900']);
  press('0.10 秒 / 弯');
  assert.deepEqual(structuredClone(app.occIdeaSample().rows),[[10,4,.1],[20,2,.1]]);
  assert.match(ids.paperState.textContent,/每弯 0\.10 秒/);
  assert.doesNotMatch(result(),/快了/);
  press('看用时');
  assert.match(result(),/近路快了 0\.203/);
  const record=fullMazeRecord(app);
  const restored=openMission();
  restored.app.loadMazeRecord(record,true);
  assert.equal(restored.result(),result());
  assert.throws(()=>app.loadMazeRecord({...record,turn:-1},true),/Invalid/);
  assert.deepEqual(fullMazeRecord(app),record);
  ids.missionBack.onclick();
  assert.equal(ids.missionSteps.hidden,false);
  assert.deepEqual(fullMazeRecord(app),{...baseline,track:'classic',turn:.1});
});

test('map mission sketch edits invalidate old walks and comparisons, including unreachable routes',()=>{
  const {app,press,step,cell,row,result}=openMission();
  press('走近路');
  step(2);
  press('套用参考模型继续');
  step(3);
  cell(38);
  step(5);
  press('A*');
  assert.equal(row('BFS')[1],'22');
  step(2);
  press('普通 1');
  cell(39);
  const edited=fullMazeRecord(app);
  assert.deepEqual([edited.route,edited.pick,edited.guess],[[],null,'short']);
  step(4);
  assert.equal(row('BFS')[1],'18');
  step(2);
  press('禁行');
  [36,38,28,46].forEach(cell);
  for(const n of [4,5]) {
    step(n);
    assert.match(result(),/终点不可达/);
    assert.ok(app.occIdeaSample().rows.every(([found,cost])=>found===0&&cost===0));
    for(const algo of ['BFS','DFS','Dijkstra','A*']) assert.deepEqual(row(algo).slice(0,2),['—','—']);
  }
  step(2);
  press('撤回一笔');
  step(4);
  assert.notEqual(row('A*')[1],'—');
});

test('saving a diagonal 9×9 triple restores the actual map and still opens legacy classroom files',async()=>{
  const {app,ids,guesses}=openMaze();
  ids.st5.onclick();
  guesses[0].onclick();
  ids.reveal.onclick();
  ids.pTriple.onclick();
  ids.mLinf.onclick();
  ids.vGraph.onclick();
  let file;
  app.Blob=Blob;
  app.experimentLog={download:blob=>{file=blob;}};
  ids.save.onclick();
  const record=JSON.parse(await file.text());
  assert.equal(record.version,'occ-maze-2');
  assert.deepEqual([record.grid.size,record.grid.P,record.grid.A,record.grid.B],[9,56,61,33]);
  assert.equal(record.options.l1Metric,'Linf');
  assert.deepEqual([record.base.guess,record.base.revealed],['A',true]);
  const setup=app.readSetup();
  assert.deepEqual([setup.base.guess,setup.base.revealed,setup.tick],[null,false,0]);
  const restored=openMaze();
  restored.ids.file.files=[file];
  await restored.ids.file.onchange();
  assert.deepEqual(fullMazeRecord(restored.app),record);
  assert.deepEqual([restored.ids.va.textContent,restored.ids.vb.textContent],['5 步','4 步']);
  assert.equal(restored.ids.vGraph['aria-pressed'],'true');
  const legacy={...m.entry('#trial-right'),tick:3};
  restored.app.loadMazeRecord(legacy,true);
  assert.equal(restored.ids.comparison.hidden,false);
  assert.equal(restored.ids.tick.value,3);
  assert.equal(restored.ids.east.checked,true);
  assert.equal(restored.app.readSetup().tick,0);
});

test('edited L2 maps survive full records while setup keeps them clean',()=>{
  const {app,ids}=openMaze();
  ids.tier2.onclick();
  ids.st5.onclick();
  ids.s9.onclick();
  ids.d8.onclick();
  ids.ovCut.checked=false;
  ids.ovCut.onchange();
  ids.cells.children.find(b=>b.dataset.cell===2).click();
  const record=fullMazeRecord(app);
  assert.equal(record.grid.costs[2],0);
  assert.equal(record.tick,0);
  assert.deepEqual([record.grid.diag,record.options.l2Cut],[true,false]);
  const restored=openMaze();
  restored.app.loadMazeRecord(record,true);
  assert.deepEqual(fullMazeRecord(restored.app),record);
  assert.equal(restored.ids.verdict.textContent,ids.verdict.textContent);
  restored.app.restoreSetup(record);
  assert.deepEqual(fullMazeRecord(restored.app),{...record,tick:0});
});

test('trial walks replay from moves in either language and reject invalid extended records atomically',()=>{
  const {app,ids}=openMaze();
  const panel=key=>ids.stBody.children.find(node=>node.className===key);
  const walk=path=>path.forEach(id=>ids.cells.children.find(b=>b.dataset.cell===id).click());
  ids.tier2.onclick();
  panel('st-guess').children[1].onclick();
  ids.st4.onclick();
  walk([20,15,10,5,0]);
  assert.match(panel('trial-msg').textContent,/A.*5 步已经最短/);
  panel('row').children.find(node=>node.textContent==='重走一次').onclick();
  walk([20,15,10,11,12,13,14]);
  assert.match(panel('trial-msg').textContent,/B.*7 步/);
  ids.lang.onclick();
  assert.match(panel('trial-msg').textContent,/Reached B in 7 steps/);
  assert.match(panel('trial-log').children[1].innerHTML,/A.*5 steps/);
  const record=fullMazeRecord(app);
  assert.equal(record.guess,'7');
  assert.deepEqual(record.moves,[20,15,10,5,0,'reset',20,15,10,11,12,13,14]);
  assert.equal(app.readSetup().moves.length,0);
  assert.equal(app.readSetup().guess,null);
  ids.lang.onclick();
  const before=fullMazeRecord(app);
  for(const change of [
    r=>{r.grid.P=r.grid.costs.length;},r=>{r.grid.B=r.grid.P;},
    r=>{r.grid.costs[0]=2;},r=>{r.grid.costs[r.grid.B]=0;},
    r=>{r.moves=['unknown'];},r=>{r.tick=4;}
  ]) {
    const invalid=structuredClone(record);
    change(invalid);
    assert.throws(()=>app.loadMazeRecord(invalid,true));
    assert.deepEqual(fullMazeRecord(app),before);
  }
  app.restoreSetup(record);
  assert.equal(panel('trial-log'),undefined);
  assert.equal(fullMazeRecord(app).guess,null);
});

test('the lesson two edit button opens the current ring for immediate editing and replay',()=>{
  const {app,ids}=openMaze('#trial-right');
  ids.edit.onclick();
  assert.equal(ids.distance.hidden,false);
  assert.equal(ids.stagePanel.hidden,true);
  assert.equal(ids.cells.hidden,false);
  assert.equal(ids.st5['aria-pressed'],'true');
  ids.cells.children.find(b=>b.dataset.cell===6).click();
  assert.deepEqual([...app.readSetup().walls],[...m.maps.ring].filter(id=>id!==6));
  ids.sameMap.onclick();
  assert.equal(ids.comparison.hidden,false);
  assert.equal(ids.tick.value,0);
  assert.equal(ids.east.checked,true);
  assert.ok(!app.readSetup().walls.includes(6));
});

test('presentation measures immediately and leaves classroom predictions, shading and print state intact',()=>{
  const {app,ids,maps,guesses}=openMaze();
  const mode=demo=>{
    app.document.documentElement.classList={contains:key=>demo&&key==='occ-demo'};
    app.window.resize();
  };
  const prediction=guesses.find(button=>button.dataset.guess==='A');
  prediction.onclick();
  mode(true);
  assert.deepEqual([ids.va.textContent,ids.vb.textContent],['√17','√13']);
  assert.match(ids.verdict.textContent,/B 近/);
  assert.match(ids.difference.textContent,/0\.518/);
  assert.equal(ids.shade.disabled,false);
  ids.shade.checked=true;
  ids.shade.onchange();
  app.window.beforeprint();
  assert.equal(ids.va.textContent,'?');
  app.window.afterprint();
  assert.equal(ids.va.textContent,'√17');
  assert.equal(ids.shade.checked,true);
  mode(false);
  assert.equal(ids.va.textContent,'?');
  assert.equal(ids.shade.checked,false);
  assert.equal(ids.shade.disabled,true);
  assert.equal(prediction['aria-pressed'],'true');
  ids.reveal.onclick();
  assert.match(ids.why.textContent,/预测为「A 近」。结果为「B 近」/);
  mode(true);
  maps.find(button=>button.dataset.map==='left').onclick();
  assert.deepEqual([ids.va.textContent,ids.vb.textContent],['5 步','7 步']);
  assert.match(ids.difference.textContent,/2 步/);
  ids.cells.children.find(button=>button.dataset.cell===15).click();
  assert.match(ids.difference.textContent,/0 \/ 2/);
  assert.equal(ids.shade.checked,true);
  mode(false);
  assert.equal(ids.va.textContent,'?');
  assert.equal(prediction['aria-pressed'],'false');
});

test('workbench arrow navigation skips fixed stations and never wraps an edge or changes the map',()=>{
  const {ids,app}=openMaze();
  const setup=app.readSetup();
  let focused=null;
  for(const button of ids.cells.children)button.focus=()=>{focused=button.dataset.cell;};
  const move=(cell,key,mods={})=>{
    focused=null;
    ids.cells.keydown({key,target:{dataset:{cell}},preventDefault(){},stopPropagation(){},...mods});
    return focused;
  };
  assert.equal(move(20,'ArrowRight'),null);
  app.document.documentElement.classList={contains:key=>key==='occ-demo'};
  assert.equal(move(20,'ArrowRight'),22);
  assert.equal(move(19,'ArrowDown'),9);
  assert.equal(move(9,'ArrowUp'),19);
  assert.equal(move(22,'ArrowLeft'),20);
  assert.equal(move(1,'ArrowLeft'),null);
  assert.equal(move(19,'ArrowRight'),null);
  assert.equal(move(20,'ArrowDown',{altKey:true}),null);
  assert.equal(move(19,'Enter'),null);
  assert.deepEqual(app.readSetup(),setup);
});

test('cyclic Gray code changes one movable wall at a time, including after the counter exceeds safe integers',()=>{
  const period=1n<<22n,initial=m.maps.left.slice(),seen=new Set();
  const changed=new Set();
  for(const start of [0n,period-2n,(1n<<93n)-2n]){
    let previous=m.wallTrial(initial,start).walls;
    for(let index=start+1n;index<=start+256n;index++){
      const {walls,flip}=m.wallTrial(initial,index);
      assert.deepEqual([...m.ids].filter(i=>walls.includes(i)!==previous.includes(i)),[flip]);
      assert.ok(!walls.some(i=>i===m.A||i===m.B||i===m.P));
      assert.deepEqual(m.wallTrial(initial,index+period).walls,walls);
      if(!start)seen.add(JSON.stringify(walls));
      previous=walls;
    }
  }
  for(let i=0n;i<22n;i++)changed.add(m.wallTrial(initial,1n<<i).flip);
  assert.equal(changed.size,22);
  assert.equal(seen.size,256);
  assert.deepEqual(new Set(m.wallTrial(initial,period).walls),new Set(initial));
  assert.deepEqual([...initial],[16,17,18,19]);
});

test('each wall trial completes both searches, respects the chosen order and resets to the edited map',()=>{
  const {app,ids,paused}=openMaze('#trial-right');
  const live=app.window.occStream;
  ids.next.onclick();
  const initial=app.readSetup();
  ids.play.onclick();
  let reachable=0;
  for(let n=1;n<=48;n++){
    live.step();
    assert.ok(paused());
    const {walls,east}=app.readSetup();
    assert.equal(east,true);
    assert.deepEqual([...walls],[...m.wallTrial(initial.walls,BigInt(n)).walls]);
    const race=m.compare(new Set(walls),true);
    assert.equal(ids.tick.value,race.last);
    if(race.bfs.at(-1).action==='found')reachable++;
    assert.ok(ids.wallStream.textContent.includes(reachable+' / '+n));
  }
  ids.lang.onclick();
  assert.match(ids.wallStream.textContent,/Maps reaching B/);
  live.reset();
  assert.equal(ids.wallStream.textContent,'');
  assert.equal(ids.tick.value,1);
  assert.deepEqual(app.readSetup(),initial);
  ids.edit.onclick();
  ids.cells.children.find(b=>b.dataset.cell===19).click();
  const edited=app.readSetup();
  live.step();
  assert.ok(ids.verdict.textContent);
  live.reset();
  assert.deepEqual(app.readSetup(),edited);
  assert.equal(ids.verdict.textContent,'');
  live.step();
  app.restoreSetup(initial);
  assert.equal(ids.wallStream.textContent,'');
  assert.deepEqual(app.readSetup(),initial);
});

test('a live search can be paused, stepped, scrubbed, completed and replayed in either language',()=>{
  const {app,ids,advance,paused}=openMaze('#trial-left');
  assert.equal(ids.tick.value,0);
  ids.play.onclick();
  advance();
  ids.lang.onclick();
  assert.equal(ids.play.textContent,'Pause');
  assert.equal(ids.tick.value,1);
  ids.play.onclick();
  assert.ok(paused());
  ids.play.onclick();
  ids.next.onclick();
  assert.ok(paused());
  assert.equal(ids.tick.value,2);
  ids.prev.onclick();
  assert.equal(ids.tick.value,1);
  ids.play.onclick();
  ids.tick.value='10';
  ids.tick.oninput();
  assert.ok(paused());
  ids.play.onclick();
  advance();
  assert.match(ids.bMetric.textContent,/5 steps to B.*11 ticks/);
  assert.equal(paused(),false);
  advance();
  assert.match(ids.dMetric.textContent,/11 steps to B.*12 ticks/);
  assert.doesNotMatch(ids.depth['aria-label'],/undefined/);
  assert.ok(paused());
  assert.equal(ids.play.textContent,'Replay');
  ids.play.onclick();
  assert.equal(ids.tick.value,0);
  advance();
  ids.east.checked=true;
  ids.east.onchange();
  assert.ok(paused());
  assert.equal(ids.tick.value,0);
  ids.end.onclick();
  assert.match(ids.dMetric.textContent,/5 steps to B.*6 ticks/);
  ids.start.onclick();
  assert.equal(ids.tick.value,0);
  for(const event of [app.window.pagehide,app.window.beforeprint,app.document.visibilitychange]){
    ids.play.onclick();
    app.document.hidden=true;
    event();
    assert.ok(paused());
  }
});

test('both lessons share edited walls while setups strip answers and full records resume at the saved tick',async()=>{
  const {app,ids,maps,guesses,paused}=openMaze();
  maps.find(b=>b.dataset.map==='left').onclick();
  ids.cells.children.find(b=>b.dataset.cell===19).click();
  guesses[0].onclick();
  ids.reveal.onclick();
  assert.ok(ids.verdict.textContent);
  const setup=app.readSetup();
  assert.deepEqual([...setup.walls],[16,17,18]);
  assert.deepEqual([setup.lesson,setup.guess,setup.revealed,setup.shade,setup.tick],['distance',null,false,false,0]);
  ids.sameMap.onclick();
  ids.play.onclick();
  ids.edit.onclick();
  assert.ok(paused());
  ids.sameMap.onclick();
  assert.equal(ids.tick.value,0);
  assert.deepEqual({...app.readSetup()},{...setup,lesson:'search'});
  const record={...setup,lesson:'search',guess:'tie',revealed:true,shade:true,tick:3,east:true};
  ids.file.files=[{size:256,text:async()=>JSON.stringify(record)}];
  await ids.file.onchange();
  assert.equal(ids.tick.value,3);
  ids.play.onclick();
  app.restoreSetup(record);
  assert.ok(paused());
  assert.equal(ids.tick.value,0);
  assert.equal(ids.east.checked,true);
  assert.deepEqual({...app.readSetup()},{...setup,lesson:'search',east:true});
  ids.next.onclick();
  assert.throws(()=>app.restoreSetup({...record,walls:[21]}),/Invalid OCC map/);
  assert.equal(ids.tick.value,1);
  app.restoreSetup(setup);
  assert.equal(ids.distance.hidden,false);
  assert.equal(ids.va.textContent,'?');
  assert.equal(ids.verdict.textContent,'');
  assert.equal(ids.shade.checked,false);
});

test('city regions grow outward at fixed cell size and keep faster routes across the northern bridge',()=>{
  const E=m.Engine;
  for(const n of [0,7,14,45,80,'81']) assert.throws(()=>E.cityRegion(n),/Invalid/);
  let inner;
  for(const [size,steps,cost,optimal,bridgeY] of [[9,6,22,10,null],[27,30,60,38,20],[81,92,184,128,47]]) {
    const grid=E.cityRegion(size);
    assert.equal(grid.diag,false);
    if(!inner) assert.deepEqual(grid.costs,E.presets.l3Toll().costs);
    else for(let i=0;i<inner.costs.length;i++) {
      const j=E.idx(size,i%inner.size+inner.size,Math.floor(i/inner.size)+inner.size);
      assert.equal(grid.costs[j],inner.costs[i]);
      assert.equal(grid.river.has(j),inner.river.has(i));
    }
    const bfs=E.search(grid,{algo:'bfs'}),dij=E.search(grid),astar=E.search(grid,{algo:'astar',h:'L1'});
    assert.deepEqual([bfs.steps,bfs.cost,dij.cost,astar.cost],[steps,cost,optimal,optimal]);
    assert.ok(bfs.steps<dij.steps&&bfs.cost>dij.cost&&astar.expanded<dij.expanded);
    for(const row of [bfs,dij,astar]) {
      assert.equal(row.frames.length,0);
      assert.equal(row.path[0],grid.P);
      assert.equal(row.path.at(-1),grid.B);
      assert.equal(row.path.slice(1).reduce((sum,id)=>sum+grid.costs[id],0),row.cost);
      if(inner) assert.ok(row.expanded>inner.costs.length);
    }
    if(inner) {
      assert.ok(dij.path.some(id=>grid.river.has(id)&&Math.floor(id/size)===bridgeY));
      assert.ok(bfs.path.some(id=>grid.river.has(id)&&Math.floor(id/size)<bridgeY));
    }
    inner=grid;
  }
});

test('every pair of isolated sea cells preserves exactly the six-neighbor links under refinement',()=>{
  const E=m.Engine,point=i=>[i%7,Math.floor(i/7)];
  const base=E.hexGraph(E.blankHexPlan());
  for(let u=0;u<49;u++) for(let v=u+1;v<49;v++) {
    const plan=E.blankHexPlan(),linked=base.neighbors(u).some(([id])=>id===v);
    plan.start=point(u);plan.end=point(v);
    plan.terrain.fill(0);plan.terrain[u]=plan.terrain[v]=1;
    for(const scale of [2,3]) {
      const result=E.searchGraph(E.hexGraph(plan,scale),{algo:'bfs'});
      assert.equal(result.steps,linked?scale:Infinity,`${u} to ${v} at scale ${scale}`);
    }
  }
});

test('seeded archipelagos keep connectivity, sealed ports and admissible A* across scales',()=>{
  const E=m.Engine,port=E.blankHexPlan();
  for(const id of [23,16,15,21,29,30]) port.terrain[id]=0;
  let seed=4573015;
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
  for(let trial=0;trial<30;trial++) {
    const p=E.blankHexPlan(),u=rand(49),v=(u+1+rand(48))%49;
    p.start=[u%7,Math.floor(u/7)];p.end=[v%7,Math.floor(v/7)];
    p.terrain=p.terrain.map((_,id)=>id===u||id===v?1:[0,0,1,3,5][rand(5)]);
    const expected=E.searchGraph(E.hexGraph(p),{algo:'bfs'}).found;
    for(const scale of [2,3]) {
      const g=E.hexGraph(p,scale),dij=E.searchGraph(g);
      assert.equal(dij.found,expected);
      assert.equal(E.searchGraph(g,{algo:'astar'}).cost,dij.cost);
    }
  }
  for(const scale of [1,2,3]) {
    assert.equal(E.searchGraph(E.hexGraph(port,scale)).found,false);
    assert.equal(E.searchGraph(E.hexGraph(E.blankHexPlan(),scale)).cost/scale,4);
  }
});

test('mission saves the untouched sketch independently from the reference and restores legacy maps',()=>{
  const blank=openMission();
  blank.step(2);
  const saved=fullMazeRecord(blank.app);
  assert.deepEqual(saved.plan.terrain,Array(81).fill(1));
  const other=openMission();
  other.app.loadMazeRecord(saved,true);
  assert.equal(other.result(),blank.result());
  other.step(4);
  assert.deepEqual(other.row('BFS').slice(0,2),['6','22']);
  const legacy={version:'occ-maze-2',mission:'city',plan:saved.plan,step:4,route:[38,39],
    guess:null,algo:'astar',size:9,goal:'cost',pick:null,note:'',turn:.3,track:'own',reality:false,timed:false};
  other.app.loadMazeRecord(legacy,true);
  assert.deepEqual(other.row('A*').slice(0,2),['6','6']);
  assert.deepEqual(fullMazeRecord(other.app).route,[38,39]);
});

test('mission recomputes the same search after saving weights, heuristics and movement rules',()=>{
  for(const [key,choice] of [['city','w=2.5'],['city','4 方向'],['city','h=0'],['hex','w=1.5'],['metro','h=0']]){
    const source=openMission('?mission='+key), copy=openMission();
    source.step(4);
    source.press(choice);
    const saved=fullMazeRecord(source.app);
    copy.app.loadMazeRecord(saved,true);
    assert.deepEqual(fullMazeRecord(copy.app),saved);
    assert.deepEqual(copy.row('A*'),source.row('A*'));
    assert.deepEqual(copy.row('Dijkstra'),source.row('Dijkstra'));
    assert.equal(copy.result(),source.result());
  }
});

test('invalid mission topologies, parameters and blocked walks never replace the current experiment',()=>{
  const current=openMission();
  current.step(4);
  const before=fullMazeRecord(current.app), title=current.ids.missionTitle.textContent, result=current.result();
  const reject=record=>{
    assert.throws(()=>current.app.loadMazeRecord(record,true),/Invalid/);
    assert.deepEqual(fullMazeRecord(current.app),before);
    assert.equal(current.ids.missionTitle.textContent,title);
    assert.equal(current.result(),result);
  };
  for(const patch of [{advW:0},{advH:'unknown'},{advDiag:1},{clearControl:'false'},
    {route:[38,39,40],centerBlock:true},{layers:{traffic:'false'}}]) reject({...before,...patch});
  for(const key of ['metro','hex']){
    const source=openMission('?mission='+key);
    source.step(4);
    const record=fullMazeRecord(source.app);
    reject({...record,advDiag:true});
    const invalid=key==='metro'
      ? [{end:99},{end:0},{blocked:[4]},{blocked:[2,2]},{blocked:[-1]},{weights:record.plan.weights.map(()=>-1)}]
      : [{end:[7,3]},{end:[1,3]},{size:9},{terrain:Array(49).fill(99)},{terrain:Array(49).fill(0)}];
    for(const patch of invalid) reject({...record,userEdited:true,plan:{...record.plan,...patch}});
  }
  const target=openMission('?mission=hex'), drawing=current.ids.missionDrawing;
  const replace=drawing.replaceChildren;
  drawing.replaceChildren=()=>{drawing.replaceChildren=replace;throw Error('Interrupted draw');};
  assert.throws(()=>current.app.loadMazeRecord(fullMazeRecord(target.app),true),/Interrupted draw/);
  assert.deepEqual(fullMazeRecord(current.app),before);
  assert.equal(current.ids.missionTitle.textContent,title);
  assert.equal(current.result(),result);
});

test('practice feedback follows each map and recomputes the DFS counterexample at the chosen scale',()=>{
  const {step,press,scene,row,result}=openMission();
  scene('塔防补给');
  step(4);
  press('DFS');
  assert.match(result(),/BFS 走 8 步.*DFS 走 20 步/);
  assert.doesNotMatch(result(),/持平/);
  scene('城市送件');
  step(5);
  press('27×27 (9×)');
  press('步数最少');
  press('DFS');
  const prediction=result();
  press('反例：封正中 (4,4)');
  for(const algo of ['BFS','DFS']) assert.ok(prediction.includes(`${algo} 走 ${row(algo)[0]} 步`));
  assert.deepEqual([row('BFS')[0],row('DFS')[0]],['22','394']);
});

test('weighted A* and unsafe diagonal estimates cannot inherit a guarantee from a lucky tie',()=>{
  for(const [key,actual,best] of [['city',12,10],['hex',8,7],['metro',10,10]]) {
    const {step,press,result}=openMission('?mission='+key);
    step(4);
    press('w=2.5');
    assert.ok(result().includes(`${actual} 和 ${best}`));
    assert.match(result(),/不保证最优/);
    step(5);
    press('A*');
    assert.doesNotMatch(result(),/选择成立/);
    if (key==='metro') assert.match(result(),/没有一般性保证/);
  }
  const {step,press,result}=openMission();
  step(4);
  press('4 方向');
  step(5);
  press('A*');
  assert.match(result(),/没有一般性保证/);
  step(4);
  press('h=L∞');
  step(5);
  press('A*');
  assert.match(result(),/选择成立/);
  step(4);
  press('w=2.5');
  press('h=0');
  assert.match(result(),/当前估计保证最优/);
});

test('scale control derives its comparison from moved endpoints and invalidates evidence on rule changes',()=>{
  const {step,press,cell,row,result,ids,app}=openMission();
  step(2);
  press('移 B');
  cell(38);
  step(5);
  press('对照：清空全部路况');
  assert.equal(row('Dijkstra')[1],'1');
  assert.match(result(),/1 \/ 1 \/ 1/);
  press('恢复路况地图');
  for (const [next,change] of [[4,'反例：封正中 (4,4)'],[5,'对照：清空全部路况']]) {
    step(3);
    cell(38);
    assert.match(result(),/已到达/);
    step(next);
    press(change);
    assert.deepEqual(fullMazeRecord(app).route,[]);
    assert.doesNotMatch(ids.paperState.textContent,/已到达/);
  }
});

const trialCSVCell=runInNewContext(toolbar+'\nexperimentLog.csvCell',{window:{},document:{currentScript:{dataset:{}}}});
function openTrials(extra=''){
  const page=openMission('?trials=1'+extra),{ids,app,jobs,finish}=page;
  const change=(key,value)=>{
    const field=ids['trial'+key];
    field.value=String(value);field.onchange();
  };
  const run=()=>{
    assert.equal(jobs.size,0);
    ids.trialRun.onclick();
    assert.equal(jobs.size,1);
    finish();
  };
  const rows=()=>ids.trialRows.children;
  const status=()=>ids.trialStatus.textContent;
  const download=async button=>{
    let file;
    app.experimentLog={csvCell:trialCSVCell,download:blob=>{file=blob;}};
    button.onclick();
    return file.text();
  };
  const load=async data=>{
    ids.trialFile.files=[new Blob([JSON.stringify(data)])];
    await ids.trialFile.onchange();
  };
  return {...page,change,run,rows,status,download,load};
}

test('paired map trials reveal evidence only after a run and find the counterexample in the next batch',async()=>{
  const {ids,app,jobs,rows,status,run,download}=openTrials();
  const before=fullMazeRecord(app);
  assert.equal(ids.trialLab.open,true);
  assert.deepEqual(['Small','Large','Density','Seed','Count','H','Claim','Metric'].map(k=>String(ids['trial'+k].value)),
    ['9','27','20','1','12','L1','up','expanded']);
  assert.equal(jobs.size,0);
  assert.equal(rows().length,0);
  assert.ok(ids.trialReport.hidden);
  assert.ok(ids.trialLayers.hidden);
  assert.equal(ids.trialDataSmall.textContent,'');
  assert.equal(ids.trialDataLarge.textContent,'');
  run();
  assert.equal(rows().length,12);
  assert.match(status(),/可比 10 .*反例 0 .*无路 2/);
  assert.ok(ids.trialFilter.disabled);
  assert.ok(!ids.trialReport.hidden&&!ids.trialCSV.disabled);
  ids.trialNext.onclick();
  assert.equal(Number(ids.trialSeed.value),13);
  assert.equal(rows().length,0);
  assert.equal(jobs.size,0);
  assert.ok(ids.trialReport.hidden);
  assert.equal(status(),'');
  assert.equal(ids.trialDataLarge.textContent,'');
  assert.match(ids.trialSelection.textContent,/13.*预览/);
  run();
  assert.match(ids.trialPrevious.textContent,/1–12.*可比 10 .*反例 0/);
  assert.match(status(),/可比 10 .*反例 1/);
  assert.ok(!ids.trialFilter.disabled);
  ids.trialFilter.onclick();
  assert.equal(rows().length,1);
  rows()[0].onclick();
  assert.match(ids.trialSelection.textContent,/24/);
  assert.match(ids.trialDataSmall.textContent,/68.*21/s);
  assert.match(ids.trialDataLarge.textContent,/583.*225/s);
  assert.ok(ids.trialMapSmall.children.length&&ids.trialMapLarge.children.length);
  ids.trialD.onclick();
  assert.equal(ids.trialD['aria-pressed'],'true');
  assert.match(ids.trialSelection.textContent,/24/);
  const [header,...lines]=(await download(ids.trialCSV)).split('\r\n');
  assert.match(header,/saving_fraction,pair_trend,counterexample$/);
  assert.equal(lines.length,24);
  assert.match(lines.at(-1),/,24,27,140,1,52,583,225,.*?,down,1$/);
  assert.equal(lines.filter(line=>line.endsWith(',blocked,')).length,4);
  ids.trialFilter.onclick();
  assert.equal(rows().length,12);
  ids.trialMetric.value='candidateChecks';
  ids.trialMetric.onchange();
  assert.match(ids.trialPrevious.textContent,/反例 2/);
  assert.deepEqual(fullMazeRecord(app),before);
});

test('the same samples support multiple metrics and unreachable pairs never enter the counterexample list',()=>{
  const {ids,jobs,rows,status,run,change}=openTrials('&lang=en');
  assert.equal(ids.trialCSV.textContent,'Export CSV');
  run();
  assert.match(status(),/Counterexamples 0/);
  rows()[1].onclick();
  for(const [metric,n] of [['candidateChecks',2],['peakFrontier',7]]){
    change('Metric',metric);
    assert.equal(jobs.size,0);
    assert.equal(rows().length,12);
    assert.equal(ids.trialSelection.textContent,'Seed 2');
    ids.trialFilter.onclick();
    assert.equal(rows().length,n);
    ids.trialFilter.onclick();
    rows()[1].onclick();
  }
  change('Metric','expanded');
  change('Density',60);
  assert.equal(rows().length,0);
  run();
  assert.match(status(),/No comparable pairs/i);
  assert.ok(ids.trialFilter.disabled);
});

test('paired map heuristics change the claim outcome, with identical work under h=0',()=>{
  const {ids,rows,run,change}=openTrials();
  for(const [h,count] of [['L2',9],['Linf',10],['0',10]]){
    change('H',h);
    assert.equal(rows().length,0);
    run();
    ids.trialFilter.onclick();
    assert.equal(rows().length,count);
    ids.trialFilter.onclick();
  }
  change('Claim','same');
  assert.equal(rows().length,12);
  for(const metric of ['expanded','candidateChecks','peakFrontier']){
    change('Metric',metric);
    assert.equal(rows().length,12);
    assert.ok(ids.trialFilter.disabled);
    assert.deepEqual(rows()[1].children.slice(1,3).map(cell=>cell.textContent),['0.0%','0.0%']);
  }
});

test('changing the trial seed or closing the dialog retires pending work without touching the classroom record',()=>{
  const {ids,app,jobs,rows,tick,change}=openTrials();
  const before=fullMazeRecord(app);
  ids.trialRun.onclick();tick();
  assert.equal(jobs.size,1);
  change('Seed',20);
  assert.equal(jobs.size,0);
  assert.equal(rows().length,0);
  assert.ok(ids.trialReport.hidden);
  ids.trialRun.onclick();tick();
  assert.equal(jobs.size,1);
  ids.trialLab.close();
  assert.equal(jobs.size,0);
  assert.deepEqual(fullMazeRecord(app),before);
});

test('starting and stopping a trial supersede older asynchronous design reads',async()=>{
  const {ids,jobs,tick,download,rows}=openTrials();
  const plan=JSON.parse(await download(ids.trialSend));
  for(const pending of [1,0]){
    const file=Promise.withResolvers();
    ids.trialFile.files=[{size:180,text:()=>file.promise}];
    const reading=ids.trialFile.onchange();
    ids.trialRun.onclick();
    if(pending)tick();
    file.resolve(JSON.stringify({...plan,seed:37}));
    await reading;
    assert.equal(Number(ids.trialSeed.value),1);
    assert.equal(jobs.size,pending);
    assert.equal(rows().length,0);
  }
});

test('invalid inputs block trials and a real decline survives rounding to the same tenth of a percent',()=>{
  const {ids,change,run,rows}=openTrials();
  change('Density','');
  assert.ok(ids.trialRun.disabled&&ids.trialSend.disabled);
  change('Density',10);change('Seed',999999);
  assert.ok(ids.trialRun.disabled&&ids.trialNotice.textContent);
  change('Count',1);
  assert.ok(!ids.trialRun.disabled);
  change('Large',17);change('Seed',148);
  run();
  const [pair]=rows();
  assert.deepEqual(pair.children.slice(1).map(c=>c.textContent),['77.92%','77.90%','↓ 下降']);
  assert.equal(pair.dataset.counter,'true');
});

test('sharing a map trial imports only a plan, while invalid plans leave completed evidence intact',async()=>{
  const sender=openTrials();
  const settings={small:17,large:45,density:25,seed:13,count:3,h:'L2',claim:'down',metric:'peakFrontier'};
  for(const [key,value] of Object.entries(settings))sender.change(key[0].toUpperCase()+key.slice(1),value);
  sender.run();
  const plan=JSON.parse(await sender.download(sender.ids.trialSend));
  assert.deepEqual(plan,{version:'occ-map-trials-1',...settings});
  const {ids,app,jobs,run,rows,status,load,download}=openTrials();
  const before=fullMazeRecord(app);
  await load(plan);
  assert.deepEqual(JSON.parse(await download(ids.trialSend)),plan);
  assert.equal(jobs.size,0);
  assert.equal(rows().length,0);
  run();
  assert.equal(rows().length,3);
  assert.equal(status(),sender.status());
  const result=rows();
  for(const patch of [{version:'invalid'},{small:45},{large:82},{density:61},{seed:999999},{count:101},
    {count:1.5},{h:'L∞'},{claim:'constructor'},{metric:'time'},{results:[]}]){
    await load({...plan,...patch});
    assert.ok(ids.trialNotice.textContent);
    assert.equal(rows(),result);
    assert.equal(status(),sender.status());
  }
  assert.deepEqual(fullMazeRecord(app),before);
});

test('three regional routes open as scenes, compare searches and replay at a common rate',()=>{
  const {ids,press,app,advance}=openMission();
  const before=fullMazeRecord(app);
  ids.regionLab.showModal=()=>{ids.regionLab.open=true;};
  const rows=()=>ids.regionCompare.children.slice(1).map(tr=>tr.children.map(td=>td.textContent));
  for(const [i,label] of ['初级路线 · 街区','中级路线 · 跨河','复杂路线 · 跨城'].entries()){
    press(label);
    assert.equal(ids.regionCompare.hidden,true);
    assert.equal(ids.regionFacts.children[2].children[0].textContent,String([81,729,6561][i]));
    press('叠网格',ids.regionControls);
    assert.equal(ids.regionAlgorithms.hidden,true);
    press('比较路线',ids.regionControls);
    assert.deepEqual(rows(),[['9×9','1000','10','65'],['27×27','3800','38','657'],['81×81','9400','128','5186']]);
    assert.equal(ids.regionCompare.children[i+1]['aria-current'],'true');
    press('等速回放',ids.regionAlgorithms);
    advance();
    assert.match(ids.regionProgress.textContent,/10 \/ .*250 格/);
    press('看结果',ids.regionAlgorithms);
    assert.match(ids.regionProgress.textContent,/ 步/);
    press('A*',ids.regionAlgorithms);
    assert.deepEqual(rows().map(r=>r.slice(2)),[['10','17'],['38','110'],['128','2043']]);
    press('BFS',ids.regionAlgorithms);
    assert.deepEqual(rows().map(r=>r[2]),['22','60','184']);
    press('等速回放',ids.regionAlgorithms);
    ids.regionLab.close();
    const paused=ids.regionProgress.textContent;
    advance();
    assert.equal(ids.regionProgress.textContent,paused);
  }
  assert.deepEqual(fullMazeRecord(app),before);
});

test('fixed-area refinement preserves endpoints and exposes a separate, reversible field observation',()=>{
  const {ids,press,app,step,cell}=openMission();
  ids.regionLab.showModal=()=>{};
  step(2); cell(40);
  const sketch=fullMazeRecord(app);
  press('对照参考模型');
  assert.equal(runInNewContext('effectivePlan(mission).terrain[40]',app),5);
  press('我的留白草图');
  assert.deepEqual(fullMazeRecord(app),sketch);
  step(5);
  const before=fullMazeRecord(app);
  ids.readMap.onclick();
  press('同地细化',ids.regionAxis);
  press('细分 5 倍',ids.regionLevels);
  press('比较路线',ids.regionControls);
  const times=()=>ids.regionCompare.children.slice(1).map(tr=>tr.children[2].textContent);
  assert.deepEqual(times(),['10','9.33','9.2']);
  assert.equal(ids.regionFacts.children[0].children[0].textContent,'0.9 km');
  assert.equal(ids.regionAlley.hidden,false);
  ids.regionAlley.onclick();
  assert.deepEqual(times(),['10','9.33','7.2']);
  ids.regionAlley.onclick();
  assert.deepEqual(times(),['10','9.33','9.2']);
  for(let i=0;i<3;i++){
    const {grid,unit}=app.cityTrial(true,i,false);
    assert.equal(grid.size/unit,9);
    assert.equal((grid.P%grid.size+.5)/unit,1.5);
    assert.equal((grid.B%grid.size+.5)/unit,7.5);
    for(const id of [grid.P,grid.B]) assert.equal((Math.floor(id/grid.size)+.5)/unit,4.5);
  }
  assert.deepEqual(fullMazeRecord(app),before);
});

test('DFS distinguishes its backtrack stack from the pending frontier on all map kinds',()=>{
  for(const name of ['city','hex','metro']){
    const {ids,step,press}=openMission('?mission='+name);
    step(4); press('DFS');
    assert.match(ids.missionLegend.textContent,/当前栈/);
    press('BFS');
    assert.match(ids.missionLegend.textContent,/待检查/);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';

const html = readFileSync(new URL('../maze-lab.html', import.meta.url), 'utf8');
const toolbar = readFileSync(new URL('../records.js', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const lab = scripts.slice(0,2).map(m=>m[2]).join('\n');
const data = html.match(/<script id="maze-model">([\s\S]*?)<\/script>/);
assert.ok(data, 'Missing inline model');
const m = runInNewContext(data[1] + '\nMaze');

test('the shared toolbar is the only dependency of both maze lessons', () => {
  assert.equal(scripts.length, 3);
  assert.deepEqual(scripts.filter(([,attrs])=>/\bsrc=/i.test(attrs)).map(m=>m[1].trim()),
    ['src="records.js" data-lab="maze"']);
  assert.equal(scripts[2][2], '');
  new Script(lab+'\n'+toolbar);
  assert.doesNotMatch(html, /<link[^>]+stylesheet|@import|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
  assert.doesNotMatch(html, /<details(?! data-explain)/);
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

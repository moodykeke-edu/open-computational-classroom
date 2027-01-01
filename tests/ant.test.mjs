import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';

const html = readFileSync(new URL('../ant-lab.html', import.meta.url), 'utf8');
const model = html.match(/<script id="ant-model">([\s\S]*?)<\/script>/)[1];
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const coordinates = readFileSync(new URL('../coordinates.js', import.meta.url), 'utf8');
const field = readFileSync(new URL('../field.js', import.meta.url), 'utf8');
const lab = [coordinates,field,...scripts.filter(m=>!m[1].includes('src=')).map(m=>m[2])].join('\n');
const records = readFileSync(new URL('../records.js', import.meta.url), 'utf8');
const sample = readFileSync(new URL('../examples/ant.json', import.meta.url), 'utf8');
const experiment = () => runInNewContext(model + '\n({boards,seek,validateExperiment})');
const seed = [[-2,1],[2,7],[3,4],[3,14],[4,4],[4,7],[4,11],[5,5],[5,8]];
const landmarks = new Set([0, 1, 4, 5, 3280, 3281, 3282, 4550, 4654, 4758, 10091, 13595, 17611, 60000]);

test('local scripts parse together with navigation, the notebook and bilingual controls', () => {
  assert.equal(scripts.length, 7);
  assert.deepEqual(scripts.filter(m => /\bsrc=/.test(m[1])).map(m => m[1].trim()),
    ['src="coordinates.js"','src="field.js"','src="editor-runner.js"','src="idea-bench.js"','src="records.js" data-lab="ant"']);
  new Script(lab+'\n'+records);
  assert.ok(html.includes('<div id="record"></div>'));
  assert.doesNotMatch(html, /<link[^>]*stylesheet|@import|\bfetch\(/i);
  for (const path of ['index.html', 'index.html#note/ant', 'proof-lab.html', 'Ant.lean']) {
    assert.ok(html.includes('href="' + path + '"'));
  }
  assert.equal([...html.matchAll(/data-en-label="/g)].length, 8);
  assert.equal([...html.matchAll(/<summary data-en="/g)].length, 5);
  assert.match(html, /<button id="lang"/);
});

// Rotate the heading vector directly. No direction indices or inverse steps here.
function reference(initial) {
  const black = new Set(initial.map(([x,y]) => x + ',' + y));
  let x = 0, y = 0, dx = 0, dy = 1;
  const poses = [];
  const samples = new Map();
  for (let t = 0; t <= 60000; t++) {
    const cell = x + ',' + y;
    const dark = black.has(cell);
    poses.push([t,x,y,dx,dy,dark,black.size]);
    if (t % 751 === 0 || landmarks.has(t)) samples.set(t, new Set(black));
    if (dark) black.delete(cell);
    else black.add(cell);
    const sign = dark ? -1 : 1;
    [dx,dy] = [sign * dy || 0, -sign * dx || 0];
    x += dx;
    y += dy;
  }
  return { poses, samples };
}

for (const i of [0, 1]) {
  test('board ' + 'AB'[i] + ' matches all 60,001 poses forward and backward, with full board samples', () => {
    const { boards, seek } = experiment();
    const b = boards[i];
    const initial = i === 0 ? seed : seed.filter(([x,y]) => x !== 3 || y !== 14);
    const { poses, samples } = reference(initial);
    function check(t) {
      seek(b,t);
      const [dx,dy] = [[0,1],[1,0],[0,-1],[-1,0]][b.d];
      const dark = b.black.has(b.x + ',' + b.y);
      assert.deepEqual([b.t,b.x,b.y,dx,dy,dark,b.black.size], poses[t], 'pose at ' + t);
      if (samples.has(t)) assert.deepEqual(new Set(b.black), samples.get(t), 'colors at ' + t);
    }
    for (let t = 0; t <= 60000; t++) check(t);
    for (let t = 60000; t >= 0; t--) check(t);
    for (const t of [3281,3281,60000,3280,3282,4654,10091,4550,0]) check(t);
  });
}

test('the ants arrive together at step 3,281 and first turn apart on step 3,282', () => {
  const { boards:[a,b], seek } = experiment();
  for (let t = 0; t <= 3281; t++) {
    seek(a,t);
    seek(b,t);
    assert.deepEqual([a.x,a.y,a.d], [b.x,b.y,b.d]);
    assert.equal(a.x === 3 && a.y === 14, t === 3281);
  }
  assert.deepEqual([a.x,a.y,a.d,a.black.has('3,14'),b.black.has('3,14')], [3,14,3,true,false]);
  seek(a,3282);
  seek(b,3282);
  assert.deepEqual([a.x,a.y,a.d,b.x,b.y,b.d], [3,13,2,3,15,0]);
});

test('the teaching notes use matching 104-step intervals on B and growing double laps on A', () => {
  const { boards:[a,b], seek } = experiment();
  function pose(board,t) {
    seek(board,t);
    return [board.x,board.y,board.d,board.black.size];
  }
  const [p,q,r] = [4550,4654,4758].map(t => pose(b,t));
  for (const [u,v] of [[p,q],[q,r]]) {
    assert.deepEqual(v.map((x,k) => x-u[k]), [-2,2,0,12]);
  }
  assert.deepEqual(pose(a,10091), [-24,15,3,968]);
  assert.deepEqual(pose(a,13595), [-28,19,3,1200]);
  assert.deepEqual(pose(a,17611), [-32,23,3,1432]);
  assert.deepEqual(pose(a,60000).slice(0,3), [-58,58,0]);
  assert.deepEqual(pose(b,60000).slice(0,3), [-1062,1084,2]);
});

test('only integer steps and the two actual view controls can be replayed', () => {
  const { validateExperiment } = experiment();
  const base = JSON.parse(sample).current;
  for (const step of [0,3281,3282,60000,60001,5000000]) for (const lens of [false,true]) for (const same of [false,true]) {
    const input = {...base,step,lens,same};
    const output = validateExperiment(input);
    assert.notEqual(output,input);
    assert.deepEqual({...output},input);
  }
  assert.equal(validateExperiment({...base,step:-0}).step,0);
  for (const invalid of [null, [], {}, 1, Object.create(base), {...base,version:'occ-maze-1'},
    {...base,lens:1}, {...base,lens:null}, {...base,same:'false'}, {...base,same:undefined},
    {...base,black:['3,14']}, {...base,['__proto__']:{step:0}}, {...base,extra:true}])
    assert.throws(()=>validateExperiment(invalid),/Invalid ant record/);
  for (const step of [-1,Number.MAX_SAFE_INTEGER,1.5,Infinity,-Infinity,NaN,'3281','<img src=x>',true,null,[],{}])
    assert.throws(()=>validateExperiment({...base,step}),/Invalid ant record/);
});

function openAnt() {
  const ids = {};
  const animations=new Map();
  let seq=0,time=0;
  const advance=(ms=20)=>{
    time+=ms;
    for(const [id,cb] of [...animations]){
      animations.delete(id);
      cb(time);
    }
  };
  ids['.boards']={classList:{toggle(){}}};
  for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) {
    ids['#'+id] = {
      dataset:{},
      addEventListener(name,listener) { this[name] = listener; },
      setAttribute(name,value) { this[name] = String(value); },
      getAttribute(name) { return this[name]; }
    };
  }
  ids['#ant-reset'].dataset.at='0';
  const tick = ids['#tick'];
  Object.assign(tick,{value:'3281',max:'60000',stepUp() { this.value = String(+this.value+1); }});
  Object.defineProperty(tick,'valueAsNumber',{get() { return Number(this.value); }});
  ids['#lens'].setAttribute('aria-pressed','true');
  ids['#same'].checked = false;
  ids['#speed'].value='10';
  ids['#speed'].options=Array.from(html.match(/<select id="speed"[\s\S]*?<\/select>/)[0].matchAll(/<option value="(\d+)"/g),([,value])=>({value}));
  const labels = [ids['#a'],ids['#b']];
  for (const label of labels) {
    label.replaceChildren = () => { label.spans = []; };
    label.append = node => label.spans.push(node.textContent);
  }
  const canvases=labels.map(()=>{
    const ctx={};
    for(const method of ['save','restore','setTransform','beginPath','moveTo','lineTo','stroke','fillRect',
      'strokeRect','translate','rotate','closePath','fill','arc','rect','roundRect','bezierCurveTo','quadraticCurveTo'])ctx[method]=()=>{};
    ctx.canvas={clientWidth:160,clientHeight:100,getContext:()=>ctx};
    return ctx.canvas;
  });
  const app = {
    performance:{now:()=>time},
    requestAnimationFrame(cb){animations.set(++seq,cb);return seq;},
    cancelAnimationFrame(id){animations.delete(id);},
    document:{
      documentElement:{classList:{contains:()=>false}}, createElement:()=>({}), querySelector:selector=>ids[selector],
      querySelectorAll:selector=>({'canvas':canvases,'.readout':labels,'[data-at]':[ids['#ant-reset']]}[selector] || [])
    },
    window:{addEventListener() {}},devicePixelRatio:1,location:{search:''},URLSearchParams
  };
  runInNewContext(lab,app);
  return {app,ids,labels,advance,animations,canvases};
}

test('sample replay keeps the paired readings, step controls and bilingual evidence in sync', () => {
  const {app,ids,labels} = openAnt();
  const {validateExperiment,readExperiment,restoreExperiment,experimentEvidence} = app;
  const log = runInNewContext(records.slice(0,records.indexOf('\n(() => {')) + '\nexperimentLog');
  const data = log.decode(sample,'ant',validateExperiment);
  assert.deepEqual(JSON.parse(log.encode('ant',data.current,data.trials,data.conclusion)),JSON.parse(sample));
  assert.deepEqual([...data.trials].map(item=>item.step),[3281,3282]);
  assert.deepEqual(data.current,data.trials[1]);
  assert.deepEqual(readExperiment(),data.trials[0]);
  const lines = () => labels.map(label=>label.spans.join(' · '));
  assert.match(experimentEvidence(),/3,281.*A \(3, 14\).*朝西.*脚下黑.*376.*B \(3, 14\).*朝西.*脚下白.*375/);
  const before = lines();
  ids['#next'].click();
  assert.deepEqual(readExperiment(),data.current);
  assert.match(experimentEvidence(),/3,282.*A \(3, 13\).*朝南.*375.*B \(3, 15\).*朝北.*376/);
  const after = lines();
  ids['#lang'].click();
  assert.deepEqual(readExperiment(),data.current);
  assert.match(experimentEvidence(),/Step 3,282.*South.*Black here.*375.*North.*White here.*376/);
  assert.doesNotMatch(experimentEvidence(),/[\r\n]/);
  assert.ok(lines().every(line=>experimentEvidence().includes(line)));
  restoreExperiment({...data.current,step:60000,lens:false,same:true});
  assert.match(experimentEvidence(),/Shared scale.*A \(-58, 58\).*B \(-1062, 1084\)/);
  assert.equal(ids['#next'].disabled,false);
  ids['#next'].click();
  assert.equal(readExperiment().step,60001);
  ids['#prev'].click();
  assert.equal(readExperiment().step,60000);
  const far = readExperiment(), summary = experimentEvidence();
  assert.throws(()=>restoreExperiment({...data.current,step:1e30}),/Invalid ant record/);
  assert.deepEqual(readExperiment(),far);
  assert.equal(experimentEvidence(),summary);
  ids['#lang'].click();
  restoreExperiment(data.trials[0]);
  assert.deepEqual(lines(),before);
  assert.equal(ids['#next'].disabled,false);
  restoreExperiment(data.current);
  assert.deepEqual(lines(),after);
  assert.equal(ids['#count'].textContent,'3,282');
  assert.equal(ids['#same'].checked,false);
  assert.equal(ids['#lens'].getAttribute('aria-pressed'),'true');
});

test('coordinate entry, click editing and parameter files rebuild the same blank and four-step boards',()=>{
  const {app,ids,canvases,advance}=openAnt();
  const plain=value=>JSON.parse(JSON.stringify(value));
  for(const raw of ['(0,0) (1,2)','(0,0),(1,2)','0,0\n1，2','[[0,0],[1,2]]']){
    assert.deepEqual(plain(app.parseCells(raw)),[[0,0],[1,2]]);
  }
  for(const raw of ['(1,1','1,0)','1,2,3','0,0;0,0','[[2.5,3]]','1,0xFF','[[1,null]]','1,2;3,4;']){
    assert.throws(()=>app.parseCells(raw),raw);
  }
  ids['#blank'].onclick();
  assert.equal(ids['#split'].disabled,true);
  canvases[0].onclick({offsetX:80,offsetY:50});
  assert.deepEqual(plain(app.readSetup().initial),[[[0,0]],[]]);
  ids['#four'].onclick();
  const setup=plain(app.readSetup());
  assert.deepEqual(setup.initial,[[],[[0,0],[1,0],[1,-1],[0,-1]]]);
  ids['#split'].onclick();
  advance();
  assert.match(ids['#check'].textContent,/首次分岔.*1/);
  assert.match(app.experimentEvidence(),/A \(1, 0\).*朝东.*B \(-1, 0\).*朝西/);
  const run=plain(app.readExperiment());
  assert.equal(run.step,1);
  assert.deepEqual(plain(app.readSetup()),setup);
  for(const initial of [[],[[],null],[[],[[1,2],[1,2]]],[[],[[1,2,3]]],[[[2**32,0]],[]]]){
    assert.throws(()=>app.restoreSetup({...run,initial}));
    assert.deepEqual(plain(app.readExperiment()),run);
  }
  app.restoreSetup(run);
  assert.deepEqual(plain(app.readExperiment()),setup);
});

test('the global color count follows reversible flips without traversing the boards for a reading',()=>{
  const {boards:[a,b],seek,pairMetrics}=runInNewContext(model+'\n({boards,seek,pairMetrics})');
  for(const t of [0,3281,3282,3283,10091,60000,4550,3281,0]){
    seek(a,t);seek(b,t);
    const cells=new Set([...a.black,...b.black]);
    const different=[...cells].filter(key=>a.black.has(key)!==b.black.has(key)).length;
    const distance=Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
    assert.deepEqual({...pairMetrics()},{different,distance},'step '+t);
    const clone={...a,tiles:undefined,black:new Set(a.black)};
    seek(clone,0);
    assert.equal(pairMetrics().different,different);
  }
  for(const board of [a,b])board.black[Symbol.iterator]=()=>assert.fail('A reading must not scan the board');
  seek(a,3282);seek(b,3282);
  assert.deepEqual({...pairMetrics()},{different:1,distance:2});
});

test('A remains fixed across cell, coordinate and draft edits, with exact restoration after a split',()=>{
  const {app,ids,canvases,advance}=openAnt();
  const state=()=>JSON.parse(JSON.stringify(app.readExperiment()));
  const a=[[0,0],[1,1]],b=[[-4,0]];
  app.applyAntDraft([a,b]);
  app.go(400);
  ids['#onlyB'].onclick();
  ids['#linked'].checked=false;
  ids['#period'].onclick();
  ids['#turn-index'].value='21';
  ids['#turn-index'].oninput();
  const before=state(),evidence=app.experimentEvidence();
  ids['#baseline-start'].onclick();
  assert.equal(ids['#ant-boards'].dataset.single,undefined);
  assert.equal(ids['#seedA'].readOnly,true);
  assert.equal(ids['#baseline-return'].hidden,false);
  assert.equal(state().step,0);
  assert.deepEqual(state().initial,[a,a]);
  assert.match(app.experimentEvidence(),/A \(0, 0\).*朝北.*B \(0, 0\).*朝北/);
  assert.match(ids['#pair-metrics'].textContent,/不同格数 0.*蚂蚁格距 0/);
  assert.equal(app.applyAntCells(0,[]),false);
  for(const canvas of canvases)canvas.onclick({offsetX:80,offsetY:50});
  assert.deepEqual(state().initial,[a,[[1,1]]]);
  ids['#split'].onclick();
  advance();
  assert.equal(state().step,1);
  assert.equal(app.canEditAnt(1),false);
  assert.match(ids['#pair-metrics'].textContent,/不同格数 1.*蚂蚁格距 2/);
  ids['#ant-reset'].click();
  assert.equal(app.canEditAnt(1),true);
  ids['#seedA'].value='(15,15)';
  ids['#seedB'].value='(0,0)';
  ids['#apply'].onclick();
  assert.deepEqual(state().initial,[a,[[0,0]]]);
  app.go(45);
  const resumed=state();
  assert.throws(()=>app.applyAntDraft([[],[[0,0],[0,0]]]));
  assert.deepEqual(state(),resumed);
  assert.equal(app.applyAntDraft([[],[[-1000000,1000000]]]),true);
  assert.equal(state().step,0);
  assert.deepEqual(state().initial,[a,[[-1000000,1000000]]]);
  ids['#lang'].click();
  assert.match(ids['#pair-metrics'].textContent,/Differing cells 3.*Grid distance 0/);
  ids['#lang'].click();
  ids['#baseline-return'].onclick();
  assert.deepEqual(state(),before);
  assert.equal(app.experimentEvidence(),evidence);
  assert.equal(ids['#turn-index'].value,'21');
  assert.equal(ids['#seedA'].readOnly,false);
  assert.equal(ids['#ant-boards'].dataset.single,'b');
  assert.equal(ids['#linked'].checked,false);
});

test('compact desk shows the transition and both totals, while a close-up keeps the tapped cell centered',()=>{
  const {app,ids,labels,canvases}=openAnt();
  app.document.documentElement.classList.contains=name=>name==='occ-demo';
  ids['#ant-boards'].scrollIntoView=()=>{};
  app.render();
  assert.equal(ids['#turnA'].textContent,'黑 → 左转');
  assert.equal(ids['#turnB'].textContent,'白 → 右转');
  assert.equal(labels[0].spans[1],'黑格 376');
  assert.equal(labels[1].spans[1],'黑格 375');
  ids['#baseline-start'].onclick();
  assert.match(ids['#labelA'].textContent,/基准/);
  assert.match(ids['#editHint'].textContent,/B 盘放大/);
  ids['#onlyA'].onclick();
  assert.equal(ids['#editHint'].hidden,true);
  ids['#dual'].onclick();
  canvases[1].onclick({offsetX:80,offsetY:50});
  assert.equal(runInNewContext('frames[1].u',app),16);
  assert.match(ids['#editHint'].textContent,/B 盘改色/);
  canvases[1].onclick({offsetX:80,offsetY:50});
  assert.match(ids['#pair-metrics'].textContent,/不同格数 1/);
  runInNewContext('occViewport.compose=source=>source',app);
  const edit=app.window.occEdit();
  assert.equal(edit.locked,true);
  app.go(3282);
  assert.equal(edit.apply([[],[]]),true);
  assert.equal(app.readExperiment().step,0);
  assert.deepEqual(JSON.parse(JSON.stringify(app.readSetup().initial)),[seed,[]]);
  ids['#baseline-return'].onclick();
  assert.equal(app.window.occEdit().locked,false);
  assert.equal(app.readExperiment().step,3281);
});

test('a deletion replay returns to the control run, which still returns to the original pair',()=>{
  const {app,ids,advance}=openAnt();
  const original=app.experimentEvidence();
  ids['#baseline-start'].onclick();
  ids['#omit'].value='3';
  ids['#omit'].onchange();
  ids['#split'].onclick();
  advance();
  const split=app.experimentEvidence();
  assert.match(split,/3,282.*不同格数 1.*蚂蚁格距 2/);
  ids['#run-deletions'].onclick();
  ids['#deletion-rows'].onclick({target:{dataset:{cell:'0',atStep:'124'}}});
  assert.equal(app.readExperiment().step,124);
  ids['#return-boards'].onclick();
  assert.equal(app.experimentEvidence(),split);
  assert.equal(ids['#seedA'].readOnly,true);
  ids['#baseline-return'].onclick();
  assert.equal(app.experimentEvidence(),original);
});

function savedAnt(app){
  return JSON.parse(JSON.stringify(app.window.occSession.capture()));
}

test('offline sessions restore linked and independent cameras, nested controls, deletion replay and 104-turn readings',()=>{
  const from=openAnt();
  const {app,ids,canvases}=from;
  app.document.documentElement.classList.contains=name=>name==='occ-demo';
  ids['#ant-boards'].scrollIntoView=()=>{};
  app.render();
  const wheel={offsetX:36,offsetY:64,deltaY:-100,preventDefault(){}};
  ids['#linked'].checked=false;
  canvases[1].onwheel(wheel);
  ids['#onlyB'].onclick();
  ids['#speed'].value='1000';
  ids['#target'].value='90001';
  ids['#period'].onclick();
  ids['#turns'].open=true;
  ids['#turn-index'].value='84';
  ids['#turn-index'].oninput();
  const before=savedAnt(app).scenes[0],original=app.experimentEvidence();
  ids['#baseline-start'].onclick();
  ids['#omit'].value='3';
  ids['#omit'].onchange();
  app.go(3282);
  ids['#plus'].onclick();
  const control=app.experimentEvidence();
  ids['#deletions'].open=true;
  ids['#predict-cell'].value='3';
  ids['#run-deletions'].onclick();
  ids['#sort-splits'].onclick();
  ids['#deletion-rows'].onclick({target:{dataset:{cell:'0',atStep:'123'}}});
  canvases[0].onwheel(wheel);
  const saved=savedAnt(app);
  assert.equal(saved.scenes.length,3);
  assert.deepEqual(saved.scenes[0].cameras[0],saved.scenes[0].cameras[1]);
  assert.notDeepEqual(saved.scenes[2].cameras[0],saved.scenes[2].cameras[1]);
  const to=openAnt(),api=to.app.window.occSession;
  to.app.document.documentElement.classList.contains=app.document.documentElement.classList.contains;
  to.ids['#ant-boards'].scrollIntoView=()=>{};
  to.ids['#play'].onclick();
  api.restore(saved);
  assert.equal(to.animations.size,0);
  assert.deepEqual(savedAnt(to.app),saved);
  assert.equal(to.ids['#snapshot-note'].hidden,true);
  assert.equal(to.ids['#deletions'].open,true);
  assert.equal(to.ids['#deletion-rows'].innerHTML,ids['#deletion-rows'].innerHTML);
  assert.match(to.ids['#prediction-result'].textContent,/9\/9/);
  saved.scenes[1].initial[0][0][0]=199;
  saved.scenes[0].cameras[1].x=991;
  const detached=api.capture();
  detached.scenes[2].initial[1].length=0;
  detached.scenes[0].cameras[1].x=998;
  assert.deepEqual(savedAnt(to.app),savedAnt(app));
  for(const action of ['#next','#next','#prev','#prev']){
    ids[action].click();
    to.ids[action].click();
    assert.deepEqual(savedAnt(to.app),savedAnt(app));
  }
  to.ids['#return-boards'].onclick();
  assert.equal(to.app.experimentEvidence(),control);
  assert.equal(to.ids['#seedA'].readOnly,true);
  to.ids['#baseline-return'].onclick();
  assert.equal(to.app.experimentEvidence(),original);
  assert.equal(to.ids['#speed'].value,'1000');
  assert.equal(to.ids['#turns'].open,true);
  assert.match(to.ids['#turn-reading'].textContent,/第 84 对/);
  assert.deepEqual(savedAnt(to.app).scenes[0],before);
});

test('invalid session content never changes the running pair, its cameras, or the return experiment',()=>{
  const {app,ids,animations,advance}=openAnt();
  ids['#baseline-start'].onclick();
  app.go(120);
  ids['#play'].onclick();
  const before=savedAnt(app),running=[...animations.keys()];
  const rejected=edit=>{
    const data=structuredClone(before);
    edit(data.scenes[0],data);
    assert.throws(()=>app.window.occSession.restore(data));
    assert.deepEqual(savedAnt(app),before);
    assert.deepEqual([...animations.keys()],running);
  };
  for(const edit of [
    (s,d)=>d.extra=1,(s,d)=>d.scenes=[],(s,d)=>d.scenes.pop(),(s,d)=>d.deletions.prediction='10',
    (s,d)=>d.scenes[1].boards[0].x+=2,(s,d)=>d.scenes[1].speed='-1',
    s=>s.step=-1,s=>s.step=Number.MAX_SAFE_INTEGER,s=>s.step=1e12,s=>s.max=0,
    s=>s.lens='true',s=>s.control='yes',s=>s.turn=105,s=>s.span=0,s=>s.single='c',
    s=>s.cameras=[{},{}],s=>s.cameras=Array(2).fill({x:1e200,y:0,unit:10}),
    s=>s.cameras=Array(2).fill({x:0,y:0,unit:0}),s=>s.target=Infinity,
    s=>s.initial[0][0][0]=999,s=>s.boards[0].x+=2,s=>s.boards[1].d=4,
    s=>s.boards[1].black.push(s.boards[1].black[0]),s=>s.boards[1].black[0]=[1,0.5],
    s=>s.boards[1].black[0]=[2**32,1],s=>s.boards[1].black[0]=[-40,-5]
  ])rejected(edit);
  advance(100);
  assert.equal(app.readExperiment().step,121);
});

test('large step declarations do not cause implicit replay, and a file cannot assert verification',()=>{
  const {app,ids,animations}=openAnt();
  const saved=savedAnt(app),scene=saved.scenes[0];
  scene.step+=10**12;
  scene.max=scene.step+500;
  runInNewContext("seek=()=>{throw new Error('unexpected replay')}",app);
  app.window.occSession.restore(saved);
  assert.equal(animations.size,0);
  assert.equal(ids['#snapshot-note'].hidden,false);
  assert.equal(ids['#lesson'].hidden,true);
  ids['#lang'].click();
  assert.match(app.experimentEvidence(),/Unverified snapshot/);
  const before=savedAnt(app);
  scene.pendingSnapshot=false;
  assert.throws(()=>app.window.occSession.restore(saved));
  assert.deepEqual(savedAnt(app),before);
  ids['#ant-reset'].click();
  assert.equal(ids['#snapshot-note'].hidden,true);
  assert.equal(app.readExperiment().step,0);
});

test('a long snapshot resumes immediately, stays labelled until a full reverse check, and recovers from a failed rewind',async()=>{
  const source=openAnt();
  const at=source.app.go(250004);
  for(let i=0;i<24;i++)source.advance();
  assert.equal(await at,true);
  const saved=savedAnt(source.app);
  const {app,ids,advance,animations}=openAnt();
  app.window.occSession.restore(saved);
  assert.equal(animations.size,0);
  assert.equal(ids['#snapshot-note'].hidden,false);
  assert.equal(ids['#lesson'].hidden,true);
  assert.match(app.experimentEvidence(),/快照待核验/);
  ids['#prev'].click();
  ids['#next'].click();
  assert.equal(app.readExperiment().step,250004);
  ids['#verify'].onclick();
  for(let i=0;i<24;i++)advance();
  assert.equal(ids['#snapshot-note'].hidden,true);
  assert.equal(app.experimentEvidence(),source.app.experimentEvidence());
  saved.scenes[0].boards[0].x+=2;
  app.window.occSession.restore(saved);
  ids['#verify'].onclick();
  for(let i=0;i<24;i++)advance();
  assert.match(ids['#check'].textContent,/初态不符/);
  assert.equal(ids['#snapshot-note'].hidden,false);
  const reset=app.go(0);
  for(let i=0;i<24;i++)advance();
  assert.equal(await reset,true);
  assert.match(ids['#check'].textContent,/已重置/);
  assert.equal(ids['#snapshot-note'].hidden,true);
  assert.deepEqual(savedAnt(app).scenes[0].boards.map(b=>b.black),saved.scenes[0].initial);
});

test('long jumps, cancellation, play, search and reversing operate on exact synchronized boards',async()=>{
  const {app,ids,animations,advance}=openAnt();
  ids['#split'].onclick();
  advance();
  assert.equal(app.readExperiment().step,3282);
  assert.match(ids['#check'].textContent,/3,282/);
  ids['#play'].onclick();
  advance(100);
  assert.equal(app.readExperiment().step,3283);
  ids['#play'].onclick();
  advance();
  assert.equal(app.readExperiment().step,3283);
  const canceled=app.go(100000000);
  advance();
  ids['#play'].onclick();
  assert.equal(await canceled,false);
  assert.equal(animations.size,0);
  const end=app.go(123456);
  for(let i=0;i<12;i++)advance();
  assert.equal(await end,true);
  assert.equal(app.readExperiment().step,123456);
  const text=app.experimentEvidence(),cached=app.captureEvidence();
  ids['#verify'].onclick();
  for(let i=0;i<12;i++)advance();
  assert.equal(app.experimentEvidence(),text);
  assert.match(ids['#check'].textContent,/两盘均已还原.*123,456/);
  assert.equal(animations.size,0);
  const rewind=app.go(0);
  for(let i=0;i<12;i++)advance();
  assert.equal(await rewind,true);
  assert.equal(cached(),text);
  ids['#lang'].click();
  assert.match(cached(),/Step 123,456/);
  assert.match(app.experimentEvidence(),/Step 0.*Total black 9.*Total black 8/);
});

test('negative tile boundaries and partial windows remain exact on both sides of a rewind',()=>{
  const {newBoard,seek,visible}=runInNewContext(model+'\n({newBoard,seek,visible})');
  const board=newBoard([[-33,32],[-32,-1],[-31,1],[0,0],[31,31],[32,-33],[5000000,-4000000]]);
  for(const n of [0,47,120000,460,0]){
    seek(board,n);
    for(const rect of [[-32,-1,32,1],[-33,-33,32,32],[-4,-4,4,4],[-Infinity,-Infinity,Infinity,Infinity]]){
      const [x0,y0,x1,y1]=rect;
      const expected=Array.from(board.black).filter(cell=>{
        const [x,y]=cell.split(',').map(Number);
        return x>=x0&&x<=x1&&y>=y0&&y<=y1;
      });
      const shown=[];
      visible(board,...rect,(x,y)=>shown.push(x+','+y));
      assert.deepEqual(shown.sort(),expected.sort());
    }
  }
});

test('highway challenge compares both blocks with full-board runs without changing either board',()=>{
  const {app,ids}=openAnt();
  app.window.occChallenge.start();
  assert.equal(app.readExperiment().step,60000);
  const {boards,compare104,seek}=runInNewContext('({boards,compare104,seek})',app);
  for(const [i,b] of boards.entries()){
    const before=Array.from(b.black);
    const result=compare104(b);
    assert.equal(result.differences,[53,0][i]);
    const full={...b,tiles:undefined,black:new Set(before)};
    for(const part of [result.first,result.second]){
      const {x,y}=full;
      let turns='';
      for(let j=0;j<104;j++){
        const d=full.d;
        seek(full,full.t+1);
        turns+=(full.d-d+4)%4===1?'R':'L';
      }
      assert.equal(part.turns,turns);
      assert.deepEqual(Array.from(part.shift),[full.x-x,full.y-y]);
    }
    assert.deepEqual(Array.from(b.black),before);
    assert.equal(b.t,60000);
  }
  assert.match(ids['#period-result'].textContent,/53\/104.*\n.* 0\/104/);
  ids['#next'].click();
  assert.equal(ids['#period-result'].textContent,'');
});

test('turn pairs mark the first differing turn on each board and track all 104 offsets without seeking',()=>{
  const {app,ids}=openAnt();
  app.window.occChallenge.start();
  const [a,b]=runInNewContext('periods',app);
  const bars=ids['#turn-bands'].innerHTML;
  assert.equal(ids['#turns'].hidden,false);
  assert.equal((bars.match(/<i /g)||[]).length,53);
  assert.equal(b.offsets.length,0);
  assert.equal(ids['#firstB'].disabled,true);
  assert.equal(ids['#turn-index'].value,String(a.offsets[0]+1));
  ids['#lang'].click();
  const slider=ids['#turn-index'];
  for(let i=0;i<104;i++){
    slider.value=String(i+1);
    slider.oninput();
    const info=ids['#turn-reading'].textContent;
    assert.ok(info.includes('Pair '+(i+1)+' · '+(60001+i).toLocaleString('en-US')+' / '+(60105+i).toLocaleString('en-US')));
    assert.ok(info.includes('A  '+a.first.turns[i]+(a.offsets.includes(i)?' ≠ ':' = ')+a.second.turns[i]));
    assert.ok(info.includes('B  '+b.first.turns[i]+' = '+b.second.turns[i]));
    assert.equal(bars.includes('<i style="grid-column:'+(i+1)+'">'),a.offsets.includes(i));
  }
  ids['#firstA'].onclick();
  assert.equal(slider.value,String(a.offsets[0]+1));
  assert.equal(app.readExperiment().step,60000);
  ids['#prev'].click();
  assert.equal(ids['#turns'].hidden,true);
  ids['#blank'].onclick();
  ids['#period'].onclick();
  ids['#firstB'].onclick();
  assert.equal(ids['#firstB'].disabled,false);
  assert.match(ids['#turn-reading'].textContent,/B  [LR] ≠ [LR]/);
});

test('appearance redraws both boards in the shared palette without changing playback, probes or turn readings',()=>{
  const {app,ids,canvases,animations}=openAnt();
  app.document.documentElement.classList.contains=name=>name==='occ-demo';
  const palette={visible:true,background:'#ffffff',primary:'#21836b',secondary:'#214b8a',
    color:'#a3a0b3',opacity:.4,width:1.5,shape:'circle',accent:'#ffffff'};
  app.window.occGrid=palette;
  const logs=canvases.map(canvas=>{
    canvas.clientWidth=600;
    canvas.clientHeight=464;
    const ctx=canvas.getContext('2d'),log=[];
    for(const name of ['stroke','strokeRect','fill','fillRect','arc','closePath']){
      ctx[name]=(...args)=>log.push({name,args,ink:name.startsWith('stroke')?ctx.strokeStyle:ctx.fillStyle,
        width:ctx.lineWidth,alpha:ctx.globalAlpha});
    }
    return log;
  });
  ids['#period'].onclick();
  app.probeCell(3,14);
  const before=savedAnt(app),reading=ids['#turn-reading'].textContent,probe=ids['#probe'].textContent;
  const {redraw}=app.window.occAppearance;
  function paint(){
    for(const log of logs)log.length=0;
    redraw();
  }
  paint();
  for(const [i,log] of logs.entries()){
    const ink=i?palette.secondary:palette.primary;
    assert.equal(log[0].ink,palette.background);
    assert.ok(log.some(e=>e.name==='stroke'&&e.ink===palette.color&&e.width===1.5&&e.alpha===.4));
    assert.ok(log.some(e=>e.name==='arc'&&e.ink===ink&&e.alpha===1&&e.args[2]>4));
    assert.ok(log.some(e=>e.name==='fill'&&e.ink===palette.accent));
    const boxes=log.filter(e=>e.name==='strokeRect');
    assert.ok(boxes.at(-1).args[2]>boxes[0].args[2]);
    const edges=boxes.map(e=>e.ink);
    assert.equal(edges[1],palette.accent);
    assert.notEqual(edges[0],edges[1]);
    assert.notEqual(edges.at(-1),palette.background);
  }
  Object.assign(palette,{background:'#000000',accent:'#000000',shape:'diamond',visible:false});
  paint();
  assert.ok(logs[0].some(e=>e.name==='closePath'&&e.ink===palette.primary));
  assert.ok(!logs[0].some(e=>e.name==='stroke'&&e.ink===palette.color));
  assert.equal(logs[0].filter(e=>e.name==='strokeRect').at(-1).ink,'#fff');
  palette.shape='square';
  paint();
  assert.ok(logs[0].some(e=>e.name==='fillRect'&&e.ink===palette.primary&&e.args[2]===16&&e.args[3]===16));
  assert.deepEqual(savedAnt(app),before);
  assert.equal(ids['#turn-reading'].textContent,reading);
  assert.equal(ids['#probe'].textContent,probe);
  ids['#play'].onclick();
  const scheduled=[...animations.keys()],running=savedAnt(app);
  paint();
  assert.deepEqual([...animations.keys()],scheduled);
  assert.deepEqual(savedAnt(app),running);
});

test('world coordinates anchor artistic marks and regional color overrides the six-step palette only inside its region',()=>{
  const {app,ids,canvases}=openAnt();
  app.document.documentElement.classList.contains=name=>name==='occ-demo';
  app.applyAntDraft([[[-4,-4],[4,4],[3,-4]],[[-4,-4],[4,4],[3,-4]]]);
  const colors=['#112233','#334455','#556677','#778899','#99aabb','#bbccdd'];
  const region='#936629',primary='#197784',secondary='#4370cf',accent='#fa9543';
  const art=runInNewContext(records.slice(0,records.indexOf('\nconst experimentLog'))+'\noccPalette',app);
  const palette=art.validate({...art.preset(4),gradient:false,temporal:true,colors,primary,secondary,accent,
    regions:[{formula:'x = -4 && y = -4 && t != 6',color:region}]});
  palette.paint=art.paint(palette.regions);
  app.window.occGrid=palette;
  app.painted=[];
  runInNewContext(`
    const drawTile=occViewport.tile;
    occViewport.tile=(ctx,style,x,y,side,gx,gy)=>{
      painted.push({board:Array.from(canvases).indexOf(ctx.canvas),gx,gy,ink:ctx.fillStyle});
      drawTile(ctx,style,x,y,side,gx,gy);
    };
  `,app);
  const fills=[];
  const ctx=canvases[0].getContext('2d');
  ctx.fill=()=>fills.push(ctx.fillStyle);
  for(let step=0;step<=7;step++){
    app.go(step);
    const before=savedAnt(app);
    for(const temporal of [true,false]){
      palette.temporal=temporal;
      app.painted.length=0;
      app.window.occAppearance.redraw();
      for(const board of [0,1]){
        const base=temporal?colors[step%6]:board?secondary:primary;
        const at=(x,y)=>app.painted.find(cell=>cell.board===board&&cell.gx===x&&cell.gy===y).ink;
        assert.equal(at(-4,-4),step===6?base:region);
        assert.equal(at(4,4),base);
        assert.equal(at(3,-4),base);
      }
      assert.equal(fills.at(-2),accent);
      assert.equal(ids['#pair-metrics'].textContent,'不同格数 0 · 蚂蚁格距 0');
      assert.deepEqual(savedAnt(app),before);
    }
  }
});

test('artwork export follows the visible board order and lecture mode uses its paper background',()=>{
  const {app,ids,canvases}=openAnt();
  const {redraw,canvases:visible}=app.window.occAppearance;
  app.document.documentElement.classList.contains=name=>name==='occ-demo';
  assert.deepEqual([...visible()],canvases);
  ids['#onlyB'].onclick();
  assert.deepEqual([...visible()],[canvases[1]]);
  ids['#onlyA'].onclick();
  assert.deepEqual([...visible()],[canvases[0]]);
  ids['#dual'].onclick();
  canvases[0].clientWidth=0;
  assert.deepEqual([...visible()],[canvases[1]]);
  app.document.documentElement.classList.contains=()=>false;
  const ctx=canvases[1].getContext('2d'),colors=[];
  ctx.fillRect=()=>colors.push(ctx.fillStyle);
  redraw();
  assert.equal(colors[0],'#fffef8');
  assert.ok(colors.includes('#183947'));
});

test('linked viewports pan, zoom and inspect the same cell without advancing the ant',()=>{
  const {app,ids,canvases}=openAnt();
  app.document.documentElement.classList.contains=name=>name==='occ-demo';
  const group=ids['#ant-boards'];
  group.dataset={};
  ids['#linked'].checked=true;
  app.render();
  const views=()=>runInNewContext('cameras.map(c=>({...c}))',app);
  const step=app.readExperiment().step;
  const a=canvases[0], b=canvases[1];
  a.onpointermove({offsetX:80,offsetY:50});
  assert.match(ids['#probe'].textContent,/\(3, 14\).*A 黑.*B 白/);
  a.setPointerCapture=()=>{};
  a.onpointerdown({clientX:80,clientY:50,button:0,pointerId:7});
  a.onpointermove({clientX:100,clientY:40,pointerId:7});
  a.onpointerup({type:"pointerup",pointerId:7});
  const [left,right]=views();
  assert.deepEqual(left,right);
  assert.ok(left.x<3&&left.y<14);
  assert.equal(ids['#probe'].textContent,'');
  const wheel={preventDefault(){},deltaY:-1,offsetX:80,offsetY:50};
  b.onwheel(wheel);
  const [first,second]=views();
  assert.deepEqual(first,second);
  assert.ok(first.unit>left.unit);
  ids['#linked'].checked=false;
  b.onwheel(wheel);
  assert.deepEqual(views()[0],first);
  assert.ok(views()[1].unit>first.unit);
  ids['#onlyB'].onclick();
  assert.equal(group.dataset.single,'b');
  ids['#linked'].checked=true;
  ids['#linked'].onchange();
  ids['#dual'].onclick();
  assert.equal(group.dataset.single,undefined);
  assert.deepEqual(views()[0],views()[1]);
  assert.equal(app.readExperiment().step,step);
});

test('fast play, panning and zooming never move the board past the displayed step',()=>{
  const {app,ids,advance,canvases}=openAnt();
  ids['#speed'].value='0';
  ids['#play'].onclick();
  advance(16);
  advance(16);
  const t=app.readExperiment().step;
  assert.equal(ids['#count'].textContent,t.toLocaleString('en-US'));
  canvases[0].onwheel({preventDefault(){},deltaY:-1,offsetX:40,offsetY:28});
  assert.match(app.experimentEvidence(),/固定视野/);
  assert.equal(app.readExperiment().step,t);
  ids['#prev'].click();
  assert.equal(app.readExperiment().step,t-1);
  advance(100);
  ids['#fit'].onclick();
  ids['#minus'].onclick();
  assert.equal(app.readExperiment().step,t-1);
  assert.equal(app.readExperiment().lens,true);
});

test('the 741-cell grid reconstructs board.txt and the rotated 18-cell coordinates invert to the paper',()=>{
  const {spiral741,spiral18}=runInNewContext(model+'\n({spiral741,spiral18})');
  const grid=Array.from({length:86},()=>Array(78).fill('.'));
  assert.equal(spiral741.length,741);
  for(const [x,y] of spiral741)grid[6-y][30+x]='X';
  const canonical=grid.map(row=>row.join('')).join('\n');
  assert.equal(createHash('sha256').update(canonical).digest('hex'),'096cb03e45c232bd50332040e120b4b9bc34ff69026d4d35980849a357005cee');
  assert.deepEqual(Array.from(spiral18,([x,y])=>[-2-y,x-9]),[[-5,-8],[-3,-8],[-2,-7],[-1,-5],[-1,-4],[0,-3],[1,-11],[1,-10],[2,-10],[2,-6],[2,-2],[3,-7],[4,-10],[4,-9],[4,-6],[4,-5],[6,-12],[6,-11]]);
  const notice=readFileSync(new URL('../THIRD-PARTY-ANT.txt',import.meta.url),'utf8');
  for(const text of ['0BSD','CC BY 4.0','Bartosz Naskręcki','MIT License','Copyright (c) 2026 Benjamin Gundersen'])
    assert.ok(notice.includes(text),text);
  assert.match(html,/href="THIRD-PARTY-ANT.txt"/);
});

test('every highlighted lap end is reproducible in either direction with the published counts',()=>{
  const {studies,newBoard,seek,atStart}=runInNewContext(model+'\n({studies,newBoard,seek,atStart})');
  const known=[
    [[10091,-24,15,3,968],[13595,-28,19,3,1200],[17611,-32,23,3,1432],[22139,-36,27,3,1664]],
    [[809,9,-2,1,127],[2241,13,2,1,279],[4185,17,6,1,431],[6641,21,10,1,583]],
    [[2488,-2,2,0,873],[5104,-4,4,0,1005],[7848,-6,6,0,1137],[10720,-8,8,0,1269]]
  ];
  for(const [i,{cells,points}] of studies.entries()){
    const board=newBoard(cells);
    assert.equal(board.black.size,[9,18,741][i]);
    assert.deepEqual([...points],known[i].map(p=>p[0]));
    const checks=known[i].slice();
    if(i===2)checks.push([55168,-32,32,0,2853]);
    for(const pose of [...checks,...checks.reverse()]){
      seek(board,pose[0]);
      assert.deepEqual([board.t,board.x,board.y,board.d,board.black.size],pose);
    }
    seek(board,0);
    assert.equal(atStart(board,cells),true);
  }
});

test('all nine single deletions follow the original board until reading the omitted square',()=>{
  const {app,ids,advance}=openAnt();
  const splits=[124,1648,442,3282,445,740,2380,451,1586];
  for(const [index,t] of splits.entries()){
    ids['#omit'].value=String(index);
    ids['#omit'].onchange();
    assert.equal(app.readExperiment().step,0);
    ids['#split'].onclick();
    advance();
    assert.equal(app.readExperiment().step,t);
    ids['#prev'].click();
    const [x,y]=seed[index];
    const summary=app.experimentEvidence();
    for(const side of ['A','B'])assert.ok(summary.includes(side+' ('+x+', '+y+')'));
    assert.match(summary,/A .*脚下黑.*B .*脚下白/);
  }
});

test('all nine independent trials preserve the current boards, rank predictions and replay both endpoints',()=>{
  const {app,ids,canvases}=openAnt();
  const presets=app.window.occPresets;
  assert.deepEqual(Object.keys(presets),['pair','start741','start18','four','blank','deletions']);
  presets.deletions();
  assert.equal(ids['#deletions'].open,true);
  assert.equal(ids['#deletion-table'].hidden,true);
  assert.equal(ids['#omit'].value,'same');
  presets.start18();
  ids['#point1'].onclick();
  ids['#onlyB'].onclick();
  canvases[1].onwheel({preventDefault(){},deltaY:-1,offsetX:40,offsetY:28});
  const state=()=>runInNewContext('JSON.stringify({initial,boards:boards.map(b=>[b.x,b.y,b.d,b.t,[...b.black]]),cameras,span})',app);
  ids['#period'].onclick();
  ids['#turn-index'].value='84';
  ids['#turn-index'].oninput();
  const before=state();
  ids['#predict-cell'].value='3';
  ids['#run-deletions'].onclick();
  assert.equal(state(),before);
  assert.equal(ids['#deletion-table'].hidden,false);
  assert.match(ids['#prediction-result'].textContent,/9\/9 .*最早 \(-2, 1\).*124/);
  const rows=ids['#deletion-rows'];
  const rowData=()=>Array.from(rows.innerHTML.matchAll(/data-cell="(\d+)" data-at-step="(\d+)"/g),m=>({cell:m[1],atStep:m[2]}));
  const sorted=[124,442,445,451,740,1586,1648,2380,3282];
  const steps=()=>rowData().filter((_,i)=>i%2).map(item=>Number(item.atStep));
  assert.deepEqual(steps(),sorted);
  ids['#sort-splits'].onclick();
  assert.deepEqual(steps(),sorted.reverse());
  ids['#lang'].click();
  assert.match(ids['#prediction-result'].textContent,/Prediction rank 9\/9 .*First/);
  assert.deepEqual(steps(),sorted);
  assert.equal(state(),before);
  assert.equal(rowData().length,18);
  for(const [i,dataset] of rowData().entries()){
    rows.onclick({target:{dataset}});
    const [a,b]=runInNewContext('boards',app);
    assert.equal(a.t,Number(dataset.atStep));
    assert.equal(a.t,b.t);
    assert.equal(ids['#omit'].value,dataset.cell);
    assert.equal(ids['#ant-boards'].dataset.single,undefined);
    assert.equal(ids['#return-boards'].hidden,false);
    if(i%2===0){
      assert.deepEqual([a.x,a.y],seed[Number(dataset.cell)]);
      assert.deepEqual([a.x,a.y,a.d],[b.x,b.y,b.d]);
      assert.ok(a.black.has(a.x+','+a.y)&&!b.black.has(b.x+','+b.y));
    }else assert.equal(Math.abs(a.d-b.d),2);
  }
  ids['#return-boards'].onclick();
  assert.equal(ids['#return-boards'].hidden,true);
  assert.equal(ids['#ant-boards'].dataset.single,'b');
  assert.equal(ids['#turn-index'].value,'84');
  assert.match(ids['#turn-reading'].textContent,/Pair 84/);
  assert.equal(state(),before);
  ids['#predict-cell'].onchange();
  assert.equal(ids['#deletion-table'].hidden,true);
  assert.equal(ids['#prediction-result'].textContent,'');
});

test('presets, localized evidence and arbitrary single deletions survive notebook replay',()=>{
  const {app,ids}=openAnt();
  const plain=value=>JSON.parse(JSON.stringify(value));
  for(const [count,second,interval,gain] of [[741,5104,2616,132],[18,2241,1432,152]]){
    ids['#start'+count].onclick();
    assert.equal(ids['#omit'].value,'blank');
    assert.equal(ids['#study'].hidden,false);
    assert.equal(ids['#arrival'].hidden,true);
    const [a,b]=app.readSetup().initial;
    assert.equal(a.length,count);
    assert.equal(b.length,0);
    ids['#point1'].onclick();
    assert.equal(app.readExperiment().step,second);
    assert.ok(ids['#study-read'].textContent.includes(interval.toLocaleString('en-US')+' 步'));
    assert.ok(ids['#study-read'].textContent.includes('黑格 +'+gain));
    ids['#lang'].click();
    assert.match(ids['#study-read'].textContent,/steps.*Shift.*Black/);
    ids['#lang'].click();
    ids['#omit'].value='same';
    ids['#omit'].onchange();
    assert.equal(ids['#split'].disabled,true);
    ids['#omit'].value=String(count-1);
    ids['#omit'].onchange();
    assert.equal(ids['#split'].disabled,false);
    ids['#point3'].onclick();
    const before=plain(app.readExperiment());
    assert.deepEqual(before.initial[1],before.initial[0].slice(0,-1));
    ids['#blank'].onclick();
    assert.equal(ids['#study'].hidden,true);
    app.restoreExperiment(before);
    assert.equal(ids['#omit'].value,String(count-1));
    assert.deepEqual(plain(app.readExperiment()),before);
    assert.match(ids['#study-read'].textContent,/位移/);
  }
  ids['#pair'].onclick();
  assert.equal(ids['#arrival'].hidden,false);
  assert.equal(ids['#omit'].value,'3');
  assert.match(ids['#study-proof'].href,/ff328873bd711e680970c717c980e42efec82fe5.*Naskrecki9\.lean/);
  assert.equal(app.readSetup().initial,undefined);
});

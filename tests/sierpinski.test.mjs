import assert from 'node:assert/strict';
import {attachNotebook} from './record-display.mjs';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Script, runInNewContext } from 'node:vm';

const page = readFileSync(new URL('../sierpinski-lab.html', import.meta.url), 'utf8');
const example = JSON.parse(readFileSync(new URL('../examples/sierpinski.json', import.meta.url), 'utf8'));
const recorder = readFileSync(new URL('../records.js', import.meta.url), 'utf8');
const scripts = [...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const model = {};
runInNewContext(scripts.find(match => match[1].includes('id="sierpinski-model"'))[2], model);
const { cutRows, pascalRows, rule90Rows, combinations, compareRows, sampleChaos, validateExperiment } = model;

test('the lab compiles with the shared notebook and the rule workbench', () => {
  assert.equal(scripts.length, 5);
  assert.deepEqual(scripts.filter(([,attrs]) => /\bsrc=/.test(attrs)).map(match => match[1].trim()),
    ['src="editor-runner.js"','src="idea-bench.js"','src="records.js" data-lab="sierpinski"']);
  assert.match(page, /<div id="record"><\/div>/);
  assert.doesNotMatch(page, /<link[^>]*\bhref=/i);
  assert.doesNotMatch(page, /<details(?! data-explain)/);
  assert.match(page, /id="predictionHint" data-explain/);
  assert.equal(scripts[2][2],'');
  new Script(scripts[0][2] + '\n' + scripts[1][2] + '\n' + recorder);
});

test('each displayed depth agrees with the binomial parity bit criterion', () => {
  for (let d = 0; d <= 7; d++) {
    const size = 2 ** d;
    const cuts = cutRows(d);
    const pascal = pascalRows(size);
    const rule = rule90Rows(size);
    assert.equal(cuts.length, size);
    for (const [other, isRule] of [[pascal, false], [rule, true]]) {
      const result = compareRows(cuts, other, isRule);
      assert.equal(result.checked, size * (size + 1) / 2);
      assert.equal(result.kept, 3 ** d);
      assert.equal(result.different, 0);
    }
    for (let n = 0; n < size; n++) {
      assert.equal(cuts[n].length, n + 1);
      for (let k = 0; k <= n; k++) {
        const expected = Number((n & k) === k);
        assert.equal(cuts[n][k], expected);
        assert.equal(pascal[n][k], expected);
        assert.equal(rule[n][size + 2 * k - n], expected);
      }
      for (let x = -size; x <= size; x++) {
        if (Math.abs(x) > n || (x + n) % 2 !== 0) assert.equal(rule[n][size + x], 0);
      }
    }
  }
});

test('comparison catches a changed cell in its actual Rule 90 position', () => {
  const rule = rule90Rows(8);
  rule[5][7] ^= 1;
  assert.equal(compareRows(cutRows(3), rule, true).different, 1);
});

test('the rolling window crosses a power of two well beyond Number with exact parity and bounded storage',()=>{
  const {parityBand,nextParityRow,rowPopulation}=model;
  const size=1n<<93n;
  const band=parityBand(size-1n);
  assert.equal(rowPopulation(band.n),size);
  assert.ok(band.rows.at(-1).every(v=>v===1));
  nextParityRow(band);
  assert.equal(band.n,size);
  assert.equal(rowPopulation(band.n),2n);
  assert.equal(band.rows.at(-1).reduce((a,b)=>a+b),1);
  assert.equal(band.rows.at(-1)[0],1);
  for(let i=0;i<10000;i++)nextParityRow(band);
  assert.equal(band.rows.length,96);
  assert.equal(band.n,size+10000n);
  for(const [j,row] of band.rows.entries()){
    const n=band.n-BigInt(95-j);
    assert.equal(row.length,192);
    for(let k=0;k<row.length;k++)assert.equal(row[k],Number((BigInt(k)&n)===BigInt(k)));
  }
  assert.deepEqual(parityBand(band.n),band);
  assert.throws(()=>parityBand(-1n),/Invalid row/);
});

test('every rolling row and its population agree with the full finite triangle where both are visible',()=>{
  const {parityBand,nextParityRow,rowPopulation}=model;
  const band=parityBand(0n);
  for(const [n,row] of pascalRows(192).entries()){
    assert.equal(band.n,BigInt(n));
    assert.deepEqual([...band.rows.at(-1).slice(0,n+1)],[...row]);
    assert.equal(rowPopulation(band.n),BigInt(row.reduce((a,b)=>a+b)));
    nextParityRow(band);
  }
});

test('the moving Rule 90 view reads both neighbours in absolute coordinates, including after a huge jump',()=>{
  const {parityBand,nextParityRow,rowPopulation}=model;
  const size=520,rows=rule90Rows(size),band=parityBand(0n,true);
  for(let n=0;n<size;n++){
    const latest=band.rows.at(-1);
    assert.equal(latest.length,384);
    for(let j=0;j<latest.length;j++){
      const x=j-n;
      assert.equal(latest[j],rows[n][size+x]);
    }
    assert.equal(BigInt(rows[n].reduce((a,b)=>a+b)),rowPopulation(band.n));
    nextParityRow(band);
  }
  assert.deepEqual(parityBand(BigInt(size),true),band);
  const huge=parityBand((1n<<94n)-1n,true);
  assert.equal(huge.rows.at(-1).reduce((a,b)=>a+b),192);
  nextParityRow(huge);
  assert.equal(huge.n,1n<<94n);
  assert.equal(huge.rows.at(-1).reduce((a,b)=>a+b),1);
  assert.equal(rowPopulation(huge.n),2n);
  for(let i=0;i<10000;i++)nextParityRow(huge);
  assert.equal(huge.rows.length,96);
  assert.deepEqual(parityBand(huge.n,true),huge);
});

test('the exact coefficient readout and the paper task agree up to row 128', () => {
  assert.equal(combinations(0, 0), 1n);
  assert.equal(combinations(5, 2), 10n);
  assert.equal(combinations(127, 63), 11975573020964041433067793888190275875n);
  assert.equal(combinations(4, -1), 0n);
  assert.equal(combinations(4, 5), 0n);
  const rows = pascalRows(129);
  for (let n = 1; n <= 128; n *= 2) {
    assert.ok(rows[n - 1].every(value => value === 1));
    assert.equal(rows[n].reduce((a, b) => a + b, 0), 2);
    assert.equal(rows[n][0], 1);
    assert.equal(rows[n][n], 1);
  }
});

test('seed replay preserves the prefix and changing the ratio preserves choices', () => {
  const replay = sampleChaos(31415, 32, 0.5, 4);
  assert.equal(replay.visited, 23);
  assert.equal(replay.points[0].address, 68);
  assert.equal(replay.points[0].x, 0.5751953125);
  const longer = sampleChaos(31415, 256, 0.5, 4);
  assert.deepEqual(longer.points.slice(0, 32), replay.points);
  assert.equal(longer.visited, 76);
  assert.notDeepEqual(sampleChaos(31416, 32, 0.5, 4).points, replay.points);
  for (const r of [0.35, 0.65]) {
    const changed = sampleChaos(31415, 32, r, 4);
    assert.deepEqual(changed.points.map(p => p.address), replay.points.map(p => p.address));
    assert.notEqual(changed.points[0].x, replay.points[0].x);
  }
});

test('point batches retain generator state, trim the canvas history and still count every discarded hit',()=>{
  for(const ratio of [.35,.5,.65]){
    const {cloud,advance}=model.chaosCloud(31415,ratio,4);
    advance(32);
    const prefix=sampleChaos(31415,32,ratio,4);
    assert.deepEqual(cloud.points,prefix.points);
    for(const amount of [1,223,256,32768,575])advance(amount);
    const count=32+1+223+256+32768+575;
    const all=sampleChaos(31415,count,ratio,4);
    assert.equal(cloud.total,BigInt(count));
    assert.equal(cloud.central,BigInt(all.central));
    assert.equal(cloud.visited,all.visited);
    assert.equal(cloud.points.length,32768);
    assert.deepEqual(cloud.points,all.points.slice(-32768));
    if(ratio===.35){
      const visible=cloud.points.filter(({x,y})=>y>.5&&x>y/2&&x<1-y/2).length;
      assert.ok(cloud.central>BigInt(visible));
    }
  }
});

test('the oldest retained batch preserves the full viewport and exact aggregate counters',()=>{
  const timeline=model.chaosTimeline(31415,.35,7,32);
  const steps=287;
  for(let n=0;n<steps;n++)timeline.step();
  const {min,current,max}=timeline.history();
  assert.deepEqual([min,current,max],[159n,287n,287n]);
  const reference=sampleChaos(31415,32+(steps+1)*256,.35,7).points;
  const hit=({x,y})=>y>.5&&x>y/2&&x<1-y/2;
  const check=batch=>{
    const stats=timeline.frame(),end=32+Number(batch)*256;
    assert.equal(stats.current,batch);
    assert.equal(stats.total,BigInt(end));
    assert.deepEqual(stats.points,reference.slice(end-32768,end));
    assert.equal(stats.central,BigInt(reference.slice(0,end).filter(hit).length));
    assert.equal(stats.hits,BigInt(reference.slice(end-256,end).filter(hit).length));
    assert.equal(stats.visited,new Set(reference.slice(0,end).map(p=>p.address)).size);
  };
  for(const batch of [min,max-3n,min+1n,max,min]){
    timeline.seek(batch);
    check(batch);
  }
  for(const n of [min-1n,max+1n,Number(min)])assert.throws(()=>timeline.seek(n),/Invalid batch/);
  check(min);
  timeline.step();
  check(min+1n);
  assert.equal(timeline.history().max,max);
  timeline.seek(max);
  timeline.step();
  check(max+1n);
  assert.equal(timeline.history().min,min+1n);
});

test('all ratios follow the same choices with complete trends even at the review boundary',()=>{
  const seed=999999,depth=5,initial=32,steps=275;
  const tracks=model.syncedChaos(seed,.65,depth,initial);
  for(let i=0;i<steps;i++)tracks.step();
  const {min,max}=tracks.history();
  assert.deepEqual([min,max],[147n,275n]);
  const ratios=[.35,.5,.65];
  const reference=ratios.map(r=>sampleChaos(seed,initial+(steps+1)*256,r,depth).points);
  function check(batch){
    const end=initial+Number(batch)*256;
    const addresses=tracks.frame().points.map(p=>p.address);
    assert.equal(tracks.frame().ratio,.65);
    ratios.forEach((ratio,j)=>{
      const {points,current,trend,total,central,hits}=tracks.frame(ratio);
      assert.deepEqual([current,total],[batch,BigInt(end)]);
      assert.deepEqual(points,reference[j].slice(end-32768,end));
      assert.deepEqual(points.map(p=>p.address),addresses);
      const count=(start,stop)=>BigInt(reference[j].slice(start,stop).filter(({x,y})=>
        Math.max(1-y,.5+.5*y-x,x+.5*y-.5)<.5).length);
      assert.equal(central,count(0,end));
      assert.equal(hits,count(end-256,end));
      assert.deepEqual([...trend],Array.from({length:16},(_,i)=>count(end-(16-i)*256,end-(15-i)*256)));
    });
  }
  tracks.seek(min);
  check(min);
  tracks.step();
  check(min+1n);
  tracks.seek(max);
  tracks.step();
  check(max+1n);
});

test('the choice generator can skip directly to a checkpoint, including after a full period',()=>{
  for(const seed of [0,31415,999999]){
    let state=seed;
    for(let n=0;n<100000;n++){
      if([0,1,8,128,32768,99999].includes(n)){
        assert.equal(model.skipChoices(seed,BigInt(n)),state);
        assert.equal(model.skipChoices(seed,(1n<<120n)+BigInt(n)),state);
      }
      state=(Math.imul(1664525,state)+1013904223)>>>0;
    }
  }
});

test('compact checkpoints rebuild all three clouds at both review limits and resume exactly',()=>{
  const settings={...example.current,depth:7,seed:999999,samples:32,ratio:.65};
  const live=model.syncedChaos(settings.seed,settings.ratio,settings.depth,settings.samples);
  let n=0;
  for(const limit of [383,384,540]){
    while(n<limit){live.step();n++;}
    const {min,max}=live.history();
    live.seek(min);
    const run={...live.capture(),paired:true,ratioB:.35};
    assert.equal(run.anchor===null,limit<384);
    const file=JSON.stringify({settings,run});
    assert.ok(file.length<5200);
    const {stream}=model.prepareSession(JSON.parse(file));
    assert.deepEqual(stream.history(),live.history());
    for(const position of [min,max-1n,max]){
      live.seek(position);
      stream.seek(position);
      for(const ratio of [.35,.5,.65])assert.deepEqual(stream.frame(ratio),live.frame(ratio));
    }
    live.step();
    n++;
    stream.step();
    assert.deepEqual(stream.capture(),live.capture());
    for(const ratio of [.35,.5,.65])assert.deepEqual(stream.frame(ratio),live.frame(ratio));
    if(run.anchor){
      run.anchor[1]='';
      assert.notEqual(live.capture().anchor[1],'');
    }
  }
});

test('a long-run share never rounds a nonzero part to zero or an incomplete part to all',()=>{
  const total=1n<<90n;
  assert.equal(model.hitRate(0n,total),'0%');
  assert.equal(model.hitRate(1n,total),'<0.1%');
  assert.equal(model.hitRate(total-1n,total),'>99.9%');
  assert.equal(model.hitRate(total,total),'100%');
  assert.equal(model.hitRate(152n,512n),'29.7%');
});

test('every midpoint sample lies inside its addressed upright triangle', () => {
  for (let d = 0; d <= 7; d++) {
    const size = 2 ** d;
    const cuts = cutRows(d);
    const { points, visited } = sampleChaos(0, 2048, 0.5, d);
    assert.equal(visited, new Set(points.map(p => p.address)).size);
    assert.ok(visited <= Math.min(3 ** d, points.length));
    for (const { x, y, address } of points) {
      assert.ok(Number.isInteger(address) && address >= 0 && address < 3 ** d);
      const digits = address.toString(3).padStart(d, '0');
      const n = parseInt(digits.replace(/2/g, '1'), 2);
      const k = parseInt(digits.replace(/1/g, '0').replace(/2/g, '1'), 2);
      assert.equal(cuts[n][k], 1);
      const height = y * size - n;
      const offset = (x - 0.5) * size + n / 2 - k;
      assert.ok(height >= -1e-12 && height <= 1 + 1e-12);
      assert.ok(Math.abs(offset) <= height / 2 + 1e-12);
    }
  }
});

test('sample notebook changes only the ratio and counts points inside the first cut', () => {
  assert.equal(example.lab, 'sierpinski');
  assert.equal(example.version, 'occ-observations-1');
  assert.deepEqual(example.current, example.trials[1]);
  assert.deepEqual(example.trials.map(trial => trial.ratio), [.35,.5,.65]);
  const counts = example.trials.map(trial => {
    const state = validateExperiment(trial);
    assert.deepEqual({...state, ratio:.5}, example.current);
    const {seed, samples, ratio, depth} = state;
    const {points, visited, central} = sampleChaos(seed, samples, ratio, depth);
    assert.equal(visited, 76);
    // All three barycentric coordinates must be below one half.
    assert.equal(points.filter(({x,y}) => Math.max(1-y, .5+.5*y-x, x+.5*y-.5) < .5).length, central);
    return central;
  });
  assert.deepEqual(counts, [78,0,0]);
  for (const depth of [0,2,7]) assert.equal(sampleChaos(31415,256,.35,depth).central,78);
});

test('strict validation covers linked row, column and prediction bounds in every mode', () => {
  const run = example.current;
  const bad = [null, 'text', [], {}, Object.create(run), {...run,extra:true}];
  for (const patch of [
    {version:'occ-sierpinski-2'}, {mode:'rule90'}, {mode:'constructor'}, {depth:8}, {depth:2},
    {depth:1.5}, {depth:-1}, {n:16}, {k:6}, {n:5.5}, {k:-1}, {seed:-1}, {seed:1000000},
    {seed:'31415'}, {seed:NaN}, {samples:257}, {samples:'256'}, {ratio:'0.5'}, {ratio:Infinity},
    {ratio:.51}, {guess:'2'}, {guess:-1}, {guess:18}, {guess:2.5}, {checked:1}, {checked:true}
  ]) bad.push({...run,...patch});
  for (const key of Object.keys(run)) {
    const partial = {...run};
    delete partial[key];
    bad.push(partial);
  }
  for (const value of bad) assert.throws(() => validateExperiment(value), /Invalid Sierpinski/);
  for (const mode of ['pascal','rule','chaos']) {
    for (let depth=0; depth<=7; depth++) {
      const n=2**depth-1;
      const state={...run,mode,depth,n,k:n,guess:n+2,checked:true,seed:999999};
      assert.deepEqual({...validateExperiment(state)},state);
      assert.notEqual(validateExperiment(state),state);
      assert.throws(()=>validateExperiment({...state,n:n+1}));
      assert.throws(()=>validateExperiment({...state,guess:n+3}));
    }
  }
});

function openLab(){
  const ctx = Object.fromEntries(['scale','beginPath','moveTo','lineTo','closePath','stroke','setLineDash',
    'arc','fill','fillRect','fillText'].map(key => [key,()=>{}]));
  const ids = Object.fromEntries([...page.matchAll(/<\w+\b([^>]*\bid="([^"]+)"[^>]*)>([^<]*)/g)]
    .map(([,attrs,id,caption]) => {
      const range = attrs.includes('type="range"');
      let value = attrs.match(/\bvalue="([^"]+)"/)?.[1] ?? '';
      return [id,{
        id, style:{}, textContent:caption, dataset:{en:attrs.match(/data-en="([^"]+)"/)?.[1]},
        clientWidth:320, clientHeight:240, max:attrs.match(/\bmax="([^"]+)"/)?.[1],
        get value() { return value; },
        set value(v) { value=String(range ? Math.min(Number(v),Number(this.max)) : v); },
        get valueAsNumber() { return value==='' ? NaN : Number(value); },
        get validity() { return {valid:Number.isInteger(this.valueAsNumber)&&this.valueAsNumber<=Number(this.max)}; },
        getContext() { return ctx; },
        closest() { return {scrollIntoView(){}}; },
        focus(){},
        getBoundingClientRect(){ return {left:14,top:93}; },
        setAttribute(name,content) { this[name]=String(content); },
        addEventListener(name,handler) { this[name]=handler; }
      }];
    }));
  ids.modes.children=[ids.pascal,ids.rule,ids.chaos];
  ids.samples.value=8192;
  ids.ratio.value=.5;
  const observed=[];
  let refresh;
  const api = {
    document:{documentElement:{classList:{contains:key=>key==='occ-demo'}},getElementById:key=>ids[key],
      querySelectorAll:selector=>selector==='[data-en]'?Object.values(ids).filter(el=>el.dataset.en):[]},
    location:{search:'?lang=en'}, window:{addEventListener(name,fn){this[name]=fn;},
      ResizeObserver:class {
        constructor(fn){refresh=fn;}
        observe(el){observed.push(el.id);}
      }}, URLSearchParams
  };
  runInNewContext(scripts[0][2]+'\n'+scripts[1][2], api);
  return {api,ctx,ids,refresh,observed};
}

test('a replay restores controls, predictions and bilingual evidence without leaking stale results', () => {
  const {api,ctx,ids,refresh,observed}=openLab();
  const {readExperiment,restoreExperiment,experimentEvidence,readSetup,restoreSetup}=api;
  const live=api.window.occStream;
  let activeLabel;
  live.invalidate=()=>{activeLabel=live.label[1];};
  const normal=readExperiment();
  assert.deepEqual(observed,['left','right','strip']);
  assert.equal(ctx.strokeStyle,'#ffb673');
  for(const [width,height] of [[620,322],[663,451],[940,740],[168,156]]){
    for(const canvas of [ids.left,ids.right]){
      canvas.clientWidth=width;
      canvas.clientHeight=height;
      refresh();
      assert.deepEqual([canvas.width,canvas.height],[width,height]);
      const view=api.frame(canvas,16);
      const pick=(n,k)=>canvas.click({clientX:14+view.X(n,k),clientY:93+view.Y(n)});
      pick(14,13);
      assert.deepEqual({...readExperiment()},{...normal,n:14,k:13});
      pick(5,2);
      assert.deepEqual(readExperiment(),normal);
    }
  }
  api.window.beforeprint();
  assert.equal(ctx.strokeStyle,'#ad3723');
  api.window.afterprint();
  assert.equal(ctx.strokeStyle,'#ffb673');
  live.step();
  assert.equal(ids.band.hidden,false);
  assert.match(ids.rowCount.textContent,/Row 6 .*4 odd in view .*4 odd in total/);
  ids.jump.click();
  assert.match(ids.rowCount.textContent,/Row 1152921504606846975 .*192 odd in view .*1152921504606846976 odd in total/);
  live.step();
  assert.match(ids.rowCount.textContent,/Row 1152921504606846976 .*1 odd in view .*2 odd in total/);
  ids.strip.clientWidth=1260;
  ids.strip.clientHeight=486;
  refresh();
  assert.deepEqual([ids.strip.width,ids.strip.height],[1260,486]);
  assert.match(ids.rowCount.textContent,/Row 1152921504606846976 /);
  ids.lang.click();
  assert.match(ids.rowCount.textContent,/窗口内 1 个奇数 .*全行 2 个/);
  ids.lang.click();
  assert.deepEqual(readExperiment(),normal);
  live.reset();
  assert.equal(ids.band.hidden,true);
  live.step();
  assert.match(ids.bandRange.textContent,/Rows 0–6/);
  ids.closeBand.click();
  assert.equal(ids.band.hidden,true);
  assert.equal(ids.rules.hidden,true);
  assert.match(experimentEvidence(),/Pascal.*Depth 4.*136 checked.*0 differ.*C\(5, 2\) = 10/);
  ids.rule.click();
  assert.equal(ids.rules.hidden,false);
  assert.equal(activeLabel,'Evolve cells');
  assert.equal(ids.rules.href,'rules-lab.html?lang=en');
  ids.guess.value=3;
  ids.guess.input();
  const pending=readExperiment();
  assert.equal(pending.guess,3);
  assert.equal(pending.checked,false);
  assert.match(experimentEvidence(),/Rule 90.*x = -1.*Unchecked/);
  ids.prediction.submit({preventDefault(){}});
  const submitted=readExperiment();
  assert.equal(submitted.checked,true);
  assert.match(experimentEvidence(),/Row 16 prediction 3 odd.*Observed 2/);
  assert.equal(ids.predictionHint.hidden,true);
  const setup=readSetup();
  assert.deepEqual({...setup},{...submitted,guess:null,checked:false});
  assert.deepEqual(readExperiment(),submitted);
  restoreSetup(submitted);
  assert.deepEqual(readExperiment(),setup);
  assert.equal(ids.predictionHint.hidden,false);
  assert.equal(ids.feedback.textContent,'');
  assert.equal(ids.expand.hidden,true);
  assert.match(experimentEvidence(),/Rule 90.*x = -1/);
  for (const run of example.trials) {
    restoreExperiment(run);
    assert.deepEqual({...readExperiment()},run);
    assert.equal(ids.rules.hidden,true);
    assert.equal(ids.guess.value,'');
    assert.match(experimentEvidence(),/Chaos game.*Seed 31415.*256 dots.*central triangle/);
    assert.equal(experimentEvidence().includes('76 / 81 visited'),run.ratio===.5);
    assert.doesNotMatch(experimentEvidence(),/[\r\n]|prediction/);
  }
  restoreExperiment(example.trials[0]);
  ids.lang.click();
  assert.match(experimentEvidence(),/混沌游戏.*种子 31415.*35%.*78 \/ 256/);
  assert.equal(ids.rules.href,'rules-lab.html');
  const last={...example.current,mode:'pascal',depth:7,n:127,k:63,guess:129,checked:true};
  restoreExperiment({...last,depth:0,n:0,k:0,guess:2});
  restoreExperiment(last);
  assert.deepEqual({...readExperiment()},last);
  assert.equal(ids.expand.hidden,true);
  restoreExperiment(submitted);
  assert.match(experimentEvidence(),/规则 90.*预测 3 个奇数.*实测 2/);
  assert.equal(ids.expand.hidden,false);
  assert.throws(()=>restoreSetup({...submitted,guess:1000}),/Invalid Sierpinski/);
  assert.deepEqual(readExperiment(),submitted);
  restoreSetup({...example.current,guess:2,checked:true});
  assert.deepEqual({...readExperiment()},example.current);
  assert.equal(ids.scatter.hidden,false);
  assert.match(experimentEvidence(),/混沌游戏.*76 \/ 81/);
  restoreExperiment(pending);
  assert.equal(ids.expand.hidden,true);
  assert.equal(ids.guess.value,'3');
  assert.match(experimentEvidence(),/待核验/);
  const snapshot = JSON.stringify(ids);
  assert.throws(()=>restoreExperiment({...last,k:128}));
  assert.equal(JSON.stringify(ids),snapshot);
  assert.deepEqual(readExperiment(),pending);
  ids.demoRule.click();
  const ruleStart=readSetup();
  assert.equal(ruleStart.n,7);
  assert.equal(ruleStart.mode,'rule');
  live.step();
  assert.match(ids.runTitle.textContent,/规则 90/);
  assert.match(ids.bandRange.textContent,/x = -8 … 8/);
  assert.match(ids.rowCount.textContent,/第 8 代 .*2 个亮格 .*2 个/);
  ids.lang.click();
  assert.match(ids.runTitle.textContent,/Rule 90/);
  assert.equal(ids.jump.hidden,false);
  ids.jump.click();
  live.step();
  assert.match(ids.rowCount.textContent,/Time 1152921504606846976 .*1 lit in view .*2 lit in total/);
  live.reset();
  assert.deepEqual(readSetup(),ruleStart);
  ids.demoChaos.click();
  assert.equal(activeLabel,'Add points');
  const chaosStart=readSetup();
  assert.deepEqual([chaosStart.seed,chaosStart.samples,chaosStart.ratio],[31415,256,.35]);
  for(const count of [512,768,1024]){
    live.step();
    assert.equal(ids.jump.hidden,true);
    assert.match(ids.runTitle.textContent,/Chaos game .*31415 .*35%/);
    const {central}=sampleChaos(31415,count,.35,4);
    assert.ok(ids.rowCount.textContent.includes(central+' / '+count));
    assert.ok(ids.bandRange.textContent.includes('Last '+count+' points'));
    const snapshot=ids.rowCount.textContent;
    refresh();
    assert.equal(ids.rowCount.textContent,snapshot);
    assert.deepEqual(readSetup(),chaosStart);
  }
  live.reset();
  assert.equal(ids.band.hidden,true);
  ids.ratio.value=.5;
  ids.ratio.input();
  live.step();
  const {visited}=sampleChaos(31415,512,.5,4);
  assert.match(ids.rowCount.textContent,/Inside center 0 \/ 512/);
  assert.ok(ids.rowCount.textContent.includes(visited+' / 81 cells visited'));
  ids.closeBand.click();
  ids.demoPascal.click();
  assert.equal(activeLabel,'Generate rows');
  live.step();
  assert.equal(ids.jump.hidden,false);
  assert.match(ids.rowCount.textContent,/Row 8 .*2 odd in view .*2 odd in total/);
});

test('row and generation review reconstructs distant rows and resumes across a large power of two',()=>{
  const {api,ids}=openLab();
  const {occStream:stream,occPresets}=api.window;
  const target=1n<<60n;
  let jumpUpdates=0;
  stream.refresh=()=>{jumpUpdates++;};
  for(const mode of ['pascal','rule']){
    occPresets[mode]();
    assert.equal(stream.history(),null);
    assert.equal(api.readSetup().mode,mode);
    const initial=api.readSetup();
    stream.step();
    assert.equal(stream.history().current,8n);
    assert.equal(stream.history().unit[1],mode==='pascal'?'Row':'Generation');
    assert.match(ids.bandChange.textContent,/-6$/);
    ids.jump.click();
    assert.equal(stream.history().current,target-1n);
    stream.step();
    assert.equal(stream.history().max,target);
    assert.ok(ids.bandChange.textContent.endsWith(String(2n-target)));
    const label=ids.rowCount.textContent;
    stream.seek(0n);
    assert.match(ids.bandChange.textContent,/^(First row|Initial generation)$/);
    stream.step();
    assert.equal(stream.history().current,1n);
    assert.equal(stream.history().max,target);
    assert.match(ids.bandChange.textContent,/\+1$/);
    for(const bad of [-1n,8,target+1n])stream.seek(bad);
    assert.equal(stream.history().current,1n);
    stream.seek(target-1n);
    stream.step();
    assert.equal(ids.rowCount.textContent,label);
    assert.deepEqual(api.readSetup(),initial);
    stream.reset();
    assert.equal(stream.history(),null);
    assert.equal(ids.band.hidden,true);
  }
  assert.equal(jumpUpdates,2);
});

const savedSession=({window:{occSession}})=>JSON.parse(JSON.stringify(occSession.capture()));

function notebookLab(){
  const {api,ids}=openLab();
  return {api,ids,...attachNotebook('sierpinski',api)};
}

test('notebook translation preserves live rows and paired batches while explicit replay restores the trial',async()=>{
  const {api,ids,record,language,evidence,replay}=notebookLab();
  const stream=api.window.occStream;
  let invalidations=0;
  stream.invalidate=()=>{invalidations++;};
  async function translate(){
    const before=savedSession(api),count=invalidations;
    assert.ok(before.run);
    await language();
    assert.deepEqual(savedSession(api),before);
    assert.equal(invalidations,count);
    assert.equal(ids.band.hidden,false);
  }
  stream.step();
  await translate();
  await translate();
  stream.reset();
  const initial=api.readExperiment();
  record();
  stream.step();
  await translate();
  assert.match(evidence()[0],/杨辉三角.*核对 136 格.*C\(5, 2\) = 10/);
  await translate();
  assert.match(evidence()[0],/Pascal.*136 checked.*C\(5, 2\) = 10/);
  ids.rule.click();
  ids.guess.value=3;
  ids.guess.input();
  record();
  ids.prediction.submit({preventDefault(){}});
  record();
  stream.step();
  ids.jump.click();
  await translate();
  assert.match(evidence()[1],/规则 90.*x = -1.*待核验/);
  assert.match(evidence()[2],/规则 90.*预测 3 个奇数.*实测 2/);
  for(const trial of example.trials){
    api.restoreExperiment(trial);
    record();
  }
  ids.compareChaos.click();
  stream.step();
  stream.step();
  stream.seek(1n);
  await translate();
  const english=evidence();
  assert.match(english[1],/Rule 90.*Unchecked/);
  assert.match(english[2],/Rule 90.*Observed 2/);
  assert.match(english[3],/Chaos game.*Seed 31415.*35%.*78 \/ 256/);
  assert.match(english[4],/50%.*0 \/ 256.*76 \/ 81 visited/);
  assert.match(english[5],/65%.*0 \/ 256/);
  assert.doesNotMatch(english[3]+english[5],/visited/);
  await translate();
  assert.match(evidence()[4],/混沌游戏.*50%.*到访 76 \/ 81/);
  await replay(0);
  assert.equal(stream.history(),null);
  assert.deepEqual(api.readExperiment(),initial);
});

function appearanceLab(){
  const lab=openLab(),{api,ids}=lab;
  const style=api.window.occGrid={visible:true,color:'#76a1b3',opacity:.4,width:2.5,background:'#fefefe',
    primary:'#162032',secondary:'#814578',accent:'#ffdf54',shape:'diamond'};
  const traces={};
  for(const id of ['left','right','strip','twin']){
    const log=traces[id]=[];
    const ctx={...ids[id].getContext(),globalAlpha:1};
    let path='',dash='';
    Object.assign(ctx,{
      save(){},clip(){},restore(){},
      beginPath(){path='';},moveTo(){path+='M';},lineTo(){path+='L';},closePath(){path+='Z';},
      roundRect(){path+='R';},quadraticCurveTo(){path+='Q';},
      arc(){path+='O';},setLineDash(parts){dash=parts.join(',');},
      stroke(){log.push({stroke:this.strokeStyle,alpha:this.globalAlpha,width:this.lineWidth,dash});},
      fill(){log.push({fill:this.fillStyle,path});},
      fillRect(...rect){log.push({fill:this.fillStyle,rect});},
      fillText(value){log.push({text:this.fillStyle,value});}
    });
    ids[id].getContext=()=>ctx;
  }
  const {occAppearance,occStream,occPresets}=api.window;
  const order=()=>Array.from(occAppearance.canvases(),canvas=>canvas.id);
  function redraw(){
    const before=savedSession(api);
    for(const log of Object.values(traces))log.length=0;
    occAppearance.redraw();
    assert.deepEqual(savedSession(api),before);
  }
  return {...lab,style,traces,order,redraw,occStream,occPresets};
}

test('custom triangular grids, adaptive label contrast and canvas backgrounds stay out of print',()=>{
  const {api,style,traces:{left,right},order,redraw}=appearanceLab();
  api.window.occPresets.pascal();
  redraw();
  assert.deepEqual(order(),['left','right']);
  for(const log of [left,right]){
    assert.deepEqual(log[0],{fill:style.background,rect:[0,0,320,240]});
    assert.ok(log.some(c=>c.stroke===style.color&&c.alpha===.4&&c.width===2.5));
    assert.equal(log.at(-1).stroke,style.accent);
  }
  assert.ok(left.some(c=>c.fill===style.secondary&&c.path==='MLLZ'));
  assert.ok(right.some(c=>c.fill===style.primary&&c.path==='O'));
  assert.ok(right.some(c=>c.text==='#ffffff'));
  assert.ok(right.some(c=>c.text==='#000000'));
  style.background='#e5e5d8';
  redraw();
  assert.ok(right.filter(c=>c.path==='O').every(c=>c.fill!==style.background));
  style.visible=false;
  style.background='#121232';
  redraw();
  assert.equal(left[0].fill,style.background);
  assert.ok([...left,...right].every(c=>c.stroke!==style.color));
  right.length=0;
  api.window.beforeprint();
  assert.equal(right.at(-1).stroke,'#ad3723');
  assert.ok(right.every(c=>c.fill!==style.background));
  api.window.afterprint();
  assert.equal(right.at(-1).stroke,style.accent);
  api.document.documentElement.classList.contains=()=>false;
  redraw();
  assert.equal(right.at(-1).stroke,'#ad3723');
});

test('cell shapes apply to Rule 90 and rolling parity views without changing a large review position',()=>{
  const {ids,style,traces,order,redraw,occPresets,occStream}=appearanceLab();
  occPresets.rule();
  redraw();
  assert.ok(traces.right.some(c=>c.fill===style.primary&&c.path==='MLLLZ'));
  for(const mode of ['rule','pascal']){
    occPresets[mode]();
    occStream.step();
    ids.jump.click();
    occStream.step();
    occStream.seek((1n<<60n)-1n);
    assert.deepEqual(order(),['strip']);
    for(const shape of ['circle','diamond','square']){
      style.shape=shape;
      redraw();
      const cells=traces.strip.filter(c=>c.fill===style.primary||c.fill===style.accent);
      assert.ok(cells.some(c=>c.fill===style.accent));
      assert.ok(cells.some(c=>c.fill===style.primary));
      assert.ok(cells.every(c=>shape==='square'?c.rect:c.path===(shape==='diamond'?'MLLLZ':'O')));
      assert.ok(traces.strip.some(c=>c.stroke===style.color));
    }
  }
  occStream.reset();
  assert.deepEqual(order(),['left','right']);
});

test('paired and single chaos exports keep point coordinates and the center guide when hiding the grid',()=>{
  const {api,ids,style,traces,order,redraw,occPresets,occStream}=appearanceLab();
  occPresets.chaos();
  redraw();
  assert.ok(traces.right.some(c=>c.stroke===style.color));
  assert.equal(traces.right.filter(c=>c.rect&&c.fill===style.primary).length,256);
  api.window.occChallenge.start(()=>occStream.step());
  occStream.step();
  occStream.seek(1n);
  redraw();
  assert.deepEqual(order(),['strip','twin']);
  const points=log=>log.filter(c=>c.rect).slice(1);
  const pair=[traces.strip,traces.twin].map(points);
  assert.notDeepEqual(pair[0],pair[1]);
  for(const cells of pair){
    assert.equal(cells.filter(c=>c.fill===style.primary).length,256);
    assert.equal(cells.filter(c=>c.fill===style.accent).length,256);
  }
  style.visible=false;
  style.shape='circle';
  redraw();
  for(const [i,log] of [traces.strip,traces.twin].entries()){
    assert.deepEqual(points(log),pair[i]);
    assert.ok(log.every(c=>c.stroke!==style.color));
    assert.ok(log.some(c=>c.stroke===style.secondary&&c.dash==='4,4'));
  }
  ids.compareBatch.click();
  assert.deepEqual(order(),['strip']);
  assert.equal(occStream.history().max,2n);
  ids.strip.clientWidth=0;
  assert.deepEqual(order(),[]);
});

function temporalLab(){
  const lab=appearanceLab();
  Object.assign(lab.style,{shape:'square',temporal:true,
    colors:['#17302a','#ec8640','#0a1857','#811760','#c1e321','#6aeef4']});
  return lab;
}

test('both triangles and their scrolling views use absolute row colors, including at BigInt positions',()=>{
  const {api,ids,traces,style,redraw,occStream,occPresets}=temporalLab();
  const colors=style.colors;
  for(const mode of ['pascal','rule']){
    occPresets[mode]();
    redraw();
    const expected=Array.from({length:8},(_,i)=>Array(Number(model.rowPopulation(BigInt(i)))).fill(colors[i%6])).flat();
    for(const log of [traces.left,traces.right]){
      assert.deepEqual(log.map(c=>c.fill).filter(color=>colors.includes(color)),expected);
      assert.equal(log.at(-1).stroke,style.accent);
    }
    assert.deepEqual(traces.right.filter(c=>c.value==='1').map(c=>c.text),expected.map(api.textColor));
    occStream.step();
    ids.jump.click();
    occStream.step();
    const n=(1n<<60n)-5n;
    occStream.seek(n);
    redraw();
    const rows=new Map();
    for(const {fill,rect} of traces.strip){
      if(!colors.includes(fill))continue;
      if(rows.has(rect[1]))assert.equal(rows.get(rect[1]),fill);
      rows.set(rect[1],fill);
    }
    assert.deepEqual([...rows.values()],Array.from({length:96},(_,i)=>colors[Number((n-95n+BigInt(i))%6n)]));
    assert.equal(ids.bandChange.style.borderInlineStart,'4px solid '+colors[Number(n%6n)]);
    style.temporal=false;
    redraw();
    assert.equal(ids.bandChange.style.borderInlineStart,'');
    assert.equal(traces.strip.at(-1).fill,style.accent);
    style.temporal=true;
  }
});

test('the six batch colors survive partial initial samples, clipping, seeking and palette changes on both clouds',()=>{
  const {api,ids,traces,style,redraw,occStream,occPresets}=temporalLab();
  occPresets.chaos();
  ids.samples.value=32;
  ids.samples.input();
  ids.compareChaos.click();
  function check(current){
    redraw();
    const active=style.colors[current%6];
    for(const key of ['bandChange','changeB'])assert.equal(ids[key].style.borderInlineStart,'4px solid '+active);
    for(const log of [traces.strip,traces.twin]){
      const samples=log.filter(c=>c.rect).slice(1);
      const total=32+256*current;
      assert.equal(samples.length,Math.min(total,32768));
      for(let j=0;j<samples.length;j++){
        const index=total-samples.length+j;
        const batch=index<32?0:1+Math.floor((index-32)/256);
        assert.equal(samples[j].fill,style.colors[batch%6]);
      }
    }
  }
  check(0);
  for(let i=0;i<8;i++)occStream.step();
  check(8);
  occStream.seek(3n);
  check(3);
  style.colors[3]='#afe192';
  check(3);
  const settings=api.readExperiment();
  const tracks=model.syncedChaos(settings.seed,settings.ratio,settings.depth,settings.samples);
  for(let i=0;i<138;i++)tracks.step();
  api.window.occSession.restore({settings,run:{...tracks.capture(),paired:true,ratioB:.5}});
  check(138);
  occStream.seek(128n);
  check(128);
  occStream.seek(127n);
  check(127);
  assert.equal(occStream.history().max,138n);
});

test('additional Rule 90 marks preserve the cell count and the chosen row colors',()=>{
  const {style,traces,redraw,occPresets}=temporalLab();
  occPresets.rule();
  for(const [shape,path] of [['round','R'],['ink','MQQQQ'],['brush','MLLLLLZ'],['dash',null]]){
    style.shape=shape;
    redraw();
    const cells=traces.right.filter(c=>style.colors.includes(c.fill));
    assert.equal(cells.length,27);
    assert.ok(cells.every(c=>path?c.path===path:c.rect[2]>c.rect[3]));
  }
});

test('static sessions preserve checked predictions and row sessions restore exact decimal cursors',()=>{
  const {api,ids}=openLab();
  const {occStream,occSession,occPresets}=api.window;
  ids.guess.value=2;
  ids.prediction.submit({preventDefault(){}});
  const initial=savedSession(api);
  assert.equal(initial.settings.checked,true);
  assert.equal(initial.run,null);
  for(const mode of ['rule','pascal']){
    occPresets[mode]();
    occStream.step();
    ids.jump.click();
    occStream.step();
    const limit=1n<<60n;
    occStream.seek(limit-2n);
    const before=ids.rowCount.textContent;
    const file=savedSession(api);
    assert.deepEqual(file.run,{current:String(limit-2n),max:String(limit)});
    occSession.restore(initial);
    assert.equal(occStream.history(),null);
    assert.equal(ids.band.hidden,true);
    assert.deepEqual(savedSession(api),initial);
    occSession.restore(file);
    assert.equal(ids.rowCount.textContent,before);
    assert.equal(occStream.history().max,limit);
    assert.deepEqual(savedSession(api),file);
    occStream.step();
    assert.equal(occStream.history().current,limit-1n);
    occStream.seek(0n);
    assert.deepEqual(savedSession(api).run,{current:'0',max:String(limit)});
    occStream.seek(limit);
    occStream.step();
    assert.equal(occStream.history().max,limit+1n);
    file.run.current=file.run.max='9'.repeat(100);
    occSession.restore(file);
    assert.deepEqual(savedSession(api),file);
    occStream.step();
    assert.equal(occStream.history().max,10n**100n);
    assert.throws(()=>occSession.capture(),/Sierpinski index/);
  }
});

test('paired and single sessions keep the selected ratio, trend, future batches and initial view',()=>{
  const origin=openLab(),copy=openLab();
  const {occPresets,occStream}=origin.api.window;
  const restored=copy.api.window.occStream;
  const readings=({ids})=>['rowCount','bandChange','countB','changeB','pairGap'].map(id=>ids[id].textContent)
    .concat(ids.trendA.d,ids.trendB.d,ids.ratioB.value,ids.band['data-pair']);
  occPresets.chaos();
  origin.ids.compareChaos.click();
  const first=savedSession(origin.api);
  origin.ids.ratioB.value=.65;
  origin.ids.ratioB.input();
  for(let i=0;i<20;i++)occStream.step();
  occStream.seek(8n);
  const pair=savedSession(origin.api);
  copy.api.window.occSession.restore(pair);
  assert.deepEqual(readings(copy),readings(origin));
  assert.deepEqual(savedSession(copy.api),pair);
  origin.ids.compareBatch.click();
  const single=savedSession(origin.api);
  copy.api.window.occSession.restore(single);
  assert.deepEqual(savedSession(copy.api),single);
  assert.equal(copy.ids.band['data-pair'],'false');
  for(const lab of [origin,copy])lab.ids.compareBatch.click();
  assert.equal(copy.ids.ratioB.value,'0.65');
  assert.equal(restored.history().max,20n);
  for(let i=0;i<14;i++){
    restored.step();
    occStream.step();
    assert.deepEqual(readings(copy),readings(origin));
  }
  assert.equal(restored.history().max,22n);
  copy.api.window.occSession.restore(first);
  assert.equal(restored.history().max,0n);
  assert.match(copy.ids.rowCount.textContent,/78 \/ 256/);
  assert.deepEqual(savedSession(copy.api),first);
});

test('invalid session data fails before changing the running lab or its review cursor',()=>{
  const {api,ids}=openLab();
  const {occSession,occStream,occPresets}=api.window;
  occPresets.rule();
  occStream.step();
  occStream.seek(3n);
  const active=savedSession(api),label=ids.rowCount.textContent;
  const settings={...example.current,samples:256,ratio:.35};
  const tracks=model.syncedChaos(settings.seed,settings.ratio,settings.depth,settings.samples);
  for(let n=0;n<384;n++)tracks.step();
  const saved={settings,run:{...tracks.capture(),paired:true,ratioB:.5}};
  let invalidations=0;
  occStream.invalidate=()=>{invalidations++;};
  for(const run of [{current:'01'}, {max:'1'.repeat(101)}, {current:'-1'}, {current:'9'}, {max:'7'}, {max:8}]){
    assert.throws(()=>occSession.restore({...active,run:{...active.run,...run}}),/Sierpinski/);
  }
  for(const mutate of [
    file=>{file.extra=1;},file=>{file.settings.samples=30;},file=>{file.settings.seed++;},
    file=>{file.run.current='255';},file=>{file.run.paired=0;},file=>{file.run.ratioB=.4;},
    file=>{file.run.anchor=null;},file=>{file.run.anchor[1]='0'.repeat(81);},
    file=>{file.run.anchor[2]=.01;},file=>{file.run.anchor[4]='500000';},
    file=>{file.run.anchor[4]=String(Number(file.run.anchor[4])+1);},
    file=>{file.run.tail[2]=.01;},file=>{file.run.tail.pop();},
    file=>{file.run.max=file.run.current=file.run.tail[0]='9'.repeat(100);},
    file=>{file.run.anchor[10]=file.run.tail[10]='1';}
  ]){
    const file=structuredClone(saved);
    mutate(file);
    assert.throws(()=>occSession.restore(file),/Sierpinski/);
    assert.deepEqual(savedSession(api),active);
    assert.equal(ids.rowCount.textContent,label);
  }
  assert.equal(invalidations,0);
  occStream.step();
  assert.equal(occStream.history().current,4n);
});

test('the center challenge compares both canvases and switches ratios during review without changing the run',()=>{
  const {api,ids,refresh}=openLab();
  const {occStream:stream,occChallenge}=api.window;
  const draws={strip:[],twin:[]};
  for(const key of Object.keys(draws)){
    const ctx=ids[key].getContext();
    ids[key].getContext=()=>({...ctx,fillRect:(x,y)=>draws[key].push([x,y])});
  }
  occChallenge.start(()=>stream.step());
  const setup=api.readSetup();
  assert.deepEqual([setup.seed,setup.samples,setup.ratio],[31415,256,.35]);
  assert.equal(ids.band['data-pair'],'true');
  assert.equal(ids.compareBatch['aria-pressed'],'true');
  assert.equal(ids.ratioB.value,'0.5');
  assert.equal(draws.strip.length,512);
  assert.equal(draws.twin.length,512);
  assert.notDeepEqual(draws.strip,draws.twin);
  assert.match(ids.rowCount.textContent,/152 \/ 512/);
  assert.match(ids.countB.textContent,/0 \/ 512/);
  assert.match(ids.pairGap.textContent,/\+152$/);
  assert.match(ids.historyA['aria-label'],/28\.9%/);
  assert.match(ids.historyB['aria-label'],/ 0%/);
  const first=ids.trendA.d;
  stream.step();
  const latest=ids.trendA.d;
  assert.notEqual(first,latest);
  stream.seek(1n);
  assert.equal(ids.trendA.d,first);
  ids.ratioB.value=.35;
  ids.ratioB.input();
  assert.equal(ids.trendB.d,first);
  assert.equal(ids.countB.textContent,ids.rowCount.textContent);
  assert.match(ids.pairGap.textContent,/\s0$/);
  ids.ratioB.value=.65;
  ids.ratioB.input();
  assert.match(ids.twin['aria-label'],/65%/);
  ids.compareBatch.click();
  const stops=draws.twin.length;
  refresh();
  assert.equal(draws.twin.length,stops);
  assert.equal(ids.band['data-pair'],'false');
  ids.compareBatch.click();
  assert.equal(ids.ratioB.value,'0.65');
  assert.equal(stream.history().current,1n);
  assert.equal(stream.history().max,2n);
  stream.step();
  assert.equal(ids.trendA.d,latest);
  ids.lang.click();
  assert.match(ids.runTitle.textContent,/相同顶点序列/);
  assert.match(ids.bandRange.textContent,/近 2 批/);
  assert.deepEqual(api.readSetup(),setup);
  api.restoreSetup(setup);
  assert.equal(stream.history(),null);
  stream.step();
  assert.equal(ids.band['data-pair'],'false');
});

test('a comparison can start at the initial sample without appending a batch',()=>{
  const {api,ids}=openLab();
  const {occPresets,occStream:stream}=api.window;
  occPresets.midpoint();
  ids.compareChaos.click();
  assert.equal(stream.history().current,0n);
  assert.equal(stream.history().max,0n);
  assert.equal(ids.ratioB.value,'0.35');
  assert.equal(ids.trendA.d,'');
  assert.match(ids.countB.textContent,/78 \/ 256/);
  assert.match(ids.pairGap.textContent,/-78$/);
  stream.step();
  assert.match(ids.changeB.textContent,/74 \/ 256/);
  occPresets.rule();
  stream.step();
  assert.equal(ids.compareBatch.hidden,true);
  assert.equal(ids.band['data-pair'],'false');
  assert.match(ids.rowCount.textContent,/Time 8/);
});

test('chaos presets share a seed, show separate batch and cumulative shares, and rewind to the initial sample',()=>{
  const {api,ids,refresh}=openLab();
  const {occStream:stream,occPresets}=api.window;
  assert.deepEqual(Object.keys(occPresets).sort(),['chaos','midpoint','pascal','rule']);
  occPresets.chaos();
  const config=api.readSetup();
  assert.equal(stream.history(),null);
  stream.step();
  assert.equal(stream.history().unit[1],'Batch');
  assert.match(ids.rowCount.textContent,/152 \/ 512 \(29\.7%\)/);
  assert.match(ids.bandChange.textContent,/74 \/ 256 \(28\.9%\)/);
  const first=ids.rowCount.textContent;
  stream.step();
  const latest=ids.rowCount.textContent;
  stream.seek(0n);
  assert.equal(stream.history().max,2n);
  assert.match(ids.rowCount.textContent,/78 \/ 256/);
  assert.equal(ids.bandChange.textContent,'Initial sample');
  stream.step();
  refresh();
  assert.equal(ids.rowCount.textContent,first);
  ids.lang.click();
  assert.match(ids.bandChange.textContent,/本批落入中央 74/);
  ids.lang.click();
  stream.seek(2n);
  assert.equal(ids.rowCount.textContent,latest);
  assert.deepEqual(api.readSetup(),config);
  occPresets.midpoint();
  assert.equal(stream.history(),null);
  assert.deepEqual({...api.readSetup()},{...config,ratio:.5});
  stream.step();
  assert.match(ids.rowCount.textContent,/0 \/ 512 \(0%\)/);
  assert.match(ids.bandChange.textContent,/0 \/ 256 \(0%\)/);
  ids.closeBand.click();
  assert.equal(stream.history(),null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {attachNotebook} from './record-display.mjs';
import { readFileSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';

const page = readFileSync(new URL('../noise-lab.html', import.meta.url), 'utf8');
const scripts = [...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const model = page.match(/<script id="noise-model">([\s\S]*?)<\/script>/)[1];
const noise = runInNewContext(model + '\nNoise');
const plain = value => JSON.parse(JSON.stringify(value));

test('streaming counts agree with full batches across seed wraparound without storing the runs',()=>{
  for(const scale of [1,4,8]){
    const step=noise.seriesFrom(999942,scale);
    const result=noise.repeat(999943,scale,100);
    let last;
    for(const row of result.runs){
      last=step();
      assert.equal(last.seed,row.seed);
      assert.equal(last.pair.A.count,row.a);
      assert.equal(last.pair.B.count,row.b);
      assert.equal(last.pair.winner,row.winner);
    }
    assert.equal(last.aMean,result.aMean);
    assert.equal(last.bMean,result.bMean);
    assert.equal(last.higherA,BigInt(result.aWins));
    assert.equal(last.higherB,BigInt(result.bWins));
    assert.equal(last.ties,BigInt(result.ties));
    assert.equal(step().seed,43);
  }
});

test('boundaries and batches work without a guess and the running series survives notebook translation',async()=>{
  let demo=false;
  const ctx={};
  for(const name of ['arc','beginPath','closePath','fill','fillRect','fillText','lineTo','moveTo','scale','setLineDash','stroke','strokeRect'])ctx[name]=()=>{};
  const node=()=>({
    addEventListener(name,fn){this[name]=fn},setAttribute(name,value){this[name]=value},
    replaceChildren(...children){this.children=children},getContext:()=>ctx,clientWidth:480,clientHeight:400
  });
  const ids=Object.fromEntries([...page.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,node()]));
  const window=node();
  const document={
    documentElement:{classList:{contains:()=>demo}},getElementById:id=>ids[id],querySelectorAll:()=>[],createElement:node
  };
  const app={document,window,location:{hash:'',search:'?lang=en'},URLSearchParams};
  runInNewContext(model+'\n'+scripts[1][2],app);
  const initial=app.readExperiment();
  assert.ok(ids.showEdges.disabled&&ids.runBatch.disabled);
  demo=true;
  window.resize();
  assert.equal(ids.showEdges.disabled,false);
  assert.equal(ids.runBatch.disabled,false);
  assert.match(ids.resultA.children[1].textContent,/29 \/ 218/);
  ids.showEdges.click();
  ids.runBatch.click();
  assert.equal(ids.showEdges['aria-pressed'],'true');
  assert.equal(ids.csv.disabled,false);
  assert.match(ids.summary.textContent,/28\.63.*109\.17/);
  assert.deepEqual(app.readExperiment(),initial);
  const stream=window.occStream;
  const book=attachNotebook('noise',app);
  book.record();
  stream.start();
  stream.step();
  await book.checkTranslation(/种子 2026.*待核对/);
  window.occAppearance.redraw();
  assert.equal(app.readExperiment().seed,initial.seed+1);
  assert.equal(app.readExperiment().checked,false);
  assert.equal(ids.stats.hidden,true);
  assert.equal(ids.showEdges['aria-pressed'],'true');
  assert.match(ids.rolling.textContent,/Running mean/);
  stream.reset();
  assert.deepEqual(app.readExperiment(),initial);
  assert.equal(ids.showEdges['aria-pressed'],'true');
  assert.equal(ids.stats.hidden,false);
  ids.boardB.getBoundingClientRect=()=>({left:15,top:5,width:480,height:400});
  ids.boardB.pointermove({isPrimary:true,buttons:1,clientX:25,clientY:55});
  assert.equal(app.readExperiment().cell,12);
  assert.equal(ids.where.textContent,'Row 2, column 1');
  ids.boardB.pointermove({isPrimary:true,buttons:0,clientX:175,clientY:255});
  assert.equal(app.readExperiment().cell,12);
  ids.nextSeed.click();
  assert.equal(ids.showEdges['aria-pressed'],'true');
  assert.equal(ids.stats.hidden,true);
  ids.reset.click();
  demo=false;
  window.resize();
  assert.ok(ids.showEdges.disabled&&ids.runBatch.disabled&&ids.csv.disabled);
  assert.equal(ids.stats.hidden,true);
  assert.equal(ids.resultA.children[0].textContent,'Predict first');
  assert.deepEqual(app.readExperiment(),initial);
});

test('the offline page includes the bilingual classroom links and notebook', () => {
  new Script(scripts.map(match => match[2]).join('\n'));
  assert.equal(scripts[0][2], model);
  assert.match(page, /<script src="records\.js" data-lab="noise"><\/script>/);
  assert.match(page, /<div id="record"><\/div>/);
  for (const path of ['index.html', 'index.html#note/noise', 'index.html#teach/noise', 'index.html#concepts/noise']) {
    assert.ok(page.includes('href="' + path + '"'));
  }
  assert.doesNotMatch(page, /https?:\/\/|@import|\bfetch\s*\(/i);
});

test('each shared side is counted once, with no diagonal or wraparound neighbours', () => {
  assert.deepEqual([noise.cols, noise.rows, noise.size, noise.total], [12, 10, 120, 218]);
  assert.deepEqual([...noise.neighbours(0)], [1, 12]);
  assert.deepEqual([...noise.neighbours(11)], [23, 10]);
  assert.deepEqual([...noise.neighbours(119)], [107, 118]);
  const stripes = Uint8Array.from({ length: 120 }, (_, i) => Math.floor(i / 12) % 2);
  const checker = stripes.map((v, i) => v ^ (i % 2));
  assert.equal(noise.measure(new Uint8Array(120)).count, 0);
  assert.equal(noise.measure(stripes).count, 108);
  const all = noise.measure(checker);
  assert.deepEqual([all.horizontal, all.vertical, all.count, all.rate], [110, 108, 218, 1]);
  assert.equal(noise.expected, 60 / 119);
});

test('interpolation uses the same lattice values and exact median ties keep the batch balanced', () => {
  const fine = noise.field(2026, 1);
  const coarse = noise.field(2026, 2);
  assert.equal(fine[0], coarse[0]);
  assert.equal(fine[13], coarse[26]);
  const average = (fine[0] + fine[1] + fine[12] + fine[13]) / 4;
  assert.ok(Math.abs(coarse[13] - average) < 1e-12);
  const ties = noise.splitAtMedian(Array(120).fill(0.25));
  assert.deepEqual([...ties], [...Array(60).fill(0), ...Array(60).fill(1)]);
});

test('scale only changes A, both boards use the same quantities and local evidence sums to twice the global count', () => {
  for (const seed of [0, 1, 2, 6, 2026, 999999]) {
    const reference = noise.experiment(seed, 1);
    for (let scale = 1; scale <= 8; scale++) {
      const { A, B } = noise.experiment(seed, scale);
      assert.deepEqual(B.tiles, reference.B.tiles);
      for (const board of [A, B]) {
        assert.equal(board.tiles.filter(v => v === 0).length, 60);
        assert.equal(board.tiles.filter(v => v === 1).length, 60);
        const local = board.tiles.reduce((sum, v, i) =>
          sum + noise.neighbours(i).filter(j => v !== board.tiles[j]).length, 0);
        assert.equal(local, 2 * board.count);
        assert.equal(board.rate, board.count / 218);
      }
    }
  }
});

test('lesson baseline, tie, reversal and non-monotone scale change reproduce', () => {
  const cases = [
    [2026, 4, 29, 112, 'B'], [2026, 1, 101, 112, 'B'],
    [2, 1, 118, 92, 'A'], [6, 1, 111, 111, 'tie'],
    [6, 5, 20, 111, 'B'], [6, 6, 24, 111, 'B']
  ];
  for (const [seed, scale, a, b, winner] of cases) {
    const pair = noise.experiment(seed, scale);
    assert.deepEqual([pair.A.count, pair.B.count, pair.winner], [a, b, winner]);
  }
  const { A, B } = noise.experiment(6, 1);
  assert.deepEqual([A.horizontal, A.vertical, B.horizontal, B.vertical], [61, 50, 60, 51]);
});

test('series statistics and numeric CSV correspond exactly, including seed wraparound', () => {
  const series = noise.repeat(2026, 4, 30);
  assert.deepEqual([series.aWins, series.bWins, series.ties], [0, 30, 0]);
  assert.equal(series.aMean.toFixed(2), '28.63');
  assert.equal(series.bMean.toFixed(2), '109.17');
  const lines = noise.csv(999999, 1, 100).trim().split('\r\n');
  assert.equal(lines.length, 101);
  assert.equal(lines[0].split(',').length, 14);
  lines.slice(1).forEach((line, i) => {
    assert.match(line, /^\d+(?:,\d+(?:\.\d+)?){13}$/);
    const seed = (999999 + i) % 1000000;
    const { A, B } = noise.experiment(seed, 1);
    assert.deepEqual(line.split(',').map(Number), [
      seed, 1, 12, 10, 60, 218, A.count, B.count, Number(A.rate.toFixed(8)), Number(B.rate.toFixed(8)),
      A.horizontal, A.vertical, B.horizontal, B.vertical
    ]);
  });
  for (const input of ['=CMD()', '+5', '-10', '@A1', '1,2', '0\r\n0', 1.5, NaN, Infinity, null]) {
    assert.throws(() => noise.csv(input, 1, 30));
    assert.throws(() => noise.csv(1, input, 30));
    assert.throws(() => noise.csv(1, 4, input));
  }
});

function noiseApp(english=false) {
  const source = scripts[1][2];
  const hooks = source.slice(source.indexOf('function validateExperiment'), source.indexOf('function translate'));
  return runInNewContext(model + '\n' + [
    'let state, pair, series, calls=0;',
    'const $=()=>{calls++;return {}}, render=()=>{calls++};',
    'const total=Noise.total, t=(zh,en)=>english?en:zh, pct=value=>(value*100).toFixed(1)+"%";',
    hooks,
    '({readExperiment, restoreExperiment, validateExperiment, experimentEvidence, calls:()=>calls})'
  ].join('\n'),{english});
}

test('trial links start blind, then distinguish direction counts, one run and a batch', () => {
  const baseline=plain(noise.initial);
  for(const hash of ['', '#trial-06', '#trial-2&checked=true', '#trial-6/', '#trial-twice', '#__proto__']){
    assert.deepEqual(plain(noise.preset(hash)),baseline);
  }
  for(const [seed,counts,wins,sums] of [
    [6,[61,50,111,60,51,111],[15,12,3],[3313,3295]],
    [2,[63,55,118,48,44,92],[17,10,3],[3340,3237]]
  ]){
    const state=noise.preset('#trial-'+seed);
    assert.deepEqual(plain(state),{...baseline,seed,scale:1,trials:30,prediction:'',checked:false,edges:false,batch:false});
    const {A,B}=noise.experiment(state.seed,state.scale);
    assert.deepEqual([A.horizontal,A.vertical,A.count,B.horizontal,B.vertical,B.count],counts);
    const series=noise.repeat(state.seed,state.scale,state.trials);
    assert.deepEqual([series.aWins,series.bWins,series.ties],wins);
    assert.deepEqual([series.aMean,series.bMean],sums.map(n=>n/30));
    for(const english of [false,true]){
      const api=noiseApp(english);
      api.restoreExperiment(state);
      assert.equal(api.experimentEvidence(),english?'Seed '+seed+' · scale 1 · Pending':'种子 '+seed+' · 尺度 1 格 · 待核对');
      const trial={...state,prediction:'A',checked:true};
      api.restoreExperiment(trial);
      const single=api.experimentEvidence();
      for(const board of [A,B]){
        assert.ok(single.includes((english?'across ':'左右 ')+board.horizontal));
        assert.ok(single.includes((english?'down ':'上下 ')+board.vertical));
      }
      assert.doesNotMatch(single,/mean|均值/);
      api.restoreExperiment({...trial,batch:true});
      const batch=api.experimentEvidence();
      assert.ok(batch.startsWith(single));
      assert.ok(batch.endsWith(wins.join('/')));
      for(const sum of sums)assert.ok(batch.includes((sum/30).toFixed(2)));
      api.restoreExperiment(noise.initial);
      assert.deepEqual(plain(api.readExperiment()),baseline);
    }
  }
});

test('restoring a bad record throws before touching state or any control', () => {
  const api=noiseApp();
  api.restoreExperiment({ ...plain(noise.initial), prediction: 'A' });
  assert.equal(api.experimentEvidence(), '种子 2026 · 尺度 4 格 · 待核对 · 预测 A');
  const control = { ...plain(noise.initial), prediction: 'B', checked: true, edges: true, batch: true };
  api.restoreExperiment(control);
  assert.deepEqual(plain(api.readExperiment()), control);
  assert.match(api.experimentEvidence(), /2026.*4.*29\/218.*112\/218.*28\.63.*109\.17/);
  const calls = api.calls();
  const corrupt = [
    null, [], {}, { ...control, extra: 0 }, { ...control, version: 'occ-noise-2' },
    { ...control, checked: false }, { ...control, cell: 120 }, { ...control, scale: 0 },
    { ...control, seed: '4' }, { ...control, seed: 1000000 }, { ...control, scale: 4.5 },
    { ...control, checked: 1 }, { ...control, prediction: '' }, { ...control, prediction: 'C' },
    { ...control, batch: 1 }, { ...control, trials: 9999 }, { ...control, edges: 'false' }
  ];
  for (const value of corrupt) {
    assert.throws(() => api.validateExperiment(value));
    assert.throws(() => api.restoreExperiment(value));
    assert.deepEqual(plain(api.readExperiment()), control);
    assert.equal(api.calls(), calls);
  }
  const snapshot = api.readExperiment();
  snapshot.seed = 0;
  assert.equal(api.readExperiment().seed, 2026);
});

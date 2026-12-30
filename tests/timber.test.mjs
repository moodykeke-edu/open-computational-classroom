import assert from 'node:assert/strict';
import {attachNotebook} from './record-display.mjs';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Script, runInNewContext } from 'node:vm';

const page = readFileSync(new URL('../timber-lab.html', import.meta.url), 'utf8');
const scripts = [...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const model = runInNewContext(scripts[0][2] + '\n({initialTimber, timberChallenge, validateExperiment, ' +
  'cutPoint, sectionPoint, projectPoint, measurePoint, pith, renderPixels, timberSweep})', {Math,Uint8ClampedArray});
const {initialTimber, timberChallenge, validateExperiment, cutPoint, sectionPoint,
  projectPoint, measurePoint, pith, renderPixels} = model;
const views = ['cut','xy','xz','yz'];
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-10, a + ' ≠ ' + b);
const baseline = {...initialTimber(),...timberChallenge,angle:0};

test('the tilt and offset sweep visits every legal cut without jumping and tracks measured band changes',()=>{
  const start={...initialTimber(),angle:0,offset:-30};
  const step=model.timberSweep(start);
  const seen=new Set(['0/-30']);
  let p=start,band=measurePoint(p).band,lo=band,hi=band,changes=0n;
  for(let i=0;i<2*91*61;i++){
    const next=step();
    const q=validateExperiment({...start,angle:next.angle,offset:next.offset});
    assert.equal(Math.abs(q.angle-p.angle)+Math.abs(q.offset-p.offset),1);
    seen.add(q.angle+'/'+q.offset);
    const sample=measurePoint(q).band;
    if(sample!==band)changes++;
    lo=Math.min(lo,sample);
    hi=Math.max(hi,sample);
    assert.deepEqual([next.low,next.high,next.changes],[lo,hi,changes]);
    band=sample;
    p=q;
  }
  assert.equal(seen.size,91*61);
});

test('timber runs as classic scripts with a local notebook and a PNG export', () => {
  assert.match(scripts[0][1], /id="timber-model"/);
  assert.match(scripts.at(-1)[1], /src="records\.js" data-lab="timber"/);
  new Script(scripts.map(match => match[2]).join('\n'));
  assert.doesNotMatch(page, /https?:\/\/|@import|\bfetch\(/i);
  assert.match(page, /canvas\.toBlob\(/);
  assert.match(page, /"image\/png"/);
});

test('the straight-pith challenge rotates the mark through bands 5, 3 and 1', () => {
  assert.deepEqual({...cutPoint(baseline)}, {x:0,y:24,z:0});
  const cross = measurePoint(baseline);
  assert.equal(cross.band,5);
  close(cross.radius,24);
  const tilted = {...baseline,angle:60};
  const p = cutPoint(tilted);
  assert.equal(p.x,0);
  close(p.y,12);
  close(p.z,12*Math.sqrt(3));
  const after = measurePoint(tilted);
  close(after.radius,12);
  assert.equal(after.band,3);
  close(after.fraction,0.4);
  const axial = {...baseline,angle:90};
  assert.deepEqual({...cutPoint(axial)}, {x:0,y:0,z:24});
  assert.equal(measurePoint(axial).band,1);
  assert.equal(measurePoint({...axial,offset:5}).band,2);
});

test('boundary points belong to the outer band even after a rotation', () => {
  const b = {...baseline,u:6,v:8,offset:4};
  assert.deepEqual({...measurePoint(b)}, {radius:10,band:3,fraction:0});
  assert.equal(measurePoint(b,{x:6,y:7.999999,z:4}).band,2);
  assert.equal(measurePoint({...baseline,angle:30,v:0,offset:20}).band,3);
  for (const z of [-30,0,30]) {
    assert.equal(measurePoint({...baseline,u:12,v:5,offset:z}).radius,13);
  }
});

test('the rotated square stays inside the solid and height follows the signed normal offset', () => {
  for (let angle=0; angle<=90; angle++) {
    for (const offset of [-30,0,30]) for (const v of [-40,16,40]) {
      const state = {...initialTimber(),angle,offset,v,u:40};
      const {x,y,z} = cutPoint(state);
      const a = angle*Math.PI/180;
      assert.ok(Math.max(Math.abs(x),Math.abs(y),Math.abs(z)) <= 50 + 1e-12);
      close(z*Math.cos(a)-y*Math.sin(a),offset);
      close(z*Math.sin(a)+y*Math.cos(a),v);
      close(x*x+y*y+z*z,state.u**2+v*v+offset*offset);
    }
  }
});

test('all four sections recover the same point and reading in a curved growth field', () => {
  for (const seed of [0,31415,999999]) for (const angle of [0,37,60,90]) {
    const state = {...initialTimber(),seed,angle,u:-27,v:32,offset:-19};
    const p = cutPoint(state), reading = measurePoint(state,p);
    for (const view of views) {
      const [s,t] = projectPoint(state,view);
      const reconstructed = sectionPoint(state,view,s,t);
      assert.deepEqual(reconstructed,p);
      assert.deepEqual(measurePoint(state,reconstructed),reading);
    }
  }
  const state = initialTimber();
  const a = pith(state,-20), b = pith(state,20);
  assert.notDeepEqual(a,b);
  assert.notEqual(measurePoint(state,{x:6,y:8,z:-20}).band,
    measurePoint(state,{x:6,y:8,z:20}).band);
});

test('raster samples match at a shared off-centre point and the seed replays pixel-for-pixel', () => {
  // A 1 mm grid with centres at half millimetres would miss our integer probe.
  // Use 2 mm pixels instead, so the odd coordinates below are all pixel centres.
  const state = {...initialTimber(),angle:0,u:7,v:-11,offset:3};
  const pixels = views.map(view => {
    const size = view === 'cut' ? 40 : 50;
    const raster = renderPixels(state,view,size);
    assert.deepEqual(renderPixels({...state},view,size),raster);
    assert.notDeepEqual(renderPixels({...state,seed:state.seed+1},view,size),raster);
    assert.equal(raster.length,size*size*4);
    assert.ok(new Set(raster.filter((_,i)=> i%4===0)).size > 20);
    const [s,t] = projectPoint(state,view);
    const i = (size+s-1)/2, j = (size-t-1)/2;
    const index = 4*(i+j*size);
    return raster.slice(index,index+4);
  });
  assert.equal(pixels[0][3],255);
  for (const pixel of pixels) assert.deepEqual(pixel,pixels[0]);
  assert.deepEqual(renderPixels(baseline,'xy',35),renderPixels({...baseline,seed:0},'xy',35));
});

test('records are normalized copies with bounded numeric values and consistent challenge state', () => {
  const good = {...baseline,angle:60,view:'xz',guess:5,checked:true};
  const validated = validateExperiment(JSON.parse(JSON.stringify(good)));
  assert.deepEqual({...validated},good);
  assert.notEqual(validateExperiment(validated),validated);
  assert.equal(validateExperiment({...good,u:-0}).u,0);
  for (const view of views) assert.equal(validateExperiment({...good,view}).view,view);
  for (const invalid of [null, [], 'timber', {}, Object.create(good), {...good,extra:true},
    {...good,version:'occ-texture-1'}, {...good,view:'__proto__'}, {...good,guess:null},
    {...good,guess:'3'}, {...good,guess:2}, {...good,checked:1}, {...good,angle:59}])
    assert.throws(() => validateExperiment(invalid),/Invalid timber/);
  const fresh = initialTimber();
  for (const [key,min,max] of [['angle',0,90],['offset',-30,30],['u',-40,40],['v',-40,40],
    ['spacing',2,10],['bend',0,10],['seed',0,999999]]) {
    for (const n of [min,max]) assert.equal(validateExperiment({...fresh,[key]:n})[key],n);
    for (const n of [min-1,max+1,min+0.5,Infinity,NaN,String(max),undefined,null,false])
      assert.throws(() => validateExperiment({...fresh,[key]:n}),/Invalid timber/);
  }
});

test('notebook replay, language changes and invalid imports preserve the live experiment', async () => {
  // Use the actual two scripts and the page's own IDs. No canvas draw is needed for measurements.
  const ids = Object.fromEntries([...page.matchAll(/\bid="([^"]+)"/g)].map(([,id]) =>
    [id,{style:{},setAttribute(name,value) { this[name] = String(value); }}]));
  const guesses = [...page.matchAll(/data-guess="(\d+)"/g)].map(([,guess]) => ({
    dataset:{guess},setAttribute(name,value) { this[name] = String(value); }
  }));
  const context = {
    document:{
      documentElement:{},
      getElementById: id => ids[id],
      querySelectorAll: selector => selector === '[data-guess]' ? guesses : []
    },
    location:{search:'?lang=en',hash:'#cut-90'}, window:{addEventListener() {}}, URLSearchParams,
    requestAnimationFrame: () => 1
  };
  runInNewContext(scripts[0][2]+'\n'+scripts[1][2],context);
  const {readExperiment, restoreExperiment, experimentEvidence} = context;
  assert.equal(ids.home.href,'index.html?lang=en');
  assert.equal(ids.sheet.href,'index.html?lang=en#teach/timber');
  assert.equal(readExperiment().angle,90);
  assert.equal(ids.band.textContent,'Band 1');
  ids.baseline.onclick();
  assert.equal(ids.band.textContent,'Band 5');
  assert.equal(ids.check.disabled,true);
  guesses.find(button => button.dataset.guess === '3').onclick();
  assert.equal(ids.check.disabled,false);
  ids.check.onclick();
  const recorded = readExperiment();
  assert.equal(recorded.checked,true);
  assert.equal(recorded.guess,3);
  assert.match(experimentEvidence(),/Seed 31415.*Band 3/);
  assert.doesNotMatch(experimentEvidence(),/[\r\n]/);
  ids.lang.onclick();
  assert.deepEqual(readExperiment(),recorded);
  assert.equal(ids.home.href,'index.html');
  assert.equal(ids.concept.href,'index.html#concepts/section3d');
  assert.match(experimentEvidence(),/种子 31415.*第 3 带/);
  for (const field of ['band','xyBand','xzBand','yzBand']) assert.equal(ids[field].textContent,'第 3 带');
  const evidence = experimentEvidence();
  ids.reset.onclick();
  assert.deepEqual({...readExperiment()},{...initialTimber()});
  restoreExperiment(JSON.parse(JSON.stringify(recorded)));
  assert.equal(experimentEvidence(),evidence);
  const snapshot = JSON.stringify(ids);
  assert.throws(() => restoreExperiment({...recorded,seed:1.5}),/Invalid timber/);
  assert.equal(JSON.stringify(ids),snapshot);
  assert.deepEqual(readExperiment(),recorded);
  const stream=context.window.occStream;
  const book=attachNotebook('timber',context);
  book.record();
  stream.start();
  stream.step();
  await book.checkTranslation(/Seed 31415.*Band 3/);
  assert.equal(readExperiment().angle,61);
  assert.equal(readExperiment().checked,false);
  assert.equal(readExperiment().guess,null);
  assert.match(ids.sweepBands.textContent,/带号范围/);
  stream.reset();
  assert.deepEqual(readExperiment(),recorded);
  assert.equal(ids.sweepBands.textContent,'');
  context.document.documentElement.classList={contains:()=>true};
  ids.cut.setPointerCapture=()=>{};
  ids.cut.getBoundingClientRect=()=>({left:20,top:10,width:400,height:400});
  const pointer={pointerId:5,currentTarget:ids.cut,isPrimary:true,button:0};
  ids.cut.onpointerdown({...pointer,clientX:220,clientY:210});
  assert.deepEqual([readExperiment().u,readExperiment().v],[0,0]);
  ids.cut.onpointermove({...pointer,clientX:520,clientY:110});
  assert.deepEqual([readExperiment().u,readExperiment().v],[40,20]);
  for(const view of ['xyBand','xzBand','yzBand'])assert.equal(ids[view].textContent,ids.band.textContent);
  ids.cut.onpointercancel(pointer);
  ids.cut.onpointermove({...pointer,clientX:220,clientY:210});
  assert.deepEqual([readExperiment().u,readExperiment().v],[40,20]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {attachNotebook} from './record-display.mjs';
import { readFileSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';

const html = readFileSync(new URL('../texture-lab.html', import.meta.url), 'utf8');
const model = html.match(/<script id="texture-model">([\s\S]*?)<\/script>/)[1];
const texture = runInNewContext(model + '\nTexture', {Math, Float32Array, Uint8ClampedArray});
const { W, H, sample, shade, compare, bilinear, restore, initial, center } = texture;
const reference = sample(5843);
const channels = ['color','normal','rough','height','light'];

test('a shared UV scan runs through every legal center and reverses without jumping at edges',()=>{
  const first=texture.scanPath(initial)();
  assert.deepEqual({...first},{zoom:4,u:0.5+1/128,v:0.5});
  for(const zoom of [4,16,64]){
    const start={...initial,zoom,u:.5/zoom,v:.5/zoom};
    const next=texture.scanPath(start);
    const length=(129-128/zoom)**2;
    const seen=new Set([start.u+'/'+start.v]);
    let prev=start;
    for(let i=1;i<=2*length;i++){
      const frame=next();
      assert.equal(frame.zoom,zoom);
      assert.equal(Math.abs(frame.u-prev.u)+Math.abs(frame.v-prev.v),1/128);
      assert.equal(center(frame.u,zoom),frame.u);
      assert.equal(center(frame.v,zoom),frame.v);
      seen.add(frame.u+'/'+frame.v);
      if(i===length-1)assert.equal(seen.size,length);
      if(i===2*(length-1))assert.deepEqual([frame.u,frame.v],[start.u,start.v]);
      prev=frame;
    }
  }
});

test('both inline scripts parse, resources are local, the notebook and PNG export are wired', () => {
  const code = [...html.matchAll(/<script(?: id="texture-model")?>([\s\S]*?)<\/script>/g)];
  assert.equal(code.length, 2);
  new Script(code.map(m => m[1]).join('\n'));
  assert.doesNotMatch(html, /https?:\/\/|@import|\bfetch\(/i);
  assert.match(html, /<script src="records\.js" data-lab="texture">/);
  assert.match(html, /\$\('procedural'\)\.toDataURL\('image\/png'\)/);
  for (const id of ['readExperiment','validateExperiment','restoreExperiment','experimentEvidence']) {
    assert.ok(html.includes('function ' + id + '('));
  }
});

test('UV presentation keeps the measured range through notebook translation and resets to the original frame',async()=>{
  const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>{
    const node={};
    const ctx={putImageData(image){node.data=image.data}};
    for(const op of ['beginPath','rect','fill','strokeRect','moveTo','lineTo','stroke'])ctx[op]=()=>{};
    node.getContext=()=>ctx;
    return [id,node];
  }));
  ids.channel.selectedOptions=[{textContent:'基础色',dataset:{en:'Base color'}}];
  const document={documentElement:{},getElementById:id=>ids[id],
    querySelectorAll:key=>key==='[data-en]'?ids.channel.selectedOptions:[]};
  const app={document,window:{},URLSearchParams,location:{search:'?lang=en'},Math,Float32Array,Uint8ClampedArray,
    ImageData:class{constructor(data){this.data=data}}};
  const source=[...html.matchAll(/<script(?: id="texture-model")?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
  runInNewContext(source,app);
  const stream=app.window.occStream;
  const before=app.readExperiment();
  const book=attachNotebook('texture',app);
  book.record();
  assert.equal(ids.mae.textContent,'0.00');
  stream.start();
  stream.step();
  await book.checkTranslation(/基础色.*平均绝对差 0\.00/);
  const next=app.readExperiment();
  assert.equal(next.zoom,4);
  assert.equal(next.u,before.u+1/128);
  const measured=compare(ids.fixed.data,ids.procedural.data).toFixed(2);
  assert.ok(Number(measured)>0);
  assert.equal(ids.mae.textContent,measured);
  assert.ok(ids.scanRange.textContent.includes(measured+'–'+measured));
  stream.reset();
  assert.deepEqual(app.readExperiment(),before);
  assert.equal(ids.mae.textContent,'0.00');
  assert.equal(ids.scanRange.textContent,'');
  document.documentElement.classList={contains:()=>true};
  ids.fixed.getBoundingClientRect=ids.procedural.getBoundingClientRect=()=>({left:30,top:20,width:800,height:400});
  ids.procedural.setPointerCapture=()=>{};
  const wheel={clientX:50,clientY:220,deltaY:-1,preventDefault(){}};
  ids.fixed.onwheel(wheel);
  assert.deepEqual(app.readExperiment(),before,'ignore the letterbox area');
  ids.fixed.onwheel({...wheel,clientX:580});
  assert.equal(app.readExperiment().zoom,4);
  assert.equal(app.readExperiment().u,.6875,'preserve the UV position under the wheel');
  const drag={isPrimary:true,button:0,pointerId:3,clientX:430,clientY:220};
  ids.procedural.onpointerdown(drag);
  ids.procedural.onpointermove({...drag,clientX:580,clientY:120});
  assert.equal(app.readExperiment().u,.625);
  assert.equal(app.readExperiment().v,.5625);
  ids.procedural.onlostpointercapture(drag);
  ids.procedural.onpointermove(drag);
  assert.equal(app.readExperiment().u,.625,'do not continue panning after release');
  assert.equal(ids.mae.textContent,compare(ids.fixed.data,ids.procedural.data).toFixed(2));
});

test('at 1× each of five freshly sampled channels agrees byte-for-byte with the 8-bit image', () => {
  const repeat = sample(5843,1,.5,.5);
  assert.deepEqual([W,H], [384,256]);
  assert.deepEqual([...texture.channels], channels);
  for (const c of channels) {
    const a = bilinear(shade(reference,c),1,.5,.5);
    const b = shade(repeat,c);
    assert.equal(a.length, 384*256*4);
    assert.deepEqual(a,b);
    assert.equal(compare(a,b), 0);
    for (let i=0; i<b.length; i+=4) {
      assert.equal(b[i+3], 255);
      if (c === 'height' || c === 'rough') {
        assert.equal(b[i], b[i+1]);
        assert.equal(b[i], b[i+2]);
      }
      if (c === 'normal') {
        const length = Math.hypot(b[i]-127.5,b[i+1]-127.5,b[i+2]-127.5);
        assert.ok(Math.abs(length-127.5) < .87 && b[i+2] >= 128);
      }
    }
  }
});

test('bilinear sampling mixes all four texels around a pixel center and clamps the two boundaries', () => {
  const image = new Uint8ClampedArray(W*H*4);
  const pixel = (x,y) => (x+y*W)*4;
  const x = W/2, y = H/2;
  image[pixel(x-1,y-1)] = 16;
  image[pixel(x,y-1)] = 48;
  image[pixel(x-1,y)] = 80;
  image[pixel(x,y)] = 112;
  // The upper-left pixel of the central quartet has fractions (3/8,3/8) at 4×.
  const result = bilinear(image,4,.5,.5);
  assert.equal(result[pixel(x-1,y-1)], 52);
  assert.equal(result[pixel(x,y)], 76);
  image[0] = 255;
  image[pixel(W-1,H-1)] = 99;
  assert.equal(bilinear(image,64,1/128,1/128)[0], 255);
  assert.equal(bilinear(image,64,127/128,127/128)[pixel(W-1,H-1)], 99);
});

test('MAE uses all RGB samples and excludes alpha', () => {
  const a = new Uint8ClampedArray(W*H*4);
  const b = new Uint8ClampedArray(W*H*4);
  a.set([30,0,9,255]);
  b.set([0,8,9,0]);
  b[b.length-2] = 7;
  assert.equal(compare(a,b), 45/(3*W*H));
  assert.equal(compare(b,a), compare(a,b));
});

test('wood comparison benchmarks and a counterexample to monotone growth with zoom', () => {
  const scores = (base,seed,zoom,items) => {
    const view = sample(seed,zoom,.5,.5);
    return items.map(c => {
      const left = bilinear(shade(base,c),zoom,.5,.5);
      return Number(compare(left,shade(view,c)).toFixed(2));
    });
  };
  assert.deepEqual(scores(reference,5843,4,channels), [6.52,.57,9.41,7.13,6.49]);
  assert.deepEqual(scores(reference,5843,16,channels), [10.07,1.68,10.92,7.51,10.40]);
  assert.deepEqual(scores(reference,5843,64,channels), [11.01,1.79,11.81,8.09,11.22]);
  const alternate = sample(5844);
  assert.deepEqual(scores(alternate,5844,16,['color']), [9.21]);
  assert.deepEqual(scores(alternate,5844,64,['color']), [7.41]);
});

test('UV centers stay inside the shared window and move both images', () => {
  for (const z of [1,4,16,64]) {
    assert.equal(center(-1,z), .5/z);
    assert.equal(center(2,z), 1-.5/z);
    assert.equal(center(.5001,z), .5);
    for (const v of [0,.135,.48,.9,1]) {
      const c = center(v,z);
      assert.ok(Number.isInteger(c*128) && c-.5/z>=0 && c+.5/z<=1);
    }
  }
  const fixed = shade(reference,'color');
  const a = bilinear(fixed,16,.25,.75);
  const b = shade(sample(5843,16,.25,.75),'color');
  assert.ok(compare(a,b)>0);
  assert.ok(compare(a,b)<compare(a,shade(sample(5843,16,.5,.5),'color')));
  assert.ok(compare(a,b)<compare(b,bilinear(fixed,16,.5,.5)));
});

test('records round-trip without references and reject malformed state before replay', () => {
  const good = {...initial,zoom:16,u:.25,v:.75,channel:'normal',guess:'procedure',measured:true};
  const parsed = restore(JSON.parse(JSON.stringify(good)));
  assert.deepEqual({...parsed},good);
  assert.notEqual(restore(parsed),parsed);
  for (const bad of [
    null, [], 'text', {}, {...good,extra:true}, {...good,version:'occ-noise-1'},
    {...good,channel:'__proto__'}, {...good,channel:'color '}, {...good,seed:100000},
    {...good,seed:-1}, {...good,seed:3.1}, {...good,seed:'5843'}, {...good,zoom:2},
    {...good,zoom:1}, {...good,u:.1}, {...good,u:0}, {...good,v:1},
    {...good,v:NaN}, {...good,guess:undefined}, {...good,guess:'A'}, {...good,measured:0},
    {...good,guess:null}, Object.create(good)
  ]) assert.throws(()=>restore(bad), /Invalid OCC texture record/);
  assert.deepEqual({...restore(parsed)},good);
});

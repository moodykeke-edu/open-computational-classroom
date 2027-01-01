import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const model = readFileSync(new URL('../voyages.js', import.meta.url), 'utf8');
const { compare, ranges, limit } = runInNewContext(model + '\nVoyages');

test('transport samples show inputs before comparison, then the current results and cargo',()=>{
  const nodes=new Map();
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,{dataset:{},classList:{toggle(){}},querySelectorAll:()=>[],
      setAttribute(){},addEventListener(key,fn){this[key]=fn;}});
    return nodes.get(id);
  };
  const cases=['fish','ice','tea','canal','stone'].map(id=>Object.assign(get(id),{dataset:{id}}));
  const app={document:{getElementById:get,documentElement:{},querySelector:get,addEventListener(){},
    querySelectorAll:q=>q==='nav button'?cases:[]},location:{search:''},innerWidth:1200,window:{addEventListener(){}},URLSearchParams};
  const scripts=['capacity','pen','coast','sea','canal','stone','ui'].map(key=>
    readFileSync(new URL('../voyages-'+key+'.js',import.meta.url),'utf8'));
  runInNewContext([model,...scripts].join('\n'),app);
  const click=dataset=>({target:{closest:()=>({dataset})}});
  const sample=()=>structuredClone(app.occIdeaSample());
  for(const [id,value,prior] of [['fish',30,[570,345,30]],['ice',5,[180,5,5]],['tea',16,[46,40,45]]]){
    get('nav').click(click({id}));
    get('value').oninput({target:{value}});
    get('choices').onclick(click({choice:0}));
    assert.deepEqual(sample().rows[0],prior);
    assert.equal(get('comparison').hidden,true);
    get('run').onclick();
    assert.deepEqual(sample().rows.map(r=>r[2]),Array.from(compare(id,value).rows,r=>r.score));
    get('reset').onclick();
    assert.equal(get('comparison').hidden,true);
    assert.equal(sample().labels[0][1],{fish:'Drive (min)',ice:'Load',tea:'Arrival (min)'}[id]);
  }
  get('nav').click(click({id:'stone'}));
  get('choices').onclick(click({choice:1}));
  assert.deepEqual(sample().rows.map(r=>r[1]),[5,0,0,5,5]);
});

test('the bilingual historic maps are deterministic with self-contained SVG resources', () => {
  const files = ['pen', 'coast', 'sea', 'canal', 'stone'].map(name =>
    readFileSync(new URL('../voyages-' + name + '.js', import.meta.url), 'utf8'));
  const { VoyagesCoast, VoyagesSea, VoyagesCanal, VoyagesStone } = runInNewContext(
    files.join('\n') + '\n({ VoyagesCoast, VoyagesSea, VoyagesCanal, VoyagesStone })');
  for (const en of [true, false]) {
    for (const draw of [() => VoyagesCoast(en), () => VoyagesSea(en, true), () => VoyagesSea(en, false),
      () => VoyagesCanal(en), () => VoyagesStone(en)]) {
      const svg = draw();
      assert.equal(svg, draw());
      assert.doesNotMatch(svg, /undefined|NaN|Infinity|https?:|<script|<image/i);
      const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
      const unique = new Set(ids);
      assert.equal(ids.length, unique.size);
      assert.ok(unique.size > 0);
      for (const [, id] of svg.matchAll(/(?:href="|url\()#([^")]+)/g)) assert.ok(unique.has(id), id);
    }
  }
});

test('fish deliveries absorb up to 90 minutes of delay at the west relay and tie at 30', () => {
  for (let d = 0; d <= 120; d++) {
    const wait = d < 90 ? 90 - d : 0;
    const west = d + wait;
    assert.deepEqual(structuredClone(compare('fish', d)), {
      rows: [
        { trace: [d, d + 120, d + 255, west + 255, west + 420, west + 570], wait, score: west + 570 },
        { trace: [d, d + 120, d + 285, d + 285, d + 480, d + 630], wait: 0, score: d + 630 }
      ],
      winners: d < 30 ? [1] : d === 30 ? [0, 1] : [0]
    }, `delay ${d}`);
  }
});

test('ice losses depend on cumulative heat and stop at the original load', () => {
  for (let extra = 0; extra <= 30; extra++) {
    const thin = Math.max(0, 120 - 5 * extra);
    const medium = 114 - 3 * extra;
    const thick = 91 - 2 * extra;
    const scores = [thin, medium, thick];
    const best = Math.max(...scores);
    assert.deepEqual(structuredClone(compare('ice', extra)), {
      rows: [
        { trace: [180, 165, 155, Math.max(0, 135 - 5 * extra), thin], loss: 180 - thin, score: thin },
        { trace: [150, 141, 135, 123 - 3 * extra, medium], loss: 150 - medium, score: medium },
        { trace: [115, 109, 105, 97 - 2 * extra, thick], loss: 115 - thick, score: thick }
      ],
      winners: [0, 1, 2].filter(i => scores[i] === best)
    }, `extra heat ${extra}`);
  }
});

test('tea boats may enter at either window endpoint and wait for the next opening after closing', () => {
  for (let d = 0; d <= 90; d++) {
    const near = d < 10 ? 40 : d <= 15 ? d + 30 : 760;
    const far = d < 5 ? 60 : d <= 45 ? d + 55 : 780;
    assert.deepEqual(structuredClone(compare('tea', d)), {
      rows: [
        { trace: [d, d + 30, near, near + 10], wait: near - d - 30, score: near + 10 },
        { trace: [d, d + 55, far, far + 10], wait: far - d - 55, score: far + 10 }
      ],
      winners: d >= 16 && d <= 45 ? [1] : [0]
    }, `delay ${d}`);
  }
});

test('winner ranges include both limits, preserve ties and separate recurring winners', () => {
  assert.deepEqual(structuredClone(ranges('fish')), [
    { from: 0, to: 29, winners: [1] },
    { from: 30, to: 30, winners: [0, 1] },
    { from: 31, to: 120, winners: [0] }
  ]);
  assert.deepEqual(structuredClone(ranges('ice')), [
    { from: 0, to: 2, winners: [0] },
    { from: 3, to: 3, winners: [0, 1] },
    { from: 4, to: 22, winners: [1] },
    { from: 23, to: 23, winners: [1, 2] },
    { from: 24, to: 30, winners: [2] }
  ]);
  assert.deepEqual(structuredClone(ranges('tea')), [
    { from: 0, to: 15, winners: [0] },
    { from: 16, to: 45, winners: [1] },
    { from: 46, to: 90, winners: [0] }
  ]);
});

test('only known voyages and bounded integer conditions are accepted', () => {
  assert.deepEqual(structuredClone(limit), { fish: 120, ice: 30, tea: 90 });
  for (const [id, max] of Object.entries(limit)) {
    for (const value of [-1, max + 1, 0.5, NaN, Infinity, '1', true, null, undefined]) {
      assert.throws(() => compare(id, value), { name: 'RangeError' });
    }
  }
  for (const id of ['unknown', 'toString', '__proto__', null, undefined, ['fish'], { toString: () => 'ice' }]) {
    assert.throws(() => compare(id, 0), { name: 'RangeError' });
    assert.throws(() => ranges(id), { name: 'RangeError' });
  }
});

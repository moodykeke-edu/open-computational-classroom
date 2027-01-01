import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const files = ['voyages-pen', 'lychee', 'lychee-map', 'voyages', 'voyages-capacity',
  'voyages-coast', 'voyages-canal', 'voyages-stone', 'voyages-sea', 'atlas-scenes'];
const scripts = files.map(name => readFileSync(new URL('../' + name + '.js', import.meta.url), 'utf8'));
const { AtlasScenes, Voyages, Lychee } = runInNewContext(scripts.join('\n') + '\n({ AtlasScenes, Voyages, Lychee })');

function itineraries(id) {
  const { points, roads } = AtlasScenes.get(id);
  const routes = [];
  function visit(stops, costs) {
    const here = stops.at(-1);
    if (here === 1) {
      routes.push({ names: stops.map(i => points[i].name[0]), costs, total: costs.reduce((a,b) => a+b) });
      return;
    }
    for (const { from, to, cost } of roads) if (from === here) {
      assert.ok(!stops.includes(to), id);
      visit([...stops, to], [...costs, cost]);
    }
  }
  visit([0], []);
  return routes;
}

test('atlas roads connect named stops in the map coordinate system', () => {
  assert.deepEqual([...AtlasScenes.ids], ['lychee','fish','canal','stone','ice','tea']);
  for (const id of AtlasScenes.ids) {
    const scene = AtlasScenes.get(id);
    const { points, roads, title, brief, unit } = scene;
    assert.equal(scene.id, id);
    for (const pair of [title, brief, unit, ...points.map(p => p.name)]) {
      assert.equal(pair.length, 2);
      assert.ok(pair.every(s => typeof s === 'string' && s.trim()));
    }
    assert.ok(brief[0].length <= 45);
    assert.equal(new Set(roads.map(r => r.from + '>' + r.to)).size, roads.length);
    for (const {x, y} of points) assert.ok(x > 0 && x < 920 && y > 0 && y < 650);
    for (const {from, to, cost, d} of roads) {
      assert.ok(Number.isInteger(from) && Number.isInteger(to) && from !== 1 && to !== 0);
      assert.ok(Number.isInteger(cost) && cost >= 1 && cost <= 99);
      const coords = d.match(/\d+/g).map(Number);
      assert.deepEqual(coords.slice(0,2), [points[from].x, points[from].y]);
      assert.deepEqual(coords.slice(-2), [points[to].x, points[to].y]);
      assert.match(d, /^M[0-9 LCQST]+$/);
    }
    assert.equal(new Set(itineraries(id).flatMap(r => r.names)).size, points.length);
  }
  for (const id of ['unknown', 'constructor', '__proto__', ['ice'], null]) {
    assert.throws(() => AtlasScenes.get(id), {name:'RangeError'});
    assert.throws(() => AtlasScenes.paint({},id,false), {name:'RangeError'});
  }
});

test('land routes preserve original travel times, transfer advantages and tied winners', () => {
  const net = Lychee.network();
  assert.deepEqual(itineraries('lychee').map(r => r.total),
    Array.from(Lychee.routes, r => net.measure(r.path).hours));
  assert.deepEqual(itineraries('fish').map(r => r.costs.map(n => n * 15)),
    Array.from(Voyages.plans.fish, plan => [...plan.legs]));
  const summaries = id => itineraries(id).map(r => [r.costs.length, r.total]);
  assert.deepEqual(summaries('canal'), [[2,11], [3,8], [2,10]]);
  assert.deepEqual(summaries('stone'), [[2,16], [3,18], [2,16]]);
});

test('ice crosses the equator twice and tea passes the Sunda Strait before rounding the Cape', () => {
  assert.deepEqual(itineraries('ice').map(r => r.names),
    [['波士顿','初越赤道','好望角外海','再越赤道','加尔各答']]);
  assert.deepEqual(itineraries('tea').map(r => r.names),
    [['福州','巽他海峡','好望角外海','再越赤道','北大西洋','伦敦']]);
});

test('painting either language leaves the map free of route overlays', () => {
  const layers = { '#physical':{style:{}}, '#rainfall':{style:{}} };
  const svg = { querySelector: key => layers[key] };
  for (const id of AtlasScenes.ids) {
    AtlasScenes.paint(svg,id,false);
    const zh = svg.innerHTML;
    AtlasScenes.paint(svg,id,true);
    assert.notEqual(zh,svg.innerHTML);
    for (const map of [zh,svg.innerHTML]) {
      assert.doesNotMatch(map, /<title|data-edge|data-stop|undefined|NaN|https?:|<script|<image/i);
      for (const {name} of AtlasScenes.get(id).points) {
        for (const label of name) assert.ok(!map.includes('>'+label+'</text>'), label);
      }
    }
    if (id === 'lychee') for (const layer of Object.values(layers)) assert.equal(layer.style.display, 'none');
  }
});

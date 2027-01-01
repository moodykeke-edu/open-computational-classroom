import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const files = [...read('atlas.html').matchAll(/<script src="([^"]+)"/g)].map(([,file]) => file);
const source = files.slice(0, files.indexOf('atlas-model.js') + 1).map(read).join('\n');
const { AtlasScenes, AtlasModel } = runInNewContext(source + '\n({ AtlasScenes, AtlasModel })');
const { limits, blank, example, restore, point, edge, remove, trace, solve, compare } = AtlasModel;
const road = (from, to, cost = 1) => ({from, to, cost, closed:false});
const canal = AtlasScenes.get('canal');

test('all six saved examples recompute both walks and their playback frames', () => {
  const results = {
    lychee:[5,85,7,64], fish:[4,38,4,38], canal:[2,11,3,8],
    stone:[2,16,2,16], ice:[4,120,4,120], tea:[5,99,5,99]
  };
  for (const id of AtlasScenes.ids) {
    const scene = AtlasScenes.get(id);
    const book = restore(JSON.parse(JSON.stringify(example(scene))));
    assert.deepEqual(structuredClone(compare(scene,book)), {missing:[], added:[], changed:[]});
    const [fewest, fastest] = solve(book);
    assert.deepEqual([fewest.algo,fastest.algo], ['bfs','dijkstra']);
    assert.deepEqual([fewest.steps,fewest.cost,fastest.steps,fastest.cost], results[id], id);
    for (const {found, path, cost, frames, expanded} of [fewest,fastest]) {
      assert.ok(found);
      assert.equal(path[0], 0);
      assert.equal(path.at(-1), 1);
      assert.equal(path.slice(1).reduce((sum,to,i) => sum + edge(book.roads,path[i],to).cost,0), cost);
      assert.equal(frames.length, expanded + 1);
      assert.deepEqual([...frames[0].open], [0]);
      assert.deepEqual(frames.at(-1).path, path);
    }
    for (const {from,to} of book.roads) {
      const stroke = [from,to].map(i => [scene.points[i].x,scene.points[i].y]);
      assert.deepEqual([...trace(scene,blank(id),stroke)], [from,to], id);
    }
  }
});

test('editing times, closing a road and reversing the last exit update the search and comparison', () => {
  const book = example(canal);
  edge(book.roads,2,3).cost = 9;
  assert.deepEqual(Array.from(solve(book), r => [...r.path]), [[0,2,1],[0,3,1]]);
  edge(book.roads,3,1).closed = true;
  assert.deepEqual(Array.from(solve(book), r => r.cost), [11,11]);
  book.roads = book.roads.filter(r => r.from !== 2 || r.to !== 1);
  book.roads.push(road(1,2));
  const saved = restore(book);
  for (const r of solve(saved)) {
    assert.equal(r.found, false);
    assert.deepEqual([r.steps,r.cost,r.path.length], [Infinity,Infinity,0]);
    assert.ok(!r.closed.has(1));
  }
  const {missing, added, changed} = compare(canal,saved);
  assert.deepEqual(Array.from(missing, r => [r.from,r.to]), [[2,1]]);
  assert.deepEqual(structuredClone(added), [road(1,2)]);
  assert.deepEqual(structuredClone(changed), [road(2,3,9), {...road(3,1,3), closed:true}]);
  assert.equal(solve(example(canal))[1].cost, 8);
});

test('sparse strokes project onto finite segments, sorting stops by first contact in either direction', () => {
  const book = restore({...blank('canal'), stops:[0,1,4,5,6,7,8],
    extra:[[300,128],[200,100],[400,129],[71,100],[549,100]]});
  const a = [100,100], b = [520,100];
  assert.deepEqual([...trace(canal,book,[a,b])], [5,4]);
  assert.deepEqual([...trace(canal,book,[b,a])], [4,5]);
  assert.deepEqual([...trace(canal,book,[a,b,a,[126,231]])], [5,4,5,1]);
  assert.deepEqual([...trace(canal,book,[[200,100],[200,100]])], [5]);
  assert.deepEqual([...trace(canal,book,[a])], []);
});

test('backtracking through Tongzhou cannot create an untraveled shortcut from road to wharf', () => {
  const line = [0,2,0,0,3,1].map(i=>[canal.points[i].x,canal.points[i].y]);
  assert.deepEqual([...trace(canal,blank('canal'),line)], [0,2,0,3,1]);
});

test('deleting a custom stop renumbers both ends of surviving roads and keeps map landmarks stable', () => {
  const book = restore({...blank('canal'), stops:[0,1,3,4,6,2,5], extra:[[100,100],[200,200],[300,300]],
    roads:[road(0,5),road(5,6),road(6,4),road(4,1),road(0,2),road(2,6)]});
  const before = structuredClone(book);
  for (const i of [0,1,9]) remove(canal,book,i);
  assert.deepEqual(structuredClone(book), before);
  remove(canal,book,5);
  assert.deepEqual([...book.stops], [0,1,3,4,5,2]);
  assert.deepEqual(structuredClone(point(canal,book,5)), {x:300,y:300,name:['自选点 2','Stop 2']});
  assert.deepEqual(structuredClone(book.roads), [road(5,4),road(4,1),road(0,2),road(2,5)]);
  assert.deepEqual([...solve(restore(book))[1].path], [0,2,5,4,1]);
  remove(canal,book,2);
  assert.deepEqual([...book.stops], [0,1,3,4,5]);
  assert.deepEqual(structuredClone(restore(book).roads), [road(5,4),road(4,1)]);
  assert.deepEqual(point(canal,book,3), canal.points[3]);
});

test('a full sketch round-trips at all limits without retaining file aliases or cached answers', () => {
  const stops = Array.from({length:limits.stops}, (_,i) => i);
  const extra = stops.slice(canal.points.length).map(i => [i,650]);
  const ink = Array.from({length:limits.lines}, () =>
    Array.from({length:limits.samples}, (_,i) => i%2 ? [920,650] : [0,0]));
  const roads = [];
  for (const from of stops) for (const to of stops) {
    if (from !== to && roads.length <= limits.roads) roads.push(road(from,to,99));
  }
  const data = {...blank('canal'), ink, stops, extra, roads, prediction:'猜'.repeat(160), note:'记'.repeat(480)};
  assert.throws(() => restore(data));
  roads.pop();
  const expected = structuredClone(data);
  roads[0].d = 'old path';
  const book = restore({...data, results:[{cost:0}]});
  ink[0][0][0] = 4;
  extra[0][0] = 5;
  stops.pop();
  roads[0].cost = 1;
  assert.deepEqual(structuredClone(book), expected);
  assert.equal(solve(book)[1].cost, 99);
});

test('malformed sketches cannot supply invalid stops, geometry, times or duplicate directed roads', () => {
  const base = blank('canal');
  assert.deepEqual(structuredClone(restore(base)), structuredClone(base));
  for (const value of [undefined, null, {}, {...base,version:'occ-atlas-2'}, {...base,id:'unknown'}]) {
    assert.throws(() => restore(value));
  }
  const invalid = {
    prediction:[false,'多'.repeat(161)], note:[[], '多'.repeat(481)],
    stops:[null, [], [1,0], [0,1,1], [0,1,4], [0,1,'2'], [0,1,2.5]],
    ink:[false, [[]], [[[0,0]]], [[[0,0],[1,2,3]]], [[[0,0],[-1,2]]], [[[0,0],[1,651]]],
      [Array(limits.samples+1).fill([0,0])], Array(limits.lines+1).fill([[0,0],[1,1]])],
    extra:[null, [[100,100]]],
    roads:[null, [null], [road(0,0)], [road(0,2)], [road(2,1)], [road(0,1),road(0,1,2)],
      [{...road(0,1),closed:0}], ...[0,-1,100,1.5,'1',NaN].map(cost => [road(0,1,cost)])]
  };
  for (const [key,values] of Object.entries(invalid)) {
    for (const value of values) assert.throws(() => restore({...base,[key]:value}), /Invalid route sketch/, key);
  }
  for (const p of [[921,0],[0.5,1],[2,'3'],[Infinity,0],null]) {
    assert.throws(() => restore({...base,stops:[0,1,4],extra:[p]}));
  }
  const extra = Array(limits.stops - canal.points.length + 1).fill([0,0]);
  const stops = Array.from({length:limits.stops+1}, (_,i) => i);
  assert.throws(() => restore({...base,stops,extra}));
});

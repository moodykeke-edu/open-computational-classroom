import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const engine = readFileSync(new URL('../maze-engine.js', import.meta.url), 'utf8');
const model = readFileSync(new URL('../lychee.js', import.meta.url), 'utf8');
const { places, routes, start, end, network } = runInNewContext(engine + '\n' + model + '\nLychee');
const [west, transfer, bypass] = routes.map(route => route.path);

test('the courier map and the directed graph describe exactly three complete itineraries', () => {
  const { edges, graph } = network();
  assert.deepEqual([graph.P, graph.B], ['fu', 'capital']);
  assert.equal(edges.length, 14);
  assert.equal(new Set(edges.map(e => e.from + '>' + e.to)).size, 14);
  assert.equal(Object.keys(places).length, 13);
  assert.deepEqual(new Set(edges.flatMap(e => [e.from, e.to])), new Set(Object.keys(places)));
  for (const [zh, en, x, y] of Object.values(places)) {
    assert.ok(zh && en && Number.isFinite(x) && Number.isFinite(y));
  }
  const paths = [];
  function visit(path) {
    const at = path.at(-1);
    const next = graph.neighbors(at);
    if (at === end) paths.push(path.join('/'));
    assert.equal(next.length === 0, at === end);
    for (const [to, hours] of next) {
      assert.ok(!path.includes(to) && Number.isInteger(hours) && hours > 0);
      visit([...path, to]);
    }
  }
  visit([start]);
  assert.equal(paths.length, 3);
  assert.deepEqual(paths.sort(), Array.from(routes, r => r.path.join('/')).sort());
  assert.deepEqual(Array.from(network().measure(bypass).trip, e => e.kind), ['boat', 'boat', 'road', 'ridge', 'road']);
});

test('Dijkstra and BFS match exhaustive travel times and hop counts under all 52 conditions', () => {
  for (let mud = 0; mud <= 12; mud++) for (const pass of [false, true]) for (const gorge of [false, true]) {
    const conditions = { mud, pass, gorge };
    const label = JSON.stringify(conditions);
    const { compare, measure, edges, graph } = network(conditions);
    for (const e of edges) {
      assert.equal(e.hours - e.base, e.from === 'dian' && e.to === 'liang' ? mud : 0, label);
      assert.equal(e.closed, (pass && e.to === 'zi') || (gorge && e.to === 'jiang'), label);
      assert.equal(graph.neighbors(e.from).some(([to, h]) => to === e.to && h === e.hours), !e.closed, label);
    }
    const expected = [pass ? Infinity : 64 + mud, pass ? Infinity : 70, gorge ? Infinity : 85];
    const hops = [7, 6, 5].map((n, i) => Number.isFinite(expected[i]) ? n : Infinity);
    const actual = Array.from(routes, ({ path }) => {
      const trip = measure(path);
      return trip.arrived ? trip.hours : Infinity;
    });
    assert.deepEqual(actual, expected, label);
    const { bfs, best } = compare();
    assert.equal(best.cost, Math.min(...expected), label);
    assert.equal(bfs.steps, Math.min(...hops), label);
    for (const search of [bfs, best]) {
      assert.equal(search.found, !(pass && gorge), label);
      if (!search.found) {
        assert.equal(search.path.length, 0);
        assert.equal(search.cost, Infinity);
      } else {
        assert.equal(search.steps, search.path.length - 1, label);
        const trip = measure(search.path);
        assert.ok(trip.arrived, label);
        assert.equal(trip.hours, search.cost, label);
      }
    }
  }
});

test('the cheapest next leg, fewest legs and earliest arrival give distinct choices', () => {
  const { compare, measure } = network();
  const { local, bfs, best } = compare();
  assert.deepEqual(local, transfer);
  assert.deepEqual(bfs.path, bypass);
  assert.deepEqual(best.path, west);
  assert.deepEqual([measure(local).hours, bfs.cost, best.cost], [70, 85, 64]);
  const tie = network({ mud: 6 });
  assert.equal(tie.measure(west).hours, tie.measure(transfer).hours);
  assert.deepEqual(network({ mud: 7 }).compare().best.path, transfer);
  assert.equal(measure(west).hours, 64);
});

test('a blocked shared pass stops both inland routes without charging for the closed leg', () => {
  const { compare, measure, options } = network({ pass: true });
  const { local, best } = compare();
  assert.equal(local.at(-1), 'xi');
  assert.equal(measure(local).arrived, false);
  assert.equal(options('xi').length, 0);
  assert.deepEqual(best.path, bypass);
  for (const [path, elapsed] of [[west, 40], [transfer, 46]]) {
    const r = measure(path);
    assert.deepEqual([r.arrived, r.hours, r.trip.at(-1).to, r.closed.to], [false, elapsed, 'xi', 'zi']);
  }
  const sealed = network({ pass: true, gorge: true });
  assert.equal(sealed.measure(bypass).hours, 7);
  assert.equal(sealed.measure(bypass).closed.to, 'jiang');
  assert.equal(sealed.compare().best.found, false);
});

test('each replay frame settles one reachable place in nondecreasing elapsed time', () => {
  for (const conditions of [{}, { mud: 12 }, { pass: true }, { pass: true, gorge: true }]) {
    const { compare, measure } = network(conditions);
    const { best } = compare();
    assert.equal(best.frames.length, best.expanded + 1);
    assert.deepEqual([...best.frames[0].open], [start]);
    assert.equal(best.frames[0].closed.size, 0);
    let elapsed = 0;
    const settled = new Set();
    for (const frame of best.frames.slice(1)) {
      const trip = measure(frame.path);
      assert.ok(!trip.closed && trip.hours >= elapsed);
      assert.equal(frame.path.at(-1), frame.current);
      const prefixes = routes.filter(r => r.path.includes(frame.current))
        .map(r => measure(r.path.slice(0, r.path.indexOf(frame.current) + 1)));
      assert.equal(trip.hours, Math.min(...prefixes.filter(p => !p.closed).map(p => p.hours)));
      elapsed = trip.hours;
      assert.ok(!settled.has(frame.current));
      settled.add(frame.current);
      assert.deepEqual(new Set(frame.closed), settled);
      assert.ok(frame.open.every(id => !settled.has(id)));
    }
    assert.equal(settled.has(end), best.found);
    if (best.found) assert.deepEqual(best.frames.at(-1).path, best.path);
    else assert.equal(best.frames.at(-1).open.length, 0);
  }
});

test('invalid conditions, origins and disconnected or reversed legs are rejected', () => {
  for (const mud of [-1, 13, 1.5, NaN, Infinity, '4', null, true]) {
    assert.throws(() => network({ mud }), /Invalid route conditions/);
  }
  for (const key of ['pass', 'gorge']) for (const value of [0, 1, 'false', null]) {
    assert.throws(() => network({ [key]: value }), /Invalid route conditions/);
  }
  const { measure } = network();
  for (const path of [null, [], 'fu', [end], ['wan', 'kai']]) assert.throws(() => measure(path), /Invalid origin/);
  for (const path of [[start, end], [start, 'wan', start], [start, 'unknown'], [...west, 'wu']]) {
    assert.throws(() => measure(path), /Invalid leg/);
  }
  const fresh = measure([start]);
  assert.deepEqual([fresh.hours, fresh.trip.length, fresh.closed, fresh.arrived], [0, 0, null, false]);
});

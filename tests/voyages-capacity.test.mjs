import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const model = readFileSync(new URL('../voyages-capacity.js', import.meta.url), 'utf8');
const { solve, measure } = runInNewContext(model + '\nVoyagesCapacity');
const amounts = Array.from({ length: 11 }, (_, i) => i);

test('single cargo follows the widest route, including all three winners at q = 4', () => {
  for (const q of amounts) {
    const widths = [Math.min(6, 4), Math.min(6, 5, q), Math.min(4, q)];
    const best = Math.max(...widths);
    const { single, winners, limits } = solve(q);
    assert.deepEqual(Array.from(limits), widths);
    assert.equal(single, best, `q = ${q}`);
    assert.deepEqual(structuredClone(winners), [0, 1, 2].filter(i => widths[i] === best), `q = ${q}`);
  }
});

test('every allocation reports shared edge loads and the split optimum reaches the minimum cut', () => {
  for (const q of amounts) {
    const limits = [6, 4, 4, 5, q];
    let best = 0;
    const byTransfer = [];
    for (const a of amounts) for (const via of amounts) for (const b of amounts) {
      const used = [a + via, b, a, via, via + b];
      const over = [0, 1, 2, 3, 4].filter(i => used[i] > limits[i]);
      const total = a + via + b;
      const actual = structuredClone(measure(q, [a, via, b]));
      const label = `q = ${q}, loads = [${a}, ${via}, ${b}]`;
      assert.deepEqual(actual.used, used, label);
      assert.deepEqual(actual.over, over, label);
      assert.equal(actual.total, total, label);
      if (!over.length) {
        best = Math.max(best, total);
        byTransfer[via] = Math.max(byTransfer[via] || 0, total);
      }
    }
    const { split, example, trials } = solve(q);
    assert.deepEqual(Array.from(trials, row => row.total), byTransfer);
    trials.forEach(({loads, total}, via) => {
      const actual = measure(q, loads);
      assert.equal(loads[1], via);
      assert.equal(actual.total, total);
      assert.equal(actual.over.length, 0);
    });
    // Source sides of the four cuts: S, SA, SB, SAB.
    assert.equal(split, Math.min(6 + 4, 4 + 4 + 5, 6 + q, 4 + q), `cut at q = ${q}`);
    assert.equal(split, best, `enumeration at q = ${q}`);
    assert.ok(Array.isArray(example) && example.length === 3);
    const [a, via, b] = example;
    assert.ok([a, via, b].every(n => amounts.includes(n)));
    assert.ok(a + via <= 6 && b <= 4 && a <= 4 && via <= 5 && via + b <= q);
    assert.equal(a + via + b, split, `example at q = ${q}`);
  }
});

test('filling the unique widest route first leaves only seven units instead of ten', () => {
  const { single, split, winners } = solve(6);
  assert.deepEqual(structuredClone(winners), [1]);
  assert.equal(single, 5);
  assert.equal(split, 10);
  assert.deepEqual(structuredClone(measure(6, [1, single, 1])), {
    used: [6, 1, 1, 5, 6], over: [], total: 7
  });
});

test('conditions and each of exactly three loads must be integers from zero to ten', () => {
  const error = { name: 'RangeError' };
  for (const n of [-1, 11, 0.5, NaN, Infinity, '1', true, null, undefined, [1]]) {
    assert.throws(() => solve(n), error);
    assert.throws(() => measure(n, [0, 0, 0]), error);
    for (const loads of [[n, 0, 0], [0, n, 0], [0, 0, n]]) assert.throws(() => measure(6, loads), error);
  }
  for (const loads of [null, undefined, '123', {}, [], [1, 2], [1, 2, 3, 4], [1, , 3]]) {
    assert.throws(() => measure(6, loads), error);
  }
});

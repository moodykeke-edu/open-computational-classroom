import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const ctx = createContext({ console, Math, Float32Array, Uint16Array, Int32Array, Uint8Array, Number, Object, Array, Set, Map, JSON });
for (const file of ["coordinates.js", "universe-space.js", "universe-arena.js", "universe-atlas.js"]) {
  runInContext(readFileSync(new URL("../" + file, import.meta.url), "utf8"), ctx, { filename: file });
}
const { UniverseArena: A, UniverseAtlas: At } = runInContext("({ UniverseArena, UniverseAtlas })", ctx);
const copy = x => JSON.parse(JSON.stringify(x));

test("UniverseAtlas.prepare validates budget, duplicate axes, seeds, and fork topology mismatch", () => {
  const rA = A.defaultRecipe("coral", 16, 42, false, "grid");
  const rB = A.defaultRecipe("coral", 16, 42, true, "grid");
  // Duplicate axis rejected
  assert.throws(() => At.prepare(rA, rB, {
    x: { key: "feed", values: [0.02, 0.04] },
    y: { key: "feed", values: [0.03, 0.05] },
    channel: 1, steps: 10
  }), /Duplicate/);
  // Huge budget rejected before simulation
  const bigA = A.defaultRecipe("coral", 256, 1, false, "grid");
  const bigB = A.defaultRecipe("coral", 256, 1, true, "grid");
  assert.throws(() => At.prepare(bigA, bigB, {
    x: { key: "feed", values: [0.02, 0.03, 0.04, 0.05, 0.06] },
    y: { key: "kill", values: [0.04, 0.05, 0.06, 0.065, 0.07] },
    channel: 1, steps: 120
  }), /budget/i);
  // Fork state mismatch rejected
  const sphereState = A.start(A.defaultRecipe("coral", 1, 42, false, "icosphere"));
  assert.throws(() => At.prepare(rA, rB, {
    x: { key: "feed", values: [0.02, 0.04] },
    y: null, channel: 1, steps: 6
  }, sphereState), /mismatch/i);
  // Out-of-bounds parameter rejected
  assert.throws(() => At.prepare(rA, rB, {
    x: { key: "feed", values: [0.99] }, y: null, channel: 1, steps: 5
  }), /bounds/i);
});

test("UniverseAtlas.run matches standalone deterministic runs exactly and supports timeline-forked sweeps", () => {
  const rA = A.defaultRecipe("coral", 16, 7, false, "grid");
  const rB = A.defaultRecipe("coral", 16, 7, true, "grid");
  // Advance 8 steps to create a genuine mid-timeline fork state
  let fork = A.start(rA);
  for (let i = 0; i < 8; i++) fork = A.step(fork, rA);
  const plan = At.prepare(rA, rB, {
    x: { key: "feed", values: [0.02, 0.055] },
    y: { key: "kill", values: [0.05, 0.065] },
    channel: 1, steps: 12
  }, fork);
  assert.equal(plan.forkTick, 8);
  const rows = [];
  for (const tick of At.run(plan)) if (tick.row) rows.push(tick.row);
  assert.equal(rows.length, 4);
  // Verify exact agreement with manual standalone runs from the exact same fork state
  for (const row of rows) {
    const rCand = At.candidate(plan, row.i, row.j);
    let st = A.clone(fork), base = A.clone(fork);
    for (let t = 0; t < 12; t++) { st = A.step(st, rCand); base = A.step(base, rA); }
    assert.ok(Math.abs(row.mean - A.stats(st, 1).mean) < 1e-12);
    assert.ok(Math.abs(row.baseline - A.stats(base, 1).mean) < 1e-12);
    assert.ok(Math.abs(row.delta - (row.mean - row.baseline)) < 1e-12);
    assert.equal(row.previewTopology, "grid");
    assert.equal(row.preview.length, 16 * 16);
    assert.ok(Object.hasOwn(At.phaseLabels, row.phase));
  }
  // Mutating original fork state after prepare() must not corrupt plan
  fork.channels[1][0] = 0.999;
  const rows2 = [];
  for (const tick of At.run(plan)) if (tick.row) rows2.push(tick.row);
  assert.equal(rows2[0].mean, rows[0].mean);
});

test("UniverseAtlas classifies extinct, uniform, spots, labyrinth, and detects B-vs-A sign reversals", () => {
  const r = A.defaultRecipe("coral", 16, 1, false, "grid");
  const spec = A.models.coral.channels[1];
  const zero = A.start(r); zero.channels[1].fill(0);
  assert.equal(At.classifyPhase(zero, 1, spec).phase, "extinct");
  const flat = A.start(r); flat.channels[1].fill(0.5);
  assert.equal(At.classifyPhase(flat, 1, spec).phase, "uniform");
  const checker = A.start(r);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) checker.channels[1][y * 16 + x] = (x + y) % 2 ? 0.9 : 0.05;
  assert.equal(At.classifyPhase(checker, 1, spec, 0).phase, "labyrinth");
  assert.equal(At.classifyPhase(checker, 1, spec, 0.05).phase, "waves");

  // Trigger a clean sign reversal on a 1D wave sweep
  const wA = A.defaultRecipe("nebula", 16, 3, false, "grid");
  const wB = A.defaultRecipe("nebula", 16, 3, true, "grid");
  wA.params.feed = 0.14; wA.params.kill = 0.004;
  wB.params.feed = 0.30; wB.params.kill = 0.004;
  const wp = At.prepare(wA, wB, {
    x: { key: "feed", values: [0.08, 0.34] },
    y: null, channel: 0, steps: 24
  });
  const wRows = [];
  for (const ev of At.run(wp)) if (ev.row) wRows.push(ev.row);
  assert.ok(wRows.some(row => row.reversal !== null && row.reversal > 0), "wave speed mismatch yields sign reversal");
});

test("UniverseAtlas supports icosphere, 3D voxel, multi-seed sweeps, and exact occ-universe-study-1 roundtrip", () => {
  const sA = A.defaultRecipe("planet", 1, 11, false, "icosphere");
  const sB = A.defaultRecipe("planet", 1, 11, true, "icosphere");
  const spPlan = At.prepare(sA, sB, {
    x: { key: "feed", values: [0.65, 1.05] },
    y: { key: "kill", values: [0.05, 0.15] },
    seeds: [11, 22], channel: 2, steps: 10
  });
  const spRows = [];
  for (const ev of At.run(spPlan)) if (ev.row) spRows.push(ev.row);
  assert.equal(spRows.length, 4);
  assert.equal(spRows[0].previewTopology, "icosphere");
  assert.equal(spRows[0].preview.length, 42);
  // Pack -> JSON -> Unpack -> Recompute -> Exact CSV parity
  const packed = At.pack(spPlan, spRows);
  const { plan: rePlan, csv: refCsv } = At.unpack(copy(packed));
  const reRows = [];
  for (const ev of At.run(rePlan)) if (ev.row) reRows.push(ev.row);
  assert.equal(At.compare(refCsv, At.csv(rePlan, reRows)), 0);
  // Detect a tampered row line precisely
  const tampered = refCsv.replace(spRows[0].mean.toFixed(6), "0.999999");
  assert.ok(At.compare(refCsv, tampered) >= 2);
  // Reject malformed bundle
  assert.throws(() => At.unpack({ version: "wrong" }), /Invalid/);

  // 3D voxel sweep works and yields mid-Z slice preview
  const vA = A.defaultRecipe("coral", 10, 5, false, "voxel");
  const vB = A.defaultRecipe("coral", 10, 5, true, "voxel");
  const vPlan = At.prepare(vA, vB, { x: { key: "feed", values: [0.025, 0.05] }, y: null, channel: 1, steps: 6 });
  const vRows = [];
  for (const ev of At.run(vPlan)) if (ev.row) vRows.push(ev.row);
  assert.equal(vRows.length, 2);
  assert.equal(vRows[0].previewTopology, "voxel");
  assert.equal(vRows[0].preview.length, 100);
});

test("UniverseAtlas.exhibit exports a self-contained interactive phase atlas HTML and rejects unsafe images", () => {
  const rA = A.defaultRecipe("coral", 16, 4, false, "grid");
  const rB = A.defaultRecipe("coral", 16, 4, true, "grid");
  const plan = At.prepare(rA, rB, { x: { key: "feed", values: [0.02, 0.05] }, y: { key: "kill", values: [0.05, 0.065] }, channel: 1, steps: 8 });
  const rows = [];
  for (const ev of At.run(plan)) if (ev.row) rows.push(ev.row);
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const html = At.exhibit({ plan, rows, shots: rows.map(() => px), english: false, theme: "paper", lens: "engraving" });
  assert.ok(html.includes('id="grid"') && html.includes('id="spot"') && html.includes('id="occ-atlas-study"'));
  assert.ok(html.includes("#f3ede0") && html.includes("occ-universe-study-1"));
  assert.throws(() => At.exhibit({ plan, rows, shots: ["https://evil.example/x.png", px, px, px] }), /Invalid raster/);
});

test("UniverseAtlas.defaultAxes stays strictly within paramMeta bounds for every model", () => {
  for (const model of Object.keys(A.models)) {
    const topo = A.models[model].defaultTopology || "grid";
    const size = topo === "icosphere" ? 1 : 16;
    const rA = A.defaultRecipe(model, size, 1, false, topo);
    const rB = A.defaultRecipe(model, size, 1, true, topo);
    const axes = At.defaultAxes(model, 3);
    const plan = At.prepare(rA, rB, { x: axes.x, y: axes.y, seeds: [1], channel: A.models[model].defaultView, steps: 2 });
    assert.equal(plan.x.values.length, 3, model);
    assert.equal(plan.y.values.length, 3, model);
  }
});

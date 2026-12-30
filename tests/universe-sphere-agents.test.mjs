import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const ctx = createContext({ console, Math, Float32Array, Uint16Array, Int32Array, Uint8Array, Float64Array, Number, Object, Array, Set, Map, JSON });
for (const file of ["coordinates.js", "universe-space.js", "universe-arena.js", "universe-shader.js"]) {
  runInContext(readFileSync(new URL("../" + file, import.meta.url), "utf8"), ctx, { filename: file });
}
const { UniverseSpace: Sp, UniverseArena: A, UniverseShader: S } = runInContext(
  "({ UniverseSpace, UniverseArena, UniverseShader })", ctx
);

test("UniverseSpace tangent projection, parallel transport, and O(1) nearestCell hold across poles", () => {
  const mesh = Sp.icosphere(3);
  // Start near North Pole and travel right over (0, 1, 0)
  const st0 = Sp.stepGeodesic(0, 0.999, Math.sqrt(1 - 0.999 * 0.999), 0, 0, -1, 0.05);
  const norm = Math.hypot(st0.x, st0.y, st0.z);
  const ortho = st0.x * st0.vx + st0.y * st0.vy + st0.z * st0.vz;
  assert.ok(Math.abs(norm - 1) < 1e-6, `unit norm drifted: ${norm}`);
  assert.ok(Math.abs(ortho) < 1e-6, `tangent orthogonality broken: ${ortho}`);

  // Verify O(1) greedy nearestCell agrees with brute-force exact scan across 200 queries
  let hint = 0;
  for (let i = 0; i < 200; i++) {
    const phi = i * 2.399963, y = -0.95 + 1.9 * i / 199, r = Math.sqrt(1 - y * y);
    const px = r * Math.cos(phi), pz = r * Math.sin(phi);
    const exact = Sp.nearestCell(mesh, -1, px, y, pz);
    const fast = Sp.nearestCell(mesh, exact, px, y, pz);
    assert.equal(fast, exact);
    hint = fast;
    const neighborWalk = Sp.nearestCell(mesh, mesh.adj[exact * 6], px, y, pz);
    assert.equal(neighborWalk, exact);
  }
  assert.ok(hint >= 0 && hint < mesh.count);
});

test("Spherical swarm, gravity, and atmosphere keep 1,024 agents on the unit sphere with exact explain() closure", () => {
  for (const model of ["swarm", "gravity", "atmosphere"]) {
    const recipe = A.defaultRecipe(model, 3, 42, model === "gravity", "icosphere", 1024);
    let st = A.start(recipe);
    assert.equal(st.topology, "icosphere");
    assert.equal(st.agents.x.length, 1024);
    assert.ok(st.agents.z && st.agents.vz && st.agents.cellId);
    for (let t = 0; t < 12; t++) st = A.step(st, recipe);
    // Every single agent must remain on the unit sphere, tangent, and NaN-free
    for (let k = 0; k < 1024; k++) {
      const px = st.agents.x[k], py = st.agents.y[k], pz = st.agents.z[k];
      const vx = st.agents.vx[k], vy = st.agents.vy[k], vz = st.agents.vz[k];
      assert.ok(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz), `${model} NaN pos`);
      assert.ok(Math.abs(Math.hypot(px, py, pz) - 1) < 1e-5, `${model} norm drift at ${k}`);
      assert.ok(Math.abs(px * vx + py * vy + pz * vz) < 1e-4, `${model} non-tangent vel at ${k}`);
    }
    // Probe a busy cell occupied by an agent and verify exact single-cell budget closure
    const busyCell = st.agents.cellId[0];
    const info = A.explain(st, recipe, busyCell);
    assert.ok(info.terms.length >= 1, model);
    assert.ok(Math.abs(info.delta - info.total) < 1e-5, `${model} explain drift ${Math.abs(info.delta - info.total)}`);
    // Voxel is now enabled for agent models (tested in tests/universe-voxel-agents.test.mjs)
    assert.equal(A.defaultRecipe(model, 12, 42, false, "voxel").topology, "voxel");
  }
});

test("WebGL2 Post-FX shader compiles cleanly and stepBudget signals FX bypass on slow frames", () => {
  const fxSrc = S.buildPostFxShader();
  assert.ok(fxSrc.startsWith("#version 300 es") && fxSrc.includes("uScene") && fxSrc.includes("uFx") && fxSrc.includes("bloom"));
  assert.doesNotMatch(fxSrc, /\bundefined\b|\bNaN\b/);
  assert.equal(S.stepBudget(12, 4, true).bypassFx, false);
  assert.equal(S.stepBudget(50, 4, true).bypassFx, true);
});

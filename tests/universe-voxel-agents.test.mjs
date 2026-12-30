import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const ctx = createContext({ console, Math, Float32Array, Uint16Array, Int32Array, Uint8Array, Float64Array, Number, Object, Array, Set, Map, JSON });
for (const file of ["coordinates.js", "universe-space.js", "universe-arena.js", "universe-shader.js"]) {
  runInContext(readFileSync(new URL("../" + file, import.meta.url), "utf8"), ctx, { filename: file });
}
const { UniverseArena: A } = runInContext("({ UniverseArena })", ctx);

test("voxel populations match requested counts through the full supported range", () => {
  for (const model of ["swarm", "gravity", "atmosphere"]) {
    for (const agents of [1, 1025, 2048]) {
      const recipe = A.defaultRecipe(model, 8, 42, false, "voxel", agents);
      const initial = A.start(recipe);
      for (const state of [initial, A.step(initial, recipe)]) {
        assert.equal(state.agents.x.length, agents, model);
        assert.equal(state.agentCounts.reduce((total, n) => total + n, 0), agents, model);
      }
    }
    assert.throws(() => A.defaultRecipe(model, 8, 42, false, "voxel", 0), /AgentCount/);
  }
});

test("3D voxel swarm, gravity, and atmosphere keep 512 agents bounded in [0, D) with exact explain() closure", () => {
  for (const model of ["swarm", "gravity", "atmosphere"]) {
    const D = 12;
    const recipe = A.defaultRecipe(model, D, 42, model === "gravity", "voxel", 512);
    let st = A.start(recipe);
    assert.equal(st.topology, "voxel");
    assert.equal(st.agents.x.length, 512);
    assert.ok(st.agents.z && st.agents.vz && st.agents.cellId);
    for (let t = 0; t < 12; t++) st = A.step(st, recipe);
    for (let k = 0; k < 512; k++) {
      const px = st.agents.x[k], py = st.agents.y[k], pz = st.agents.z[k];
      assert.ok(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz), `${model} NaN pos`);
      assert.ok(px >= 0 && px < D && py >= 0 && py < D && pz >= 0 && pz < D, `${model} out of bounds`);
      const expectedCi = (Math.floor(pz) * D + Math.floor(py)) * D + Math.floor(px);
      assert.equal(st.agents.cellId[k], expectedCi, `${model} cellId mismatch`);
    }
    const busyCell = st.agents.cellId[0];
    const info = A.explain(st, recipe, busyCell);
    assert.ok(info.terms.length >= 1, model);
    assert.ok(Math.abs(info.delta - info.total) < 1e-5, `${model} explain drift ${Math.abs(info.delta - info.total)}`);
  }
});

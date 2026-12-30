import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const scope = runInNewContext(
  [
    read("coordinates.js"),
    read("universe-space.js"),
    read("universe-arena.js"),
    read("universe-shader.js"),
    "({occCoordinates,UniverseSpace,UniverseArena,UniverseShader})",
  ].join("\n"),
  {},
  { contextCodeGeneration: { strings: false, wasm: false } }
);
const { occCoordinates: C, UniverseSpace: Sp, UniverseArena: A, UniverseShader: S } = scope;
const copy = (v) => JSON.parse(JSON.stringify(v));

test("reused rule pairs recompile when either expression changes",()=>{
  const r=A.defaultRecipe("custom",16,42),state=A.start(r);
  r.rules.u="0.125";r.rules.v="0.75";
  assert.equal(A.step(state,r).channels[0][0],.125);
  r.rules.u="0.5";
  assert.equal(A.step(state,r).channels[0][0],.5);
  r.rules.v="0.25";
  assert.equal(A.step(state,r).channels[1][0],.25);
});

test("rule graph inputs use the kernel's actual neighbors and symmetric edge flux",()=>{
  for(const [topology,size] of [["grid",16],["icosphere",1],["voxel",8]]){
    const r=A.defaultRecipe("coral",size,42,false,topology),state=A.start(r);
    const id=topology==="icosphere"?Array.from(Sp.icosphere(size).deg).indexOf(5):0;
    state.channels[0].fill(.25);state.channels[0][id]=1;
    state.channels[1].fill(.625);state.channels[1][id]=0;
    const u=A.ruleInputs(state,r,id,"u"),v=A.ruleInputs(state,r,id,"v");
    assert.equal(u.env,1);assert.equal(u.n,.25);
    assert.equal(v.env,0);assert.equal(v.n,.625);
    assert.equal(u.lapU,topology==="icosphere"?-.625:-.75);
    const rules={u:"env + 0.3 * lapU",v:"n"};
    const after=A.step(state,{...r,rules});
    assert.equal(after.channels[0][id],Math.fround(C.field(rules.u,A.variables)(u)));
    assert.equal(after.channels[1][id],v.n);
  }
});

test("occCoordinates.glsl compiles expressions safely with JS-compatible pow and remainder semantics", () => {
  const glsl = C.glsl("u + 0.18 * (nu - u) - (x % 3) + v^2", ["u", "nu", "x", "v"]);
  assert.ok(glsl.includes("v_u") && glsl.includes("v_nu") && glsl.includes("trunc(") && glsl.includes("occPow("));
  assert.equal(C.glsl("x >= 0.5 && !y", ["x", "y"], (k) => k), "(((((x>=0.5)?1.0:0.0))!=0.0&&(((y)==0.0?1.0:0.0))!=0.0)?1.0:0.0)");
  assert.equal(C.glsl("0", []), "0.0");
  assert.equal(C.glsl("-0", []), "(-(0.0))");
  assert.throws(() => C.glsl("u + unknownVar", ["u"]), /SyntaxError|Variable/);
  assert.throws(() => C.glsl("u; gl_FragColor=vec4(0)", ["u"]), /SyntaxError|Unexpected/);
});

test("non-real powers fail in the CPU evaluator and mark invalid GPU cells before clamping", () => {
  const r = A.defaultRecipe("custom", 16);
  r.rules.u = "(-1)^0.25";
  assert.throws(() => A.step(A.start(r), r), /Invalid U/);
  assert.equal(C.numeric("(-2)^-3")(), -0.125);
  assert.equal(C.numeric("(-2)^2")(), 4);
  assert.equal(C.numeric("0^0")(), 1);
  const src = S.buildSimShader(r);
  assert.match(src, /a<0\.0&&b!=trunc\(b\)/);
  assert.match(src, /occInvalid=true/);
  assert.match(src, /if\(occInvalid\|\|/);
  const state = A.start(r);
  const rgba = A.packRGBA(state);
  rgba[0] = NaN;
  assert.throws(() => A.compareBackends(state, rgba, 0), /Invalid/);
  const original = A.packRGBA(state);
  rgba[0] = 0.25;
  rgba[8] = Infinity;
  assert.throws(() => A.unpackRGBA(state, rgba), /Invalid/);
  assert.deepEqual(A.packRGBA(state), original);
});

test("wave coupling changes the field, preserves the reference run and avoids high-frequency growth", () => {
  const { params, paramMeta } = A.models.nebula;
  const [, , low, high, stride] = paramMeta.rate;
  const position = (params.rate - low) / stride;
  assert.ok(Math.abs(Math.round(position) - position) < 1e-10, "slider must reach the baseline");
  for (const speed of [0.05, params.feed, 0.45]) {
    assert.equal(A.waveSpeedSq(speed, params.rate), speed);
    assert.ok(A.waveSpeedSq(speed, low) < speed);
    assert.ok(A.waveSpeedSq(speed, high) > speed && A.waveSpeedSq(speed, high) < 0.5);
  }
  for (const [topo, size, reference] of [
    ["grid", 16, 0.5391419295556261],
    ["icosphere", 2, 0.08429491147398949],
    ["voxel", 8, 0.8434117211290868],
  ]) {
    const r = A.defaultRecipe("nebula", size, 42, false, topo);
    const start = A.start(r);
    let st = start;
    for (let i = 0; i < 16; i++) st = A.step(st, r);
    assert.ok(Math.abs(A.stats(st, 0).sum - reference) < 1e-6, topo);
    r.params.rate = 0.1;
    const slow = A.step(start, r);
    r.params.rate = 1;
    const fast = A.step(start, r);
    assert.notDeepEqual(slow.channels[0], fast.channels[0], topo);
    r.params.feed = 0.45;
    r.params.kill = 0;
    st = A.start(r);
    st.channels.forEach(row => row.fill(0));
    const D = st.size;
    for (let i = 0; i < st.count; i++) {
      const parity = i % D + Math.floor(i / D) % D + Math.floor(i / (D * D));
      st.channels[0][i] = parity % 2 ? -0.001 : 0.001;
    }
    for (let i = 0; i < 128; i++) {
      st = A.step(st, r);
      assert.ok(st.channels[0].every(value => Math.abs(value) < 0.05), topo);
    }
  }
});

test("UniverseSpace icosphere satisfies Euler formula, pole-free 5/6 valence, symmetry, and picking", () => {
  const expectedCounts = [42, 162, 642, 2562];
  for (let lvl = 1; lvl <= 4; lvl++) {
    const mesh = Sp.icosphere(lvl);
    assert.equal(mesh.count, expectedCounts[lvl - 1], `level ${lvl} vertex count`);
    // Euler characteristic V - E + F = 2
    assert.equal(mesh.count - mesh.edgeCount + mesh.faceCount, 2, `level ${lvl} Euler characteristic`);
    let deg5 = 0, deg6 = 0;
    for (let i = 0; i < mesh.count; i++) {
      const r = Math.hypot(mesh.x[i], mesh.y[i], mesh.z[i]);
      assert.ok(Math.abs(r - 1) < 1e-5, "vertices lie on unit sphere");
      const d = mesh.deg[i];
      if (d === 5) deg5++;
      else if (d === 6) deg6++;
      else assert.fail(`unexpected valence ${d} at ${i}`);
      assert.equal(mesh.dualPoly[i].length, d);
      for (let k = 0; k < d; k++) {
        const nb = mesh.adj[i * 6 + k];
        let back = false;
        for (let m = 0; m < mesh.deg[nb]; m++) if (mesh.adj[nb * 6 + m] === i) back = true;
        assert.ok(back, `adjacency must be symmetric (${i} <-> ${nb})`);
      }
    }
    assert.equal(deg5, 12, "exactly 12 pentagon cells on any geodesic icosphere");
    assert.equal(deg6, mesh.count - 12, "all remaining cells are hexagons");
  }
  const m3 = Sp.icosphere(3);
  const proj = Sp.project(m3, 0.4, 0.25, null, 0, 120, 150, 150);
  assert.ok(proj.length > 250 && proj.length < m3.count);
  const front = proj[proj.length - 1];
  assert.equal(Sp.pick(proj, front.cx, front.cy), front.id);
  assert.equal(Sp.pick(proj, 2, 2), -1);
  assert.throws(() => Sp.icosphere(5));
});

test("geodesic icosphere symmetric Laplacian conserves total mass exactly across deg-5 and deg-6 cells", () => {
  const r = A.defaultRecipe("custom", 2, 11, false, "icosphere");
  r.rules = { u: "u + 0.3 * lapU", v: "v + 0.2 * lapV" };
  let st = A.start(r);
  const initialSumU = A.stats(st, 0).sum;
  const initialSumV = A.stats(st, 1).sum;
  for (let i = 0; i < 15; i++) st = A.step(st, r);
  const finalSumU = A.stats(st, 0).sum;
  const finalSumV = A.stats(st, 1).sum;
  assert.ok(Math.abs(finalSumU - initialSumU) < 1e-4, `U conservation drift: ${Math.abs(finalSumU - initialSumU)}`);
  assert.ok(Math.abs(finalSumV - initialSumV) < 1e-4, `V conservation drift: ${Math.abs(finalSumV - initialSumV)}`);
});

test("UniverseArena supports all seven models including geodesic planet, gravity stars, and coupled swarm", () => {
  for (const model of ["coral", "atmosphere", "nebula", "planet", "swarm", "gravity", "custom"]) {
    const r = model === "planet"
      ? A.defaultRecipe(model, 2, 42, false, "icosphere")
      : A.defaultRecipe(model, 24, 42, false, "grid");
    const s0 = A.start(r);
    assert.equal(s0.channels.length, 4);
    const expectedLen = model === "planet" ? 162 : 576;
    assert.equal(s0.count, expectedLen);
    assert.ok(s0.channels.every((ch) => ArrayBuffer.isView(ch) && ch.BYTES_PER_ELEMENT === 4 && ch.length === expectedLen));
    let cur = s0;
    for (let i = 0; i < 6; i++) cur = A.step(cur, r);
    assert.equal(cur.tick, 6);
    if (model === "nebula") {
      const st = A.stats(cur, 0);
      assert.ok(st.min < -0.01 && st.max > 0.01, "nebula wave should carry signed amplitudes");
    }
    if (model === "atmosphere") {
      assert.ok(cur.agents && cur.agents.x.length === 64);
      const moved = Array.from(cur.agents.x).some((x, i) => Math.abs(x - s0.agents.x[i]) > 1e-4);
      assert.ok(moved, "autonomous agents must advect along 2D wind field");
    }
    if (model === "swarm") {
      assert.ok(cur.agents && cur.agents.x.length === 512);
      assert.ok(cur.agentCounts);
      let totalBinned = 0;
      for (let i = 0; i < cur.agentCounts.length; i++) totalBinned += cur.agentCounts[i];
      assert.equal(totalBinned, 512, "spatial bin counts must conserve total agent count");
      assert.ok(A.stats(cur, 0).max > 0.1, "swarm agents must deposit pheromones back into field U");
    }
    if (model === "gravity") {
      assert.ok(cur.agents && cur.agents.x.length === 512);
      assert.ok(cur.agentCounts);
      let totalStars = 0;
      for (let i = 0; i < cur.agentCounts.length; i++) totalStars += cur.agentCounts[i];
      assert.equal(totalStars, 512, "gravity Particle-Mesh bins conserve total star count");
      assert.ok(A.stats(cur, 0).max > 0.2 && A.stats(cur, 3).max > 0.1, "gravity builds potential well and nebula trails");
    }
    if (model === "planet") {
      assert.equal(cur.topology, "icosphere");
      const landVeg = A.stats(cur, 2);
      assert.ok(landVeg.max > 0.01 && landVeg.min === 0, "geodesic planet distinguishes ocean and vegetated land");
    }
  }
  // Spherical Turing coral remains active (non-extinct) over 90 steps on L3 icosphere
  const cr = A.defaultRecipe("coral", 3, 42, true, "icosphere");
  let cst = A.start(cr);
  for (let i = 0; i < 90; i++) cst = A.step(cst, cr);
  assert.ok(A.stats(cst, 1).mean > 0.05 && A.stats(cst, 1).max > 0.15, "spherical coral morphogen stays active");
});

test("single-cell explain() terms sum exactly to the next-step delta across all models and topologies", () => {
  const cases = [
    ["coral", 20, "grid"],
    ["atmosphere", 20, "grid"],
    ["nebula", 20, "grid"],
    ["swarm", 24, "grid"],
    ["gravity", 24, "grid"],
    ["custom", 20, "grid"],
    ["planet", 2, "icosphere"],
    ["coral", 2, "icosphere"],
    ["nebula", 2, "icosphere"],
  ];
  for (const [model, size, topo] of cases) {
    const r = A.defaultRecipe(model, size, 17, false, topo);
    let st = A.start(r);
    for (let i = 0; i < 3; i++) st = A.step(st, r);
    const probe = topo === "icosphere" ? 15 : 10 * size + 10;
    const info = A.explain(st, r, probe);
    assert.ok(info.terms.length >= 1, `${model}/${topo}`);
    assert.ok(Math.abs(info.delta - info.total) < 1e-5, `${model}/${topo}: delta=${info.delta}, total=${info.total}`);
  }
  // Test swarm cell where agents actively deposit pheromones
  const sr = A.defaultRecipe("swarm", 24, 9, false, "grid", 1024);
  let sst = A.start(sr);
  sst = A.step(sst, sr);
  let busyCell = 0;
  for (let i = 0; i < sst.agentCounts.length; i++) if (sst.agentCounts[i] > sst.agentCounts[busyCell]) busyCell = i;
  const sInfo = A.explain(sst, sr, busyCell);
  assert.ok(Math.abs(sInfo.delta - sInfo.total) < 1e-5, `swarm busy cell delta=${sInfo.delta} total=${sInfo.total}`);

  const custom = A.defaultRecipe("coral", 16, 5, true, "grid");
  custom.rules.v = "v + 0.25 * lapV + 0.05 * u";
  const s0 = A.start(custom);
  const info = A.explain(s0, custom, 8 * 16 + 8);
  assert.ok(info.terms.some((t) => t.code === "rule"));
  assert.ok(Math.abs(info.delta - info.total) < 1e-5);
});

test("a field-only probe reads a single local stencil and matches the full step exactly", () => {
  for (const [topology, size] of [["grid", 32], ["icosphere", 2], ["voxel", 12]]) {
    for (const model of ["coral", "nebula", "planet", "custom"]) {
      for (const boundary of ["torus", "clamp"]) {
        const r = A.defaultRecipe(model, size, 42, false, topology);
        if (topology !== "icosphere") r.boundary = boundary;
        const st = A.step(A.start(r), r);
        for (const id of [0, Math.floor(st.count / 2), st.count - 1]) {
          const full = A.step(st, r, id);
          let reads = 0;
          const counted = st.channels.map(row => new Proxy(row, {
            get(target, key) {
              if (typeof key === "string" && /^\d+$/.test(key)) reads++;
              return target[key];
            },
          }));
          const local = A.explain({ ...st, channels: counted }, r, id);
          assert.deepEqual(local, full.explanation);
          assert.equal(Math.fround(local.after), full.next.channels[local.channel][id]);
          assert.ok(reads > 0 && reads <= 7 * 4, model + "/" + topology + ": " + reads);
        }
      }
    }
  }
});

test("packRGBA, unpackRGBA, backend parity comparison, paint/paintCell and CSV round-trip accurately", () => {
  const rA = A.defaultRecipe("coral", 16, 7, false, "grid");
  const rB = A.defaultRecipe("coral", 16, 7, true, "grid");
  const sA = A.start(rA), sB = A.start(rB);
  A.paint(sB, 1, 8, 8, 2, 0.9, "torus");
  assert.ok(Math.abs(sB.channels[1][8 * 16 + 8] - 0.9) < 1e-6);
  const packed = A.packRGBA(sB);
  assert.equal(packed.length, 16 * 16 * 4);
  const clone = A.clone(sA);
  A.unpackRGBA(clone, packed);
  const diff = A.compareBackends(clone, packed, 1);
  assert.equal(diff.maxDiff, 0);
  const table = A.csv(sA, sB, rA, rB).trimEnd().split("\r\n");
  assert.equal(table.length, 3);
  assert.ok(table[0].startsWith("tick,side,topology,cells,agents,u_mean"));

  // Geodesic sphere painting modifies exactly the 1-hop neighborhood
  const pr = A.defaultRecipe("planet", 2, 3, false, "icosphere");
  const ps = A.start(pr);
  A.paintCell(ps, 3, 0, 1, 0.95, "torus");
  assert.ok(Math.abs(ps.channels[3][0] - 0.95) < 1e-6);
  const m2 = Sp.icosphere(2);
  for (let k = 0; k < m2.deg[0]; k++) {
    assert.ok(Math.abs(ps.channels[3][m2.adj[k]] - 0.95) < 1e-6);
  }
});

test("invalid recipes and formulas are rejected before execution", () => {
  const valid = A.defaultRecipe("coral", 32, 1, false, "grid");
  for (const patch of [
    { model: "unknown" },
    { topology: "hyperbolic" },
    { model: "swarm", topology: "icosphere", size: 2 },
    { topology: "icosphere", size: 64 },
    { size: 8 },
    { size: 512 },
    { seed: -1 },
    { boundary: "infinite" },
    { agentCount: 5000 },
    { params: { ...valid.params, feed: 99 } },
    { rules: { u: "alert(1)" } },
    { rules: { w: "0.5" } },
  ]) {
    assert.throws(() => A.validateRecipe({ ...valid, ...patch }), JSON.stringify(patch));
  }
});

test("UniverseShader emits valid GLSL ES 3.00 shaders for all grid models, custom rules, and color curves", () => {
  for (const model of ["coral", "planet", "atmosphere", "nebula", "custom"]) {
    for (const boundary of ["torus", "clamp"]) {
      const r = A.defaultRecipe(model, 32, 1, false, "grid");
      r.boundary = boundary;
      const src = S.buildSimShader(r);
      assert.ok(src.startsWith("#version 300 es"), model);
      assert.ok(src.includes("out vec4 oState;"));
      assert.doesNotMatch(src, /\bundefined\b|\bNaN\b/);
    }
  }
  const lensSrc = S.buildLensShader("sqrt(x) * 0.8 + 0.1");
  assert.ok(lensSrc.startsWith("#version 300 es"));
  assert.ok(lensSrc.includes("sqrt(x)"));
  assert.doesNotMatch(lensSrc, /\bundefined\b|\bNaN\b/);
  assert.deepEqual(copy(Object.keys(S.palettes).sort()), ["aurora", "dusk", "ink", "lagoon", "nebula", "vermilion"]);
});

test("UniverseArena.exhibit builds a self-contained offline HTML exhibit with strict escaping and raster checks", () => {
  const rA = A.defaultRecipe("planet", 2, 11, false, "icosphere");
  const rB = A.defaultRecipe("planet", 2, 11, true, "icosphere");
  const sA = A.step(A.start(rA), rA), sB = A.step(A.start(rB), rB);
  const px = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const html = A.exhibit({
    stateA: sA, stateB: sB, recipeA: rA, recipeB: rB,
    view: { probe: 5, curve: "x</script><img onerror=alert(1)>" },
    shotA: px, shotB: px, english: false
  });
  assert.ok(html.startsWith("<!doctype html>"));
  assert.ok(html.includes('id="occ-session"'));
  const sessionFrom = page => JSON.parse(page.match(/<script id="occ-session" type="application\/json">([\s\S]+?)<\/script>/)[1]);
  assert.equal(sessionFrom(html).version, "occ-universe-1");
  const session = { version: "occ-universe-2", steps: 1, edits: [{ label: "</script><img>" }] };
  const withSession = A.exhibit({
    stateA: sA, stateB: sB, recipeA: rA, recipeB: rB, view: { probe: 5 },
    shotA: px, shotB: px, english: false, session,
  });
  assert.deepEqual(sessionFrom(withSession), session);
  assert.doesNotMatch(withSession, /<\/script><img/i);
  assert.doesNotMatch(html, /<\/script><img/i);
  assert.doesNotMatch(html, /https?:\/\//i);
  assert.throws(() => A.exhibit({
    stateA: sA, stateB: sB, recipeA: rA, recipeB: rB,
    view: { probe: 0, curve: "x" },
    shotA: "https://evil.example/a.png", shotB: px, english: true
  }), /Invalid raster/);
  // Multi-frame interactive exhibit embeds timeline slider, play button, trend SVG, and paper theme
  const multi = A.exhibit({
    stateA: sA, stateB: sB, recipeA: rA, recipeB: rB,
    view: { probe: 5, channel: 2, lens: "engraving", curve: "x" },
    shotA: px, shotB: px, english: true, theme: "paper",
    frames: [
      { tick: 0, shotA: px, shotB: px, meanA: 0.1, meanB: 0.1 },
      { tick: 12, shotA: px, shotB: px, meanA: 0.15, meanB: 0.22 },
    ],
  });
  assert.ok(multi.includes('id="ex-tl"') && multi.includes('id="ex-play"') && multi.includes('id="ex-svg"'));
  assert.ok(multi.includes("#f3ede0"), "paper theme background applied in exhibit");
});

test("UniverseArena.createTimeline supports scrubbing, bounded retention, and clean branching/forking", () => {
  const rA = A.defaultRecipe("coral", 16, 4, false, "grid");
  const rB = A.defaultRecipe("coral", 16, 4, true, "grid");
  let a = A.start(rA), b = A.start(rB);
  const tl = A.createTimeline(a, b, 5);
  for (let i = 0; i < 6; i++) {
    a = A.step(a, rA); b = A.step(b, rB);
    tl.record(a, b);
  }
  // Bounded to 5 frames: ticks 2..6
  assert.equal(tl.length, 5);
  assert.deepEqual(copy(tl.series(1).ticks), [2, 3, 4, 5, 6]);
  // Scrub back to index 1 (tick 3)
  const mid = tl.seek(1);
  assert.equal(mid.tick, 3);
  assert.equal(tl.forked, true);
  // Fork from tick 3 by mutating B and stepping
  const snap = tl.snapshot();
  const b2 = A.step(mid.stateB, { ...rB, params: { ...rB.params, feed: 0.08 } });
  const a2 = A.step(mid.stateA, rA);
  tl.record(a2, b2);
  assert.equal(tl.length, 3);
  assert.deepEqual(copy(tl.series(1).ticks), [2, 3, 4]);
  // Restore snapshot recovers original branch
  tl.restore(snap);
  assert.equal(tl.length, 5);
  assert.equal(tl.cursor, 1);
});

test("undo and restore share immutable history and preserve branch metadata without leaking mutable arrays", () => {
  const r = A.defaultRecipe("swarm", 16);
  const s = A.start(r);
  const meta = Object.freeze({ label: "origin" });
  const tl = A.createTimeline(s, s, 3, meta);
  const second = Object.freeze({ label: "branch" });
  const next = A.step(s, r);
  tl.record(next, next, second);
  const first = tl.snapshot();
  tl.record(A.step(next, r), next);
  const secondSnap = tl.snapshot();
  assert.equal(first.frames[0], secondSnap.frames[0]);
  assert.equal(first.frames[1].meta, second);
  const restored = A.createTimeline(s, s, 3);
  restored.restore(first);
  assert.equal(restored.snapshot().frames[0], first.frames[0]);
  assert.equal(restored.seek(0).meta, meta);
  assert.equal(restored.seek(1).meta, second);
  first.frames[1].b.channels[0][0] = 321;
  restored.frameAt(1).b.agents.x[0] = 321;
  restored.seek(1).stateB.agentCounts.fill(321);
  assert.deepEqual(restored.seek(1).stateB, next);
  assert.deepEqual(tl.seek(1).stateB, next);
  tl.record(s, s);
  assert.equal(first.frames.length, 2);
});

test("kymograph slices are independent, follow the voxel depth and do not move the cursor", () => {
  for (const [topo, size] of [["grid", 16], ["icosphere", 2], ["voxel", 8]]) {
    const r = A.defaultRecipe("custom", size, 1, false, topo);
    const a = A.start(r), b = A.clone(a);
    a.channels[0].fill(0.5);
    b.channels[0].fill(0.75);
    if (topo === "voxel") b.channels[0].fill(1, size ** 2, 2 * size ** 2);
    const bins = topo === "icosphere" ? 72 : size;
    const tl = A.createTimeline(a, b);
    tl.record(a, b);
    const row = tl.sliceAt(0, "b", 0, bins, 1);
    assert.equal(row.length, bins);
    assert.ok(row.every(v => v === (topo === "voxel" ? 1 : 0.75)));
    row[0] = -22;
    assert.equal(tl.sliceAt(0, "b", 0, bins)[0], 0.75);
    assert.equal(tl.sliceAt(0, "a", 0, bins)[0], 0.5);
    assert.equal(tl.cursor, 1);
  }
});

test("3D voxel topology runs 6-neighbor diffusion with exact explain() closure, mass conservation, and Raymarching shader", () => {
  const cr = A.defaultRecipe("coral", 12, 42, true, "voxel");
  let cst = A.start(cr);
  assert.equal(cst.topology, "voxel");
  assert.equal(cst.count, 12 * 12 * 12);
  for (let i = 0; i < 6; i++) cst = A.step(cst, cr);
  const centerId = (6 * 12 + 6) * 12 + 6;
  const info = A.explain(cst, cr, centerId);
  assert.ok(info.terms.length >= 3);
  assert.ok(Math.abs(info.delta - info.total) < 1e-5, `voxel explain drift=${Math.abs(info.delta - info.total)}`);
  // Pure 3D diffusion conserves mass across all 12^3 voxels
  const dr = A.defaultRecipe("custom", 10, 9, false, "voxel");
  dr.rules = { u: "u + 0.3 * lapU", v: "v + 0.2 * lapV" };
  let dst = A.start(dr);
  const sum0 = A.stats(dst, 0).sum;
  for (let i = 0; i < 10; i++) dst = A.step(dst, dr);
  assert.ok(Math.abs(A.stats(dst, 0).sum - sum0) < 1e-4, "3D voxel diffusion conserves total mass");
  // Volumetric Raymarching shader emits valid GLSL ES 3.00 sampler3D program
  const vShader = S.buildVoxelShader("sqrt(x)");
  assert.ok(vShader.startsWith("#version 300 es") && vShader.includes("sampler3D uVol") && vShader.includes("sqrt(x)"));
  assert.doesNotMatch(vShader, /\bundefined\b|\bNaN\b/);
});

test("UniverseShader.stepBudget throttles smoothly on slow hardware without changing step integrality", () => {
  assert.deepEqual(copy(S.stepBudget(12, 4, true)), { batch: 4, delayMs: 0, bypassFx: false });
  assert.deepEqual(copy(S.stepBudget(50, 4, true)), { batch: 2, delayMs: 0, bypassFx: true });
  assert.deepEqual(copy(S.stepBudget(60, 2, true)), { batch: 1, delayMs: 0, bypassFx: true });
  assert.deepEqual(copy(S.stepBudget(100, 1, true)), { batch: 1, delayMs: 50, bypassFx: true });
  assert.deepEqual(copy(S.stepBudget(10, 1, true)), { batch: 2, delayMs: 0, bypassFx: false });
  assert.deepEqual(copy(S.stepBudget(20, 4, false)), { batch: 1, delayMs: 0, bypassFx: false });
  assert.deepEqual(copy(S.stepBudget(80, 1, false)), { batch: 1, delayMs: 50, bypassFx: true });
});

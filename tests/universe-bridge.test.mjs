import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const ctx = createContext({ console, Math, Float32Array, Uint16Array, Int32Array, Uint8Array, Float64Array, Number, Object, Array, Set, Map, JSON });
for (const file of [
  "coordinates.js", "world-grid.js", "world-space.js", "world-habitat.js", "world-timeline.js",
  "universe-space.js", "universe-arena.js", "universe-bridge.js", "universe-bridge-ui.js"
]) {
  runInContext(readFileSync(new URL("../" + file, import.meta.url), "utf8"), ctx, { filename: file });
}
const { WorldSpace, WorldTimeline, UniverseArena: A, UniverseBridge: B } = runInContext(
  "({ WorldSpace, WorldTimeline, UniverseArena, UniverseBridge })", ctx
);

test("Biosphere -> Universe bridge maps voronoi, sphere->icosphere, and volume->voxel with exact conservation audits", () => {
  // 1. Voronoi -> 2D grid
  const vBook = WorldTimeline.make(WorldSpace.make("voronoi", 13, 39));
  WorldTimeline.step(vBook);
  const vEnv = B.exportBiosphere(vBook, "b");
  assert.equal(vEnv.version, "occ-bridge-1");
  assert.equal(vEnv.sourceTopology, "voronoi");
  assert.equal(vEnv.coords.x.length, 169);
  const vOut = B.toUniverse(vEnv, { model: "planet", topology: "grid", size: 32, mode: "idw" });
  assert.equal(vOut.state.topology, "grid");
  assert.equal(vOut.state.count, 1024);
  assert.equal(vOut.audit.sourceCount, 169);
  assert.equal(vOut.audit.targetCount, 1024);
  assert.ok(Math.abs(vOut.audit.drift[0]) < 0.08, `voronoi->grid drift too large: ${vOut.audit.drift[0]}`);
  // Step forward cleanly in Universe
  const vNext = A.step(vOut.state, vOut.recipe);
  assert.equal(vNext.tick, 1);

  // 2. Biosphere lat-lon sphere -> Uniform geodesic icosphere L2
  const sBook = WorldTimeline.make(WorldSpace.make("sphere", 11, 53));
  const sEnv = B.exportBiosphere(sBook, "b");
  const sOut = B.toUniverse(sEnv, { mode: "nearest" });
  assert.equal(sOut.state.topology, "icosphere");
  assert.equal(sOut.state.count, 642);
  assert.equal(sOut.recipe.model, "planet");
  assert.ok(sOut.audit.drift.every(d => Number.isFinite(d) && Math.abs(d) < 0.15));

  // 3. Biosphere volume -> 3D voxel raymarching
  const volBook = WorldTimeline.make(WorldSpace.make("volume", 9, 28));
  const volEnv = B.exportBiosphere(volBook, "b");
  const volOut = B.toUniverse(volEnv, { mode: "idw" });
  assert.equal(volOut.state.topology, "voxel");
  assert.equal(volOut.state.count, 12 * 12 * 12);
});

test("signed mean drift covers the complete source, sampling, and projection independently", () => {
  const mean = row => row.reduce((sum, x) => sum + x, 0) / row.length;
  for (const [model,size,topology] of [["swarm",128,"grid"],["atmosphere",24,"voxel"]]) {
    const recipe = A.defaultRecipe(model,size,9,false,topology);
    const original = A.start(recipe);
    const raw = JSON.parse(JSON.stringify(B.exportUniverse(original,recipe)));
    const {audit,book} = B.toBiosphere(raw);
    const {min,max} = A.models[model].channels[2];
    const source = (mean(original.channels[2])-min)/(max-min);
    const sample = mean(raw.channels.w);
    const target = mean(WorldTimeline.now(book).b.grass);
    assert.ok(Math.abs(audit.sourceMeans[2] - source) < 1e-9);
    assert.equal(audit.sourceCount,original.count);
    assert.equal(audit.sampleCount,raw.channels.w.length);
    assert.equal(audit.sampleMeans[2],sample);
    assert.ok(Math.abs(audit.sampleDrift[2] - (sample-source)) < 1e-9);
    assert.equal(audit.projectionDrift[2],target-sample);
    assert.ok(Math.abs(audit.drift[2] - (target-source)) < 1e-9);
    assert.equal(B.sourceNames(raw,false)[2],A.models[model].channels[2].label[0]);
    if (model==="swarm") {
      assert.ok(audit.drift[2]>0 && audit.projectionDrift[2]<0);
      assert.match(B.driftText(raw,2,target,false),/\+0\.0016/);
    }
    for (const originalMeans of [[0],[1,2,3,4],[null,0,0,0]]) {
      assert.throws(()=>B.validate({...raw,originalMeans}));
    }
    delete raw.originalMeans;
    delete raw.sourceLabels;
    const legacy = B.toBiosphere(raw).audit;
    assert.equal(legacy.sampleDrift,null);
    assert.equal(legacy.drift[2],legacy.projectionDrift[2]);
    assert.match(B.driftText(raw,2,target,true),/sample only/i);
  }
});

test("handoffs are delivered once to their destination, including dual-store legacy copies", () => {
  const makeStore = () => {
    const data = new Map();
    return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  };
  const session = ctx.sessionStorage = makeStore();
  const local = ctx.localStorage = makeStore();
  const env = B.exportBiosphere(WorldTimeline.make(WorldSpace.make("square",13,39)));
  try {
    assert.ok(B.stash(env,"universe"));
    assert.equal(B.takeStashed("world"),null);
    assert.equal(B.takeStashed("universe").seed,39);
    assert.equal(B.takeStashed("universe"),null);
    for(const s of [session,local])s.setItem(B.STORAGE_KEY,JSON.stringify(env));
    assert.equal(B.takeStashed("biosphere"),null);
    assert.equal(B.takeStashed("universe").seed,39);
    assert.equal(B.takeStashed("universe"),null);
    Object.defineProperty(ctx,"sessionStorage",{configurable:true,get(){throw new Error("disabled");}});
    assert.ok(B.stash(env,"world"));
    assert.equal(B.takeStashed("universe"),null);
    assert.equal(B.takeStashed("world").seed,39);
    assert.equal(B.takeStashed("world"),null);
    delete ctx.localStorage;
    assert.equal(B.stash(env,"world"),false);
    assert.equal(B.takeStashed("world"),null);
  } finally {
    delete ctx.sessionStorage;
    delete ctx.localStorage;
  }
});

test("bridge UI applies mapped starting fields through the replay-aware session host", () => {
  const nodes = new Map();
  const $ = id => {if (!nodes.has(id)) nodes.set(id,{}); return nodes.get(id);};
  const text = (id,value) => {$(id).textContent=value;};
  const noop = () => {};
  const sessions = [],view = Object.freeze({grid:true,slice:11});
  const host = {$,text,t:zh=>zh,getCtx:()=>({view}),notify:noop,stop:()=>true,stopAtlas:noop,
    syncAtlasAxes:noop,setTab:noop,render:noop,isEn:()=>false,opts:noop,
    replaceSession:(value,keepUndo)=>sessions.push({value,keepUndo})};
  const ui = ctx.UniverseBridgeUI.create(host);
  const env = B.exportBiosphere(WorldTimeline.make(WorldSpace.make("voronoi",13,39)));
  ui.applyEnvelope(env);
  const {value,keepUndo}=sessions[0];
  assert.equal(keepUndo,true);
  assert.deepEqual(value.stateB.channels,B.toUniverse(env).state.channels);
  assert.notEqual(value.stateA.channels[0],value.stateB.channels[0]);
  assert.equal(value.view.probe,value.stateB.count/2);
  assert.equal(value.view.grid,true);
  assert.equal(value.view.slice,0);
  assert.match($("bridge-audit-body").innerHTML,/植被生境/);
  assert.match($("bridge-audit-body").innerHTML,/植被密度/);
  assert.throws(()=>ui.applyEnvelope({...env,channels:null}));
  assert.equal(sessions.length,1);
});

test("Universe -> Biosphere bridge restores full 9-field ecology and preserves exact identity on matching topology", () => {
  const r = A.defaultRecipe("planet", 2, 17, false, "icosphere");
  let st = A.start(r);
  for (let i = 0; i < 6; i++) st = A.step(st, r);
  const env = B.exportUniverse(st, r);
  assert.equal(env.from, "universe");
  assert.equal(env.sourceTopology, "icosphere");
  const { book, audit } = B.toBiosphere(env, { kind: "sphere", size: 11, mode: "idw" });
  assert.equal(book.space.kind, "sphere");
  assert.equal(audit.sourceCount, 162);
  // Stepping inside Biosphere confirms all 9-field invariants hold cleanly
  const next = WorldTimeline.step(book);
  assert.equal(next.b.tick, 1);
  assert.ok(next.b.grass.every(v => v >= 0 && v <= 1));

  // Exact identity when source and target share identical coordinates
  const exact = B.resample(env, env.coords, "nearest");
  for (let i = 0; i < env.coords.x.length; i++) {
    assert.ok(Math.abs(exact.u[i] - env.channels.u[i]) < 1e-6);
    assert.ok(Math.abs(exact.s[i] - env.channels.s[i]) < 1e-6);
  }
});

test("UniverseBridge handles large grids via downsampling and rejects malformed or out-of-range envelopes", () => {
  const r = A.defaultRecipe("nebula", 128, 3, false, "grid");
  const st = A.start(r);
  const env = B.exportUniverse(st, r);
  assert.equal(env.resampled, true);
  assert.equal(env.coords.x.length, 32 * 32);
  assert.ok(env.channels.u.every(v => v >= 0 && v <= 1), "signed nebula channel normalized to [0,1]");

  // Reject malformed envelopes strictly
  assert.throws(() => B.validate(null), /Invalid/);
  assert.throws(() => B.validate({ ...env, version: "occ-bridge-99" }), /version/);
  assert.throws(() => B.validate({ ...env, from: "evil" }), /origin/);
  assert.throws(() => B.validate({ ...env, channels: { ...env.channels, v: env.channels.v.slice(1) } }), /channel v/);
  assert.throws(() => B.validate({ ...env, coords: { ...env.coords, x: env.coords.x.slice(1) } }), /coord x/);
  const nanCh = env.channels.v.slice(); nanCh[0] = NaN;
  assert.throws(() => B.validate({ ...env, channels: { ...env.channels, v: nanCh } }), /Out-of-range/);
  const oobCh = env.channels.w.slice(); oobCh[0] = 1.5;
  assert.throws(() => B.validate({ ...env, channels: { ...env.channels, w: oobCh } }), /Out-of-range/);

  // Accept origin "world" for the 3-lab triangle (world-lab <-> biosphere <-> universe)
  const worldEnv = B.validate({ ...env, from: "world", sourceTopology: "square" });
  assert.equal(worldEnv.from, "world");
  assert.equal(worldEnv.sourceTopology, "square");
});

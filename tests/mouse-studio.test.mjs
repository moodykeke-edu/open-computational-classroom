import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const html = read("mission.html");
const scripts = ["maze-engine", "mission-scenes", "mission-art", "mission-ui", "mission-scale"].map(name => read(name + ".js")).join("\n");
const config = { mass: 100, force: 0.4, grip: 6, speed: 2, turn: 0.3 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " vs " + b);

test("the same motion gives triangular and capped speed curves, stopped turns and the robot position", () => {
  const { Engine, mouseMotion } = runInNewContext(read("maze-engine.js") + "\n" + read("mission-art.js") + "\n({ Engine:Maze.Engine, mouseMotion })");
  const route = Engine.mouseTiming([0, 1, 2, 11, 20, 29, 38, 47, 56, 65, 74], config);
  const { points, at } = mouseMotion(route, 4, config.turn);
  near(at(0).speed, 0);
  near(at(.15).x, 37.5);
  near(at(.3).speed, 1.2);
  near(at(.45).x, 112.5);
  assert.equal(at(.45).phase, "brake");
  near(at(.75).speed, 0);
  near(at(.75).angle, -45);
  near(at(.75).x, 125);
  assert.equal(at(.75).phase, "turn");
  near(at(1.51).speed, 2);
  near(at(1.51).y, 225);
  assert.equal(at(1.51).phase, "cruise");
  near(at(route.seconds).y, 25);
  assert.equal(at(route.seconds).phase, "done");
  let distance = 0;
  for (let j = 1; j < points.length; j++) {
    const [t0, v0] = points[j - 1], [t1, v1] = points[j];
    assert.ok(t1 >= t0);
    near(at((t1 + t0) / 2).speed, (v1 + v0) / 2);
    distance += (t1 - t0) * (v0 + v1) / 2;
  }
  near(distance, route.steps * .18);
  const turnBack = Engine.mouseTiming([0, 1, 0], config);
  const midway = mouseMotion(turnBack, 4, .3).at(turnBack.seconds / 2);
  assert.equal(midway.phase, "turn");
  near(Math.cos(midway.angle * Math.PI / 180), 0);
  const instant = Engine.mouseTiming([0, 1, 10], { ...config, turn: 0 });
  const corner = mouseMotion(instant, 4, 0).at(instant.segments[0].seconds);
  near(corner.speed, 0);
  near(corner.angle, -90);
});

function studio(search = "?mission=mouse") {
  const node = tag => ({
    tag, children: [], dataset: {}, style: {},
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    setAttribute(k, v) { this[k] = String(v); },
    addEventListener(k, fn) {
      const prior = this[k];
      this[k] = event => { prior?.(event); fn(event); };
    }
  });
  const ids = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, node(id)]));
  let time = 0, frame = null;
  const app = {
    document: { ...node(), getElementById: id => ids[id], querySelectorAll: () => [], documentElement: {},
      createElement: node, createElementNS: (_, tag) => node(tag) },
    performance: { now: () => time },
    window: node(), location: { search }, URLSearchParams, clearInterval,
    requestAnimationFrame(fn) { assert.equal(frame, null); frame = fn; return 1; },
    cancelAnimationFrame(id) { assert.equal(id, 1); frame = null; }
  };
  runInNewContext(scripts, app);
  const all = root => [root, ...root.children.flatMap(all)];
  const tools = () => all(ids.missionTools);
  const press = label => {
    const b = tools().find(n => n.tag === "button" && n.textContent === label && !n.hidden);
    assert.ok(b, label);
    b.onclick();
  };
  function adjust(key, value) {
    const el = tools().find(n => n.tag === "input" && n.dataset.mouse === key);
    el.value = String(value);
    el.oninput();
    return el;
  }
  return { ids, app, tools, press, adjust, paused: () => !frame,
    record: () => JSON.parse(JSON.stringify(app.mazeRecord(true))),
    advance(ms) { time += ms; const tick = frame; frame = null; tick(time); } };
}

test("play, external pause, slow motion and scrubbing share one clock and reveal only on request or arrival", () => {
  const { ids, app, tools, press, advance, paused, adjust, record } = studio();
  const clock = () => tools().find(n => n.tag === "input" && !n.dataset.mouse)["aria-valuetext"];
  press("同时发车");
  advance(750);
  assert.match(clock(), /0\.75 s 近路 0\.00 m\/s 转向 · 外圈 1\.16 m\/s 刹车/);
  app.window.occPause();
  assert.ok(paused());
  press("慢放 ¼×");
  press("继续");
  advance(400);
  press("暂停");
  assert.match(clock(), /^0\.85 s/);
  assert.equal(record().timed, false);
  press("继续");
  adjust(undefined, 0);
  assert.ok(paused());
  assert.match(clock(), /^0\.00 s/);
  press("同时发车");
  advance(17000);
  assert.ok(paused());
  assert.equal(record().timed, true);
  assert.match(ids.missionResult.textContent, /外圈快了 0\.197 秒.*\n.*0\.2015/);
  press("再跑一次");
  advance(300);
  adjust("speed", .4);
  assert.ok(paused());
  assert.match(ids.missionResult.textContent, /0\.60 秒/);
  press("再跑一次");
  ids.missionBack.onclick();
  assert.ok(paused());
  assert.equal(record().reality, false);
});

test("tuning changes the measured winner, survives save and print, and never mutates the sketch", () => {
  const { ids, app, press, adjust, record } = studio();
  const baseline = record();
  press("看用时");
  for (const [key, value] of Object.entries({ mass: 50, force: .8, grip: 16 })) adjust(key, value);
  assert.match(ids.missionResult.textContent, /近路快了/);
  adjust("speed", 1.8);
  adjust("turn", .26);
  const tuned = record();
  assert.deepEqual(tuned.mouseConfig, { mass: 50, force: .8, grip: 16, speed: 1.8, turn: .26 });
  assert.match(ids.paperState.textContent, /50 g.*0\.80 N.*16\.0 m\/s².*1\.8 m\/s.*0\.26 s/);
  const other = studio();
  other.app.loadMazeRecord(tuned, true);
  assert.deepEqual(other.record(), tuned);
  assert.equal(other.ids.paperState.textContent, ids.paperState.textContent);
  assert.equal(other.app.readSetup().timed, false);
  for (const patch of [{ mass: 0 }, { force: 1.1 }, { grip: 0 }, { speed: 5 }, { turn: -.1 },
    { mass: 50.4 }, { force: .805 }, { grip: 15.99 }, { speed: 1.82 }, { turn: .2015 }]) {
    assert.throws(() => app.loadMazeRecord({ ...tuned, mouseConfig: { ...tuned.mouseConfig, ...patch } }, true), /Invalid/);
    assert.deepEqual(record(), tuned);
  }
  press("拓展 · 原图复赛");
  assert.deepEqual(record().plan, baseline.plan);
  assert.deepEqual(record().mouseConfig, tuned.mouseConfig);
  press("同时发车");
  press("看用时");
  press("经典赛道（默认）");
  press("恢复默认参数");
  assert.deepEqual(record(), baseline);
});

test("English controls support a zero turn and an unreachable sketch can always return to the classic track", () => {
  const { ids, app, press, adjust, record, advance } = studio("?mission=mouse&lang=en");
  adjust("turn", 0);
  press("Show times");
  assert.match(ids.missionResult.textContent, /Shortcut wins.*\nBreak-even/);
  const saved = record();
  const { start, end } = saved.plan;
  const terrain = Array(81).fill(0);
  for (const [x, y] of [start, end]) terrain[x + 9 * y] = 1;
  app.loadMazeRecord({ ...saved, userEdited: true, track: "own", plan: { start, end, terrain } }, true);
  assert.match(ids.missionResult.textContent, /No path/);
  press("Test track (default)");
  press("Race both");
  advance(30);
  app.document.hidden = true;
  app.document.visibilitychange();
  app.document.hidden = false;
  press("Resume");
  app.window.pagehide();
  press("Resume");
  press("Pause");
});

test("contest layers, zoom and playback never change the maze or the saved result", () => {
  const { app, ids, tools, record, press, advance, adjust } = studio("?mission=mouse&track=jp22");
  const source = record();
  assert.equal(source.track, "jp22");
  press("只看迷宫");
  press("放大赛图");
  press("快放 8×");
  press("同时发车");
  advance(500);
  press("暂停");
  const clock = tools().find(n => n.tag === "input" && !n.dataset.mouse);
  assert.match(clock["aria-valuetext"], /^4\.00 s/);
  press("适应窗口");
  press("只看最少格");
  press("只看最短用时");
  press("双线对照");
  assert.deepEqual(record(), source);
  press("看用时");
  assert.match(ids.missionResult.textContent, /4\.191 秒.*10 格.*8 弯/);
  adjust("mass", 110);
  const saved = record(), result = ids.missionResult.textContent;
  const choice = tools().find(n=>n.id==="mouseContest");
  choice.value = "jp22s";
  choice.onchange();
  assert.equal(record().track, "jp22s");
  assert.equal(record().timed, false);
  app.loadMazeRecord(saved, true);
  assert.deepEqual(record(), saved);
  assert.equal(ids.missionResult.textContent, result);
  assert.throws(()=>app.loadMazeRecord({...saved,track:"forged"},true),/Invalid/);
  assert.deepEqual(record(), saved);
});

/**
 * [INPUT]: 依赖 records.js, universe.js, biosphere.js, territory-ui.js, classroom.js 与各核心 HTML 页面
 * [OUTPUT]: 对外提供大屏字号、翻页笔、统一明暗主题与入口清晰化的全量回归测试
 * [POS]: tests/ 下专门守护 Issue #1 / #2 / #3 教学协作体验契约的测试套件
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");

function makeStorage(throwing = false) {
  const store = new Map();
  return {
    getItem(k) {
      if (throwing) throw new Error("SecurityError");
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      if (throwing) throw new Error("SecurityError");
      store.set(k, String(v));
    },
    removeItem(k) {
      if (throwing) throw new Error("SecurityError");
      store.delete(k);
    }
  };
}

function openRecordsEnv({ lab = "life", search = "?mode=demo", stream = null, storageThrow = false, darkOS = false } = {}) {
  const controls = new Map(), rootClasses = new Set(), keys = [];
  const rootClassList = {
    contains: name => rootClasses.has(name),
    remove: name => rootClasses.delete(name),
    toggle(name, on = !rootClasses.has(name)) { if (on) rootClasses.add(name); else rootClasses.delete(name); }
  };
  let openDialog = null;
  const makeNode = (id = "") => {
    const localClasses = new Set();
    const el = {
      id, value: "1", disabled: false, hidden: false, children: [], attrs: {}, dataset: {},
      classList: {
        contains: name => localClasses.has(name),
        remove: name => localClasses.delete(name),
        toggle(name, on = !localClasses.has(name)) { if (on) localClasses.add(name); else localClasses.delete(name); }
      },
      add(option) { this.option = option; },
      blur() {}, select() {}, append() {}, prepend() {}, before() {}, after() {}, replaceWith() {}, insertBefore() {}, addEventListener() {},
      closest: selector => selector === "[data-dock-speed]" ? get("speed-holder") : null, contains: () => false,
      querySelector: s => get(s.slice(1)),
      querySelectorAll: () => [],
      setAttribute(k, v) { this.attrs[k] = String(v); this[k] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      click() { if (!this.disabled && this.onclick) this.onclick(); }
    };
    if (id) controls.set(id, el);
    return el;
  };
  function get(id) {
    if (!controls.has(id)) makeNode(id);
    return controls.get(id);
  }
  const root = { lang: "zh-CN", dataset: {}, attrs: {}, classList: rootClassList, setAttribute(k, v) { this.attrs[k] = String(v); } };
  const document = {
    currentScript: { dataset: { lab } },
    documentElement: root,
    body: makeNode("body"),
    createElement: () => makeNode(),
    createComment: () => makeNode(),
    querySelector: s => (s === "dialog[open]" ? openDialog : get(s)),
    querySelectorAll: () => [],
    getElementById: get,
    addEventListener(type, fn) { if (type === "keydown") keys.push(fn); }
  };
  const storage = makeStorage(storageThrow);
  const windowObj = {
    occStream: stream,
    localStorage: storage,
    matchMedia: () => ({ matches: darkOS, addEventListener() {} }),
    addEventListener() {},
    dispatchEvent() {}
  };
  vm.runInNewContext(read("records.js"), {
    window: windowObj, document, location: { search, href: "https://example.invalid/lab.html" + search },
    history: { replaceState() {} },
    Option: class { constructor(text, value) { this.textContent = text; this.value = value; } },
    URL, URLSearchParams, Event, setTimeout: () => 1, clearTimeout() {}
  });
  const press = (key, extra = {}) => {
    const ev = { key, target: document.body, repeat: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of keys) fn(ev);
    return ev;
  };
  return { get, root, rootClasses, press, storage, setDialog: d => { openDialog = d; } };
}

test("records.js presenter remote steps safely in demo mode, ignores repeat and dialogs, and preserves native scroll in explain mode", () => {
  let current = 0n, max = 3n, steps = 0;
  const stream = {
    label: ["推演", "Run"], delay: 100,
    step() { if (current >= max) return false; current++; steps++; return true; },
    reset() { current = 0n; steps = 0; },
    history: () => ({ min: 0n, current, max }),
    seek: n => { current = n; }
  };
  const env = openRecordsEnv({ lab: "life", search: "?mode=demo", stream });

  // PageDown advances once, repeat is ignored (no accidental burst or reset)
  const ev1 = env.press("PageDown");
  assert.equal(ev1.defaultPrevented, true);
  assert.equal(steps, 1);
  assert.equal(current, 1n);

  const evRep = env.press("PageDown", { repeat: true });
  assert.equal(evRep.defaultPrevented, true);
  assert.equal(steps, 1);

  // PageUp steps back one frame along history
  const evBack = env.press("PageUp");
  assert.equal(evBack.defaultPrevented, true);
  assert.equal(current, 0n);

  // Boundary clamp at min: PageUp stays at 0 without error
  env.press("PageUp");
  assert.equal(current, 0n);

  // Interactive inputs and open dialogs must never be hijacked
  const inputTarget = { closest: sel => sel.includes("input") };
  const evInput = env.press("PageDown", { target: inputTarget });
  assert.equal(evInput.defaultPrevented, false);
  assert.equal(steps, 1);

  env.setDialog({ open: true });
  const evDlg = env.press("PageDown");
  assert.equal(evDlg.defaultPrevented, false);
  assert.equal(steps, 1);
  env.setDialog(null);

  // Explain mode preserves native PageDown / PageUp scrolling
  env.get("occ-mode").click();
  assert.equal(env.rootClasses.has("occ-demo"), false);
  const evExplain = env.press("PageDown");
  assert.equal(evExplain.defaultPrevented, false);
  assert.equal(steps, 1);

  const rules = openRecordsEnv({ lab: "rules" });
  let row = 0;
  rules.get("live-step").onclick = () => row++;
  rules.get("live-back").onclick = () => row--;
  rules.press("PageDown");
  assert.equal(row, 1);
  rules.press("PageUp");
  assert.equal(row, 0);
  rules.get("live").hidden = true;
  assert.equal(rules.press("PageUp").defaultPrevented, false);
  assert.equal(rules.press("PageDown").defaultPrevented, false);
  assert.equal(openRecordsEnv({ lab: "timber" }).press("PageUp").defaultPrevented, false);
  assert.doesNotMatch(read("rules-lab.html"), /html\.occ-simple #identify/);
});

test("records.js theme and projector controls persist preferences and degrade cleanly when localStorage throws", () => {
  const safe = openRecordsEnv({ lab: "maze", search: "?mode=demo&theme=light&stage=large", storageThrow: true });
  assert.equal(safe.root.dataset.theme, "light");
  assert.equal(safe.rootClasses.has("occ-projector"), true);

  // Clicking toggles cycles light -> dark -> auto without throwing even when storage fails
  safe.get("occ-theme").click();
  assert.equal(safe.root.dataset.theme, "dark");
  safe.get("occ-projector").click();
  assert.equal(safe.rootClasses.has("occ-projector"), false);

  // Standard storage persists preferences for sibling pages
  const normal = openRecordsEnv({ lab: "ant", search: "?mode=demo", storageThrow: false, darkOS: false });
  assert.equal(normal.root.dataset.theme, "light");
  normal.get("occ-theme").click(); // auto -> light
  assert.equal(normal.storage.getItem("occ-theme"), "light");
  normal.get("occ-theme").click(); // light -> dark
  assert.equal(normal.storage.getItem("occ-theme"), "dark");
  assert.equal(normal.root.dataset.theme, "dark");
  normal.get("occ-projector").click();
  assert.equal(normal.storage.getItem("occ-projector"), "on");
});

test("universe theme toggle preserves exact simulation state and presenter remote steps forward and back safely", () => {
  const noop = () => {}, elements = {}, keys = [];
  const scheme = { matches: false, addEventListener(type, listener) { this[type] = listener; } };
  const ctx = new Proxy({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    measureText: () => ({ width: 1 }),
    putImageData() {}
  }, { get: (o, k) => o[k] || noop });
  const makeEl = id => ({
    id, value: "", width: 12, height: 8, tagName: id, children: [], dataset: {}, style: {}, attrs: {},
    getContext: () => ctx, toDataURL: () => "data:image/webp;base64,AA==",
    replaceChildren(...xs) { this.children = xs; if (!xs.find(x => x.value === this.value)) this.value = xs[0]?.value || ""; },
    setAttribute(k, v) { this.attrs[k] = String(v); }, toggleAttribute: noop, removeAttribute: noop,
    setPointerCapture: noop, querySelectorAll: () => [], querySelector: () => null,
    append(...xs) { this.children.push(...xs); }, appendChild(x) { this.children.push(x); },
    addEventListener: noop, closest: () => null, click() { if (!this.disabled && this.onclick) this.onclick(); },
    getBoundingClientRect: () => ({ width: 100, height: 100, left: 0, top: 0 })
  });
  const $ = id => (elements[id] ??= makeEl(id));
  const rootClasses = new Set();
  const root = { dataset: {}, setAttribute() {}, classList: { toggle(n, on) { if (on) rootClasses.add(n); else rootClasses.delete(n); } } };
  const c = vm.createContext({
    console, Math, Number, Array, Object, Float32Array, Uint16Array, Int32Array, URLSearchParams,
    location: { search: "?model=custom&panel=code", hash: "" }, URL, Blob, performance,
    localStorage: makeStorage(true),
    matchMedia: () => scheme,
    requestAnimationFrame: () => 1, cancelAnimationFrame: noop,
    ResizeObserver: class { observe() {} }, setTimeout: noop, clearTimeout: noop,
    Option: class { constructor(k, v) { this.value = v; } },
    document: {
      getElementById: $, createElement: makeEl, documentElement: root,
      querySelector: () => null, querySelectorAll: () => [],
      addEventListener(type, fn) { if (type === "keydown") keys.push(fn); }
    },
    experimentLog: { download: noop }
  });
  c.window = c;
  for (const file of ["coordinates", "universe-space", "universe-arena", "universe-shader", "universe-atlas",
    "universe-session", "universe-bridge", "universe-atlas-ui", "universe-bridge-ui", "universe-information", "universe-parallel"]) {
    vm.runInContext(read(file + ".js"), c, { filename: file + ".js" });
  }
  const captured = {};
  c.UniverseShader.create = canvas => ({
    gpuAvailable: false, upload: noop, clearBg: noop,
    render(st) { captured[canvas.id] = st; }, renderVoxel(st) { captured[canvas.id] = st; }
  });
  c.UniverseShader.drawOverlay = noop;
  c.UniverseShader.drawVoxelOverlay = noop;
  c.UniverseShader.renderSphere = () => [];
  $("atlas-seeds").value = read("universe.html").match(/id="atlas-seeds"[^>]*value="([^"]*)"/)[1];
  vm.runInContext(read("universe.js"), c, { filename: "universe.js" });

  // Advance one step via presenter PageDown, ignore repeat
  const fire = (key, extra = {}) => {
    const ev = { key, repeat: false, defaultPrevented: false, target: { closest: () => null }, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of keys) fn(ev);
    return ev;
  };
  fire("PageDown");
  assert.equal(captured["gl-b"].tick, 1);
  fire("PageDown", { repeat: true });
  assert.equal(captured["gl-b"].tick, 1);

  // Snapshot exact state before toggling theme light <-> dark
  const beforeTick = captured["gl-b"].tick;
  const beforeU = Array.from(captured["gl-b"].channels[0].slice(0, 16));
  const beforeV = Array.from(captured["gl-b"].channels[1].slice(0, 16));
  const draft = { "rule-u": "u+v", "rule-v": "v-u", curve: "x*x", seed: "91" };
  for (const [key, value] of Object.entries(draft)) $(key).value = value;
  scheme.matches = true;
  scheme.change();
  assert.equal($("app").dataset.theme, "cosmos");
  for (const [key, value] of Object.entries(draft)) assert.equal($(key).value, value);
  $("theme-btn").onclick(); // auto -> light (paper)
  assert.equal($("app").dataset.theme, "paper");
  $("theme-btn").onclick(); // light -> dark (cosmos)
  assert.equal($("app").dataset.theme, "cosmos");
  assert.equal(captured["gl-b"].tick, beforeTick);
  assert.deepEqual(Array.from(captured["gl-b"].channels[0].slice(0, 16)), beforeU);
  assert.deepEqual(Array.from(captured["gl-b"].channels[1].slice(0, 16)), beforeV);

  // Projector toggle flips class safely
  $("stage-btn").onclick();
  assert.equal(rootClasses.has("occ-projector"), true);

  // PageUp scrubs back to tick 0 cleanly
  fire("PageUp");
  assert.equal(captured["gl-b"].tick, 0);
  fire("PageUp");
  assert.equal(captured["gl-b"].tick, 0);
});

test("territory presenter remote advances and rewinds turns safely and honors paper/dialog guards", () => {
  const elements = {}, keys = [];
  const makeEl = id => ({
    id, value: "13", disabled: false, hidden: false, open: false, textContent: "", innerHTML: "",
    children: [], attrs: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    replaceChildren(...xs) { this.children = xs; },
    checkValidity: () => true,
    showModal() { this.open = true; }, close() { this.open = false; },
    focus() {},
    click() { if (!this.disabled && this.onclick) this.onclick(); }
  });
  const $ = id => (elements[id] ??= makeEl(id));
  const bodyClasses = new Set(), rootClasses = new Set();
  const root = { dataset: {}, setAttribute() {}, classList: { toggle(n, on) { if (on) rootClasses.add(n); else rootClasses.delete(n); } } };
  const body = { classList: { contains: n => bodyClasses.has(n), add: n => bodyClasses.add(n), remove: n => bodyClasses.delete(n) } };
  const c = vm.createContext({
    URLSearchParams, location: { search: "", hash: "" },
    localStorage: makeStorage(true),
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    Option: class { constructor(label, value) { this.label = label; this.value = value; } },
    setInterval: () => 1, clearInterval() {},
    document: {
      documentElement: root, body, getElementById: $, createElement: () => makeEl(""),
      addEventListener(type, fn) { if (type === "keydown") keys.push(fn); }
    },
    window: { addEventListener() {}, print() {} }
  });
  c.window.localStorage = c.localStorage;
  c.window.matchMedia = c.matchMedia;
  vm.runInContext(read("territory.js") + "\n" + read("territory-ui.js"), c, { filename: "territory-ui.js" });

  const fire = (key, extra = {}) => {
    const ev = { key, repeat: false, defaultPrevented: false, target: { closest: () => null }, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of keys) fn(ev);
    return ev;
  };
  assert.match($("turn").textContent, /0 \/ 28/);
  fire("PageDown");
  assert.match($("turn").textContent, /1 \/ 28/);
  fire("PageDown", { repeat: true });
  assert.match($("turn").textContent, /1 \/ 28/);
  fire("PageUp");
  assert.match($("turn").textContent, /0 \/ 28/);

  // Paper mode blocks presenter keys
  bodyClasses.add("paper");
  const paperEv = fire("PageDown");
  assert.equal(paperEv.defaultPrevented, false);
  assert.match($("turn").textContent, /0 \/ 28/);
  bodyClasses.delete("paper");

  assert.equal($("home").href, "index.html");
  $("lang").onclick();
  assert.equal($("home").href, "index.html?lang=en");

  // Theme & projector toggles work cleanly
  $("themeBtn").onclick();
  assert.equal(root.dataset.theme, "light");
  $("themeBtn").onclick();
  assert.equal(root.dataset.theme, "dark");
  $("stageBtn").onclick();
  assert.equal(rootClasses.has("occ-projector"), true);
});

test("maze demo presenter remote steps search comparison and clamps map presets cleanly", () => {
  const env = openRecordsEnv({ lab: "maze", search: "?mode=demo" });
  let nextClicks = 0, prevClicks = 0;
  env.get("comparison").hidden = false;
  env.get("next").onclick = () => { nextClicks++; };
  env.get("prev").onclick = () => { prevClicks++; };
  env.press("PageDown");
  env.press("PageDown", { repeat: true });
  env.press("PageUp");
  assert.equal(nextClicks, 1);
  assert.equal(prevClicks, 1);

  // Disabled boundary buttons remain safe no-ops
  env.get("next").disabled = true;
  env.press("PageDown");
  assert.equal(nextClicks, 1);

  // Distance tab steps across map buttons without wrapping
  env.get("comparison").hidden = true;
  let active = 0;
  const mapBtns = [0, 1, 2].map(i => ({
    getAttribute: k => (k === "aria-pressed" ? String(i === active) : null),
    click() { active = i; }
  }));
  env.get("maps").querySelectorAll = () => mapBtns;
  env.press("PageDown");
  assert.equal(active, 1);
  env.press("PageDown");
  assert.equal(active, 2);
  env.press("PageDown");
  assert.equal(active, 2);
  env.press("PageUp");
  assert.equal(active, 1);
});

test("biosphere presenter remote steps forward and back and toggles light theme without throwing on blocked storage", () => {
  const elements = {}, keys = [], frames = [], noop = () => {};
  const rootClasses = new Set();
  const root = { dataset: {}, setAttribute() {}, classList: { toggle(n, on) { if (on) rootClasses.add(n); else rootClasses.delete(n); } } };
  function el() {
    return {
      value: "", dataset: {}, style: {}, children: [], attrs: {}, classList: { toggle: noop },
      set id(id) { elements[id] = this; this.key = id; }, get id() { return this.key; },
      get valueAsNumber() { return Number(this.value); },
      get firstChild() { return this.children[0]; }, get lastChild() { return this.children.at(-1); },
      set innerHTML(html) { this.children = Array.from(html.matchAll(/<[a-z]+>/g), el); },
      setAttribute(k, v) { this.attrs[k] = String(v); }, toggleAttribute: noop, addEventListener: noop,
      getContext: () => null, getBoundingClientRect: () => ({ width: 0, height: 0 }),
      append(...xs) { for (const x of xs) if (typeof x === "object") x.parentElement = this; this.children.push(...xs); },
      add(x) { this.append(x); }, replaceChildren(...xs) { this.children = []; this.append(...xs); },
      showModal() { this.open = true; }, close() { this.open = false; this.onclose?.(); },
      querySelector: k => (k.startsWith("#") ? elements[k.slice(1)] : null), querySelectorAll: () => [],
      click() { if (!this.disabled && this.onclick) this.onclick(); }
    };
  }
  const $ = id => (elements[id] ??= (() => { const n = el(); n.id = id; return n; })());
  const ctx = vm.createContext({
    URL, URLSearchParams, structuredClone, location: { hash: "", search: "", href: "https://example.invalid/biosphere.html" },
    history: { replaceState: noop }, addEventListener: noop, performance,
    localStorage: makeStorage(true),
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    ResizeObserver: class { observe() {} },
    requestAnimationFrame: fn => { frames.push(fn); return frames.length; }, cancelAnimationFrame: noop,
    setTimeout: () => 1, clearTimeout: noop,
    Option: class { constructor(label, value) { this.value = value; } },
    document: {
      documentElement: root, getElementById: $, createElement: el, querySelector: () => null,
      addEventListener(type, fn) { if (type === "keydown") keys.push(fn); },
      currentScript: { dataset: {} }, readyState: "loading"
    }
  });
  ctx.window = ctx;
  for (const [, file] of read("biosphere.html").matchAll(/<script src="([^"]+)"/g)) {
    vm.runInContext(read(file), ctx, { filename: file });
  }
  const fire = (key, extra = {}) => {
    const ev = { key, repeat: false, defaultPrevented: false, target: { closest: () => null }, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of keys) fn(ev);
  };
  assert.equal(ctx.occSession.capture().run.track.cursor, 0);
  fire("PageDown");
  assert.equal(ctx.occSession.capture().run.track.cursor, 1);
  fire("PageDown", { repeat: true });
  assert.equal(ctx.occSession.capture().run.track.cursor, 1);
  fire("PageUp");
  assert.equal(ctx.occSession.capture().run.track.cursor, 0);
  while (frames.length) frames.shift()();
  const readings = () => $("probe-grid").children.map(button => button.children[1].textContent);
  const before = readings();
  assert.equal(before.length, 9);
  assert.ok(before.every(value => value.endsWith("%")));
  $("theme-btn").onclick();
  assert.deepEqual(readings(), before);
  assert.equal(root.dataset.theme, "light");
  $("theme-btn").onclick();
  assert.deepEqual(readings(), before);
  assert.equal(root.dataset.theme, "dark");
  $("stage-btn").onclick();
  assert.deepEqual(readings(), before);
  assert.equal(rootClasses.has("occ-projector"), true);
});

test("home opens cleanly on Unit 1 without preachy copy, supports unit switching across all 12 lessons, and keeps pilot guide in tools menu", () => {
  const indexHtml = read("index.html");
  const classroomJs = read("classroom.js");
  assert.match(indexHtml, /id="stage-toggle"/);
  assert.match(indexHtml, /id="theme-toggle"/);
  assert.match(indexHtml, /\.unit-bar/);
  assert.match(indexHtml, /\.lesson-card/);
  assert.match(indexHtml, /\.demo-extra/);
  assert.match(indexHtml, /@media print[\s\S]*background:white!important/);
  assert.doesNotMatch(indexHtml, /body:has\(\.demos\)\{--paper:#0d141d/, "#demo must follow unified theme tokens instead of forced dark");
  assert.doesNotMatch(classroomJs, /课堂三步节奏|教师版 · 含追问与参考答案/, "home must stay free of preachy onboarding copy");
  assert.match(classroomJs, /primaryNav\s*=\s*\["labs",\s*"demo",\s*"teach",\s*"path"\]/);
  assert.match(classroomJs, /class="nav-more"/);
  assert.match(classroomJs, /class="demo-extra"/);
  const gridIdx = classroomJs.indexOf('id="lesson-grid"');
  const drawerIdx = classroomJs.indexOf('<details class="more-entries">');
  assert.ok(gridIdx > 0 && drawerIdx > gridIdx, "unit lessons must appear before collapsed secondary drawer");

  // Verify interactive unit-driven home in both Teacher and Student modes
  function runHome(student) {
    const location = new URL("https://example.invalid/index.html");
    const filterButtons = [];
    const cardEls = [];
    const nodes = new Map();
    const makeNode = key => {
      const node = {
        innerHTML: "", value: "", hidden: false, attrs: {}, dataset: {},
        scrollIntoView() {},
        setAttribute(k, v) { this.attrs[k] = String(v); },
        getAttribute(k) { return this.attrs[k] ?? null; },
        querySelector: s => (s === ".mapping" ? null : find(s)),
        querySelectorAll(sel) {
          if (sel === ".unit-pill") return filterButtons;
          if (sel === ".lesson-card") return cardEls;
          return [];
        }
      };
      if (key === "#content") {
        let raw = "";
        Object.defineProperty(node, "innerHTML", {
          get: () => raw,
          set(v) {
            raw = String(v);
            filterButtons.length = 0;
            cardEls.length = 0;
            for (const m of raw.matchAll(/class="unit-pill"\s+data-unit="([^"]+)"\s+aria-pressed="([^"]+)"/g)) {
              const btn = { dataset: { unit: m[1] }, attrs: { "aria-pressed": m[2] }, setAttribute(k, val) { this.attrs[k] = String(val); }, getAttribute(k) { return this.attrs[k] ?? null; } };
              filterButtons.push(btn);
            }
            for (const m of raw.matchAll(/class="lesson-card"\s+data-unit="([^"]+)"(\s+hidden)?/g)) {
              cardEls.push({ dataset: { unit: m[1] }, hidden: Boolean(m[2]) });
            }
          }
        });
      }
      return node;
    };
    const find = key => {
      if (!nodes.has(key)) nodes.set(key, makeNode(key));
      return nodes.get(key);
    };
    const document = { documentElement: { dataset: {}, setAttribute() {}, classList: { toggle() {} } }, querySelector: s => (s === ".mapping" ? null : find(s)), getElementById: id => find("#" + id) };
    const window = { scrollTo() {}, addEventListener(ev, fn) { this[ev] = fn; } };
    const ctx = vm.createContext({ document, window, location, URL, URLSearchParams });
    const scripts = [...indexHtml.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
    for (const src of scripts) {
      if (student && src === "teacher.js") continue;
      vm.runInContext(read(src), ctx, { filename: src });
    }
    return { navHtml: find("nav").innerHTML, html: find("#content").innerHTML, filterButtons, cardEls,
      sheetLink: find("#unit-sheet-link"), mission: find("#unit-mission"),
      open(hash) { location.hash = hash; window.hashchange(); return find("#content").innerHTML; } };
  }

  const teacherHome = runHome(false);
  assert.equal(teacherHome.cardEls.length, 12, "DOM holds all 12 core lessons");
  assert.equal(teacherHome.cardEls.filter(c => !c.hidden).length, 2, "defaults cleanly to Unit 1 (2 lessons visible)");
  assert.equal(teacherHome.filterButtons.length, 5, "offers 4 unit tabs + All");
  assert.match(teacherHome.navHtml, /#pilot/, "teacher pilot guide lives in dedicated tools menu");
  assert.doesNotMatch(teacherHome.html, /#pilot/, "homepage stays free of teacher pilot clutter");
  assert.match(teacherHome.html, /#teach\/ring/);
  assert.match(teacherHome.html, /#teach\/universe/);
  assert.match(teacherHome.html, /id="unit-sheet-link" href="#teach\/maze"/);
  assert.match(teacherHome.html, /id="unit-mission"><a [^>]*href="maze-lab\.html\?mission=city"/);
  // Switching units shows only that unit's lessons; clicking 'all' reveals all 12
  teacherHome.filterButtons.find(b => b.dataset.unit === "proof").onclick();
  assert.equal(teacherHome.cardEls.filter(c => !c.hidden).length, 4);
  assert.equal(teacherHome.filterButtons.find(b => b.dataset.unit === "proof").attrs["aria-pressed"], "true");
  for (const [unit, first] of Object.entries({ proof: "ant", materials: "texture", zome: "polyhedra", search: "maze", all: "maze" })) {
    teacherHome.filterButtons.find(b => b.dataset.unit === unit).onclick();
    assert.equal(teacherHome.sheetLink.href, "#teach/" + first);
    assert.equal(teacherHome.mission.hidden, first !== "maze");
  }
  assert.equal(teacherHome.cardEls.filter(c => !c.hidden).length, 12);

  // Student home has zero teacher links or copy
  const studentHome = runHome(true);
  assert.equal(studentHome.cardEls.filter(c => !c.hidden).length, 2);
  assert.doesNotMatch(studentHome.navHtml + studentHome.html, /#pilot|参考答案/);

  // #demo workbench folds secondary bars cleanly
  const demoHtml = teacherHome.open("#demo");
  assert.match(demoHtml, /<details class="demo-extra">/);
  assert.equal((demoHtml.match(/class="demo-cue"/g) ?? []).length, 14);

  // site/index.html elevates #teach kit picker immediately above #signal opener
  const siteHtml = read("site/index.html");
  assert.match(siteHtml, /0\.30\.0/);
  assert.match(siteHtml, /web-v1\.1\.0/);
  assert.ok(siteHtml.indexOf('id="teach"') > 0 && siteHtml.indexOf('id="teach"') < siteHtml.indexOf('id="signal"'),
    "site landing page must place #teach kit picker before #signal");
  assert.match(siteHtml, /data-en="Challenges"/);
  assert.match(siteHtml, /classroom\/expedition\.html/);
});

test("all 8 game and challenge pages provide a direct return link to index.html and heavy labs default to simple classroom mode", () => {
  for (const page of ["expedition.html", "territory.html", "channels.html", "shipyard.html", "cargo.html", "oracle.html", "tidal-duel.html"]) {
    assert.match(read(page), /href="index\.html"/, page + " must link back to index.html");
  }
  assert.match(read("harbor-ui.js"), /href="index\.html/, "harbor must link back to index.html");
  assert.match(read("harbor-ui.js"), /class="studio-nav"/, "harbor folds studio tabs by default");
  for (const heavy of ["world-lab.html", "life-lab.html", "ant-lab.html", "rules-lab.html", "universe.html", "biosphere.html"]) {
    assert.match(read(heavy), /html\.occ-simple/, heavy + " must define Classroom Simple Mode rules");
  }
  const worldEnv = openRecordsEnv({ lab: "world", search: "?mode=demo" });
  assert.equal(worldEnv.rootClasses.has("occ-simple"), true);
  assert.match(worldEnv.get("occ-simple").textContent, /完整研究/);
  worldEnv.get("occ-simple").click();
  assert.equal(worldEnv.rootClasses.has("occ-simple"), false);
  assert.match(worldEnv.get("occ-simple").textContent, /回精简课堂/);
});

test("Phase 2 heavy workbenches surface classroom questions, collapse topbar/research clutter, and unify harbor display controls", () => {
  // records.js collapses 5 research/file buttons in occ-simple while keeping #lang
  const recordsJs = read("records.js");
  assert.match(recordsJs, /html\.occ-simple #occ-edit[\s\S]*#occ-session\{display:none!important\}/);

  // world-lab.html has #classroom-brief, data-research debugger folding, and light-mode panel styling
  const worldHtml = read("world-lab.html");
  assert.match(worldHtml, /id="classroom-brief"/);
  assert.match(worldHtml, /id="program-lines"\s+data-research/);
  assert.match(worldHtml, /html\.occ-simple \[data-research\]/);
  assert.match(worldHtml, /html\[data-theme="light"\] #classroom-brief/);
  assert.match(read("world-ui.js"), /function updateBrief\(/);

  // biosphere.html & biosphere.js surface #lab-brief immediately inside #lab and fix light contrast
  const bioHtml = read("biosphere.html");
  assert.match(bioHtml, /<div id="lab">\s*<section id="lab-brief">/);
  assert.match(bioHtml, /html\[data-theme="light"\] #app #value-a\{color:#b23b24/);
  assert.match(bioHtml, /html\.occ-simple \[data-research\]/);
  assert.match(read("biosphere.js"), /text\("brief-q",t\(task\[2\],task\[3\]\)\)/);

  // universe.html aligns paper theme tokens and uses declarative data-research folding
  const uniHtml = read("universe.html");
  assert.match(uniHtml, /#app\[data-theme=paper\][\s\S]*--bg:#f8f5ec[\s\S]*--mint:#0c6260/);
  assert.match(uniHtml, /html\.occ-simple \[data-research\]/);

  // harbor.html & harbor-ui.js unify light/dark tokens, stage/theme buttons, step guide, and presenter remote
  const harborHtml = read("harbor.html");
  assert.match(harborHtml, /--paper:#f8f5ec/);
  assert.match(harborHtml, /html\[data-theme="dark"\]/);
  assert.match(harborHtml, /html\.occ-projector/);
  assert.doesNotMatch(harborHtml, /\.back-home\{[^}]*color:#51e7c9/, "harbor back-home must not use faint mint on light background");

  const scripts = Array.from(harborHtml.matchAll(/<script src="([^"]+)"/g), m => read(m[1]));
  const elements = {}, events = {}, rootClasses = new Set();
  const root = { dataset: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, classList: { toggle(n, on) { if (on) rootClasses.add(n); else rootClasses.delete(n); } } };
  const el = id => (elements[id] ??= { id, innerHTML: "", dataset: {}, value: "", hidden: false, addEventListener: (k, fn) => { events[id + "-" + k] = fn; }, contains: () => false });
  const storage = makeStorage(false);
  vm.runInNewContext(scripts.join("\n"), {
    document: { documentElement: root, getElementById: el, addEventListener: (k, fn) => { events[k] = fn; }, querySelector: () => el("what") },
    location: { search: "" }, URLSearchParams,
    window: { localStorage: storage, addEventListener: (k, fn) => { events[k] = fn; }, matchMedia: m => ({ matches: m.includes("reduced-motion"), addEventListener() {} }) },
    performance: { now: () => 0 }, setTimeout() {}, setInterval: () => 1, clearInterval() {}
  });
  const act = a => events.click({ target: { closest: () => ({ dataset: { act: a } }) } });
  assert.doesNotMatch(el("controls").innerHTML, /本波 3 步/);
  assert.match(el("mast").innerHTML, /data-act="stage"/);
  assert.match(el("mast").innerHTML, /data-act="theme"/);
  act("stage");
  assert.equal(rootClasses.has("occ-projector"), true);
  assert.equal(storage.getItem("occ-projector"), "on");
  act("theme"); // auto -> light
  assert.equal(root.dataset.theme, "light");
  act("theme"); // light -> dark
  assert.equal(root.dataset.theme, "dark");
  assert.equal(storage.getItem("occ-theme"), "dark");

  // Presenter PageDown/PageUp steps replay ticks safely without repeat bursts
  act("commit"); // plays wave 1 into watch replay
  const endTick = Number(el("time").value);
  assert.ok(endTick > 0);
  const fireKey = (key, extra = {}) => {
    const ev = { key, repeat: false, defaultPrevented: false, target: { closest: () => null }, preventDefault() { this.defaultPrevented = true; }, ...extra };
    events.keydown(ev);
    return ev;
  };
  const backEv = fireKey("PageUp");
  assert.equal(backEv.defaultPrevented, true);
  assert.equal(Number(el("time").value), endTick - 1);
  fireKey("PageUp", { repeat: true });
  assert.equal(Number(el("time").value), endTick - 1);
  fireKey("PageDown");
  assert.equal(Number(el("time").value), endTick);
});

test("maze-lab L1-L4 engine verifies metric flips, cut vertices, weighted Dijkstra, and A* admissibility", () => {
  const html = read("maze-lab.html");
  const modelSrc = html.match(/<script id="maze-model">([\s\S]*?)<\/script>/)[1];
  const Maze = vm.runInNewContext(modelSrc + "\nMaze");
  const E = Maze.Engine;

  // L1: 5x5 diagonal flip & 9x9 3-4-5 triple producing 3 distinct winners across L2/L1/Linf
  const flip = E.threeRulers(5, E.idx(5, 0, 4), E.idx(5, 3, 4), E.idx(5, 2, 2));
  assert.deepEqual([flip.L2.winner, flip.L1.winner, flip.Linf.winner], ["B", "A", "B"]);
  const triple = E.threeRulers(9, E.idx(9, 2, 6), E.idx(9, 7, 6), E.idx(9, 6, 3));
  assert.deepEqual([triple.L2.winner, triple.L1.winner, triple.Linf.winner], ["tie", "A", "B"]);

  // L2: cut vertices appear on single-gate Left Gap, vanish on Two Gates, and 8-neighbor breaks 4-neighbor parity
  const left = E.presets.l2Left();
  const leftCuts = E.cutVertices(left, left.P, left.B).map(i => E.gcoord(5, i));
  assert.ok(leftCuts.includes("(0, 3)"));
  const dbl = E.presets.l2Double();
  assert.deepEqual([...E.cutVertices(dbl, dbl.P, dbl.B)], []);
  const snake = E.presets.l2Snake();
  assert.ok(E.cutVertices(snake, snake.P, snake.B).length >= 1);
  assert.ok(E.search(snake, { algo: "bfs" }).steps >= 16);
  const leftDiag = E.makeGrid(5, [1, 4], [0, 0], [4, 2], { diag: true, walls: [[1, 3], [2, 3], [3, 3], [4, 3]] });
  assert.equal(E.search(left, { algo: "bfs", target: left.A }).steps % 2, 1);
  assert.equal(E.search(leftDiag, { algo: "bfs", target: leftDiag.A }).steps % 2, 0);

  // L3: BFS fails on weighted terrain while Dijkstra finds optimal lower-cost detour with frame trace
  const toll = E.presets.l3Toll();
  const bfs3 = E.search(toll, { algo: "bfs" });
  const dij3 = E.search(toll, { algo: "dijkstra", record: true });
  assert.equal(bfs3.steps, 6);
  assert.equal(bfs3.cost, 22);
  assert.equal(dij3.steps, 10);
  assert.equal(dij3.cost, 10);
  assert.ok(bfs3.cost - dij3.cost >= 6);
  assert.ok(dij3.frames.length > 5 && dij3.frames.at(-1).path.at(-1) === toll.B);

  // L4: Admissible A* prunes massively while staying optimal; w=2.5 and 8-dir L1/L2 break optimality
  const uTrap = E.presets.l4U();
  const uDij = E.search(uTrap, { algo: "dijkstra" });
  const uAst = E.search(uTrap, { algo: "astar", h: "L1", w: 1 });
  assert.equal(uAst.cost, uDij.cost);
  assert.ok(uAst.expanded <= uDij.expanded * 0.5);

  const canyon = E.presets.l4Canyon();
  const cDij = E.search(canyon, { algo: "dijkstra" });
  const cOpt = E.search(canyon, { algo: "astar", h: "L1", w: 1 });
  const cBad = E.search(canyon, { algo: "astar", h: "L1", w: 2.5 });
  assert.equal(cOpt.cost, cDij.cost);
  assert.ok(cOpt.expanded <= cDij.expanded * 0.4);
  assert.ok(cBad.cost > cDij.cost && cBad.expanded < cDij.expanded);

  const diag = E.presets.l4Diag();
  const dDij = E.search(diag, { algo: "dijkstra" });
  const dInf = E.search(diag, { algo: "astar", h: "Linf", w: 1 });
  const dL1 = E.search(diag, { algo: "astar", h: "L1", w: 1 });
  const dL2 = E.search(diag, { algo: "astar", h: "L2", w: 1 });
  assert.equal(dInf.cost, dDij.cost);
  assert.ok(dInf.expanded <= dDij.expanded * 0.4);
  assert.ok(dL1.cost > dDij.cost && dL1.expanded < dDij.expanded);
  assert.ok(dL2.cost > dDij.cost && dL2.expanded < dDij.expanded);

  // UI smoke check across all 4 tiers + language switch
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  const labCode = scripts.slice(0, 2).map(m => m[2]).join("\n");
  const node = () => ({
    dataset: {}, children: [], style: {},
    append(...ns) { this.children.push(...ns); },
    replaceChildren(...ns) { this.children = ns; },
    setAttribute(k, v) { this[k] = String(v); },
    addEventListener(k, fn) { this[k] = fn; }
  });
  const idMap = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, node()]));
  const mapButtons = [...html.matchAll(/data-map="([^"]+)"/g)].map(([, map]) => ({ ...node(), dataset: { map } }));
  const dense = new Set();
  idMap.cells.classList = { toggle: (key, on) => on ? dense.add(key) : dense.delete(key) };
  const app = {
    document: { ...node(), documentElement: {}, getElementById: id => idMap[id], querySelectorAll: selector => selector === "[data-map]" ? mapButtons : [], createElement: node, createElementNS: node },
    window: { ...node(), scrollTo() {} }, location: { hash: "", search: "" }, URLSearchParams,
    setInterval: () => 1, clearInterval() {}
  };
  vm.runInNewContext(labCode, app);
  // Default entry opens on Stage 1 (Real illustrated scene, clean guided panel, no coordinates/jargon wall)
  assert.equal(idMap.stagePanel.hidden, false);
  assert.equal(idMap.viewBar.hidden, true);
  assert.equal(idMap.st1["aria-pressed"], "true");
  assert.match(idMap.ruleName.textContent, /实景设问/);

  // Step through Stage 1 -> 2 (Sketch) -> 3 (Grid snap) -> 4 (Interactive trial walk)
  idMap.stNext.onclick();
  assert.equal(idMap.st2["aria-pressed"], "true");
  assert.match(idMap.ruleName.textContent, /简化草图/);
  idMap.stNext.onclick();
  assert.equal(idMap.st3["aria-pressed"], "true");
  assert.match(idMap.ruleName.textContent, /套上方格/);
  idMap.stNext.onclick();
  assert.equal(idMap.st4["aria-pressed"], "true");
  assert.match(idMap.ruleName.textContent, /亲手试错/);

  // Test interactive trial walk on Tier 2 Stage 4: bumping into wall (1,3)=16 triggers bump alert; walking around (0,3)=15 succeeds!
  idMap.tier2.onclick();
  assert.equal(idMap.st1["aria-pressed"], "true");
  idMap.st4.onclick();
  const tapCell = cell => idMap.cells.children.find(b => b.dataset.cell === cell).click();
  tapCell(16); // wall at (1,3) -> bump!
  assert.match(idMap.stBody.children.at(-1).textContent, /撞墙/);
  // Walk exact 7-step optimal path P(1,4)=21 -> 20 -> 15 -> 10 -> 11 -> 12 -> 13 -> B(4,2)=14
  for (const c of [20, 15, 10, 11, 12, 13, 14]) tapCell(c);
  assert.ok(idMap.stBody.children.some(el => (el.textContent || "").includes("7 步")));

  // Advance to Stage 5 (Full Math Lab): verify anti-spoiler before reveal, immediate rings, all 4 tiers & 4 worldviews
  idMap.tier1.onclick();
  idMap.st5.onclick();
  assert.equal(idMap.stagePanel.hidden, true);
  assert.equal(idMap.viewBar.hidden, false);
  assert.doesNotMatch(idMap.mathProof.innerHTML || "", /B 近|一样近/);
  assert.doesNotMatch(idMap.chDetail.textContent || "", /B 近|一样近/);
  assert.equal(idMap.why.hidden, true);
  idMap.ballToggle.checked = true;
  idMap.ballToggle.onchange();
  assert.ok(idMap.map.children[0].children.some(c => c["clip-path"] === "url(#occClassicClip)"));
  const selectMap = key => mapButtons.find(b => b.dataset.map === key).onclick();
  const pair = () => [idMap.va.textContent, idMap.vb.textContent];
  idMap.pTriple.onclick();
  assert.deepEqual(pair(), ["√25", "√25"]);
  selectMap("grid");
  assert.deepEqual(pair(), ["5 步", "7 步"]);
  idMap.mLinf.onclick();
  assert.deepEqual(pair(), ["5 步", "4 步"]);
  selectMap("line");
  tapCell(57);
  assert.equal(idMap.cells.children.length, 81);
  assert.deepEqual(pair(), ["√25", "√25"]);
  assert.match(idMap.ruleName.textContent, /飞越封路/);
  selectMap("grid");
  assert.deepEqual(pair(), ["7 步", "7 步"]);
  assert.match(idMap.mathProof.innerHTML, /无墙时/);
  idMap.reset.onclick();

  const pointer = { button: 0, pointerId: 1 };
  const buttonAt = id => idMap.cells.children.find(b => b.dataset.cell === id);
  const clickWithPointer = button => {
    button.pointerdown(pointer);
    app.window.pointerup(pointer);
    button.click({ detail: 1 });
  };
  assert.equal(dense.has("grid-dense"), false);
  idMap.tier2.onclick();
  assert.equal(dense.has("grid-dense"), true);
  idMap.s5.onclick();
  clickWithPointer(buttonAt(1));
  clickWithPointer(buttonAt(5));
  assert.equal(idMap.challengeBox["data-pass"], "true");
  const drag = (start, next) => {
    start.pointerdown(pointer);
    app.document.elementFromPoint = () => ({ closest: () => next });
    app.window.pointermove(pointer);
    app.window.pointerup(pointer);
    start.click({ detail: 1 });
  };
  idMap.s5.onclick();
  drag(buttonAt(1), buttonAt(5));
  assert.equal(idMap.challengeBox["data-pass"], "true");
  idMap.vIso.onclick();
  const tileAt = id => idMap.map.children[0].children.find(c => c["data-iso-cell"] === String(id));
  clickWithPointer(tileAt(1));
  assert.equal(idMap.challengeBox["data-pass"], "false");
  idMap.s5.onclick();
  drag(tileAt(1), { dataset: { isoCell: "5" } });
  assert.equal(idMap.challengeBox["data-pass"], "true");
  idMap.vNav.onclick();
  idMap.chAction.onclick();
  idMap.l2Snake.onclick();
  const proof = idMap.mathProof.innerHTML;
  assert.match(proof, /割点证明/);
  idMap.ovCut.checked = false;
  idMap.ovCut.onchange();
  assert.equal(idMap.challengeBox["data-pass"], "true");
  assert.equal(idMap.mathProof.innerHTML, proof);
  assert.doesNotMatch(idMap.shadeLegend.textContent, /金菱/);

  for (const k of [2, 3, 4, 1]) {
    idMap["tier" + k].onclick();
    assert.equal(idMap["l" + k + "Box"].hidden, false);
    assert.doesNotMatch(idMap.mathProof.innerHTML || "", /\bundefined\b/);
    assert.ok((idMap.habitPill.textContent || "").length > 0);
  }
  idMap.tier3.onclick();
  for (const [btnId, expectedLabel, expectHiddenCells] of [
    ["vNav", "畅通 1", false],
    ["vGame", "草地 1", false],
    ["vIso", "平谷 1", true],
    ["vGraph", "权 1", false]
  ]) {
    idMap[btnId].onclick();
    assert.equal(idMap.bFlatTxt.textContent, expectedLabel);
    assert.equal(idMap.cells.hidden, expectHiddenCells);
    assert.ok(idMap.map.children.length === 1);
  }
  idMap.vNav.onclick();
  idMap.tier4.onclick();
  idMap.st4.onclick();
  idMap.st5.onclick();
  assert.equal(idMap.l4Canyon["aria-pressed"], "true");
  assert.match(idMap.verdict.textContent, /A\* 16/);
  for (const id of [76, 88, 90, 102]) clickWithPointer(buttonAt(id));
  assert.match(idMap.difference.textContent, /不可达/);
  assert.doesNotMatch(idMap.chDetail.textContent, /NaN|非最优/);
  idMap.l4Diag.onclick();
  idMap.hL1.onclick();
  assert.equal(idMap.challengeBox["data-pass"], "true");
  assert.match(idMap.mathProof.innerHTML, /可采纳性被击穿/);
  idMap.lang.onclick();
  assert.match(idMap.mathProof.innerHTML, /Admissibility broken/);
  const recSrc = read("records.js");
  assert.match(recSrc, /html:not\(\.occ-demo\)\[data-theme="dark"\] #occ-stage button\{/);
  assert.match(recSrc, /button:hover:not\(:disabled\):not\(\[aria-pressed=true\]\)/);
  assert.match(html, /html:not\(\.occ-demo\)\[data-theme="dark"\] #cells button\{background:transparent/);
});

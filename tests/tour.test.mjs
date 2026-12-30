import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

const ctx = createContext({ console, Math, Number, Object, Array, Set, JSON });
runInContext(readFileSync(new URL("../tour.js", import.meta.url), "utf8"), ctx, { filename: "tour.js" });
const T = runInContext("OccTour", ctx);

function openLab(href, storage = new Map()) {
  let url = new URL(href, import.meta.url);
  const location = {
    get href() { return url.href; },
    set href(value) { url = new URL(value, url); },
    get search() { return url.search; },
    get searchParams() { return url.searchParams; },
    get hash() { return url.hash; }
  };
  const elements = new Map();
  const document = {
    addEventListener() {},
    body: { appendChild(el) { elements.set(el.id, el); } },
    getElementById(id) { return elements.get(id); },
    createElement() {
      return {
        style: {}, setAttribute() {}, children: [],
        append(...items) { this.children.push(...items); },
        replaceChildren() { this.children = []; },
        remove() { elements.delete(this.id); }
      };
    }
  };
  const sessionStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  };
  const host = createContext({ document, sessionStorage, location, URL, URLSearchParams });
  runInContext(readFileSync(new URL("../tour.js", import.meta.url), "utf8"), host);
  return { api: host.OccTour, location, bar: () => elements.get("occ-tour-bar") };
}

test("guided steps run independently and manual transfers leave the tour", () => {
  const storage = new Map();
  let page = openLab("universe.html?lang=en", storage);
  const tour = page.api.defaultTour();
  page.api.start(tour);
  for (const [index, step] of tour.steps.entries()) {
    page = openLab(page.location.href, storage);
    assert.equal(page.bar().children[0].children[0].textContent, step.title[1]);
    assert.equal(page.location.searchParams.get("lang"), "en");
    const next = page.bar().children[2].children[1];
    if (index < tour.steps.length - 1) next.onclick();
    else assert.equal(next.disabled, true);
  }
  for (const [index, target] of [[0, "universe.html?from=world#bridge"],
    [1, "universe.html?from=biosphere#bridge"], [2, "universe.html?model=coral&panel=atlas"]]) {
    page.api.start(tour, index);
    const transferred = openLab(target, storage);
    assert.equal(transferred.bar(), undefined, target);
    assert.equal(transferred.api.readState(), null);
  }
});

test("English tours keep local terrain fragments intact", () => {
  const storage = new Map();
  const page = openLab("world-lab.html?lang=en", storage);
  const tour = page.api.defaultTour();
  const terrain = "#terrain=hex:5:33:" + Array.from({ length: 25 }, (_, i) => i * 4) + "::";
  tour.steps[0].page = "biosphere.html" + terrain;
  page.api.start(page.api.parseTour(JSON.stringify(tour)));
  assert.equal(page.location.searchParams.get("lang"), "en");
  assert.equal(page.location.hash, terrain);
  assert.ok(openLab(page.location.href, storage).bar());
  assert.equal(openLab("biosphere.html#bridge", storage).bar(), undefined);
});

test("the Lesson 12 Atlas task fits the sweep budget and finishes 25 tiles", () => {
  const step = T.defaultTour().steps[3];
  for (const prompt of step.prompt) {
    assert.match(prompt, /5×5/);
    assert.match(prompt, /42/);
    assert.match(prompt, /48/);
  }
  const params = new URL(step.page, import.meta.url).searchParams;
  assert.equal(params.get("panel"), "atlas");
  const model = params.get("model");
  const env = createContext({});
  for (const file of ["coordinates", "universe-space", "universe-arena", "universe-atlas"]) {
    runInContext(readFileSync(new URL("../" + file + ".js", import.meta.url), "utf8"), env);
  }
  const { UniverseArena: A, UniverseAtlas: At } = runInContext("({UniverseArena,UniverseAtlas})", env);
  const plan = At.prepare(A.defaultRecipe(model), A.defaultRecipe(model, undefined, 42, true), {
    ...At.defaultAxes(model, 5), channel: A.models[model].defaultView, seeds: [42], steps: 48
  });
  assert.equal([...At.run(plan)].filter(event => event.row).length, 25);
});

test("OccTour defaultTour passes strict validation with 4 bilingual local steps", () => {
  const tour = T.defaultTour();
  assert.equal(tour.version, "occ-tour-1");
  assert.equal(tour.steps.length, 4);
  for (const step of tour.steps) {
    assert.ok(T.safeHref(step.page));
    assert.match(step.title[0], /\p{Script=Han}/u);
    assert.doesNotMatch(step.title[1], /\p{Script=Han}/u);
    assert.match(step.prompt[0], /\p{Script=Han}/u);
    assert.doesNotMatch(step.prompt[1], /\p{Script=Han}/u);
  }
});

test("OccTour rejects remote URLs, parent traversal, unknown pages, and malformed envelopes", () => {
  assert.throws(() => T.safeHref("https://example.com/universe.html"), /Unsafe/);
  assert.throws(() => T.safeHref("javascript:alert(1)"), /Unsafe/);
  assert.throws(() => T.safeHref("../teacher.js"), /Unsafe/);
  assert.throws(() => T.safeHref("teacher.html"), /Unsupported/);
  assert.throws(() => T.safeHref("world-lab.html\\evil"), /Unsafe/);
  assert.throws(() => T.validate({ version: "wrong" }), /version/);
  assert.throws(() => T.validate({ version: "occ-tour-1", title: ["中", "EN"], steps: [] }), /steps/);
});

test("OccTour.parseTour accepts valid .tour.json text and rejects corrupt or oversized payloads", () => {
  const valid = JSON.stringify(T.defaultTour());
  const parsed = T.parseTour(valid);
  assert.equal(parsed.steps.length, 4);
  assert.throws(() => T.parseTour(""), /size/);
  assert.throws(() => T.parseTour("{bad json"), SyntaxError);
  assert.throws(() => T.parseTour("x".repeat(70000)), /size/);
  assert.throws(() => T.parseTour(JSON.stringify({ ...T.defaultTour(), steps: [{ page: "https://bad.test/a.html", title: ["a", "b"], prompt: ["c", "d"] }] })), /Unsafe/);
});

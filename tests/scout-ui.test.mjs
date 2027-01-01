import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const html = read('scout.html');
const source = Array.from(html.matchAll(/<script src="([^"]+)"/g), m => read(m[1])).join('\n');

function studio(search = '?track=jp22c') {
  function node(tag) {
    const classes = new Set();
    return {
      tagName:tag.toUpperCase(), children:[], dataset:{}, style:{}, textContent:'',
      classList:{
        contains:k => classes.has(k),
        toggle(k,on = !classes.has(k)) { if (on) classes.add(k); else classes.delete(k); }
      },
      append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = items; },
      setAttribute(k,v) { this[k] = String(v); },
      insertRow() { const row = node('tr'); this.append(row); return row; },
      insertCell() { const cell = node('td'); this.append(cell); return cell; },
      click() { if (!this.disabled) this.onclick?.(); },
      showModal() { this.open = true; }, close() { this.open = false; },
      scrollIntoView() {}, addEventListener(k,fn) { this['on'+k] = fn; }
    };
  }
  const ids = {}, controls = [];
  for (const [,tag,attrs] of html.matchAll(/<(\w+)\s+([^>]+)>/g)) {
    const item = node(tag), id = attrs.match(/\bid="([^"]+)"/)?.[1];
    if (tag === 'input') item.checked = /\bchecked\b/.test(attrs);
    if (id) ids[id] = item;
    for (const [,key,value] of attrs.matchAll(/data-(\w+)="([^"]+)"/g)) item.dataset[key] = value;
    controls.push(item);
  }
  ids.progress.firstElementChild = node('i');
  const document = {
    ...node('document'), body:node('body'), documentElement:node('html'),
    getElementById:id => ids[id], createElement:node, createElementNS:(_,tag) => node(tag),
    querySelectorAll(selector) {
      const [,key] = selector.match(/^\[data-(\w+)\]$/);
      return controls.filter(b => key in b.dataset);
    }
  };
  let time = 0, frame = null;
  const app = {
    document, window:node('window'), location:{search}, URLSearchParams,
    performance:{now:() => time},
    requestAnimationFrame(fn) { assert.equal(frame,null); frame = fn; return 1; },
    cancelAnimationFrame() { frame = null; }
  };
  runInNewContext(source,app);
  function tick() {
    const fn = frame;
    frame = null;
    time += 250;
    fn(time);
  }
  function finish() {
    for (let i=0; i<600 && frame; i++) tick();
    assert.equal(frame,null);
  }
  const key = key => document.onkeydown({key,target:document.body,preventDefault(){}});
  const track = id => ids.tracks.children.find(b => b.dataset.track === id).click();
  const scores = () => ['best','budget','count','safe','hope','index'].map(k => ids[k].textContent);
  document.querySelectorAll('[data-rate]').find(b => b.dataset.rate === '16').click();
  return {ids,document,tick,finish,key,track,scores};
}

test('manual entry from the two-rule inquiry does not give the next move away', () => {
  const {ids,key}=studio('?manual=1&track=jp22s');
  assert.equal(ids.hint['aria-pressed'],'false');
  assert.equal(ids.inquiry.href,'scout-inquiry.html?track=jp22s');
  key('ArrowUp');
  assert.doesNotMatch(ids.decision.textContent,/建议向/);
  ids.hint.click();
  assert.equal(ids.hint['aria-pressed'],'true');
  assert.match(ids.decision.textContent,/建议向/);
});

test('auto scout stops at first arrival, a sprint scores once, and prior actions stay read-only', () => {
  const {ids,finish,tick,key,scores} = studio();
  assert.equal(ids.sprint.disabled,true);
  assert.match(ids.board['aria-label'],/16×16/);
  ids.auto.click();
  finish();
  assert.equal(ids.count.textContent,'1 / 5');
  assert.equal(ids.best.textContent,'—');
  assert.equal(ids.sprint.disabled,false);
  assert.equal(ids.runs.children.length,1);
  assert.equal(ids.runs.children[0].children[4].textContent,ids.safe.textContent);
  const expected = parseFloat(ids.safe.textContent);
  const remaining = Number(ids.budget.textContent);
  ids.sprint.click();
  assert.equal(ids.seek.disabled,true);
  tick();
  ids.auto.click();
  const paused = scores();
  ids.auto.click();
  finish();
  assert.deepEqual(scores(),paused);
  assert.equal(ids.runs.children.length,2);
  assert.equal(ids.runs.children[1].children[3].textContent,ids.safe.textContent);
  assert.equal(ids.count.textContent,'2 / 5');
  assert.equal(Number(ids.best.textContent),expected);
  assert.ok(Math.abs(remaining-Number(ids.budget.textContent)-expected)<.02);
  const live = scores();
  ids.runs.children[1].children.at(-1).children[0].click();
  finish();
  assert.deepEqual(scores(),live);
  ids.prev.click();
  assert.equal(ids.note.readOnly,true);
  assert.equal(ids.best.textContent,'—');
  assert.equal(ids.count.textContent,'1 / 5');
  const historical = scores();
  for (const id of ['auto','step','fork','sprint','turnBack','north']) assert.equal(ids[id].disabled,true,id);
  key('ArrowUp');
  assert.deepEqual(scores(),historical);
  ids.seek.value = 0;
  ids.seek.oninput();
  assert.equal(ids.count.textContent,'0 / 5');
  ids.live.click();
  assert.equal(ids.note.readOnly,false);
  assert.deepEqual(scores(),live);
});

test('pausing at a newly blocked route and resuming use a single start', () => {
  const {ids,finish} = studio();
  assert.equal(ids.breakWall.checked,false);
  ids.breakWall.checked = true;
  ids.auto.click();
  finish();
  assert.match(ids.feedback.textContent,/新墙/);
  assert.equal(ids.turnBack.disabled,false);
  assert.equal(ids.sprint.disabled,true);
  ids.breakWall.checked = false;
  ids.auto.click();
  finish();
  assert.equal(ids.count.textContent,'1 / 5');
  assert.equal(ids.sprint.disabled,false);
});

test('cancelling a final scout leaves one sprint and the fifth run locks driving', () => {
  const {ids,finish,scores,key} = studio();
  ids.auto.click();
  finish();
  for (let i=0; i<3; i++) {
    ids.sprint.click();
    finish();
  }
  assert.equal(ids.count.textContent,'4 / 5');
  const before = scores();
  key('ArrowUp');
  assert.equal(ids.confirm.open,true);
  ids.cancel.click();
  assert.deepEqual(scores(),before);
  ids.sprint.click();
  finish();
  assert.equal(ids.count.textContent,'5 / 5');
  assert.equal(ids.runs.children.length,5);
  assert.equal(ids.sprint.disabled,true);
  assert.equal(ids.auto.disabled,true);
  assert.equal(ids.best.textContent,before[0]);
  const result = scores();
  key('ArrowUp');
  assert.deepEqual(scores(),result);
});

test('a second scouting run updates the comparison only for the current track and action history', () => {
  const {ids,finish,track} = studio();
  ids.auto.click();
  finish();
  ids.north.click();
  ids.turnBack.click();
  ids.accept.click();
  const comparison = ids.compare.textContent;
  assert.match(comparison,/首次连通后/);
  ids.seek.value = 0;
  ids.seek.oninput();
  assert.notEqual(ids.compare.textContent,comparison);
  ids.live.click();
  assert.equal(ids.compare.textContent,comparison);
  track('jp22s');
  assert.notEqual(ids.compare.textContent,comparison);
});

test('language, theme and map controls preserve results and changing tracks isolates notes and races', () => {
  const {ids,document,finish,track,key,scores} = studio('?track=jp22s&lang=en');
  assert.equal(document.documentElement.lang,'en');
  ids.auto.click();
  finish();
  ids.sprint.click();
  finish();
  assert.ok(Number(ids.best.textContent)>0);
  ids.note.value = 'Keep one more start.';
  ids.note.oninput();
  const result = scores();
  for (const id of ['focus','known','hint','theme','lang']) ids[id].click();
  assert.ok(document.documentElement.classList.contains('dark'));
  assert.equal(document.documentElement.lang,'zh-CN');
  assert.deepEqual(scores(),result);
  track('jp22');
  assert.match(ids.board['aria-label'],/32×32/);
  assert.equal(ids.best.textContent,'—');
  assert.equal(ids.note.value,'');
  key('ArrowUp');
  ids.turnBack.click();
  ids.accept.click();
  assert.equal(ids.count.textContent,'1 / 5');
  const separate = scores();
  track('jp22s');
  assert.deepEqual(scores(),result);
  assert.equal(ids.note.value,'Keep one more start.');
  track('jp22');
  assert.deepEqual(scores(),separate);
});

test('decision points allow two teams to test different strategies from the same observations', () => {
  const a=studio('?track=jp22&decision=1');
  const b=studio('?track=jp22&decision=1');
  for (const team of [a,b]) {
    team.finish();
    assert.equal(team.ids.preparing.open,false);
    assert.equal(team.ids.count.textContent,'3 / 5');
    assert.equal(team.ids.budget.textContent,'194.10');
    assert.equal(team.ids.safe.textContent,'64.37 s');
    assert.equal(team.ids.hope.textContent,'53.24 s');
  }
  assert.deepEqual(a.scores(),b.scores());
  a.ids.sprint.click();
  a.finish();
  assert.equal(a.ids.best.textContent,'64.37');
  b.ids.auto.click();
  b.finish();
  assert.equal(b.ids.budget.textContent,'81.90');
  assert.equal(b.ids.safe.textContent,b.ids.hope.textContent);
  b.ids.sprint.click();
  b.finish();
  assert.equal(b.ids.best.textContent,'61.12');
  assert.equal(b.ids.budget.textContent,'20.78');
  assert.equal(b.ids.sprint.disabled,true);
  assert.equal(a.ids.count.textContent,'4 / 5');
});

test('a cancelled opening replay leaves a clean map and all five starts', () => {
  const {ids,tick,finish}=studio('?track=jp22s&decision=1');
  tick();
  ids.skipIntro.click();
  finish();
  assert.equal(ids.count.textContent,'0 / 5');
  assert.equal(ids.budget.textContent,'600.00');
  assert.equal(ids.sprint.disabled,true);
});

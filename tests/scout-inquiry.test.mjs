import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const html = read('scout-inquiry.html');
const source = Array.from(html.matchAll(/<script src="([^"]+)"/g), m => read(m[1])).join('\n');

function inquiry(search = '') {
  function node(tag) {
    const classes = new Set();
    return {
      tagName:tag.toUpperCase(), children:[], dataset:{}, style:{}, textContent:'', value:'',
      classList:{
        contains:key => classes.has(key),
        toggle(key,on = !classes.has(key)) { if (on) classes.add(key); else classes.delete(key); }
      },
      append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = items; },
      setAttribute(key,value) { this[key] = String(value); },
      insertRow() { const row = node('tr'); this.append(row); return row; },
      insertCell() { const cell = node('td'); this.append(cell); return cell; },
      click() { if (!this.disabled) this.onclick?.(); },
      focus() {}, scrollIntoView() {}, addEventListener(key,fn) { this['on'+key] = fn; }
    };
  }
  const ids = {}, labels = [];
  for (const [,tag,attrs,content] of html.matchAll(/<([a-z][a-z0-9]*)(\s[^>]*)>([^<]*)/gi)) {
    const item = node(tag), id = attrs.match(/\sid="([^"]+)"/)?.[1];
    const en = attrs.match(/\sdata-en="([^"]+)"/)?.[1];
    item.hidden = /\shidden(?:\s|$)/.test(attrs);
    if (id) ids[id] = item;
    if (en) {
      item.textContent = content;
      item.dataset.en = en;
      labels.push(item);
    }
  }
  const document = {
    ...node('document'), body:node('body'), documentElement:node('html'),
    getElementById:id => ids[id], createElement:node, createElementNS:(_,tag) => node(tag),
    querySelectorAll(selector) { assert.equal(selector,'[data-en]'); return labels; }
  };
  let download, interval = null;
  const app = {
    document, window:{...node('window'),confirm:()=>true}, location:{search}, URLSearchParams, Blob,
    URL:{createObjectURL(blob) { download = blob; return 'blob:record'; }, revokeObjectURL() {}},
    setTimeout:fn => fn(),
    setInterval(fn) { assert.equal(interval,null); interval = fn; return 1; },
    clearInterval() { interval = null; }
  };
  runInNewContext(source,app);
  const change = (id,value) => { ids[id].value = value; ids[id].onchange(); };
  const input = (id,value) => { ids[id].value = value; ids[id].oninput(); };
  const fields = () => ['track','game','orderA','memoryA','orderB','memoryB','predict','peer','revise']
    .map(key => ids[key].value);
  const results = () => [ids.resultA.textContent,ids.resultB.textContent];
  const step = () => Number(ids.seek.value);
  async function save(id = 'save') {
    download = null;
    ids[id].click();
    return JSON.parse(await download.text());
  }
  async function open(data) {
    ids.open.click();
    ids.file.files = [new Blob([JSON.stringify(data)])];
    await ids.file.onchange();
  }
  const sample = () => structuredClone(app.window.occIdeaSample());
  const point = (x,y) => {
    ids.editor.createSVGPoint = () => ({matrixTransform() { return this; }});
    ids.editor.getScreenCTM = () => ({inverse() {}});
    ids.editor.onclick({clientX:x,clientY:y});
  };
  return {ids,document,change,input,fields,results,step,save,open,sample,point,tick:() => interval(),paused:() => !interval};
}

function trail(svg) {
  const nodes = root => [root,...root.children.flatMap(nodes)];
  return nodes(svg).find(el => el['data-scout']==='path').d;
}

test('the two mice take the same five steps, then choose different exits on step six', () => {
  const {ids,fields,results,step,input} = inquiry();
  assert.deepEqual(fields().slice(0,6),['jp22c','goal','RFL','none','LFR','none']);
  assert.equal(step(),0);
  assert.equal(Number(ids.seek.max),0);
  assert.ok(ids.seek.disabled);
  assert.ok(ids.split.disabled);
  for (const text of results()) assert.match(text,/^第 0 步 · 1 格$/);
  assert.equal(trail(ids.plotA),'M25 775');
  assert.equal(trail(ids.plotB),'M25 775');
  ids.step.click();
  assert.equal(step(),1);
  ids.prev.click();
  assert.equal(step(),0);
  ids.fork.click();
  assert.equal(step(),5);
  assert.equal(Number(ids.seek.max),5);
  assert.ok(ids.split.disabled);
  assert.equal(trail(ids.plotA),trail(ids.plotB));
  const fork = results();
  ids.end.click();
  assert.equal(step(),247);
  assert.equal(Number(ids.seek.max),247);
  for (const text of results()) assert.match(text,/循环/);
  ids.split.click();
  assert.equal(step(),5);
  assert.deepEqual(results(),fork);
  input('seek','6');
  assert.equal(step(),6);
  assert.notEqual(trail(ids.plotA),trail(ids.plotB));
  ids.origin.click();
  assert.equal(step(),0);
});

test('the return puzzle withholds the result at step 111 and compares the first lap to the new route', () => {
  const {ids,fields,results,step,sample} = inquiry('?case=return');
  assert.deepEqual(fields().slice(0,6),['jp22s','goal','RFL','none','RFL','fresh']);
  assert.equal(step(),111);
  assert.equal(Number(ids.seek.max),111);
  assert.ok(ids.split.disabled);
  assert.equal(trail(ids.plotA),trail(ids.plotB));
  assert.deepEqual(sample().rows.map(r=>r.slice(0,2)),[[100,111],[100,111]]);
  const place = ids.hereA.textContent;
  assert.equal(place,ids.hereB.textContent);
  for (const text of results()) assert.equal(text,'第 111 步 · 100 格');
  for (const key of ['traceA','traceB','pauseTitle','pauseText']) {
    assert.doesNotMatch(ids[key].textContent,/循环|到达目标|115|199/);
  }
  ids.loopA.click();
  assert.equal(step(),1);
  assert.equal(ids.hereA.textContent,place);
  ids.back.click();
  assert.equal(step(),111);
  assert.equal(ids.resultA.textContent,ids.resultB.textContent);
  ids.end.click();
  assert.equal(step(),199);
  assert.match(ids.resultA.textContent,/循环/);
  assert.match(ids.resultB.textContent,/到达/);
  ids.split.click();
  assert.equal(step(),115);
  assert.match(ids.statA.textContent,/^5 步 /);
  assert.match(ids.statB.textContent,/^115 步 /);
  assert.equal(ids.hereA.textContent,ids.hereB.textContent);
  assert.match(ids.traceA.textContent,/旧路.*第 6 步.*南/);
  assert.match(ids.traceB.textContent,/第 116 步.*北/);
  assert.match(ids.visitsA.textContent,/右 0.*左 0/);
  assert.match(ids.visitsB.textContent,/右 1.*左 0/);
  assert.deepEqual(sample().rows.map(r=>r.slice(0,2)),[[6,5],[100,115]]);
});

test('a student can write a prediction before choosing rules and keep it for another trial', () => {
  const {ids,input,change,fields} = inquiry();
  input('predict','先走没去过的地方。');
  change('memoryB','fresh');
  change('orderB','RFL');
  assert.equal(fields()[6],'先走没去过的地方。');
  assert.equal(ids.records.children.length,0);
  ids.again.click();
  assert.equal(fields()[6],'');
  assert.equal(ids.records.children.length,1);
  ids.records.children[0].children.at(-1).children[0].click();
  assert.equal(fields()[6],'先走没去过的地方。');
});

test('a 60-step survey compares visited cells and keeps the two rule settings when changing maze', () => {
  const {ids,change,step,fields,results} = inquiry();
  ids.step.click();
  change('game','survey');
  assert.equal(step(),0);
  ids.end.click();
  assert.equal(step(),60);
  assert.equal(Number(ids.seek.max),60);
  const [a,b] = results();
  assert.match(a,/55/);
  assert.match(b,/56/);
  change('orderA','FRL');
  assert.equal(step(),0);
  change('memoryB','stack');
  ids.step.click();
  change('track','jp22');
  assert.equal(step(),0);
  assert.deepEqual(fields().slice(0,6),['jp22','survey','FRL','none','LFR','stack']);
});

test('loading a previous round brings back both rules, the action cursor and student reasoning', () => {
  const {ids,change,input,fields,results,step} = inquiry();
  input('predict','先向右走。');
  ids.end.click();
  input('peer','往左也能走。');
  input('revise','回看第六步。');
  const original = fields(), outcome = results(), final = step();
  change('memoryA','fresh');
  assert.equal(step(),0);
  const row = ids.records.children[0];
  row.children.at(-1).children[0].click();
  assert.deepEqual(fields(),original);
  assert.deepEqual(results(),outcome);
  assert.equal(step(),final);
});

test('pausing playback, focusing the maps and switching presentation leave the investigation intact', () => {
  const {ids,document,fields,step,tick,paused} = inquiry();
  ids.play.click();
  assert.equal(paused(),false);
  tick();
  assert.equal(step(),1);
  ids.play.click();
  assert.equal(paused(),true);
  const settings = fields();
  const trails = [trail(ids.plotA),trail(ids.plotB)];
  ids.focus.click();
  ids.theme.click();
  ids.lang.click();
  assert.ok(document.documentElement.classList.contains('dark'));
  assert.equal(document.documentElement.lang,'en');
  assert.equal(step(),1);
  assert.deepEqual(fields(),settings);
  assert.deepEqual([trail(ids.plotA),trail(ids.plotB)],trails);
  ids.play.click();
  ids.origin.click();
  assert.equal(paused(),true);
  assert.equal(step(),0);
});

test('JSON round trips preserve the investigation and failed imports leave it untouched', async () => {
  const first = inquiry();
  first.ids.step.click();
  first.change('memoryA','fresh');
  first.input('predict','保留原始猜想');
  first.ids.fork.click();
  first.input('peer','从同一起点出发');
  first.input('revise','增加记忆');
  const data = await first.save();
  const second = inquiry();
  await second.open(data);
  assert.deepEqual(second.fields(),first.fields());
  assert.equal(second.step(),first.step());
  assert.deepEqual(second.results(),first.results());
  const before = await second.save();
  assert.deepEqual(before,data);
  assert.equal(before.history.length,1);
  const invalid = structuredClone(data);
  invalid.round.predict = '不应覆盖原猜想';
  invalid.history[0].B.order = 'RRR';
  for (const record of [invalid,{...data,version:'unknown'},{...data,round:{...data.round,seen:9999}}]) {
    await second.open(record);
    assert.match(second.ids.message.textContent,/无效/);
    assert.deepEqual(second.fields(),first.fields());
    assert.deepEqual(await second.save(),before);
  }
});

test('one condition changes a loop to a two-step arrival, and swapping only the rules swaps results', async () => {
  const {ids,change,point,results,sample,save} = inquiry();
  ids.construct.click();
  assert.equal(ids.builder.hidden,false);
  ids.blankMap.click();
  change('cellX','1');
  change('cellY','1');
  ids.setGoal.click();
  ids.applyMap.click();
  assert.equal(ids.track.value,'custom');
  assert.equal(ids.scout.hidden,true);
  assert.match(ids.budget.textContent,/420 s/);
  change('orderB','RFL');
  ids.compose.click();
  ids.addB.click();
  const first = () => ids.clausesB.children[0].children;
  const choose = (control,value) => { control.value=value; control.onchange(); };
  choose(first()[1],'left');
  choose(first()[2],'LFR');
  ids.step.click();
  assert.match(ids.traceB.textContent,/第 1 条/);
  ids.end.click();
  const [a,b] = results();
  assert.match(a,/循环/);
  assert.match(b,/到达/);
  assert.deepEqual(sample().rows.map(r=>r[1]),[29,2]);
  ids.swap.click();
  assert.deepEqual(sample().rows,[[1,0,0],[1,0,0]]);
  ids.end.click();
  assert.deepEqual(results(),[b,a]);
  const data = await save();
  assert.deepEqual(data.round.plan,data.history[0].plan);
  assert.deepEqual(data.round.A,data.history[0].B);
  assert.equal(data.round.plan.goals[0],49);
  ids.construct.click();
  ids.copyMap.click();
  point(49,375);
  assert.equal((await save()).draft.walls[56] & 2,2);
  assert.deepEqual((await save()).round,data.round);
});

test('multiple matching conditions honor priority and the eight-row limit in both languages', async () => {
  const {ids,save,input} = inquiry();
  input('predict','我想先往前。');
  ids.compose.click();
  ids.addA.click();
  ids.addA.click();
  const row = i => ids.clausesA.children[i].children;
  const when = row(1)[1];
  when.value='front';
  when.onchange();
  const order = row(1)[2];
  order.value='RFL';
  order.onchange();
  const initial = (await save()).round.A.conditions;
  row(1)[3].click();
  assert.deepEqual((await save()).round.A.conditions,[initial[1],initial[0]]);
  row(0)[4].click();
  assert.deepEqual((await save()).round.A.conditions,initial);
  row(1)[5].click();
  for (let i=0;i<8;i++) ids.addA.click();
  assert.equal(ids.addA.disabled,true);
  assert.equal(ids.clausesA.children.length,8);
  ids.lang.click();
  assert.equal(row(0)[1].children[0].textContent,'Right open');
  assert.equal(ids.predict.value,'我想先往前。');
  assert.equal(ids.records.children.length,0);
});

test('wall editing protects boundaries, permits a blocked counterexample and restores a prior round', async () => {
  const {ids,save,change,point,step,results} = inquiry();
  ids.fork.click();
  const original = await save();
  ids.construct.click();
  ids.copyMap.click();
  assert.equal(ids.wallS.disabled,true);
  assert.equal(ids.wallW.disabled,true);
  ids.wallN.click();
  assert.match(ids.draftInfo.textContent,/不通/);
  assert.equal(step(),5);
  const data = await save();
  assert.deepEqual(data.round,original.round);
  const restored = inquiry();
  await restored.open(data);
  assert.equal(restored.ids.builder.hidden,false);
  assert.deepEqual(await restored.save(),data);
  ids.undoMap.click();
  assert.match(ids.draftInfo.textContent,/可通往/);
  ids.wallN.click();
  ids.applyMap.click();
  assert.equal(step(),0);
  assert.ok(ids.end.disabled);
  for (const result of results()) assert.match(result,/无路/);
  ids.records.children[0].children.at(-1).children[0].click();
  assert.deepEqual((await save()).round,original.round);
  change('track','jp22c');
  ids.construct.click();
  ids.blankMap.click();
  ids.brush.value='start';
  point(125,225);
  ids.brush.value='goal';
  point(175,225);
  ids.applyMap.click();
  assert.equal(trail(ids.plotA),'M125 225');
  assert.equal(trail(ids.plotB),'M125 225');
  assert.deepEqual((await save()).round.plan.goals,[35]);
});

test('puzzle exchange strips notes and answers, then replays both teams on an independent maze', async () => {
  const author = inquiry(), peer = inquiry();
  author.ids.construct.click();
  author.ids.copyMap.click();
  author.ids.applyMap.click();
  author.ids.compose.click();
  author.ids.addB.click();
  author.input('predict','只留在本地');
  author.ids.end.click();
  const task = await author.save('share');
  assert.deepEqual(Object.keys(task).sort(),['A','B','game','id','plan','version']);
  peer.ids.step.click();
  const prior = await peer.save();
  await peer.open(task);
  assert.equal(peer.step(),0);
  assert.equal(Number(peer.ids.seek.max),0);
  assert.equal(peer.ids.predict.value,'');
  assert.deepEqual((await peer.save()).history[0],prior.round);
  peer.ids.end.click();
  assert.deepEqual(peer.results(),author.results());
  assert.deepEqual(peer.sample(),author.sample());
  const before = await peer.save();
  const invalid = structuredClone(task);
  invalid.plan.walls[0] = 0;
  for (const data of [invalid,{...task,A:{...task.A,conditions:[{when:'secret',order:'RFL'}]}}]) {
    await peer.open(data);
    assert.match(peer.ids.message.textContent,/无效/);
    assert.deepEqual(await peer.save(),before);
  }
});

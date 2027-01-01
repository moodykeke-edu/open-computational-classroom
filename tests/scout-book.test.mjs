import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const files = [...read('scout.html').matchAll(/<script src="([^"]+)"/g)].map(([,file]) => file);
const source = files.slice(0, files.indexOf('scout-book.js') + 1).map(read).join('\n');
const { ScoutBook, Scout, MouseContests } = runInNewContext(source + '\n({ScoutBook, Scout, MouseContests})');
const { create, play, at, save, open } = ScoutBook;

test('records keep only the contest, explicit actions and notes, separate from both live sessions', () => {
  for (const id of MouseContests.ids) {
    const book = create(id);
    assert.deepEqual(open(save(book)), book);
    book.note = '探'.repeat(480);
    play(book,'N');
    play(book,'return');
    play(book,'N');
    const data = save(book);
    assert.deepEqual(structuredClone(data), {version:'occ-scout-1', id, actions:['N','return','N'], note:book.note});
    const copy = open({...data, state:{best:0}, used:0, walls:[], config:{speed:99}});
    assert.deepEqual(copy, book);
    data.actions[0] = 'S';
    assert.deepEqual([...copy.actions], ['N','return','N']);
    play(copy,'return');
    assert.deepEqual([...book.actions], ['N','return','N']);
    assert.equal(book.state.starts, 2);
    assert.equal(book.state.history.length, 1);
  }
});

test('a failed command leaves the scout and action log together at the last legal frame', () => {
  const book = create('jp22c');
  const start = book.state;
  for (const action of ['W','S','return','sprint','north',null,['N'],{}]) {
    assert.throws(() => play(book,action));
    assert.equal(book.state, start);
    assert.equal(book.actions.length, 0);
  }
  play(book,'N');
  const moving = book.state;
  assert.throws(() => play(book,'sprint'));
  assert.equal(book.state, moving);
  assert.deepEqual([...book.actions], ['N']);
  for (const k of [-1,2,0.5,'1',null,NaN]) assert.throws(() => at(book,k), {name:'RangeError'});
});

test('opening a guided run replays the sprint and looking back preserves the live map and time', () => {
  const book = create('jp22s');
  const frames = [book.state];
  while (!Scout.view(book.state).canSprint && book.actions.length < 600) {
    const {hint} = Scout.view(book.state);
    play(book,'auto');
    assert.equal(book.actions.at(-1),hint);
    frames.push(book.state);
  }
  assert.ok(Scout.view(book.state).canSprint);
  play(book,'sprint');
  frames.push(book.state);
  const data = JSON.parse(JSON.stringify(save(book)));
  assert.ok(!data.actions.includes('auto'));
  const copy = open(data);
  const live = copy.state;
  assert.equal(live.history.at(-1).kind, 'sprint');
  assert.ok(live.best > 0);
  assert.deepEqual(live,book.state);
  for (const k of [frames.length-2, 32, 31, 33, 0, frames.length-1]) {
    const frame = at(copy,k);
    assert.deepEqual(frame, frames[k]);
    assert.throws(() => { frame.known[0] = 0; });
    assert.equal(copy.state,live);
    assert.deepEqual(structuredClone(save(copy)),data);
  }
  play(copy,'sprint');
  assert.deepEqual(at(copy,data.actions.length),live);
});

test('malformed records and legal commands in impossible sequences fail during import', () => {
  const base = save(create('jp22'));
  const finished = Array.from({length:Scout.maxStarts}, () => ['N','return']).flat();
  assert.ok(Scout.view(open({...base,actions:finished}).state).done);
  for (const data of [null, undefined, {}, {...base,version:'occ-scout-2'}, {...base,id:'unknown'},
    {...base,id:['jp22']}, {...base,note:'x'.repeat(481)}, {...base,note:1}]) {
    assert.throws(() => open(data));
  }
  for (const actions of [null,'N',{},[false],[['N']],['auto'],['W'],['sprint'],['N','sprint'],
    ['return'],['N','return','return'],[...finished,'N']]) {
    assert.throws(() => open({...base,actions}));
  }
  assert.throws(() => open({...base,actions:Array(1801).fill('N')}), /Invalid scout record/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext, runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const source = read('idea-bench.js');
const I = runInNewContext(source+'\nIdeaBench');
const lab = 'mission';
const sample = () => ({
  title:['哪条路更好？','Which route?'],
  labels:[['收益','Gain'],['增量','Delta'],['步数','Steps']],
  rows:[[4,0,7],[1,1,9]], weight:[1,0,0], alternative:[0,1,0]
});
const create = () => I.create(lab,sample());
const evaluate = d => I.compare(d,I.frames(d,'A'),I.frames(d,'B'));
const plain = value => JSON.parse(JSON.stringify(value));

test('all 30 published pages load one runner before one idea bench and supply a local sample', () => {
  const pages = read('tools/public-files.txt').split(/\r?\n/).filter(name=>/^[^/]+\.html$/.test(name));
  assert.equal(new Set(pages).size,30);
  const pair = ['editor-runner.js','idea-bench.js'];
  for (const page of pages) {
    const loaded = [], providers = [];
    for (const [,attrs,body] of read(page).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const src = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
      if (src) assert.match(src,/^(?:[\w-]+\/)*[\w-]+\.js$/,page);
      if (pair.includes(src)) {
        assert.doesNotMatch(attrs,/\b(?:async|defer|module)\b/i,page);
        loaded.push(src);
      }
      if (/\b(?:globalThis|window)\.occIdeaSample\s*=\s*(?:\(\s*\)\s*=>|function\b)/.test(src ? read(src) : body))
        providers.push(src ?? 'inline');
    }
    assert.deepEqual(loaded,pair,page);
    assert.equal(providers.length,1,page+' sample providers: '+providers.join(', '));
  }
});

test('sample rows and both rules receive a private fourth variable and independent bilingual labels', () => {
  const s = sample(), d = I.create(lab,s);
  assert.deepEqual(plain(d.rows),[[4,0,7,0],[1,1,9,0]]);
  assert.deepEqual(plain(d.A.weight),[1,0,0,0]);
  assert.deepEqual(plain(d.B.weight),[0,1,0,0]);
  assert.deepEqual(plain(d.names),[['第 1 行','Row 1'],['第 2 行','Row 2']]);
  assert.equal(d.labels.length,4);
  s.rows[0][0] = 999;
  s.labels[0][1] = 'edited';
  s.weight[0] = -2;
  assert.equal(d.rows[0][0],4);
  assert.equal(d.labels[0][1],'Gain');
  assert.equal(d.A.weight[0],1);
  const names = [['甲','A'],['乙','B']];
  assert.deepEqual(plain(I.create(lab,{...sample(),names}).names),names);
  for (const patch of [{weight:[1,2]},{alternative:[1,2,3,4]},{rows:[[1,2]]},{rows:Array(2)}])
    assert.throws(()=>I.create(lab,{...sample(),...patch}));
});

test('opening validates the laboratory, dimensions, paired text, transition bounds and numeric limits', () => {
  const d = create();
  assert.deepEqual(I.open(plain(d),lab),d);
  for (const patch of [
    {lab:'other'},{version:'future'},{steps:0},{steps:I.maxSteps+1},{steps:1.5},{steps:'2'},
    {rows:[]},{rows:Array(2)},{rows:[[1,2,3],d.rows[1]]},{rows:[Array(4),d.rows[1]]},
    {rows:Array(I.maxRows+1).fill(d.rows[0]),names:Array(I.maxRows+1).fill(d.names[0])},
    {labels:Array(4)},{labels:d.labels.slice(1)},{title:['only']},{title:['','x'.repeat(121)]},
    {names:[['a','b']]},{names:Array(2)},{names:[d.names[0],['b',3]]},
    {claim:null},{peer:'a'.repeat(321)},{revision:3},{A:null},{B:{}},
    {field:-2},{field:4},{width:0},{width:9},{width:2.5}
  ]) assert.throws(()=>I.open({...d,...patch},lab));
  for (const field of [{mode:'future'},{weight:[1,2,3]},{watch:-1},{target:4},{watch:1.5},
    {method:'other'},{threshold:1e9+1},{amount:-1e9-1},{source:4},{source:-2},{source:1.2},{code:'x'.repeat(4097)},{code:null}])
    assert.throws(()=>I.open({...d,B:{...d.B,...field}},lab));
  for (const bad of [null,undefined,NaN,Infinity,-Infinity,'1',false,{},1e10]) {
    assert.throws(()=>I.open({...d,rows:[[4,0,bad,0],d.rows[1]]},lab));
    for (const field of [{weight:[1,2,3,bad]},{amount:bad},{threshold:bad}])
      assert.throws(()=>I.open({...d,A:{...d.A,...field}},lab));
  }
  const max = {...d,steps:I.maxSteps,rows:Array(I.maxRows).fill([1e9,-1e9,0,0]),
    names:Array(I.maxRows).fill(d.names[0]),claim:'x'.repeat(320)};
  assert.equal(I.frames(max,'B').at(-1).length,I.maxRows);
});

test('a single weak stage can reverse a sum. Ignored columns do not cap the minimum', () => {
  const d = create();
  d.rows=[[9,2,30,0],[5,5,1,0]];
  d.A.weight=[1,1,0,0];
  d.B={...d.A,method:'min'};
  const result=evaluate(d);
  assert.deepEqual(plain(result.A[0].leaders),[0]);
  assert.deepEqual(plain(result.B[0].leaders),[1]);
  assert.deepEqual(plain(result.B[0].scores),[2,5]);
  d.B.weight=[0,0,0,0];
  assert.deepEqual(plain(evaluate(d).B[0].scores),[0,0]);
  d.B.weight=[-1,-1,0,0];
  assert.deepEqual(plain(evaluate(d).B[0].scores),[-9,-5]);
});

test('a per-stop delay creates two different ties before the longest initial route leads', () => {
  const d = I.create('lychee',{...sample(),rows:[[64,6,0],[70,5,1],[85,4,2]],weight:[-1,0,0]});
  d.steps=16;
  d.B={...d.A,mode:'change',source:1};
  const result=evaluate(d);
  assert.equal(result.changed,1);
  assert.equal(result.split,6);
  assert.deepEqual(plain([5,6,7,15,16].map(t=>result.B[t].leaders)),[[0],[0,1],[1],[1,2],[2]]);
  assert.equal(result.B[16].rows[2][0],149);
  d.B.source=0;
  d.steps=2;
  assert.equal(evaluate(d).B[2].rows[2][0],340);
});

test('opening a saved code file does not run its contents or reuse supplied results', () => {
  const realm = {calls:0,publishCells(){realm.calls++;},occRunner:{isolate(){realm.calls++;}}};
  const api = runInNewContext(source+'\nIdeaBench',realm);
  const d = create();
  Object.assign(d,{claim:'C',peer:'P',revision:'R'});
  const file = plain({...d,armed:true,results:{winner:'A'},scores:[999],leaders:[1],changed:0,split:7,
    A:{...d.A,mode:'js',code:'globalThis.calls++; return [x,y,z,u]',scores:[999],frames:[['invented']]}});
  const restored = api.open(file,lab);
  assert.deepEqual(plain(restored),plain({...d,A:{...d.A,mode:'js',code:file.A.code}}));
  assert.throws(()=>api.frames(restored,'A'));
  assert.match(api.script(restored,'A'),/publishCells/);
  assert.equal(realm.calls,0);
  file.rows[0][0] = -50;
  assert.equal(restored.rows[0][0],4);
  restored.A.mode = 'score';
  const result = evaluate(restored);
  assert.deepEqual(plain(result.A[0].scores),[4,1]);
  assert.deepEqual(plain(result.A[0].leaders),[0]);
  assert.equal(result.split,0);
  assert.equal(result.changed,-1);
  assert.equal(realm.calls,0);
});

test('both sides start alike, evolve separately, and report the first changed row before a leadership tie', () => {
  const d = create();
  d.B = {...d.A,mode:'change',watch:1,threshold:1,target:0,amount:1};
  const before = plain(d), right = I.frames(d,'B'), left = I.frames(d,'A');
  const result = I.compare(d,left,right);
  assert.deepEqual(plain(d),before);
  assert.equal(result.A.length,d.steps+1);
  assert.deepEqual(result.A[0].rows,result.B[0].rows);
  assert.notEqual(result.A[0].rows,result.B[0].rows);
  assert.notEqual(result.A[0].rows[0],d.rows[0]);
  assert.equal(result.changed,1);
  assert.equal(result.split,3);
  assert.deepEqual(plain(result.B.map(f=>f.leaders)),[[0],[0],[0],[0,1],[1],[1],[1]]);
  assert.deepEqual(plain(result.B.at(-1).rows),[[4,0,7,0],[7,1,9,0]]);
  assert.deepEqual(result.A.at(-1).rows,d.rows);
  d.rows[0][0] = 99;
  assert.equal(result.A[0].rows[0][0],4);
  assert.equal(result.B[0].rows[0][0],4);
  assert.equal(result.B[1].rows[0][0],4);
});

test('conditional changes use the previous step, accept ties and stop on overflow', () => {
  const d = create();
  d.A = {...d.A,mode:'change',watch:0,threshold:3,target:0,amount:-1};
  assert.deepEqual(plain(I.frames(d,'A').map(rows=>rows[0][0])),[3,2,2,2,2,2]);
  d.B = {...d.A};
  assert.equal(evaluate(d).split,-1);
  assert.equal(evaluate(d).changed,-1);
  d.rows[0][0] = 1+1e-11;
  assert.deepEqual(plain(evaluate(d).A[0].leaders),[0,1]);
  d.A.amount = 1e9;
  d.rows[0][0] = 4;
  assert.throws(()=>I.frames(d,'A'));
  for (const side of ['C','toString','__proto__',null]) {
    assert.throws(()=>I.frames(d,side));
    assert.throws(()=>I.script(d,side));
  }
  assert.throws(()=>I.frames({...d,steps:I.maxSteps+1},'B'));
  assert.throws(()=>I.frames({...d,A:{...d.A,mode:'unknown'}},'A'));
});

test('published matrices must contain exactly one finite four-number row per entity per step', () => {
  const d = {...create(),steps:1}, good = I.frames(d,'A');
  for (const bad of [null,[],Array(1),[null],[Array(2)],[[]],[d.rows,d.rows],[[d.rows[0]]],
    ...[[],[1,2,3],[1,2,3,4,5],Array(4),[1,'2',3,4],[NaN,2,3,4],[1,Infinity,3,4],[1,null,3,4],[1,-1e10,3,4]]
      .map(row=>[[row,d.rows[1]]])]) {
    assert.throws(()=>I.verify(d,bad));
    assert.throws(()=>I.compare(d,good,bad));
  }
  const payload = plain(good), checked = I.verify(d,payload);
  payload[0][0][0] = 42;
  assert.equal(checked[0][0][0],4);
});

// Exercise the actual editor worker's publishCells serializer with fixed test code only.
const entry = read('editor-runner.js').match(/  function workerEntry\(\) \{[\s\S]*?\n  \}/)[0];
function runTransition(code) {
  const d = {...create(),steps:2};
  Object.assign(d.B,{mode:'js',code});
  let result, body;
  const worker = createContext({
    Blob:class { constructor(parts){this.text=parts.join('');} },
    URL:{createObjectURL(blob){body=blob.text;return 'blob:test';},revokeObjectURL(){body=null;}},
    postMessage(message){result=message;},
    importScripts(url){assert.equal(url,'blob:test');runInContext(body,worker,{timeout:500});}
  });
  worker.self = worker;
  runInContext('('+entry+')()',worker,{timeout:500});
  worker.onmessage({data:I.script(d,'B')});
  assert.equal(body,null);
  return {d,result};
}

test('generated JavaScript uses one immutable previous generation for every row and publishes through the editor', () => {
  const {d,result} = runTransition('if(!Object.isFrozen(all)||!all.every(Object.isFrozen)) throw Error(); return [all[1-i][0],t,y+i,u+x]');
  assert.equal(result.status,'done',result.error);
  const values = JSON.parse(result.payload);
  assert.deepEqual(values,[[[1,1,0,4],[4,1,2,1]],[[4,2,1,5],[1,2,2,5]]]);
  const output = I.compare(d,I.frames(d,'A'),values);
  assert.equal(output.changed,1);
  assert.deepEqual(plain(output.B.at(-1).rows),values[1]);
  assert.throws(()=>I.script(d,'A'));
});

test('invalid JavaScript transitions return an editor error without a partial matrix', () => {
  for (const code of ['return null','return [x,y,z]','return [x,y,z,NaN]','return [x,y,z,Infinity]',
    'return [x,y,z,1e10]','all[0][0]=0; return [x,y,z,u]','if(t===2) throw Error(); return [x,y,z,u]']) {
    const {result} = runTransition(code);
    assert.equal(result.status,'error');
    assert.equal(result.payload,undefined);
  }
});

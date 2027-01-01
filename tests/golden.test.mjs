import test from 'node:test';
import assert from 'node:assert/strict';
import {attachNotebook} from './record-display.mjs';
import {readFileSync} from 'node:fs';
import {runInNewContext, Script} from 'node:vm';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const page = read('golden-lab.html');
const scripts = [...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const Golden = runInNewContext(scripts[0][2]+'\nGolden');
const plain = value => JSON.parse(JSON.stringify(value));
const initial = plain(Golden.initial);
const measured = {...initial,mode:'measured'};
const notebook = read('records.js');
const log = runInNewContext(notebook.slice(0,notebook.indexOf('\n(() => {'))+'\nexperimentLog');

test('offline bilingual lab loads the notebook and rule lab and links the geometry lessons',()=>{
  assert.equal(scripts.length, 5);
  assert.equal(scripts[0][1].trim(),'id="golden-model"');
  assert.equal(scripts[4][1].trim(),'src="records.js" data-lab="golden"');
  new Script(scripts[0][2]+'\n'+scripts[1][2]+'\n'+notebook);
  assert.doesNotMatch(page,/<link\b|@import|\bfetch\s*\(/i);
  assert.match(page,/<div id="record"><\/div>/);
  for(const route of ['','path/zome','teach/golden','note/golden','concepts/goldenRatio','zome/07']){
    assert.ok(page.includes('href="index.html'+(route?'#'+route:'')+'"'));
  }
  assert.ok(page.includes('https://www.zometool.com/content/ZomeGeometryText.pdf#page=61'));
  assert.equal(new Set([...page.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])).size,
    [...page.matchAll(/\bid="([^"]+)"/g)].length);
});

// Twice a build length in the independent basis 1, sqrt(5).
function radical([s,m,l]){
  return [2*s+m+3*l,m+l];
}
function order([x,y],[u,v]){
  const a=x-u,b=y-v;
  if(!a||!b||Math.sign(a)===Math.sign(b)) return Math.sign(a+b);
  return Math.sign(a)*Math.sign(a*a-5*b*b);
}
const builds=[];
for(let s=0;s<=12;s++) for(let m=0;m<=12-s;m++) for(let l=0;l<=12-s-m;l++){
  if(s+m+l)builds.push([s,m,l]);
}

test('every ideal pair of 1–12 struts agrees with integer comparison of square roots',()=>{
  assert.equal(builds.length,454);
  const exact=builds.map(radical);
  for(const [i,a] of builds.entries()){
    const matches=[];
    for(const [j,b] of builds.entries()){
      const sign=order(exact[i],exact[j]);
      const result=Golden.compare({...initial,a,b});
      assert.equal(result.relation,sign===0?'tie':sign>0?'a':'b');
      assert.equal(result.within,!sign);
      assert.equal(result.gap===0,!sign);
      assert.ok(Math.abs(result.gap-Math.abs(result.a-result.b))<1e-13);
      if(!sign&&i!==j)matches.push(b.join());
    }
    assert.deepEqual(Array.from(Golden.alternatives(a),b=>b.join()).sort(),matches.sort());
  }
  assert.deepEqual(plain(Golden.alternatives([2,2,0])),[[1,1,1],[0,0,2]]);
  assert.deepEqual(plain(Golden.alternatives([0,0,12])),[]);
  assert.equal(Golden.compare({...initial,a:[1,2,0],b:[0,1,1]}).relation,'tie');
  assert.equal(Golden.compare({...initial,a:[1,0,0],b:[0,0,1],tolerance:10000}).within,false);
});

test('decimal gaps and tolerance boundaries use whole hundredths and apply only once',()=>{
  assert.deepEqual({...Golden.compare(measured)},{a:261.8,b:262,gap:0.2,relation:'b',within:false});
  assert.deepEqual({...Golden.compare({...measured,tolerance:0.2})},
    {a:261.8,b:262,gap:0.2,relation:'b',within:true});
  assert.deepEqual({...Golden.compare({...measured,lengths:[0.1,0.2,0.3],tolerance:0})},
    {a:0.3,b:0.3,gap:0,relation:'tie',within:true});
  const repeated={...measured,a:[5,5,0],b:[0,0,5]};
  assert.deepEqual({...Golden.compare({...repeated,tolerance:0.99})},
    {a:1309,b:1310,gap:1,relation:'b',within:false});
  assert.equal(Golden.compare({...repeated,tolerance:1}).within,true);
  const practice={...measured,lengths:[0.01,0.03,0.05],a:[0,0,1],b:[1,1,0],tolerance:0.01};
  assert.deepEqual({...Golden.compare(practice)},{a:0.05,b:0.04,gap:0.01,relation:'a',within:true});
  assert.equal(Golden.compare({...practice,tolerance:0}).within,false);
  assert.equal(Golden.compare({...practice,lengths:[1,2,10000],a:[0,0,12]}).a,120000);
});

test('a sweep compares 453 distinct alternatives per A before advancing, with exact tolerance checks',()=>{
  for(const start of [initial,{...measured,tolerance:0.2},{...initial,a:[0,0,12],b:[0,0,12]}]){
    const step=Golden.sweep({...start,prediction:'tie',revealed:true});
    let lastA='';
    for(let round=0;round<2;round++){
      const seen=new Set();
      let hits=0,minimum=Infinity,currentA;
      for(let n=1;n<builds.length;n++){
        const item=step(),{next}=item;
        if(!currentA)currentA=next.a.join();
        assert.equal(next.a.join(),currentA);
        assert.notEqual(next.b.join(),currentA);
        assert.equal(next.prediction,'none');
        assert.equal(next.revealed,false);
        seen.add(next.b.join());
        const result=Golden.compare(next);
        if(result.within)hits++;
        minimum=Math.min(minimum,result.gap);
        assert.equal(item.tried,n);
        assert.equal(item.total,453);
        assert.equal(item.hits,hits);
        assert.equal(item.bestGap,minimum);
        assert.equal(Golden.compare({...next,b:item.best}).gap,minimum);
      }
      if(!round)assert.equal(currentA,start.a.join());
      assert.notEqual(currentA,lastA);
      assert.equal(seen.size,453);
      lastA=currentA;
    }
  }
});

test('presentation compares endpoints without inventing a prediction and keeps its scan through translation',async()=>{
  let demo=false;
  const node=()=>({children:[],setAttribute(k,v){this[k]=v},append(...nodes){this.children.push(...nodes)}});
  const ids=Object.fromEntries([...page.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,node()]));
  ids.guess.children=['a','tie','b'].map(value=>({...node(),dataset:{value}}));
  const window={addEventListener(name,fn){this[name]=fn}};
  const document={
    documentElement:{classList:{contains:()=>demo}},getElementById:id=>ids[id],
    querySelectorAll:()=>[],querySelector:()=>({textContent:'Golden'}),createElement:node
  };
  const app={document,window,location:{hash:'#trial-once',search:'?lang=en'},URLSearchParams};
  runInNewContext(scripts[0][2]+'\n'+scripts[1][2],app);
  const before=app.readExperiment();
  assert.equal(ids.findings.hidden,true);
  demo=true;
  window.resize();
  assert.equal(ids.findings.hidden,false);
  assert.equal(ids.verdict.textContent,'B longer');
  assert.match(ids.delta.textContent,/0\.20 mm/);
  assert.deepEqual(app.readExperiment(),before);
  const stream=window.occStream;
  const book=attachNotebook('golden',app);
  book.record();
  stream.start();
  stream.step();
  await book.checkTranslation(/读数 100\/161.8\/262.*预测 待预测/);
  assert.match(ids.scanBuild.textContent,/1\/453.*mm/);
  assert.notDeepEqual(app.readExperiment().b,before.b);
  assert.equal(app.readExperiment().prediction,'none');
  stream.reset();
  assert.deepEqual(app.readExperiment(),before);
  demo=false;
  window.resize();
  assert.equal(ids.findings.hidden,true);
  ids.invalid.hidden=false;
  assert.equal(stream.start(),false);
});

test('the two trial links compare single and double builds against one fixed total tolerance',()=>{
  for(const hash of ['', '#trial-2', '#trial-once/', '#trial-twice?revealed=true', '#trial-ONCE', '#__proto__']){
    assert.deepEqual(plain(Golden.preset(hash)),initial);
  }
  const runs=[];
  for(const [hash,n,gap,within] of [['#trial-once',1,0.2,true],['#trial-twice',2,0.4,false]]){
    const state=Golden.preset(hash);
    assert.deepEqual(plain(state),{...measured,a:[n,n,0],b:[0,0,n],lengths:[100,161.8,262],
      tolerance:0.2,prediction:'none',revealed:false});
    assert.deepEqual(plain(Golden.compare(state)),{a:261.8*n,b:262*n,gap,relation:'b',within});
    runs.push(Golden.validate({...state,prediction:'b',revealed:true}));
    state.lengths[0]=90;
    state.a[0]=9;
    assert.deepEqual(plain(Golden.initial),initial);
  }
  const saved=log.encode('golden',runs[1],runs,'');
  const replay=log.decode(saved,'golden',Golden.validate);
  assert.deepEqual(plain(replay.trials.map(s=>Golden.compare(s).within)),[true,false]);
});

test('example replays with original readings, predictions and distinct tolerance decisions',()=>{
  const raw=read('examples/golden.json');
  const {current,trials,conclusion}=log.decode(raw,'golden',Golden.validate);
  assert.deepEqual(JSON.parse(log.encode('golden',current,trials,conclusion)),JSON.parse(raw));
  assert.deepEqual(plain(current),plain(trials.at(-1)));
  assert.deepEqual(plain(trials.map(input=>{
    const {gap,relation,within}=Golden.compare(input);
    assert.equal(input.revealed,true);
    assert.equal(input.prediction,relation);
    return [gap,relation,within];
  })),[[0,'tie',true],[0.2,'b',false],[0.2,'b',true]]);
  const forged=log.encode('golden',current,[...trials,{...current,gap:0}],conclusion);
  assert.throws(()=>log.decode(forged,'golden',Golden.validate));
});

test('strict records reject malformed arrays, mixed units, invalid precision and answer injection',()=>{
  const valid=Golden.validate(initial);
  assert.deepEqual(plain(valid),initial);
  for(const key of ['a','b','lengths'])assert.notEqual(valid[key],initial[key]);
  const bad=[null,undefined,false,[],5,'',Object.create(initial),{...initial,version:'future'},
    {...initial,within:true},{...initial,[Symbol()]:1},{...initial,['__proto__']:{}},
    {...initial,revealed:true},{...initial,revealed:1},{...initial,prediction:'same'},
    {...initial,mode:'cm'},{...initial,mode:0}];
  for(const key of Object.keys(initial)){
    const partial={...initial};
    delete partial[key];
    bad.push(partial);
  }
  const sparse=[1,0,0];
  delete sparse[1];
  const triples=[null,[],[1],[1,2],[1,2,3,4],sparse,[1,'2',3],[1,true,3],
    [1,NaN,3],[1,Infinity,3],[1,-1,3],Object.assign([1,2,3],{extra:true})];
  for(const value of [...triples,[0,0,0],[5,5,3],[1.1,0,0],[13,0,0]]){
    bad.push({...initial,a:value},{...initial,b:value});
    assert.throws(()=>Golden.alternatives(value));
  }
  for(const lengths of [...triples,[0,1,2],[1,1,2],[3,2,1],[0.001,1,2],[1,2,10000.01]]){
    bad.push({...initial,lengths});
  }
  for(const tolerance of [-1,0.001,10000.01,NaN,Infinity,'1',false,null,undefined])bad.push({...initial,tolerance});
  for(const invalid of bad){
    assert.throws(()=>Golden.validate(invalid));
    assert.throws(()=>Golden.compare(invalid));
  }
});

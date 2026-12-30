import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=['coordinates','world-grid','world-space','world-habitat','world-timeline','world-paint','world-studio','world-sweep','world-watch']
  .map(file=>readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8')).join('\n');
const {T,S,W,X}=runInNewContext(source+'\n({T:WorldTimeline,S:WorldStudio,W:WorldWatch,X:WorldSweep})',
  {},{contextCodeGeneration:{strings:false,wasm:false}});
const settings={field:'grass',cell:112,metric:'mean',until:'reverse',threshold:.5,steps:48};
function collect(it){
  const rows=[];
  for(;;){
    const event=it.next();
    if(event.done)return [rows,event.value];
    rows.push(event.value);
  }
}

test('rain reversal stops exactly at the sign change, with both measurements in CSV',()=>{
  const book=S.create('rain'),[rows,result]=collect(W.run(book,settings));
  assert.equal(rows.length,19);
  assert.ok(rows[17].gap>0&&rows[18].gap<0&&rows[18].hit);
  assert.equal(T.now(result).a.tick,18);
  assert.equal(T.now(book).a.tick,0);
  const csv=W.csv(book,settings,rows).trim().split('\r\n');
  assert.equal(csv.length,20);
  assert.equal(Number(csv[19].split(',').at(-2)),rows[18].gap);
  assert.equal(rows[18].a,S.mean(T.now(result).a.grass));
});
test('observation forks at the cursor without applying future edits or mutating another branch',()=>{
  const book=S.create('predator');
  T.step(book);T.branch(book);T.step(book);
  T.edit(book,{type:'paint',key:'water',ids:[10],value:1});
  T.seek(book,1);
  const before=JSON.stringify(T.save(book));
  const o={...settings,metric:'cell',field:'water',cell:10,until:'finish',steps:120};
  const [rows,end]=collect(W.run(book,o));
  assert.notEqual(rows[1].b,1);
  assert.equal(end.track.frames.length,T.limit);
  assert.equal(rows.length,121);
  for(const i of [0,1,57,120]){
    const [,copy]=collect(W.replay(book,i));
    assert.equal(T.now(copy).b.water[10],rows[i].b);
    T.swap(copy);T.step(copy);
  }
  assert.equal(JSON.stringify(T.save(book)),before);
  assert.deepEqual(T.now(end).b,T.now(T.restore(T.save(end))).b);
});
test('levels can match the initial state, equality alone is not a reversal, cancellation is safe',()=>{
  const book=S.create('rain');
  for(const until of ['above','below','gap']){
    const [rows]=collect(W.run(book,{...settings,until,threshold:until==='below'?1:0,metric:'max'}));
    assert.equal(rows.length,1);
    assert.equal(rows[0].b,Math.max(...T.now(book).b.grass));
  }
  const r=T.recipe(T.now(book).beta);
  r.rules.grass='0.5 + (rain - 0.52) * sin(t)';
  T.edit(book,{type:'recipe',value:r});T.edit(book,{type:'sync'});
  assert.equal(collect(W.run(book,{...settings,steps:4}))[0].length,5);
  const it=W.run(book,settings);
  it.next();it.next();it.return();
  assert.equal(book.track.frames.length,1);
  for(const bad of [{metric:'bad'},{until:'bad'},{cell:-1},{steps:0},{steps:10001},{threshold:NaN}]){
    assert.throws(()=>W.run(book,{...settings,...bad}).next());
  }
});
test('the guide matches each of three seed trials and the reversal of their mean',()=>{
  const plan=X.prepare(S.create('rain'),{x:{key:'rain',values:[.7]},field:'grass',metric:'mean',cell:112,
    steps:24,seeds:[39,40,41]});
  const result=collect(X.run(plan))[0].at(-1).row;
  const guide=readFileSync(new URL('../BIOSPHERE.md',import.meta.url),'utf8').replaceAll('\r\n','\n');
  const display=value=>(value*100).toFixed(3)+'%';
  const row=(seed,a,b,step)=>'| '+seed+' | '+display(a)+' | '+display(b)+' | '+step+' |';
  const expected=Array.from(result.samples,s=>row(s.seed,s.baseline,s.value,s.reversal));
  expected.push(row('等权均值',result.baseline,result.mean,result.reversal));
  assert.ok(guide.includes(expected.join('\n')));
  assert.equal(result.reversal,12);
});

test('a uniform field reaches its exact threshold in one step',()=>{
  const book=S.create('predator'),r=T.recipe(T.now(book).beta);
  r.rules.grass='0.1';T.edit(book,{type:'recipe',value:r});
  const [rows]=collect(W.run(book,{...settings,until:'below',threshold:.1}));
  assert.equal(rows.length,2);
  assert.equal(rows[1].b,.1);
});
test('a study carries its starting frame and recipe without notes, alternate history or future changes',()=>{
  const book=S.create('rain');
  T.step(book);T.branch(book);T.step(book);T.seek(book,1);
  const study={mode:'watch',options:settings};
  const rows=collect(W.run(book,settings))[0],data=W.pack(book,S.initial(book.space),study,W.csv(book,settings,rows));
  assert.equal(data.source.run.other,null);
  assert.equal(data.source.run.track.steps.length,0);
  assert.equal(data.source.name+data.source.note,'');
  const file=JSON.parse(JSON.stringify(data));
  const next=W.unpack(file);
  const o=next.study.options,csv=W.csv(next.book,o,collect(W.run(next.book,o))[0]);
  assert.equal(W.compare(next.csv,csv),0);
  assert.equal(W.compare(next.csv,csv.replace('voronoi','hex')),2);
  assert.equal(W.compare(next.csv,csv+'extra'),rows.length+2);
  for(const invalid of [{...file,version:'v'},{...file,csv:0},{...file,study:{mode:'wrong'}},
    {...file,study:{mode:'watch',options:{...settings,threshold:2}}}]){
    assert.throws(()=>W.unpack(invalid));
  }
  assert.throws(()=>W.unpack({...file,source:S.project(book,next.view,'','','rain')}));
});
test('a sweep with several seeds restores both axes and rejects excessive workloads before replay',()=>{
  const book=S.create('rain'),view=S.initial(book.space);
  const options={x:{key:'rain',values:[0,.45]},y:{key:'sun',values:[.15,.88]},seeds:[13,14],field:'food',metric:'cell',cell:3,steps:24};
  const file=W.pack(book,view,{mode:'sweep',options},'reference');
  assert.deepEqual(JSON.parse(JSON.stringify(W.unpack(file).study.options)),options);
  assert.throws(()=>W.pack(book,view,{mode:'sweep',options:{...options,steps:241}},'csv'));
  assert.throws(()=>W.pack(book,view,{mode:'sweep',options:{...options,y:options.x}},'csv'));
});
test('single-cell diagnosis of both sides agrees with the next frame and includes rule saturation',()=>{
  const book=S.create('caves'),r=T.recipe(T.now(book).beta);
  r.rules.water='env + 1 + n';T.edit(book,{type:'recipe',value:r});
  const f=T.now(book),n=T.step(book);
  for(const side of ['a','b']){
    const result=T.explain(book.space,f[side],side==='a'?f.alpha:f.beta,'water',35);
    assert.equal(result.after,n[side].water[35]);
    assert.equal(result.override,side==='b');
    assert.ok(Math.abs(result.total-result.delta)<1e-12);
  }
});

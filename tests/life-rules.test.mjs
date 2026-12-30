import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const source=read('life-rules.js');
const model=read('life-lab.html').match(/<script id="life-model">([\s\S]*?)<\/script>/)[1];
const Life=runInNewContext(model+'\nLife');
const core=read('coordinates.js')+'\n'+source.slice(0,source.indexOf('\n(()=>{'))+'\noccRules';
const rules=runInNewContext(core,{Life});
const samples=runInNewContext(source.slice(source.indexOf('const samples='),source.indexOf('const drafts='))+'\nsamples',{occRules:rules});
const plain=value=>JSON.parse(JSON.stringify(value));
const points=cells=>new Set(cells.map(String));
test('Moon rule reproduces its eighth generation independently of the four art masks',()=>{
  const rule=rules.prepare(JSON.parse(read('art/moon-rule.json')).rule);
  const theme=JSON.parse(read('art/moon-style.json')).grid;
  const palette=runInNewContext(read('coordinates.js')+'\n'+read('records.js').split('const experimentLog')[0]+'\noccPalette',{window:{}});
  const paint=palette.paint(palette.validate(theme).regions);
  const eighth=rules.scan(rule,{seed:[],step:7});
  assert.equal(eighth.length,2920);
  const seen=new Set(eighth.map(([x,y])=>paint(x,y,8)));
  assert.deepEqual(seen,new Set([...theme.regions.map(region=>region.color),undefined]));
  assert.equal(paint(22,18,8),'#ffdc73');
  assert.deepEqual(points(rules.scan(rule,{seed:[[22,18]],step:7})),points(eighth));
  assert.notDeepEqual(points(rules.scan(rule,{seed:eighth,step:8})),points(eighth));
});

const state=(seed=[],step=0)=>({version:'occ-life-1',seed,step});
const rule=(mode,source,radius=3)=>({mode,source,radius});

test('numeric fields are clamped and visual formulas read the current B frame without changing a rule',()=>{
  const data={...state([[1,0],[0,0]],2),origin:5,reference:[]};
  const program=rules.prepare({...rules.barrier,environment:'x/2'});
  const snapshot=plain(data);
  assert.equal(rules.timeOf(data),7);
  assert.deepEqual([-1,0,1,3].map(x=>rules.valueAt(program,x,0,7)),[0,0,0.5,1]);
  for(const text of ['n/8','ｎ/8'])assert.equal(rules.sampler(program,data,text).sample(0,0),.125);
  for(const text of ['alive','ａｌｉｖｅ'])assert.equal(rules.sampler(program,data,text).sample(0,0),1);
  assert.equal(rules.sampler(program,data,'env+t').sample(1,0),7.5);
  assert.ok(Number.isNaN(rules.sampler(program,data,'1/0').sample(0,0)));
  assert.deepEqual(plain(data),snapshot);
  assert.equal(rules.valueAt(null,0,0,7),0);
  assert.throws(()=>rules.timeOf({...data,origin:'9007199254740990'}),/exact/);
  for(const field of ['n','env','alive','t+'])
    assert.throws(()=>rules.prepare({...rules.barrier,environment:field}),e=>e.field==='environment');
  assert.throws(()=>rules.prepare({...rules.barrier,control:'t+'}),e=>e.field==='control');
  assert.throws(()=>rules.prepare({...rule('js','return cells'),environment:'1'}));
  assert.throws(()=>rules.scan(rules.prepare({...rules.barrier,environment:'1/x'}),data),/env .*t=7/);
});

test('diagonal plots include both corners and never emit coordinates beyond the requested square',()=>{
  for(const radius of [1,4,96]){
    const plot=rules.prepare(rule('plot','x=y',radius));
    const cells=rules.scan(plot,state());
    const expected=Array.from({length:2*radius+1},(_,i)=>[i-radius,i-radius]);
    assert.equal(cells.length,expected.length);
    assert.deepEqual(points(cells),points(expected));
  }
  const all=rules.scan(rules.prepare(rule('plot','1',96)),state());
  assert.equal(all.length,193**2);
  assert.equal(points(all).size,all.length);
  assert.ok(all.every(([x,y])=>Math.abs(x)<=96&&Math.abs(y)<=96));
});

test('rule validation rejects malformed setup and never imports approval with JavaScript',()=>{
  const saved=rule('js','return cells');
  const imported=rules.prepare({...saved,armed:true,match:'untrusted'});
  assert.equal(imported.armed,false);
  assert.equal(imported.match,null);
  assert.deepEqual(plain(imported.data),saved);
  for(const patch of [{mode:'other'},{source:0},{source:'  '},{source:'x'.repeat(32769)},
    {radius:0},{radius:97},{radius:1.25},{radius:'3'}])
    assert.throws(()=>rules.prepare({...saved,...patch}));
  assert.throws(()=>rules.prepare(rule('expression','n = ')),error=>error.position===4);
  const oversized=Array.from({length:31000},(_,i)=>[Life.maxCoord-i,Life.maxCoord]);
  assert.throws(()=>rules.script(imported,state(oversized)),error=>error.name==='RangeError');
});

test('the Life expression counts all eight neighbors, including the one-cell halo outside the window',()=>{
  const life=rules.prepare(rule('expression',samples.expression[0][2],1));
  for(let mask=0;mask<512;mask++){
    const seed=[];
    for(let i=0;i<9;i++)if(mask&(1<<i))seed.push([i%3,Math.floor(i/3)-2]);
    seed.push([40,-20]);
    const expected=Life.next(seed).filter(([x,y])=>Math.abs(x)<=1&&Math.abs(y)<=1);
    assert.deepEqual(points(rules.scan(life,state(seed))),points(expected));
  }
});

test('active domains are opt-in and evaluate just live cells and their Moore neighborhoods',()=>{
  for(const mode of ['plot','js'])assert.throws(()=>rules.prepare({...rules.travel,mode}));
  for(const domain of [null,true,'all','window'])assert.throws(()=>rules.prepare({...rules.travel,domain}));
  const fixed=rule('expression','1',1);
  assert.deepEqual(plain(rules.prepare(fixed).data),fixed);
  assert.equal(rules.scan(rules.prepare(fixed),state()).length,9);
  const local=rules.prepare({...fixed,domain:'active'});
  assert.equal(rules.scan(local,state()).length,0);
  const seed=[[-16,15],[-15,15],[2**40,-(2**40)]];
  const expected=new Set();
  for(const [u,v] of seed)for(let x=u-1;x<=u+1;x++)for(let y=v-1;y<=v+1;y++)expected.add(x+','+y);
  const actual=rules.scan(local,state(seed));
  assert.equal(actual.length,21);
  assert.deepEqual(points(actual),expected);
  const edge=state([[Life.maxCoord,0]]);
  assert.throws(()=>rules.scan(local,edge),/Unsafe/);
  assert.deepEqual(plain(rules.scan(rules.prepare({...rules.travel,source:'alive'}),edge)),edge.seed);
});

test('active Life agrees with all 512 neighborhoods and travels across positive and negative tiles',()=>{
  const travel=rules.prepare(rules.travel);
  assert.deepEqual(travel.data,rules.travel);
  const x=2**39,y=-(2**41);
  for(let mask=0;mask<512;mask++){
    const seed=[];
    for(let i=0;i<9;i++)if(mask&(1<<i))seed.push([x+i%3-1,y+Math.floor(i/3)-1]);
    const live=Boolean(mask&16),n=seed.length-Number(live);
    assert.equal(points(rules.scan(travel,state(seed))).has(x+','+y),n===3||live&&n===2);
  }
  const start=Life.presets.glider.map(([a,b])=>[a-48,b+48]);
  let current=state(start);
  for(let step=1;step<=400;step++)current=state(rules.scan(travel,current),step);
  assert.deepEqual(points(current.seed),points(start.map(([a,b])=>[a+100,b-100])));
});

test('each active board has its own candidate set, while fields and color formulas use absolute time',()=>{
  const x=2**32,y=-x;
  const input={...state([[x,y],[x,y-1]],3),reference:[[-x,-y]],origin:41};
  const data={...rules.barrier,domain:'active',control:'1',source:'alive && env=1',environment:'t-43'};
  const program=rules.prepare(data);
  const a=rules.scan(program,input,true),b=rules.scan(program,input);
  assert.equal(a.length,9);
  assert.ok(a.every(([u,v])=>Math.abs(u+x)<=1&&Math.abs(v+y)<=1));
  assert.deepEqual(points(b),points(input.seed));
  const color=rules.sampler(program,input,'env+10*alive+n');
  assert.equal(color.radius,Infinity);
  assert.equal(color.sample(x,y),12);
  assert.equal(color.sample(-x,-y),1);
  assert.equal(color.sample(x+1,y),3);
  const away=rules.prepare({...rules.travel,environment:'1/x'});
  assert.equal(rules.scan(away,input).length,0);
  assert.throws(()=>rules.scan(away,state([[1,0]])),/env .*t=0/);
});

function run(data,initial,{armed=false,count=null,speed='2'}={}){
  const pending=new Map(),requests=[],reports=[],errors=[];
  const document={body:{},getElementById:id=>id==='occ-speed'?{value:speed}:null};
  const occRunner={isolate(root,code,reply){
    assert.equal(root,document.body);
    const request={code,reply,stopped:false};
    requests.push(request);
    return ()=>{request.stopped=true;};
  }};
  const driver=runInNewContext(core,{document,occRunner,Life,
    setTimeout(fn,delay){pending.set(fn,delay);return fn;},
    clearTimeout(fn){pending.delete(fn);}
  });
  const program=driver.prepare(data);
  if(armed)program.armed=true;
  let current=Life.validate(initial);
  const cancel=driver.batch(program,count,(n,done)=>reports.push([n,done]),()=>current,
    (cells,reference)=>{current=Life.validate({...state(cells,Life.increment(current.step)),
      ...(reference?{reference,origin:current.origin}:{})});},
    error=>errors.push(error));
  function tick(delay){
    assert.equal(pending.size,1);
    const [[fn,ms]]=pending;
    assert.equal(ms,delay);
    pending.delete(fn);
    fn();
  }
  return {tick,cancel,pending,requests,reports,errors,get current(){return plain(current);}};
}

test('a full active board may survive, but excess input or output on either side cancels the whole step',()=>{
  const square=Array.from({length:40000},(_,i)=>[i%200,Math.floor(i/200)]);
  const initial={...state(square),reference:square,origin:17};
  const same={...rules.barrier,domain:'active',control:'alive',source:'alive'};
  const app=run(same,initial,{count:1n,armed:true});
  app.tick(0);
  assert.deepEqual(app.reports,[[1,true]]);
  const result=app.current;
  assert.equal(result.reference.length,40000);
  assert.equal(result.seed.length,40000);
  for(const side of ['source','control']){
    const overflow=run({...same,[side]:'1'},initial,{armed:true});
    overflow.tick(0);
    assert.deepEqual(overflow.reports,[[0,true]]);
    assert.equal(overflow.pending.size,0);
    assert.match(overflow.errors[0].message,/40000/);
    assert.equal(overflow.current.step,0);
  }
  assert.throws(()=>rules.scan(rules.prepare(rules.travel),state([...square,[-1,-1]])),/40000/);
});

test('nonpositive batch lengths do not dispatch a first generation',()=>{
  for(const count of [0n,-1n]){
    const app=run(rule('js','return cells'),state(),{armed:true,count});
    assert.equal(app.cancel,null);
    assert.equal(app.pending.size,0);
    assert.equal(app.requests.length,0);
    assert.deepEqual(app.reports,[]);
  }
});

test('expression batches use the current generation, including runs that start on an empty grid',()=>{
  const app=run(rule('expression','x=t && y=0'),state(),{count:3n,armed:true});
  for(let t=0;t<3;t++){
    app.tick(t?16:0);
    assert.deepEqual(app.current,state([[t,0]],t+1));
  }
  assert.deepEqual(app.reports,[[1,false],[1,false],[1,true]]);
  assert.equal(app.pending.size,0);
  assert.equal(app.requests.length,0);
  const large=state([[0,0]],Number.MAX_SAFE_INTEGER);
  const end=run(rule('expression','t=9007199254740991 && alive'),large,{armed:true});
  end.tick(0);
  end.tick(90);
  assert.deepEqual(end.current,state([[0,0]],'9007199254740992'));
  assert.deepEqual(end.reports,[[1,false],[0,true]]);
  assert.equal(end.errors.length,1);
  assert.equal(end.pending.size,0);
});

test('restored JavaScript remains inert until explicitly reviewed',()=>{
  const first=state([[1,0]]);
  const app=run({...rule('js','return cells'),armed:true},first);
  assert.equal(app.requests.length,0);
  app.tick(0);
  assert.equal(app.requests.length,0);
  assert.equal(app.errors.length,1);
  assert.deepEqual(app.reports,[[0,true]]);
  assert.deepEqual(app.current,first);
  assert.equal(app.pending.size,0);
});

test('the shipped movement sample advances one generation per reply and preserves large t as text',()=>{
  const app=run(rule('js',samples.js[0][2]),state([[3,-1],[-2,1]],'9007199254740992'),
    {count:2n,armed:true});
  for(let i=0;i<2;i++){
    app.tick(i?16:0);
    assert.equal(app.pending.size,0);
    const {code,reply}=app.requests[i];
    let payload;
    runInNewContext(code,{publishCells:cells=>{payload=JSON.stringify(cells);}},{timeout:500});
    assert.deepEqual(app.current.seed,[[3+i,-1],[-2+i,1]]);
    reply({status:'done',payload});
    assert.deepEqual(app.current,state([[4+i,-1],[-1+i,1]],String(9007199254740993n+BigInt(i))));
  }
  assert.deepEqual(app.reports,[[1,false],[1,true]]);
  assert.equal(app.pending.size,0);
  const check=rules.prepare(rule('js','return [[typeof t === "string" ? 1 : 0, cells.length]]'));
  const script=rules.script(check,app.current);
  let observed;
  runInNewContext(script,{publishCells:cells=>{observed=plain(cells);}},{timeout:500});
  assert.deepEqual(observed,[[1,2]]);
});

test('failed, malformed or excessive results stop without committing and late replies cannot restart the batch',()=>{
  const first=state([[0,0]],12);
  for(const result of [{status:'timeout'},{status:'error',error:'example failure'},
    ...['{','{}','[[0,0],[0,0]]','[[0.5,1]]',JSON.stringify(Array.from({length:40001},(_,i)=>[i,0]))]
      .map(payload=>({status:'done',payload}))]){
    const app=run(rule('js','return cells'),first,{armed:true});
    app.tick(0);
    const job=app.requests[0];
    job.reply(result);
    assert.equal(job.stopped,true);
    job.reply({status:'done',payload:'[[8,8]]'});
    assert.equal(app.errors.length,1);
    assert.deepEqual(app.reports,[[0,true]]);
    assert.deepEqual(app.current,first);
    assert.equal(app.pending.size,0);
  }
});

test('cancelling before dispatch or during a running job ignores pending and late work',()=>{
  const data=rule('js','return cells'),first=state([[1,1]]);
  const early=run(data,first,{armed:true});
  early.cancel();
  assert.equal(early.pending.size,0);
  assert.equal(early.requests.length,0);
  const app=run(data,first,{armed:true});
  app.tick(0);
  app.requests[0].reply({status:'done',payload:'[[2,1]]'});
  app.tick(90);
  app.cancel();
  assert.equal(app.requests[1].stopped,true);
  app.requests[1].reply({status:'done',payload:'[[3,1]]'});
  assert.deepEqual(app.current,state([[2,1]],1));
  assert.deepEqual(app.reports,[[1,false]]);
  assert.equal(app.errors.length,0);
  assert.equal(app.pending.size,0);
});

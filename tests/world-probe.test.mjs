import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('world-lab.html');
const models=[...html.matchAll(/<script id="(?:world|river|network)-model">([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {World,River,Studio,WorldResidence:R,WorldTrial:T,rainPresets,presetMap}=runInNewContext([
  read('coordinates.js'),...['grid','wfc','flow','eco','route','network','settlement','trial'].map(file=>read('world-'+file+'.js')),...models,
  read('world-presets.js'),
  '({World,River,Studio,WorldResidence,WorldTrial,rainPresets,presetMap})'
].join('\n'),{structuredClone});

function town(id){
  const p=rainPresets[id],run=World.generate(presetMap(p)),water=River.start(run,p.options,p.view,p.steps);
  if(p.plants)River.plant(run,water,p.plants,p.display,p.season);
  const work=Studio.make(run,water,p.network,p.mode,p.brush,p.rules,'',p.index);
  Studio.develop(work,p.town);
  const {other,round,roadB,worksB,...opts}=p.residents,{plan}=work.village;
  const pair=Studio.compare(plan,{...R.defaults(),...opts},other,'b','',roadB,worksB);
  for(let i=0;i<round;i++)Studio.advance(plan,pair);
  return {plan,pair};
}

test('graph edits preserve tolls, the other formula, line endings and the entire student program body',()=>{
  const strategy=T.defaultRule(12,'3*x + y','2*n - x');
  const code=T.mark(strategy.source,7,4).replaceAll('\n','\r\n')+'\r\n// const cost = "3*x + y";\r\nthrow Error("inert");';
  assert.deepEqual(structuredClone(T.expressions(code)),{cost:strategy.cost,priority:strategy.priority});
  const cost=T.rewrite(code,'cost','(n < env)*6 + 1');
  assert.equal(cost,code.replace('3*x + y','(n < env)*6 + 1'));
  const next=T.rewrite(cost,'priority','t +\n alive');
  assert.equal(next,cost.replace('2*n - x','t +\\n alive'));
  assert.deepEqual(structuredClone(T.expressions(next)),{cost:'(n < env)*6 + 1',priority:'t +\n alive'});
  assert.equal(T.rewrite(T.rewrite(next,'priority',strategy.priority),'cost',strategy.cost),code);
});

test('editing accepts only unambiguous template assignments and valid bounded expressions',()=>{
  const {source}=T.defaultRule(12);
  for(const bad of [
    '/*\n'+source+'\n*/','const unrelated = 2;\n'+source,source.replace('{}','{foo:1}'),
    source.replace('"3*x + y"','compute()'),source.replace('"3*x + y"','"x" + "y"'),
    source.replace('"-x"',"'x'"),source.replace('3*x + y','alert(1)'),
    source.replace('"-x";','"-x"; throw Error();'),source.padEnd(8193)
  ]){
    assert.throws(()=>T.expressions(bad));
    assert.throws(()=>T.rewrite(bad,'cost','0'));
  }
  for(const bad of ['','x'.repeat(513),'alert(1)','x +',null,0])assert.throws(()=>T.rewrite(source,'priority',bad));
  assert.throws(()=>T.rewrite(source,'weights','x'));
  assert.throws(()=>T.rewrite(source.padEnd(8192),'priority','-x + y'));
});

test('a cost sample uses the first chosen cell and the reservations at that exact attempt',()=>{
  for(const id of ['portfolio','lights','drift']){
    const {plan,pair}=town(id),track=pair.b,frame=R.current(track),before=JSON.stringify(track);
    const {diversions}=frame.adaptive.engineering;
    const load=plan.plots.map(()=>0),held=plan.plots.map(()=>0);
    for(const [i,d] of diversions.entries()){
      for(const j of d.from.slice(1))load[j]-=held[d.id];
      const probe=T.probe(plan,track,i);
      if(!d.to.length)assert.equal(probe,null);
      else{
        const j=d.to[1],x=load[j],y=frame.adaptive.flow.water[j],alive=d.to.length===2;
        assert.deepEqual(structuredClone(probe),{id:j,home:d.id,cell:{x,y,t:frame.tick,n:track.options.capacity-x,alive,env:d.kept}});
        const first=R.search(plan,frame,track.options.capacity,i).steps.find(q=>q.id===j);
        assert.equal(first.cost,1+3*x+y);
      }
      for(const j of (d.to.length?d.to:d.from).slice(1))load[j]+=d.kept;
      held[d.id]=d.kept;
    }
    assert.deepEqual(frame.load,load);
    assert.deepEqual(T.probe(plan,track),T.probe(plan,track,diversions.findIndex(d=>d.to.length)));
    for(const bad of [-1,0.5,'0',diversions.length])assert.equal(T.probe(plan,track,bad),null);
    assert.equal(JSON.stringify(track),before);
    assert.equal(T.probe(plan,R.start(plan,track.options)),null);
    assert.equal(T.probe(plan,R.start(plan)),null);
  }
});

test('a lower successful threshold supplies env and survives restore and rewind',()=>{
  const {plan,pair}=town('portfolio');
  Studio.advance(plan,pair);
  const frame=R.current(pair.b);
  const i=frame.adaptive.engineering.diversions.findIndex(d=>d.id===46&&d.need===2&&d.kept===1);
  const expected={home:46,id:47,cell:{x:1,y:1,t:5,n:1,alive:true,env:1}};
  assert.deepEqual(structuredClone(T.probe(plan,pair.b,i)),expected);
  Studio.advance(plan,pair);
  const saved=R.restore(plan,R.save(pair.b));
  R.seek(saved,5);
  assert.deepEqual(structuredClone(T.probe(plan,saved,i)),expected);
});

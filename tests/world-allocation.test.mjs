import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('world-lab.html');
const models=[...html.matchAll(/<script id="(?:world|river|network)-model">([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {World,River,Studio,WorldResidence:R,WorldAllocation:A,rainPresets,presetMap}=runInNewContext([
  read('coordinates.js'),...['grid','wfc','flow','eco','route','network','settlement','allocation','trial'].map(file=>read('world-'+file+'.js')),...models,
  read('world-presets.js'),
  '({World,River,Studio,WorldResidence,WorldAllocation,rainPresets,presetMap})'
].join('\n'),{structuredClone});

function village(id,tick){
  const p=rainPresets[id],run=World.generate(presetMap(p)),water=River.start(run,p.options,p.view,p.steps);
  if(p.plants)River.plant(run,water,p.plants,p.display,p.season);
  const work=Studio.make(run,water,p.network,p.mode,p.brush,p.rules,'',p.index);
  Studio.develop(work,p.town);
  const {plan}=work.village,{other,round,roadB,worksB,...opts}=p.residents;
  const pair=Studio.compare(plan,{...R.defaults(),...opts},other,opts.adaptive?'b':'a','',roadB,worksB);
  for(let i=0;i<(tick??round);i++)Studio.advance(plan,pair);
  return {plan,...pair};
}

function setup(heights,lanes,exits,edges,water=[],roads=[]){
  const n=heights.length+lanes+exits;
  const plots=Array.from({length:n},(_,i)=>({
    kind:i<heights.length?'house':i<n-exits?'lane':'site',
    distance:i<n-exits?1:0,
    parent:-1,limit:heights[i]??0
  }));
  const neighbors=plots.map(()=>[]);
  for(const [i,j] of edges){neighbors[i].push(j);neighbors[j].push(i);}
  const zeros=()=>plots.map(()=>0);
  const plan={plots,neighbors,options:{water:2},flow:{water:zeros()}};
  const frame={tick:1,demand:heights.reduce((q,h)=>q+h,0),served:0,heights:plots.map(p=>p.limit),occupied:zeros(),
    adaptive:{flow:{water:plots.map((_,i)=>water[i]??0)},roads}};
  return {plan,frame};
}
function difficult(blocks){
  const heights=Array(3*blocks).fill(2);
  const edges=heights.flatMap((_,i)=>{
    const left=heights.length+2*Math.floor(i/3);
    return [[i,left],[i,left+1]];
  });
  return setup(heights,0,2*blocks,edges);
}

// Verify both feasible assignments and a separating cut without using the solver's graph.
function check(plan,frame,capacity,result){
  const {routes,split,cut,cutHomes,cutDemand,served,upper}=result;
  const dry=i=>(frame.adaptive?.flow??plan.flow).water[i]<=plan.options.water;
  const exit=i=>plan.plots[i].distance===0||!!frame.adaptive?.roads.includes(i);
  assert.ok(served<=upper&&upper<=frame.demand);
  for(const allocation of [routes,split]){
    const load=plan.plots.map(()=>0),occupied=load.slice();
    for(const {id,count,path} of allocation){
      assert.ok(Number.isInteger(count)&&count>0);
      if(allocation===routes)assert.equal(occupied[id],0);
      occupied[id]+=count;
      assert.ok(occupied[id]<=frame.heights[id]);
      assert.equal(path[0],id);
      assert.equal(plan.plots[id].kind,'house');
      assert.ok(path.length>1&&path.every(dry));
      assert.equal(new Set(path).size,path.length);
      for(let j=1;j<path.length;j++){
        const i=path[j];
        assert.ok(plan.neighbors[path[j-1]].includes(i));
        assert.equal(exit(i),j===path.length-1);
        if(!exit(i))assert.equal(plan.plots[i].kind,'lane');
        load[i]+=count;
        assert.ok(load[i]<=capacity);
      }
    }
    assert.equal(occupied.reduce((q,h)=>q+h,0),allocation===routes?served:upper);
  }
  assert.equal(cutDemand+cut.length*capacity+cutHomes.reduce((q,id)=>q+frame.heights[id],0),upper);
  assert.equal(new Set([...cut,...cutHomes]).size,cut.length+cutHomes.length);
  if(cutDemand===frame.demand)return;
  assert.equal(cutDemand,0);
  const reachable=new Set(frame.heights.flatMap((h,i)=>h&&dry(i)&&!cutHomes.includes(i)?[i]:[]));
  for(const id of reachable)for(const i of plan.neighbors[id]){
    if(!dry(i)||cut.includes(i))continue;
    assert.equal(exit(i),false,'a source still reaches an exit after removing the cut');
    if(plan.plots[i].kind==='lane')reachable.add(i);
  }
}

// A separate exhaustive oracle for tiny graphs. Enumerate even paths with shortcuts.
function exhaustive(plan,frame,capacity,split){
  const choices=[];
  const dry=i=>frame.adaptive.flow.water[i]<=plan.options.water;
  for(const [id,h] of frame.heights.entries()){
    if(!dry(id)||!h)continue;
    const paths=[];
    function walk(i,path){
      for(const j of plan.neighbors[i]){
        if(!dry(j)||path.includes(j))continue;
        const p=plan.plots[j];
        if(!p.distance||frame.adaptive.roads.includes(j))paths.push([...path,j]);
        else if(p.kind==='lane')walk(j,[...path,j]);
      }
    }
    walk(id,[]);
    for(let k=0;k<(split?h:1);k++)choices.push({paths,max:split?1:h});
  }
  const load=plan.plots.map(()=>0);
  function visit(i,needed){
    if(i===choices.length||!needed)return 0;
    const {paths,max}=choices[i];
    let best=visit(i+1,needed);
    for(const path of paths)for(let q=1;q<=Math.min(needed,max);q++){
      if(path.some(j=>load[j]+q>capacity))continue;
      for(const j of path)load[j]+=q;
      best=Math.max(best,q+visit(i+1,needed-q));
      for(const j of path)load[j]-=q;
      if(best===needed)return best;
    }
    return best;
  }
  return visit(0,frame.demand);
}

test('the split and one-route certificates match tiny exhaustive instances',()=>{
  const edges=[[0,1],[1,2],[0,3],[0,4],[1,3],[1,4],[2,4],[3,4],[3,5],[4,6],[2,6]];
  for(let mask=0;mask<512;mask++){
    const chosen=edges.filter((_,i)=>i<2||(mask&(1<<(i-2))));
    const {plan,frame}=setup([2,2,2],2,2,chosen);
    const capacity=1+mask%3;
    frame.demand=mask%7;
    const result=A.solve(plan,frame,capacity);
    check(plan,frame,capacity,result);
    assert.ok(result.exact);
    assert.equal(result.served,exhaustive(plan,frame,capacity,false));
    assert.equal(result.upper,exhaustive(plan,frame,capacity,true));
  }
  const {plan,frame}=difficult(1);
  const result=A.solve(plan,frame,3);
  check(plan,frame,3,result);
  assert.ok(result.branches>0);
  assert.deepEqual([result.served,result.upper,result.exact],[5,6,true]);
  assert.equal(result.served,exhaustive(plan,frame,3,false));
  assert.equal(result.upper,exhaustive(plan,frame,3,true));
});

test('a full lane is a cut, a flooded cell blocks traffic, an upgraded lane ends a path',()=>{
  const {plan,frame}=setup([2,2],2,1,[[0,2],[1,2],[2,3],[3,4]]);
  function solve(expected){
    const result=A.solve(plan,frame,3);
    check(plan,frame,3,result);
    assert.deepEqual([result.served,result.upper,result.exact],[expected,expected,true]);
    return result;
  }
  assert.deepEqual([...solve(3).cut],[2]);
  frame.adaptive.flow.water[4]=3;
  solve(0);
  frame.adaptive.roads.push(3);
  assert.ok(solve(3).routes.every(r=>r.path.at(-1)===3));
  frame.adaptive.flow.water[2]=3;
  solve(0);
  frame.adaptive.flow.water[2]=2;
  frame.adaptive.flow.water[0]=3;
  solve(2);
  frame.demand=1;
  assert.equal(solve(1).cutDemand,1);
  frame.demand=0;
  solve(0);
  assert.throws(()=>A.solve(plan,frame,0));
});

test('published square, hex and Voronoi villages show distinct gaps on the selected round',()=>{
  for(const [id,tick,key,actual,whole,split] of [
    ['embank',5,'a',10,10,11],['embank',5,'b',12,12,12],['queue',5,'a',24,24,24],
    ['terrace',4,'a',15,16,16],['terrace',4,'b',25,26,26],['refuge',6,'b',29,30,30],
    ['lagoon',6,'a',22,23,23],['lagoon',6,'b',28,29,29],['lagoon',20,'a',18,23,23]
  ]){
    const v=village(id,tick),track=v[key],frame=R.current(track);
    const inputs=[v.plan,v.plan.neighbors,v.plan.flow,track],before=JSON.stringify(inputs);
    const result=A.solve(v.plan,frame,track.options.capacity);
    check(v.plan,frame,track.options.capacity,result);
    assert.deepEqual([frame.served,result.served,result.upper,result.exact],[actual,whole,split,true],id);
    assert.deepEqual(A.solve(v.plan,frame,track.options.capacity),result);
    A.report(v.plan,track);
    assert.equal(JSON.stringify(inputs),before);
  }
});

test('the bilingual report follows the playback cursor and exports every cell and route',()=>{
  const {plan,a}=village('embank');
  const {title,rows,csv,summary}=A.report(plan,a);
  assert.equal(title,'实住 10 → 同路最优 10 → 分路上限 11');
  assert.match(summary,/50 号住宅/);
  assert.equal(rows.length,7);
  assert.deepEqual([...rows.find(row=>row[0]==='50')],['50','1 × 50 → 49','1 × 50 → 49','1 × 50 → 49\n1 × 50 → 61']);
  const english=A.report(plan,a,true);
  assert.equal(english.csv,csv);
  assert.match(english.summary,/Home 50/);
  const [header,...cells]=csv.trim().split('\r\n').map(line=>line.split(','));
  assert.equal(cells.length,plan.plots.length);
  assert.ok(cells.every(row=>row.length===header.length));
  const data=cells.map(row=>Object.fromEntries(header.map((key,index)=>[key,row[index]])));
  assert.equal(data[50].split_paths,'50 49|50 61');
  assert.equal(data[50].split_counts,'1|1');
  assert.equal(data[50].one_path,'50 49');
  assert.equal(data.reduce((q,r)=>q+r.cut_home*r.height+r.cut_cell*r.capacity,0),11);
  assert.equal(data.reduce((q,r)=>q+Number(r.one_count),0),10);
  R.seek(a,0);
  assert.equal(A.report(plan,a).rows.length,1);
  assert.match(A.report(plan,a).title,/实住 0/);
});

test('bounded search keeps feasible routes and labels an unresolved gap on a large graph',()=>{
  const {plan,frame}=difficult(105);
  const result=A.solve(plan,frame,3);
  check(plan,frame,3,result);
  assert.equal(result.served,525);
  assert.equal(result.upper,630);
  assert.equal(result.exact,false);
  assert.ok(result.branches>0&&result.branches<=42);
  const report=A.report(plan,{frames:[frame],index:0,options:{capacity:3}});
  assert.match(report.summary,/已达搜索预算/);
  assert.match(report.title,/同路可行/);
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const model=read('world-lab.html').match(/<script id="world-model">([\s\S]*?)<\/script>/)[1];
const {World,Grid,Flow,Eco,Net,Town}=runInNewContext([
  ...['grid','wfc','flow','eco','route','network','settlement'].map(id=>read('world-'+id+'.js')),model,
  '({World,Grid:WorldGrid,Flow:WorldFlow,Eco:WorldEco,Net:WorldNetwork,Town:WorldSettlement})'
].join('\n'));
const rain={source:-1,rain:2,duration:0,route:'split',wear:false};
const roads={sites:[12],blocked:[],preferred:[],slope:1,water:1,plants:1,bridge:0};
const flat=(size=5,kind='square')=>{
  const grid=Grid.make(kind,size,37);
  return {grid,setup:{seed:37,kind,size,study:0},levels:grid.cells.map(()=>1),neighbors:grid.cells.map(c=>c.neighbors),
    solution:{domains:grid.cells.map(()=>2)}};
};
function plan(run,input={},links=roads,frame=Flow.start(run.levels,rain),eco=null,index){
  const network=Net.build(run,frame,eco,links);
  return Town.build(run,frame,eco,network,index??network.events.length,{...Town.defaults(),...input});
}

test('one station reserves common entrances before any house starts, with deterministic ties',()=>{
  const run=flat(),result=plan(run);
  assert.deepEqual({...result.options},{depth:2,floors:3,water:6,trees:true});
  assert.equal(result.rounds,4);
  const snapshots=[0,1,2,3,4].map(i=>Town.replay(result,i));
  assert.deepEqual(snapshots.map(s=>[s.lanes.length,s.houses,s.floors,s.changed.length]),[
    [0,0,0,0],[4,0,0,4],[4,8,8,8],[4,8,16,8],[4,8,24,8]
  ]);
  assert.deepEqual(structuredClone(snapshots[1].lanes),[[12,7],[12,11],[12,13],[12,17]]);
  assert.equal(result.plots[6].parent,7);
  assert.equal(result.plots[8].parent,7);
  assert.equal(result.plots[16].parent,17);
  assert.equal(result.plots[18].parent,17);
  assert.equal(result.plots[0].kind,'vacant');
  const shallow=plan(run,{depth:1,floors:2});
  assert.equal(shallow.plots[7].kind,'house');
  assert.equal(shallow.plots[6].kind,'vacant');
  assert.equal(Town.replay(shallow).floors,8);
  const deep=plan(flat(11),{depth:4},{...roads,sites:[60]});
  assert.deepEqual([deep.rounds,Town.replay(deep).houses,Town.replay(deep).floors],[7,24,52]);
});

test('link playback extends the main road and reserves landings, never the sea, for access',()=>{
  const run=flat(),tiles=run.solution.domains;
  for(let i=2;i<25;i+=5){run.levels[i]=0;tiles[i]=1;}
  tiles[5]=tiles[10]=tiles[15]=tiles[24]=8;
  const links={...roads,sites:[0,4],bridge:1,blocked:[15]};
  const before=plan(run,{depth:1},links,undefined,null,0),after=plan(run,{depth:1},links);
  assert.equal(before.plots[1].kind,'house');
  assert.equal(before.plots[6].kind,'house');
  assert.equal(before.plots[10].distance,0);
  assert.equal(before.plots[15].kind,'blocked');
  assert.equal(before.plots[24].kind,'road');
  assert.equal(before.plots[24].distance,-1);
  assert.equal(before.plots[23].kind,'vacant');
  assert.deepEqual(Array.from(after.plots.slice(0,5),p=>p.kind),['site','road','sea','road','site']);
  assert.equal(after.plots[2].root,-1);
  assert.equal(after.plots[8].root,3);
  assert.equal(after.plots[7].kind,'sea');
  const empty=plan(run,{}, {...links,sites:[]});
  assert.equal(empty.rounds,0);
  assert.ok(empty.plots.every(p=>p.root===-1));
  assert.deepEqual(structuredClone(Town.replay(empty)),{round:0,heights:Array(25).fill(0),lanes:[],changed:[],houses:0,floors:0});
});

test('tree protection, depth tolerance, entrance relief, and floor caps apply to each plot',()=>{
  const run=flat(),frame=Flow.start(run.levels,rain),t=run.solution.domains;
  t[7]=4;t[17]=64;
  frame.bed[12]=20;frame.bed[17]=36;frame.bed[11]=37;
  frame.water[17]=3;frame.water[11]=4;frame.water[13]=7;
  const build=(o,eco=null)=>plan(run,{depth:1,...o},roads,frame,eco);
  const a=build({});
  assert.equal(a.plots[17].limit,3);
  assert.equal(a.plots[11].limit,1);
  assert.equal(a.plots[7].kind,'tree');
  assert.equal(a.plots[13].kind,'water');
  const b=build({trees:false,water:7});
  assert.equal(b.plots[7].kind,'house');
  assert.equal(b.plots[13].limit,2);
  assert.equal(build({floors:1}).plots[17].limit,1);
  const stage=Array(25).fill(0);stage[11]=4;
  const c=build({},{stage,tick:0});
  assert.equal(c.plots[7].kind,'house');
  assert.equal(c.plots[11].kind,'tree');
});

// Independently relax unit edges, first joining existing roads, then admitting eligible plots.
function distances(run,frame,eco,net,index,o){
  const {domains}=run.solution,blocked=new Set(net.options.blocked);
  const sources=new Set(net.options.sites);
  for(const event of net.events.slice(0,index))if(event.accepted){
    for(const id of event.path)if(run.levels[id])sources.add(id);
  }
  const d=domains.map((_,i)=>sources.has(i)?0:Infinity);
  for(const roadsOnly of [true,false]){
    let changed=true;
    while(changed){
      changed=false;
      for(const [id,mask] of domains.entries()){
        if(blocked.has(id)||!run.levels[id]||!d[id])continue;
        const nearest=Math.min(...run.neighbors[id].map(i=>d[i]));
        if(roadsOnly?mask!==8:mask===8||frame.water[id]>o.water||o.trees&&eco.stage[id]===4)continue;
        const next=roadsOnly?nearest:nearest+1;
        if(next<d[id]&&next<=o.depth){d[id]=next;changed=true;}
      }
    }
  }
  return Array.from(d,n=>Number.isFinite(n)?n:-1);
}

test('every built doorway has an open shortest path in every round across three tilings',()=>{
  for(const name of ['primer','terraces','harbor']){
    const run=World.generate(World.preset(name));
    let frame=Flow.start(run.levels,rain),eco=Eco.start(run,frame,{source:-1,spread:90,shade:8,competition:false});
    for(let n=0;n<10;n++){frame=Flow.step(frame,run.neighbors);eco=Eco.step(run,frame,eco);}
    const sites=Net.defaults(run);
    const blocked=run.levels.flatMap((z,i)=>z&&i%7===0&&!sites.includes(i)?[i]:[]);
    const net=Net.build(run,frame,eco,{...roads,sites,blocked,bridge:12});
    const backup=structuredClone({run,frame,eco,net});
    for(const index of [0,Math.floor(net.events.length/2),net.events.length])for(const depth of [1,2,3,4]){
      const o={...Town.defaults(),depth,water:depth*2,trees:depth%2===0};
      const result=Town.build(run,frame,eco,net,index,o),{plots,rounds}=result;
      assert.ok(rounds<=8);
      const reversed={...run,neighbors:run.neighbors.map(a=>a.slice().reverse())};
      assert.deepEqual(Town.build(reversed,frame,eco,net,index,o),result);
      assert.deepEqual(Array.from(plots,p=>p.distance),distances(run,frame,eco,net,index,o));
      const original=structuredClone(result);
      for(let round=rounds;round>=0;round--){
        const {heights,changed,houses,floors,lanes}=Town.replay(result,round);
        assert.equal(houses,heights.filter(Boolean).length);
        assert.equal(floors,heights.reduce((sum,n)=>sum+n,0));
        if(round)assert.ok(changed.length);
        const open=new Map(lanes.map(([a,b])=>[b,a]));
        for(const [id,p] of plots.entries()){
          if(p.kind==='lane')assert.equal(open.has(id),p.first<=round);
          if(p.kind!=='house'){assert.equal(heights[id],0);continue;}
          assert.ok(p.first>=p.distance&&p.first<=7);
          assert.ok(!blocked.includes(id)&&run.levels[id]&&run.solution.domains[id]!==8);
          assert.ok(frame.water[id]<=o.water&&(!o.trees||eco.stage[id]!==4));
          assert.equal(heights[id],Math.max(0,Math.min(p.limit,round-p.first+1)));
          if(!heights[id])continue;
          let at=id;
          for(let n=p.distance;n>0;n--){
            const parent=plots[at].parent;
            assert.ok(run.neighbors[at].includes(parent));
            assert.equal(plots[parent].distance,n-1);
            if(n>1)assert.equal(open.get(parent),plots[parent].parent);
            at=parent;
          }
          assert.equal(at,p.root);
          assert.ok(['road','site'].includes(plots[at].kind));
        }
      }
      assert.deepEqual(structuredClone(result),original);
    }
    assert.deepEqual(structuredClone({run,frame,eco,net}),backup);
  }
});

test('at the 529-cell limit all road cells stay clear, with room for new buildings after removing sites',()=>{
  for(const kind of ['square','hex','voronoi']){
    const run=flat(23,kind),sites=run.levels.map((_,id)=>id);
    const full=plan(run,{depth:4},{...roads,sites});
    assert.equal(full.rounds,0);
    assert.ok(full.plots.every(p=>p.kind==='site'&&p.distance===0));
    const partial=plan(run,{depth:4},{...roads,sites:sites.filter(i=>i%37===0)});
    const {heights,houses}=Town.replay(partial);
    assert.ok(houses>0);
    assert.ok(heights.every((h,i)=>h===partial.plots[i].limit));
    assert.equal(Town.csv(run,partial).trimEnd().split('\r\n').length,530);
  }
});

test('CSV distinguishes the final plan from current lanes and heights, with paths to roots',()=>{
  const run=flat(),result=plan(run);
  const [header,...rows]=Town.csv(run,result,2).trimEnd().split('\r\n').map(s=>s.split(','));
  assert.equal(header.length,24);
  assert.equal(rows.length,25);
  for(const row of rows)assert.equal(row.length,header.length);
  const val=(id,key)=>rows[id][header.indexOf(key)];
  assert.equal(val(6,'path'),'6 7 12');
  assert.equal(val(0,'path'),'');
  assert.equal(val(7,'lane_open'),'1');
  assert.equal(val(7,'changed'),'0');
  assert.equal(val(6,'height'),'1');
  assert.equal(val(6,'limit'),'3');
  assert.equal(val(6,'changed'),'1');
});

test('invalid controls, frames, network inputs and replay positions are rejected',()=>{
  const run=flat(),frame=Flow.start(run.levels,rain),net=Net.build(run,frame,null,roads),o=Town.defaults();
  for(const patch of [{trees:1},{depth:0},{depth:5},{floors:0},{floors:4},{water:31},{water:-1},{water:1.5},{extra:1}])
    assert.throws(()=>Town.build(run,frame,null,net,0,{...o,...patch}));
  for(const index of [undefined,-1,1,0.5])assert.throws(()=>Town.build(run,frame,null,net,index,o));
  assert.throws(()=>Town.build(run,{...frame,tick:-1},null,net,0,o));
  assert.throws(()=>Town.build(run,frame,null,{...net,options:{...roads,blocked:[12]}},0,o));
  const bad=Net.build(run,frame,null,{...roads,sites:[0,4]});
  bad.events[0].path=[0,4];
  assert.throws(()=>Town.build(run,frame,null,bad,1,o));
  const valid=plan(run);
  for(const round of [NaN,-1,valid.rounds+1,1.5]){
    assert.throws(()=>Town.replay(valid,round));
    assert.throws(()=>Town.csv(run,valid,round));
  }
});

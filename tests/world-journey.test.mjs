import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('world-lab.html');
const models=[...html.matchAll(/<script id="(?:world|river|route)-model">([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {World,River,Trip,rainPresets,presetMap}=runInNewContext([
  ...['grid','wfc','flow','eco','route'].map(file=>read('world-'+file+'.js')),read('world-trial.js'),...models,
  read('world-presets.js'),
  '({World,River,Trip,rainPresets,presetMap})'
].join('\n'),{structuredClone});

function example(id){
  const p=rainPresets[id],run=World.generate(presetMap(p)),water=River.start(run,p.options,p.view,p.steps);
  if(p.plants)River.plant(run,water,p.plants,p.display,p.season);
  const trip=Trip.at(Trip.build(run,water,p.route),p.method,p.atlas?'atlas':'search');
  return {run,water,trip};
}
const metrics=r=>Array.from(Trip.methods,k=>[r[k].path.length-1,r[k].cost,r[k].events.length]);

test('the three route lessons retain their worked examples across the map, weather and path models',()=>{
  for(const [id,values] of [
    ['hops',[[7,21,36],[9,15,36],[9,15,26]]],
    ['ford',[[14,111,170],[16,61,137],[16,61,116]]],
    ['trail',[[14,121,128],[15,93,126],[15,93,124]]]
  ]){
    const {run,water,trip}=example(id);
    assert.deepEqual(metrics(trip.result),values);
    const before=JSON.stringify(River.snapshot(water));
    for(const method of Trip.methods){
      const end=Trip.at(trip,method);
      assert.equal(end.steps.at(-1).total,end.result[method].cost);
      const data=Trip.csv(run,end).trim().split('\r\n').map(line=>line.split(','));
      assert.ok(data.every(row=>row.length===30));
      const ledger=data.filter(row=>row[10]===method);
      assert.equal(ledger.length,end.steps.length);
      ledger.forEach((row,i)=>{
        assert.equal(+row[29],end.steps[i].total);
        assert.equal(+row[28],1+Number(row[25])+Number(row[26])+Number(row[27]));
        assert.equal(+row[29],(i?Number(ledger[i-1][29]):0)+Number(row[28]));
      });
      for(const index of [0,1,Math.floor(end.index/2),end.index]){
        const partial=Trip.at(end,method,'search',index);
        if(partial.steps.length)partial.segment=1;
        const restored=Trip.restore(run,River.restore(run,River.snapshot(water)),JSON.parse(JSON.stringify(Trip.save(partial))));
        assert.deepEqual(Trip.save(restored),Trip.save(partial));
        assert.deepEqual(restored.steps,partial.steps);
        assert.deepEqual(restored.open,partial.open);
        assert.deepEqual(restored.closed,partial.closed);
      }
    }
    assert.equal(JSON.stringify(River.snapshot(water)),before);
  }
});

test('a gallery link selects a recomputed edge and never supplies the route or its cost',()=>{
  const {trip}=example('hops');
  const open=query=>Trip.launch(trip,'bfs','search',new URLSearchParams(query));
  const via=open('via=astar&segment=2&cost=0');
  assert.equal(via.method,'astar');
  assert.equal(via.steps[via.segment-1].to,35);
  assert.equal(via.steps.at(-1).total,15);
  for(const query of ['via=invalid&segment=8','segment=-1','segment=1.2','via=constructor&segment=Infinity','']){
    assert.deepEqual(Trip.save(open(query)),Trip.save(trip));
  }
});

test('access, floods and vegetation are independent of search playback',()=>{
  const {run,water,trip}=example('ford');
  assert.equal(trip.frame.tick,18);
  assert.equal(trip.steps[2].args.join('-'),'64-65-48-48-10-0-0-1-0-10');
  const options=trip.result.options;
  for(let i=0;i<14;i++)River.advance(run,water);
  const dry=Trip.build(run,water,options);
  assert.equal(dry.frame.tick,32);
  assert.equal(dry.result.dijkstra.cost,14);
  assert.equal(trip.result.dijkstra.cost,61);
  const island=example('trail');
  const clear=Trip.build(island.run,island.water,{...island.trip.result.options,plants:false});
  assert.equal(clear.result.astar.cost,57);
  assert.equal(island.trip.result.astar.cost,93);
});

test('no path, a zero-length path and an unfinished search stay distinct',()=>{
  const {run,water,trip}=example('hops');
  const blocked=Trip.at(Trip.build(run,water,{...trip.result.options,roads:true}));
  const local=Trip.at(Trip.build(run,water,{...trip.result.options,goal:21}));
  assert.deepEqual([blocked.result.reachable,blocked.result.total,blocked.result.components],[1,9,5]);
  assert.ok(blocked.done&&local.done&&!Trip.at(local,'bfs','search',0).done);
  assert.equal(blocked.path.length,0);
  assert.equal(local.path.length,1);
  for(const m of [blocked,local]){
    const rows=Trip.csv(run,m).trim().split('\r\n');
    assert.equal(rows.length,4);
    for(const row of rows.slice(1)){
      const values=row.split(',');
      assert.equal(values.length,30);
      assert.deepEqual(values.slice(15,18),m===blocked?['0','','']:['1','0','0']);
    }
  }
});

test('sessions rebuild the graph and reject a forged result, invalid frame index or unavailable edge',()=>{
  const {run,water,trip}=example('trail'),data=Trip.save(trip);
  for(const patch of [{index:trip.index+1},{segment:trip.steps.length+1},{index:0,segment:1},{method:'toString'},
    {view:'sky'},{options:{...data.options,start:0}},{result:trip.result},{method:undefined},{segment:null}]){
    assert.throws(()=>Trip.restore(run,water,{...data,...patch}));
  }
});

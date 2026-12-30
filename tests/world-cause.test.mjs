import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {S,H}=runInNewContext([read('world-grid.js'),read('world-space.js'),read('world-habitat.js'),
  '({S:WorldSpace,H:WorldHabitat})'].join('\n'));
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-12,actual+' vs '+expected);
const line={kind:'square',seed:9,size:3,cells:[[1],[0,2],[1]].map((neighbors,id)=>({id,x:id/2,y:0,z:0,neighbors}))};
function blank(){
  const state=H.start(line);
  for(const field of H.fields)state[field].fill(0);
  return state;
}
const get=(report,code,neighbor=null)=>report.terms.find(t=>t.code===code&&t.neighbor===neighbor).amount;

test('all nine fields reconcile across flat, irregular, polar and vertically linked probes without advancing the scene',()=>{
  for(const kind of ['square','hex','voronoi','sphere','volume']){
    const space=S.make(kind,7,21),options={...H.defaults(),wind:0,rain:1,migration:1,hunt:1,diffusion:1};
    let state=H.start(space);
    for(let tick=0;tick<8;tick++)state=H.step(space,state,options);
    const original=JSON.stringify(state),next=H.step(space,state,options);
    for(const id of [0,Math.floor(space.cells.length/2),space.cells.length-1]){
      for(const key of H.fields){
        const report=H.explain(space,state,options,key,id);
        assert.equal(report.key,key);
        assert.equal(report.id,id);
        assert.equal(report.tick,state.tick);
        assert.equal(report.before,state[key][id]);
        assert.equal(report.after,next[key][id]);
        assert.equal(report.natural,report.after);
        assert.equal(report.override,false);
        assert.equal(report.delta,report.after-report.before);
        assert.ok(report.terms.length);
        for(const term of report.terms){
          assert.ok(H.labels[term.code][0]&&H.labels[term.code][1]);
          assert.ok(term.neighbor===null||space.cells[id].neighbors.includes(term.neighbor));
        }
        close(report.total,report.delta);
        close(report.terms.reduce((sum,t)=>sum+t.amount,report.before),report.after);
      }
    }
    assert.equal(JSON.stringify(state),original);
  }
});

test('signed transfers cancel at both ends, including unequal degrees and each animal population',()=>{
  const options=H.defaults(),state=H.start(line);
  state.wolf=[.2,.8,.1];state.grazer=[.9,.3,.1];
  for(const field of ['water','heat','food','toxin','grazer','wolf']){
    const reports=line.cells.map(c=>H.explain(line,state,options,field,c.id));
    assert.equal(reports[1].terms.filter(t=>t.code==='flow').length,2);
    for(const j of [0,2]){
      assert.equal(get(reports[1],'flow',j),-get(reports[j],'flow',1));
    }
  }
});

test('seed direction, shade, water uptake and predation can be isolated in a controlled scene',()=>{
  const s=blank(),o={...H.defaults(),wind:1,sun:1,migration:0,hunt:1};
  s.grass=[1,.25,1];s.grazer[1]=.5;s.wolf[1]=.4;
  s.heat[1]=.53;s.water[1]=.47;s.light[1]=1;s.food[1]=1;
  const grass=H.explain(line,s,o,'grass',1),light=H.explain(line,s,o,'light',1);
  close(get(grass,'seed',0),.11*.75/2);
  close(get(grass,'seed',2),.02*.75/2);
  close(get(grass,'shade',0),-.04*.25/2);
  close(get(light,'shade',2),-.55*.2/2);
  close(get(H.explain(line,s,o,'water',1),'uptake'),-.026*.25*.47);
  const grazer=H.explain(line,s,o,'grazer',1),wolf=H.explain(line,s,o,'wolf',1);
  close(get(grazer,'feeding'),-.68*get(grass,'grazing'));
  close(get(wolf,'prey'),-.66*get(grazer,'hunt'));
});

test('saturation reports actual clipping and the pre-clamp proposal',()=>{
  const s=blank(),o={...H.defaults(),rain:1};
  s.water.fill(1);
  const report=H.explain(line,s,o,'water',1);
  close(get(report,'rain'),.064);
  close(get(report,'evap'),-.026);
  close(report.raw,1.038);
  close(get(report,'clip'),-.038);
  assert.equal(report.after,1);
  close(report.total,0);
});

test('rule overrides expose the built-in alternative without double counting or evaluating a rule twice',()=>{
  const s=H.start(line),base=H.defaults(),natural=H.step(line,s,base);
  for(const custom of [.27,-.4,1.7,1e300,-1e300]){
    const calls=[];
    const options={...base,rules:{water:i=>{calls.push(i);return custom;}}};
    const report=H.explain(line,s,options,'water',1);
    assert.deepEqual(calls,[0,1,2]);
    assert.equal(report.natural,natural.water[1]);
    assert.equal(report.override,true);
    assert.equal(report.raw,custom);
    assert.equal(report.after,Math.min(1,Math.max(0,custom)));
    assert.ok(report.terms.every(t=>t.neighbor===null));
    if(Math.abs(custom)<10){
      close(get(report,'rule'),custom-s.water[1]);
      if(report.after!==custom)close(get(report,'clip'),report.after-custom);
    }else close(get(report,'bounded'),report.delta);
    close(report.total,report.delta);
    close(report.terms.reduce((sum,t)=>sum+t.amount,0),report.delta);
  }
});

test('bad probes and errors in another cell abort observation without changing the frame',()=>{
  const s=H.start(line),o=H.defaults(),original=JSON.stringify(s);
  for(const id of [NaN,1.5,-1,3,'1'])assert.throws(()=>H.explain(line,s,o,'heat',id),/probe/);
  assert.throws(()=>H.explain(line,s,o,'unknown',1),/probe/);
  o.rules.food=i=>i===2?NaN:0;
  assert.throws(()=>H.explain(line,s,o,'heat',1),e=>e.id===2&&e.field==='food');
  assert.equal(JSON.stringify(s),original);
});

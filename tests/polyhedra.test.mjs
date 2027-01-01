import assert from 'node:assert/strict';
import {attachNotebook} from './record-display.mjs';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext, Script} from 'node:vm';

const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html = read('polyhedra-lab.html');
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const code = scripts.slice(0,2).map(m=>m[2]).join('\n');
const api = runInNewContext(scripts[0][2]+'\nPolyhedra');
const example = JSON.parse(read('examples/polyhedra.json'));
const {sqrt} = Math;
const reference = {
  tetra:  [4,6,4,3,3,180,'tetra',sqrt(3),sqrt(2)/12],
  cube:   [8,12,6,4,3,90,'octa',6,1],
  octa:   [6,12,8,3,4,120,'cube',2*sqrt(3),sqrt(2)/3],
  dodeca: [20,30,12,5,3,36,'icosa',3*sqrt(25+10*sqrt(5)),(15+7*sqrt(5))/4],
  icosa:  [12,30,20,3,5,60,'dodeca',5*sqrt(3),5*(3+sqrt(5))/12]
};
const close = (x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' ≠ '+y);
const distance = ([x,y,z],[a,b,c])=>Math.hypot(x-a,y-b,z-c);
const pair = indices=>[...indices].sort((a,b)=>a-b).join(',');

test('orthographic areas match cube shadows, face-center duals and squared length scaling',()=>{
  const {projectedArea,solids}=api;
  close(projectedArea(solids.cube.original,0,0,1),1);
  close(projectedArea(solids.cube.original,45,0,1),sqrt(2));
  close(projectedArea(solids.cube.dual,0,0,1),0.5);
  for(const name of api.ids)for(const mesh of Object.values(solids[name])){
    for(const [yaw,pitch] of [[21,77],[90,0],[213,-90]]){
      const area=projectedArea(mesh,yaw,pitch,1);
      assert.ok(area>0 && area<mesh.area);
      close(projectedArea(mesh,yaw,pitch,3),9*area);
      close(projectedArea(mesh,(yaw+180)%360,-pitch,1),area);
    }
  }
});

test('classic scripts compile with the local notebook and rule lab and link to the whole lesson',()=>{
  assert.match(scripts[0][1],/id="polyhedra-model"/);
  assert.equal(scripts.length, 5);
  assert.deepEqual(scripts.filter(m=>/\bsrc=/.test(m[1])).map(m=>m[1].trim()),
    ['src="editor-runner.js"','src="idea-bench.js"','src="records.js" data-lab="polyhedra"']);
  new Script(code+'\n'+read('records.js'));
  assert.doesNotMatch(html,/https?:\/\/|@import|\bfetch\(/i);
  for(const route of ['teach/polyhedra','note/polyhedra','concepts/euler','path/zome','zome/06'])
    assert.ok(html.includes('href="index.html#'+route+'"'));
  assert.deepEqual([...api.ids],Object.keys(reference));
});

for(const [id,[V,E,F,p,q,defect,partner,area,volume]] of Object.entries(reference)){
  test(id+' has convex regular faces, unit edges, matching incidences and the expected angular defect',()=>{
    const {original:m,dual}=api.solids[id];
    assert.deepEqual([m.points.length,m.edges.length,m.faces.length],[V,E,F]);
    assert.equal(m.euler,2);
    assert.equal(p*F,2*E);
    assert.equal(q*V,2*E);
    assert.deepEqual([m.p,m.q],[p,q]);
    close(m.total,720);
    close(m.angle,(p-2)*180/p);
    for(const d of m.deficits)close(d,defect);
    const edges=new Set(m.edges.map(pair));
    assert.equal(edges.size,E);
    for(const [a,b] of m.edges)close(distance(m.points[a],m.points[b]),1);
    for(const [index,point] of m.points.entries()){
      close(Math.hypot(...point),Math.hypot(...m.points[0]));
      assert.equal(m.edges.filter(edge=>edge.includes(index)).length,q);
      const adjacent=m.faces.flatMap((f,i)=>f.ring.includes(index)?[i]:[]);
      assert.equal(adjacent.length,q);
      assert.ok(dual.faces.some(f=>pair(f.ring)===pair(adjacent)));
    }
    for(const [i,{ring,center,normal}] of m.faces.entries()){
      assert.equal(new Set(ring).size,p);
      for(const [k,v] of ring.entries()){
        assert.ok(edges.has(pair([v,ring[(k+1)%p]])));
        close(distance(m.points[v],center),1/(2*Math.sin(Math.PI/p)));
      }
      close(Math.hypot(...normal),1);
      for(const [j,point] of m.points.entries()){
        const side=point.reduce((s,x,d)=>s+(x-center[d])*normal[d],0);
        if(ring.includes(j))close(side,0);
        else assert.ok(side<0);
      }
      for(let d=0;d<3;d++)close(dual.points[i][d],ring.reduce((s,v)=>s+m.points[v][d],0)/p);
    }
    const centers=new Set(dual.edges.map(pair));
    assert.equal(centers.size,E);
    for(const [i,[a,b]] of m.edges.entries()){
      const common=m.faces.flatMap((f,j)=>f.ring.includes(a)&&f.ring.includes(b)?[j]:[]);
      assert.equal(common.length,2);
      assert.deepEqual(m.incident[i],common);
      assert.ok(centers.has(pair(common)));
    }
    assert.deepEqual([dual.V,dual.E,dual.F],[F,E,V]);
    assert.equal(api.measure(id,1).partner,partner);
    assert.equal(api.measure(partner,1).partner,id);
    for(const scale of [1,2,3,4]){
      const readout=api.measure(id,scale);
      assert.deepEqual([readout.V,readout.E,readout.F,readout.euler],[V,E,F,2]);
      assert.deepEqual([readout.dualV,readout.dualE,readout.dualF],[F,E,V]);
      close(readout.area,area*scale**2);
      close(readout.volume,volume*scale**3);
      close(readout.defect,defect);
      close(readout.total,720);
      for(const [a,b] of dual.edges)close(readout.dualEdge,scale*distance(dual.points[a],dual.points[b]));
    }
  });
}

test('rotation preserves lengths, including pole views, and moves the depth axis',()=>{
  for(const {original,dual} of Object.values(api.solids)){
    for(const [yaw,pitch] of [[0,0],[32,-21],[69,90],[261,-90],[359,37]]){
      for(const shape of [original,dual]){
        const rotated=shape.points.map(p=>api.rotate(p,yaw,pitch));
        for(const [a,b] of shape.edges)close(distance(rotated[a],rotated[b]),shape.edge);
        for(const [i,p] of rotated.entries())close(Math.hypot(...p),Math.hypot(...shape.points[i]));
      }
    }
  }
  close(distance(api.rotate([0,0,1],90,0),[1,0,0]),0);
  close(distance(api.rotate([0,0,1],0,90),[0,-1,0]),0);
});

test('records store inputs only and replay the three independent paper predictions',()=>{
  assert.equal(example.version,'occ-observations-1');
  assert.equal(example.lab,'polyhedra');
  assert.deepEqual(example.current,example.trials[2]);
  assert.deepEqual(example.trials.map(v=>v.shape),['cube','octa','dodeca']);
  for(const input of example.trials){
    const state=api.validate(input);
    assert.deepEqual({...state},input);
    assert.notEqual(state,input);
    assert.equal(state.checked,true);
    assert.equal(state.dual,true);
    const result=api.measure(state.shape,state.scale);
    assert.equal(result.dualE,state.guess);
    assert.equal(result.E,state.guess);
  }
  const good=example.current;
  for(const bad of [null,[],{},Object.create(good),{...good,version:'occ-rules-1'},
    {...good,shape:'constructor'},{...good,shape:'__proto__'},{...good,shape:['cube']},
    {...good,dual:1},{...good,checked:'true'},{...good,guess:null},{...good,E:0},
    {...good,area:0},{...good,['__proto__']:{}},{...good,[Symbol()]:0}])
    assert.throws(()=>api.validate(bad),/Invalid polyhedron/);
  for(const field of Object.keys(good)){
    const partial={...good};
    delete partial[field];
    assert.throws(()=>api.validate(partial));
  }
  for(const [field,lo,hi] of [['yaw',0,359],['pitch',-90,90],['scale',1,4],['guess',0,120]]){
    for(const value of [lo,hi])assert.equal(api.validate({...good,[field]:value})[field],value);
    for(const value of [lo-1,hi+1,lo+.5,NaN,Infinity,true,String(lo),undefined])
      assert.throws(()=>api.validate({...good,[field]:value}));
  }
  for(const args of [['cube',0],['cube','1'],['toString',2],['octa',1.5]])
    assert.throws(()=>api.measure(...args));
});

function openLab(hash){
  const ctx={};
  for(const method of ['beginPath','fill','stroke','lineTo','moveTo','arc','closePath','setLineDash',
    'save','restore','translate','rotate','clearRect','fillText'])ctx[method]=()=>{};
  const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,key])=>[key,{
    setAttribute(name,value){this[name]=value;},getContext:()=>ctx,clientWidth:440,
    setPointerCapture(){},focus(){}
  }]));
  const names=[];
  const buttons=[...html.matchAll(/data-shape="(\w+)".*?<span data-en="([^"]+)">([^<]+)<\/span>/g)]
    .map(([,shape,en,zh])=>{
      const title={textContent:zh,dataset:{en}};
      names.push(title);
      return {dataset:{shape},setAttribute(name,value){this[name]=value;},
        querySelector:key=>key==='span'?title:{getContext:()=>ctx}};
    });
  const app={
    document:{documentElement:{},getElementById:id=>ids[id],querySelector:()=>({textContent:'OCC'}),
      querySelectorAll:s=>({'[data-shape]':buttons,'[data-en]':names}[s]||[])},
    window:{addEventListener(name,fn){this[name]=fn;}},location:{hash,search:'?lang=en'},URLSearchParams
  };
  runInNewContext(code,app);
  return {app,ids};
}

test('rotation survives translation, tilts inward at a pole and reset returns to the selected view',async()=>{
  const {app,ids}=openLab('#cube');
  app.restoreExperiment({...api.initial,yaw:359,pitch:90,dual:true,scale:3});
  const stream=app.window.occStream;
  const start=app.readExperiment();
  const book=attachNotebook('polyhedra',app);
  book.record();
  let invalidations=0;
  stream.invalidate=()=>{invalidations++;};
  stream.start();
  stream.step();
  await book.checkTranslation(/正.*角亏.*叠合 正/);
  assert.equal(invalidations,0);
  assert.equal(app.readExperiment().yaw,0);
  assert.match(ids.projection.textContent,/u².*Dual.*u²/);
  for(let i=1;i<360;i++)stream.step();
  assert.deepEqual({...app.readExperiment()},{...start,pitch:89});
  stream.reset();
  assert.deepEqual(app.readExperiment(),start);
});

test('hash selection, prediction, drag, keyboard, bilingual replay and atomic rejection share one state',()=>{
  const {app,ids}=openLab('#octa');
  const {readExperiment,restoreExperiment,experimentEvidence}=app;
  assert.equal(readExperiment().shape,'octa');
  for(const id of api.ids){
    app.location.hash='#'+id;
    app.window.hashchange();
    assert.equal(readExperiment().shape,id);
    assert.equal(ids.E.textContent,reference[id][1]);
  }
  app.location.hash='#cube';
  app.window.hashchange();
  ids.guess.oninput({target:{validity:{valid:true},valueAsNumber:12}});
  assert.equal(readExperiment().checked,false);
  ids.prediction.onsubmit({preventDefault(){}});
  assert.equal(readExperiment().checked,true);
  assert.equal(readExperiment().dual,true);
  assert.match(experimentEvidence(),/Cube.*8\/12\/6.*720°.*Octahedron.*6\/12\/8/);
  ids.solid.onpointerdown({isPrimary:true,button:0,pointerId:1,clientX:30,clientY:20});
  ids.solid.onpointermove({pointerId:1,clientX:10,clientY:1000});
  ids.solid.onpointerup({pointerId:1});
  assert.equal(readExperiment().yaw,22);
  assert.equal(readExperiment().pitch,90);
  ids.solid.onkeydown({key:'ArrowRight',preventDefault(){}});
  assert.equal(readExperiment().yaw,27);
  ids.scale.oninput({target:{valueAsNumber:2}});
  assert.equal(ids.area.textContent,'24 u²');
  assert.equal(ids.volume.textContent,'8 u³');
  ids.lang.onclick();
  assert.match(experimentEvidence(),/正方体.*正八面体/);
  for(const input of example.trials){
    restoreExperiment(input);
    assert.deepEqual({...readExperiment()},input);
    assert.doesNotMatch(experimentEvidence(),/[\r\n]/);
  }
  const before=experimentEvidence();
  assert.throws(()=>restoreExperiment({...example.current,scale:0}));
  assert.equal(experimentEvidence(),before);
  assert.deepEqual({...readExperiment()},example.current);
  ids.retry.onclick();
  assert.equal(readExperiment().checked,false);
  assert.equal(readExperiment().guess,null);
  assert.equal(readExperiment().dual,false);
});

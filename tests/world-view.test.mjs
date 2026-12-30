import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {isDeepStrictEqual} from 'node:util';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const model=read('world-lab.html').match(/<script id="world-model">([\s\S]*?)<\/script>/)[1];
const style=Object.freeze({visible:true,color:'#234652',width:1,opacity:.45,
  background:'#0d1b29',primary:'#7dd6af',secondary:'#6ebacf',accent:'#ed906a'});
function worldApi(){
  return runInNewContext([
    read('world-grid.js'),read('world-wfc.js'),model,read('world-view.js'),
    read('coordinates.js'),read('world-flow.js'),read('world-route.js'),read('world-network.js'),read('world-settlement.js'),
    '({World,WorldGrid,WorldWFC,WorldView,WorldNetwork,WorldSettlement,WorldFlow,WorldResidence})'
  ].join('\n'),{window:{devicePixelRatio:1}});
}

function drawingSurface(){
  const marks=[];
  const ctx={
    globalAlpha:1,setTransform(){},beginPath(){},closePath(){},
    createRadialGradient(...args){return {args,stops:[],addColorStop(i,c){this.stops.push([i,c]);}};},
    fill(){marks.push(['fill',this.fillStyle,this.globalAlpha]);},
    stroke(){
      assert.ok(Number.isFinite(this.lineWidth)&&this.lineWidth>0);
      marks.push(['stroke',this.strokeStyle,this.lineWidth,this.globalAlpha]);
    },
    fillText(...args){marks.push(['text',this.font,this.fillStyle,...args]);},
    fillRect(...args){marks.push(['rect',this.fillStyle,...args]);}
  };
  for(const key of ['moveTo','lineTo','ellipse'])ctx[key]=(...args)=>{
    assert.ok(args.every(Number.isFinite),key+' contains a nonfinite coordinate');
    marks.push([key,...args]);
  };
  const canvas={clientWidth:640,clientHeight:480,getContext:()=>ctx};
  return {canvas,trace(){
    assert.ok(marks.length>49,'expected more than a background');
    const trace=JSON.stringify(marks);
    marks.length=0;
    return trace;
  }};
}

test('one square-grid run supports distinct, repeatable stages and finishes without solving again',()=>{
  const {World,WorldGrid,WorldWFC,WorldView}=worldApi();
  const run=World.generate(World.preset('primer'));
  assert.equal(run.setup.kind,'square');
  assert.equal(run.setup.size,7);
  assert.equal(run.solution.status,'solved');
  const end=run.solution.events.length,mid=Math.floor(end/2);
  const masks=World.replay(run,end),partial=World.replay(run,mid);
  const scene={run,masks,partial},before=structuredClone(scene);
  const forbidden=()=>assert.fail('drawing must use the supplied grid, masks and events');
  World.generate=World.replay=WorldGrid.make=WorldWFC.solve=forbidden;
  const surface=drawingSurface(),view=WorldView.create(surface.canvas);
  function draw(layer,finish='coast',step=end){
    const camera=Object.freeze({yaw:-22,tilt:48,zoom:1,dx:0,dy:0,layer,finish});
    view.paint(run,step===mid?partial:masks,camera,style,-1,-1,step);
    assert.ok(isDeepStrictEqual(structuredClone(scene),before),layer+' changed the simulation');
    return surface.trace();
  }
  const preview=draw('algorithm','coast',mid);
  const layers=['algorithm','entropy','graph','tiles','height','landscape','town'];
  const frames=layers.map(layer=>draw(layer));
  assert.equal(new Set(frames).size,layers.length,'stage views must differ');
  assert.ok(preview!==frames[0],'the algorithm view must reflect the current event');
  const finishes=[frames.at(-1),draw('town','indigo'),draw('town','ink')];
  assert.equal(new Set(finishes).size,3,'town finishes must differ');
  assert.ok(preview===draw('algorithm','coast',mid),'returning to a previous event must repeat its drawing');
  layers.forEach((layer,i)=>assert.ok(frames[i]===draw(layer),layer+' changed on redraw'));
  assert.ok(finishes[1]===draw('town','indigo')&&finishes[2]===draw('town','ink'),'finish changed on redraw');
});

test('missing materials restore the original set, and malformed or partial sets are rejected',()=>{
  const {WorldView:{materials}}=worldApi();
  const original={roof:'auto',tree:'mixed',road:'plain',boats:true};
  const first=materials();
  assert.deepEqual({...first},original);
  first.boats=false;
  assert.deepEqual({...materials(undefined)},original);
  const choice=Object.freeze({roof:'spire',tree:'pine',road:'stone',boats:false});
  const copy=materials(choice);
  assert.notEqual(copy,choice);
  assert.deepEqual({...copy},choice);
  for(const invalid of [null,[],true,'town',{},Object.create(original),
    {roof:'auto',tree:'mixed',road:'plain'},{...original,finish:'coast'},
    {...original,roof:'flat'},{...original,tree:'cedar'},{...original,road:null},
    {...original,boats:0},{...original,boats:'true'},{...original,[Symbol()]:1}]){
    assert.throws(()=>materials(invalid),/Invalid materials/);
  }
});

test('material variants change the geometry independently without consuming other random streams',()=>{
  const {World,WorldGrid,WorldView}=worldApi();
  const run=World.generate(World.preset('harbor')),end=run.solution.events.length;
  const masks=World.replay(run,end),before=structuredClone({run,masks});
  const surface=drawingSurface(),view=WorldView.create(surface.canvas);
  const defaults=WorldView.materials(),streams=[],random=WorldGrid.random;
  WorldGrid.random=seed=>{
    const next=random(seed),stream=[seed];
    streams.push(stream);
    return ()=>{const value=next();stream.push(value);return value;};
  };
  function draw(materials,layer='town',finish='coast'){
    streams.length=0;
    const camera=Object.freeze({layer,finish,materials,yaw:-22,tilt:48,zoom:1,dx:0,dy:0});
    view.paint(run,masks,camera,style,-1,-1,end);
    assert.ok(view.pick(320,240)>=0);
    return surface.trace();
  }
  const geometry=trace=>JSON.parse(trace).filter(([kind])=>['ellipse','lineTo','moveTo'].includes(kind));
  const standard=draw(undefined),sequence=structuredClone(streams);
  assert.ok(standard===draw(defaults));
  const base=geometry(standard),options={roof:['gable','terrace','spire'],tree:['pine','round','blossom'],
    road:['stone','wood'],boats:[false]};
  const combined=Object.freeze({roof:'spire',tree:'blossom',road:'wood',boats:false});
  let total=base.length;
  for(const [key,values] of Object.entries(options)){
    const shapes=[base];
    for(const value of values){
      const fields=Object.freeze({...defaults,[key]:value});
      const trace=draw(fields),marks=geometry(trace);
      assert.ok(shapes.every(shape=>!isDeepStrictEqual(shape,marks)),key+' '+value+' should change geometry');
      shapes.push(marks);
      assert.ok(isDeepStrictEqual(sequence,streams),'random sequence changed with '+key);
      if(key==='boats')assert.ok(marks.length<base.length);
      if(value===combined[key])total+=marks.length-base.length;
      assert.ok(draw(fields)===trace);
    }
  }
  const all=draw(combined);
  assert.equal(geometry(all).length,total);
  for(const finish of ['indigo','ink']){
    const painted=draw(combined,'town',finish);
    assert.ok(painted!==all&&painted===draw(combined,'town',finish));
  }
  assert.ok(draw(defaults,'algorithm')===draw(combined,'algorithm'));
  assert.ok(draw(defaults,'landscape')!==draw(combined,'landscape'));
  assert.ok(draw(defaults,'landscape')===draw({...defaults,roof:'spire',boats:false},'landscape'));
  assert.ok(draw(undefined)===standard);
  assert.ok(isDeepStrictEqual(structuredClone({run,masks}),before));
  assert.throws(()=>draw({...defaults,tree:'oak'}),/Invalid materials/);
});

function watershed(){
  const {World,WorldView}=worldApi();
  const run=World.generate(World.preset('primer')),end=run.solution.events.length;
  const masks=World.replay(run,end),bed=run.levels.map(n=>16*n);
  const zeros=()=>bed.map(()=>0);
  const frame={options:{source:24},bed,tick:17,water:zeros(),load:zeros(),traffic:zeros(),
    flows:[[24,17,4],[24,31,2]],routes:[[24,17,25],[24,31,5],[17,18,21],[31,38,3]]};
  bed[24]-=3;
  bed[17]+=2;
  frame.water[24]=8;
  frame.water[18]=3;
  frame.water[38]=2;
  frame.load[24]=1;
  frame.traffic[24]=30;
  frame.traffic[17]=21;
  frame.traffic[31]=3;
  const scene={run,masks,frame},before=structuredClone(scene);
  const surface=drawingSurface(),display=WorldView.create(surface.canvas);
  const camera={layer:'town',finish:'coast',yaw:0,tilt:48,zoom:1,dx:0,dy:0};
  function draw(view,data=frame,options={},quality=0,selected=-1,hover=-1,ecology={}){
    display.paint(run,masks,{...camera,...options},style,selected,hover,end,quality,view?{view,frame:data,...ecology}:null);
    return surface.trace();
  }
  return {before,scene,draw,display,canvas:surface.canvas};
}

test('head and change read the supplied bed and water with exact signs, branch arrows and flat hit targets',()=>{
  const {before,scene,draw,display}=watershed();
  const text=trace=>JSON.parse(trace).filter(([op])=>op==='text').map(m=>m[3]);
  const head=draw('head'),values=text(head).filter(v=>!v.startsWith('#'));
  assert.equal(values.length,49);
  assert.equal(values[24],'69');
  assert.equal(values[17],'50');
  assert.ok(text(head).includes('#24'));
  assert.equal(display.pick(320,240),24);
  assert.equal(display.pick(320,180),17);
  assert.ok(!text(draw('head',scene.frame,{zoom:.5})).some(v=>v.startsWith('#')));
  assert.ok(head===draw('head',scene.frame,{tilt:0,layer:'algorithm'}));
  const change=draw('change');
  assert.deepEqual(text(change),['+2','-3']);
  assert.equal(display.pick(320,240),24);
  const fewer={...scene.frame,flows:scene.frame.flows.slice(1)};
  assert.ok(head!==draw('head',fewer));
  assert.ok(draw('stream')!==draw('stream',fewer));
  assert.ok(change===draw('change',fewer));
  assert.ok(isDeepStrictEqual(structuredClone(scene),before));
});

test('the river artwork keeps historical watercourses after drainage and leaves town export unchanged',()=>{
  const {before,scene,draw,canvas}=watershed();
  const town=draw(),frame={...scene.frame,flows:[]};
  const dry=draw('delta',{...frame,routes:[]});
  const delta=draw('delta',frame);
  assert.ok(delta!==dry&&delta!==town);
  const printed=draw('delta',frame,{layer:'height'},3);
  assert.ok(printed!==delta);
  assert.ok(printed===draw('delta',frame,{},3,24,17));
  const empty={...frame,routes:[]};
  assert.ok(draw('delta',empty,{},3)===draw('delta',{...empty,options:{source:-1}},{},3));
  assert.equal(canvas.width,3*canvas.clientWidth);
  assert.equal(canvas.height,3*canvas.clientHeight);
  const silt=frame.load.slice();
  silt[24]+=3;
  assert.ok(delta!==draw('delta',{...frame,load:silt}));
  const volume=structuredClone(frame);
  volume.routes[1][2]=23;
  assert.ok(delta!==draw('delta',volume));
  for(const finish of ['indigo','ink']){
    const image=draw('delta',frame,{finish});
    assert.ok(image!==delta&&image===draw('delta',frame,{finish}));
  }
  assert.ok(town===draw());
  assert.ok(isDeepStrictEqual(structuredClone(scene),before));
});

function planted(){
  const basin=watershed(),{masks}=basin.scene;
  const habitats=Array.from(masks).flatMap((mask,id)=>mask===2||mask===4?[id]:[]);
  const stage=masks.map(()=>0),fitness=stage.slice();
  habitats.forEach((id,k)=>{stage[id]=k%5;fitness[id]=k%5*25;});
  const eco={options:{source:25},stage,fitness,moisture:stage.map(()=>50),age:stage.map(n=>n?12:0)};
  return {...basin,habitats,eco};
}

test('flat ecological maps label only habitats, show exact stage and fitness and select the seed plot',()=>{
  const {scene,eco,draw,display,habitats}=planted();
  const before=structuredClone({scene,eco});
  for(const view of ['growth','fitness']){
    const output=draw(view,scene.frame,{},0,-1,-1,{eco});
    const values=JSON.parse(output).filter(([kind])=>kind==='text').map(m=>m[3]);
    assert.deepEqual(values,habitats.flatMap(i=>[String((view==='growth'?eco.stage:eco.fitness)[i]),'#'+i]));
    assert.equal(display.pick(380,240),25);
    const noRain={...scene.frame,options:{source:-1},flows:[]};
    assert.ok(output===draw(view,noRain,{tilt:0},0,-1,-1,{eco,season:'winter'}));
    const scattered={eco:{...eco,options:{source:-1}}};
    assert.ok(output!==draw(view,scene.frame,{},0,-1,-1,scattered));
    assert.ok(draw(view,scene.frame,{},3,25,17,{eco})===draw(view,scene.frame,{},3,-1,-1,scattered));
    const small=draw(view,scene.frame,{zoom:.5},0,-1,-1,{eco});
    assert.ok(!JSON.parse(small).some(m=>m[0]==='text'&&m[3].startsWith('#')));
  }
  assert.ok(isDeepStrictEqual(structuredClone({scene,eco}),before));
});

test('four seasons preserve the simulation, river courses and material choices, with no static grove on bare land',()=>{
  const {scene,eco,draw,habitats}=planted();
  const before=structuredClone({scene,eco});
  const art=(season,finish='coast',data=eco,options={},frame=scene.frame)=>
    draw('forest',frame,{finish,...options},3,-1,-1,{eco:data,season});
  const key=art('summer');
  assert.ok(key===art()&&key===draw('forest',scene.frame,{},3,25,24,{eco}));
  assert.ok(key!==art('summer','coast',eco,{},{...scene.frame,routes:[]}));
  for(const finish of ['coast','indigo','ink']){
    const seasons=['spring','summer','autumn','winter'].map(season=>art(season,finish));
    assert.equal(new Set(seasons).size,4);
    assert.ok(seasons[0]===art('spring',finish));
    if(finish!=='coast')assert.ok(seasons[1]!==key);
  }
  const materials={roof:'auto',tree:'mixed',road:'plain',boats:true};
  const crowns=['pine','round','blossom'].map(tree=>art('summer','coast',eco,{materials:{...materials,tree}}));
  assert.equal(new Set([key,...crowns]).size,4);
  for(const change of [{road:'wood'},{roof:'spire'}])assert.ok(key!==art('summer','coast',eco,{materials:{...materials,...change}}));
  const bare={...eco,stage:eco.stage.map(()=>0)};
  assert.ok(art('summer','coast',bare)===art('summer','coast',bare,{materials:{...materials,tree:'pine'}}));
  const stages=new Set();
  for(let i=0;i<=4;i++){
    const stage=bare.stage.slice();
    stage[habitats[0]]=i;
    stages.add(art('summer','coast',{...bare,stage}));
  }
  assert.equal(stages.size,5);
  assert.ok(key!==art('summer','coast',{...eco,age:eco.age.map(()=>0)}));
  assert.ok(key!==art('summer','coast',{...eco,moisture:eco.moisture.map(()=>85)}));
  assert.ok(key===art('summer'));
  assert.ok(draw('delta')===draw('delta',scene.frame,{},0,-1,-1,{eco,season:'winter'}));
  assert.ok(isDeepStrictEqual(structuredClone({scene,eco}),before));
});

function survey(kind){
  const {World,WorldView}=worldApi();
  const run=World.generate({...World.preset('primer'),kind}),{domains}=run.solution;
  const {scene,eco}=planted();
  const view={view:'forest',season:'autumn',eco,frame:{...scene.frame,bed:run.levels.map(n=>n*16)}};
  const journey={view:'search',start:23,goal:26,path:[23,24,25],current:25,done:false,
    passable:run.levels.map(n=>n>0),closed:domains.map((_,i)=>i>=23&&i<=25),open:domains.map((_,i)=>i===26)};
  for(const [a,b] of [[23,24],[24,25],[25,26]])assert.ok(run.neighbors[a].includes(b));
  const surface=drawingSurface(),display=WorldView.create(surface.canvas);
  const camera={yaw:0,tilt:48,layer:'town',finish:'coast',zoom:1,dx:0,dy:0};
  const original=structuredClone({run,view,journey});
  function draw(route,options={},flow=view,quality=0){
    display.paint(run,domains,{...camera,...options},style,24,25,run.solution.events.length,quality,flow,route);
    return JSON.parse(surface.trace());
  }
  return {run,view,journey,draw,display,original};
}

test('flat search labels, queue state, and path follow the shared edges of all three tilings',()=>{
  for(const kind of ['square','hex','voronoi']){
    const {run,view,journey,draw,display,original}=survey(kind);
    const trace=draw(journey),{grid}=run;
    const labels=trace.filter(m=>m[0]==='text');
    for(const [id,label] of [[23,'A'],[24,'24'],[25,'25'],[26,'B']]){
      const [,,,text,x,y]=labels.find(m=>m[3]===label);
      assert.equal(display.pick(x,y),id,text);
    }
    assert.ok(isDeepStrictEqual(trace,draw(journey,{tilt:0},{frame:view.frame,view:'delta'})));
    const index=trace.findIndex(m=>m[0]==='stroke'&&m[1]==='#ff8a72');
    assert.ok(index>5);
    const points=trace.slice(index-5,index);
    for(const [i,id] of journey.path.entries()){
      const [,x,y]=points[i*2];
      assert.equal(display.pick(x,y),id);
      if(i===0)continue;
      const {edges,points:corners}=grid.cells[id],k=edges.indexOf(journey.path[i-1]);
      const p=corners[k],q=corners[(k+1)%corners.length];
      const scale=Math.min(640/(grid.width+1),480/(grid.height+1)),[,u,v]=points[i*2-1];
      assert.ok(Math.abs(u-320-(p[0]+q[0]-grid.width)*.5*scale)<1e-6);
      assert.ok(Math.abs(v-240-(p[1]+q[1]-grid.height)*.5*scale)<1e-6);
    }
    for(const [key,id] of [['closed',24],['open',26],['passable',17]]){
      const flags=journey[key].slice();
      flags[id]=!flags[id];
      assert.ok(!isDeepStrictEqual(trace,draw({...journey,[key]:flags})));
    }
    const single=draw({...journey,goal:23,current:23,path:[23],done:true});
    assert.ok(single.some(m=>m[0]==='text'&&m[3]==='A·B'));
    assert.ok(!single.some(m=>m[0]==='stroke'&&m[1]==='#ff8a72'));
    assert.ok(isDeepStrictEqual(structuredClone({run,view,journey}),original));
  }
});

test('the atlas preserves terrain picking, distinguishes a failed search, and rotates north with the map',()=>{
  for(const kind of ['square','hex','voronoi']){
    const {run,view,journey,draw,display,original}=survey(kind);
    const atlas={...journey,view:'atlas'},end={...atlas,path:[23,24,25,26],current:26,done:true};
    const sample=()=>Array.from({length:384},(_,i)=>display.pick(15+i%24*26,15+Math.floor(i/24)*30));
    const base=draw(null),hits=sample();
    const pending=draw(atlas);
    assert.deepEqual(sample(),hits);
    const finished=draw(end);
    assert.ok(!isDeepStrictEqual(pending,finished));
    assert.deepEqual(sample(),hits);
    assert.deepEqual(finished.filter(m=>m[0]==='text').map(m=>m[3]),['A','B','N']);
    const north=trace=>trace.find(m=>m[0]==='text'&&m[3]==='N');
    assert.ok(north(finished)[4]<north(draw(end,{yaw:90}))[4]);
    const blocked=draw({...atlas,done:true,path:[]});
    const hasTrail=trace=>trace.some(m=>m[0]==='stroke'&&m[1]==='#c33528');
    assert.ok(hasTrail(finished)&&!hasTrail(blocked));
    const art=draw(end,{},view,3);
    assert.ok(!isDeepStrictEqual(art,draw(end,{},{...view,season:'winter'},3)));
    assert.ok(isDeepStrictEqual(art,draw(end,{},view,3)));
    assert.ok(isDeepStrictEqual(base,draw(null)));
    assert.ok(isDeepStrictEqual(structuredClone({run,view,journey}),original));
  }
});

function stationMap(setup,layout={}){
  const {World,WorldView,WorldNetwork,WorldSettlement,WorldFlow,WorldResidence}=worldApi();
  const run=World.generate({...World.preset('primer'),...setup});
  const cells=run.grid.cells,zero=cells.map(()=>0);
  const frame={bed:run.levels.map(z=>z*16),water:zero,traffic:zero,load:zero,flows:[],tick:0,options:{source:-1}};
  const options={sites:WorldNetwork.defaults(run),blocked:[],preferred:[],slope:0,water:0,plants:0,bridge:0,...layout};
  const graph=WorldNetwork.build(run,frame,null,options);
  const surface=drawingSurface(),display=WorldView.create(surface.canvas);
  const camera={yaw:0,tilt:42,layer:'town',finish:'coast',zoom:1,dx:0,dy:0};
  function draw(view,index=graph.events.length,change={},quality=0,village,environment={view:'delta',frame}){
    const {segments}=WorldNetwork.replay(graph,index);
    const map={view,...graph.options,candidates:graph.events,index,segments,owner:graph.owner};
    display.paint(run,run.solution.domains,{...camera,...change},style,-1,-1,run.solution.events.length,quality,
      environment,null,{...map,village});
    return JSON.parse(surface.trace());
  }
  return {draw,run,graph,frame,display,WorldSettlement,WorldFlow,WorldResidence};
}

test('station graph reveals only processed decisions and labels each endpoint at its pick position',()=>{
  const sites=[2,13,24,35,41];
  const {draw,graph,display}=stationMap({}, {sites});
  const index=graph.events.findIndex(e=>!e.accepted)+1;
  assert.ok(index>1);
  const first=draw('graph',0),built=draw('graph',index-1),skipped=draw('graph',index);
  const has=(marks,color)=>marks.some(m=>m[0]==='stroke'&&m[1]===color);
  assert.ok(has(first,'#859ab2')&&!has(first,'#63dfc1'));
  assert.ok(has(built,'#63dfc1')&&!has(built,'#ff8068'));
  assert.ok(has(skipped,'#ff8068')&&has(skipped,'#63dfc1'));
  const labels=skipped.filter(m=>m[0]==='text');
  for(const id of sites){
    const label=labels.find(m=>m[1].startsWith('bold')&&m[3]===String(id));
    assert.equal(display.pick(label[4],label[5]),id);
  }
  assert.equal(labels.filter(m=>m[1].startsWith('700')).length,graph.events.length);
  assert.ok(isDeepStrictEqual(first,draw('graph',0,{tilt:0})));
});

test('plans draw each accepted common edge once and preserve the underlying map during playback',()=>{
  for(const kind of ['square','hex','voronoi']){
    const {draw,graph,frame,run,display}=stationMap({kind});
    const before=structuredClone({graph,frame,run});
    const first=draw('plan',0),all=draw('plan');
    const links=new Set();
    for(const event of graph.events)if(event.accepted)for(let k=1;k<event.path.length;k++){
      const i=event.path[k-1],j=event.path[k];
      links.add(Math.min(i,j)+':'+Math.max(i,j));
    }
    const stroke=m=>m[0]==='stroke'&&m[1]==='#ffcd71';
    assert.ok(!first.some(stroke));
    assert.equal(all.filter(stroke).length,links.size);
    for(const [i,m] of all.entries())if(stroke(m)){
      const a=display.pick(...all[i-3].slice(1)),b=display.pick(...all[i-1].slice(1));
      assert.ok(links.delete(Math.min(a,b)+':'+Math.max(a,b)));
    }
    assert.equal(links.size,0);
    assert.ok(isDeepStrictEqual(first,draw('plan',0)));
    assert.deepEqual(structuredClone({graph,frame,run}),before);
  }
});

test('bridges over water have rails and stations, preserving the accepted segments across artwork styles',()=>{
  const {draw,run,graph}=stationMap({kind:'voronoi',size:15,seed:66,density:42,sea:40},
    {sites:[36,103,112,136,203],slope:1,bridge:1});
  assert.ok(graph.events.some(e=>e.accepted&&e.path.some(i=>!run.levels[i])));
  const before=structuredClone(graph);
  const shore=draw('atlas',0),built=draw('atlas');
  const rails=marks=>marks.some(m=>m[0]==='stroke'&&m[1]==='#aa3727');
  assert.ok(!rails(shore)&&rails(built));
  const labels=built.filter(m=>m[0]==='text').map(m=>m[3]);
  assert.deepEqual(new Set(labels),new Set(['36','103','112','136','203','N']));
  const rotated=draw('atlas',graph.events.length,{yaw:111,tilt:61,finish:'indigo'},2);
  assert.ok(!isDeepStrictEqual(rotated,built));
  assert.ok(isDeepStrictEqual(built,draw('atlas')));
  assert.deepEqual(structuredClone(graph),before);
});

test('a dense student map stays editable, empty plans show barriers and preferred cells',()=>{
  const size=11,sites=Array.from({length:size*size},(_,i)=>i);
  const setup={size,pins:sites.map(id=>({id,tile:1,level:1}))};
  const blank=stationMap(setup,{sites:[],blocked:[14],preferred:[80]});
  const draft=blank.draw('plan');
  for(const color of ['#ff8068','#b6ffcb'])assert.equal(draft.filter(m=>m[0]==='stroke'&&m[1]===color).length,2);
  const full=stationMap(setup,{sites});
  for(const view of ['graph','plan']){
    const labels=full.draw(view).filter(m=>m[0]==='text'&&m[1].startsWith('bold'));
    assert.equal(labels.length,sites.length);
    for(const [,,,label,x,y] of labels)assert.equal(full.display.pick(x,y),Number(label));
  }
  const art=full.draw('atlas',undefined,{yaw:31,tilt:61});
  const flags=art.filter(m=>m[0]==='text'&&m[3]!=='N');
  assert.ok(flags.length>1&&flags.length<sites.length);
  assert.equal(new Set(flags.map(m=>m[3])).size,flags.length);
});

test('settlement plans use only open lanes and trace a built doorway back to its road on each tiling',()=>{
  for(const kind of ['square','hex','voronoi']){
    const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
    const {run,frame,graph,draw,display,WorldSettlement:Town}=stationMap({kind,pins},{sites:[21,27]});
    const plan=Town.build(run,frame,null,graph,graph.events.length,{...Town.defaults(),depth:3});
    const {plots}=plan,focus=plots.findIndex(p=>p.kind==='house'&&p.distance>=2);
    assert.ok(focus>=0);
    const village=round=>({...Town.replay(plan,round),plots,focus});
    const render=(round,view='plan')=>draw(view,undefined,{},0,village(round));
    assert.ok(isDeepStrictEqual(render(0,'graph'),draw('graph')));
    const floorLabels=trace=>trace.filter(m=>m[0]==='text'&&m[2]==='#172538');
    const has=(trace,color)=>trace.filter(m=>m[0]==='stroke'&&m[1]===color);
    const blank=render(0);
    assert.equal(floorLabels(blank).length,0);
    assert.equal(has(blank,'#f3ebd2').length,0);
    assert.equal(has(render(plots[focus].first-1),'#90fbff').length,0);
    const result=render(),end=village();
    assert.equal(has(result,'#f3ebd2').length,end.lanes.length);
    assert.equal(has(result,'#fffde5').length,end.changed.length);
    const labels=floorLabels(result);
    assert.ok(labels.length);
    for(const [,,,label,x,y] of labels)assert.equal(end.heights[display.pick(x,y)],Number(label));
    const i=result.findIndex(m=>m[0]==='stroke'&&m[1]==='#90fbff');
    let id=focus;
    for(let k=i-1;k>=0;k-=2){
      assert.equal(display.pick(...result[k].slice(1)),id);
      if(id===plots[focus].root)break;
      id=plots[id].parent;
    }
    assert.equal(id,plots[focus].root);
  }
});

test('the village replaces original roofs, preserves the land and expresses height, style and seasons independently',()=>{
  const sites=[36,103,112,136,203];
  const {draw,run,frame,graph,WorldSettlement:Town}=stationMap({kind:'voronoi',size:15,seed:66,density:42,sea:40},{sites,bridge:12});
  assert.ok(run.solution.domains.some(mask=>mask>=16));
  const plan=Town.build(run,frame,null,graph,graph.events.length,Town.defaults());
  const focus=plan.plots.findIndex(p=>p.kind==='house'&&p.limit===3);
  assert.ok(focus>=0);
  const initial=structuredClone({run,graph,plan,frame});
  const art=(round,change={},season='spring',id=focus)=>{
    const village={...Town.replay(plan,round),plots:plan.plots,focus:id};
    return draw('atlas',undefined,change,2,village,{view:'forest',frame,season});
  };
  const spires={materials:{roof:'spire',tree:'mixed',road:'plain',boats:true}};
  assert.ok(isDeepStrictEqual(art(0),art(0,spires)));
  const first=plan.plots[focus].first;
  assert.ok(!isDeepStrictEqual(art(first),art(first+1)));
  const end=art();
  assert.ok(!isDeepStrictEqual(end,art(undefined,spires)));
  assert.ok(!isDeepStrictEqual(end,art(undefined,{},'winter')));
  assert.ok(!isDeepStrictEqual(end,art(undefined,{finish:'ink'})));
  assert.ok(!isDeepStrictEqual(end,art(undefined,{finish:'indigo',yaw:105})));
  assert.deepEqual(new Set(end.filter(m=>m[0]==='text').map(m=>m[3])),new Set([...sites.map(String),'N']));
  assert.ok(!isDeepStrictEqual(end,art(undefined,{},'spring',-1)));
  assert.ok(isDeepStrictEqual(end,art()));
  assert.deepEqual(structuredClone({run,graph,plan,frame}),initial);
});

test('residential plans label occupied floors and mark exactly the saturated lanes and exits',()=>{
  for(const kind of ['square','hex','voronoi']){
    const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
    const {run,frame,graph,draw,display,WorldSettlement:Town}=stationMap({kind,pins},{sites:[21,27]});
    const plan=Town.build(run,frame,null,graph,graph.events.length,{...Town.defaults(),depth:3});
    const focus=plan.plots.findIndex(p=>p.kind==='house'&&p.distance>=2);
    assert.ok(focus>=0);
    const route=Town.path(plan,focus).slice(1);
    const town={...Town.replay(plan),plots:plan.plots,focus};
    const occupied=town.heights.map((_,id)=>Number(id===focus));
    const load=town.heights.map((_,id)=>Number(route.includes(id)));
    const residents={occupied,load,capacity:1},village={...town,residents};
    const before=structuredClone(village);
    const rings=trace=>trace.flatMap((m,i)=>m[0]==='fill'&&m[1]==='#ff7058'?
      [display.pick(...trace[i-1].slice(1,3))]:[]);
    const drawPlan=(map,zoom=1)=>draw('plan',undefined,{zoom},0,map);
    const built=drawPlan(town);
    assert.deepEqual(rings(built),[]);
    const active=drawPlan(village);
    const labels=active.filter(m=>m[0]==='text'&&m[2]==='#172538');
    assert.ok(labels.some(m=>m[3].startsWith('1/')));
    assert.ok(labels.some(m=>m[3].startsWith('0/')));
    for(const [,,,value,x,y] of labels){
      const id=display.pick(x,y);
      assert.equal(value,occupied[id]+'/'+town.heights[id]);
    }
    assert.deepEqual(rings(active).sort(),Array.from(route).sort());
    assert.deepEqual(rings(drawPlan(village,.38)).sort(),Array.from(route).sort());
    assert.deepEqual(rings(drawPlan({...town,residents:{...residents,capacity:2}})),[]);
    assert.ok(isDeepStrictEqual(draw('graph',undefined,{},0,village),draw('graph')));
    assert.ok(isDeepStrictEqual(drawPlan(town),built));
    assert.deepEqual(structuredClone(village),before);
  }
});

test('windows follow actual occupancy in every finish and a full lane carries a red lantern',()=>{
  const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
  const {run,frame,graph,draw,WorldSettlement:Town}=stationMap({pins},{sites:[24]});
  const plan=Town.build(run,frame,null,graph,0,Town.defaults());
  const id=plan.plots.findIndex(p=>p.kind==='house'&&p.distance===2);
  assert.ok(id>=0);
  const route=Town.path(plan,id).slice(1);
  const town={...Town.replay(plan),plots:plan.plots,focus:-1};
  const heights=town.heights.map((_,i)=>i===id?2:0);
  for(const [finish,window,lantern] of [
    ['coast','#bf4c24','#d9412c'],['ink','#a54435','#a93727'],['indigo','#ffec9c','#ff6638']
  ]){
    const art=count=>{
      const occupied=heights.map((_,i)=>i===id?count:0);
      const load=heights.map((_,i)=>route.includes(i)?count:0);
      return draw('atlas',0,{finish,yaw:22},2,{...town,heights,residents:{occupied,load,capacity:2}});
    };
    const panes=(trace,color)=>trace.filter(m=>m[0]==='fill'&&m[1]===color).length;
    const empty=art(0),one=art(1),both=art(2);
    assert.equal(panes(empty,window),0);
    assert.ok(panes(one,window)>0&&panes(both,window)>panes(one,window));
    assert.equal(panes(one,lantern),0);
    assert.equal(panes(both,lantern),1);
    assert.ok(isDeepStrictEqual(one,art(1)));
  }
});

test('a growing road widens only promoted links and the selected route stops at its first exit',()=>{
  for(const kind of ['square','hex','voronoi']){
    const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
    const {run,frame,graph,draw,display,WorldSettlement:Town}=stationMap({kind,pins},{sites:[24]});
    const plan=Town.build(run,frame,null,graph,0,{...Town.defaults(),depth:3});
    const focus=plan.plots.findIndex(p=>p.kind==='house'&&p.distance===3);
    assert.ok(focus>=0);
    const [,near,far,root]=Town.path(plan,focus);
    const occupied=pins.map(({id})=>Number(id===focus)),load=pins.map(({id})=>Number(id===near));
    const village={...Town.replay(plan),plots:plan.plots,focus,residents:{occupied,load,capacity:1}};
    const before=structuredClone(village);
    const render=(roads,opened=-1,view='plan',id=focus)=>draw(view,0,{},0,{...village,focus:id,
      residents:{...village.residents,adaptive:{roads,opened,closed:[]}}});
    const pick=point=>display.pick(point[1],point[2]);
    const route=trace=>{
      const i=trace.findIndex(m=>m[0]==='stroke'&&m[1]==='#90fbff');
      assert.ok(i>0);
      const path=[];
      for(let k=i-1;trace[k]?.[0]==='lineTo';k--)if((i-k)%2)path.push(pick(trace[k]));
      return path;
    };
    assert.deepEqual(route(render([])),[focus,near,far,root]);
    assert.deepEqual(route(render([far],far)),[focus,near,far]);
    const both=render([far,near],near);
    assert.deepEqual(route(both),[focus,near]);
    const exits=both.flatMap((m,i)=>m[0]==='stroke'&&m[1]==='#ffcd71'?
      [[pick(both[i-3]),pick(both[i-1])]]:[]);
    assert.deepEqual(exits.sort(),[[root,far],[far,near]].sort());
    const widths=color=>both.filter(m=>m[0]==='stroke'&&m[1]===color).map(m=>m[2]);
    assert.equal(widths('#f3ebd2').length,village.lanes.length-2);
    assert.ok(Math.min(...widths('#ffcd71'))>Math.max(...widths('#f3ebd2')));
    const ring=both.findIndex(m=>m[0]==='fill'&&m[1]==='#ff7058');
    const diamond=both.findIndex(m=>m[0]==='fill'&&m[1]==='#ffda65');
    assert.ok(diamond>ring&&ring>0);
    assert.equal(pick(both[ring-1]),near);
    assert.equal(pick(both[diamond-1]),near);
    assert.deepEqual(route(render([far,near],-1,'plan',near)),[near]);
    assert.ok(isDeepStrictEqual(render([far],far,'graph'),draw('graph')));
    for(const view of ['plan','atlas'])assert.ok(isDeepStrictEqual(render([],-1,view),draw(view,0,{},0,village)));
    assert.deepEqual(structuredClone(village),before);
  }
});

test('rain marks built and vacant plots while the extended road retains its width in every finish',()=>{
  const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
  const {run,frame,graph,draw,display,WorldSettlement:Town}=stationMap({pins},{sites:[24]});
  const plan=Town.build(run,frame,null,graph,0,Town.defaults());
  const village={...Town.replay(plan),plots:plan.plots,focus:-1};
  const closed=plan.plots.flatMap((p,id)=>p.kind==='house'?[id]:[]).slice(0,2);
  assert.equal(closed.length,2);
  village.heights[closed[1]]=0;
  const opened=village.lanes[0][1],occupied=pins.map(()=>0),load=pins.map(({id})=>Number(id===opened));
  const render=(view,finish,wet)=>draw(view,0,{finish,yaw:22},2,{...village,
    residents:{occupied,load,capacity:1,adaptive:{roads:[opened],opened,closed:wet?closed:[]}}});
  for(const [view,finish,road,lane] of [
    ['plan','coast','#ffcd71','#f3ebd2'],['atlas','coast','#d58139','#f3d59b'],
    ['atlas','indigo','#fa9f52','#d69c72'],['atlas','ink','#b68e64','#e7dcca']
  ]){
    const dry=render(view,finish,false),wet=render(view,finish,true);
    const waves=trace=>trace.flatMap((m,i)=>m[0]==='stroke'&&m[1]==='#6cedff'?
      [display.pick(...trace[i-1].slice(1))]:[]);
    assert.deepEqual(waves(dry),[]);
    assert.deepEqual(waves(wet),Array.from(closed));
    const width=color=>Math.max(...wet.filter(m=>m[0]==='stroke'&&m[1]===color).map(m=>m[2]));
    assert.ok(width(road)>width(lane)&&width(lane)>0);
    assert.equal(wet.filter(m=>m[0]==='fill'&&m[1]==='#ffda65').length,1);
    assert.ok(isDeepStrictEqual(dry,render(view,finish,false)));
  }
});

test('raised banks and cut channels project opposite slopes and do not shift a plan or alter its water',()=>{
  for(const kind of ['square','hex','voronoi']){
    const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
    const {run,frame,graph,draw,display,WorldSettlement:Town}=stationMap({kind,pins},{sites:[24]});
    const plan=Town.build(run,frame,null,graph,0,Town.defaults());
    const paths=plan.plots.map((_,i)=>Town.path(plan,i));
    const occupied=pins.map(()=>0),load=pins.map(()=>0);
    const village={...Town.replay(plan),plots:plan.plots,focus:-1};
    const before=structuredClone({frame,village,paths});
    const render=(view,amount,finish='coast')=>{
      const adaptive={roads:[],opened:-1,closed:[]};
      const offset=pins.map(({id})=>id===0?amount:id===48?-amount:0);
      if(amount!==null)adaptive.engineering={offset,paths,rerouted:[]};
      return draw(view,0,{finish,yaw:-22},2,{...village,residents:{occupied,load,capacity:3,adaptive}});
    };
    const mark=(trace,color)=>{
      const i=trace.findIndex(m=>m[0]==='stroke'&&m[1]===color);
      assert.ok(i>0);
      return trace[i-1].slice(1);
    };
    for(const [view,finish] of [['plan','coast'],['atlas','coast'],['atlas','indigo'],['atlas','ink']]){
      const mild=render(view,4,finish),steep=render(view,12,finish);
      for(const [id,color] of [[0,'#ffc26d'],[48,'#5be0f4']]){
        const [x,y]=mark(mild,color),[u,v]=mark(steep,color);
        assert.equal(x,u);
        if(view==='plan'){
          assert.equal(y,v);
          assert.equal(display.pick(u,v),id);
        }else assert.ok(id===0?v<y:v>y);
      }
      assert.ok(isDeepStrictEqual(render(view,0,finish),render(view,null,finish)));
    }
    assert.ok(isDeepStrictEqual(render('graph',12),render('graph',null)));
    assert.deepEqual(structuredClone({frame,village,paths}),before);
  }
});

test('a flooded lane highlights the rerouted doorstep and its actual shared edges, including a longer detour',()=>{
  for(const [kind,focus,source,route] of [
    ['square',16,17,[16,23,24]],['hex',16,17,[16,23,24]],['voronoi',22,16,[22,29,30,24]]
  ]){
    const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
    const {run,graph,draw,display,WorldSettlement:Town,WorldFlow,WorldResidence:R}=stationMap({kind,pins},{sites:[24]});
    const water=WorldFlow.start(run.levels,{source,rain:16,duration:1,route:'split',wear:false});
    const plan=Town.build(run,water,null,graph,0,{...Town.defaults(),water:5,depth:3});
    const render=(view,detour,budget=99)=>{
      const engineering={edits:[],lift:0,detour};
      const options={...R.defaults(),demand:[64],budget,adaptive:{rain:true,rule:'0',engineering}};
      const s=R.advance(plan,R.start(plan,options));
      const town={...Town.replay(plan),plots:plan.plots,focus,heights:s.heights,
        residents:{occupied:s.occupied,load:s.load,adaptive:s.adaptive,capacity:options.capacity}};
      const before=structuredClone(town);
      const trace=draw(view,0,{},0,town,{view:'delta',frame:s.adaptive.flow});
      assert.deepEqual(structuredClone(town),before);
      return trace;
    };
    const highlighted=(trace,view)=>{
      const i=trace.findIndex(m=>m[0]==='stroke'&&m[1]==='#d7ff7f');
      const path=[],step=view==='plan'?2:10;
      for(let j=i-1;trace[j]?.[0]==='lineTo';j--)if((i-1-j)%step===0)path.push(display.pick(...trace[j].slice(1)));
      return path;
    };
    for(const view of ['plan','atlas']){
      assert.deepEqual(highlighted(render(view,false),view),[]);
      assert.deepEqual(highlighted(render(view,true),view),route);
      assert.deepEqual(highlighted(render(view,true,0),view),route);
    }
  }
});

const colors=['#08131f','#35495b','#efba50'];

test('traffic sums shared edges, stops at new exits, and uses engineered detours on each mesh',()=>{
  for(const [kind,detour] of [['square',[16,23,24]],['hex',[16,23,24]],['voronoi',[22,29,30,24]]]){
    const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
    const {run,frame,graph,draw,display,WorldSettlement:Town}=stationMap({kind,pins},{sites:[24]});
    const plan=Town.build(run,frame,null,graph,0,{...Town.defaults(),depth:3});
    const paths=plan.plots.map((p,id)=>Town.path(plan,id)),zeros=pins.map(()=>0);
    const [a,b]=paths.filter(([id])=>plan.plots[id].kind==='house');
    assert.deepEqual(a.slice(1),b.slice(1));
    const render=(homes,roads=[],engineering)=>{
      const occupied=zeros.map((_,id)=>Number(homes.includes(id))),load=zeros.slice();
      for(const id of homes)for(const j of (engineering?.paths[id]??paths[id]).slice(1)){
        load[j]++;
        if(roads.includes(j))break;
      }
      const adaptive={roads,opened:-1,closed:[],engineering};
      const residents={occupied,load,capacity:2,adaptive,art:{mode:'traffic',colors,previous:zeros}};
      const town={...Town.replay(plan),plots:plan.plots,focus:homes[0],residents};
      const before=structuredClone(town);
      const trace=draw('plan',0,{yaw:17},0,town);
      assert.deepEqual(structuredClone(town),before);
      const edges=trace.flatMap(([op,color,width],i)=>op==='stroke'&&colors.includes(color)?
        [{color,width,from:display.pick(...trace[i-3].slice(1)),to:display.pick(...trace[i-1].slice(1))}]:[]);
      return edges;
    };
    const edges=render([a[0],b[0]]);
    assert.equal(edges.length,a.length);
    assert.equal(edges.filter(e=>e.color===colors[1]).length,2);
    const peak=edges.filter(e=>e.color===colors[2]);
    assert.equal(peak.length,a.length-2);
    assert.ok(peak[0].width>edges.find(e=>e.color===colors[1]).width);
    assert.ok(edges.some(e=>e.from===24&&e.to===a.at(-2)));
    const cut=render([a[0],b[0]],[a.at(-2)]);
    assert.equal(cut.length,edges.length-1);
    assert.ok(!cut.some(e=>e.from===24||e.to===24));
    const home=detour[0],actual=paths.slice();
    actual[home]=detour;
    const changed=render([home],[],{paths:actual,offset:zeros,rerouted:[home]});
    assert.deepEqual(changed.map(e=>[e.to,e.from]),detour.slice(1).map((id,i)=>[detour[i],id]));
  }
});

test('resident art distinguishes capacity and signed migration, preserving the scene, picks and export scale',()=>{
  for(const kind of ['square','hex','voronoi']){
    const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
    const {run,frame,graph,draw,display,WorldSettlement:Town}=stationMap({kind,pins},{sites:[24]});
    const plan=Town.build(run,frame,null,graph,0,{...Town.defaults(),depth:3});
    const homes=plan.plots.flatMap((p,i)=>p.kind==='house'&&p.limit>=2?[i]:[]);
    const [left,stable]=homes,arrived=homes.find(id=>plan.plots[id].parent!==plan.plots[stable].parent&&id!==left);
    const occupied=pins.map(({id})=>Number(id===arrived||id===stable));
    const previous=pins.map(({id})=>id===left?2:Number(id===stable));
    const load=pins.map(()=>0);
    for(const home of [stable,arrived])for(const j of Town.path(plan,home).slice(1))load[j]++;
    const residents={occupied,load,capacity:2};
    const town={...Town.replay(plan),plots:plan.plots,focus:arrived,residents};
    const before=structuredClone({town,previous});
    for(const [view,finish] of [['plan','coast'],['atlas','coast'],['atlas','indigo'],['atlas','ink']]){
      const render=(mode,quality=0,map)=>draw(view,0,{finish,yaw:-16},quality,
        mode?{...town,residents:{...residents,art:{mode,colors,previous,map}}}:town);
      const plain=render(),pressure=render('pressure');
      const contours=pressure.filter(([op,color])=>op==='stroke'&&colors.includes(color));
      assert.equal(new Set(contours.map(m=>m[1])).size,3);
      assert.equal(contours.filter(m=>m[1]===colors[0]).length,
        plan.plots.filter((p,i)=>(p.distance===0||p.kind==='lane')&&!load[i]).length);
      assert.equal(contours.filter(m=>m[1]===colors[1]).length,load.filter(n=>n===1).length);
      const migration=render('migration');
      const marks=color=>migration.filter(([op,c])=>op==='fill'&&color===c);
      assert.deepEqual(colors.map(c=>marks(c).length),[2,1,1]);
      if(view==='plan'){
        const ids=migration.flatMap(([op,c],i)=>op==='fill'&&colors.includes(c)?
          [display.pick(...migration[i-1].slice(1,3))]:[]);
        assert.deepEqual(ids.sort(),[left,left,stable,arrived].sort());
      }
      const traffic=render('traffic');
      assert.ok(traffic.some(([op,c])=>op==='stroke'&&c===colors[2]));
      const palette=trace=>trace.flatMap(([op,c])=>op==='fill'||op==='stroke'?colors.filter(color=>color===c):[]);
      const geometry=trace=>trace.map(([op,c,...args])=>op==='fill'||op==='stroke'?[op,...args]:[op,c,...args]);
      for(const [mode,trace] of [['pressure',pressure],['traffic',traffic],['migration',migration]]){
        assert.ok(!isDeepStrictEqual(plain,trace));
        const print=render(mode,3);
        assert.deepEqual(palette(trace),palette(print));
        // The compass moves down into the toolbar margin on export. Compare two print resolutions.
        assert.ok(isDeepStrictEqual(render(mode,1),print),mode+' changed logical coordinates at print resolution');
        if(view==='plan'){
          const reverse=render(mode,0,value=>{assert.ok(value>=0&&value<=1);return 1-value;});
          assert.deepEqual(palette(reverse),palette(trace).map(color=>colors[2-colors.indexOf(color)]));
          assert.deepEqual(geometry(reverse),geometry(trace));
        }
      }
      assert.ok(isDeepStrictEqual(render(),plain));
    }
    assert.deepEqual(structuredClone({town,previous}),before);
  }
});

test('capacity search reveals only inspected edges and waits for the exit before drawing the new route',()=>{
  for(const kind of ['square','hex','voronoi']){
    const pins=Array.from({length:49},(_,id)=>({id,tile:1,level:1}));
    const {run,graph,draw,display,WorldSettlement:Town,WorldFlow,WorldResidence:R}=stationMap({kind,pins},{sites:[10,38]});
    const water=WorldFlow.start(run.levels,{source:12,rain:16,duration:1,route:'split',wear:false});
    const plan=Town.build(run,water,null,graph,graph.events.length,{...Town.defaults(),water:5,depth:3});
    const engineering={edits:[],lift:0,detour:true,spare:true};
    const options={...R.defaults(),demand:[64],budget:99,capacity:1,adaptive:{rain:true,rule:'0',engineering}};
    const frame=R.advance(plan,R.start(plan,options)),events=frame.adaptive.engineering.diversions;
    const before=structuredClone(frame);
    const strokes=(trace,color)=>trace.filter(m=>m[0]==='stroke'&&m[1]===color);
    const dots=(trace,color)=>trace.flatMap((m,i)=>m[0]==='fill'&&m[1]===color?[display.pick(...trace[i-1].slice(1,3))]:[]);
    for(const success of [true,false]){
      const index=events.findIndex((e,i)=>success?e.to.length:!e.to.length&&R.search(plan,frame,1,i).steps.some(s=>s.state==='water'));
      assert.ok(index>=0);
      const event=events[index],{steps}=R.search(plan,frame,1,index),count=steps.length;
      const render=(cursor,view='plan',finish='coast',art)=>{
        const probe={...event,steps,cursor};
        const village={...Town.replay(plan),plots:plan.plots,focus:event.id,heights:frame.heights,
          residents:{occupied:frame.occupied,load:frame.load,capacity:1,adaptive:frame.adaptive,probe,art}};
        return draw(view,undefined,{finish,yaw:13},2,village,{view:'delta',frame:frame.adaptive.flow});
      };
      for(let cursor=0;cursor<=count;cursor++){
        const trace=render(cursor);
        assert.ok(strokes(trace,'#ffe8aa').length);
        assert.equal(strokes(trace,'#66e4db').length+strokes(trace,'#66e4db89').length,Math.max(0,cursor-1));
        assert.equal(strokes(trace,'#71e1ff').length,steps.slice(0,cursor).filter(s=>s.state==='water').length);
        assert.deepEqual(dots(trace,'#ffc553'),cursor?[steps[cursor-1].id]:[]);
        assert.ok(dots(trace,'#d73d31').includes(event.blocked));
        const i=trace.findIndex(m=>m[0]==='stroke'&&m[1]==='#d7ff7f'),route=[];
        for(let k=i-1;trace[k]?.[0]==='lineTo';k--)if((i-1-k)%2===0)route.unshift(display.pick(...trace[k].slice(1)));
        assert.deepEqual(route,cursor===count?Array.from(event.to):[]);
      }
      for(const finish of ['coast','indigo','ink']){
        const last=render(count,'atlas',finish);
        assert.equal(strokes(render(count-1,'atlas',finish),'#d7ff7f').length,0);
        assert.equal(strokes(last,'#d7ff7f').length,Number(success));
        assert.ok(isDeepStrictEqual(last,render(count,'atlas',finish)));
        const art={mode:'traffic',colors,previous:frame.occupied};
        assert.ok(isDeepStrictEqual(last,render(count,'atlas',finish,art)));
      }
    }
    assert.deepEqual(structuredClone(frame),before);
  }
});

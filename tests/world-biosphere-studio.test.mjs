import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const source=['coordinates','world-grid','world-space','world-habitat','world-timeline','world-paint','world-studio']
  .map(file=>readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8')).join('\n');
const device=()=>runInNewContext(source+'\n({U:WorldStudio,T:WorldTimeline,H:WorldHabitat,S:WorldSpace})',
  {},{contextCodeGeneration:{strings:false,wasm:false}});
const {U,T,H,S}=device(),second=device();
const copy=value=>JSON.parse(JSON.stringify(value));
const archive=({book,view,name,note,lesson})=>copy(U.project(book,view,name,note,lesson));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b);

test('the shared sample preserves orientation and maps to each independent field on both sides',()=>{
  const records=readFileSync(new URL('../records.js',import.meta.url),'utf8');
  const log=runInNewContext(records.slice(0,records.indexOf('\n(() => {'))+'\nexperimentLog');
  const bits=log.pattern((x,y)=>x===2&&y===3||x===22&&y===0);
  assert.equal(bits.length,529);
  assert.equal(bits.reduce((a,b)=>a+b),2);
  for(const field of ['water','height','grass']){
    const token=log.terrain(bits,field);
    assert.ok(token.length<6000);
    const book=U.terrain(token),f=T.now(book);
    assert.deepEqual(f.a,f.b);
    assert.ok(f.a[field][71]>f.a[field][3]);
    assert.equal(f.a[field][71],f.a[field][22]);
    if(field==='grass')assert.deepEqual(copy(f.a.grass),copy(bits));
    assert.deepEqual(T.step(book).a,T.now(book).b);
  }
  assert.throws(()=>log.terrain(bits.slice(1),'water'));
  assert.throws(()=>log.terrain([...bits.slice(1),-1],'height'));
  assert.throws(()=>log.terrain(bits,'bogus'));
});
test('world relief, pool depths and forest stages seed the same initial habitat on both sides',()=>{
  const bed=Array.from({length:25},(_,i)=>i*4),depth=bed.map((_,i)=>i%3),trees=bed.map((_,i)=>i%5);
  const token=['hex',5,33,bed,depth,trees].join(':');
  const book=U.terrain(token),f=T.now(book);
  assert.equal(book.space.kind,'hex');
  assert.deepEqual(f.a,f.b);
  near(f.a.height[24],1);
  near(f.a.water[0],1);
  near(f.a.water[2],.36+2/12);
  near(f.b.grass[3],.75);
  assert.equal(f.b.wolf[0],0);
  T.step(book);
  assert.deepEqual(T.now(book).a,T.now(book).b);
  assert.deepEqual(copy(T.save(T.restore(copy(T.save(book))))),copy(T.save(book)));
  for(const bad of [token.replace('hex','sphere'),token.replace(/4$/,'5'),'square:5:1:1,2::',token+':bad',token.replace(':0,4',':0,')])
    assert.throws(()=>U.terrain(bad));
});

test('each published experiment changes just one control and exhibits a measurable difference',()=>{
  for(const [name,kind,key,amount,field] of [
    ['rain','voronoi','rain',.9,'grass'],['spill','hex','wind',0,'toxin'],
    ['predator','square','hunt',0,'grazer'],['planet','sphere','symbiosis',1,'food'],
    ['caves','volume','rain',.12,'water']
  ]){
    const book=U.create(name),{a,b,alpha,beta}=T.now(book),view=U.initial(book.space,field);
    assert.equal(book.space.kind,kind);
    assert.equal(U.presets[name].field,field);
    assert.deepEqual(a,b);
    assert.deepEqual(alpha,T.standard());
    assert.deepEqual(copy(beta),{...copy(alpha),knobs:{...copy(alpha.knobs),[key]:amount}});
    const original=copy(U.project(book,view,name,'',name));
    const guest=second.U.restore(original);
    T.step(book);
    second.T.step(guest.book);
    const pair=T.step(book);
    assert.deepEqual(copy(second.T.step(guest.book)),copy(pair));
    assert.ok(pair.a[field].some((v,i)=>Math.abs(v-pair.b[field][i])>1e-8),name);
    assert.deepEqual(copy(U.project(U.create(name),view,name,'',name)),original);
  }
  for(const key of ['constructor','__proto__','custom',''])assert.throws(()=>U.create(key));
});

test('both worksheet tables match the exported rain series including its first reversal',()=>{
  const book=U.create('rain');
  for(let i=0;i<48;i++)T.step(book);
  const csv=U.csv(book).trimEnd().split('\r\n').map(row=>row.split(','));
  const column=csv.shift();
  const lines=[1,2,12,17,18,48].map(t=>{
    const values=['water','grass'].flatMap(k=>[0,1].map(i=>Number(csv[2*t+i][column.indexOf(k)]).toFixed(4)));
    return [String(t),...values];
  });
  const guide=readFileSync(new URL('../BIOSPHERE.md',import.meta.url),'utf8');
  const rows=guide.split(/\r?\n/).filter(line=>/^\|\s*\d+\s*\|/.test(line))
    .map(line=>line.split('|').slice(1,-1).map(v=>v.trim()));
  assert.deepEqual(rows.filter(row=>row.length===5),[...lines,...lines]);
  assert.equal(rows.length,2*lines.length+3);
  assert.equal(book.track.frames.findIndex(f=>U.mean(f.b.grass)<U.mean(f.a.grass)),18);
});

test('all four transfer cases reproduce the measurements at step 24',()=>{
  function measure(name){
    const book=U.create(name);
    for(let i=0;i<24;i++)T.step(book);
    const {a,b}=T.now(book);
    return [a,b];
  }
  const avg=values=>U.mean(values).toFixed(4);
  const spill=measure('spill');
  assert.deepEqual(spill.map(s=>avg(s.toxin)),['0.0204','0.0204']);
  assert.deepEqual(spill.map(s=>s.toxin.indexOf(Math.max(...s.toxin))),[216,214]);
  const animals=measure('predator');
  assert.deepEqual(animals.map(s=>['wolf','grazer','grass'].map(k=>avg(s[k]))),
    [['0.0201','0.1607','0.5086'],['0.0140','0.1727','0.5011']]);
  assert.deepEqual(measure('planet').map(s=>avg(s.food)),['0.5549','0.5929']);
  const {water}=measure('caves')[1];
  assert.deepEqual([0,1,2].map(i=>avg(water.slice(i*81,i*81+81))),['0.2098','0.1381','0.0981']);
});

test('the polar averaging experiment preserves the degree-weighted total even as the raw sum grows',()=>{
  const book=U.create('planet'),{cells}=book.space;
  const recipe=T.standard();
  recipe.rules.toxin='env + 0.2 * (n - env)';
  T.edit(book,{type:'recipe',value:recipe});
  T.edit(book,{type:'paint',key:'toxin',ids:cells.map(c=>c.id),value:0});
  T.edit(book,{type:'paint',key:'toxin',ids:[0],value:1});
  const {b}=T.step(book);
  near(b.toxin[0],.8);
  for(const id of cells[0].neighbors)near(b.toxin[id],.05);
  near(b.toxin.reduce((a,b)=>a+b,0),2.1);
  const weighted=state=>cells.reduce((s,c)=>s+c.neighbors.length*state.toxin[c.id],0);
  near(weighted(b),26);
  for(let i=0;i<12;i++)near(weighted(T.step(book).b),26);
});

test('a portable kit supplies B and the palette, leaving the receiving map, camera and current fields intact',()=>{
  const src=U.create('planet'),srcView=U.initial(src.space);
  const recipe=copy(T.now(src).beta);
  recipe.rules={water:'(env+rain+z)/3',grass:'water*light'};
  T.edit(src,{type:'recipe',value:recipe});
  Object.assign(srcView,{theme:'custom',curve:'x*x',gridWidth:1.25,gridColor:'#D2e541',selected:200,zoom:3});
  srcView.colors[0]='#084875';
  const packet=copy(U.kit(src,srcView));
  assert.deepEqual(Object.keys(packet).sort(),['recipe','style','version']);
  assert.deepEqual(packet.recipe,recipe);
  assert.equal(packet.version,'occ-habitat-kit-1');
  for(const k of ['selected','zoom','slice','pitch','yaw','field'])assert.ok(!Object.hasOwn(packet.style,k));
  const dst=second.U.create('caves'),view=second.U.initial(dst.space,'wolf');
  Object.assign(view,{selected:232,panX:.1,slice:2,display:'delta',side:'both'});
  second.T.step(dst);
  const before=copy(second.T.now(dst)),map=dst.space,original=copy(view);
  const after=second.U.applyKit(dst,view,packet);
  assert.equal(dst.space,map);
  assert.deepEqual(copy(view),original);
  assert.deepEqual(copy(after),{...original,...packet.style});
  const received=copy(second.T.now(dst));
  assert.deepEqual(received.a,before.a);
  assert.deepEqual(received.b,before.b);
  assert.deepEqual(received.alpha,before.alpha);
  assert.deepEqual(received.beta,recipe);
  packet.style.colors[0]='#000000';
  packet.recipe.rules.water='0';
  assert.equal(after.colors[0],'#084875');
  const {b}=second.T.step(dst);
  for(const {id,z} of dst.space.cells){
    near(b.water[id],(before.b.water[id]+recipe.knobs.rain+z)/3);
    near(b.grass[id],before.b.water[id]*before.b.light[id]);
  }
});

test('earlier exports stay unchanged as both timelines evolve and reopen on another device',()=>{
  const book=U.create('caves'),view=U.initial(book.space,'heat');
  Object.assign(view,{theme:'ink',curve:'sqrt(x)',slice:2,selected:240,zoom:1.2,
    display:'heatmap',panY:.23,side:'both'});
  const title='山洞里的水 / 水分迁移',note='A < B ?\n第三轮复验 & compare';
  const old=U.project(book,view,title,note,'caves'),baseline=copy(old);
  for(let i=0;i<5;i++)T.step(book);
  T.seek(book,2);
  T.branch(book);
  T.edit(book,{type:'paint',key:'water',ids:[3,4],value:1});
  T.step(book);
  view.colors[0]='#d0af9b';
  view.selected=3;
  const latest=copy(U.project(book,view,title,note,'custom'));
  assert.deepEqual(copy(old),baseline);
  const oldGuest=second.U.restore(copy(old)),guest=second.U.restore(latest);
  assert.equal(second.T.now(oldGuest.book).b.tick,0);
  assert.equal(second.T.now(guest.book).b.tick,3);
  assert.equal(guest.book.other.frames.length,6);
  assert.deepEqual(archive(guest),latest);
  assert.equal(second.U.csv(guest.book),U.csv(book));
  second.T.swap(guest.book);
  T.swap(book);
  assert.deepEqual(copy(second.T.step(guest.book)),copy(T.step(book)));
});

test('the palette remaps a unit input and never enters habitat evolution',()=>{
  const book=U.create('spill'),view=U.initial(book.space),before=copy(T.save(book));
  for(const [curve,x,expected] of [
    ['x*x',.5,.25],['1-x',.2,.8],['4*x',.5,1],['x-1',.75,0],
    ['sqrt(x-.75)',.2,.2],['1/(x-.5)',.5,.5]
  ]){
    view.curve=curve;
    const current=U.style(view);
    near(U.curve(current.curve)(x),expected);
    assert.deepEqual(copy(T.save(book)),before);
  }
  for(const source of ['rain','water','n','x+y','t','z','alert(1)','x+'.repeat(260)+'x'])assert.throws(()=>U.curve(source));
});

test('CSV rows match every preserved A and B frame, including the rolling origin and future frames',()=>{
  const book=T.make(S.make('square',5,2));
  for(let i=0;i<100;i++)T.step(book);
  const custom=T.standard();
  custom.knobs.sun=0;
  T.edit(book,{type:'recipe',value:custom});
  T.step(book);
  T.seek(book,31);
  const dump=U.csv(book);
  assert.ok(dump.endsWith('\r\n'));
  const [headers,...rows]=dump.trimEnd().split('\r\n').map(row=>row.split(','));
  assert.deepEqual(headers,['round','branch',...H.fields,...T.keys]);
  assert.equal(rows.length,192);
  assert.equal(+rows[0][0],6);
  assert.equal(+rows.at(-1)[0],101);
  assert.equal(T.now(book).b.tick,37);
  for(const [index,row] of rows.entries()){
    const f=book.track.frames[Math.floor(index/2)],side=index%2?'b':'a';
    const knobs=(side==='a'?f.alpha:f.beta).knobs;
    assert.equal(row.length,headers.length);
    assert.equal(+row[0],f[side].tick);
    assert.equal(row[1],side.toUpperCase());
    for(const k of H.fields){
      const values=f[side][k];
      near(+row[headers.indexOf(k)],values.reduce((acc,v)=>acc+v,0)/values.length);
    }
    for(const k of T.keys)near(+row[headers.indexOf(k)],knobs[k]);
  }
});

test('invalid kit contents cannot replace a draft, its camera or a previous branch',()=>{
  const book=U.create('predator'),view=U.initial(book.space);
  T.step(book);
  T.branch(book);
  T.step(book);
  T.seek(book,0);
  const unchanged=copy({saved:T.save(book),view}),packet=U.kit(book,view);
  for(const mutate of [
    k=>k.version='occ-ecosystem-1',k=>k.style.theme='unknown',k=>k.style.gridWidth=-.1,
    k=>k.style.colors.pop(),k=>k.style.colors[0]='red',k=>k.style.curve='z',
    k=>k.recipe.knobs.sun=2,k=>k.recipe.rules.grass='0/0',k=>k.recipe.rules.heat='x+',
    k=>k.recipe.rules['not-a-field']='1',k=>k.recipe.rules.water='globalThis.fetch("x")'
  ]){
    const bad=copy(packet);
    mutate(bad);
    assert.throws(()=>U.applyKit(book,view,bad),String(mutate));
    assert.deepEqual(copy({saved:T.save(book),view}),unchanged);
  }
});

test('project import validates textual limits, layer indices, camera bounds and palette input',()=>{
  const book=U.create('caves'),view=U.initial(book.space);
  Object.assign(view,{selected:book.space.cells.length-1,slice:book.space.layers-1,gridWidth:4,
    panX:-3,panY:3,pitch:1.35,yaw:-2*Math.PI,relief:1,zoom:5});
  const valid=copy(U.project(book,view,'文'.repeat(60),'A'.repeat(1000),'custom'));
  assert.deepEqual(archive(U.restore(valid)),valid);
  for(const [key,value] of [
    ['selected',book.space.cells.length],['selected',0.5],['selected',-2],
    ['slice',book.space.layers],['slice',1.5],['slice',-2],['zoom',5.01],['zoom',.34],
    ['panX',-3.1],['panY',3.1],['yaw',7],['pitch',-.01],['pitch',1.36],['relief',1.1],['side','c'],
    ['gridWidth',4.01],['gridColor','#ffffff00'],['field','heatmap'],['display','virus']
  ]){
    const data=copy(valid);
    data.view[key]=value;
    assert.throws(()=>U.restore(data),key);
  }
  for(const [key,value] of [
    ['version','occ-habitat-kit-1'],['name','文'.repeat(61)],['name',23],
    ['note','A'.repeat(1001)],['note',null],['lesson','constructor']
  ])assert.throws(()=>U.restore({...valid,[key]:value}),key);
  assert.deepEqual(archive(U.restore(valid)),valid);
});

test('shared bilingual labels cover every topology, habitat field and parameter knob',()=>{
  assert.deepEqual(Object.keys(U.labels.spaces).sort(),['hex','sphere','square','volume','voronoi']);
  assert.deepEqual(Object.keys(U.labels.fields),copy(H.fields));
  assert.deepEqual(Object.keys(U.labels.knobs),copy(T.keys));
  for(const group of Object.values(U.labels)){
    for(const [key,pair] of Object.entries(group)){
      assert.ok(Array.isArray(pair)&&pair.length===2&&pair[0].trim()&&pair[1].trim(),key);
    }
  }
});

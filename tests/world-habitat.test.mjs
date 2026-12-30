import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {S,H}=runInNewContext([read('world-grid.js'),read('world-space.js'),read('world-habitat.js'),
  '({S:WorldSpace,H:WorldHabitat})'].join('\n'));
const total=row=>row.reduce((a,b)=>a+b,0);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b);
const kinds=['square','hex','voronoi','sphere','volume'];
const line={kind:'square',size:3,seed:9,cells:[[1],[0,2],[1]].map((neighbors,id)=>({id,x:id/2,y:0,z:0,neighbors}))};
function uniform(){
  const s=H.start(line);
  for(const key of H.fields)s[key].fill(['wolf','grazer','toxin','grass'].includes(key)?0:.5);
  return s;
}

test('seeded habitat is repeatable and supports seasonal coexistence on all five meshes',()=>{
  const options=H.defaults();
  for(const kind of kinds){
    const space=S.make(kind,7,39),start=H.start(space);
    assert.deepEqual(start,H.start(S.make(kind,7,39)));
    assert.notDeepEqual(start.height,H.start(S.make(kind,7,42)).height);
    const before=JSON.stringify(start);
    const next=H.step(space,start,options);
    assert.deepEqual(next,H.step(space,start,options));
    for(const f of H.fields)assert.notEqual(next[f],start[f]);
    assert.equal(JSON.stringify(start),before);
    let s=next;
    for(let i=1;i<512;i++)s=H.step(space,s,options);
    H.check(space,s);
    assert.equal(s.tick,512);
    assert.deepEqual(s.height,start.height);
    for(const field of ['grass','grazer','wolf'])assert.ok(total(s[field])>.01*space.cells.length,kind+' '+field);
    assert.ok(total(s.toxin)<total(start.toxin));
  }
});

test('water follows hydraulic head and vertical adjacency while rain, heat and vegetation set the budget',()=>{
  const base=uniform(),options=H.defaults();
  base.height=[.64,.5,.36];
  const s=H.step(line,base,options);
  assert.ok(s.water[0]<s.water[1]&&s.water[1]<s.water[2]);
  const rain=base.height.map(h=>.064*options.rain*(1-.13*h));
  const loss=base.water.map((w,i)=>w*(.026+.065*base.heat[i]+.026*base.grass[i]));
  close(total(s.water),total(base.water)+total(rain)-total(loss));
  const dry=H.step(line,base,{...options,rain:0});
  close(total(s.water)-total(dry.water),total(rain));
  const tower={...line,kind:'volume',cells:line.cells.map(c=>({...c,z:c.x,x:0}))};
  const column=H.step(tower,uniform(),options);
  assert.ok(column.water[0]>column.water[1]&&column.water[1]>column.water[2]);
});

test('reversing wind reverses downwind seed and pollutant transport without introducing mass',()=>{
  const base=uniform(),still={...H.defaults(),wind:.5,diffusion:0};
  base.toxin[1]=.72;
  base.grass[1]=.6;
  const east=H.step(line,base,{...still,wind:1}),west=H.step(line,base,{...still,wind:0});
  const quiet=H.step(line,base,still),mixed=H.step(line,base,{...still,diffusion:1});
  for(const key of ['grass','toxin']){
    assert.deepEqual([...east[key]],[...west[key]].reverse());
    assert.ok(east[key][2]>east[key][0]);
    close(quiet[key][2],quiet[key][0]);
  }
  assert.equal(quiet.toxin[0],0);
  assert.ok(mixed.toxin[0]>0);
  for(const s of [east,west,quiet,mixed])close(total(s.toxin),.72*(1-.012-.038*.6));
});

test('the seasonal cycle repeats after 96 steps and light affects temperature on the next step',()=>{
  const base=uniform(),options=H.defaults();
  const bright=H.step(line,base,options),dark=H.step(line,base,{...options,sun:0});
  assert.ok(bright.light[1]>dark.light[1]);
  assert.deepEqual(bright.heat,dark.heat);
  assert.ok(H.step(line,bright,options).heat[1]>H.step(line,dark,options).heat[1]);
  assert.ok(H.step(line,{...base,tick:48},options).light[1]<bright.light[1]);
  assert.deepEqual(H.step(line,{...base,tick:96},options).light,bright.light);
});

test('extra rain initially helps vegetation but later waterlogging reverses the comparison',()=>{
  const space=S.make('voronoi',15,39),normal=H.defaults(),wet={...normal,rain:.9};
  let a=H.start(space),b=a;
  for(let i=1;i<=48;i++){
    a=H.step(space,a,normal);
    b=H.step(space,b,wet);
    if(i===12)assert.ok(total(b.grass)>total(a.grass));
  }
  assert.ok(total(b.grass)<total(a.grass));
  assert.ok(total(b.water)/space.cells.length>.8);
});

test('predation, crowding and mutual benefit affect distinct parts of the food web',()=>{
  const base=uniform(),opt={...H.defaults(),migration:0,hunt:0,symbiosis:0};
  base.grazer[1]=.5;
  base.wolf[1]=.2;
  base.grass[1]=.4;
  const off=H.step(line,base,opt),hunt=H.step(line,base,{...opt,hunt:1});
  const benefits=H.step(line,base,{...opt,symbiosis:1});
  close(off.grazer[1]-hunt.grazer[1],.48*.5*.2);
  close(hunt.wolf[1]-off.wolf[1],.66*.48*.5*.2);
  assert.ok(benefits.grass[1]>off.grass[1]&&benefits.food[1]>off.food[1]);
  const crowded=H.step(line,{...base,grass:[1,.4,1]},opt);
  assert.ok(crowded.light[1]<off.light[1]);
  const clean=H.step(line,uniform(),opt);
  for(const key of ['grass','grazer','wolf','toxin'])assert.equal(total(clean[key]),0);
});

test('migration favors pasture and prey, preserving each species total even at full density',()=>{
  const base=uniform(),opt={...H.defaults(),migration:1};
  base.grass[2]=1;
  base.grazer[1]=.75;
  base.wolf[0]=.5;
  const moving=H.step(line,base,opt);
  assert.ok(moving.grazer[2]>moving.grazer[0]);
  assert.ok(moving.wolf[1]>0);
  for(const kind of kinds){
    const space=S.make(kind,9,13),s=H.start(space);
    for(const field of ['grass','grazer','wolf','toxin']){
      s[field]=s[field].map(v=>Number(v>.03));
    }
    const locked=H.step(space,s,{...opt,migration:0}),free=H.step(space,s,opt);
    for(const f of ['grazer','wolf'])close(total(locked[f]),total(free[f]));
    for(const f of ['grass','light','height','heat','food','water','toxin'])assert.deepEqual(free[f],locked[f]);
  }
});

test('all custom functions sample the old frame, only replace their own outputs and keep failures atomic',()=>{
  const s=uniform(),options=H.defaults(),plain=H.step(line,s,options);
  const before=JSON.stringify(s);
  const next=H.step(line,s,{...options,rules:{water:i=>i*2-1,grass:i=>s.water[i]}});
  assert.deepEqual([...next.water],[0,1,1]);
  assert.deepEqual(next.grass,s.water);
  for(const f of H.fields)if(f!=='water'&&f!=='grass')assert.deepEqual(next[f],plain[f]);
  for(const invalid of [NaN,Infinity,-Infinity,undefined,'1']){
    assert.throws(()=>H.step(line,s,{...options,rules:{heat:i=>i===2?invalid:0}}),
      error=>error.field==='heat'&&error.id===2);
  }
  assert.equal(JSON.stringify(s),before);
});

test('reject invalid clocks, mismatched field sizes, sparse cells and invalid settings',()=>{
  const s=uniform(),options=H.defaults();
  for(const tick of [NaN,-1,.5,Number.MAX_SAFE_INTEGER])assert.throws(()=>H.step(line,{...s,tick},options));
  for(const water of [[0,0],[.1,,.3],[0,1,Infinity],[0,-.1,0],[.1,2,0]])assert.throws(()=>H.step(line,{...s,water},options));
  for(const key of Object.keys(options)){
    if(key==='rules')continue;
    for(const v of [-.1,1.1,NaN,'0',undefined])assert.throws(()=>H.step(line,s,{...options,[key]:v}));
  }
  for(const rules of [null,[],{soil:()=>.5},{grass:'1'}])assert.throws(()=>H.step(line,s,{...options,rules}));
});

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8');
const {C,S,T,B}=runInNewContext(['coordinates','world-grid','world-space','world-habitat','world-timeline','world-brush']
  .map(read).join('\n')+'\n({C:occCoordinates,S:WorldSpace,T:WorldTimeline,B:WorldBrush})',
  {},{contextCodeGeneration:{strings:false,wasm:false}});
const fresh=(kind='square',seed=73)=>T.make(S.make(kind,5,seed));
const brush=(overrides={})=>({key:'water',target:'b',scope:'all',id:12,radius:2,mask:'1',formula:'x',...overrides});
const copy=value=>JSON.parse(JSON.stringify(value));
const file=book=>copy(T.save(book));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b);

test('a diagonal patch previews the exact cells, selected means and clipping without changing the stage',()=>{
  const book=fresh(),old=file(book),frame=T.now(book);
  const config=brush({mask:'ｘ＝ｙ',formula:'2*x-.5'});
  const result=B.preview(book,config);
  assert.equal(result.a,null);
  const {ids,values,changed,clipped,before,after}=result.b;
  assert.deepEqual(copy(ids).sort((a,b)=>a-b),[0,6,12,18,24]);
  assert.equal(changed,5);
  assert.equal(clipped,2);
  near(before,ids.reduce((n,i)=>n+frame.b.water[i],0)/5);
  near(after,.5);
  for(const {id,x,y} of book.space.cells){
    near(values[id],x===y?Math.max(0,Math.min(1,2*x-.5)):frame.b.water[id]);
  }
  values.fill(0);
  assert.deepEqual(file(book),old);
  const applied=B.apply(book,config);
  assert.deepEqual(applied.b.values,T.now(book).b.water);
  applied.b.values.fill(0);
  assert.equal(T.now(book).b.water[24],1);
  assert.deepEqual(copy(T.now(book).a),old.track.a);
  assert.deepEqual(copy(T.now(T.restore(file(book))).b),copy(T.now(book).b));
});

test('each side reads its own old neighbors, values, recipe and time during a single joint edit',()=>{
  const book=fresh('volume'),r=T.standard();
  r.knobs.rain=.05;
  T.edit(book,{type:'recipe',value:r});
  T.step(book);
  T.edit(book,{type:'paint',key:'water',ids:[0,1,2],value:0});
  const old=T.now(book);
  const expression='(height+z+n+env+rain+t)/6';
  const result=B.apply(book,brush({target:'both',formula:expression}));
  const next=T.now(book);
  assert.deepEqual(copy(next.changes.map(c=>c.type)),['paint','patch']);
  for(const side of ['a','b']){
    const rain=(side==='a'?old.alpha:old.beta).knobs.rain;
    const {water,height,tick}=old[side];
    for(const {id,z,neighbors} of book.space.cells){
      const mean=neighbors.reduce((n,i)=>n+water[i],0)/neighbors.length;
      near(next[side].water[id],(height[id]+z+mean+water[id]+rain+tick)/6);
    }
    assert.deepEqual(next[side].water,result[side].values);
    assert.equal(next[side].grass,old[side].grass);
  }
  assert.notEqual(next.a.water[1],next.b.water[1]);
  assert.deepEqual(copy(T.now(T.restore(file(book)))),copy(next));
});

test('radius and distance follow seams, poles, vertical edges and irregular polygons',()=>{
  for(const kind of ['square','hex','voronoi','sphere','volume']){
    const book=fresh(kind),origin=kind==='sphere'?1:12;
    const {cells}=book.space,one=new Set(cells[origin].neighbors);
    const two=new Set([origin,...one,...[...one].flatMap(i=>cells[i].neighbors)]);
    const result=B.apply(book,brush({id:origin,scope:'radius',formula:'1-d/2',target:'a'}));
    assert.equal(result.b,null);
    assert.deepEqual(new Set(result.a.ids),two);
    for(const i of two)assert.equal(result.a.values[i],i===origin?1:one.has(i)?.5:0);
    const center=B.preview(book,brush({id:origin,scope:'radius',radius:0}));
    assert.deepEqual(copy(center.b.ids),[origin]);
  }
});

test('connected fill respects a wall, follows an opening, and measures d on the original graph',()=>{
  const book=fresh();
  const opts=brush({id:10,scope:'connected',mask:'x!=.5',formula:'d/8'});
  const left=B.preview(book,opts).b;
  assert.equal(left.ids.length,10);
  assert.ok(left.ids.every(i=>i%5<2));
  const pass=B.preview(book,{...opts,mask:'x!=.5 || y<.2'}).b;
  assert.equal(pass.ids.length,21);
  assert.equal(pass.values[14],.5);
  const miss=B.preview(book,{...opts,id:12}).b;
  assert.deepEqual(copy(miss.ids),[]);
  assert.equal(miss.before,0);
  assert.equal(miss.after,0);
  const split=B.apply(book,{...opts,target:'both',mask:'height<.5 || x<.15',formula:'max(env,.8)'});
  assert.ok(split.a.ids.every(i=>T.now(book).a.water[i]>=.8));
});

test('seeded noise stays fixed for graph probes, both runs and subsets, and remains scoped to brushes',()=>{
  const book=fresh('hex'),opts=brush({target:'both',formula:'noise'});
  const {a,b}=B.preview(book,opts);
  assert.deepEqual(a.values,b.values);
  assert.equal(new Set(a.values).size,book.space.cells.length);
  assert.ok(a.values.every(x=>x>=0&&x<1));
  assert.deepEqual(a.values,B.preview(fresh('hex'),opts).b.values);
  assert.notDeepEqual(a.values,B.preview(fresh('hex',74),opts).b.values);
  T.step(book);
  const subset=B.preview(book,{...opts,scope:'radius',mask:'d>0'}).b;
  for(const i of subset.ids)assert.equal(subset.values[i],b.values[i]);
  const probe=B.sample(book,opts,'b');
  const graph=C.graph('d+noise',B.variables);
  assert.equal(C.trace(graph,probe,B.variables).get(graph.root),b.values[opts.id]);
  for(const name of ['d','noise']){
    assert.throws(()=>C.field(name));
    assert.throws(()=>C.field(name,T.variables));
  }
});

test('no selection, identity and invalid edits preserve cursor and future, a valid patch forks once',()=>{
  const book=fresh();
  for(let i=0;i<6;i++)T.step(book);
  T.seek(book,2);
  T.edit(book,{type:'paint',key:'grass',ids:[4],value:0});
  T.step(book);
  T.seek(book,2);
  const before=file(book),track=book.track,other=book.other;
  for(const c of [brush({mask:'0',formula:'1/0'}),brush({formula:'env',target:'both'})])B.apply(book,c);
  for(const c of [brush({mask:'1/0'}),brush({formula:'sqrt(-1)'}),brush({formula:'1/grass',target:'both'}),
    brush({id:25}),brush({radius:26})])assert.throws(()=>B.apply(book,c));
  assert.deepEqual(file(book),before);
  assert.equal(book.track,track);
  assert.equal(book.other,other);
  B.apply(book,brush({target:'both',formula:'noise/2'}));
  assert.equal(book.other,track);
  assert.equal(book.track.frames.length,3);
  const restored=T.restore(file(book));
  assert.deepEqual(copy(T.step(restored)),copy(T.step(book)));
  T.swap(restored);
  assert.deepEqual(file(restored).track,before.track);
});

test('portable recipes are validated before use and malformed saved patches cannot partially apply',()=>{
  const book=fresh(),opts=brush({formula:'(d+noise)/5'});
  const packed=B.pack(opts);
  assert.deepEqual(copy(B.unpack(copy(packed))),opts);
  for(const changes of [{version:'old'},{key:'tick'},{target:'ab'},{scope:'free'},{mask:2},{formula:'fetch()'},
    {mask:'1'.repeat(513)},{formula:'env+'},{id:-1},{radius:1.1},{unknown:true}]){
    assert.throws(()=>B.unpack({...packed,...changes}));
  }
  T.step(book);
  const before=file(book);
  const patch={type:'patch',key:'grass',a:[[1,.5]],b:[[1,.7]]};
  for(const change of [{a:[],b:[]},{b:[[2,.1],[2,.2]]},{a:[[-1,1]]},{b:[[25,0]]},{a:[[1,1,1]]},
    {b:[[0,-1]]},{a:[[1,2]]},{b:[[1,'0']]},{a:{id:1}},{b:null},{key:'bad'},{extra:true}]){
    const input={...patch,...change},bad=file(book);
    assert.throws(()=>T.edit(book,input));
    bad.track.steps[0].push(input);
    assert.throws(()=>T.restore(bad));
    assert.deepEqual(file(book),before);
  }
  T.edit(book,patch);
  patch.a[0][1]=1;
  assert.equal(T.now(T.restore(file(book))).a.grass[1],.5);
});

test('a joint intervention at the rolling origin survives export and continued evolution',()=>{
  const book=fresh('sphere');
  T.step(book);
  B.apply(book,brush({target:'both',key:'height',formula:'.4+.1*sin(8*y)+.2*noise'}));
  for(let i=0;i<T.limit-1;i++)T.step(book);
  B.apply(book,brush({key:'food',formula:'(n+env)/2'}));
  const saved=file(book);
  assert.equal(saved.track.a.tick,1);
  const other=T.restore(saved);
  assert.deepEqual(copy(T.now(other)),copy(T.now(book)));
  assert.deepEqual(copy(T.step(other)),copy(T.step(book)));
});

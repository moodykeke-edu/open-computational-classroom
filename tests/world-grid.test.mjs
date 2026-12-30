import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {make,random}=runInNewContext(read('world-grid.js')+'\nWorldGrid');
const kinds=['square','hex','voronoi'];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);
const turn=([x,y],[u,v],[p,q])=>(u-x)*(q-y)-(v-y)*(p-x);

test('the seeded sequence reproduces the unit-scale knots of the noise experiment',()=>{
  const model=read('noise-lab.html').match(/<script id="noise-model">([\s\S]*?)<\/script>/)[1];
  const noise=runInNewContext(model+'\nNoise');
  for(const seed of [0,2026,999999]){
    const next=random(seed),heights=noise.field(seed,1);
    for(let i=0;i<heights.length;i++){
      const v=next();
      assert.ok(v>=0&&v<1);
      assert.equal(v,heights[i]);
      if(i%noise.cols===noise.cols-1)next();
    }
  }
  assert.notEqual(random(5)(),random(6)());
});

test('seeded grids are repeatable and only the irregular layout varies with seed',()=>{
  for(const kind of kinds){
    const initial=make(kind,7,100);
    assert.deepEqual(initial,make(kind,7,100));
    const changed=make(kind,7,101);
    if(kind==='voronoi')assert.notDeepEqual(initial,changed);
    else assert.deepEqual(initial,changed);
  }
  for(const kind of [undefined,'hexagon',null,{}])assert.throws(()=>make(kind,7,0),/Invalid grid/);
  for(const size of [4,24,5.1,'7',NaN,Infinity])assert.throws(()=>make('square',size,0),/Invalid grid/);
  for(const seed of [-1,1000000,0.5,'1',null,NaN])assert.throws(()=>make('hex',7,seed),/Invalid grid/);
});

for(const kind of kinds)test(kind+' forms a connected, positively oriented tiling with reciprocal edges',()=>{
  for(const [size,seed] of [[5,0],[12,2026],[17,976198],[23,999999]]){
    const {cells,width,height}=make(kind,size,seed);
    assert.equal(cells.length,size**2);
    const vertices=new Set();
    let area=0,outer=0,inner=0;
    for(const [id,{id:index,x,y,points,edges,neighbors}] of cells.entries()){
      assert.equal(index,id);
      const n=points.length;
      assert.ok(n>=3);
      assert.equal(edges.length,n);
      assert.deepEqual(neighbors,edges.filter(v=>v!==-1));
      assert.equal(new Set(neighbors).size,neighbors.length);
      assert.ok(!neighbors.includes(id));
      if(kind==='hex'){
        assert.equal(n,6);
        near(x,id%size+.5+.5*(Math.floor(id/size)%2));
        near(y,1/Math.sqrt(3)+Math.floor(id/size)*Math.sqrt(3)/2);
      }else{
        assert.equal(Math.floor(x),id%size);
        assert.equal(Math.floor(y),Math.floor(id/size));
        if(kind==='square')assert.equal(n,4);
      }
      let signed=0;
      for(const [k,a] of points.entries()){
        const b=points[(k+1)%n],c=points[(k+2)%n];
        vertices.add(String(a));
        assert.ok(a[0]>=0&&a[0]<=width&&a[1]>=0&&a[1]<=height);
        assert.ok(turn(a,b,c)>0&&turn(a,b,[x,y])>0);
        const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
        assert.ok(length>0);
        if(kind!=='voronoi')near(length,kind==='hex'?1/Math.sqrt(3):1);
        signed+=a[0]*b[1]-b[0]*a[1];
        if(edges[k]===-1){
          outer++;
          if(kind!=='hex')assert.ok([0,1].some(axis=>a[axis]===b[axis]&&(a[axis]===0||a[axis]===size)));
          continue;
        }
        inner++;
        const other=cells[edges[k]],j=other.edges.indexOf(id);
        assert.ok(j>=0);
        assert.deepEqual(other.points[j],b);
        assert.deepEqual(other.points[(j+1)%other.points.length],a);
        if(kind!=='voronoi')near(Math.hypot(x-other.x,y-other.y),1);
      }
      assert.ok(signed>0);
      area+=signed/2;
    }
    near(area,size**2*(kind==='hex'?Math.sqrt(3)/2:1));
    assert.equal(vertices.size-(inner/2+outer)+cells.length,1);
    if(kind!=='voronoi')assert.equal(outer,kind==='hex'?8*size-2:4*size);
    const visited=new Set([0]);
    for(const id of visited)for(const next of cells[id].neighbors)visited.add(next);
    assert.equal(visited.size,cells.length);
  }
});

test('Voronoi corners are no closer to any other site, including sites outside the Moore neighborhood',()=>{
  for(const size of [5,17,23]){
    const {cells}=make('voronoi',size,976198);
    if(size===17)assert.ok(cells[17].neighbors.includes(51));
    for(const cell of cells)for(const [x,y] of cell.points){
      const own=(x-cell.x)**2+(y-cell.y)**2;
      for(const site of cells)assert.ok(own<=(x-site.x)**2+(y-site.y)**2+1e-10);
    }
  }
});

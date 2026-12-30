import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {WorldGrid:Grid,WorldSpace:{make,project}}=runInNewContext(
  read('world-grid.js')+'\n'+read('world-space.js')+'\n({WorldGrid,WorldSpace})');
const planes=['square','hex','voronoi'];
const kinds=[...planes,'sphere','volume'];
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' ≠ '+y);
const unit=x=>assert.ok(x>=0&&x<=1,String(x));
const area=points=>points.reduce((sum,[x,y],i)=>{
  const [a,b]=points[(i+1)%points.length];
  return sum+x*b-y*a;
},0)/2;

for(const kind of kinds)test(kind+' exposes normalized coordinates and a reciprocal connected graph',()=>{
  for(const [size,seed] of [[5,0],[12,17],[23,999999]]){
    const space=make(kind,size,seed),{cells}=space,seen=new Set([0]);
    for(const id of seen){
      const cell=cells[id];
      assert.equal(cell.id,id);
      for(const v of [cell.x,cell.y,cell.z])unit(v);
      assert.equal(new Set(cell.neighbors).size,cell.neighbors.length);
      for(const other of cell.neighbors){
        assert.notEqual(other,id);
        assert.ok(cells[other].neighbors.includes(id));
        seen.add(other);
      }
    }
    assert.equal(seen.size,cells.length);
    if(planes.includes(kind)){
      const grid=Grid.make(kind,size,seed);
      assert.equal(cells.length,size*size);
      for(const {id,neighbors,x,y,z} of cells){
        assert.deepEqual(neighbors,grid.cells[id].neighbors);
        near(x*grid.width,grid.cells[id].x);
        near(y*grid.height,grid.cells[id].y);
        assert.equal(z,0);
      }
    }
  }
});

test('a single closed sphere crosses the meridian and each pole without boundary edges',()=>{
  for(const size of [5,12,23]){
    const {cells,shell:{vertices,faces}}=make('sphere',size,4),cols=size*2;
    assert.equal(faces.length,cells.length);
    assert.equal(cells.length,cols*(size-2)+2);
    assert.equal(cells[0].neighbors.length,cols);
    assert.equal(cells.at(-1).neighbors.length,cols);
    assert.equal(cells[0].y,0);
    assert.equal(cells.at(-1).y,1);
    for(let first=1;first<cells.length-1;first+=cols)assert.ok(cells[first].neighbors.includes(first+cols-1));
    const edges=new Set();
    for(const [id,face] of faces.entries()){
      const {x,y,z,neighbors}=cells[id];
      near(Math.hypot(x-.5,y-.5,z-.5),.5);
      for(const [i,a] of face.entries()){
        const b=face[(i+1)%face.length],other=faces[neighbors[i]];
        const j=other.indexOf(b);
        assert.ok(j>=0);
        assert.equal(other[(j+1)%other.length],a);
        edges.add([Math.min(a,b),Math.max(a,b)].join(','));
      }
    }
    assert.equal(vertices.length-edges.size+faces.length,2);
  }
});

test('the visible hemisphere follows the camera and shared corners remain shared in relief',()=>{
  const globe=make('sphere',12,3),heights=globe.cells.map(Grid.random(9));
  for(const yaw of [0,Math.PI/2,Math.PI]){
    const front=project(globe,yaw,0,heights,0);
    const ids=new Set(front.map(f=>f.id));
    for(const {id,x,z} of globe.cells){
      const distance=(z-.5)*Math.cos(yaw)-(x-.5)*Math.sin(yaw);
      assert.equal(ids.has(id),distance>1e-9);
    }
  }
  for(const pole of [-1,1]){
    const faces=project(globe,0,pole*Math.PI/2,heights,0);
    assert.equal(faces.at(-1).id,pole===1?globe.cells.length-1:0);
    assert.ok(!faces.some(f=>f.id===(pole===1?0:globe.cells.length-1)));
  }
  const corners=new Map();
  for(const {id,points} of project(globe,.4,.7,heights,1)){
    for(const [i,p] of points.entries()){
      const key=globe.shell.faces[id][i];
      if(corners.has(key))assert.deepEqual(p,corners.get(key));
      corners.set(key,p);
    }
  }
});

test('volume adds true vertical neighbors and a slice changes visibility only',()=>{
  for(const [size,layers] of [[5,3],[12,4],[18,5]]){
    const space=make('volume',size,21),stride=size**2,{cells}=space;
    assert.equal(space.layers,layers);
    assert.equal(cells.length,stride*layers);
    const snapshot=make('volume',size,21),heights=cells.map(()=>.2);
    for(const {id,neighbors,layer,z} of cells){
      near(z,layer/(layers-1));
      assert.equal(neighbors.includes(id-stride),layer>0);
      assert.equal(neighbors.includes(id+stride),layer<layers-1);
      assert.ok(neighbors.every(i=>[1,size,stride].includes(Math.abs(i-id))));
    }
    assert.equal(cells[stride+size+1].neighbors.length,6);
    const all=project(space,0,0,heights,.5,-1);
    assert.equal(all.length,cells.length);
    for(const [i,face] of all.entries())assert.equal(i,face.id);
    for(let layer=0;layer<layers;layer++){
      const slice=project(space,.6,.8,heights,.5,layer);
      assert.equal(slice.length,stride);
      assert.ok(slice.every(f=>cells[f.id].layer===layer));
    }
    assert.deepEqual(space,snapshot);
  }
});

test('projected faces have finite vertices, positive winding and increasing depth',()=>{
  for(const kind of kinds){
    const space=make(kind,13,671),heights=space.cells.map(Grid.random(1));
    for(const [yaw,pitch,relief] of [[0,0,0],[.1,.4,1],[2,.8,.8]]){
      const list=project(space,yaw,pitch,heights,relief);
      assert.equal(new Set(list.map(f=>f.id)).size,list.length);
      assert.ok(list.length);
      let last=0;
      for(const {x,y,depth,points,drop} of list){
        unit(depth);
        assert.ok(depth>=last);
        last=depth;
        assert.ok([x,y,drop,...points.flat()].every(Number.isFinite));
        assert.ok(area(points)>0);
      }
    }
  }
});

test('tilting a planar grid lifts the column tops without shifting their bases',()=>{
  for(const kind of planes){
    const space=make(kind,7,193),heights=space.cells.map(Grid.random(65));
    const floor=project(space,.63,.84,heights,0),peaks=project(space,.63,.84,heights,1);
    for(const [i,face] of floor.entries()){
      const raised=peaks[i];
      assert.equal(raised.id,face.id);
      near(raised.y+raised.drop,face.y+face.drop);
      assert.ok(raised.y<face.y);
      for(const [j,[x,y]] of raised.points.entries()){
        near(x,face.points[j][0]);
        near(y+raised.drop,face.points[j][1]+face.drop);
      }
    }
  }
});

test('invalid spaces, malformed elevations and out-of-bounds slices are rejected',()=>{
  for(const k of kinds){
    for(const [size,seed] of [[4,1],[24,4],[8.1,12],[12,-1],[6,1e6],[7,NaN]])assert.throws(()=>make(k,size,seed));
    const space=make(k,5,1),h=space.cells.map(()=>.5);
    for(const args of [[NaN,0,h,0],[0,Infinity,h,0],[0,0,[],1],[0,0,h,-1],[0,0,h,1,space.layers],
      [0,0,h,.5,-2],[0,0,h,1,.5]])assert.throws(()=>project(space,...args));
    for(const bad of [-1,1.1,NaN,Infinity,'0'])assert.throws(()=>project(space,0,0,[bad,...h.slice(1)],1));
  }
  assert.throws(()=>make('torus',7,12));
});

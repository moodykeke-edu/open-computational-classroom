"use strict";

const WorldSpace=(()=>{
  /** @typedef {"square"|"hex"|"voronoi"|"sphere"|"volume"} Kind */
  /** @typedef {[number,number]} Point */
  /** @typedef {[number,number,number]} Vector */
  /** @typedef {{id:number,x:number,y:number,z:number,layer:number,neighbors:number[]}} Cell */
  /** @typedef {{vertices:Vector[],faces:number[][],touching:number[][]}} Shell */
  /** @typedef {{size:number,seed:number,cells:Cell[],layers:number}&(
   * {kind:"sphere",shell:Shell}|{kind:Exclude<Kind,"sphere">,grid:ReturnType<typeof WorldGrid.make>})} Space */
  /** @typedef {{id:number,x:number,y:number,depth:number,points:Point[],drop:number}} Face */

  /** @param {number} size @param {number} seed @returns {Space} */
  function sphere(size,seed){
    if(!Number.isInteger(size)||size<5||size>23||!Number.isInteger(seed)||seed<0||seed>999999)
      throw new RangeError("Invalid grid parameters");
    const cols=size*2,step=Math.PI/size,rows=size-2,south=rows*cols+1;
    /** @type {Cell[]} */
    const cells=[{id:0,x:.5,y:0,z:.5,layer:0,neighbors:[]}];
    /** @type {Vector[]} */
    const vertices=[];
    /** @type {number[][]} */
    const faces=[[]];
    /** @param {number} row @param {number} col @returns {Vector} */
    function position(row,col){
      const radius=Math.sin(row*step);
      return [radius*Math.sin(col*step),-Math.cos(row*step),radius*Math.cos(col*step)];
    }
    for(let row=0;row<=rows;row++)for(let col=0;col<cols;col++){
      vertices.push(position(row+1,col));
      if(row===rows)continue;
      const a=row*cols+col,b=row*cols+(col+1)%cols,id=a+1;
      const [x,y,z]=position(row+1.5,col+.5);
      cells.push({id,x:(x+1)/2,y:(y+1)/2,z:(z+1)/2,layer:0,
        neighbors:[row?id-cols:0,b+1,row===rows-1?south:id+cols,row*cols+(col+cols-1)%cols+1]});
      faces.push([a,b,b+cols,a+cols]);
    }
    // One cap per pole closes the shell; no coincident polar vertices or zero-length edges.
    const ring=Array.from({length:cols},(_,i)=>i);
    faces[0]=ring.slice().reverse();
    faces.push(ring.map(i=>i+rows*cols));
    cells[0].neighbors=faces[0].map(i=>(i+cols-1)%cols+1);
    cells.push({id:south,x:.5,y:1,z:.5,layer:0,neighbors:ring.map(i=>south-cols+i)});
    const touching=vertices.map(()=>/** @type {number[]} */([]));
    faces.forEach((face,id)=>face.forEach(i=>touching[i].push(id)));
    return {kind:"sphere",size,seed,cells,layers:1,shell:{vertices,faces,touching}};
  }

  /** @param {Kind} kind @param {number} size @param {number} seed @returns {Space} */
  function make(kind,size,seed){
    if(kind==="sphere")return sphere(size,seed);
    const grid=WorldGrid.make(kind==="volume"?"square":kind,size,seed);
    const layers=kind==="volume"?(size<12?3:size<18?4:5):1,stride=grid.cells.length;
    /** @type {Cell[]} */
    const cells=[];
    for(let layer=0;layer<layers;layer++)for(const site of grid.cells){
      const start=layer*stride,id=start+site.id,neighbors=site.neighbors.map(i=>i+start);
      if(layer>0)neighbors.push(id-stride);
      if(layer<layers-1)neighbors.push(id+stride);
      cells.push({id,x:site.x/grid.width,y:site.y/grid.height,z:layer/Math.max(1,layers-1),layer,neighbors});
    }
    return {kind,size,seed,cells,layers,grid};
  }

  /** @param {Space} space @param {number} yaw @param {number} pitch @param {ArrayLike<number>} heights
   * @param {number} relief @param {number} [slice] @returns {Face[]} */
  function project(space,yaw,pitch,heights,relief,slice=-1){
    if(!Number.isFinite(yaw)||!Number.isFinite(pitch)||!Number.isFinite(relief)||relief<0||relief>1||
       !Number.isInteger(slice)||slice< -1||slice>=space.layers||heights.length!==space.cells.length)
      throw new RangeError("Invalid projection");
    for(let i=0;i<heights.length;i++)if(!Number.isFinite(heights[i])||heights[i]<0||heights[i]>1)
      throw new RangeError("Invalid elevation");
    const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(pitch),st=Math.sin(pitch);
    /** @type {Face[]} */
    const result=[];
    if(space.kind==="sphere"){
      const {vertices,faces,touching}=space.shell,r=space.size/Math.PI;
      // Adjacent cells displace the same corner. Keep each cap in one plane at the poles.
      const rotated=vertices.map((v,i)=>{
        const ids=touching[i];
        const h=ids.length===3?heights[ids[0]===0?0:faces.length-1]:
          ids.reduce((sum,id)=>sum+heights[id],0)/ids.length;
        const m=r+.32*relief*h,z=c*v[2]-s*v[0];
        return [m*(c*v[0]+s*v[2]),m*(ct*v[1]-st*z),m*(st*v[1]+ct*z)];
      });
      for(const [id,face] of faces.entries()){
        let x=0,y=0,z=0,area=0,previous=rotated[face[face.length-1]];
        /** @type {Point[]} */
        const points=[];
        for(const index of face){
          const p=rotated[index];
          x+=p[0];y+=p[1];z+=p[2];
          area+=previous[0]*p[1]-previous[1]*p[0];
          previous=p;points.push([p[0],p[1]]);
        }
        if(area<=1e-10)continue;
        const n=face.length;
        result.push({id,points,x:x/n,y:y/n,depth:.5+.5*z/(n*(r+.32*relief)),drop:0});
      }
    }else{
      const {width,height,cells}=space.grid,stack=space.layers>1&&slice===-1;
      const rise=stack?(space.layers-1)*1.4:0;
      const span=(Math.abs(s)*width+Math.abs(c)*height)*Math.abs(st)+rise*Math.abs(ct);
      for(const cell of space.cells){
        if(slice!==-1&&slice!==cell.layer)continue;
        const site=cells[cell.id%cells.length],u=site.x-width/2,v=site.y-height/2,d=s*u+c*v;
        const base=stack?cell.layer*1.4-rise/2:0;
        const drop=(.14+heights[cell.id]*relief*(stack ? .71 : 1.35))*st;
        /** @type {Point[]} */
        const points=site.points.map(([x,y])=>{
          const a=x-width/2,b=y-height/2;
          return [c*a-s*b,(s*a+c*b)*ct-base*st-drop];
        });
        // Sort on the footprint so a tall distant column cannot paint over a nearer one.
        result.push({id:cell.id,points,x:c*u-s*v,y:d*ct-base*st-drop,
          depth:span ? .5+(d*st+base*ct)/span : .5,drop});
      }
    }
    return result.sort((a,b)=>a.depth-b.depth||a.id-b.id);
  }
  return {make,project};
})();

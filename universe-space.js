"use strict";

function createUniverseSpace(){
  /** @typedef {[number,number,number]} Vec3 */
  /** @typedef {{level:number,count:number,faceCount:number,edgeCount:number,
   * x:Float32Array,y:Float32Array,z:Float32Array,lat:Float32Array,lon:Float32Array,
   * uCoord:Float32Array,vCoord:Float32Array,
   * deg:Uint8Array,adj:Int32Array,
   * dualX:Float32Array,dualY:Float32Array,dualZ:Float32Array,
   * dualOwners:Int32Array,dualPoly:number[][]}} Icosphere */
  /** @typedef {{id:number,points:[number,number][],cx:number,cy:number,cz:number,
   * nx:number,ny:number,nz:number,deg:number}} ProjectedCell */

  const levels=[1,2,3,4];
  const cache=new Map();

  /** @param {number} x @param {number} y @param {number} z @returns {Vec3} */
  function norm3(x,y,z){
    const m=Math.hypot(x,y,z)||1;
    return [x/m,y/m,z/m];
  }

  /** @param {number} level @returns {Icosphere} */
  function icosphere(level=3){
    if(!Number.isInteger(level)||level<1||level>4)throw new RangeError("Icosphere level 1..4");
    if(cache.has(level))return cache.get(level);
    const phi=(1+Math.sqrt(5))/2;
    /** @type {Vec3[]} */
    const verts=[
      [-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],
      [0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],
      [phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]
    ].map(([x,y,z])=>norm3(x,y,z));
    /** @type {[number,number,number][]} */
    let faces=[
      [0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
      [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
      [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
      [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]
    ];

    for(let s=0;s<level;s++){
      const midCache=new Map();
      /** @param {number} a @param {number} b */
      const mid=(a,b)=>{
        const lo=a<b?a:b,hi=a<b?b:a,key=lo*65536+hi;
        if(midCache.has(key))return midCache.get(key);
        const p=verts[lo],q=verts[hi];
        const idx=verts.length;
        verts.push(norm3(p[0]+q[0],p[1]+q[1],p[2]+q[2]));
        midCache.set(key,idx);
        return idx;
      };
      /** @type {[number,number,number][]} */
      const next=[];
      for(const [a,b,c] of faces){
        const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
        next.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);
      }
      faces=next;
    }

    const V=verts.length,F=faces.length;
    const x=new Float32Array(V),y=new Float32Array(V),z=new Float32Array(V);
    const lat=new Float32Array(V),lon=new Float32Array(V);
    const uCoord=new Float32Array(V),vCoord=new Float32Array(V);
    for(let i=0;i<V;i++){
      const [px,py,pz]=verts[i];
      x[i]=px;y[i]=py;z[i]=pz;
      const la=Math.asin(Math.max(-1,Math.min(1,py)));
      const lo=Math.atan2(px,pz);
      lat[i]=la;lon[i]=lo;
      uCoord[i]=lo/(Math.PI*2)+.5;
      vCoord[i]=.5-la/Math.PI;
    }

    // Build dual vertices (unit centroids of primal triangles) and primal adjacency
    const dualX=new Float32Array(F),dualY=new Float32Array(F),dualZ=new Float32Array(F);
    const dualOwners=new Int32Array(F*3);
    /** @type {Set<number>[]} */
    const nbrSets=Array.from({length:V},()=>new Set());
    /** @type {number[][]} */
    const incidentFaces=Array.from({length:V},()=>[]);
    const edgeSet=new Set();

    for(let f=0;f<F;f++){
      const [a,b,c]=faces[f];
      const [cx,cy,cz]=norm3(x[a]+x[b]+x[c],y[a]+y[b]+y[c],z[a]+z[b]+z[c]);
      dualX[f]=cx;dualY[f]=cy;dualZ[f]=cz;
      dualOwners[f*3]=a;dualOwners[f*3+1]=b;dualOwners[f*3+2]=c;
      incidentFaces[a].push(f);incidentFaces[b].push(f);incidentFaces[c].push(f);
      nbrSets[a].add(b);nbrSets[a].add(c);
      nbrSets[b].add(a);nbrSets[b].add(c);
      nbrSets[c].add(a);nbrSets[c].add(b);
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const lo=u<v?u:v,hi=u<v?v:u;
        edgeSet.add(lo*65536+hi);
      }
    }

    const deg=new Uint8Array(V);
    const adj=new Int32Array(V*6).fill(-1);
    /** @type {number[][]} */
    const dualPoly=new Array(V);

    for(let i=0;i<V;i++){
      const nx=x[i],ny=y[i],nz=z[i];
      // Orthonormal tangent basis (t1, t2) with t1 x t2 = n
      const ref=Math.abs(ny)<.9?[0,1,0]:[1,0,0];
      const t1=norm3(ref[1]*nz-ref[2]*ny,ref[2]*nx-ref[0]*nz,ref[0]*ny-ref[1]*nx);
      const t2=norm3(ny*t1[2]-nz*t1[1],nz*t1[0]-nx*t1[2],nx*t1[1]-ny*t1[0]);
      const angleOf=(px,py,pz)=>{
        const dx=px-nx,dy=py-ny,dz=pz-nz;
        return Math.atan2(dx*t2[0]+dy*t2[1]+dz*t2[2],dx*t1[0]+dy*t1[1]+dz*t1[2]);
      };
      const sortedNbrs=[...nbrSets[i]].sort((a,b)=>angleOf(x[a],y[a],z[a])-angleOf(x[b],y[b],z[b]));
      deg[i]=sortedNbrs.length;
      for(let k=0;k<sortedNbrs.length;k++)adj[i*6+k]=sortedNbrs[k];
      dualPoly[i]=incidentFaces[i].slice().sort(
        (a,b)=>angleOf(dualX[a],dualY[a],dualZ[a])-angleOf(dualX[b],dualY[b],dualZ[b])
      );
    }

    const mesh={
      level,count:V,faceCount:F,edgeCount:edgeSet.size,
      x,y,z,lat,lon,uCoord,vCoord,deg,adj,
      dualX,dualY,dualZ,dualOwners,dualPoly
    };
    cache.set(level,mesh);
    return mesh;
  }

  /** Project visible dual cells of an icosphere into 2D screen space (radius around center).
   * @param {Icosphere} mesh @param {number} yaw @param {number} pitch
   * @param {ArrayLike<number>|null} heights @param {number} relief @param {number} radius @param {number} cx @param {number} cy
   * @returns {ProjectedCell[]} */
  function project(mesh,yaw,pitch,heights,relief,radius,cx,cy){
    const {count:V,faceCount:F,x,y,z,deg,dualX,dualY,dualZ,dualOwners,dualPoly}=mesh;
    const cyaw=Math.cos(yaw),syaw=Math.sin(yaw);
    const cp=Math.cos(pitch),sp=Math.sin(pitch);
    const px=new Float32Array(F),py=new Float32Array(F);
    for(let f=0;f<F;f++){
      let h=0;
      if(heights&&relief>0){
        const o=f*3;
        h=(heights[dualOwners[o]]+heights[dualOwners[o+1]]+heights[dualOwners[o+2]])/3;
      }
      const scale=radius*(1+relief*h);
      const vx=dualX[f],vy=dualY[f],vz=dualZ[f];
      const rx=cyaw*vx+syaw*vz;
      const rz=-syaw*vx+cyaw*vz;
      const ry=cp*vy-sp*rz;
      px[f]=cx+rx*scale;
      py[f]=cy-ry*scale;
    }

    /** @type {ProjectedCell[]} */
    const out=[];
    for(let i=0;i<V;i++){
      const vx=x[i],vy=y[i],vz=z[i];
      const rx=cyaw*vx+syaw*vz;
      const rz0=-syaw*vx+cyaw*vz;
      const ry=cp*vy-sp*rz0;
      const rz=sp*vy+cp*rz0;
      if(rz<-.12)continue;
      const poly=dualPoly[i];
      /** @type {[number,number][]} */
      const pts=new Array(poly.length);
      let area2=0,prevIdx=poly[poly.length-1];
      let sx=0,sy=0;
      for(let k=0;k<poly.length;k++){
        const idx=poly[k],ax=px[idx],ay=py[idx];
        pts[k]=[ax,ay];sx+=ax;sy+=ay;
        area2+=px[prevIdx]*ay-py[prevIdx]*ax;
        prevIdx=idx;
      }
      // World CCW around +z maps to screen CCW (+y down), giving negative shoelace area2 for front faces.
      if(area2>=-.1)continue;
      out.push({
        id:i,points:pts,cx:sx/poly.length,cy:sy/poly.length,cz:rz,
        nx:rx,ny:ry,nz:rz,deg:deg[i]
      });
    }
    return out.sort((a,b)=>a.cz-b.cz||a.id-b.id);
  }

  /** Hit-test projected cells from front to back.
   * @param {ProjectedCell[]} projected @param {number} x @param {number} y @returns {number} */
  function pick(projected,x,y){
    for(let i=projected.length-1;i>=0;i--){
      const pts=projected[i].points;
      let inside=false;
      for(let a=0,b=pts.length-1;a<pts.length;b=a++){
        const [xi,yi]=pts[a],[xj,yj]=pts[b];
        if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/((yj-yi)||1e-12)+xi))inside=!inside;
      }
      if(inside)return projected[i].id;
    }
    return -1;
  }

  /** Collect cell IDs within geodesic hop radius `hops` from `seedId`.
   * @param {Icosphere} mesh @param {number} seedId @param {number} hops @returns {number[]} */
  function neighborhood(mesh,seedId,hops){
    if(seedId<0||seedId>=mesh.count)return [];
    const seen=new Set([seedId]);
    let frontier=[seedId];
    for(let step=0;step<hops;step++){
      const next=[];
      for(const id of frontier){
        const d=mesh.deg[id],base=id*6;
        for(let k=0;k<d;k++){
          const nb=mesh.adj[base+k];
          if(!seen.has(nb)){seen.add(nb);next.push(nb);}
        }
      }
      frontier=next;
    }
    return [...seen];
  }

  /** Project a 3D vector onto the tangent plane of unit sphere point (px, py, pz).
   * @param {number} px @param {number} py @param {number} pz
   * @param {number} vx @param {number} vy @param {number} vz
   * @returns {Vec3} */
  function projectTangent(px,py,pz,vx,vy,vz){
    const dot=px*vx+py*vy+pz*vz;
    return [vx-dot*px,vy-dot*py,vz-dot*pz];
  }

  /** Advance position along the unit sphere and parallel-transport velocity (zero polar singularity).
   * @param {number} px @param {number} py @param {number} pz
   * @param {number} vx @param {number} vy @param {number} vz @param {number} dt */
  function stepGeodesic(px,py,pz,vx,vy,vz,dt){
    const [nx,ny,nz]=norm3(px+vx*dt,py+vy*dt,pz+vz*dt);
    const [tx,ty,tz]=projectTangent(nx,ny,nz,vx,vy,vz);
    return {x:nx,y:ny,z:nz,vx:tx,vy:ty,vz:tz};
  }

  /** O(1) greedy adjacency cell lookup on the icosphere (pass hintId=-1 for exact initial scan).
   * @param {Icosphere} mesh @param {number} hintId @param {number} px @param {number} py @param {number} pz */
  function nearestCell(mesh,hintId,px,py,pz){
    const {count,x,y,z,deg,adj}=mesh;
    if(hintId<0||hintId>=count){
      let best=0,bestDot=-Infinity;
      for(let i=0;i<count;i++){
        const d=x[i]*px+y[i]*py+z[i]*pz;
        if(d>bestDot){bestDot=d;best=i;}
      }
      return best;
    }
    let cur=hintId,bestDot=x[cur]*px+y[cur]*py+z[cur]*pz;
    for(let hop=0;hop<6;hop++){
      const d=deg[cur],base=cur*6;
      let next=cur;
      for(let k=0;k<d;k++){
        const nb=adj[base+k];
        const dot=x[nb]*px+y[nb]*py+z[nb]*pz;
        if(dot>bestDot){bestDot=dot;next=nb;}
      }
      if(next===cur)break;
      cur=next;
    }
    return cur;
  }

  return {levels,icosphere,project,pick,neighborhood,projectTangent,stepGeodesic,nearestCell};
}
const UniverseSpace=createUniverseSpace();
if(typeof window!=="undefined")Object.assign(window,{UniverseSpace});

"use strict";

const WorldGrid=(()=>{
  /** @typedef {[number,number]} Point */
  /** @typedef {{id:number,x:number,y:number,points:Point[],edges:number[],neighbors:number[]}} Cell */

  /** @param {number} seed */
  function random(seed){
    let state=seed>>>0;
    return ()=>{
      state=(state+0x6D2B79F5)>>>0;
      let t=Math.imul(state^(state>>>15),state|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }

  /** @param {Point[]} points @param {Cell} site @param {Cell} other */
  function clip(points,site,other){
    const dx=other.x-site.x,dy=other.y-site.y;
    const mx=(site.x+other.x)/2,my=(site.y+other.y)/2;
    /** @type {Point[]} */
    const result=[];
    let a=points[points.length-1],da=(a[0]-mx)*dx+(a[1]-my)*dy;
    for(const b of points){
      const db=(b[0]-mx)*dx+(b[1]-my)*dy;
      if((da>0)!==(db>0)){
        const t=da/(da-db);
        result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
      if(db<=0)result.push(b);
      a=b;da=db;
    }
    return result;
  }

  /** @param {Cell[]} cells @param {number} size */
  function voronoi(cells,size){
    // Adjacent polygons can reach the same corner by different clipping orders.
    const eps=1e-9;
    /** @type {Map<number,Point[]>} */
    const columns=new Map();
    /** @param {Point} p */
    function corner(p){
      const key=Math.floor(p[0]/eps);
      for(let i=key-1;i<=key+1;i++){
        const column=columns.get(i);
        if(column)for(const q of column){
          if(Math.abs(q[0]-p[0])<eps&&Math.abs(q[1]-p[1])<eps)return q;
        }
      }
      const column=columns.get(key);
      if(column)column.push(p);
      else columns.set(key,[p]);
      return p;
    }
    for(const site of cells){
      const col=site.id%size,row=Math.floor(site.id/size);
      /** @type {Point[]} */
      let points=[[0,0],[size,0],[size,size],[0,size]];
      // Each point is within 0.8√2 of its local site. Sites three rows or
      // columns apart are at least 2.4 apart, so cannot share a nearest point.
      for(let y=Math.max(0,row-2);y<=Math.min(size-1,row+2);y++){
        for(let x=Math.max(0,col-2);x<=Math.min(size-1,col+2);x++){
          const other=cells[y*size+x];
          if(site!==other)points=clip(points,site,other);
        }
      }
      const ring=points.map(corner);
      site.points=ring.filter((p,i)=>p!==ring[(i+1)%ring.length]);
    }
  }

  /** @param {Cell[]} cells */
  function connect(cells){
    /** @type {Map<string,[Cell,number]>} */
    const pending=new Map();
    for(const cell of cells){
      const {points,edges}=cell;
      for(let k=0;k<points.length;k++){
        const a=points[k],b=points[(k+1)%points.length];
        const reverse=b+";"+a,pair=pending.get(reverse);
        if(pair){
          const [other,index]=pair;
          other.edges[index]=cell.id;
          edges[k]=other.id;
          pending.delete(reverse);
        }else{
          pending.set(a+";"+b,[cell,k]);
          edges[k]=-1;
        }
      }
    }
    for(const cell of cells)cell.neighbors=cell.edges.filter(id=>id!==-1);
  }

  /** @param {"square"|"hex"|"voronoi"} kind @param {number} size @param {number} seed */
  function make(kind,size,seed){
    if(!["square","hex","voronoi"].includes(kind)||!Number.isInteger(size)||size<5||size>23||
      !Number.isInteger(seed)||seed<0||seed>999999)throw new RangeError("Invalid grid parameters");
    const next=random(seed),unit=1/(2*Math.sqrt(3));
    /** @type {Cell[]} */
    const cells=[];
    for(let row=0;row<size;row++)for(let col=0;col<size;col++){
      /** @type {Cell} */
      const cell={id:cells.length,x:col+.5,y:row+.5,points:[],edges:[],neighbors:[]};
      if(kind==="square"){
        cell.points=[[col,row],[col+1,row],[col+1,row+1],[col,row+1]];
      }else if(kind==="hex"){
        // Integer offsets keep the endpoints of shared edges exactly equal.
        const x=cell.x+(row%2)/2,y=row*3+2;
        cell.x=x;
        cell.y=y*unit;
        cell.points=[[x,(y-2)*unit],[x+.5,(y-1)*unit],[x+.5,(y+1)*unit],
          [x,(y+2)*unit],[x-.5,(y+1)*unit],[x-.5,(y-1)*unit]];
      }else{
        cell.x+=(next()-.5)*.6;
        cell.y+=(next()-.5)*.6;
      }
      cells.push(cell);
    }
    if(kind==="voronoi")voronoi(cells,size);
    connect(cells);
    return {cells,width:kind==="hex"?size+.5:size,height:kind==="hex"?(size*3+1)*unit:size};
  }
  return {make,random};
})();

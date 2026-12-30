"use strict";

const UniverseBridge=(()=>{
  const VERSION="occ-bridge-1";
  const STORAGE_KEY="occ-bridge-pending";
  const MAX_CELLS=4096;
  const BIO_TOPOS=["square","hex","voronoi","sphere","volume"];
  const UNI_TOPOS=["grid","icosphere","voxel"];
  const VALID_TOPOS=[...BIO_TOPOS,...UNI_TOPOS];

  /** @typedef {"biosphere"|"universe"|"world"} Origin */
  /** @typedef {"nearest"|"idw"} ResampleMode */
  /** @typedef {{version:string,from:Origin,sourceTopology:string,sourceSize:number,sourceModel?:string,
   * tick:number,seed:number,mapping:string,
   * channels:{u:number[],v:number[],w:number[],s:number[]},
   * coords:{x:number[],y:number[],z:number[]},
   * means:[number,number,number,number],resampled:boolean,originalMeans?:number[],sourceLabels?:string[][]}} Envelope */

  /** @param {number} x */
  function clamp01(x){return x<0?0:x>1?1:x;}
  /** @param {number} x */
  function round5(x){return Math.round(clamp01(x)*100000)/100000;}
  /** @param {ArrayLike<number>} arr */
  function meanOf(arr){
    if(!arr.length)return 0;
    let s=0;
    for(let i=0;i<arr.length;i++)s+=arr[i];
    return s/arr.length;
  }

  /** Validate an `occ-bridge-1` envelope strictly (rejects NaN, out-of-range, malformed arrays).
   * @param {unknown} raw @returns {Envelope} */
  function validate(raw){
    if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new TypeError("Invalid bridge envelope");
    const d=/** @type {Record<string,any>} */(raw);
    if(d.version!==VERSION)throw new Error("Unsupported bridge version");
    if(!["biosphere","universe","world"].includes(d.from))throw new Error("Invalid bridge origin");
    if(typeof d.sourceTopology!=="string"||!VALID_TOPOS.includes(d.sourceTopology))
      throw new Error("Invalid source topology");
    const size=Number(d.sourceSize),tick=Number(d.tick),seed=Number(d.seed);
    if(!Number.isInteger(size)||size<1||size>256)throw new RangeError("Invalid source size");
    if(!Number.isSafeInteger(tick)||tick<0)throw new RangeError("Invalid tick");
    if(!Number.isInteger(seed)||seed<0||seed>999999)throw new RangeError("Invalid seed");
    if(typeof d.mapping!=="string"||!d.mapping.trim()||d.mapping.length>64)
      throw new Error("Invalid mapping");
    if(!d.channels||typeof d.channels!=="object"||!d.coords||typeof d.coords!=="object")
      throw new TypeError("Missing bridge arrays");
    const keys=["u","v","w","s"],ckeys=["x","y","z"];
    const len=d.channels.u?.length;
    if(!Number.isInteger(len)||len<1||len>MAX_CELLS)throw new RangeError("Bridge cell count 1..4096");
    /** @type {{u:number[],v:number[],w:number[],s:number[]}} */
    const channels={u:[],v:[],w:[],s:[]};
    for(const k of keys){
      const arr=d.channels[k];
      if(!Array.isArray(arr)||arr.length!==len)throw new RangeError("Invalid channel "+k);
      const out=new Array(len);
      for(let i=0;i<len;i++){
        const v=arr[i];
        if(!Number.isFinite(v)||v<0||v>1)throw new RangeError("Out-of-range channel "+k);
        out[i]=v;
      }
      channels[k]=out;
    }
    /** @type {{x:number[],y:number[],z:number[]}} */
    const coords={x:[],y:[],z:[]};
    for(const k of ckeys){
      const arr=d.coords[k];
      if(!Array.isArray(arr)||arr.length!==len)throw new RangeError("Invalid coord "+k);
      const out=new Array(len);
      for(let i=0;i<len;i++){
        const v=arr[i];
        if(!Number.isFinite(v)||v<0||v>1)throw new RangeError("Out-of-range coord "+k);
        out[i]=v;
      }
      coords[k]=out;
    }
    const means=/** @type {[number,number,number,number]} */([
      meanOf(channels.u),meanOf(channels.v),meanOf(channels.w),meanOf(channels.s)
    ]);
    /** @type {Envelope} */
    const out={
      version:VERSION,from:d.from,sourceTopology:d.sourceTopology,sourceSize:size,
      tick,seed,mapping:d.mapping,channels,coords,means,resampled:Boolean(d.resampled)
    };
    if(typeof d.sourceModel==="string"&&d.sourceModel.length<=24)out.sourceModel=d.sourceModel;
    if(d.originalMeans!==undefined&&out.resampled){
      if(!Array.isArray(d.originalMeans)||d.originalMeans.length!==4||
        !d.originalMeans.every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw new RangeError("Invalid original means");
      out.originalMeans=d.originalMeans.slice();
    }
    if(d.sourceLabels!==undefined){
      if(!Array.isArray(d.sourceLabels)||d.sourceLabels.length!==4||
        !d.sourceLabels.every(pair=>Array.isArray(pair)&&pair.length===2&&
          pair.every(s=>typeof s==="string"&&s.length>0&&s.length<=48&&!/[<>\r\n]/.test(s))))throw new Error("Invalid channel labels");
      out.sourceLabels=d.sourceLabels.map(pair=>pair.slice());
    }
    return out;
  }

  /** Export the active Biosphere side (`a` or `b`) into a canonical `occ-bridge-1` envelope.
   * Mapping: water → U, heat → V, grass → W, height → S.
   * @param {any} book @param {"a"|"b"} [side] @returns {Envelope} */
  function exportBiosphere(book,side="b"){
    const frame=WorldTimeline.now(book);
    const st=side==="a"?frame.a:frame.b;
    const {kind,size,seed,cells}=book.space;
    const u=cells.map((_,i)=>round5(st.water[i]));
    const v=cells.map((_,i)=>round5(st.heat[i]));
    const w=cells.map((_,i)=>round5(st.grass[i]));
    const s=cells.map((_,i)=>round5(st.height[i]));
    const x=cells.map(c=>round5(c.x));
    const y=cells.map(c=>round5(c.y));
    const z=cells.map(c=>round5(kind==="square"||kind==="hex"||kind==="voronoi"?0:c.z));
    return validate({
      version:VERSION,from:"biosphere",sourceTopology:kind,sourceSize:size,
      tick:st.tick,seed,mapping:"water,heat,grass,height",
      channels:{u,v,w,s},coords:{x,y,z},resampled:false
    });
  }

  /** Export a Universe state into a canonical `occ-bridge-1` envelope (normalized to [0, 1]).
   * @param {any} state @param {any} recipe @returns {Envelope} */
  function exportUniverse(state,recipe){
    const spec=UniverseArena.models[recipe.model].channels;
    const normalize=(ch,i)=>{
      const span=Math.max(1e-6,spec[i].max-spec[i].min);
      return clamp01((ch-spec[i].min)/span);
    };
    const norm=(ch,i)=>round5(normalize(ch,i));
    let u=[],v=[],w=[],s=[],x=[],y=[],z=[],resampled=false;
    if(state.topology==="icosphere"){
      const mesh=UniverseSpace.icosphere(state.size);
      const n=mesh.count;
      u=new Array(n);v=new Array(n);w=new Array(n);s=new Array(n);
      x=new Array(n);y=new Array(n);z=new Array(n);
      for(let i=0;i<n;i++){
        u[i]=norm(state.channels[0][i],0);v[i]=norm(state.channels[1][i],1);
        w[i]=norm(state.channels[2][i],2);s[i]=norm(state.channels[3][i],3);
        x[i]=round5((mesh.x[i]+1)*.5);
        y[i]=round5((mesh.y[i]+1)*.5);
        z[i]=round5((mesh.z[i]+1)*.5);
      }
    }else if(state.topology==="voxel"){
      const D=state.size,outD=D>16?12:D;
      resampled=outD!==D;
      const p=D*D;
      for(let oz=0;oz<outD;oz++){
        const sz=Math.min(D-1,Math.floor((oz+.5)*D/outD));
        for(let oy=0;oy<outD;oy++){
          const sy=Math.min(D-1,Math.floor((oy+.5)*D/outD));
          for(let ox=0;ox<outD;ox++){
            const sx=Math.min(D-1,Math.floor((ox+.5)*D/outD));
            const i=sz*p+sy*D+sx;
            u.push(norm(state.channels[0][i],0));v.push(norm(state.channels[1][i],1));
            w.push(norm(state.channels[2][i],2));s.push(norm(state.channels[3][i],3));
            x.push(round5((ox+.5)/outD));y.push(round5((oy+.5)/outD));z.push(round5((oz+.5)/outD));
          }
        }
      }
    }else{
      const N=state.size,outN=N>64?32:N;
      resampled=outN!==N;
      for(let oy=0;oy<outN;oy++){
        const sy=Math.min(N-1,Math.floor((oy+.5)*N/outN));
        for(let ox=0;ox<outN;ox++){
          const sx=Math.min(N-1,Math.floor((ox+.5)*N/outN));
          const i=sy*N+sx;
          u.push(norm(state.channels[0][i],0));v.push(norm(state.channels[1][i],1));
          w.push(norm(state.channels[2][i],2));s.push(norm(state.channels[3][i],3));
          x.push(round5((ox+.5)/outN));y.push(round5((oy+.5)/outN));z.push(0);
        }
      }
    }
    const originalMeans=resampled?state.channels.map((row,i)=>{
      let sum=0;
      for(const value of row)sum+=normalize(value,i);
      return sum/row.length;
    }):undefined;
    return validate({
      version:VERSION,from:"universe",sourceTopology:state.topology,sourceSize:state.size,
      sourceModel:recipe.model,tick:state.tick,seed:recipe.seed,mapping:"u,v,w,s",
      originalMeans,sourceLabels:spec.map(channel=>channel.label),
      channels:{u,v,w,s},coords:{x,y,z},resampled
    });
  }

  /** @param {Envelope} env @param {boolean} english */
  function sourceNames(env,english){
    if(env.from==="world")return english?["Water estimate","Heat estimate","Growth stage","Elevation"]:
      ["水分估计","温度估计","植被阶段","高程"];
    if(env.from==="biosphere")return english?["Water","Temperature","Plant density","Elevation"]:
      ["水分","温度","植被密度","海拔"];
    return env.sourceLabels?.map(pair=>pair[english?1:0])??["U","V","W","S"];
  }

  // Legacy sampled files have no full-field reference. Their only measurable change is projection.
  function auditMeans(env,targetTopology,targetCount,mode,targetMeans){
    const sampleMeans=env.means,sampleCount=env.coords.x.length;
    const sourceMeans=env.originalMeans??sampleMeans;
    const sourceCount=env.originalMeans?env.sourceSize**(env.sourceTopology==="voxel"?3:2):sampleCount;
    const sampleDrift=env.resampled&&!env.originalMeans?null:sampleMeans.map((x,i)=>x-sourceMeans[i]);
    return {
      sourceTopology:env.sourceTopology,sourceCount,sampleCount,targetTopology,targetCount,mode,mapping:env.mapping,
      sourceMeans,sampleMeans,targetMeans,sampleDrift,
      projectionDrift:targetMeans.map((x,i)=>x-sampleMeans[i]),
      drift:targetMeans.map((x,i)=>x-sourceMeans[i])
    };
  }

  function driftText(env,i,target,english){
    const sample=env.means[i],source=env.originalMeans?.[i];
    const signed=n=>(n>=0?"+":"")+n.toFixed(4);
    if(source===undefined)return signed(target-sample)+(env.resampled?(english?" (sample only)":"（仅样本）"):"");
    return signed(target-source)+" ("+signed(sample-source)+" / "+signed(target-sample)+")";
  }

  /** Fast exact nearest / 4-IDW 3D spatial resampler using a uniform bucket grid.
   * @param {Envelope} env @param {{x:ArrayLike<number>,y:ArrayLike<number>,z:ArrayLike<number>}} target
   * @param {ResampleMode} [mode] */
  function resample(env,target,mode="idw"){
    const srcLen=env.coords.x.length,dstLen=target.x.length;
    const sx=env.coords.x,sy=env.coords.y,sz=env.coords.z;
    const {u:su,v:sv,w:sw,s:ss}=env.channels;
    const k=mode==="nearest"?1:Math.min(4,srcLen);
    const outU=new Float32Array(dstLen),outV=new Float32Array(dstLen);
    const outW=new Float32Array(dstLen),outS=new Float32Array(dstLen);

    // Check if source spans Z appreciably; 2D flat grids use an 8x8x1 index
    let maxZ=0,minZ=1;
    for(let i=0;i<srcLen;i++){const z=sz[i];if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;}
    const is3D=(maxZ-minZ)>1e-4;
    const BX=is3D?6:8,BY=is3D?6:8,BZ=is3D?6:1;
    /** @type {number[][]} */
    const buckets=Array.from({length:BX*BY*BZ},()=>[]);
    const cellOf=(v,B)=>Math.max(0,Math.min(B-1,Math.floor(v*B)));
    for(let i=0;i<srcLen;i++){
      const bi=(cellOf(sz[i],BZ)*BY+cellOf(sy[i],BY))*BX+cellOf(sx[i],BX);
      buckets[bi].push(i);
    }

    const bestIdx=new Int32Array(k);
    const bestDist=new Float64Array(k);
    const useBrute=srcLen<=260;

    for(let j=0;j<dstLen;j++){
      const tx=target.x[j],ty=target.y[j],tz=is3D?target.z[j]:0;
      let count=0;
      for(let m=0;m<k;m++){bestIdx[m]=-1;bestDist[m]=Infinity;}

      const consider=i=>{
        const dx=sx[i]-tx,dy=sy[i]-ty,dz=is3D?(sz[i]-tz):0;
        const d2=dx*dx+dy*dy+dz*dz;
        if(count===k&&d2>=bestDist[k-1])return;
        let pos=count<k?count:k-1;
        while(pos>0&&d2<bestDist[pos-1]){
          if(pos<k){bestDist[pos]=bestDist[pos-1];bestIdx[pos]=bestIdx[pos-1];}
          pos--;
        }
        bestDist[pos]=d2;bestIdx[pos]=i;
        if(count<k)count++;
      };

      if(useBrute){
        for(let i=0;i<srcLen;i++)consider(i);
      }else{
        const bx0=cellOf(tx,BX),by0=cellOf(ty,BY),bz0=cellOf(tz,BZ);
        const maxR=Math.max(BX,BY,BZ);
        for(let r=0;r<=maxR;r++){
          const zLo=is3D?Math.max(0,bz0-r):0,zHi=is3D?Math.min(BZ-1,bz0+r):0;
          const yLo=Math.max(0,by0-r),yHi=Math.min(BY-1,by0+r);
          const xLo=Math.max(0,bx0-r),xHi=Math.min(BX-1,bx0+r);
          for(let bz=zLo;bz<=zHi;bz++)for(let by=yLo;by<=yHi;by++)for(let bx=xLo;bx<=xHi;bx++){
            if(r>0&&Math.abs(bx-bx0)<r&&Math.abs(by-by0)<r&&(!is3D||Math.abs(bz-bz0)<r))continue;
            const list=buckets[(bz*BY+by)*BX+bx];
            for(let p=0;p<list.length;p++)consider(list[p]);
          }
          // Guarantee exactness: once k neighbors found and shell distance exceeds kth neighbor distance
          if(count===k){
            const minNext=r/BX;
            if(bestDist[k-1]<=minNext*minNext)break;
          }
        }
      }

      if(k===1||bestDist[0]<1e-12){
        const idx=bestIdx[0];
        outU[j]=su[idx];outV[j]=sv[idx];outW[j]=sw[idx];outS[j]=ss[idx];
      }else{
        let wSum=0,au=0,av=0,aw=0,as=0;
        for(let m=0;m<k;m++){
          const idx=bestIdx[m];
          const wt=1/Math.max(1e-12,bestDist[m]);
          wSum+=wt;au+=su[idx]*wt;av+=sv[idx]*wt;aw+=sw[idx]*wt;as+=ss[idx]*wt;
        }
        outU[j]=au/wSum;outV[j]=av/wSum;outW[j]=aw/wSum;outS[j]=as/wSum;
      }
    }
    return {u:outU,v:outV,w:outW,s:outS};
  }

  /** Project a validated bridge envelope into a ready-to-run Universe recipe + state + audit card.
   * @param {unknown} raw @param {{model?:string,topology?:string,size?:number,mode?:ResampleMode}} [opts] */
  function toUniverse(raw,opts={}){
    const env=validate(raw);
    const defaultTopo=env.sourceTopology==="sphere"?"icosphere":env.sourceTopology==="volume"?"voxel":"grid";
    const model=(opts.model&&Object.hasOwn(UniverseArena.models,opts.model))?opts.model:"planet";
    const spec=UniverseArena.models[model];
    let topology=opts.topology||defaultTopo;
    if((topology==="icosphere"||topology==="voxel")&&!spec.allowSphere)topology="grid";
    const size=opts.size!==undefined?opts.size:
      topology==="icosphere"?3:topology==="voxel"?12:32;
    const mode=opts.mode==="nearest"?"nearest":"idw";
    const recipe=UniverseArena.defaultRecipe(/** @type {any} */(model),size,env.seed,false,/** @type {any} */(topology));
    const baseState=UniverseArena.start(recipe);

    /** @type {{x:number[],y:number[],z:number[]}} */
    const target={x:[],y:[],z:[]};
    if(topology==="icosphere"){
      const mesh=UniverseSpace.icosphere(size);
      for(let i=0;i<mesh.count;i++){
        target.x.push((mesh.x[i]+1)*.5);
        target.y.push((mesh.y[i]+1)*.5);
        target.z.push((mesh.z[i]+1)*.5);
      }
    }else if(topology==="voxel"){
      const D=size;
      for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
        target.x.push((x+.5)/D);target.y.push((y+.5)/D);target.z.push((z+.5)/D);
      }
    }else{
      const N=size;
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        target.x.push((x+.5)/N);target.y.push((y+.5)/N);target.z.push(0);
      }
    }
    const mapped=resample(env,target,mode);
    const chSpecs=spec.channels;
    const scale=(arr,i)=>{
      const {min,max}=chSpecs[i],out=new Float32Array(arr.length);
      for(let j=0;j<arr.length;j++)out[j]=min+clamp01(arr[j])*(max-min);
      return out;
    };
    const state={
      ...baseState,tick:0,
      channels:[scale(mapped.u,0),scale(mapped.v,1),scale(mapped.w,2),scale(mapped.s,3)]
    };
    const targetMeans=/** @type {[number,number,number,number]} */([
      meanOf(mapped.u),meanOf(mapped.v),meanOf(mapped.w),meanOf(mapped.s)
    ]);
    const audit=auditMeans(env,topology,state.count,mode,targetMeans);
    return {recipe,state,audit,envelope:env};
  }

  /** Project a validated bridge envelope into a fresh round-0 Biosphere book + audit card.
   * @param {unknown} raw @param {{kind?:string,size?:number,mode?:ResampleMode}} [opts] */
  function toBiosphere(raw,opts={}){
    const env=validate(raw);
    const kind=opts.kind&&BIO_TOPOS.includes(opts.kind)?opts.kind:
      env.sourceTopology==="icosphere"?"sphere":env.sourceTopology==="voxel"?"volume":"square";
    const size=opts.size!==undefined?opts.size:kind==="sphere"?13:kind==="volume"?9:17;
    const mode=opts.mode==="nearest"?"nearest":"idw";
    const space=WorldSpace.make(/** @type {any} */(kind),size,env.seed);
    const book=WorldTimeline.make(space);
    const frame=WorldTimeline.now(book);
    const target={
      x:space.cells.map(c=>c.x),
      y:space.cells.map(c=>c.y),
      z:space.cells.map(c=>kind==="square"||kind==="hex"||kind==="voronoi"?0:c.z)
    };
    const mapped=resample(env,target,mode);
    const n=space.cells.length;
    const water=new Array(n),heat=new Array(n),grass=new Array(n),height=new Array(n);
    const light=new Array(n),food=new Array(n),toxin=new Array(n),grazer=new Array(n),wolf=new Array(n);
    for(let i=0;i<n;i++){
      const w=clamp01(mapped.u[i]),ht=clamp01(mapped.v[i]),g=clamp01(mapped.w[i]),el=clamp01(mapped.s[i]);
      water[i]=w;heat[i]=ht;grass[i]=g;height[i]=el;
      light[i]=clamp01(.72*(1-.2*g));
      food[i]=clamp01(.42+.28*w+.14*g);
      toxin[i]=0;
      grazer[i]=clamp01(g*.26);
      wolf[i]=clamp01(g*.07);
    }
    const state={tick:0,height,water,light,heat,food,toxin,grass,grazer,wolf};
    WorldHabitat.check(space,state);
    frame.a=state;
    frame.b={
      tick:0,
      height:height.slice(),water:water.slice(),light:light.slice(),heat:heat.slice(),
      food:food.slice(),toxin:toxin.slice(),grass:grass.slice(),grazer:grazer.slice(),wolf:wolf.slice()
    };
    frame.animalsA=frame.animalsB=WorldHabitat.animals(state);
    const targetMeans=/** @type {[number,number,number,number]} */([
      meanOf(water),meanOf(heat),meanOf(grass),meanOf(height)
    ]);
    const audit=auditMeans(env,kind,n,mode,targetMeans);
    return {book,audit,envelope:env};
  }

  function stores(){
    const list=[];
    try{list.push(sessionStorage);}catch{}
    try{list.push(localStorage);}catch{}
    return list;
  }
  const destination=env=>env.from==="universe"?"biosphere":"universe";
  function stash(env,to=destination(env)){
    const raw=JSON.stringify({...env,to});
    for(const store of stores()){
      try{store.setItem(STORAGE_KEY,raw);return true;}catch{}
    }
    return false;
  }
  function takeStashed(target){
    const available=stores();
    for(const store of available){
      try{
        const raw=store.getItem(STORAGE_KEY);
        if(!raw)continue;
        const data=JSON.parse(raw);
        if(target&&(data.to??destination(data))!==target)continue;
        const env=validate(data);
        store.removeItem(STORAGE_KEY);
        // Earlier versions wrote both stores. Never erase a different tab's pending transfer.
        for(const other of available){
          if(other===store)continue;
          try{if(other.getItem(STORAGE_KEY)===raw)other.removeItem(STORAGE_KEY);}catch{}
        }
        return env;
      }catch{}
    }
    return null;
  }

  return {VERSION,STORAGE_KEY,MAX_CELLS,validate,exportBiosphere,exportUniverse,resample,toUniverse,toBiosphere,sourceNames,driftText,stash,takeStashed};
})();
if(typeof window!=="undefined")Object.assign(window,{UniverseBridge});

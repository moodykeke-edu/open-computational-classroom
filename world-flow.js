"use strict";

const WorldFlow=(()=>{
  /** @typedef {"split"|"steep"} Route */
  /** @typedef {{source:number,rain:number,duration:number,route:Route,wear:boolean}} Options */
  /** @typedef {[number,number]} Pair */
  /** @typedef {[number,number,number]} Edge */
  /** @typedef {{options:Options,tick:number,bed:number[],water:number[],load:number[],traffic:number[],
   *   flows:Edge[],routes:Edge[],rainTotal:number,drained:number,siltOut:number}} Frame */
  /** @param {unknown} n @param {number} [low] @param {number} [high] */
  function integer(n,low=0,high=Number.MAX_SAFE_INTEGER){
    if(typeof n!=="number"||!Number.isSafeInteger(n)||n<low||n>high)throw new RangeError("Invalid flow quantity");
    return n;
  }
  /** @param {unknown} input @param {string[]} keys */
  function fields(input,keys){
    if(!input||typeof input!=="object"||Array.isArray(input)||Reflect.ownKeys(input).length!==keys.length||
       !keys.every(k=>Object.hasOwn(input,k)))throw new TypeError("Invalid flow fields");
    return /** @type {Record<string,unknown>} */(input);
  }
  /** @param {unknown} data @param {number[]} levels @returns {Options} */
  function settings(data,levels){
    const raw=fields(data,["source","rain","duration","route","wear"]);
    const source=integer(raw.source,-1,levels.length-1),rain=integer(raw.rain,1,16),duration=integer(raw.duration,0,256);
    const {route,wear}=raw;
    if(source>=0&&levels[source]===0||(route!=="split"&&route!=="steep")||typeof wear!=="boolean")
      throw new TypeError("Invalid rain settings");
    return {source,rain,duration,route,wear};
  }
  /** @param {number[][]} neighbors @param {number} n */
  function checkGraph(neighbors,n){
    if(!Array.isArray(neighbors)||neighbors.length!==n)throw new TypeError("Invalid flow graph");
    let edges=0;
    for(let i=0;i<n;i++){
      const row=neighbors[i];
      if(!Array.isArray(row)||row.length>=n)throw new TypeError("Invalid neighbors");
      for(let k=0;k<row.length;k++){
        const j=integer(row[k],0,n-1);
        if(i===j||row.indexOf(j)!==k||!Array.isArray(neighbors[j])||!neighbors[j].includes(i))
          throw new TypeError("Invalid flow edge");
      }
      edges+=row.length;
    }
    return edges;
  }
  /** @param {number} n */
  function zeros(n){return Array.from({length:n},()=>0);}
  /** @param {number[]} levels @param {Options} options @returns {Frame} */
  function start(levels,options){
    if(!Array.isArray(levels)||!levels.length)throw new TypeError("Missing terrain");
    const bed=Array.from(levels,z=>integer(z,0,6)*16),n=bed.length;
    return {options:settings(options,levels),tick:0,bed,water:zeros(n),load:zeros(n),traffic:zeros(n),
      flows:[],routes:[],rainTotal:0,drained:0,siltOut:0};
  }
  /** @param {number[]} bed @param {Pair[]} edits @param {number[]} roads @param {number} lift */
  function relief(bed,edits,roads,lift){
    if(!Array.isArray(bed)||!bed.length||!Array.isArray(edits)||!Array.isArray(roads)||
       edits.length>bed.length||roads.length>bed.length)throw new TypeError("Invalid earthworks");
    integer(lift,0,16);
    const offsets=zeros(bed.length),seen=new Set();
    let previous=-1;
    for(const pair of edits){
      if(!Array.isArray(pair)||pair.length!==2)throw new TypeError("Invalid terrain edit");
      const id=integer(pair[0],previous+1,bed.length-1),delta=integer(pair[1],-16,16);
      if(!bed[id]||!delta)throw new RangeError("Invalid terrain edit");
      offsets[id]=delta;
      previous=id;
    }
    for(const id of roads){
      integer(id,0,bed.length-1);
      if(!bed[id]||seen.has(id))throw new RangeError("Invalid raised road");
      seen.add(id);
      offsets[id]+=lift;
    }
    for(let i=0;i<bed.length;i++){
      const z=integer(bed[i],0,96);
      if(z)offsets[i]=Math.max(1,Math.min(96,z+offsets[i]))-z;
    }
    return offsets;
  }
  /** @param {number[]} bed @param {number[]} [offset] */
  function surface(bed,offset){
    if(offset===undefined)return bed;
    if(!Array.isArray(offset)||offset.length!==bed.length)throw new TypeError("Invalid surface offsets");
    return bed.map((z,i)=>integer(z+integer(offset[i],-16,32),z?1:0,z?96:0));
  }
  /** @param {number} total @param {Pair[]} weights @returns {Pair[]} */
  function divide(total,weights){
    if(!total)return [];
    if(weights.length===1)return [[weights[0][0],total]];
    // Summing several valid heads can exceed the exact range of Number.
    const sum=weights.reduce((v,p)=>v+BigInt(p[1]),0n);
    let left=total;
    const parts=weights.map(([id,w])=>{
      const product=BigInt(total)*BigInt(w),amount=Number(product/sum);
      left-=amount;
      return {id,amount,rest:product%sum};
    });
    parts.sort((a,b)=>a.rest===b.rest?a.id-b.id:a.rest>b.rest?-1:1);
    for(let k=0;k<left;k++)parts[k].amount++;
    return parts.filter(p=>p.amount).sort((a,b)=>a.id-b.id).map(p=>[p.id,p.amount]);
  }
  /** @param {number} head @param {number} available @param {Pair[]} targets @param {Route} route @returns {Pair[]} */
  function share(head,available,targets,route){
    integer(head);
    integer(available,0,head);
    if(!Array.isArray(targets)||(route!=="split"&&route!=="steep"))throw new TypeError("Invalid flow rule");
    /** @type {Pair[]} */
    const drops=[];
    const seen=new Set();
    let max=0,lowest=-1;
    for(const pair of targets){
      if(!Array.isArray(pair)||pair.length!==2)throw new TypeError("Invalid target");
      const id=integer(pair[0]),d=head-integer(pair[1]);
      if(seen.has(id))throw new TypeError("Duplicate target");
      seen.add(id);
      if(d<=0)continue;
      drops.push([id,d]);
      if(d>max||d===max&&id<lowest){max=d;lowest=id;}
    }
    const total=Math.min(available,16,Math.floor(max/2));
    if(!total)return [];
    return route==="steep"?[[lowest,total]]:divide(total,drops);
  }
  /** @param {Edge} a @param {Edge} b */
  function order(a,b){return a[0]-b[0]||a[1]-b[1];}
  /** @param {Edge[]} prior @param {Edge[]} flows */
  function accumulate(prior,flows){
    /** @type {Edge[]} */
    const routes=[];
    let i=0,j=0;
    while(i<prior.length||j<flows.length){
      const a=prior[i],b=flows[j];
      if(!b||a&&order(a,b)<0){routes.push([...a]);i++;}
      else if(!a||order(b,a)<0){routes.push([...b]);j++;}
      else{routes.push([a[0],a[1],integer(a[2]+b[2])]);i++;j++;}
    }
    return routes;
  }
  /** @param {Options} options @param {number} tick @param {number} id @param {number} bed */
  function rainAt(options,tick,id,bed){
    return tick&&bed&&(!options.duration||tick<=options.duration)&&(options.source<0||options.source===id)?options.rain:0;
  }
  /** @param {Frame} frame @param {number[][]} neighbors @param {number[]} [offset] @returns {Frame} */
  function advance(frame,neighbors,offset){
    const tick=integer(frame.tick+1),options={...frame.options};
    const bed=frame.bed.slice(),traffic=frame.traffic.slice(),load=frame.load.slice();
    let {rainTotal,drained,siltOut}=frame;
    const water=frame.water.map((w,i)=>{
      const rain=rainAt(options,tick,i,bed[i]);
      rainTotal=integer(rainTotal+rain);
      return integer(w+rain);
    });
    // Read all decisions from the post-rain snapshot, never from a neighbor's pending receipt.
    // Engineering changes the hydraulic surface, not the mass of erodible sediment.
    const ground=surface(frame.bed,offset);
    const heads=water.map((w,i)=>integer(w+ground[i]));
    /** @type {Edge[]} */
    const flows=[];
    for(let i=0;i<bed.length;i++){
      if(!bed[i])continue;
      const available=heads[i]-ground[i];
      if(!available&&!frame.load[i])continue;
      const targets=neighbors[i];
      const outlets=share(heads[i],available,targets.map(j=>[j,heads[j]]),options.route);
      const total=outlets.reduce((v,p)=>v+p[1],0);
      traffic[i]=integer(traffic[i]+total);
      water[i]-=total;
      if(options.wear){
        const fast=total>=2&&targets.some(j=>heads[i]-heads[j]>=8);
        const exchange=fast?(bed[i]>1?1:0):(frame.load[i]&&bed[i]<96?-1:0);
        bed[i]-=exchange;
        const moved=Math.min(frame.load[i]+exchange,total);
        load[i]+=exchange-moved;
        for(const [j,amount] of divide(moved,outlets)){
          if(bed[j])load[j]+=amount;
          else siltOut=integer(siltOut+amount);
        }
      }
      for(const [j,q] of outlets){
        flows.push([i,j,q]);
        if(bed[j])water[j]=integer(water[j]+q);
        else drained=integer(drained+q);
      }
    }
    for(let i=0;i<bed.length;i++)integer(water[i]+bed[i]);
    return {options,tick,bed,water,load,traffic,flows,routes:accumulate(frame.routes,flows),rainTotal,drained,siltOut};
  }
  /** @param {Frame} frame @param {number[][]} neighbors @param {number[]} [offset] */
  function step(frame,neighbors,offset){
    checkGraph(neighbors,frame.bed.length);
    return advance(frame,neighbors,offset);
  }
  /** @param {boolean} valid */
  function check(valid){if(!valid)throw new Error("Inconsistent flow history");}
  /** @param {number[]} values */
  function sum(values){return values.reduce((a,b)=>integer(a+b),0);}
  /** @param {number[]} levels @param {number[][]} neighbors @param {unknown} input @param {number[]} [offset] @returns {Frame} */
  function restore(levels,neighbors,input,offset){
    const data=fields(input,["options","tick","bed","water","load","traffic","flows","routes","rainTotal","drained","siltOut"]);
    const initial=start(levels,/** @type {Options} */(data.options));
    const n=levels.length,edges=checkGraph(neighbors,n),{options}=initial;
    const tick=integer(data.tick),rainTotal=integer(data.rainTotal),drained=integer(data.drained),siltOut=integer(data.siltOut);
    /** @param {unknown} value */
    function vector(value){
      if(!Array.isArray(value)||value.length!==n)throw new TypeError("Invalid flow vector");
      return Array.from(value,v=>integer(v));
    }
    const bed=vector(data.bed),water=vector(data.water),load=vector(data.load),traffic=vector(data.traffic);
    /** @param {unknown} value @param {number} span */
    function ledger(value,span){
      if(!Array.isArray(value)||value.length>edges)throw new TypeError("Invalid flow ledger");
      /** @type {Edge[]} */
      const list=[];
      const incoming=zeros(n),outgoing=zeros(n);
      for(const entry of value){
        if(!Array.isArray(entry)||entry.length!==3)throw new TypeError("Invalid flow route");
        const a=integer(entry[0],0,n-1),b=integer(entry[1],0,n-1),q=integer(entry[2],1);
        /** @type {Edge} */
        const edge=[a,b,q];
        check(levels[a]>0&&neighbors[a].includes(b)&&(!list.length||order(list[list.length-1],edge)<0));
        list.push(edge);
        incoming[b]=integer(incoming[b]+q);
        outgoing[a]=integer(outgoing[a]+q);
        check(Math.ceil(outgoing[a]/16)<=span);
      }
      return {list,incoming,outgoing};
    }
    const now=ledger(data.flows,tick?1:0),all=ledger(data.routes,tick);
    const flows=now.list,routes=all.list;
    let k=0;
    for(const route of routes){
      const match=flows[k]&&order(route,flows[k])===0;
      const q=match?flows[k++][2]:0;
      check(route[2]>=q&&Math.ceil((route[2]-q)/16)<tick);
    }
    check(k===flows.length);
    const rainy=options.duration?Math.min(tick,options.duration):tick;
    let expected=0,sea=0;
    const heads=zeros(n),ground=surface(bed,offset);
    for(let i=0;i<n;i++){
      check(traffic[i]===all.outgoing[i]);
      check(!tick||Math.ceil((traffic[i]-now.outgoing[i])/16)<tick);
      if(!levels[i]){
        check(!bed[i]&&!water[i]&&!load[i]);
        sea=integer(sea+all.incoming[i]);
        continue;
      }
      integer(bed[i],1,96);
      integer(bed[i]+water[i]);
      const rain=rainAt(options,tick,i,bed[i]);
      const total=integer(rainy*rainAt(options,1,i,bed[i]));
      expected=integer(expected+total);
      check(water[i]-total===all.incoming[i]-traffic[i]&&water[i]>=now.incoming[i]);
      const available=integer(water[i]-now.incoming[i]+now.outgoing[i],rain);
      heads[i]=integer(available+ground[i]);
      const change=bed[i]-initial.bed[i];
      check(Math.abs(change)<=tick&&change+load[i]<=all.incoming[i]&&change+load[i]>=-traffic[i]);
      check(options.wear||(!change&&!load[i]));
    }
    check(expected===rainTotal&&sea===drained&&sum(water)===rainTotal-drained);
    check(siltOut<=drained&&sum(bed)+sum(load)===sum(initial.bed)-siltOut);
    const frame={options,tick,bed,water,load,traffic,flows,routes,rainTotal,drained,siltOut};
    // Only the residence timeline knows when each road changed the surface.
    if(!tick||offset===undefined&&tick<=4096&&tick*(n+edges)<=250000){
      let replay=initial;
      for(let i=0;i<tick;i++)replay=advance(replay,neighbors);
      check(JSON.stringify(frame)===JSON.stringify(replay));
    }else if(!options.wear){
      const previous={...frame,water:heads.map((h,i)=>h-ground[i]-rainAt(options,tick,i,bed[i])),
        traffic:zeros(n),routes:[],rainTotal:0,drained:0,tick:tick-1};
      check(JSON.stringify(advance(previous,neighbors,offset).flows)===JSON.stringify(flows));
    }else{
      for(let i=0;i<flows.length;i++){
        const [a,b]=flows[i];
        // A one-unit descent may be reversed by erosion here and deposition at the receiving cell.
        check(heads[a]-heads[b]>=-1&&(options.route!=="steep"||!i||flows[i-1][0]!==a));
      }
    }
    advance(frame,neighbors,offset);
    return frame;
  }
  /** @param {Frame} frame */
  function csv(frame){
    const {tick,options,water,bed,load,traffic,rainTotal,drained,siltOut}=frame;
    const incoming=zeros(bed.length),outgoing=zeros(bed.length);
    for(const [a,b,q] of frame.flows){outgoing[a]+=q;incoming[b]+=q;}
    /** @param {Edge[]} ledger */
    function format(ledger){
      const cells=bed.map(()=>"");
      for(const [a,b,q] of ledger)cells[a]+=(cells[a]?" ":"")+b+":"+q;
      return cells;
    }
    const flows=format(frame.flows),routes=format(frame.routes);
    const rows=["tick,cell,bed,water,head,load,rain,inflow,outflow,traffic,flows,routes,rain_total,drained,silt_out"];
    bed.forEach((z,i)=>rows.push([tick,i,z,water[i],z+water[i],load[i],rainAt(options,tick,i,z),
      incoming[i],outgoing[i],traffic[i],flows[i],routes[i],rainTotal,drained,siltOut].join(",")));
    return rows.join("\r\n")+"\r\n";
  }
  return {start,share,step,restore,csv,rainAt,relief};
})();

"use strict";

const WorldNetwork=(()=>{
  /** @typedef {Parameters<typeof WorldRoute.build>[0]} Run */
  /** @typedef {Parameters<typeof WorldRoute.build>[1]} Frame */
  /** @typedef {Parameters<typeof WorldRoute.build>[2]} Plants */
  /** @typedef {{sites:number[],blocked:number[],preferred:number[],slope:number,water:number,plants:number,bridge:number}} Options */
  /** @typedef {{from:number,to:number,cost:number,left:number,right:number}} Crossing */
  const {integer}=WorldRoute;

  /** @param {Run} run @param {Options} input */
  function settings(run,input){
    const keys=["sites","blocked","preferred","slope","water","plants","bridge"];
    if(!input||typeof input!=="object"||Array.isArray(input)||Reflect.ownKeys(input).length!==keys.length||
      !keys.every(key=>Object.hasOwn(input,key)))throw new TypeError("Invalid network options");
    /** @param {number[]} list */
    function cells(list){
      const n=run.levels.length;
      if(!Array.isArray(list)||list.length>n||new Set(list).size!==list.length)throw new TypeError("Invalid network cells");
      for(const id of list)if(!run.levels[integer(id,0,n-1)])throw new RangeError("Expected land");
      return list.slice().sort((a,b)=>a-b);
    }
    const sites=cells(input.sites),blocked=cells(input.blocked),preferred=cells(input.preferred);
    if(blocked.some(id=>sites.includes(id)||preferred.includes(id)))throw new RangeError("Blocked network cell");
    return {sites,blocked,preferred,slope:integer(input.slope,0,9),water:integer(input.water,0,9),
      plants:integer(input.plants,0,9),bridge:integer(input.bridge,0,99)};
  }

  /** @param {Run} run */
  function defaults(run){
    WorldRoute.terrain(run);
    const {cells}=run.grid,land=run.levels.flatMap((z,i)=>z?[i]:[]);
    /** @type {number[]} */
    const sites=[];
    while(sites.length<Math.min(5,land.length)){
      let next=-1,best=-1;
      for(const id of land)if(!sites.includes(id)){
        const nearest=Math.min(...sites.map(s=>Math.hypot(cells[id].x-cells[s].x,cells[id].y-cells[s].y)));
        if(nearest>best){best=nearest;next=id;}
      }
      sites.push(next);
    }
    return sites.sort((a,b)=>a-b);
  }

  /** @param {Frame} frame @param {Plants} eco @param {number[]} domains @param {Options} options @param {number} from @param {number} to */
  function edge(frame,eco,domains,options,from,to){
    if(domains[from]===1||domains[to]===1){
      return {base:0,slope:0,water:0,plants:0,bridge:options.bridge,cost:options.bridge||Infinity};
    }
    /** @param {number} id */
    const paved=id=>domains[id]===8||options.sites.includes(id)||options.preferred.includes(id);
    const base=paved(from)&&paved(to)?1:3;
    const fee=WorldRoute.charges(frame,eco,domains,from,to,true);
    const slope=fee.slope*options.slope,water=fee.water*options.water,plants=fee.plants*options.plants;
    return {base,slope,water,plants,bridge:0,cost:base+slope+water+plants};
  }

  /** @param {number} n @param {number} i @param {number} j */
  const segment=(n,i,j)=>Math.min(i,j)*n+Math.max(i,j);

  /** @param {Run} run @param {Frame} frame @param {Plants} eco @param {Options} input */
  function build(run,frame,eco,input){
    WorldRoute.terrain(run);
    WorldRoute.checkSnapshot(run,frame,eco);
    const options=settings(run,input),{sites}=options;
    const {neighbors,solution:{domains}}=run,n=domains.length;
    const blocked=new Set(options.blocked),owner=domains.map(()=>-1),distance=domains.map(()=>Infinity),parent=owner.slice();
    const queue=sites.slice();
    for(const id of sites){owner[id]=id;distance[id]=0;}
    /** @param {number} i @param {number} j */
    const order=(i,j)=>distance[i]-distance[j]||owner[i]-owner[j]||i-j;
    /** @param {number} i @param {number} j */
    const cost=(i,j)=>edge(frame,eco,domains,options,i,j).cost;
    for(let k=0;k<queue.length;k++){
      const i=WorldRoute.take(queue,k,order);
      for(const j of neighbors[i]){
        if(blocked.has(j)||(!options.bridge&&domains[j]===1))continue;
        const next=distance[i]+cost(i,j);
        if(next>distance[j]||next===distance[j]&&owner[i]>=owner[j])continue;
        if(distance[j]===Infinity)queue.push(j);
        distance[j]=next;owner[j]=owner[i];parent[j]=i;
      }
    }

    // A shortest path across any cut of the sites crosses a boundary between their territories.
    /** @type {Map<number,Crossing>} */
    const crossings=new Map();
    for(let i=0;i<n;i++)if(owner[i]>=0)for(const j of neighbors[i])if(owner[i]<owner[j]){
      const from=owner[i],to=owner[j],key=from*n+to,prior=crossings.get(key);
      const total=distance[i]+cost(i,j)+distance[j];
      if(!prior||total<prior.cost||total===prior.cost&&(i<prior.left||i===prior.left&&j<prior.right)){
        crossings.set(key,{from,to,cost:total,left:i,right:j});
      }
    }
    const links=[...crossings.values()].sort((a,b)=>a.cost-b.cost||a.from-b.from||a.to-b.to);
    const roots=domains.map((_,i)=>i),used=new Set();
    let groups=sites.length;
    /** @param {number} id */
    function root(id){
      while(roots[id]!==id){roots[id]=roots[roots[id]];id=roots[id];}
      return id;
    }
    const events=links.map(({from,to,cost:total,left,right})=>{
      const path=WorldRoute.trace(parent,left).concat(WorldRoute.trace(parent,right).reverse());
      const a=root(from),b=root(to),accepted=a!==b;
      let added=0;
      if(accepted){
        roots[b]=a;
        groups--;
        for(let k=1;k<path.length;k++){
          const i=path[k-1],j=path[k],key=segment(n,i,j);
          if(!used.has(key)){added+=cost(i,j);used.add(key);}
        }
      }
      return {from,to,cost:total,path,accepted,groups,added};
    });
    return {options,owner,distance,events};
  }

  /** @param {ReturnType<typeof build>} result @param {number} [index] */
  function replay(result,index=result.events.length){
    const {events,owner,options}=result;
    integer(index,0,events.length);
    /** @type {[number,number][]} */
    const segments=[];
    const used=new Set();
    let accepted=0,cost=0,built=0;
    for(let k=0;k<index;k++){
      const event=events[k];
      if(!event.accepted)continue;
      accepted++;cost+=event.cost;built+=event.added;
      const {path}=event;
      for(let m=1;m<path.length;m++){
        const i=path[m-1],j=path[m],key=segment(owner.length,i,j);
        if(!used.has(key)){segments.push([i,j]);used.add(key);}
      }
    }
    return {groups:options.sites.length-accepted,accepted,cost,built,segments,event:index?events[index-1]:null};
  }
  return {build,edge,defaults,replay};
})();

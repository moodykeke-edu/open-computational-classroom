"use strict";

const WorldRoute=(()=>{
  /** @typedef {{x:number,y:number}} Site */
  /** @typedef {{grid:{cells:Site[]},neighbors:number[][],levels:number[],setup?:{study:number},solution:{domains:number[],status?:string}}} Run */
  /** @typedef {{bed:number[],water:number[],tick:number}} Frame */
  /** @typedef {{stage:number[],tick:number}|null} Plants */
  /** @typedef {{start:number,goal:number,roads:boolean,slope:boolean,water:boolean,plants:boolean}} Options */
  /** @typedef {"bfs"|"dijkstra"|"astar"} Algorithm */
  /** @typedef {{id:number,push:number[]}} Expansion */

  /** @param {unknown} n @param {number} low @param {number} high */
  function integer(n,low,high){
    if(typeof n!=="number"||!Number.isSafeInteger(n)||n<low||n>high)throw new RangeError("Invalid route quantity");
    return n;
  }
  /** @param {Site} a @param {Site} b */
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  /** @param {Run} run */
  function terrain(run){
    const {levels,neighbors,grid:{cells},solution:{domains,status}}=run,n=integer(levels.length,1,529);
    if(run.setup?.study||status!==undefined&&status!=="solved"||
      ![levels,neighbors,cells,domains].every(v=>Array.isArray(v)&&v.length===n))throw new TypeError("Invalid route map");
    let longest=0;
    for(let i=0;i<n;i++){
      const mask=integer(domains[i],1,64),z=integer(levels[i],0,6),row=neighbors[i];
      if(mask&(mask-1)||(mask===1)!==(z===0)||!Number.isFinite(cells[i].x)||!Number.isFinite(cells[i].y))
        throw new TypeError("Invalid route cell");
      if(!Array.isArray(row)||row.length>=n||new Set(row).size!==row.length)throw new TypeError("Invalid route neighbors");
      for(const j of row){
        integer(j,0,n-1);
        if(j===i||!Array.isArray(neighbors[j])||!neighbors[j].includes(i))throw new TypeError("Invalid route edge");
        if(i<j)longest=Math.max(longest,distance(cells[i],cells[j]));
      }
    }
    if(!Number.isFinite(longest))throw new RangeError("Invalid route distance");
    return longest;
  }
  /** @param {Run} run @param {unknown} input @returns {Options} */
  function settings(run,input){
    const n=run.levels.length,keys=["start","goal","roads","slope","water","plants"];
    if(!input||typeof input!=="object"||Array.isArray(input)||Reflect.ownKeys(input).length!==keys.length||
      !keys.every(k=>Object.hasOwn(input,k)))throw new TypeError("Invalid route options");
    const {start,goal,roads,slope,water,plants}=/** @type {Options} */(input);
    if(!run.levels[integer(start,0,n-1)]||!run.levels[integer(goal,0,n-1)]||
      ![roads,slope,water,plants].every(v=>typeof v==="boolean"))throw new TypeError("Invalid route endpoints or switches");
    return {start,goal,roads,slope,water,plants};
  }
  /** @param {Run} run @param {Frame} frame @param {Plants} eco */
  function checkSnapshot(run,frame,eco){
    const n=run.levels.length;
    integer(frame.tick,0,Number.MAX_SAFE_INTEGER);
    if(!Array.isArray(frame.bed)||frame.bed.length!==n||!Array.isArray(frame.water)||frame.water.length!==n||
      eco!==null&&(eco.tick!==frame.tick||!Array.isArray(eco.stage)||eco.stage.length!==n))throw new TypeError("Invalid route snapshot");
    for(let i=0;i<n;i++){
      const land=run.levels[i]>0,mask=run.solution.domains[i];
      integer(frame.bed[i],land?1:0,land?96:0);
      integer(frame.water[i],0,land?Number.MAX_SAFE_INTEGER:0);
      if(eco)integer(eco.stage[i],0,mask===2||mask===4?4:0);
    }
  }
  /** @param {number[][]} neighbors @param {boolean[]} seen @param {number} first */
  function flood(neighbors,seen,first){
    const queue=[first];
    seen[first]=true;
    for(const i of queue)for(const j of neighbors[i])if(!seen[j]){
      seen[j]=true;
      queue.push(j);
    }
    return queue;
  }
  /** @param {number[][]} neighbors @param {boolean[]} passable */
  function regions(neighbors,passable){
    const seen=passable.map(v=>!v),groups=[];
    for(let i=0;i<seen.length;i++)if(!seen[i])groups.push(flood(neighbors,seen,i));
    return groups;
  }
  /** @param {Run} run */
  function defaults(run){
    terrain(run);
    const land=run.levels.map(z=>z>0);
    let size=0,start=-1;
    for(const group of regions(run.neighbors,land))if(group.length>size){
      size=group.length;
      start=group[size-1];
    }
    if(!size)return null;
    const goal=flood(run.neighbors,land.map(v=>!v),start)[size-1];
    return {start,goal};
  }

  const cover=[0,0,1,2,4];
  /** @param {Frame} frame @param {Plants} eco @param {number[]} domains @param {number} from @param {number} to @param {boolean} both */
  function charges(frame,eco,domains,from,to,both){
    /** @param {number} i */
    const plants=i=>cover[eco?eco.stage[i]:domains[i]===4?4:0];
    return {
      slope:Math.ceil(Math.abs(frame.bed[from]-frame.bed[to])/8),
      water:Math.min(8,both?Math.max(frame.water[from],frame.water[to]):frame.water[to]),
      plants:both?Math.max(plants(from),plants(to)):plants(to)
    };
  }
  /** @param {Frame} frame @param {Plants} eco @param {number[]} domains @param {Options} options @param {number} from @param {number} to */
  function edge(frame,eco,domains,options,from,to){
    const charge=charges(frame,eco,domains,from,to,false);
    const slope=options.slope?charge.slope:0,water=options.water?charge.water:0,plants=options.plants?charge.plants:0;
    return {slope,water,plants,cost:1+slope+water+plants};
  }
  /** @param {number[]} parent @param {number} id */
  function trace(parent,id){
    const path=[];
    for(let i=id;i>=0;i=parent[i])path.push(i);
    return path.reverse();
  }
  /** @param {number[]} queue @param {number} k @param {(a:number,b:number)=>number} order */
  function take(queue,k,order){
    let best=k;
    for(let i=k+1;i<queue.length;i++)if(order(queue[i],queue[best])<0)best=i;
    [queue[k],queue[best]]=[queue[best],queue[k]];
    return queue[k];
  }
  /** @param {Run} run @param {Frame} frame @param {Plants} eco @param {Options} input */
  function build(run,frame,eco,input){
    const longest=terrain(run),options=settings(run,input);
    checkSnapshot(run,frame,eco);
    const {start,goal,roads}=options,{neighbors,grid:{cells},solution:{domains}}=run;
    const passable=domains.map((m,i)=>m!==1&&(!roads||m===8||i===start||i===goal));
    const groups=regions(neighbors,passable);
    const reachable=groups.find(group=>group.includes(start))?.length??0;
    const h=cells.map(c=>longest?Math.min(cells.length-1,Math.floor(distance(c,cells[goal])/longest)):0);
    // Guard consistency at floating-point boundaries before closing vertices permanently.
    if(neighbors.some((row,i)=>row.some(j=>h[i]>1+h[j])))h.fill(0);

    /** @param {Algorithm} key */
    function search(key){
      const bfs=key==="bfs",astar=key==="astar";
      const cost=cells.map(()=>Infinity),parent=cells.map(()=>-1),queue=[start];
      /** @type {Expansion[]} */
      const events=[];
      cost[start]=0;
      /** @param {number} i @param {number} j */
      const order=(i,j)=>astar?(cost[i]+h[i])-(cost[j]+h[j])||h[i]-h[j]||i-j:cost[i]-cost[j]||i-j;
      for(let k=0;k<queue.length;k++){
        // A bounded frontier keeps a single entry per vertex, even after a cheaper arrival.
        const id=bfs?queue[k]:take(queue,k,order);
        /** @type {number[]} */
        const push=[];
        events.push({id,push});
        if(id===goal)return {path:trace(parent,id),cost:cost[id],events};
        for(const j of neighbors[id]){
          if(!passable[j]||bfs&&cost[j]!==Infinity)continue;
          const next=cost[id]+edge(frame,eco,domains,options,id,j).cost;
          if(next>=cost[j])continue;
          if(cost[j]===Infinity)queue.push(j);
          cost[j]=next;
          parent[j]=id;
          push.push(j);
        }
      }
      return {path:[],cost:0,events};
    }
    return {options,passable,h,reachable,total:passable.filter(Boolean).length,components:groups.length,
      bfs:search("bfs"),dijkstra:search("dijkstra"),astar:search("astar")};
  }

  /** @param {ReturnType<typeof build>} result @param {Algorithm} key @param {number} index */
  function replay(result,key,index){
    if(key!=="bfs"&&key!=="dijkstra"&&key!=="astar")throw new TypeError("Invalid route algorithm");
    const {events,path}=result[key],{passable,options}=result;
    integer(index,0,events.length);
    const closed=passable.map(()=>false),open=passable.map(()=>false),parent=passable.map(()=>-1);
    let current=-1;
    open[options.start]=true;
    for(let k=0;k<index;k++){
      const {id,push}=events[k];
      current=id;
      open[id]=false;
      closed[id]=true;
      for(const j of push){
        open[j]=true;
        parent[j]=id;
      }
    }
    return {closed,open,current,path:index===events.length&&!path.length?[]:trace(parent,current)};
  }
  return {defaults,build,replay,edge,integer,terrain,checkSnapshot,charges,take,trace};
})();

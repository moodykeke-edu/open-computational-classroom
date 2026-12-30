"use strict";

const WorldSettlement=(()=>{
  /** @typedef {Parameters<typeof WorldNetwork.build>[0]} Run */
  /** @typedef {ReturnType<typeof WorldFlow.start>} Frame */
  /** @typedef {Parameters<typeof WorldNetwork.build>[2]} Plants */
  /** @typedef {ReturnType<typeof WorldNetwork.build>} Network */
  /** @typedef {{depth:number,floors:number,water:number,trees:boolean}} Options */
  /** @typedef {"sea"|"road"|"site"|"lane"|"house"|"blocked"|"water"|"tree"|"vacant"} Kind */
  /** @typedef {{kind:Kind,parent:number,root:number,distance:number,rise:number,water:number,tree:boolean,limit:number,first:number}} Plot */
  const {integer}=WorldRoute;
  const defaults=()=>({depth:2,floors:3,water:6,trees:true});

  /** @param {Options} input */
  function settings(input){
    const keys=Object.keys(defaults());
    if(!input||typeof input!=="object"||Array.isArray(input)||Reflect.ownKeys(input).length!==keys.length||
      !keys.every(key=>Object.hasOwn(input,key))||typeof input.trees!=="boolean")throw new TypeError("Invalid settlement options");
    return {depth:integer(input.depth,1,4),floors:integer(input.floors,1,3),water:integer(input.water,0,30),trees:input.trees};
  }

  /** @param {Run} run @param {Network} network @param {number} linkIndex */
  function entrances(run,network,linkIndex){
    const {levels,neighbors,solution:{domains}}=run,n=levels.length;
    const {sites,blocked,bridge}=network.options;
    integer(linkIndex,0,network.events.length);
    if(!Array.isArray(network.owner)||network.owner.length!==n||!Array.isArray(sites)||!Array.isArray(blocked)||
      new Set([...sites,...blocked]).size!==sites.length+blocked.length)throw new TypeError("Invalid settlement sites");
    for(const id of [...sites,...blocked])if(!levels[integer(id,0,n-1)])throw new RangeError("Expected land");
    const roots=new Set(sites),closed=new Set(blocked);
    for(const [a,b] of WorldNetwork.replay(network,linkIndex).segments){
      if(!neighbors[integer(a,0,n-1)].includes(b)||closed.has(a)||closed.has(b)||(!levels[a]||!levels[b])&&!bridge)
        throw new Error("Invalid settlement road");
      if(levels[a])roots.add(a);
      if(levels[b])roots.add(b);
    }
    // The Set iterator also visits newly connected stretches of the original roads.
    for(const i of roots)for(const j of neighbors[i])if(domains[j]===8&&!closed.has(j))roots.add(j);
    return {roots,closed,stations:new Set(sites)};
  }

  /** @param {number[][]} neighbors @param {Plot[]} plots @param {number[]} parents @param {number} distance */
  function connect(neighbors,plots,parents,distance){
    // Visiting parents in cell order makes equal coverage independent of the order of polygon edges.
    while(true){
      let best=-1,coverage=0;
      for(const id of parents){
        let count=0;
        for(const j of neighbors[id])if(plots[j].distance===distance&&plots[j].parent<0)count++;
        if(count>coverage){best=id;coverage=count;}
      }
      if(best<0)return;
      if(distance>1)plots[best].kind="lane";
      for(const j of neighbors[best])if(plots[j].distance===distance&&plots[j].parent<0){
        plots[j].parent=best;
        plots[j].root=plots[best].root;
      }
    }
  }

  /** @param {Run} run @param {Frame} frame @param {Plants} eco @param {Network} network @param {number} linkIndex @param {Options} input */
  function build(run,frame,eco,network,linkIndex,input){
    WorldRoute.terrain(run);
    WorldRoute.checkSnapshot(run,frame,eco);
    const options=settings(input),{neighbors,solution:{domains}}=run;
    const {roots,closed,stations}=entrances(run,network,linkIndex);
    /** @type {Plot[]} */
    const plots=domains.map((mask,id)=>{
      const tree=eco?eco.stage[id]===4:mask===4,water=frame.water[id],root=roots.has(id);
      const kind=mask===1?"sea":closed.has(id)?"blocked":stations.has(id)?"site":root||mask===8?"road":
        water>options.water?"water":tree&&options.trees?"tree":"vacant";
      return {kind,parent:-1,root:root?id:-1,distance:root?0:-1,rise:0,water,tree,limit:0,first:0};
    });
    const bands=[plots.flatMap((p,i)=>p.distance===0?[i]:[])];
    for(let d=1;d<=options.depth;d++){
      const band=plots.flatMap((p,i)=>p.kind==="vacant"&&neighbors[i].some(j=>plots[j].distance===d-1)?[i]:[]);
      if(!band.length)break;
      for(const id of band){plots[id].distance=d;plots[id].kind="house";}
      connect(neighbors,plots,bands[d-1],d);
      bands.push(band);
    }
    let first=Math.max(0,bands.length-2),rounds=0;
    for(const band of bands.slice(1)){
      if(band.some(i=>plots[i].kind==="house"))first++;
      for(const id of band){
        const plot=plots[id];
        plot.rise=Math.abs(frame.bed[id]-frame.bed[plot.parent]);
        if(plot.kind==="lane"){plot.first=plot.distance;continue;}
        plot.first=first;
        const cap=3-Number(plot.distance>=3)-Number(plot.rise>16)-Number(plot.water>=4);
        plot.limit=Math.max(1,Math.min(options.floors,cap));
        rounds=Math.max(rounds,first+plot.limit-1);
      }
    }
    // The live inputs belong to the world, outside the order-independent plan and its serialized fields.
    const plan={options,plots,rounds,linkIndex,tick:frame.tick,flow:frame,neighbors,levels:run.levels};
    const reference={enumerable:false,writable:false,configurable:false};
    return Object.defineProperties(plan,{flow:reference,neighbors:reference,levels:reference});
  }

  /** @param {ReturnType<typeof build>} result @param {number} [round] */
  function replay(result,round=result.rounds){
    integer(round,0,result.rounds);
    /** @type {[number,number][]} */
    const lanes=[];
    /** @type {number[]} */
    const changed=[];
    let houses=0,floors=0;
    const heights=result.plots.map((p,id)=>{
      if(!p.first||p.first>round)return 0;
      if(p.kind==="lane"){
        lanes.push([p.parent,id]);
        if(p.first===round)changed.push(id);
        return 0;
      }
      const age=round-p.first+1,height=Math.min(p.limit,age);
      if(age<=p.limit)changed.push(id);
      houses++;floors+=height;
      return height;
    });
    return {round,heights,lanes,changed,houses,floors};
  }

  /** @param {ReturnType<typeof build>} plan @param {number} id */
  function path(plan,id){
    const chain=[];
    for(let k=id;k>=0;k=plan.plots[k].parent)chain.push(k);
    return chain;
  }

  /** @param {ReturnType<typeof build>} before @param {ReturnType<typeof build>} after */
  function compare(before,after){
    if(before.plots.length!==after.plots.length)throw new RangeError("Different maps");
    const old=replay(before),now=replay(after);
    const changes=before.plots.flatMap((p,id)=>{
      const q=after.plots[id];
      if(!p.limit&&!q.limit)return [];
      const from=p.limit?path(before,id):[],to=q.limit?path(after,id):[];
      if(p.limit===q.limit&&from.length===to.length&&from.every((v,i)=>v===to[i]))return [];
      return [{id,from,to,a:p.limit,b:q.limit}];
    });
    return {old,now,changes};
  }

  /** @param {{setup:{seed:number,kind:string,size:number}}} run @param {ReturnType<typeof build>} result @param {number} [round] */
  function csv(run,result,round=result.rounds){
    const {seed,kind,size}=run.setup,{tick,linkIndex,plots,options}=result;
    const {heights,changed}=replay(result,round),active=new Set(changed);
    const rows=["seed,grid,size,tick,link_index,depth,floors,water_limit,protect_trees,round,id,kind,distance,root,parent,rise,water,tree,first,limit,height,lane_open,changed,path"];
    const prefix=[seed,kind,size,tick,linkIndex,options.depth,options.floors,options.water,+options.trees,round];
    for(const [id,p] of plots.entries()){
      const route=p.distance<0?"":path(result,id).join(" ");
      rows.push([...prefix,id,p.kind,p.distance,p.root,p.parent,p.rise,p.water,+p.tree,p.first,p.limit,heights[id],
        +(p.kind==="lane"&&p.first<=round),+active.has(id),route].join(","));
    }
    return rows.join("\r\n")+"\r\n";
  }
  return {defaults,build,replay,path,compare,csv};
})();

const WorldResidence=(()=>{
  /** @typedef {ReturnType<typeof WorldSettlement.build>} Plan */
  /** @typedef {{cost:string,priority:string,weights:number[],source:string}} Strategy */
  /** @typedef {{edits:[number,number][],lift:number,detour:boolean,spare?:true,strategy?:Strategy}} Engineering */
  /** @typedef {{id:number,from:number[],to:number[],need:number,kept:number,blocked:number,cost?:number}} Diversion */
  /** @typedef {{id:number,parent:number,depth:number,free:number,state:"home"|"lane"|"exit"|"water"|"full",cost?:number}} Step */
  /** @typedef {(id:number,need:number,exit:boolean,used:number)=>number} Price */
  /** @typedef {{load:number[],steps:Step[],threshold:number}} Search */
  /** @typedef {[number,number][]} Requests */
  /** @typedef {{rain:boolean,rule:string,engineering?:Engineering}} Adaptation */
  /** @typedef {{demand:number[],budget:number,capacity:number,policy:string,formula:string,bonus:number[],adaptive?:Adaptation}} Options */
  /** @typedef {{id:number,usage:number,depth:number,pressure:number,score:number}} Candidate */
  /** @typedef {{roads:number[],streak:number[]}} Roads */
  /** @typedef {Roads & {flow:Plan["flow"],closed:number[],evacuated:number,opened:number,value:number,
   * pressure:number,usage:number,candidates:Candidate[],
   * engineering?:{offset:number[],paths:number[][],rerouted:number[],displaced:number,diversions?:Diversion[],requests?:Requests,strategy?:Strategy}}} Adaptive */
  /** @typedef {{heights:number[],occupied:number[],idle:number[]}} Stock */
  /** @typedef {Stock & {adaptive?:Roads & {flow?:Plan["flow"],opened?:number,requests?:Requests}}} Prior */
  /** @typedef {Stock & {tick:number,demand:number,served:number,waiting:number,spent:number,arrived:number,left:number,
   * built:number,retired:number,houses:number,floors:number,vacant:number,load:number[],score:number[],changed:number[],prior:Prior|null,adaptive?:Adaptive}} Frame */
  /** @typedef {{options:Options,frames:Frame[],index:number}} Timeline */
  const {integer}=WorldRoute;
  const windowSize=96;
  /** @returns {Options} */
  const defaults=()=>({demand:[6,12,18,24,30,30,18,8,4,4,10,16],budget:10,capacity:24,policy:"near",formula:"-x-y",bonus:[]});

  /** @param {object} input @param {string[]} keys */
  function fields(input,keys){
    if(!input||typeof input!=="object"||Array.isArray(input)||Reflect.ownKeys(input).length!==keys.length||
       !keys.every(k=>Object.hasOwn(input,k)))throw new TypeError("Invalid residence fields");
  }
  /** @param {unknown[]} values @param {number} n */
  function vector(values,n){
    if(!Array.isArray(values)||values.length!==n||Reflect.ownKeys(values).length!==n+1)
      throw new TypeError("Invalid residence vector");
  }
  /** @param {Engineering} input @param {number[]} bed @returns {Engineering} */
  function engineering(input,bed){
    const spare=Object.hasOwn(input,"spare");
    const keys=["edits","lift","detour"];
    if(spare)keys.push("spare");
    if(spare&&Object.hasOwn(input,"strategy"))keys.push("strategy");
    fields(input,keys);
    const {edits,lift,detour}=input;
    if(typeof detour!=="boolean")throw new TypeError("Invalid detour option");
    if(spare&&(input.spare!==true||!detour))throw new TypeError("Invalid spare capacity option");
    WorldFlow.relief(bed,edits,[],lift);
    vector(edits,edits.length);
    for(const pair of edits)vector(pair,2);
    /** @type {Engineering} */
    const result={edits:Array.from(edits,([i,d])=>[i,d]),lift,detour,...(spare?{spare:true}:{})};
    if(Object.hasOwn(input,"strategy")){
      const s=input.strategy;
      if(!s)throw new TypeError("Missing route strategy");
      fields(s,["cost","priority","weights","source"]);
      const {cost,priority,weights,source}=s;
      occCoordinates.numeric(cost);
      occCoordinates.numeric(priority);
      if(typeof source!=="string"||source.length>8192)throw new TypeError("Invalid strategy source");
      vector(weights,bed.length);
      const checked=bed.map((_,i)=>integer(Object.hasOwn(weights,i)?weights[i]:undefined,0,999));
      result.strategy={cost,priority,weights:checked,source};
    }
    return result;
  }
  /** @param {Options} input @param {Plan} plan @returns {Options} */
  function settings(input,plan){
    const n=plan.plots.length;
    const keys=Object.keys(defaults());
    if(input&&Object.hasOwn(input,"adaptive"))keys.push("adaptive");
    fields(input,keys);
    const {demand,budget,capacity,policy,formula,bonus}=input;
    if(!["near","compact","random","formula"].includes(policy))throw new TypeError("Invalid residence policy");
    vector(demand,integer(demand.length,1,24));
    vector(bonus,bonus.length?n:0);
    occCoordinates.numeric(formula);
    /** @type {Options} */
    const options={demand:Array.from(demand,q=>integer(q,0,1587)),budget:integer(budget,0,1587),capacity:integer(capacity,1,1587),
      policy,formula,bonus:Array.from(bonus,q=>integer(q,-999,999))};
    if(Object.hasOwn(input,"adaptive")){
      const a=input.adaptive;
      if(!a||typeof a.rain!=="boolean")throw new TypeError("Invalid residence water mode");
      const works=Object.hasOwn(a,"engineering");
      fields(a,works?["rain","rule","engineering"]:["rain","rule"]);
      occCoordinates.numeric(a.rule);
      options.adaptive={rain:a.rain,rule:a.rule};
      if(works){
        if(!a.engineering)throw new TypeError("Missing engineering options");
        options.adaptive.engineering=engineering(a.engineering,plan.flow.bed);
      }
    }
    return options;
  }
  /** @param {number} n @returns {Frame} */
  function initial(n){
    const zeros=()=>Array.from({length:n},()=>0);
    return {tick:0,demand:0,served:0,waiting:0,spent:0,arrived:0,left:0,built:0,retired:0,houses:0,floors:0,vacant:0,
      heights:zeros(),occupied:zeros(),idle:zeros(),load:zeros(),score:zeros(),changed:[],prior:null};
  }
  /** @param {Plan} plan @param {Frame} frame @param {number} id */
  function path(plan,frame,id){
    const route=frame.adaptive?.engineering?.paths[id];
    if(route)return route.slice();
    return original(plan,frame.adaptive,id);
  }
  /** @param {Plan} plan @param {Adaptive|undefined} a @param {number} id */
  function original(plan,a,id){
    const chain=WorldSettlement.path(plan,id);
    if(a){
      const {roads}=a;
      const end=chain.findIndex(i=>roads.includes(i));
      if(end>=0)chain.length=end+1;
    }
    return chain;
  }
  /** @param {Plan} plan @param {Plan["flow"]} flow @param {number[]} [roads] @returns {Adaptive} */
  function district(plan,flow,roads=[]){
    return {flow,roads,streak:plan.plots.map(()=>0),closed:[],evacuated:0,opened:-1,value:0,pressure:0,usage:0,candidates:[]};
  }
  /** @param {Plan} plan @param {Adaptive} a */
  function alternatives(plan,a){
    const {plots,neighbors}=plan,water=a.flow.water,limit=plan.options.water;
    const distance=plots.map((p,i)=>water[i]<=limit&&(p.distance===0||a.roads.includes(i))?0:Infinity);
    const queue=distance.flatMap((d,i)=>d===0?[i]:[]);
    const parent=plots.map(()=>-1);
    // Search from every dry exit. Houses can end a search, but cannot serve as streets.
    for(const i of queue)for(const j of neighbors[i]){
      if(water[j]>limit||!(plots[j].limit||plots[j].kind==="lane"))continue;
      const next=distance[i]+1;
      if(next<distance[j]){
        distance[j]=next;parent[j]=i;
        if(!plots[j].limit)queue.push(j);
      }else if(next===distance[j]&&i<parent[j])parent[j]=i;
    }
    return parent;
  }
  /** @param {Plan} plan @param {Frame} frame @param {Engineering} [works] */
  function closures(plan,frame,works){
    const a=frame.adaptive;
    if(!a)return;
    if(works){
      const offset=WorldFlow.relief(a.flow.bed,works.edits,a.roads,works.lift);
      const paths=plan.plots.map((_,i)=>path(plan,frame,i));
      a.engineering={offset,paths,rerouted:[],displaced:0};
      if(works.spare){
        a.engineering.requests=[];
        a.engineering.diversions=[];
        if(works.strategy)a.engineering.strategy=works.strategy;
      }
    }
    const parent=works?.detour?alternatives(plan,a):null;
    for(const [i,p] of plan.plots.entries()){
      if(!p.limit||!path(plan,frame,i).some(j=>a.flow.water[j]>plan.options.water))continue;
      if(parent&&parent[i]>=0&&a.engineering){
        a.engineering.paths[i]=WorldRoute.trace(parent,i).reverse();
        a.engineering.rerouted.push(i);
      }else a.closed.push(i);
    }
  }
  /** @param {Plan} plan @param {Adaptation} config @param {Frame} prev @param {number} tick */
  function adapt(plan,config,prev,tick){
    const old=prev.adaptive;
    if(!old)throw new TypeError("Missing adaptive district");
    const flow=config.rain?WorldFlow.step(old.flow,plan.neighbors,old.engineering?.offset):plan.flow;
    const a=district(plan,flow,old.roads.slice());
    if(!prev.waiting)return a;
    const read=occCoordinates.numeric(config.rule);
    // Only an exit can accumulate pressure. All candidates see the same previous traffic.
    for(const [id,p] of plan.plots.entries()){
      if(p.kind!=="lane"||!old.streak[p.parent]||!prev.load[id]||old.roads.includes(id))continue;
      const depth=flow.water[id],pressure=old.streak[p.parent],usage=prev.load[id];
      if(depth>plan.options.water||flow.water[p.parent]>plan.options.water)continue;
      const score=read(usage,depth,tick,pressure,true,prev.waiting);
      if(!Number.isFinite(score))throw new RangeError("Invalid road score");
      a.candidates.push({id,usage,depth,pressure,score});
      if(score>a.value){a.opened=id;a.value=score;a.pressure=pressure;a.usage=usage;}
    }
    if(a.opened>=0)a.roads.push(a.opened);
    return a;
  }
  /** @param {Frame} frame @param {number} capacity @returns {Price|undefined} */
  function pricing(frame,capacity){
    const a=frame.adaptive,s=a?.engineering?.strategy;
    if(!a||!s)return;
    const read=occCoordinates.numeric(s.cost);
    return (id,need,exit,used)=>{
      const extra=read(used,a.flow.water[id],frame.tick,capacity-used,exit,need);
      if(!Number.isFinite(extra)||extra<0)throw new RangeError("Invalid route cost");
      return 1+s.weights[id]+extra;
    };
  }
  /** @param {Plan} plan @param {Adaptive} a @param {number[]} load @param {number} capacity
   * @param {number} start @param {number} need @param {Price} [price] @param {Step[]} [steps] */
  function available(plan,a,load,capacity,start,need,price,steps){
    const queue=[start];
    /** @type {number[]} */
    const parent=[];
    /** @type {number[]} */
    const depth=[];
    /** @type {number[]} */
    const total=[];
    parent[start]=-1;
    depth[start]=total[start]=0;
    /** @param {number} u @param {number} v */
    const order=(u,v)=>total[u]-total[v]||u-v;
    steps?.push({id:start,parent:-1,depth:0,free:capacity,state:"home",...(price?{cost:0}:{})});
    for(let k=0;k<queue.length;k++){
      const i=price?WorldRoute.take(queue,k,order):queue[k],d=depth[i]+1;
      if(price&&k){
        const exit=plan.plots[i].distance===0||a.roads.includes(i);
        steps?.push({id:i,parent:parent[i],depth:depth[i],free:capacity-load[i],state:exit?"exit":"lane",cost:total[i]});
        if(exit)return {path:WorldRoute.trace(parent,i),cost:total[i]};
      }
      for(const id of plan.neighbors[i].slice().sort((x,y)=>x-y)){
        if(parent[id]!==undefined)continue;
        const plot=plan.plots[id];
        if(plot.distance!==0&&plot.kind!=="lane")continue;
        const free=capacity-load[id];
        const state=a.flow.water[id]>plan.options.water?"water":free<need?"full":
          plot.distance===0||a.roads.includes(id)?"exit":"lane";
        parent[id]=i;
        if(price&&(state==="lane"||state==="exit")){
          // All incoming edges to this cell cost the same. Its first settled neighbour is optimal.
          total[id]=total[i]+price(id,need,state==="exit",load[id]);
          if(total[id]>Number.MAX_SAFE_INTEGER)throw new RangeError("Route cost overflow");
        }else{
          steps?.push({id,parent:i,depth:d,free,state});
          if(state==="exit")return {path:WorldRoute.trace(parent,id),cost:d};
          if(state!=="lane")continue;
        }
        queue.push(id);
        depth[id]=d;
      }
    }
    return {path:[],cost:0};
  }
  /** @param {Plan} plan @param {Frame} frame @param {number} capacity @param {number} id
   * @param {number} need @param {number} held @param {Price} [price] @param {Search} [trace] */
  function reserve(plan,frame,capacity,id,need,held,price,trace){
    const {adaptive:a,load}=frame,e=a?.engineering;
    if(!a||!e?.requests||!e.diversions)throw new TypeError("Missing route reservations");
    e.requests.push([id,need]);
    const from=e.paths[id];
    // Release only this home's share while testing a move for all its households together.
    for(let i=1;i<from.length;i++)load[from[i]]-=held;
    let kept=need,blocked=-1;
    for(let i=1;i<from.length;i++){
      const j=from[i],free=capacity-load[j];
      if(free<need&&blocked<0)blocked=j;
      kept=Math.min(kept,free);
    }
    if(blocked>=0||price){
      /** @type {Diversion} */
      const event={id,from,to:[],need,kept,blocked};
      // Test the largest feasible existing group. A failed extension leaves its prior places intact.
      const minimum=price?(held?need:Math.max(1,kept)):kept+1;
      for(let target=need;target>=minimum;target--){
        /** @type {Step[]|undefined} */
        const steps=trace?[]:undefined;
        const {path:to,cost}=available(plan,a,load,capacity,id,target,price,steps);
        if(trace&&steps&&(target===need||to.length)){
          trace.threshold=target;trace.steps=steps;trace.load=load.slice();
        }
        if(!to.length)continue;
        kept=event.kept=target;
        e.paths[id]=event.to=to;
        if(price)event.cost=cost;
        const pos=e.rerouted.indexOf(id);
        if(matches(to,original(plan,a,id))){
          if(pos!==-1)e.rerouted.splice(pos,1);
        }else if(pos===-1)e.rerouted.push(id);
        break;
      }
      e.diversions.push(event);
    }
    for(const j of e.paths[id].slice(1))load[j]=integer(load[j]+kept,0,capacity);
    return kept;
  }
  /** @param {Plan} plan @param {Frame} frame @param {number} capacity @param {number} eventIndex @param {number} [trial] */
  function search(plan,frame,capacity,eventIndex,trial){
    const a=frame.adaptive,e=a?.engineering;
    if(!a||!e?.requests||!e.diversions)throw new TypeError("Missing diversion history");
    integer(eventIndex,0,e.diversions.length-1);
    integer(capacity,1,1587);
    const scratch=initial(plan.plots.length);
    scratch.tick=frame.tick;
    scratch.adaptive=district(plan,a.flow,a.roads);
    closures(plan,scratch,{edits:[],lift:0,detour:true,spare:true,strategy:e.strategy});
    const price=pricing(scratch,capacity);
    /** @type {Search} */
    const trace={steps:[],load:[],threshold:0};
    const events=scratch.adaptive.engineering?.diversions;
    for(const [id,need] of e.requests){
      scratch.occupied[id]=reserve(plan,scratch,capacity,id,need,scratch.occupied[id],price,events?.length===eventIndex?trace:undefined);
      const event=e.diversions[eventIndex];
      if(!trace.steps.length||!matches(events?.[eventIndex],event))continue;
      if(trial===undefined)return {...trace,to:event.to.slice()};
      trace.threshold=integer(trial,1,3);
      trace.steps=[];
      const {path:to}=available(plan,a,trace.load,capacity,event.id,trial,price,trace.steps);
      return {...trace,to};
    }
    throw new TypeError("Inconsistent diversion history");
  }
  /** @param {Plan} plan @param {Frame} frame @param {number} capacity @param {number[]} [order] @param {Price} [price] */
  function traffic(plan,frame,capacity,order,price){
    const {occupied,load,adaptive:a}=frame;
    for(const i of order??occupied.keys())if(occupied[i]){
      const route=path(plan,frame,i).slice(1);
      if(order&&a?.engineering){
        const spare=a.engineering.requests?reserve(plan,frame,capacity,i,occupied[i],0,price):
          route.reduce((v,j)=>Math.min(v,capacity-load[j]),occupied[i]);
        const out=occupied[i]-spare;
        a.engineering.displaced+=out;a.evacuated+=out;frame.left+=out;
        frame.served-=out;occupied[i]=spare;
        if(a.engineering.requests)continue;
      }
      for(const j of route)load[j]=integer(load[j]+occupied[i],0,capacity);
    }
  }
  /** @param {Plan} plan @param {Frame} frame @param {number} capacity @param {number} i */
  function saturated(plan,frame,capacity,i){
    return frame.waiting>0&&frame.load[i]===capacity&&(plan.plots[i].distance===0||frame.adaptive?.roads.includes(i));
  }
  /** @param {Plan} plan @param {Options} options @param {number} tick @param {Frame} prev */
  function next(plan,options,tick,prev){
    const {plots}=plan,{policy,budget,capacity,bonus}=options;
    const frame=initial(plots.length),{occupied,heights,idle,load,score,changed}=frame;
    frame.tick=integer(tick,1,Number.MAX_SAFE_INTEGER);
    frame.demand=options.demand[(tick-1)%options.demand.length];
    frame.prior={heights:prev.heights,occupied:prev.occupied,idle:prev.idle};
    if(options.adaptive)frame.adaptive=adapt(plan,options.adaptive,prev,tick);
    if(options.adaptive&&prev.adaptive){
      const {roads,streak,flow}=prev.adaptive;
      frame.prior.adaptive=options.adaptive.rain?{roads,streak,flow}:{roads,streak};
      if(options.adaptive.rain&&options.adaptive.engineering?.lift)frame.prior.adaptive.opened=prev.adaptive.opened;
      if(prev.adaptive.engineering?.requests)frame.prior.adaptive.requests=prev.adaptive.engineering.requests;
      closures(plan,frame,options.adaptive.engineering);
    }
    const a=frame.adaptive,closed=new Set(a?.closed);
    const strategy=a?.engineering?.strategy,price=pricing(frame,capacity);
    const read=strategy||policy==="formula"?occCoordinates.numeric(strategy?.priority??options.formula):null;
    const ids=plots.flatMap((p,i)=>p.limit?[i]:[]);
    // Rank once before moving any households, so later decisions see the same scores.
    for(const i of ids){
      const p=plots[i],h=heights[i]=prev.heights[i],q=prev.occupied[i];
      const distance=a?path(plan,frame,i).length-1:p.distance;
      if(a&&closed.has(i)){a.evacuated+=q;frame.left+=q;}
      else{occupied[i]=q;frame.served+=q;}
      score[i]=read?read(distance,a?a.flow.water[i]:p.water,tick,q,h>0,p.rise)+(bonus[i]??0):
        policy==="compact"?(h>q?2:h?1:0):policy==="random"?WorldEco.draw(0,tick,i):-distance;
      if(!Number.isFinite(score[i]))throw new RangeError("Invalid residence score");
    }
    ids.sort((a,b)=>score[b]-score[a]||a-b);
    for(let k=ids.length-1;k>=0&&frame.served>frame.demand;k--){
      const i=ids[k],out=Math.min(occupied[i],frame.served-frame.demand);
      occupied[i]-=out;
      frame.left+=out;
      frame.served-=out;
    }
    if(options.adaptive?.engineering?.detour){
      // Reserve existing routes before returning households, then allocate detours in policy order.
      const detours=new Set(a?.engineering?.rerouted),returning=new Set(prev.adaptive?.engineering?.rerouted);
      /** @param {number} i */
      const rank=i=>detours.has(i)?2:returning.has(i)?1:0;
      traffic(plan,frame,capacity,ids.slice().sort((i,j)=>rank(i)-rank(j)),price);
    }else traffic(plan,frame,capacity);
    for(const i of ids){
      if(frame.served===frame.demand)break;
      if(closed.has(i)||occupied[i]===plots[i].limit)continue;
      const cost=occupied[i]<heights[i]?0:heights[i]?1:2;
      if(frame.spent+cost>budget)continue;
      if(a?.engineering?.requests){
        if(reserve(plan,frame,capacity,i,occupied[i]+1,occupied[i],price)===occupied[i])continue;
      }else{
        const route=path(plan,frame,i).slice(1);
        if(route.some(j=>load[j]>=capacity))continue;
        for(const j of route)load[j]++;
      }
      frame.spent+=cost;
      if(cost){heights[i]++;frame.built++;}
      occupied[i]++;
      frame.arrived++;
      frame.served++;
    }
    for(const [i,p] of plots.entries())if(p.limit){
      if(heights[i]>occupied[i]&&occupied[i]<=prev.occupied[i]){
        if(prev.idle[i]){heights[i]--;frame.retired++;}
        else idle[i]=1;
      }
      if(heights[i]!==prev.heights[i]||occupied[i]!==prev.occupied[i])changed.push(i);
      if(heights[i])frame.houses++;
      frame.floors+=heights[i];
    }
    frame.waiting=frame.demand-frame.served;
    frame.vacant=frame.floors-frame.served;
    if(a&&prev.adaptive)for(let i=0;i<plots.length;i++){
      if(saturated(plan,frame,capacity,i))a.streak[i]=prev.adaptive.streak[i]+1;
    }
    return frame;
  }
  /** @param {Plan} plan @param {Options} [input] @returns {Timeline} */
  function start(plan,input=defaults()){
    const n=plan.plots.length,options=settings(input,plan),base=initial(n);
    if(options.adaptive){base.adaptive=district(plan,plan.flow);closures(plan,base,options.adaptive.engineering);}
    if(options.policy==="formula"||options.adaptive?.engineering?.strategy)next(plan,options,1,base);
    return {options,frames:[base],index:0};
  }
  /** @param {Timeline} timeline */
  const current=({frames,index})=>frames[index];
  /** @param {Plan} plan @param {Timeline} timeline */
  function advance(plan,timeline){
    const {frames,index,options}=timeline;
    if(index===frames.length-1)frames.push(next(plan,options,frames[index].tick+1,frames[index]));
    if(frames.length>windowSize+1)frames.shift();
    else timeline.index++;
    return current(timeline);
  }
  /** @param {Timeline} timeline @param {number} tick */
  function seek(timeline,tick){
    const {frames}=timeline,first=frames[0].tick;
    timeline.index=integer(tick,first,first+frames.length-1)-first;
    return current(timeline);
  }
  /** @param {Frame} frame */
  function record(frame){
    if(!frame.adaptive)return frame;
    if(!frame.tick)return initial(frame.heights.length);
    // The next flow is reproducible from the one in prior, or from the fixed plan.
    const {roads,streak,closed,evacuated,opened,value,pressure,usage,candidates,engineering}=frame.adaptive;
    const extra=engineering?.diversions?{diversions:engineering.diversions}:{};
    const summary=engineering?{engineering:{rerouted:engineering.rerouted,displaced:engineering.displaced,...extra}}:{};
    return {...frame,adaptive:{roads,streak,closed,evacuated,opened,value,pressure,usage,candidates,...summary}};
  }
  /** @param {Timeline} timeline @param {boolean} [setup] */
  function save({options,frames,index},setup=false){
    const base=setup?initial(frames[0].heights.length):record(frames[0]);
    return structuredClone({options,base,index:setup?0:index,span:setup?0:frames.length-1});
  }
  /** @param {unknown} input @param {unknown} expected @returns {boolean} */
  function matches(input,expected){
    if(input===expected)return true;
    if(!input||!expected||typeof input!=="object"||typeof expected!=="object"||
        Array.isArray(input)!==Array.isArray(expected)||Reflect.ownKeys(input).length!==Reflect.ownKeys(expected).length)return false;
    const a=/** @type {Record<PropertyKey,unknown>} */(input),b=/** @type {Record<PropertyKey,unknown>} */(expected);
    return Reflect.ownKeys(b).every(k=>Object.hasOwn(a,k)&&matches(a[k],b[k]));
  }
  /** @param {Plan} plan @param {Adaptation} config @param {number} tick @param {Prior["adaptive"]} data */
  function recoverDistrict(plan,config,tick,data){
    if(!data)throw new TypeError("Missing prior district");
    const keys=config.rain?["roads","streak","flow"]:["roads","streak"];
    const works=config.engineering;
    if(config.rain&&works?.lift)keys.push("opened");
    if(works?.spare)keys.push("requests");
    fields(data,keys);
    const {roads,streak}=data,n=plan.plots.length;
    vector(roads,integer(roads.length,0,Math.min(tick-1,n)));
    vector(streak,n);
    const a=district(plan,plan.flow);
    for(const id of roads){
      const p=plan.plots[integer(id,0,n-1)];
      if(p.kind!=="lane"||a.roads.includes(id)||plan.plots[p.parent].distance!==0&&!a.roads.includes(p.parent))
        throw new TypeError("Invalid road extension");
      a.roads.push(id);
    }
    if(config.rain){
      if(!data.flow)throw new TypeError("Missing prior flow");
      vector(data.flow.bed,n);
      if(works?.lift){
        a.opened=integer(data.opened,-1,n-1);
        if(a.opened>=0&&a.opened!==roads.at(-1))throw new TypeError("Invalid last extension");
      }
      // The outlet selected at the end of this round had no effect on the incoming flow.
      const active=a.opened<0?roads:roads.slice(0,-1);
      const offset=works&&(works.edits.length||works.lift&&active.length)
        ?WorldFlow.relief(data.flow.bed,works.edits,active,works.lift):undefined;
      a.flow=WorldFlow.restore(plan.levels,plan.neighbors,data.flow,offset);
      if(a.flow.tick!==plan.tick+tick||!matches(a.flow.options,plan.flow.options))
        throw new TypeError("Inconsistent residence flow");
    }
    return a;
  }
  /** @param {Plan} plan @param {Options} options @param {number} tick @param {Prior|null} prior */
  function checkpoint(plan,options,tick,prior){
    if(!prior)throw new TypeError("Missing previous residence stock");
    const keys=["heights","occupied","idle"];
    if(options.adaptive)keys.push("adaptive");
    fields(prior,keys);
    const {heights,occupied,idle}=prior;
    for(const v of [heights,occupied,idle])vector(v,plan.plots.length);
    const prev=initial(plan.plots.length);
    prev.tick=tick-1;
    let total=0;
    for(const [i,p] of plan.plots.entries()){
      const h=prev.heights[i]=integer(heights[i],0,p.limit),q=prev.occupied[i]=integer(occupied[i],0,h);
      prev.idle[i]=integer(idle[i],0,Number(h>q));
      total+=q;
    }
    prev.demand=options.demand[(tick-2)%options.demand.length];
    prev.waiting=prev.demand-integer(total,0,prev.demand);
    if(options.adaptive){
      prev.adaptive=recoverDistrict(plan,options.adaptive,prev.tick,prior.adaptive);
      closures(plan,prev,options.adaptive.engineering);
      if(prev.adaptive.closed.some(i=>occupied[i]))throw new TypeError("Occupied flooded route");
    }
    if(options.adaptive?.engineering?.spare){
      // A late checkpoint needs the order of reservations, not unverified routes or load vectors.
      const requests=prior.adaptive?.requests;
      if(!requests)throw new TypeError("Missing prior route requests");
      const n=plan.plots.length,counts=plan.plots.map(()=>0);
      vector(requests,integer(requests.length,0,2*n));
      prev.occupied=plan.plots.map(()=>0);
      const price=pricing(prev,options.capacity);
      for(const request of requests){
        vector(request,2);
        const id=integer(request[0],0,n-1),need=integer(request[1],1,plan.plots[id].limit);
        const attempt=++counts[id];
        if(prev.adaptive?.closed.includes(id)||attempt>2||attempt===1&&need>options.capacity||
            attempt===2&&need!==prev.occupied[id]+1)
          throw new TypeError("Invalid prior route request");
        prev.occupied[id]=reserve(plan,prev,options.capacity,id,need,prev.occupied[id],price);
      }
      if(!matches(prev.occupied,occupied))throw new TypeError("Inconsistent route reservations");
    }else traffic(plan,prev,options.capacity);
    if(prev.adaptive&&prior.adaptive){
      const {demand,capacity}=options;
      let bound=prev.tick;
      // A low-demand round anywhere in the last cycle breaks every exit's streak.
      for(let k=0;k<Math.min(demand.length,prev.tick);k++){
        if(demand[(prev.tick-1-k)%demand.length]<=capacity){bound=k;break;}
      }
      for(const [i,q] of prior.adaptive.streak.entries()){
        const full=saturated(plan,prev,capacity,i);
        const age=prev.tick-prev.adaptive.roads.indexOf(i)-1;
        prev.adaptive.streak[i]=integer(q,full?1:0,full?Math.min(age,bound):0);
      }
    }
    return next(plan,options,tick,prev);
  }
  /** @param {Plan} plan @param {ReturnType<typeof save>} data */
  function restore(plan,data){
    fields(data,["options","base","index","span"]);
    if(!data.options)throw new TypeError("Missing residence options");
    const timeline=start(plan,data.options),span=integer(data.span,0,windowSize);
    const index=integer(data.index,0,span),tick=integer(data.base.tick,0,Number.MAX_SAFE_INTEGER-span);
    if(tick&&span!==windowSize)throw new RangeError("Incomplete residence window");
    // Bound the work triggered by an imported clock. Older windows carry one prior stock for a checked transition.
    const cost=timeline.options.adaptive?.rain?plan.neighbors.reduce((v,row)=>v+row.length,plan.plots.length):plan.plots.length;
    if(tick<=4096&&tick*cost<=250000){
      for(let i=0;i<tick;i++)advance(plan,timeline);
      timeline.frames=[current(timeline)];
      timeline.index=0;
    }else timeline.frames[0]=checkpoint(plan,timeline.options,tick,data.base.prior);
    if(!matches(data.base,record(timeline.frames[0])))throw new TypeError("Inconsistent residence history");
    for(let i=0;i<span;i++)advance(plan,timeline);
    timeline.index=index;
    return timeline;
  }
  /** @param {Plan} plan @param {Timeline} timeline */
  function csv(plan,timeline){
    const frame=current(timeline),{policy,capacity,budget,bonus}=timeline.options;
    const prefix=[plan.tick,plan.linkIndex,frame.tick,policy,capacity,budget,frame.demand,frame.served,frame.waiting,
      frame.arrived,frame.left,frame.spent,frame.built,frame.retired,frame.houses,frame.floors,frame.vacant];
    const rows=["water_tick,link_index,tick,policy,capacity,budget,demand,served,waiting,arrived,left,spent,built,retired,houses,floors,vacant,id,kind,distance,root,parent,rise,water,limit,previous_height,previous_occupied,bonus,score,height,occupied,idle,load,changed,path"];
    const a=frame.adaptive,changed=new Set(frame.changed);
    const works=timeline.options.adaptive?.engineering,edits=new Map(works?.edits);
    if(a)rows[0]+=",rain,flow_tick,current_water,current_distance,current_exit,current_path,closed,evacuated,road,streak,candidate_usage,candidate_depth,candidate_pressure,candidate_score,opened,value,pressure,usage";
    if(works)rows[0]+=",edit,lift,offset,effective_bed,detour,rerouted,displaced";
    if(works?.spare)rows[0]+=",spare,search,blocked,requested,kept,from_path,to_path";
    if(works?.strategy)rows[0]+=",route_weight,route_cost";
    for(const [i,p] of plan.plots.entries()){
      const original=p.distance<0?"":WorldSettlement.path(plan,i).join(" ");
      const row=[...prefix,i,p.kind,p.distance,p.root,p.parent,p.rise,p.water,p.limit,frame.prior?.heights[i]??0,
        frame.prior?.occupied[i]??0,bonus[i]??0,frame.score[i],frame.heights[i],frame.occupied[i],frame.idle[i],
        frame.load[i],+changed.has(i),original];
      if(a){
        const route=p.distance<0?[]:path(plan,frame,i),c=a.candidates.find(q=>q.id===i);
        row.push(Number(timeline.options.adaptive?.rain),a.flow.tick,a.flow.water[i],route.length-1,route.at(-1)??-1,
          route.join(" "),+a.closed.includes(i),a.evacuated,+a.roads.includes(i),a.streak[i],
          c?.usage??"",c?.depth??"",c?.pressure??"",c?.score??"",a.opened,a.value,a.pressure,a.usage);
        if(works&&a.engineering){
          const {offset,rerouted,displaced}=a.engineering;
          row.push(edits.get(i)??0,a.roads.includes(i)?works.lift:0,offset[i],a.flow.bed[i]+offset[i],
            +works.detour,+rerouted.includes(i),displaced);
          if(a.engineering.diversions){
            const attempts=a.engineering.diversions.flatMap((d,index)=>d.id===i?[{...d,index}]:[]);
            row.push(1,attempts.map(d=>d.index+1).join("|"),attempts.map(d=>d.blocked<0?"":d.blocked).join("|"),
              attempts.map(d=>d.need).join("|"),attempts.map(d=>d.kept).join("|"),
              attempts.map(d=>d.from.join(" ")).join("|"),attempts.map(d=>d.to.join(" ")).join("|"));
            if(works.strategy)row.push(works.strategy.weights[i],attempts.map(d=>d.cost??"").join("|"));
          }
        }
      }
      rows.push(row.join(","));
    }
    return rows.join("\r\n")+"\r\n";
  }
  return {defaults,start,current,advance,seek,save,restore,csv,path,search};
})();

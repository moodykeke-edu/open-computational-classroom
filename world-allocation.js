"use strict";

const WorldAllocation=(()=>{
  /** @typedef {ReturnType<typeof WorldSettlement.build>} Plan */
  /** @typedef {ReturnType<typeof WorldResidence.current>} Frame */
  /** @typedef {{id:number,path:number[],count:number}} Route */
  /** @typedef {{to:number,reverse:number,left:number,capacity:number}} Edge */
  const {integer}=WorldRoute;

  /** @param {Plan} plan @param {Frame} frame @param {number} capacity */
  function district(plan,frame,capacity){
    const n=integer(plan.plots.length,1,529),water=(frame.adaptive?.flow??plan.flow).water;
    const roads=new Set(frame.adaptive?.roads);
    const exits=plan.plots.map((p,i)=>p.distance===0||roads.has(i));
    const space=plan.plots.map((p,i)=>(exits[i]||p.kind==="lane")&&water[i]<=plan.options.water?capacity:0);
    const rooms=plan.plots.map((p,i)=>water[i]<=plan.options.water?integer(frame.heights[i],0,p.limit):0);
    const ways=plan.neighbors.map((row,i)=>!exits[i]&&(space[i]||rooms[i])?row.filter(j=>space[j]).sort((a,b)=>a-b):[]);
    return {n,ways,rooms,space,exits};
  }

  /** @param {ReturnType<typeof district>} graph @param {number} demand */
  function flow({n,ways,rooms,space,exits},demand){
    const source=n*2,entry=source+1,sink=entry+1;
    /** @type {Edge[][]} */
    const edges=Array.from({length:sink+1},()=>[]);
    /** @param {number} u @param {number} v @param {number} q */
    function link(u,v,q){
      const reverse=edges[v].length;
      edges[v].push({to:u,reverse:edges[u].length,left:0,capacity:0});
      edges[u].push({to:v,reverse,left:q,capacity:q});
    }
    link(source,entry,demand);
    // Split each street into an entrance and an exit. Only the internal edge consumes capacity.
    for(let i=0;i<n;i++){
      if(rooms[i])link(entry,n+i,rooms[i]);
      else if(space[i])link(i,n+i,space[i]);
      else continue;
      if(exits[i])link(n+i,sink,demand+1);
      else for(const j of ways[i])if(space[j])link(n+i,j,demand+1);
    }
    const depth=new Int32Array(edges.length),next=new Int32Array(edges.length);
    function levels(){
      depth.fill(-1);
      depth[source]=0;
      const queue=[source];
      for(const u of queue)for(const e of edges[u])if(e.left&&depth[e.to]===-1){
        depth[e.to]=depth[u]+1;
        queue.push(e.to);
      }
      return depth[sink]!==-1;
    }
    /** @param {number} u @param {number} amount @returns {number} */
    function push(u,amount){
      if(u===sink)return amount;
      for(;next[u]<edges[u].length;next[u]++){
        const e=edges[u][next[u]];
        if(!e.left||depth[u]+1!==depth[e.to])continue;
        const sent=push(e.to,Math.min(amount,e.left));
        if(!sent)continue;
        e.left-=sent;
        edges[e.to][e.reverse].left+=sent;
        return sent;
      }
      return 0;
    }
    let value=0;
    while(levels()){
      next.fill(0);
      for(let sent=push(source,demand);sent;sent=push(source,demand))value+=sent;
    }
    const cutDemand=depth[entry]===-1?demand:0;
    const cutHomes=rooms.flatMap((r,i)=>r&&depth[entry]>=0&&depth[n+i]===-1?[i]:[]);
    const cut=space.flatMap((c,i)=>c&&depth[i]>=0&&depth[n+i]===-1?[i]:[]);

    // Read positive flow only. Circulations left by residual edges need no households.
    /** @type {Route[]} */
    const routes=[];
    const seen=new Int32Array(edges.length);
    /** @param {number} u @param {number} amount @param {number[]} path @returns {number} */
    function take(u,amount,path){
      if(u===sink)return amount;
      seen[u]=routes.length+1;
      for(const e of edges[u]){
        if(e.left>=e.capacity||seen[e.to]===seen[u])continue;
        const used=take(e.to,Math.min(amount,e.capacity-e.left),path);
        if(used){
          e.left+=used;
          if(u<n)path.push(u);
          return used;
        }
      }
      return 0;
    }
    for(const e of edges[entry])while(e.capacity>e.left){
      /** @type {number[]} */
      const path=[];
      const count=take(e.to,e.capacity-e.left,path),id=e.to-n;
      if(!count)throw new Error("Missing flow path");
      e.left+=count;
      routes.push({id,count,path:[id,...path.reverse()]});
    }
    return {value,routes,cut,cutHomes,cutDemand};
  }

  /** @param {Plan} plan @param {Frame} frame @param {number} capacity */
  function solve(plan,frame,capacity){
    integer(capacity,1,1587);
    const demand=integer(frame.demand,0,1587);
    const graph=district(plan,frame,capacity),{space,rooms,exits,ways,n}=graph;
    const {value:upper,routes:split,cut,cutHomes,cutDemand}=flow(graph,demand);
    const free=space.slice();
    let served=0;
    /** @type {Route[]} */
    let routes=[];
    for(let id=0;id<n;id++){
      const count=frame.occupied[id];
      if(!count||count>rooms[id]||served+count>demand)continue;
      const path=WorldResidence.path(plan,frame,id);
      if(path[0]!==id||!exits[path[path.length-1]]||new Set(path).size!==path.length||
        path.slice(1).some((v,j)=>!ways[path[j]].includes(v)||free[v]<count))continue;
      for(const j of path.slice(1))free[j]-=count;
      routes.push({id,count,path});
      served+=count;
    }
    let branches=0,visits=0,stopped=false;
    const budget=Math.min(1024,Math.max(12,Math.floor(48000/(n+ways.reduce((q,row)=>q+row.length,0)))));
    /** @type {Route[]} */
    const fixed=[];
    /** @param {number} assigned @param {ReturnType<typeof flow>} bound */
    function explore(assigned,bound){
      const goal=assigned+bound.value;
      if(goal<=served)return;
      /** @type {Map<number,Route>} */
      const single=new Map();
      let problem=-1;
      for(const r of bound.routes){
        const prev=single.get(r.id);
        if(prev&&(problem<0||ways[r.id].length<ways[problem].length))problem=r.id;
        if(!prev||r.count>prev.count)single.set(r.id,r);
      }
      const kept=Array.from(single.values()),total=assigned+kept.reduce((q,r)=>q+r.count,0);
      if(total>served){
        routes=[...fixed,...kept];
        served=total;
      }
      if(served===goal)return;

      // Enumerate only the split home. Every one-route solution either leaves it
      // empty or uses one simple path; a shortcut can only release other cells.
      const id=problem,limit=rooms[id],path=[id];
      rooms[id]=0;
      const rest=rooms.reduce((q,r)=>q+r,0);
      /** @param {number} count */
      function branch(count){
        if(assigned+count+rest<=served)return;
        if(branches>=budget){stopped=true;return;}
        branches++;
        if(count)fixed.push({id,count,path:path.slice()});
        explore(assigned+count,flow(graph,demand-assigned-count));
        if(count)fixed.pop();
      }
      /** @param {number} u @param {number} count */
      function walk(u,count){
        for(const j of ways[u]){
          if(stopped||served>=goal)return;
          if(++visits>24000){stopped=true;return;}
          if(space[j]<count||path.includes(j)||path.some(i=>i!==u&&ways[i].includes(j)))continue;
          path.push(j);
          space[j]-=count;
          if(exits[j])branch(count);
          else walk(j,count);
          space[j]+=count;
          path.pop();
        }
      }
      for(let q=Math.min(limit,bound.value);q>0&&!stopped&&served<goal;q--)walk(id,q);
      if(!stopped&&served<goal)branch(0);
      rooms[id]=limit;
    }
    // A home has to use at least one street, even if its neighbours are all exits.
    const capped=rooms.some(q=>q>capacity);
    if(capped)for(let i=0;i<n;i++)rooms[i]=Math.min(rooms[i],capacity);
    if(served<upper)explore(0,capped?flow(graph,demand):{value:upper,routes:split,cut,cutHomes,cutDemand});
    return {served,upper,exact:!stopped||served===upper,routes,split,cut,cutHomes,cutDemand,branches};
  }
  /** @param {Plan} plan @param {ReturnType<typeof WorldResidence.start>} track @param {boolean} [english] */
  function report(plan,track,english=false){
    const frame=WorldResidence.current(track),{capacity}=track.options,{tick,demand,served:actual}=frame;
    const {served,upper,exact,routes,split,cut,cutHomes,cutDemand,branches}=solve(plan,frame,capacity);
    const title=english?
      `Current ${actual} → One-route ${exact?"optimum":"feasible total"} ${served} → Split limit ${upper}`:
      `实住 ${actual} → 同路${exact?"最优":"可行"} ${served} → 分路上限 ${upper}`;
    const rows=[english?["Home","Current","One route per home","Split routes"]:["住宅编号","实住","同楼同路","允许分路"]];
    const lines=["tick,demand,capacity,water_limit,current,one_route,split_limit,exact,branches,cut_demand,id,kind,neighbors,exit,water,height,cut_home,cut_cell,current_count,current_path,one_count,one_path,split_counts,split_paths"];
    const prefix=[tick,demand,capacity,plan.options.water,actual,served,upper,+exact,branches,cutDemand];
    const water=(frame.adaptive?.flow??plan.flow).water;
    const one=new Map(routes.map(r=>[r.id,r]));
    /** @type {Route[][]} */
    const groups=plan.plots.map(()=>[]);
    for(const r of split)groups[r.id].push(r);
    /** @param {Route} r */
    const show=r=>r.count+" × "+r.path.join(" → ");
    let divided="",added="",wet=false;
    for(const [id,p] of plan.plots.entries()){
      const count=frame.occupied[id],path=count?WorldResidence.path(plan,frame,id):[];
      const exit=p.distance===0||!!frame.adaptive?.roads.includes(id),single=one.get(id),parts=groups[id];
      if(count||single||parts.length){
        const before=count?show({id,count,path}):"—",after=single?show(single):"—";
        rows.push([String(id),before,after,parts.map(show).join("\n")||"—"]);
        if(path.some(i=>water[i]>plan.options.water))wet=true;
        if(parts.length>1&&!divided)divided=english?
          `Home ${id} uses ${parts.length} routes in the split solution.`:`${id} 号住宅在分路方案中使用 ${parts.length} 条路线。`;
        if(single&&single.count>count&&!added)added=english?
          `Home ${id} goes from ${count} to ${single.count} households via ${single.path.join(" → ")}.`:
          `${id} 号住宅从 ${count} 户增至 ${single.count} 户，共用路线 ${single.path.join(" → ")}。`;
      }
      lines.push([...prefix,id,p.kind,plan.neighbors[id].join(" "),+exit,water[id],frame.heights[id],
        +cutHomes.includes(id),+cut.includes(id),count,path.join(" "),single?.count??0,single?.path.join(" ")??"",
        parts.map(r=>r.count).join("|"),parts.map(r=>r.path.join(" ")).join("|")].join(","));
    }
    const homes=cutHomes.reduce((total,id)=>total+frame.heights[id],0);
    const cells=cut.length?" ("+cut.slice(0,6).join(", ")+(cut.length>6?"…":"")+")":"";
    const example=added||divided;
    const summary=[
      english?`Round ${tick} · Reassign up to ${demand} households across existing floors. Water and exits stay fixed. Each lane or exit cell carries up to ${capacity} households. Routes cannot cross other homes.`:
        `第 ${tick} 轮 · 需求 ${demand} 户。固定水深和出口，允许在已建楼层间重新安置。每格巷道或出口最多通行 ${capacity} 户，路线不得穿过其他住宅。`,
      wet?(english?`Some current routes cross cells above the water limit (${plan.options.water}). Both benchmarks exclude those cells.`:
        `部分实住路线经过水深超过 ${plan.options.water} 的格子。两种重新安置方案均避开这些格子。`):"",
      !exact?(english?`Search budget reached. The one-route optimum lies between ${served} and ${upper}.`:
        `已达搜索预算，同楼同路最优值仍在 ${served} 至 ${upper} 户之间。`):"",
      english?`Split minimum cut · Demand ${cutDemand} + home capacity ${homes} + ${cut.length} street cells${cells} × ${capacity} = ${upper} households.`:
        `分路最小割 · 需求边 ${cutDemand} + 住宅容量 ${homes} + 通行格 ${cut.length}${cells} × ${capacity} = ${upper} 户。`,
      (english?"Households × route. ":"户数 × 路线。")+example
    ].filter(Boolean).join("\n");
    return {title,summary,csv:lines.join("\r\n")+"\r\n",rows};
  }
  return {solve,report};
})();

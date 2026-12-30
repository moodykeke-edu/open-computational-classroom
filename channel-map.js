"use strict";

const ChannelMap=(()=>{
  const {width,height}=Territory;
  const cells=Array.from({length:width*height},(_,i)=>({x:i%width,y:Math.floor(i/width)}));
  const neighbors=cells.map((_,i)=>Territory.neighbors(i,0));
  const {mirror}=Territory;
  const keys=["bfs","dijkstra","astar"];

  const budget=8;
  function create(seed=13,edits=[]){
    const {owners,goals}=Territory.create({mode:"duel",seed});
    const random=WorldGrid.random(seed*4);
    const costs=owners.map(owner=>owner<0?0:1);
    owners.forEach((owner,i)=>{
      if(owner!==0||goals.includes(i)||mirror(i)<i)return;
      const roll=random();
      costs[i]=costs[mirror(i)]=roll<.12?5:roll<.34?3:1;
    });
    const map={seed,costs,goals,starts:Territory.starts.slice()};
    if(!Array.isArray(edits)||edits.length>budget)throw new RangeError("budget");
    if(!edits.length)return map;
    let prior=-1,spent=0;
    for(const pair of edits){
      if(!Array.isArray(pair)||pair.length!==2)throw new RangeError("cell");
      const [id,value]=pair;
      WorldRoute.integer(id,0,cells.length-1);
      if(id<=prior||id>mirror(id)||goals.includes(id)||map.starts.includes(id))throw new RangeError("cell");
      if(![0,1,3,5].includes(value)||costs[id]===value)throw new RangeError("cost");
      spent+=!costs[id]?3:!value?2:1;
      if(spent>budget)throw new RangeError("budget");
      costs[id]=costs[mirror(id)]=value;
      prior=id;
    }
    const walls=new Set(costs.flatMap((v,i)=>v?[]:[i]));
    if(!Territory.connected(walls))throw new RangeError("cut");
    return {...map,spent};
  }

  function energy({costs},path){
    if(!Array.isArray(path)||!path.length)throw new RangeError("Expected a channel path");
    let total=0;
    for(let k=0;k<path.length;k++){
      const id=WorldRoute.integer(path[k],0,cells.length-1);
      if(![1,3,5].includes(costs[id])||k&&!neighbors[path[k-1]].includes(id))
        throw new RangeError("Invalid channel crossing");
      if(k)total+=costs[id];
    }
    return total;
  }

  function plan({costs},start,goal){
    WorldRoute.integer(start,0,cells.length-1);
    WorldRoute.integer(goal,0,cells.length-1);
    if(!Array.isArray(costs)||costs.length!==cells.length||costs.some(c=>![0,1,3,5].includes(c)))
      throw new RangeError("Invalid channel map");
    // Use the same local numbering from either port, including ties in WorldRoute.
    const flip=(start-mirror(start)||goal-mirror(goal))>0;
    const local=flip?costs.map((_,i)=>costs[mirror(i)]):costs;
    const levels=local.map(c=>c?1:0);
    const run={grid:{cells},neighbors,levels,solution:{domains:levels.map(z=>1+z)}};
    const frame={tick:0,bed:levels,water:local.map(c=>c?c-1:0)};
    const result=WorldRoute.build(run,frame,null,{
      start:flip?mirror(start):start,goal:flip?mirror(goal):goal,
      roads:false,slope:false,water:true,plants:false
    });
    if(flip){
      result.options.start=start;
      result.options.goal=goal;
      result.passable=result.passable.map((_,i)=>result.passable[mirror(i)]);
      result.h=result.h.map((_,i)=>result.h[mirror(i)]);
      for(const key of keys){
        const route=result[key];
        route.path=route.path.map(mirror);
        route.events=route.events.map(({id,push})=>({id:mirror(id),push:push.map(mirror)}));
      }
    }
    return result;
  }

  function inspect(map,result,key,index){
    const step=WorldRoute.replay(result,key,index);
    const g=step.path.length?energy(map,step.path):0;
    return {...step,g,h:result.h[step.current<0?result.options.start:step.current]};
  }
  function evidence(result,key,index){
    if(!keys.includes(key))throw new RangeError("Invalid hidden search");
    WorldRoute.integer(index,1,result[key].events.length);
    const order=result[key].events.slice(0,index).map(event=>event.id);
    const matches=keys.filter(k=>order.every((id,i)=>result[k].events[i]?.id===id));
    return {order,matches,answer:matches.length===1?matches[0]:"unknown"};
  }
  return {create,energy,plan,inspect,evidence,budget};
})();

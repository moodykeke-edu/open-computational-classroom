"use strict";

const Territory = (() => {
  const width=11,height=7,size=width*height;
  const starts=[33,43], beacons=[13,57,38,19,63];
  const modes=["solo","coop","duel","cpu"], algorithms=["bfs","dfs","greedy"];
  const column=i=>i%width, row=i=>Math.floor(i/width);
  const name=i=>String.fromCharCode(65+column(i))+(row(i)+1);
  const mirror=i=>i+width-1-2*column(i);
  const distance=(a,b)=>Math.abs(column(a)-column(b))+Math.abs(row(a)-row(b));
  function neighbors(i,side) {
    const dx=side ? -1 : 1;
    return [i+dx,i-width,i+width,i-dx].filter(j=>j>=0&&j<size&&distance(i,j)===1);
  }
  function connected(blocks) {
    const seen=new Set([starts[0]]);
    for(const id of seen) {
      for(const j of neighbors(id,0)) if(!blocks.has(j)) seen.add(j);
    }
    return seen.size+blocks.size===size;
  }
  function reefs(seed) {
    const blocks=new Set();
    // Read the seed as successive positions in the available columns, then mirror.
    seed*=7;
    for(let y=0;y<height;y++){
      const choices=[1,2,3,4].map(x=>y*width+x).filter(i=>!beacons.includes(i));
      if(y===height-1) choices.push(null);
      const offset=seed%choices.length;
      seed=Math.floor(seed/choices.length);
      for(let i=0;i<choices.length;i++) {
        const id=choices[(i+offset)%choices.length];
        if(id===null) break;
        blocks.add(id).add(mirror(id));
        if(connected(blocks)) break;
        blocks.delete(id);
        blocks.delete(mirror(id));
      }
    }
    return blocks;
  }
  function create({mode="solo",strategy="bfs",rival="greedy",seed=13}={}) {
    if(!modes.includes(mode)||![strategy,rival].every(a=>algorithms.includes(a))||
       !Number.isSafeInteger(seed)||seed<0||seed>9999) throw new RangeError("Invalid island setup");
    const teams=mode==="solo"?1:2;
    const owners=Array(size).fill(0);
    const order=Array(size).fill(0);
    for(const i of reefs(seed)) owners[i]=-1;
    const visits=starts.slice(0,teams).map((id,side)=>{
      owners[id]=1<<side;
      return [{id,depth:0}];
    });
    const state={mode,seed,algorithms:[strategy,rival].slice(0,teams),teams,owners,order,visits,
      goals:mode==="solo"?beacons.slice(0,3):beacons.slice(),
      limit:mode==="solo"?28:18,tick:0,status:"playing"};
    // A generated co-op map always has at least one playable route within its deadline.
    if(mode==="coop"){
      let probe={...state,algorithms:["greedy","greedy"],limit:size};
      while(probe.status==="playing") probe=step(probe);
      if(probe.status!=="win") throw new RangeError("Unreachable island mission");
      state.limit=Math.max(state.limit,probe.tick);
    }
    return state;
  }
  function frontier(s,side) {
    const algorithm=s.algorithms[side], visits=s.visits[side];
    if(!visits) throw new RangeError("Invalid island player");
    if(s.status!=="playing") return [];
    const candidates=new Map();
    // A closed DFS branch stays closed. The newest expandable visit is the stack top.
    for(let k=0;k<visits.length;k++){
      const {id:from,depth}=visits[algorithm==="dfs"?visits.length-1-k:k];
      for(const id of neighbors(from,side)){
        if(s.owners[id]!==0||candidates.has(id)) continue;
        candidates.set(id,{id,from,depth:depth+1});
      }
      if(algorithm==="dfs"&&candidates.size) break;
    }
    const goals=s.goals.filter(i=>s.owners[i]===0);
    if(!goals.length) goals.push(starts[1-side]);
    const list=Array.from(candidates.values());
    for(const cell of list) {
      cell.priority=algorithm==="greedy"?Math.min(...goals.map(g=>distance(cell.id,g))):cell.depth;
    }
    const first=Math.min(...list.map(c=>c.priority));
    return list.filter(c=>c.priority===first);
  }
  function score(s) {
    const points=Array(s.teams).fill(0);
    let islands=0,lit=0;
    s.owners.forEach((owner,id)=>{
      if(owner<=0) return;
      const beacon=s.goals.includes(id);
      if(beacon) lit++;
      islands++;
      const value=(beacon?5:1)/(owner===3?2:1);
      for(let side=0;side<s.teams;side++) if(owner&(1<<side)) points[side]+=value;
    });
    return {points,islands,lit};
  }
  function outcome(s) {
    const {points,lit}=score(s);
    const mission=s.mode==="solo"||s.mode==="coop";
    if(mission && progress(s,lit).done) return "win";
    if(s.tick<s.limit && s.visits.some((_,side)=>frontier(s,side).length)) return "playing";
    if(mission) return "fail";
    return points[0]===points[1]?"draw":points[0]>points[1]?"a":"b";
  }
  function choose(s,side) {
    const list=frontier(s,side);
    if(!list.length) return null;
    if(s.mode!=="cpu"||side===0) return list[0].id;
    // Break equal priorities by racing for contested land and keeping exits open.
    const threatened=new Set(frontier(s,0).map(c=>c.id));
    const value=id=>(s.goals.includes(id)?10:0)+(threatened.has(id)?4:0)+
      neighbors(id,side).filter(j=>s.owners[j]===0).length;
    return list.reduce((best,c)=>value(c.id)>value(best.id)?c:best).id;
  }
  function step(s,choices=[]) {
    if(s.status!=="playing"||!Array.isArray(choices)||choices.length>s.teams||
      (s.mode==="cpu"&&choices[1]!==undefined)) throw new RangeError("Invalid island turn");
    const next={...s,tick:s.tick+1,owners:s.owners.slice(),order:s.order.slice(),visits:[]};
    next.visits=s.visits.map((visits,side)=>{
      const list=frontier(s,side);
      const id=choices[side]===undefined?choose(s,side):choices[side];
      if(!list.length&&id===null) return visits.slice();
      const cell=list.find(c=>c.id===id);
      if(!cell) throw new RangeError("Choose a highlighted island");
      next.owners[id]|=1<<side;
      next.order[id]=next.tick;
      return [...visits,{id,from:cell.from,depth:cell.depth}];
    });
    next.status=outcome(next);
    return next;
  }
  function progress(s,lit=score(s).lit){
    if(s.task==="survey"){
      const count=s.targets.filter(i=>s.owners[i]>0).length;
      return {count,total:s.targets.length,done:count===s.targets.length};
    }
    if(s.task==="east"){
      const count=Math.max(...s.visits[0].map(c=>column(c.id)));
      return {count,total:width-1,done:count===width-1};
    }
    return {count:lit,total:s.goals.length,done:lit===s.goals.length};
  }
  function compare(seed,task="beacons"){
    if(!["beacons","survey","east"].includes(task))throw new RangeError("Unknown objective");
    const runs=algorithms.map(strategy=>{
      let current=create({mode:"solo",strategy,seed});
      // Only change the finish line. The search policies receive the same beacon map.
      const near=i=>neighbors(i,0).filter(j=>current.owners[j]===0);
      const first=near(starts[0]);
      current={...current,task,targets:task==="survey"?Array.from(new Set([...first,...first.flatMap(near)])):[]};
      const frames=[current];
      while(current.status==="playing"){
        current=step(current);
        frames.push(current);
      }
      return frames;
    });
    const end=Math.max(...runs.map(r=>r.length-1));
    const frame=(i,t)=>runs[i][Math.min(t,runs[i].length-1)];
    let fork=0;
    for(let t=1;t<=end;t++){
      const latest=runs.map((_,i)=>{
        const path=frame(i,t).visits[0];
        return path[path.length-1].id;
      });
      if(new Set(latest).size>1){fork=t;break;}
    }
    return {runs,end,fork,task};
  }
  return {width,height,starts,algorithms,modes,name,neighbors,connected,mirror,distance,create,frontier,score,choose,step,compare,progress};
})();

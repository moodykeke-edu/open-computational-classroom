"use strict";

const Cargo=(()=>{
  const modes=["solo","coop","duel","cpu"],algorithms=["bubble","insertion","cocktail","optimal"];
  const size=6,boostCost=3;
  const gap=(row,i)=>Number.isInteger(i)&&i>=0&&i<size-1&&row[i]>row[i+1];
  function inversions(row){
    let count=0;
    for(let i=0;i<size;i++)for(let j=i+1;j<size;j++)if(row[i]>row[j])count++;
    return count;
  }
  function shuffled(seed){
    const random=WorldGrid.random(seed*2),row=Array.from({length:size},(_,i)=>i+1);
    for(let i=size-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [row[i],row[j]]=[row[j],row[i]];
    }
    // Avoid serving an already solved or one-move challenge.
    return inversions(row)<4?row.reverse():row;
  }
  function quote({row,crane},i,boost=false){
    if(!gap(row,i)||typeof boost!=="boolean")throw new RangeError("Select inverted neighbours");
    const distance=Math.abs(crane-i);
    if(boost&&!distance)throw new RangeError("Already at hook");
    const load=row[i]+row[i+1];
    return {i,boost,distance,load,ticks:boost?1:distance+1,energy:load+distance+(boost?boostCost:0)};
  }
  function swapped(row,i){
    const next=row.slice();
    [next[i],next[i+1]]=[row[i+1],row[i]];
    return next;
  }
  const start=row=>({row:row.slice(),crane:0,energy:0,ticks:0,moves:0,remaining:inversions(row)});
  function step(state,i,boost=false){
    const cost=quote(state,i,boost);
    return {row:swapped(state.row,i),crane:i,energy:state.energy+cost.energy,
      ticks:state.ticks+cost.ticks,moves:state.moves+1,remaining:state.remaining-1};
  }
  // Only exchanges move the hook. Reading the printed numbers costs no crane time.
  function order(row,algorithm){
    const a=row.slice(),swaps=[];
    function compare(i){
      if(!gap(a,i))return false;
      [a[i],a[i+1]]=[a[i+1],a[i]];
      swaps.push(i);
      return true;
    }
    if(algorithm==="insertion"){
      for(let i=1;i<size;i++)for(let j=i-1;j>=0;j--)if(!compare(j))break;
    }else if(algorithm==="bubble"||algorithm==="cocktail"){
      for(let lo=0,hi=size-1;lo<hi;hi--){
        for(let i=lo;i<hi;i++)compare(i);
        if(algorithm==="cocktail"){
          for(let i=hi-2;i>=lo;i--)compare(i);
          lo++;
        }
      }
    }else throw new RangeError("Unknown sort");
    return swaps;
  }
  // For a prescribed order, accelerating the longest trips first saves the most
  // ticks per boost. All boosts cost the same.
  function schedule(row,algorithm,deadline){
    const swaps=order(row,algorithm);
    const runs=swaps.map((i,j)=>({j,d:Math.abs(i-(j?swaps[j-1]:0))}));
    let total=runs.reduce((n,r)=>n+1+r.d,0);
    const fast=new Set();
    for(const {j,d} of runs.sort((a,b)=>b.d-a.d)){
      if(total<=deadline)break;
      fast.add(j);
      total-=d;
    }
    return swaps.map((i,j)=>({i,boost:fast.has(j)}));
  }
  // Each legal move removes exactly one inversion. The state graph is acyclic.
  // Keep the least-energy suffix within the remaining ticks, breaking ties by time.
  function best(state,deadline){
    const memo=new Map();
    function visit(row,crane,limit,left){
      if(limit<left)return null;
      if(!left)return {energy:0,ticks:0,moves:[]};
      const key=row.join("")+"-"+crane+"-"+limit;
      if(memo.has(key))return memo.get(key);
      let plan=null;
      for(let i=0;i<size-1;i++)if(gap(row,i)){
        const next=swapped(row,i);
        for(const boost of [false,true]){
          if(boost&&i===crane)continue;
          const cost=quote({row,crane},i,boost);
          const suffix=visit(next,i,limit-cost.ticks,left-1);
          if(!suffix)continue;
          const energy=cost.energy+suffix.energy,ticks=cost.ticks+suffix.ticks;
          if(!plan||energy<plan.energy||energy===plan.energy&&ticks<plan.ticks)
            plan={energy,ticks,moves:[{i,boost},...suffix.moves]};
        }
      }
      memo.set(key,plan);
      return plan;
    }
    return visit(state.row,state.crane,deadline-state.ticks,state.remaining);
  }
  function create({seed=13,level=1,mode="solo"}={}){
    if(!Number.isSafeInteger(seed)||seed<0||seed>9999||![1,2,3].includes(level)||!modes.includes(mode))
      throw new RangeError("Invalid cargo challenge");
    const row=shuffled(seed),initial=start(row),n=initial.remaining;
    const deadline=n+[n*2,Math.floor(n*.8),Math.floor(n*.45)][level-1];
    const optimal=best(initial,deadline);
    return {seed,mode,level,row,deadline,optimal,budget:optimal.energy+[10,5,1][level-1]};
  }
  function trial(game,moves){
    if(!Array.isArray(moves)||moves.length>inversions(game.row))throw new RangeError("Invalid manifest");
    let state=start(game.row);
    const frames=[state];
    for(const {i,boost} of moves){
      if(typeof boost!=="boolean")throw new RangeError("Missing speed");
      state=step(state,i,boost);
      frames.push(state);
    }
    const complete=!state.remaining;
    const over=Math.max(0,state.ticks-game.deadline)+Math.max(0,state.energy-game.budget);
    const won=complete&&!over;
    const stars=won?(state.energy===game.optimal.energy?3:state.energy<=game.optimal.energy+3?2:1):0;
    return {frames,state,complete,won,over,stars};
  }
  function auto(game,algorithm){
    const moves=algorithm==="optimal"?game.optimal.moves:schedule(game.row,algorithm,game.deadline);
    return {...trial(game,moves),moves};
  }
  function rank(a,b){
    if(!a.complete||!b.complete)throw new RangeError("Finish both shifts");
    return Math.sign(a.over-b.over||a.state.energy-b.state.energy||a.state.ticks-b.state.ticks);
  }
  function rival(game){
    const options=algorithms.slice(0,game.level===1?1:game.level===2?3:4);
    return options.map(key=>({key,...auto(game,key)})).sort(rank)[0];
  }
  return {modes,algorithms,size,boostCost,gap,inversions,quote,step,start,create,best,trial,auto,rank,rival};
})();

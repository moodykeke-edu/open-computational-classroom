"use strict";

const HarborMap=(()=>{
  const {width,height,mirror}=Territory,size=width*height;
  const cells=Array.from({length:size},(_,id)=>({x:id%width,y:Math.floor(id/width)}));
  const neighbors=cells.map((_,id)=>Territory.neighbors(id,0));
  const ports=[width,width*3,width*5];
  const edge=id=>cells[id].x===0||cells[id].x===width-1;
  const fixed=id=>edge(id)?cells[id].y%2:Harbor.slots.some(row=>row.includes(id))?0:null;
  const editable=id=>Number.isInteger(id)&&id>=0&&id<size&&fixed(id)===null;
  const check=(ok,reason)=>{if(!ok)throw new RangeError(reason);};
  function connected(grid){
    // Other berths may not serve as stepping stones along either coast.
    for(const start of ports){
      const seen=new Set([start]),goal=mirror(start);
      for(const id of seen){
        if(id===goal)break;
        for(const j of neighbors[id])if(grid[j]&&(!edge(j)||j===goal))seen.add(j);
      }
      if(!seen.has(goal))return false;
    }
    return true;
  }
  function validate(grid){
    check(Array.isArray(grid)&&grid.length===size,"grid");
    for(let id=0;id<size;id++){
      const lock=fixed(id);
      check(lock===null?[0,1,3].includes(grid[id]):grid[id]===lock,"cell");
    }
    check(connected(grid),"cut");
    return grid.slice();
  }
  function config(input={}){
    const defaults=Harbor.defaults;
    check(input&&typeof input==="object"&&!Array.isArray(input)&&
      Object.keys(input).every(key=>Object.hasOwn(defaults,key)),"config");
    const {grid,risk,life,income,bank,waves}={...defaults,...input};
    check([0,2,5].includes(risk),"risk");
    for(const [key,n,min,max] of [["life",life,12,48],["income",income,5,12],["bank",bank,0,6],["waves",waves,3,10]])
      check(Number.isSafeInteger(n)&&n>=min&&n<=max,key);
    return {grid:grid===null?null:validate(grid),risk,life,income,bank,waves};
  }
  function fresh(seed=13){
    check(Number.isSafeInteger(seed)&&seed>=0&&seed<=9999,"seed");
    const random=WorldGrid.random(seed*9);
    const grid=cells.map((_,i)=>fixed(i)??1);
    for(let i=0;i<size;i++){
      const j=mirror(i);
      if(i>j||!editable(i))continue;
      const value=random();
      if(value<.15){
        grid[i]=grid[j]=0;
        if(!connected(grid))grid[i]=grid[j]=1;
      }else if(value<.33)grid[i]=grid[j]=3;
    }
    return grid;
  }
  function edit(grid,id,value,symmetric=true){
    check(editable(id)&&[0,1,3].includes(value)&&typeof symmetric==="boolean","cell");
    const copy=validate(grid);
    copy[id]=value;
    if(symmetric)copy[mirror(id)]=value;
    check(connected(copy),"cut");
    return copy;
  }
  const covers=(from,to)=>Math.abs(cells[from].x-cells[to].x)<=1&&Math.abs(cells[from].y-cells[to].y)<=1;
  const memo=new Map();
  const algorithms=["astar","bfs","dfs","dijkstra"];
  function depth(land,water,start,goal){
    const events=[],parent=new Map([[start,-1]]),path=[];
    function visit(id){
      events.push({id});
      path.push(id);
      if(id===goal)return true;
      for(const child of neighbors[id]){
        if(!land[child]||parent.has(child))continue;
        parent.set(child,id);
        if(visit(child))return true;
      }
      path.pop();
      return false;
    }
    visit(start);
    return {path,events,cost:path.slice(1).reduce((n,i)=>n+1+water[i],0)};
  }
  function route(s,side,lane,kind="swift",algorithm="astar"){
    check(algorithms.includes(algorithm),"algorithm");
    check([0,1].includes(side)&&[0,1,2].includes(lane),"route");
    const {grid,risk,waves}=s.config,pace=Harbor.fleet(kind,s.round,waves).pace;
    const start=ports[lane],goal=mirror(start);
    const world=id=>side?mirror(id):id;
    if(!grid){
      const path=Array.from({length:width},(_,i)=>world(start+i));
      return {path,time:(width-1)*pace+path.filter(i=>s.slow.includes(i)).length,risk:0};
    }
    const guards=s.towers[1-side],levels=guards.map(g=>g?.level??0);
    const key=[algorithm,grid.join(""),side,lane,pace,risk,risk?levels.join(""):""].join("/");
    let cached=memo.get(key);
    if(!cached){
      // Number cells from the attacker's shore so ties mirror across the map.
      const terrain=cells.map((_,i)=>edge(i)?Number(i===start||i===goal):grid[world(i)]);
      const land=terrain.map(v=>v?1:0);
      const run={grid:{cells},neighbors,levels:land,solution:{domains:land.map(n=>n+1)}};
      const water=terrain.map((v,id)=>{
        if(!v)return 0;
        let extra=0;
        for(let i=0;i<levels.length;i++)if(covers(Harbor.slots[1][i],id))extra+=risk*levels[i];
        return Math.min(8,pace-1+Number(v===3)+extra);
      });
      const frame={tick:0,water,bed:land};
      const result=WorldRoute.build(run,frame,null,{start,goal,roads:false,slope:false,water:true,plants:false});
      const {path,cost,events}=algorithm==="dfs"?depth(land,water,start,goal):result[algorithm];
      check(path.length,"cut");
      const time=(path.length-1)*pace+path.filter(i=>terrain[i]===3).length;
      cached={path:path.map(world),time,risk:cost-time,expanded:events.length};
      if(memo.size>=2048)memo.delete(memo.keys().next().value);
      memo.set(key,cached);
    }
    return {...cached,path:cached.path.slice()};
  }
  return {config,fresh,edit,editable,covers,route,algorithms};
})();

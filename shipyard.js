"use strict";

const Shipyard=(()=>{
  const C=Channels,M=ChannelMap,T=Territory;
  const format="occ-shipyard-1",limit=24;
  const conditions=["first","last","behind","ahead","center","rich","close","always"];
  const widths=[1,4,12,48];
  const templates=[
    ["always",5,1,1,0,12],
    ["always",2,3,0,0,12],
    ["always",9,1,0,2,4],
    ["always",6,1,2,1,48],
    ["always",7,2,1,0,1],
    ["always",4,1,1,2,48]
  ];
  const demand=ok=>{if(!ok)throw new RangeError("Invalid workshop entry");};
  const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
  function block(template=0,when="always"){
    const [,beacon,water,save,pull,width]=templates[template];
    return {when,beacon,water,save,pull,width};
  }
  function preset(i){
    if(i===0)return [block(2,"first"),block(0,"behind"),block(1)];
    if(i===1)return [block(1,"last"),block(0)];
    if(i===2)return [block(3,"center"),block(2)];
    return [block(i)];
  }
  function program(rows){
    demand(Array.isArray(rows)&&int(rows.length,1,6));
    const seen=new Set();
    return Array.from(rows,({when,beacon,water,save,pull,width},i)=>{
      demand(conditions.includes(when)&&!seen.has(when)&&(when==="always")===(i===rows.length-1));
      demand(int(beacon,0,12)&&int(water,0,6)&&beacon+water>0&&int(save,0,4)&&int(pull,0,4)&&widths.includes(width));
      seen.add(when);
      return {when,beacon,water,save,pull,width};
    });
  }
  function mapEdit({seed,edits},id,cost){
    const base=M.create(seed),left=Math.min(id,T.mirror(id));
    demand(int(id,0,base.costs.length-1));
    if(base.starts.includes(left)||base.goals.includes(left))throw new RangeError("cell");
    const next=edits.filter(([i])=>i!==left);
    if(cost!==null&&base.costs[left]!==cost)next.push([left,cost]);
    next.sort((a,b)=>a[0]-b[0]);
    M.create(seed,next);
    return {seed,edits:next};
  }
  function situation(s,i){
    const {points}=C.score(s);
    return {first:s.tick===0,last:s.tick===C.rounds-1,behind:points[i]<points[1-i],ahead:points[i]>points[1-i],
      center:!s.owners[s.goals[2]],rich:s.fuel[i]>C.income,
      close:s.goals.some(g=>!s.owners[g]&&T.distance(s.pos[i],g)<=2),always:true};
  }
  function decide(s,i,rows){
    const check=situation(s,i),index=rows.findIndex(row=>check[row.when]);
    const rule=rows[index],move=C.propose(s,i,rule);
    let towers=0,water=0;
    for(const id of new Set(move.path))if(!s.owners[id]){
      if(s.goals.includes(id))towers++;else water++;
    }
    const spent=M.energy(s.map,move.path);
    const reserve=s.tick===C.rounds-1?0:Math.min(C.carry,s.fuel[i]-spent);
    return {...move,index,towers,water,reserve,spent};
  }
  function match(board,blue,red){
    const rules=[program(blue),program(red)];
    let s=C.create({mode:"duel",seed:board.seed,edits:board.edits});
    const states=[s],turns=[],energy=[0,0],searched=[0,0];
    while(s.status==="playing"){
      const pair=rules.map((list,i)=>decide(s,i,list));
      pair.forEach((choice,i)=>{energy[i]+=choice.spent;searched[i]+=choice.explored;});
      s=C.step(s,pair.map(choice=>choice.path));
      states.push(s);
      turns.push(pair);
    }
    const {points:score}=C.score(s);
    return {states,turns,score,energy,searched,margin:score[0]-score[1]};
  }
  function sequence(seed,n){
    demand(int(seed,0,9999)&&int(n,1,1000));
    return Array.from({length:n},(_,i)=>(seed+i*7919)%10000);
  }
  function* tournament(teams,board,n){
    const {count,schedule}=TideLeague.create(teams.length);
    demand([1,5,20].includes(n));
    const results=[],pairs=[],energy=teams.map(()=>0),work=teams.map(()=>0);
    for(const [j,seed] of sequence(board.seed,n).entries()){
      const map=j?{seed,edits:[]}:board;
      for(const pair of schedule){
        const {a,b}=pair;
        const game=match(map,teams[a],teams[b]);
        const result={score:game.score,seed};
        pairs.push(pair);
        results.push(result);
        for(const [i,k] of [a,b].entries()){
          energy[k]+=game.energy[i];
          work[k]+=game.searched[i];
        }
        yield {done:results.length,total:schedule.length*n};
      }
    }
    const rows=TideLeague.standings({count,schedule:pairs,results});
    return {rows,energy,work,matches:results.map((r,i)=>({...pairs[i],...r}))};
  }
  function* testMaps(board,blue,red,n,stopOnLoss=false){
    const result={wins:0,draws:0,losses:0,margin:0,energy:0,work:0,first:null};
    for(const [j,seed] of sequence(board.seed,n).entries()){
      const map=j?{seed,edits:[]}:board;
      const game=match(map,blue,red);
      result.margin+=game.margin;
      result.energy+=game.energy[0];
      result.work+=game.searched[0];
      if(game.margin===0)result.draws++;
      else if(game.margin>0)result.wins++;
      else{
        result.losses++;
        if(!result.first)result.first={board:map,score:game.score};
      }
      if(stopOnLoss&&result.first)break;
      yield {done:j+1,total:n};
    }
    return result;
  }
  // One edit changes a mirrored pair. The rival and both programs stay fixed.
  function* challenge(board,blue,red){
    const base=match(board,blue,red),map=base.states[0].map;
    const cells=map.costs.map((_,i)=>i).filter(i=>i<=T.mirror(i)&&!map.goals.includes(i)&&!map.starts.includes(i));
    let worst=null,tried=0;
    for(const [j,id] of cells.entries()){
      for(const cost of [0,1,3,5]){
        if(map.costs[id]===cost)continue;
        let next;
        try{next=mapEdit(board,id,cost);}catch(e){
          if(e.message==="cut"||e.message==="budget")continue;
          throw e;
        }
        const {score,margin}=match(next,blue,red);
        tried++;
        if(!worst||margin<worst.margin)worst={id,cost,score,margin,board:next};
      }
      yield {done:j+1,total:cells.length};
    }
    return {before:base.score,worst,tried};
  }
  function snapshot(board,blue,red,note){
    demand(typeof note==="string"&&note.length<=160);
    demand(int(board.seed,0,9999)&&Array.isArray(board.edits));
    const pair=[program(blue),program(red)];
    const {score,turns,energy,searched}=match(board,...pair);
    const edits=board.edits.map(row=>row.slice());
    return {board:{seed:board.seed,edits},pair,note,score,energy,searched,paths:turns.map(p=>p.map(c=>c.path))};
  }
  function decode(data){
    demand(data?.format===format&&Array.isArray(data.versions)&&int(data.versions.length,1,limit));
    return Array.from(data.versions,row=>{
      demand(Array.isArray(row?.pair)&&row.pair.length===2);
      const v=snapshot(row.board,...row.pair,row.note);
      for(const key of ["score","energy","searched","paths"])demand(JSON.stringify(v[key])===JSON.stringify(row[key]));
      return v;
    });
  }
  return {format,limit,conditions,widths,block,preset,program,mapEdit,match,sequence,tournament,testMaps,challenge,snapshot,decode};
})();

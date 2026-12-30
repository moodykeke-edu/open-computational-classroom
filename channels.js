"use strict";

const Channels=(()=>{
  const G=ChannelMap, rounds=3, income=8, carry=2;
  const race=mode=>mode==="duel"||mode==="cpu";
  const last=list=>list[list.length-1];
  const worth=(s,i)=>s.goals.includes(i)?5:1;

  // Enumerate tower orders once per boat. Keep the cheapest tour of each subset.
  // Taking the maximum of both boats' costs models independent fuel tanks.
  function tour(map,goals,pos,spent=pos.map(()=>0),finished=[]){
    const costs=new Map();
    function leg(a,b){
      if(a===b)return 0;
      const key=a*map.costs.length+b;
      if(!costs.has(key))costs.set(key,G.plan(map,a,b).dijkstra.cost);
      return costs.get(key);
    }
    const full=(1<<goals.length)-1;
    const tables=pos.map((start,i)=>{
      const table=[];
      function visit(from,mask,cost,path){
        if(!table[mask]||table[mask].cost>cost)table[mask]={cost,path};
        goals.forEach((id,k)=>{
          const bit=1<<k;
          if(!(bit&mask))visit(id,mask|bit,cost+leg(from,id),path.concat(id));
        });
      }
      visit(start,0,spent[i],[]);
      return table;
    });
    let best;
    for(let mask=pos.length===1?full:0;mask<=full;mask++){
      if((finished[0]&&mask)||(finished[1]&&mask!==full))continue;
      const trips=tables.map((table,i)=>table[i?full^mask:mask]);
      const par=Math.max(...trips.map(t=>t.cost)),sum=trips.reduce((n,t)=>n+t.cost,0);
      if(!best||best.par>par||best.par===par&&best.sum>sum)best={par,sum,stops:trips.map(t=>t.path)};
    }
    return best;
  }
  function create({seed=13,mode="solo",edits=[]}={}){
    if(!Territory.modes.includes(mode))throw new RangeError("Unknown voyage");
    const map=G.create(seed,edits),solo=mode==="solo";
    const goals=map.goals.slice(0,solo?3:5),pos=map.starts.slice(0,solo?1:2);
    const owners=map.costs.map(()=>0);
    pos.forEach((id,i)=>owners[id]=1<<i);
    const par=race(mode)?null:tour(map,goals,pos).par;
    const fuel=pos.map(()=>race(mode)?income:par+2);
    return {map,mode,goals,pos,owners,par,fuel,tick:0,status:"playing"};
  }
  function score(s){
    const points=s.pos.map(()=>0);
    let lit=0;
    s.owners.forEach((owner,id)=>{
      if(!owner)return;
      if(s.goals.includes(id))lit++;
      const value=worth(s,id)/(owner===3?2:1);
      for(let i=0;i<points.length;i++)if(owner&(1<<i))points[i]+=value;
    });
    return {points,lit};
  }
  function hint(s,locked=[]){
    if(race(s.mode)||s.status!=="playing"||locked.length>1||locked.length&&s.mode!=="coop")
      throw new RangeError("No mission");
    const remaining=s.goals.filter(id=>!s.owners[id]&&!locked.some(path=>path.includes(id)));
    return tour(s.map,remaining,s.pos.map((p,i)=>locked[i]?last(locked[i]):p),
      s.fuel.map((f,i)=>s.par+2-f+(locked[i]?G.energy(s.map,locked[i]):0)),
      s.tick===rounds-1?locked:[]);
  }
  function target(s,side,locked=[]){
    const from=s.pos[side],w=Territory.width;
    const shared=s.mode==="coop"?locked:[];
    const goals=s.goals.filter(id=>!s.owners[id]&&!shared.some(path=>path.includes(id)));
    const near=id=>Math.abs(id%w-from%w)+Math.abs(Math.floor(id/w)-Math.floor(from/w));
    return goals.sort((a,b)=>near(a)-near(b))[0]??from;
  }
  // Arrivals are ordered by cumulative energy, not by index within the route.
  function timeline(s,paths){
    if(!Array.isArray(paths)||paths.length!==s.pos.length)throw new RangeError("Missing boat");
    const events=[];
    const spent=s.pos.map((start,i)=>{
      const path=paths[i];
      if(!Array.isArray(path)||path[0]!==start||path.length>s.fuel[i]+1||
        G.energy(s.map,path)>s.fuel[i])throw new RangeError("Illegal journey");
      let time=0;
      for(const id of path.slice(1)){
        time+=s.map.costs[id];
        events.push({id,time,i});
      }
      return time;
    });
    events.sort((a,b)=>a.time-b.time);
    const owners=s.owners.slice(),pos=s.pos.slice(),arrived=[],frames=[];
    for(const {id,time,i} of events){
      pos[i]=id;
      if(!owners[id])arrived[id]=time;
      if(arrived[id]===time)owners[id]|=1<<i;
      if(last(frames)?.time===time)frames.pop();
      frames.push({time,owners:owners.slice(),pos:pos.slice()});
    }
    return {owners,pos,spent,frames};
  }

  // Project both boats independently to the final round. Prune by fuel layer
  // and endpoint so a high-scoring detour doesn't crowd out every other heading.
  function candidates(s,side,policy=null){
    const {costs}=s.map,cap=income+carry;
    const links=costs.map((_,i)=>Territory.neighbors(i,side).filter(j=>costs[j]));
    const points=costs.map((_,i)=>s.owners[i]?0:policy?(s.goals.includes(i)?policy.beacon:policy.water):worth(s,i));
    const towers=s.goals.filter(g=>!s.owners[g]);
    const distances=costs.map((_,i)=>towers.map(g=>Math.abs(g%Territory.width-i%Territory.width)+
      Math.abs(Math.floor(g/Territory.width)-Math.floor(i/Territory.width))));
    function keep(items,limit){
      const counts=costs.map(()=>0),best=[];
      items.sort((a,b)=>b.rank-a.rank);
      for(const item of items){
        if(counts[item.id]++>=3)continue;
        best.push(item);
        if(best.length===limit)break;
      }
      return best;
    }
    let plans=[{id:s.pos[side],first:[s.pos[side]],at:new Uint8Array(costs.length),
      fuel:s.fuel[side],gain:0}];
    // A whole fuel tank separates consecutive rounds in the arrival clock.
    let explored=0;
    const horizon=policy?s.tick+1:rounds;
    for(let round=s.tick;round<horizon;round++){
      const layers=Array.from({length:cap+1},()=>[]),ends=[];
      for(const {id,first,at,gain,fuel} of plans){
        layers[fuel].push({id,first,at,time:(round-s.tick)*cap,gain,rank:gain});
      }
      for(let fuel=cap;fuel>=0;fuel--){
        for(const p of keep(layers[fuel],policy?.width??48)){
          explored++;
          const reserve=round===rounds-1?0:Math.min(carry,fuel);
          ends.push({id:p.id,first:p.first,at:p.at,gain:p.gain,fuel:income+reserve,
            rank:policy?p.gain+reserve*policy.save-policy.pull*gap(p.id,p.at):
              (round===rounds-1?p.gain:p.rank)+reserve*.8});
          for(const id of links[p.id]){
            if(costs[id]>fuel)continue;
            const time=p.time+costs[id],gain=p.gain+(p.at[id]?0:points[id]);
            const at=p.at.slice();
            if(!at[id])at[id]=time;
            const near=gap(id,at);
            const first=round===s.tick?p.first.concat(id):p.first;
            layers[fuel-costs[id]].push({id,first,at,time,gain,rank:gain-near*(policy?.pull??.15)});
          }
        }
      }
      if(policy){
        const best=keep(ends,1)[0];
        return {path:best.first,rank:best.rank,explored,gap:gap(best.id,best.at)};
      }
      plans=keep(ends,round===rounds-1?32:48);
    }
    return plans;
    function gap(id,at){
      let near=Infinity;
      for(let k=0;k<towers.length;k++)if(!at[towers[k]])near=Math.min(near,distances[id][k]);
      return near===Infinity?0:near;
    }
  }
  function computer(s){
    if(s.mode!=="cpu"||s.status!=="playing")throw new RangeError("No CPU turn");
    const rivals=candidates(s,0),options=candidates(s,1);
    let best=-Infinity,choice;
    for(const own of options){
      let worst=Infinity,sum=0;
      const claims=s.map.costs.map((_,i)=>i).filter(i=>!s.owners[i]&&own.at[i]);
      // Both projections credited each contested tile. Adjust the margin
      // for the earlier arrival. A tie already contributes zero.
      for(const rival of rivals){
        let margin=own.gain-rival.gain;
        for(const id of claims){
          const time=rival.at[id];
          if(time)margin+=Math.sign(time-own.at[id])*worth(s,id);
        }
        worst=Math.min(worst,margin);
        sum+=margin;
      }
      const value=.8*worst+.2*sum/rivals.length;
      if(value>best){best=value;choice=own.first;}
    }
    return choice;
  }
  function step(s,paths){
    if(s.status!=="playing"||!Array.isArray(paths)||paths.length!==(s.mode==="cpu"?1:s.pos.length))
      throw new RangeError("Invalid orders");
    const orders=s.mode==="cpu"?[paths[0],computer(s)]:paths;
    const {owners,pos,spent}=timeline(s,orders),tick=s.tick+1;
    const fuel=s.fuel.map((f,i)=>race(s.mode)&&tick<rounds?
      income+Math.min(carry,f-spent[i]):f-spent[i]);
    const next={...s,tick,pos,owners,fuel,paths:orders.map(p=>p.slice())};
    const {points,lit}=score(next);
    if(!race(s.mode)){
      if(lit===s.goals.length)next.status="win";
      else if(tick===rounds||!fuel.some(Boolean))next.status="fail";
    }else if(tick===rounds)next.status=points[0]===points[1]?"draw":points[0]>points[1]?"a":"b";
    return next;
  }
  return {create,score,step,computer,hint,target,timeline,race,rounds,income,carry,
    propose:(s,side,policy)=>candidates(s,side,policy)};
})();

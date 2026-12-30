"use strict";

const Harbor=(()=>{
  const {width,mirror}=Territory;
  const waves=6,life=28,income=6,bank=3;
  const defaults=Object.freeze({grid:null,risk:2,life,income,bank,waves});
  const home=[24,26,46,48];
  const slots=[home,home.map(mirror)];
  const fleets=["swift","swarm","armor"],builds=["none","bolt","frost","splash","up"];
  const targets=["first","weak","strong"];
  const fees={swift:2,swarm:3,armor:4,none:0,bolt:4,frost:4,splash:5,up:3};
  const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
  function fleet(kind,round,total=waves){
    if(!fleets.includes(kind)||!integer(total,3,10)||!integer(round,1,total))throw new RangeError("Invalid convoy");
    const extra=round===total?3:round>=4?1:0;
    if(kind==="swift")return {count:3,hp:3+extra,damage:2,pace:1,gap:2};
    if(kind==="swarm")return {count:6,hp:2+extra,damage:1,pace:1,gap:1};
    return {count:2,hp:11+2*extra,damage:4,pace:2,gap:4};
  }
  function tower(kind,level){
    if(!integer(level,1,2))throw new RangeError("Invalid tower level");
    if(kind==="bolt")return {damage:level+2,cooldown:2,bonus:0,freeze:0,radius:0};
    if(kind==="frost")return {damage:level+1,cooldown:3,bonus:4,freeze:1,radius:0};
    if(kind==="splash")return {damage:level+1,cooldown:3,bonus:0,freeze:0,radius:2};
    throw new RangeError("Invalid tower");
  }
  function current(seed,round,grid){
    if(grid)return grid.flatMap((v,i)=>v===3?[i]:[]);
    const random=WorldGrid.random(seed);
    const slow=[];
    for(let lane=0;lane<3;lane++){
      const offset=Math.floor(random()*4),drift=random()<.5?1:3;
      const x=1+(offset+drift*(round-1))%4;
      const cell=(1+2*lane)*width+x;
      slow.push(cell,mirror(cell));
    }
    return slow;
  }
  function create(seed=13,input){
    if(!integer(seed,0,9999))throw new RangeError("Invalid harbor seed");
    const config=input===undefined?{...defaults}:HarborMap.config(input);
    const start=config.income+config.bank;
    return {seed,config,round:1,hp:[config.life,config.life],energy:[start,start],
      towers:[home.map(()=>null),home.map(()=>null)],slow:current(seed,1,config.grid),done:false,spent:[0,0]};
  }
  function cost(order){
    if(!fleets.includes(order?.fleet)||!builds.includes(order?.build))throw new RangeError("Invalid harbor fee");
    return fees[order.fleet]+fees[order.build];
  }
  function valid(s,side,o){
    if(!s||s.done!==false||!integer(side,0,1)||!o||typeof o!=="object"||Array.isArray(o)||
       !integer(o.lane,0,2)||!integer(o.slot,0,3)||!fleets.includes(o.fleet)||!builds.includes(o.build)||
       !targets.includes(o.target)||!(s.energy?.[side]>=cost(o)))return false;
    const base=s.towers?.[side]?.[o.slot];
    if(base===undefined)return false;
    return o.build==="none"||(o.build==="up"?base?.level===1:base===null);
  }
  function deploy(row,order){
    return row.map((base,j)=>{
      if(j===order.slot&&order.build!=="none")
        return order.build==="up"?{kind:base.kind,level:2}:{kind:order.build,level:1};
      return base&&{...base};
    });
  }
  // Progress follows the route even when it backtracks horizontally.
  function select(units,gun,priority,tick,end){
    let best=null;
    for(const ship of units){
      if(ship.hp<=0||ship.start>tick||ship.index===end||!gun.range[ship.index])continue;
      if(!best||(priority==="first"||ship.hp===best.hp?ship.index>best.index:
        priority==="weak"?ship.hp<best.hp:ship.hp>best.hp))best=ship;
    }
    return best;
  }
  function attack(s,side,order,defense,priority,frames,path){
    const other=1-side,kind=order.fleet,unit=fleet(kind,s.round,s.config.waves);
    const y=1+2*order.lane;
    const at=i=>path?path[i]:y*width+(side?width-1-i:i);
    const end=path?path.length-1:width-1;
    const guns=[];
    defense.forEach((base,i)=>{
      const from=slots[other][i];
      if(!base||!path&&Math.abs(Math.floor(from/width)-y)!==1)return;
      const x=(side?mirror(from):from)%width;
      const range=path?path.map(cell=>HarborMap.covers(from,cell)):
        Array.from({length:width},(_,j)=>Math.abs(j-x)<=1);
      guns.push({from,range,kind:base.kind,ready:0,...tower(base.kind,base.level)});
    });
    const units=[];
    for(let j=0;j<unit.count;j++){
      const start=j*unit.gap;
      units.push({id:s.round*20+side*10+j,hp:unit.hp,index:0,start,move:start+unit.pace,ice:-1});
    }
    let pending=unit.count,damage=0,tick=0;
    for(;pending;tick++){
      let frame;
      if(frames){
        if(!frames[tick])frames.push({tick,ships:[],shots:[],hp:(frames[tick-1]?.hp??s.hp).slice()});
        frame=frames[tick];
      }
      for(const boat of units){
        if(boat.hp<=0||boat.index===end||tick!==boat.move)continue;
        boat.index++;
        if(boat.index===end){
          pending--;
          damage=Math.min(s.hp[other],damage+unit.damage);
        }else boat.move=tick+unit.pace+Number(s.slow.includes(at(boat.index)));
      }
      for(const gun of guns){
        if(gun.ready>tick)continue;
        const victim=select(units,gun,priority,tick,end);
        if(!victim)continue;
        gun.ready=tick+gun.cooldown;
        if(frame)frame.shots.push({from:gun.from,to:at(victim.index),kind:gun.kind});
        for(const boat of units){
          if(boat!==victim&&(!gun.radius||boat.hp<=0||boat.start>tick||
             boat.index===end||Territory.distance(at(boat.index),at(victim.index))>gun.radius))continue;
          boat.hp-=gun.damage+(kind==="armor"?gun.bonus:0);
          if(boat.hp<=0)pending--;
          else if(gun.freeze){
            boat.move+=gun.freeze;
            boat.ice=Math.max(tick-1,boat.ice)+gun.freeze;
          }
        }
      }
      if(frame){
        frame.hp[other]=s.hp[other]-damage;
        for(const boat of units){
          if(boat.hp<=0||boat.start>tick||boat.index===end&&boat.move!==tick)continue;
          frame.ships.push({side,id:boat.id,cell:at(boat.index),hp:boat.hp,max:unit.hp,kind,frozen:tick<=boat.ice});
        }
      }
    }
    // The opposite convoy may still be at sea after this one has resolved.
    if(frames)for(;tick<frames.length;tick++)frames[tick].hp[other]=s.hp[other]-damage;
    return damage;
  }
  function step(s,orders,trace=true){
    return resolve(s,orders,trace,null);
  }
  function scout(s,side,order,algorithm,scan){
    if(!s.config.grid||typeof scan!=="boolean")throw new RangeError("Fog requires terrain");
    const towers=s.towers.map((row,i)=>scan||i===side?row:row.map(()=>null));
    const route=HarborMap.route({...s,towers},side,order.lane,order.fleet,algorithm);
    return {...route,towers,fee:Math.ceil(route.expanded/18)+Number(scan)};
  }
  function patrol(s,history,order,algorithm,scan){
    const recent=history.slice(-3).map(r=>r.orders[0]);
    function prediction(values,key){
      const score=k=>recent.reduce((n,item,i)=>n+(item[key]===k?i+2:0),0);
      return values.slice().sort((a,b)=>score(b)-score(a))[0];
    }
    const expected=prediction([0,1,2],"lane"),kind=prediction(fleets,"fleet");
    const bot={lane:(expected+2)%3,fleet:"swift",build:"none",slot:0,target:"first"};
    const useRadar=recent.length>0;
    const enemy=scout(s,1,bot,"astar",useRadar);
    const preference=expected===2?[2,3,0,1]:expected===1?[1,2,0,3]:[0,1,2,3];
    for(const slot of preference){
      const pad=s.towers[1][slot];
      if(pad?.level===2)continue;
      const build=pad?"up":kind==="armor"?"frost":kind==="swarm"?"splash":"bolt";
      if(fees[build]+fees.swift+enemy.fee<=s.energy[1]){
        bot.slot=slot;bot.build=build;break;
      }
    }
    const plans=[scout(s,0,order,algorithm,scan),enemy];
    const paid={...s,energy:s.energy.map((n,i)=>n-plans[i].fee),spent:s.spent.map((n,i)=>n+plans[i].fee)};
    const orders=[{...order},bot];
    return {...resolve(paid,orders,true,plans.map(p=>p.path)),orders,expected,kind,fees:plans.map(p=>p.fee)};
  }
  function resolve(s,orders,trace,lockedRoutes){
    if(!Array.isArray(orders)||orders.length!==2||!valid(s,0,orders[0])||!valid(s,1,orders[1])||
       typeof trace!=="boolean")throw new RangeError("Invalid harbor orders");
    const towers=s.towers.map((row,i)=>deploy(row,orders[i]));
    const {config}=s;
    const routes=lockedRoutes||(config.grid?orders.map((o,i)=>HarborMap.route({...s,towers},i,o.lane,o.fleet).path):null);
    const frames=[];
    const damage=orders.map((o,i)=>attack(s,i,o,towers[1-i],orders[1-i].target,trace?frames:null,routes?.[i]));
    const hp=s.hp.map((n,i)=>n-damage[1-i]);
    if(trace)frames.push({tick:frames.length,ships:[],shots:[],hp:hp.slice()});
    if(routes)for(const frame of frames)frame.routes=routes;
    const done=s.round===config.waves||hp.includes(0);
    const round=done?s.round:s.round+1;
    const spent=s.spent.map((total,i)=>total+cost(orders[i]));
    const energy=s.energy.map((n,i)=>{
      const left=n-cost(orders[i]);
      return done?left:config.income+Math.min(config.bank,left);
    });
    return {state:{seed:s.seed,config,round,hp,energy,towers,slow:current(s.seed,round,config.grid),done,spent},frames,damage,routes};
  }
  return {defaults,life,waves,income,bank,slots,fees,fleets,builds,targets,fleet,tower,create,cost,valid,step,scout,patrol};
})();

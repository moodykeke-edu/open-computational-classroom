"use strict";

const HarborProgram=(()=>{
  const H=Harbor;
  const fields={
    sensor:["round","energy","health","loss","enemy","memory","always"],
    op:["eq","ge","le"],
    route:["top","middle","bottom","cycle","gap","memory","echo"],
    fleet:H.fleets,
    site:["cover","track","one","two","three","four"],
    build:H.builds,
    target:H.targets,
    write:["keep","next","zero","track"]
  };
  const limit=6;
  const valueMax=sensor=>sensor==="health"?48:H.life;
  const demand=ok=>{if(!ok)throw new RangeError("Invalid harbor program");};
  function block(sensor="always",op="eq",value=1,route="gap",fleet="swift",build="bolt",site="cover",target="first",write="next"){
    return {sensor,op,value,route,fleet,build,site,target,write};
  }
  function preset(i){
    switch(i){
      case 0:return [block("round","eq",1,"top","armor","frost"),
        block("loss","ge",3,"memory","swarm","splash","track","weak","track"),block()];
      case 1:return [block("always","eq",1,"gap","swift","frost")];
      case 2:return [block("always","eq",1,"gap","armor","bolt","cover","strong")];
      case 3:return [block("always","eq",1,"bottom","swarm","splash")];
      case 4:return [block("loss","ge",1,"echo","swift","frost","track","first","track"),
        block("always","eq",1,"gap","swarm","bolt","cover","weak")];
      default:throw new RangeError("Unknown captain");
    }
  }
  function program(rows){
    if(HarborBlocks.is(rows))return HarborBlocks.program(rows);
    demand(Array.isArray(rows)&&rows.length>=1&&rows.length<=limit);
    return Array.from(rows,(row,i)=>{
      demand(row&&Number.isInteger(row.value)&&row.value>=0&&row.value<=valueMax(row.sensor));
      demand((row.sensor==="always")===(i===rows.length-1));
      const copy={value:row.value};
      for(const [key,list] of Object.entries(fields)){
        demand(list.includes(row[key]));
        copy[key]=row[key];
      }
      return copy;
    });
  }
  // Memory is one lane number. Only the last revealed wave is visible while choosing.
  function sense(state,side,memory=1,last=null){
    const rival=1-side;
    const enemy=last?last.orders[rival].lane+1:0;
    return {round:state.round,energy:state.energy[side],health:state.hp[side],
      loss:last?last.damage[rival]:0,enemy,memory};
  }
  function decide(state,side,rows,memory=1,last=null){
    if(HarborBlocks.is(rows))return HarborBlocks.decide(state,side,rows,memory,last);
    const rival=1-side,values=sense(state,side,memory,last),{enemy}=values;
    const index=rows.findIndex(({sensor,op,value})=>{
      const n=values[sensor];
      return sensor==="always"||(op==="eq"?n===value:op==="le"?n<=value:n>=value);
    });
    const row=rows[index];
    const free=state.config.grid;
    const approach=(team,lane)=>HarborMap.route(state,1-team,lane,team===side?"swift":row.fleet).path;
    function guard(team,lane){
      const path=free&&approach(team,lane);
      return state.towers[team].reduce((a,t,i)=>{
        if(!t)return a;
        const hits=path?path.some(cell=>HarborMap.covers(H.slots[team][i],cell)):lane===1||(lane===0)===(i<2);
        return hits?a+t.level:a;
      },0);
    }
    function lightest(team){
      if(!state.towers[team].some(Boolean))return 0;
      const levels=[0,1,2].map(k=>guard(team,k));
      return [0,2,1].sort((a,b)=>levels[a]-levels[b])[0];
    }
    const lane=({top:0,middle:1,bottom:2,cycle:(state.round-1)%3,gap:row.route==="gap"&&lightest(rival),
      memory:memory-1,echo:enemy?enemy-1:1})[row.route];
    const order={lane,fleet:row.fleet,slot:0,build:"none",target:row.target};
    const fixed=fields.site.indexOf(row.site)-2;
    if(row.build!=="none"){
      const cover=fixed>=0?0:row.site==="track"&&enemy?enemy-1:lightest(side);
      const priority=fixed>=0?[fixed]:cover===2?[2,3,0,1]:cover===1?[0,2,1,3]:[0,1,2,3];
      if(free&&fixed<0){
        const path=approach(side,cover);
        const reach=H.slots[side].map(id=>path.filter(cell=>HarborMap.covers(id,cell)).length);
        priority.sort((a,b)=>reach[b]-reach[a]);
      }
      const options=priority.filter(i=>row.build==="up"?state.towers[side][i]?.level===1:!state.towers[side][i]);
      if(!options.length&&fixed<0&&row.build!=="up"){
        options.push(...priority.filter(i=>state.towers[side][i]?.level===1));
      }
      if(options.length){
        order.slot=options[0];
        order.build=state.towers[side][order.slot]?"up":row.build;
        if(!H.valid(state,side,order))order.build="none";
      }
    }
    demand(H.valid(state,side,order));
    const next=({keep:memory,next:memory%3+1,zero:1,track:enemy||memory})[row.write];
    return {index,order,values,next};
  }

  // Score both sides of a simultaneous move separately. A ship can only be hit by
  // the other port's towers, so a single trial also measures the matching defence.
  function search(state,side,last){
    const idle={lane:0,fleet:"swift",slot:0,build:"none",target:"first"};
    const attacks=fields.fleet.flatMap(fleet=>[0,1,2].map(lane=>({...idle,fleet,lane})));
    function defenses(team){
      const choices=[];
      for(const build of fields.build){
        for(let slot=0;slot<(build==="none"?1:4);slot++){
          for(const target of fields.target){
            const order={...idle,build,slot,target};
            if(H.valid(state,team,order))choices.push(order);
          }
        }
      }
      return choices;
    }
    const own=defenses(side),other=defenses(1-side);
    const trials=team=>{
      const guards=team===side?other:own;
      return attacks.map(a=>guards.map(g=>H.step(state,team?[g,a]:[a,g],false).damage[team]));
    };
    const hits=trials(side),loss=trials(1-side);
    const avg=xs=>xs.reduce((a,v)=>a+v,0)/xs.length;
    const danger=own.map((g,i)=>{
      const harm=loss.map(row=>row[i]);
      const familiar=last?avg(harm.filter((_,j)=>attacks[j].lane===last.orders[1-side].lane)):avg(harm);
      return .50*Math.max(...harm)+.32*avg(harm)+.18*familiar;
    });
    const random=WorldGrid.random(state.seed*97+state.round);
    let best=-Infinity,order;
    for(const [j,a] of attacks.entries()){
      const reach=.33*Math.min(...hits[j])+.39*avg(hits[j])+.28*hits[j][other.findIndex(g=>g.build==="none")];
      for(const [i,g] of own.entries()){
        const move={...g,lane:a.lane,fleet:a.fleet};
        if(!H.valid(state,side,move))continue;
        const bank=Math.min(state.config.bank,state.energy[side]-H.cost(move));
        const growth=state.round===state.config.waves?0:(g.build==="none"?0:g.build==="up"?0.38:0.66)+bank*.11;
        const score=reach-danger[i]+growth+random()*.08;
        if(score>best){best=score;order=move;}
      }
    }
    return {order,trials:attacks.length*(own.length+other.length)};
  }

  function start(seed,config){
    return {state:H.create(seed,config),history:[]};
  }
  function play(game,orders,trace=true){
    const before=game.state;
    const moves=orders.map(o=>({lane:o.lane,fleet:o.fleet,build:o.build,slot:o.slot,target:o.target}));
    const result=H.step(before,moves,trace);
    const record={before,orders:moves,...result};
    return {state:result.state,history:[...game.history,record]};
  }
  function alternatives(record,side){
    const choices=[];
    const keys={lane:[0,1,2],fleet:H.fleets,build:H.builds,slot:[0,1,2,3],target:H.targets};
    const order=record.orders[side];
    for(const [key,values] of Object.entries(keys)){
      if(key==="slot"&&order.build==="none")continue;
      for(const value of values){
        if(value===order[key])continue;
        const changed={...order,[key]:value};
        if(!H.valid(record.before,side,changed))continue;
        const trial=record.orders.slice();
        trial[side]=changed;
        const {damage}=H.step(record.before,trial,false);
        const delta=damage.map((d,i)=>d-record.damage[i]);
        choices.push({key,value,trial,damage,gain:delta[side]-delta[1-side],cost:H.cost(changed)-H.cost(order)});
      }
    }
    return choices.sort((a,b)=>b.gain-a.gain||a.cost-b.cost);
  }
  const rates=[4,8,16];
  function charge(state,side,rows,action,rate,previous){
    const available=state.energy[side],order={...action.order};
    const scans=new Set();
    const read=key=>{if(["cost1","cost2","cost3"].includes(key))scans.add(key);};
    for(const step of action.trace||[]){
      const block=rows[step.name][step.index];
      read(block.when);read(block.rhs);
      if(step.hit)read(block.arg);
    }
    const steps=action.steps??action.index+1;
    const units=steps+2*scans.size;
    const budget=available-H.fees.swift;
    const fee=Math.min(budget,Math.ceil(units/rate));
    const timeout=units>budget*rate;
    let reason="ok";
    if(timeout){
      Object.assign(order,{lane:0,fleet:"swift",build:"none",slot:0,target:"first"});
      reason="timeout";
    }else if(H.cost(order)>available-fee){
      order.build="none";reason="save";
      if(H.cost(order)>available-fee){order.fleet="swift";reason="swift";}
    }
    return {available,steps,scans:scans.size,units,fee,reason,order,next:timeout?previous:action.next};
  }
  function match(seed,teams,trace=false,config,rate=0){
    demand(rate===0||rates.includes(rate));
    demand(Array.isArray(teams)&&teams.length===2);
    const pair=teams.map(program);
    let game=start(seed,config),memory=[1,1];
    while(!game.state.done){
      const actions=pair.map((rows,i)=>decide(game.state,i,rows,memory[i],game.history[game.history.length-1]));
      let moves=actions;
      if(rate){
        moves=actions.map((a,i)=>charge(game.state,i,pair[i],a,rate,memory[i]));
        const {state}=game;
        game.state={...state,energy:moves.map(m=>m.available-m.fee),spent:moves.map((m,i)=>state.spent[i]+m.fee)};
      }
      game=play(game,moves.map(a=>a.order),trace);
      if(rate)game.history[game.history.length-1].meter=moves;
      memory=moves.map(a=>a.next);
    }
    return game;
  }
  const format="occ-harbor-2",lessonFormat="occ-harbor-lesson-1";
  function lesson(data){
    demand(data?.format===lessonFormat&&Number.isInteger(data.seed)&&data.seed>=0&&data.seed<=9999);
    demand(data.config&&typeof data.config==="object"&&!Array.isArray(data.config));
    const config=HarborMap.config(data.config);
    const {title,goal}=data;
    demand(typeof title==="string"&&title.length<=40&&typeof goal==="string"&&goal.length<=160);
    const {type,value}=data.mission;
    demand(["win","survive","save","strike"].includes(type)&&Number.isInteger(value));
    demand(type==="win"?value===0:value>=1&&value<=(type==="save"?126:config.life));
    return {format:lessonFormat,seed:data.seed,config,title,goal,mission:{type,value}};
  }
  function course(seed=13,config={}){
    return lesson({format:lessonFormat,seed,config,title:"",goal:"",mission:{type:"win",value:0}});
  }
  function passed(state,side,{type,value}){
    if(!state.done)return false;
    if(type==="survive")return state.hp[side]>=value;
    if(type==="strike")return state.config.life-state.hp[1-side]>=value;
    return state.hp[side]>state.hp[1-side]&&(type==="win"||type==="save"&&state.spent[side]<=value);
  }
  function judge(state,{hp,energy,limit}){
    demand(state.done===true&&[hp,energy].every(v=>Number.isInteger(v)&&v>=0&&v<=10));
    demand(limit===null||Number.isInteger(limit)&&limit>=0&&limit<=48);
    const rows=state.hp.map((left,i)=>{
      const spent=state.spent[i],loss=state.config.life-left;
      return {left,spent,loss,eligible:limit===null||loss<=limit,score:left*hp-spent*energy};
    });
    const [a,b]=rows;
    const winner=a.eligible!==b.eligible?(a.eligible?0:1):!a.eligible?"none":
      a.score===b.score?"draw":a.score>b.score?0:1;
    return {rows,winner};
  }
  function encode(game,rows,task=course(game.state.seed,game.state.config)){
    demand(!game.history.some(r=>r.meter));
    const fixed=lesson(task);
    demand(fixed.seed===game.state.seed&&JSON.stringify(fixed.config)===JSON.stringify(HarborMap.config(game.state.config)));
    return {format,seed:fixed.seed,lesson:fixed,program:program(rows),waves:game.history.map(r=>({
      orders:r.orders.map(o=>({...o})),damage:r.damage.slice(),hp:r.state.hp.slice(),spent:r.state.spent.slice()
    }))};
  }
  function decode(data){
    demand([format,"occ-harbor-1"].includes(data?.format)&&Array.isArray(data.waves));
    demand(Number.isInteger(data.seed));
    const task=data.format===format?lesson(data.lesson):course(data.seed);
    demand(data.seed===task.seed&&data.waves.length<=task.config.waves);
    const rows=program(data.program);
    let game=start(data.seed,task.config);
    for(const wave of data.waves){
      demand(Array.isArray(wave?.orders)&&wave.orders.length===2&&!game.state.done);
      game=play(game,wave.orders);
      const r=game.history[game.history.length-1];
      for(const key of ["damage","hp","spent"]){
        const actual=key==="damage"?r.damage:r.state[key];
        demand(JSON.stringify(actual)===JSON.stringify(wave[key]));
      }
    }
    return {game,rows,task};
  }

  // Each population meets opponents in proportion to their current frequency.
  // One baseline unit keeps a draw or a losing generation in the next census.
  function evolve(payoff,initial,steps){
    demand(Array.isArray(payoff)&&Array.isArray(initial)&&initial.length>0&&initial.length===payoff.length);
    demand(Number.isInteger(steps)&&steps>=1&&steps<=100);
    for(const row of payoff){
      demand(Array.isArray(row)&&row.length===initial.length);
      for(const v of row)demand(Number.isFinite(v)&&v>=0&&v<=3);
    }
    for(const n of initial)demand(Number.isFinite(n)&&n>0);
    demand(Number.isFinite(initial.reduce((s,n)=>s+n,0)));
    const norm=a=>{
      const sum=a.reduce((s,v)=>s+v,0);
      return a.map(v=>v/sum);
    };
    const series=[norm(initial)];
    for(let t=0;t<steps;t++){
      const p=series[t];
      series.push(norm(p.map((share,i)=>share*(1+payoff[i].reduce((s,v,j)=>s+v*p[j],0)))));
    }
    return series;
  }
  function arena(seed,rows,maps=5,config){
    demand(Number.isInteger(seed)&&seed>=0&&seed<=9999&&[1,5,20].includes(maps));
    const teams=[program(rows),preset(1),preset(2),preset(3),preset(4)];
    const {count,schedule}=TideLeague.create(teams.length);
    const pairs=[],results=[],payoff=teams.map((_,i)=>teams.map((_,j)=>i===j?1:0));
    const spent=teams.map(()=>0);
    if(config?.grid)maps=1;
    const legs=config?.grid?2:1;
    for(let k=0;k<maps;k++){
      const chart=(seed+k*7919)%10000;
      for(let leg=0;leg<legs;leg++)for(const fixture of schedule){
        const pair=leg?{a:fixture.b,b:fixture.a}:fixture;
        const {a,b}=pair;
        const {state}=match(chart,[teams[a],teams[b]],false,config);
        pairs.push(pair);
        const [x,y]=state.hp;
        results.push({seed:chart,score:[x,y],a,b});
        payoff[a][b]+=(x>y?3:x<y?0:1)/(maps*legs);
        payoff[b][a]+=(y>x?3:y<x?0:1)/(maps*legs);
        spent[a]+=state.spent[0];
        spent[b]+=state.spent[1];
      }
    }
    return {teams,results,payoff,spent,rows:TideLeague.standings({count,schedule:pairs,results})};
  }
  return {fields,limit,rates,valueMax,lessonFormat,lesson,course,passed,judge,program,preset,block,sense,decide,search,start,play,alternatives,match,encode,decode,evolve,arena};
})();

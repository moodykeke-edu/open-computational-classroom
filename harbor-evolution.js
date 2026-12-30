"use strict";

const HarborEvolution=(()=>{
  const P=HarborProgram, H=Harbor;
  const sizes=[24,80,200],lengths=[3,6,12],rates=[10,35,80];
  const choose=(random,list)=>list[Math.floor(random()*list.length)];
  const lenses=["damage","thrift"];
  const genes=["route","fleet","build","target","site","write"];
  function mutate(rows,random){
    const i=Math.floor(random()*rows.length);
    const row=rows[i];
    const pick=list=>choose(random,list);
    const op=random();
    if(op<.16&&rows.length<P.limit){
      const sensor=pick(P.fields.sensor.slice(0,-1));
      const top={round:6,loss:8,energy:9,health:28,enemy:3,memory:3}[sensor];
      rows.splice(i,0,{...row,sensor,op:pick(P.fields.op),value:1+Math.floor(random()*top),fleet:pick(H.fleets)});
      return "insert";
    }
    if(op<.24&&rows.length>1){
      rows.splice(Math.min(i,rows.length-2),1);
      return "remove";
    }
    const key=pick(i===rows.length-1?genes:genes.concat("sensor","op","value"));
    const max=P.valueMax(row.sensor);
    if(key==="value")row.value=(row.value+pick([1,2,max]))%(max+1);
    else row[key]=pick(P.fields[key].filter(k=>k!==row[key]&&k!=="always"));
    if(key==="sensor")row.value=Math.min(row.value,P.valueMax(row.sensor));
    return key;
  }
  function breed(a,b,random,rate){
    // A prefix of guards is inherited from one parent, the fallback from the other.
    const cutoff=Math.floor(random()*a.length);
    const spare=P.limit-cutoff;
    const rows=a.slice(0,cutoff).concat(b.slice(-spare)).map(r=>({...r}));
    const changes=[];
    if(random()*100<rate){
      changes.push(mutate(rows,random));
      if(random()<.25)changes.push(mutate(rows,random));
    }
    return {rows:P.program(rows),changes};
  }
  function score(rule,stats){
    return stats.wins*3+stats.draws+(stats.diff-(rule==="thrift"?stats.spent*.20:0))/2000;
  }
  function stats(){return {wins:0,draws:0,losses:0,diff:0,spent:0};}
  function credit(out,state,side){
    const d=state.hp[side]-state.hp[1-side];
    out[d===0?"draws":d>0?"wins":"losses"]++;
    out.diff+=d;out.spent+=state.spent[side];
  }
  function fight(task,x,y,reverse,record,other){
    const {state}=P.match(task.seed,reverse?[y,x]:[x,y],false,task.config);
    credit(record,state,Number(reverse));
    if(other)credit(other,state,Number(!reverse));
  }
  function evaluate(task,rows,opponents){
    const out=stats();
    for(const rival of opponents){
      fight(task,rows,rival,false,out);
      fight(task,rows,rival,true,out);
    }
    return out;
  }
  function transfer(source,rows){
    const task=P.lesson(source),echo=P.preset(4),out=stats();
    for(let k=1;k<=20;k++){
      const seed=(task.seed+k*7919)%10000;
      const config=task.config.grid?{...task.config,grid:HarborMap.fresh(seed)}:task.config;
      const test={seed,config};
      fight(test,rows,echo,false,out);
      fight(test,rows,echo,true,out);
    }
    return out;
  }
  function* evolve(source,base,{size=24,generations=3,rate=35,lens="damage"}={}){
    if(!sizes.includes(size)||!lengths.includes(generations)||!rates.includes(rate)||!lenses.includes(lens))
      throw new RangeError("Invalid breeding trial");
    const task=P.lesson(source),player=P.program(base);
    const founder=Array.isArray(player)?player:P.preset(0);
    const rivals=[P.preset(1),P.preset(2),P.preset(3),player];
    const random=WorldGrid.random(task.seed+1739);
    const history=[],pool=[],seen=new Set();
    let serial=0,done=0;
    const total=generations*size*(rivals.length*2+1);
    const child=(rows,parents=[],changes=[])=>{
      rows=P.program(rows);
      const genome=JSON.stringify(rows);
      seen.add(genome);
      return {id:++serial,rows,parents,changes,stats:stats(),genome};
    };
    for(const rows of [founder,...[1,2,3].map(P.preset)])pool.push(child(rows));
    while(pool.length<size){
      const a=choose(random,pool),b=choose(random,pool);
      const {rows,changes}=breed(a.rows,b.rows,random,100);
      pool.push(child(rows,[a.id,b.id],changes));
    }
    const pickParent=()=>[0,1,2].map(()=>Math.floor(random()*size)).sort((a,b)=>a-b)[0];
    for(let g=1;g<=generations;g++){
      for(let i=size-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [pool[i],pool[j]]=[pool[j],pool[i]];
      }
      for(let i=0;i<size;i+=2){
        const a=pool[i],b=pool[i+1];
        for(const unit of [a,b])unit.stats=evaluate(task,unit.rows,rivals);
        fight(task,a.rows,b.rows,false,a.stats,b.stats);
        fight(task,a.rows,b.rows,true,a.stats,b.stats);
        done+=rivals.length*4+2;
        yield {done,total,generation:g};
      }
      pool.sort((a,b)=>score(lens,b.stats)-score(lens,a.stats)||a.id-b.id);
      const {id,rows,stats:result,changes,parents}=pool[0];
      history.push({generation:g,id,rows:P.program(rows),parents,changes,stats:{...result},
        mutations:pool.filter(member=>member.changes.length).length,
        diversity:new Set(pool.map(member=>member.genome)).size});
      if(g===generations)break;
      const next=pool.slice(0,Math.ceil(size/10)).map(m=>({...m,changes:[],stats:stats()}));
      while(next.length<size){
        const a=pool[pickParent()],b=pool[pickParent()];
        const bred=breed(a.rows,b.rows,random,rate);
        next.push(child(bred.rows,[a.id,b.id],bred.changes));
      }
      pool.splice(0,size,...next);
    }
    const champion=history[history.length-1].rows;
    const test=task.config.grid?task:{...task,seed:(task.seed+3491)%10000};
    // Echo is outside the fixed opponent panel.
    const probe=[P.preset(4)];
    return {history,done,size,rate,lens,unique:seen.size,task,player,test,
      baseline:evaluate(test,player,probe),final:evaluate(test,champion,probe)};
  }
  return {evolve,sizes,lengths,rates,lenses,evaluate,transfer};
})();

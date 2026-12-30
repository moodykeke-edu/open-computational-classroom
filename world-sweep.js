"use strict";

const WorldSweep=(()=>{
  const T=WorldTimeline,H=WorldHabitat,U=WorldStudio,budget=6000000;
  /** @typedef {ReturnType<typeof T.make>} Book */
  /** @typedef {ReturnType<typeof H.start>} State */
  /** @typedef {{key:string,values:readonly number[]}} Axis */
  /** @typedef {{x:Axis,y?:Axis|null,seeds?:number[],field:string,metric:string,cell:number,steps:number}} Settings */
  /** @typedef {ReturnType<typeof prepare>} Plan */
  /** @typedef {{seed:number,value:number,baseline:number,delta:number,reversal:number|null}} Sample */
  /** @typedef {ReturnType<typeof summarize>} Row */

  /** @param {number} n @param {number} lo @param {number} hi */
  function integer(n,lo,hi){
    if(!Number.isSafeInteger(n)||n<lo||n>hi)throw new RangeError("Integer");
    return n;
  }
  /** @param {Axis} axis */
  function validateAxis({key,values}){
    if(!T.keys.includes(key)||!Array.isArray(values)||values.length<1||values.length>11||
      new Set(values).size!==values.length)throw new RangeError("Axis");
    for(const v of values)if(!Number.isFinite(v)||v<0||v>1)throw new RangeError("Fraction");
    return Object.freeze({key,values:Object.freeze([...values])});
  }
  /** @param {State} state */
  function copy(state){
    const clone={...state};
    for(const key of H.fields)clone[key]=state[key].slice();
    return clone;
  }
  /** @param {Book} book @param {Settings} options */
  function prepare(book,options){
    const {kind,size,seed,cells}=book.space,{b,beta,animalsB}=T.now(book);
    const x=validateAxis(options.x),y=options.y==null?null:validateAxis(options.y);
    if(y?.key===x.key)throw new RangeError("Duplicate parameter");
    const {seeds:input=[],metric}=options;
    if(!Array.isArray(input)||input.length>8||new Set(input).size!==input.length)throw new RangeError("Seeds");
    const fresh=input.length>0,seeds=Object.freeze(fresh?[...input]:[seed]);
    for(const s of seeds)integer(s,0,999999);
    const field=H.fields.find(k=>k===options.field);
    if(!field||!["mean","max","cell"].includes(metric))throw new RangeError("Metric");
    const cell=integer(options.cell,metric==="cell"?0:-1,cells.length-1);
    const steps=integer(options.steps,1,240),tick=fresh?0:b.tick;
    integer(tick,0,Number.MAX_SAFE_INTEGER-steps);
    const total=(1+x.values.length*(y?.values.length??1))*seeds.length*steps,cost=total*cells.length;
    if(cost>budget)throw new RangeError("Budget");
    const recipe=T.recipe(beta),snapshot=fresh?null:copy(b),animals={...animalsB};
    if(snapshot)H.check(book.space,snapshot);
    // Keep only the selected B frame, including its season and tagged individuals.
    /** @param {number} s */
    function start(s){
      if(!seeds.includes(s))throw new RangeError("Seed");
      const pair=T.make(WorldSpace.make(kind,size,s),recipe),frame=T.now(pair);
      frame.alpha=frame.beta;
      if(snapshot){
        frame.a=frame.b=copy(snapshot);
        frame.animalsA=frame.animalsB={...animals};
      }
      return pair;
    }
    return Object.freeze({kind,size,x,y,seeds,fresh,field,metric,cell,steps,tick,total,cost,start,
      knobs:Object.freeze({...recipe.knobs})});
  }
  /** @param {Plan} plan @param {number} i @param {number} j @param {ReturnType<typeof T.standard>} original */
  function variant({x,y},i,j,original){
    integer(i,0,x.values.length-1);
    integer(j,0,(y?.values.length??1)-1);
    const candidate=T.recipe(original);
    candidate.knobs[x.key]=x.values[i];
    if(y)candidate.knobs[y.key]=y.values[j];
    return candidate;
  }
  /** @param {State} state @param {typeof H.fields[number]} field @param {string} metric @param {number} cell */
  function measure(state,field,metric,cell){
    const row=state[field];
    return metric==="cell"?row[cell]:metric==="max"?Math.max(...row):U.mean(row);
  }
  /** @param {number} delta */
  function sign(delta){return delta < -1e-12?-1:delta>1e-12?1:0;}
  /** @param {number[]} differences */
  function reversal(differences){
    let first=0;
    for(const [step,delta] of differences.entries()){
      const direction=sign(delta);
      if(!direction)continue;
      if(first*direction<0)return step+1;
      first=direction;
    }
    return null;
  }
  /** @param {Plan} plan @param {number} i @param {number} j @param {Sample[]} samples @param {number[]} sums */
  function summarize({x,y},i,j,samples,sums){
    const values=samples.map(s=>s.value),mean=U.mean(values),baseline=U.mean(samples.map(s=>s.baseline));
    const sd=Math.sqrt(U.mean(values.map(v=>(v-mean)**2)));
    return {i,j,x:x.values[i],y:y?.values[j]??null,mean,sd,min:Math.min(...values),max:Math.max(...values),
      baseline,delta:mean-baseline,reversal:reversal(sums.map(v=>v/samples.length)),samples};
  }
  /** @param {Plan} plan */
  function* run(plan){
    const {seeds,start,x,y,steps,total,field,metric,cell}=plan;
    let done=0;
    // The reference trajectory is shared by all parameter pairs for this seed.
    const origins=[];
    for(const seed of seeds){
      const pair=start(seed),{space}=pair,{a,alpha}=T.now(pair),baseline=[];
      let state=a;
      for(let t=0;t<steps;t++){
        state=T.evolve(space,state,alpha);
        baseline.push(measure(state,field,metric,cell));
        yield {done:++done,total,row:null};
      }
      origins.push({seed,space,a,alpha,baseline});
    }
    for(let j=0;j<(y?.values.length??1);j++)for(let i=0;i<x.values.length;i++){
      const candidate=variant(plan,i,j,origins[0].alpha),sums=Array.from({length:steps},()=>0);
      /** @type {Sample[]} */
      const samples=[];
      for(const {seed,space,a,baseline} of origins){
        let state=a;
        const differences=[];
        for(let t=0;t<steps;t++){
          state=T.evolve(space,state,candidate);
          const value=measure(state,field,metric,cell),delta=value-baseline[t];
          sums[t]+=delta;
          differences.push(delta);
          if(t===steps-1)samples.push({seed,value,baseline:baseline[t],delta,reversal:reversal(differences)});
          const row=samples.length===seeds.length?summarize(plan,i,j,samples,sums):null;
          yield {done:++done,total,row};
        }
      }
    }
  }
  /** @param {Plan} plan @param {number} i @param {number} j @param {number} seed */
  function* replay(plan,i,j,seed){
    const pair=plan.start(seed),frame=T.now(pair);
    frame.beta=variant(plan,i,j,frame.alpha);
    for(let t=1;t<=plan.steps;t++){
      T.step(pair);
      yield t;
    }
    return pair;
  }
  /** @param {Plan} plan @param {number} i @param {number} j @param {number} seed */
  function open(plan,i,j,seed){
    const task=replay(plan,i,j,seed);
    let result=task.next();
    while(!result.done)result=task.next();
    return result.value;
  }
  /** @param {Plan} plan @param {Row[]} rows */
  function csv({kind,size,fresh,field,metric,cell,tick,steps,x,y,knobs},rows){
    const lines=[["kind","size","start","seed","start_tick","steps","field","metric","cell",
      "x_key","x_value","y_key","y_value","value","baseline","delta","reversal_step","n",
      "mean","sd","min","max","mean_baseline","mean_delta","mean_reversal_step",...T.keys.map(k=>"base_"+k)].join(",")];
    for(const r of rows)for(const s of r.samples){
      lines.push([kind,size,fresh?"seed":"snapshot",s.seed,tick,steps,field,metric,metric==="cell"?cell:"",
        x.key,r.x,y?.key,r.y,s.value,s.baseline,s.delta,s.reversal,r.samples.length,
        r.mean,r.sd,r.min,r.max,r.baseline,r.delta,r.reversal,...T.keys.map(k=>knobs[k])].join(","));
    }
    return lines.join("\r\n")+"\r\n";
  }
  return {prepare,measure,sign,run,replay,open,csv,budget};
})();

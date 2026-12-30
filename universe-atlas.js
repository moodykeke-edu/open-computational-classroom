"use strict";

function createUniverseAtlas(){
  const A=UniverseArena,Sp=UniverseSpace;
  const BUDGET=8000000;
  const MAX_AXIS=9;
  const MAX_SEEDS=4;
  const MAX_STEPS=240;

  /** @typedef {"extinct"|"uniform"|"spots"|"labyrinth"|"waves"} PhaseId */
  /** @typedef {{key:string,values:number[]}} Axis */
  /** @typedef {{x:Axis,y:Axis|null,seeds?:number[],channel:number,steps:number}} SweepOptions */
  /** @typedef {{i:number,j:number,x:number,y:number|null,mean:number,sdSeed:number,baseline:number,delta:number,
   * reversalOffset:number|null,reversal:number|null,sdSpace:number,gradEnergy:number,activeFrac:number,
   * motionDelta:number,phase:PhaseId,preview:Float32Array,previewSize:number,previewTopology:"grid"|"icosphere"|"voxel"}} AtlasRow */

  /** @type {Record<PhaseId,[string,string]>} */
  const phaseLabels={
    extinct:["熄灭","Extinct"],
    uniform:["均质","Uniform"],
    spots:["斑点","Spots"],
    labyrinth:["迷宫","Labyrinth"],
    waves:["波动","Waves"]
  };
  /** @type {Record<PhaseId,string>} */
  const phaseColors={
    extinct:"#475866",
    uniform:"#6495a8",
    spots:"#6ef0d2",
    labyrinth:"#ffd187",
    waves:"#b192ff"
  };

  /** @param {number} n @param {number} lo @param {number} hi */
  function intRange(n,lo,hi){
    if(!Number.isSafeInteger(n)||n<lo||n>hi)throw new RangeError("Integer out of range");
    return n;
  }
  /** @param {number} a @param {number} b @param {number} count */
  function linspace(a,b,count){
    if(count<=1)return [Number(a.toFixed(4))];
    const out=[];
    for(let i=0;i<count;i++)out.push(Number((a+(b-a)*i/(count-1)).toFixed(4)));
    return out;
  }
  /** Default 2D parameter sweep axes tuned per model to showcase dramatic phase transitions.
   * @param {keyof typeof A.models} model @param {number} [n] */
  function defaultAxes(model,n=5){
    const count=Math.max(2,Math.min(MAX_AXIS,Math.round(n)));
    const meta=A.models[model].paramMeta;
    const keys=Object.keys(meta);
    /** @type {Record<string,[string,number,number,string,number,number]>} */
    const presets={
      coral:["feed",.018,.062,"kill",.048,.068],
      planet:["feed",.60,1.18,"kill",.03,.17],
      swarm:["feed",.14,.58,"kill",.02,.12],
      atmosphere:["feed",.10,.90,"kill",.01,.12],
      nebula:["feed",.08,.40,"kill",.002,.06],
      gravity:["feed",.20,.98,"kill",.012,.12],
      custom:[keys[0],meta[keys[0]][2],meta[keys[0]][3],keys[1],meta[keys[1]][2],meta[keys[1]][3]]
    };
    const [xk,x0,x1,yk,y0,y1]=presets[model]||presets.custom;
    return {
      x:{key:xk,values:linspace(x0,x1,count)},
      y:{key:yk,values:linspace(y0,y1,count)}
    };
  }
  /** @param {string} model @param {Axis} axis */
  function validateAxis(model,axis){
    const meta=A.models[model].paramMeta;
    if(!axis||typeof axis!=="object"||!Object.hasOwn(meta,axis.key)||!Array.isArray(axis.values)||
      axis.values.length<1||axis.values.length>MAX_AXIS)throw new RangeError("Invalid axis");
    const [,,lo,hi]=meta[axis.key];
    const clean=[];
    for(const raw of axis.values){
      const v=Number(raw);
      if(!Number.isFinite(v)||v<lo||v>hi)throw new RangeError("Axis value out of bounds");
      clean.push(v);
    }
    if(new Set(clean).size!==clean.length)throw new RangeError("Duplicate axis values");
    return Object.freeze({key:axis.key,values:Object.freeze(clean)});
  }
  /** @param {number} d */
  function sign(d){return d<-1e-9?-1:d>1e-9?1:0;}
  /** @param {number[]} diffs */
  function findReversal(diffs){
    let first=0;
    for(let i=0;i<diffs.length;i++){
      const s=sign(diffs[i]);
      if(!s)continue;
      if(first&&first!==s)return i+1;
      first=s;
    }
    return null;
  }
  /** Deterministic spatial morphology classifier (read-only).
   * @param {ReturnType<typeof A.start>} state @param {number} channel
   * @param {{min:number,max:number}} spec @param {number} [motionDelta] */
  function classifyPhase(state,channel,spec,motionDelta=0){
    const row=state.channels[channel],n=row.length;
    const span=Math.max(1e-6,spec.max-spec.min);
    let sum=0,active=0;
    for(let i=0;i<n;i++){
      const norm=(row[i]-spec.min)/span;
      sum+=norm;
      if(norm>.08)active++;
    }
    const meanNorm=sum/n;
    let varSum=0;
    for(let i=0;i<n;i++){
      const d=(row[i]-spec.min)/span-meanNorm;
      varSum+=d*d;
    }
    const sdSpace=Math.sqrt(varSum/n);
    const activeFrac=active/n;

    // Mean absolute neighbor gradient normalized by channel span
    let gradSum=0,edges=0;
    if(state.topology==="icosphere"){
      const mesh=Sp.icosphere(state.size);
      for(let i=0;i<mesh.count;i++){
        const d=mesh.deg[i],base=i*6,vi=row[i];
        for(let k=0;k<d;k++){
          const nb=mesh.adj[base+k];
          if(nb>i){gradSum+=Math.abs(vi-row[nb])/span;edges++;}
        }
      }
    }else if(state.topology==="voxel"){
      const D=state.size,p=D*D;
      for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
        const i=z*p+y*D+x,vi=row[i];
        if(x+1<D){gradSum+=Math.abs(vi-row[i+1])/span;edges++;}
        if(y+1<D){gradSum+=Math.abs(vi-row[i+D])/span;edges++;}
        if(z+1<D){gradSum+=Math.abs(vi-row[i+p])/span;edges++;}
      }
    }else{
      const N=state.size;
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const i=y*N+x,vi=row[i];
        if(x+1<N){gradSum+=Math.abs(vi-row[i+1])/span;edges++;}
        if(y+1<N){gradSum+=Math.abs(vi-row[i+N])/span;edges++;}
      }
    }
    const gradEnergy=edges?gradSum/edges:0;
    const normMotion=motionDelta/span;

    /** @type {PhaseId} */
    let phase="spots";
    if(sdSpace<.015){
      phase=(meanNorm<.08||activeFrac<.03)?"extinct":"uniform";
    }else if(normMotion>.006){
      phase="waves";
    }else if(gradEnergy>.085&&sdSpace>.12){
      phase="labyrinth";
    }else{
      phase="spots";
    }
    return {phase,sdSpace,gradEnergy,activeFrac,motionDelta:normMotion};
  }
  /** Mean absolute change between two states on one channel.
   * @param {ReturnType<typeof A.start>} a @param {ReturnType<typeof A.start>} b @param {number} channel */
  function stepMotion(a,b,channel){
    const ra=a.channels[channel],rb=b.channels[channel];
    let sum=0;
    for(let i=0;i<ra.length;i++)sum+=Math.abs(rb[i]-ra[i]);
    return sum/ra.length;
  }
  /** Extract a compact preview buffer for fast living-tile rendering across all topologies.
   * @param {ReturnType<typeof A.start>} state @param {number} channel */
  function makePreview(state,channel){
    const row=state.channels[channel];
    if(state.topology==="icosphere"){
      return {preview:row.slice(),previewSize:state.size,previewTopology:"icosphere"};
    }
    if(state.topology==="voxel"){
      const D=state.size,plane=D*D,mid=Math.floor(D/2)*plane;
      return {preview:row.slice(mid,mid+plane),previewSize:D,previewTopology:"voxel"};
    }
    const N=state.size,tile=Math.min(N,32);
    if(tile===N)return {preview:row.slice(),previewSize:N,previewTopology:"grid"};
    const out=new Float32Array(tile*tile);
    for(let ty=0;ty<tile;ty++){
      const sy=Math.min(N-1,Math.floor((ty+.5)*N/tile));
      for(let tx=0;tx<tile;tx++){
        const sx=Math.min(N-1,Math.floor((tx+.5)*N/tile));
        out[ty*tile+tx]=row[sy*N+sx];
      }
    }
    return {preview:out,previewSize:tile,previewTopology:"grid"};
  }
  /** @param {ReturnType<typeof A.validateRecipe>} recipe @param {ReturnType<typeof A.start>|null} st */
  function countFor(recipe){
    if(recipe.topology==="icosphere")return Sp.icosphere(recipe.size).count;
    if(recipe.topology==="voxel")return recipe.size*recipe.size*recipe.size;
    return recipe.size*recipe.size;
  }
  /** Pure ES2021 clone for recipe objects (no global structuredClone required). @param {any} r */
  function cloneRecipe(r){
    return {...r,params:{...r.params},rules:{...r.rules}};
  }
  /** Prepare a deterministic 1D/2D parameter phase sweep.
   * @param {ReturnType<typeof A.validateRecipe>} recipeA
   * @param {ReturnType<typeof A.validateRecipe>} recipeB
   * @param {SweepOptions} options
   * @param {ReturnType<typeof A.start>|null} [forkState] */
  function prepare(recipeA,recipeB,options,forkState=null){
    const rA=A.validateRecipe(recipeA),rB=A.validateRecipe(recipeB);
    if(rA.model!==rB.model||rA.topology!==rB.topology||rA.size!==rB.size)
      throw new RangeError("Mismatched A/B space");
    const x=validateAxis(rA.model,options.x);
    const y=options.y==null?null:validateAxis(rA.model,options.y);
    if(y&&y.key===x.key)throw new RangeError("Duplicate parameter axis");
    const rawSeeds=options.seeds??[];
    if(!Array.isArray(rawSeeds)||rawSeeds.length>MAX_SEEDS||new Set(rawSeeds).size!==rawSeeds.length)
      throw new RangeError("Invalid seeds");
    const fresh=rawSeeds.length>0;
    const seeds=Object.freeze(fresh?rawSeeds.map(s=>intRange(Number(s),0,999999)):[rA.seed]);
    const channel=intRange(Number(options.channel),0,3);
    const steps=intRange(Number(options.steps),1,MAX_STEPS);
    const cells=countFor(rA);
    const total=(1+x.values.length*(y?y.values.length:1))*seeds.length*steps;
    const cost=total*cells;
    if(cost>BUDGET)throw new RangeError("Sweep budget exceeded ("+cost+" > "+BUDGET+")");
    const frozenFork=(!fresh&&forkState)?A.clone(forkState):null;
    if(frozenFork&&(frozenFork.topology!==rA.topology||frozenFork.size!==rA.size||frozenFork.count!==cells))
      throw new RangeError("Fork state mismatch");
    const forkTick=frozenFork?frozenFork.tick:0;
    /** @param {number} seed */
    function startState(seed){
      if(frozenFork)return A.clone(frozenFork);
      return A.start({...rA,seed});
    }
    return Object.freeze({
      recipeA:cloneRecipe(rA),recipeB:cloneRecipe(rB),
      model:rA.model,topology:rA.topology,size:rA.size,cells,
      x,y,seeds,fresh,channel,steps,forkTick,total,cost,
      forkState:frozenFork,startState
    });
  }
  /** Build a candidate recipe overriding axis parameters on recipeB.
   * @param {ReturnType<typeof prepare>} plan @param {number} i @param {number} j */
  function candidate(plan,i,j){
    intRange(i,0,plan.x.values.length-1);
    intRange(j,0,(plan.y?plan.y.values.length:1)-1);
    const r=cloneRecipe(plan.recipeB);
    r.params[plan.x.key]=plan.x.values[i];
    if(plan.y)r.params[plan.y.key]=plan.y.values[j];
    return r;
  }
  /** Generator executing the sweep incrementally so the UI stays fluid and tiles pop in live.
   * @param {ReturnType<typeof prepare>} plan */
  function* run(plan,lane=0,lanes=1){
    if(!Number.isInteger(lanes)||!Number.isInteger(lane)||lane<0||lane>=lanes)throw new RangeError("Invalid lane");
    const spec=A.models[plan.model].channels[plan.channel];
    const {seeds,steps,channel,total,x,y,forkTick}=plan;
    let done=0;
    /** @type {{seed:number,start:ReturnType<typeof A.start>,baseSeries:number[],baseFinal:number}[]} */
    const origins=[];
    for(const seed of seeds){
      const st0=plan.startState(seed);
      const rBase={...plan.recipeA,seed:plan.fresh?seed:plan.recipeA.seed};
      let st=st0;
      const baseSeries=[];
      for(let t=0;t<steps;t++){
        st=A.step(st,rBase);
        baseSeries.push(A.stats(st,channel).mean);
        done++;
        if(t+1<steps&&done%8===0)yield {done,total,row:null};
      }
      origins.push({seed,start:st0,baseSeries,baseFinal:baseSeries[steps-1]});
      yield {done,total,row:null};
    }
    const ny=y?y.values.length:1;
    for(let j=0;j<ny;j++)for(let i=0;i<x.values.length;i++){
      if((j*x.values.length+i)%lanes!==lane)continue;
      const rCandBase=candidate(plan,i,j);
      const diffSums=new Float64Array(steps);
      const finals=[],baselines=[];
      let firstFinal=null,firstMotion=0;
      for(let si=0;si<origins.length;si++){
        const orig=origins[si];
        const rCand={...rCandBase,seed:plan.fresh?orig.seed:rCandBase.seed};
        let prev=orig.start,st=orig.start;
        for(let t=0;t<steps;t++){
          prev=st;
          st=A.step(st,rCand);
          diffSums[t]+=A.stats(st,channel).mean-orig.baseSeries[t];
          done++;
          if((t+1<steps||si+1<origins.length)&&done%8===0)yield {done,total,row:null};
        }
        const m=A.stats(st,channel).mean;
        finals.push(m);
        baselines.push(orig.baseFinal);
        if(si===0){
          firstFinal=st;
          firstMotion=stepMotion(prev,st,channel);
        }
      }
      const mean=finals.reduce((a,b)=>a+b,0)/finals.length;
      const baseline=baselines.reduce((a,b)=>a+b,0)/baselines.length;
      const variance=finals.reduce((a,v)=>a+(v-mean)*(v-mean),0)/finals.length;
      const sdSeed=Math.sqrt(variance);
      const avgDiffs=Array.from(diffSums,d=>d/origins.length);
      const reversalOffset=findReversal(avgDiffs);
      const morph=classifyPhase(firstFinal,channel,spec,firstMotion);
      const pv=makePreview(firstFinal,channel);
      /** @type {AtlasRow} */
      const row={
        i,j,x:x.values[i],y:y?y.values[j]:null,
        mean,sdSeed,baseline,delta:mean-baseline,
        reversalOffset,reversal:reversalOffset===null?null:forkTick+reversalOffset,
        sdSpace:morph.sdSpace,gradEnergy:morph.gradEnergy,activeFrac:morph.activeFrac,
        motionDelta:morph.motionDelta,phase:morph.phase,
        preview:pv.preview,previewSize:pv.previewSize,previewTopology:pv.previewTopology
      };
      yield {done,total,row};
    }
  }
  function mixedParams(a,b,rand){
    const mix=0.25+rand()*0.5,params={};
    for(const [key,[,,lo,hi]] of Object.entries(A.models.custom.paramMeta)){
      const value=mix*a.params[key]+(1-mix)*b.params[key]+(rand()-.5)*(hi-lo)*.1;
      params[key]=Number(Math.max(lo,Math.min(hi,value)).toFixed(2));
    }
    return params;
  }
  function* trial(state,recipe,steps){
    let next=state;
    for(let i=0;i<steps;i++){next=A.step(next,recipe);yield null;}
    return next;
  }
  function distance(next,reference){
    let sum=0,first=-1;
    const [u,v]=next.channels,[a,b]=reference.channels;
    for(let i=0;i<next.count;i++){
      const d=Math.abs(u[i]-a[i])+Math.abs(v[i]-b[i]);
      if(d&&first<0)first=i;
      sum+=d;
    }
    return {first,error:sum/(next.count*2)};
  }
  function readings(next,reference){
    return {...distance(next,reference),u:A.stats(next,0).mean,v:A.stats(next,1).mean};
  }
  function checkParents(state,a,b){
    for(const r of [a,b]){
      if(r.model!=="custom"||!r.rules.u||!r.rules.v)throw new Error("Both custom U/V pairs are required");
      if(r.topology!==state.topology||r.size!==state.size||countFor(r)!==state.count||
         r.boundary!==a.boundary||r.agentCount||state.agents)throw new Error("Mismatched rule environments");
    }
  }
  function* practice(state,a,b,seed,steps){
    intRange(seed,0,999999);intRange(steps,1,64);
    checkParents(state,a,b);
    const rand=A.prng(seed),variants=[a,b];
    for(const [u,v] of [[a,b],[b,a]]){
      variants.push(A.validateRecipe({...b,params:mixedParams(a,b,rand),rules:{u:u.rules.u,v:v.rules.v}}));
    }
    let reference;
    for(const recipe of variants){
      const next=yield* trial(state,recipe,steps);
      reference??=next;
      yield {recipe,...readings(next,reference)};
    }
  }

  const baseGenes=rules=>({u:{base:rules.u},v:{base:rules.v}});
  function expression(gene){
    if(gene.graph)return occCoordinates.formula(gene.graph,A.variables);
    const {base,term,offset}=gene;
    if(!offset)return base;
    return "("+base+") "+(offset>0?"+":"-")+" "+(Math.abs(offset)/100).toFixed(2)+" * "+term;
  }
  function mutate(genes,key,amount,linkRandom){
    const field=key.toUpperCase(),old=genes[key];
    if(linkRandom){
      const sources=key==="u"?["v","nv","w","s"]:["u","nu","w","s"];
      const input=sources[Math.floor(linkRandom()*sources.length)];
      const next=old.input===input?{base:old.base}:{base:old.base,input,offset:amount,term:"("+input+" - 0.5)"};
      return {child:{...genes,[key]:next},mutation:{field,from:old.input??null,to:next.input??null}};
    }
    const offset=old.offset||0,change=Math.abs(offset+amount)>50?-amount:amount;
    const next={base:old.base,term:"lap"+field,offset:offset+change};
    return {child:{...genes,[key]:next},mutation:{field,delta:change/100}};
  }
  function mutateGraph(genes,key,random){
    const graph=occCoordinates.graph(genes[key].base,A.variables);
    const pick=xs=>xs[Math.floor(random()*xs.length)];
    const operators=graph.nodes.filter(node=>node.args.length);
    const edit=operators.length?pick(["grow","swap","prune"]):"grow";
    const node=pick(edit==="grow"?graph.nodes:operators);
    const mutation={field:key.toUpperCase(),edit,node:node.id,from:node.op};
    const binary=["+","-","*","min","max"];
    if(edit==="swap"){
      const choices=node.args.length===1?["abs","sin","cos"]:binary;
      node.op=pick(choices.filter(op=>op!==node.op));
      mutation.to=node.op;
    }else{
      // Redirect the existing references first. A new operator consumes the old
      // node, so including that new edge in the rewrite would form a cycle.
      const growing=edit==="grow";
      const target=growing?graph.nodes.length:pick(node.args);
      if(graph.root===node.id)graph.root=target;
      for(const parent of graph.nodes)parent.args=parent.args.map(id=>id===node.id?target:id);
      if(growing){
        mutation.to=pick(binary);
        mutation.input=pick(["u","v","nu","nv","w","s","feed","rate"]);
        graph.nodes.push({id:target,op:mutation.to,args:[node.id,target+1]},
          {id:target+1,op:mutation.input,args:[]});
      }else mutation.to=target;
    }
    return {child:{...genes,[key]:{graph}},mutation};
  }
  function nicheOrigin(origin,w){
    intRange(w,0,1);
    const state=A.clone(origin);
    state.channels[2].fill(w);
    return state;
  }
  function assignment(x,y,field){
    const score=(low,high)=>low.niches[0][field]+high.niches[1][field];
    const xy=score(x,y),yx=score(y,x);
    const [low,high]=xy>=yx?[x,y]:[y,x];
    return {field,low:low.id,high:high.id,score:Math.max(xy,yx)};
  }
  function* nearestHistory(pool,archive){
    const nearest=[];
    for(const {row,end} of pool){
      let error=Infinity,prior;
      for(const [id,record] of archive){
        const d=distance(end,record).error;
        if(d<error){error=d;prior=id;}
        if(!error)break;
        yield null;
      }
      nearest.push({id:row.id,prior,error});
    }
    return nearest;
  }
  function selectPair(pool,goal,pressure,rand,nicheField,nearest){
    const pairs=[];
    let total=0,spread=0,best=-Infinity,chosen;
    for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
      const x=pool[i],y=pool[j],gap=distance(x.end,y.end).error;
      const match=nicheField?assignment(x.row,y.row,nicheField):null;
      const score=nearest?Math.min(nearest[i].error,gap)+Math.min(nearest[j].error,gap):
        match?match.score:goal==="diverse"?gap:-(x.row.change+y.row.change);
      const pair={x,y,gap,match,score};
      if(score>best){chosen=pair;best=score;}
      pairs.push(pair);total+=gap;spread=Math.max(spread,gap);
    }
    const guided=rand()*100<pressure;
    const random=pairs[Math.floor(rand()*pairs.length)];
    const {x,y,gap,match,score}=guided?chosen:random;
    const stats={guided,diversity:total/pairs.length,spread,gap,selected:[x.row.id,y.row.id]};
    if(match)stats.assignment={...match,best};
    if(nearest)stats.novelty={nearest,score,best};
    return {survivors:[x,y],stats};
  }
  function populationCost(count,{steps,generations,goal}){
    if(!["diverse","stable","niches","seasons","novelty"].includes(goal))throw new Error("Unknown selection goal");
    intRange(steps,1,64);intRange(generations,1,32);
    const habitats=goal==="niches"||goal==="seasons"?2:0;
    return {habitats,cost:count*steps*(2+4*generations)*(1+habitats)};
  }
  function* population(state,recipeA,recipeB,options){
    const a=A.validateRecipe(recipeA),b=A.validateRecipe(recipeB);
    checkParents(state,a,b);
    const {seed,steps,generations,goal,pressure,variation="diffusion"}=options;
    intRange(seed,0,999999);intRange(pressure,0,100);
    if(!["diffusion","wiring","graph"].includes(variation))throw new Error("Unknown mutation type");
    const {cost,habitats:niches}=populationCost(state.count,options);
    if(cost>BUDGET)throw new RangeError("Population budget exceeded ("+cost+" > "+BUDGET+")");
    const origin=A.clone(state),rand=A.prng(seed),rounds=[];
    const habitats=niches?[nicheOrigin(origin,0),nicheOrigin(origin,1)]:null;
    // A separate stream keeps parameter draws and selection pressure paired across modes.
    const editRandom=variation!=="diffusion"?A.prng(seed+1):null;
    const archive=goal==="novelty"?new Map():null;
    let reference;
    function* evaluate(id,recipe,genes,parents,mutation){
      const end=yield* trial(origin,recipe,steps);
      reference??=end;
      const row={id,recipe,parents,mutation,...readings(end,reference),change:distance(end,origin).error};
      if(habitats){
        row.niches=[];
        for(const habitat of habitats){
          const field=yield* trial(habitat,recipe,steps);
          row.niches.push({U:A.stats(field,0).mean,V:A.stats(field,1).mean});
        }
      }
      return {row,end,genes};
    }
    let parents=[];
    for(const [id,r] of [["A",a],["B",b]]){
      parents.push(yield* evaluate(id,r,baseGenes(r.rules),[],null));
    }
    const founders=parents.map(x=>x.row);
    for(let g=1;g<=generations;g++){
      if(archive)for(const {row,end} of parents){
        archive.set(row.id,{count:end.count,channels:end.channels.slice(0,2)});
      }
      const pool=parents.slice(),offspring=[];
      for(const [u,v] of [parents,[parents[1],parents[0]]]){
        const params=mixedParams(parents[0].row.recipe,parents[1].row.recipe,rand);
        const from=[u.row.id,v.row.id];
        const genes={u:u.genes.u,v:v.genes.v};
        const key=rand()<.5?"u":"v";
        const amount=(rand()<.5?-1:1)*(2+Math.floor(rand()*11));
        const edit=variation==="graph"?mutateGraph(genes,key,editRandom):mutate(genes,key,amount,editRandom);
        let control;
        for(const {child,mutation} of [{child:genes,mutation:null},edit]){
          const id=g+"."+(offspring.length+1);
          try{
            const rules={u:expression(child.u),v:expression(child.v)};
            const inherited=variation==="graph"?baseGenes(rules):child;
            const member=yield* evaluate(id,A.validateRecipe({...b,params,rules}),inherited,from,mutation);
            if(!mutation)control=member.end;
            else member.row.pairedError=control?distance(member.end,control).error:null;
            pool.push(member);offspring.push(member.row);
          }catch(e){
            if(!e.field&&!(e instanceof SyntaxError))throw e;
            offspring.push({id,parents:from,mutation,rejected:true});
          }
        }
      }
      const field=niches?(goal==="seasons"&&g%2===0?"V":"U"):null;
      const nearest=archive?yield* nearestHistory(pool,archive):null;
      const {survivors,stats}=selectPair(pool,goal,pressure,rand,field,nearest);
      const round={generation:g,parents:parents.map(x=>x.row.id),offspring,...stats};
      rounds.push(round);parents=survivors;
      yield round;
    }
    const settings={seed,steps,generations,goal,pressure};
    if(editRandom)settings.variation=variation;
    return {origin,founders,options:settings,rounds,final:parents.map(x=>x.end)};
  }
  function packPopulation(study){
    if(study.rounds.length!==study.options.generations)throw new Error("Incomplete lineage");
    return {version:"occ-universe-population-1",origin:serializeState(study.origin),
      founders:study.founders,options:study.options,rounds:study.rounds,final:study.final.map(serializeState)};
  }
  function* replayPopulation(data){
    if(data?.version!=="occ-universe-population-1"||data.founders?.length!==2||
       !Array.isArray(data.rounds)||data.rounds.length!==data.options?.generations||data.final?.length!==2)
      throw new Error("Invalid lineage");
    const a=A.validateRecipe(data.founders[0].recipe),b=A.validateRecipe(data.founders[1].recipe);
    const result=yield* population(deserializeState(data.origin,a),a,b,data.options);
    const expected=packPopulation(result);
    for(const key of Object.keys(expected)){
      if(JSON.stringify(data[key])!==JSON.stringify(expected[key]))throw new Error("Lineage mismatch");
    }
    return result;
  }

  /** Export deterministic CSV of sweep rows.
   * @param {ReturnType<typeof prepare>} plan @param {AtlasRow[]} rows */
  function csv(plan,rows){
    const header="model,topology,size,channel,fork_tick,x_key,x_val,y_key,y_val,seed_count,steps,mean,sd_seed,baseline,delta,reversal_tick,sd_space,grad_energy,phase";
    const lines=rows.map(r=>[
      plan.model,plan.topology,plan.size,plan.channel,plan.forkTick,
      plan.x.key,r.x,plan.y?plan.y.key:"",r.y??"",
      plan.seeds.length,plan.steps,
      r.mean.toFixed(6),r.sdSeed.toFixed(6),r.baseline.toFixed(6),r.delta.toFixed(6),
      r.reversal===null?"":r.reversal,
      r.sdSpace.toFixed(6),r.gradEnergy.toFixed(6),r.phase
    ].join(","));
    return [header,...lines].join("\r\n")+"\r\n";
  }
  // JSON.stringify normally loses the sign of zero in velocity fields.
  const serializeSeries=values=>Array.from(values,v=>Object.is(v,-0)?"-0":v);
  function readSeries(values,length){
    if(!Array.isArray(values)||values.length!==length)throw new Error("Invalid field length");
    const out=new Float32Array(length);
    for(let i=0;i<length;i++){
      const v=values[i]==="-0"?-0:values[i];
      if(!Number.isFinite(v)||!Number.isFinite(Math.fround(v)))throw new Error("Non-finite field value");
      out[i]=v;
    }
    return out;
  }
  const agentFields=topology=>topology==="grid"?["x","y","vx","vy","heading","energy"]:["x","y","z","vx","vy","vz","heading","energy"];
  /** @param {ReturnType<typeof A.start>} state */
  function serializeState(state){
    return {
      tick:state.tick,topology:state.topology,size:state.size,count:state.count,
      channels:state.channels.map(serializeSeries),
      agents:state.agents?Object.fromEntries(agentFields(state.topology).map(k=>[k,serializeSeries(state.agents[k])])):null
    };
  }
  /** @param {any} raw @param {ReturnType<typeof A.validateRecipe>} recipe */
  function deserializeState(raw,recipe){
    if(!raw||typeof raw!=="object"||raw.topology!==recipe.topology||raw.size!==recipe.size)
      throw new Error("Invalid fork state");
    const count=countFor(recipe);
    if(raw.count!==count||!Number.isSafeInteger(raw.tick)||raw.tick<0||raw.tick>Number.MAX_SAFE_INTEGER-1000000)throw new Error("Invalid fork state");
    if(!Array.isArray(raw.channels)||raw.channels.length!==4)throw new Error("Invalid channels");
    const channels=raw.channels.map(arr=>readSeries(arr,count));
    let agents=null,agentCounts=null;
    const expectedAgents=["swarm","gravity","atmosphere"].includes(recipe.model);
    if(Boolean(raw.agents)!==expectedAgents)throw new Error("Mismatched agent state");
    if(raw.agents){
      const len=raw.agents.x?.length;
      if(!Number.isInteger(len)||len!==recipe.agentCount||len<1||len>2048)throw new Error("Invalid fork agents");
      if(recipe.topology==="grid"&&(raw.agents.z!==undefined||raw.agents.vz!==undefined))throw new Error("Unexpected 3D coordinates");
      agents=Object.fromEntries(agentFields(recipe.topology).map(key=>[key,readSeries(raw.agents[key],len)]));
      if(recipe.topology==="icosphere"&&agents.z){
        const mesh=Sp.icosphere(recipe.size);
        agents.cellId=new Int32Array(len);
        agentCounts=new Uint16Array(count);
        for(let i=0;i<len;i++){
          const ci=Sp.nearestCell(mesh,-1,agents.x[i],agents.y[i],agents.z[i]);
          agents.cellId[i]=ci;agentCounts[ci]++;
        }
      }else if(recipe.topology==="voxel"&&agents.z){
        const D=recipe.size;
        agents.cellId=new Int32Array(len);
        agentCounts=new Uint16Array(count);
        for(let i=0;i<len;i++){
          const ix=Math.max(0,Math.min(D-1,Math.floor(agents.x[i])));
          const iy=Math.max(0,Math.min(D-1,Math.floor(agents.y[i])));
          const iz=Math.max(0,Math.min(D-1,Math.floor(agents.z[i])));
          const ci=(iz*D+iy)*D+ix;
          agents.cellId[i]=ci;agentCounts[ci]++;
        }
      }else if(recipe.topology==="grid"){
        agentCounts=new Uint16Array(count);
        const N=recipe.size;
        for(let i=0;i<len;i++){
          const cx=Math.max(0,Math.min(N-1,Math.floor(agents.x[i])));
          const cy=Math.max(0,Math.min(N-1,Math.floor(agents.y[i])));
          agentCounts[cy*N+cx]++;
        }
      }
    }
    return {tick:raw.tick,topology:recipe.topology,size:recipe.size,count,channels,agents,agentCounts};
  }
  /** Pack a reproducible study bundle for cross-machine/cross-bundle verification.
   * @param {ReturnType<typeof prepare>} plan @param {AtlasRow[]} rows */
  function pack(plan,rows){
    return {
      version:"occ-universe-study-1",
      recipeA:cloneRecipe(plan.recipeA),
      recipeB:cloneRecipe(plan.recipeB),
      options:{
        x:{key:plan.x.key,values:[...plan.x.values]},
        y:plan.y?{key:plan.y.key,values:[...plan.y.values]}:null,
        seeds:plan.fresh?[...plan.seeds]:[],
        channel:plan.channel,
        steps:plan.steps
      },
      forkState:plan.forkState?serializeState(plan.forkState):null,
      csv:csv(plan,rows)
    };
  }
  /** Validate and unpack a study bundle, returning a ready-to-run plan + reference CSV.
   * @param {any} data */
  function unpack(data){
    if(!data||typeof data!=="object"||data.version!=="occ-universe-study-1")
      throw new Error("Invalid study bundle");
    if(typeof data.csv!=="string"||!data.csv.length||data.csv.length>2000000)
      throw new Error("Invalid study CSV");
    const rA=A.validateRecipe(data.recipeA),rB=A.validateRecipe(data.recipeB);
    const fork=data.forkState?deserializeState(data.forkState,rA):null;
    const plan=prepare(rA,rB,data.options,fork);
    return {plan,csv:data.csv};
  }
  /** Compare two CSV outputs line by line; returns 0 on exact match or 1-based line number of first diff.
   * @param {string} expected @param {string} actual */
  function compare(expected,actual){
    if(expected===actual)return 0;
    const a=expected.split(/\r?\n/),b=actual.split(/\r?\n/);
    for(let i=0;i<Math.max(a.length,b.length);i++)if(a[i]!==b[i])return i+1;
    return 0;
  }

  /** Escape HTML text safely. @param {string} s */
  function escHtml(s){
    return String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      .replaceAll('"',"&quot;").replaceAll("'","&#39;");
  }
  /** Validate embedded raster image data URL. @param {string} url */
  function checkRaster(url){
    if(typeof url!=="string"||!/^data:image\/(?:png|webp|jpeg);base64,[a-zA-Z0-9+/]+={0,2}$/.test(url))
      throw new Error("Invalid raster image");
    return url;
  }
  /** Build a self-contained interactive offline HTML exhibit of the Phase Atlas matrix.
   * Viewers can click any tile to inspect its enlarged morphology & diagnostics, toggle Δ heatmap,
   * and download both CSV and reproducible `occ-universe-study-1` JSON without any server.
   * @param {{plan:ReturnType<typeof prepare>,rows:AtlasRow[],shots:string[],english?:boolean,theme?:string,lens?:string}} input */
  function exhibit({plan,rows,shots,english=false,theme="cosmos",lens="relief"}){
    if(!plan||!Array.isArray(rows)||!rows.length)throw new RangeError("Empty atlas");
    if(!Array.isArray(shots)||shots.length!==rows.length)throw new RangeError("Mismatched tile shots");
    const safeShots=shots.map(checkRaster);
    const t=(zh,en)=>english?en:zh;
    const isPaper=theme==="paper"||lens==="ink"||lens==="engraving";
    const bg=isPaper?"#f3ede0":"#060e18",card=isPaper?"#ebe3d0":"#0e1d2c",line=isPaper?"#cfc4ab":"#203848";
    const ink=isPaper?"#1b2c34":"#e5f1f5",sub=isPaper?"#56666d":"#8ea9b9",mint=isPaper?"#b8422b":"#6ef0d2",amber=isPaper?"#8d5a1c":"#ffd187";
    const spec=A.models[plan.model];
    const chSpec=spec.channels[plan.channel];
    const xMeta=spec.paramMeta[plan.x.key],yMeta=plan.y?spec.paramMeta[plan.y.key]:null;
    const xName=t(xMeta[0],xMeta[1]),yName=yMeta?t(yMeta[0],yMeta[1]):"";
    const title=t(...spec.name)+" · "+t("相空间图谱","Phase Atlas");
    const topoTag=plan.topology==="icosphere"?t("测地球面 L"+plan.size,"Icosphere L"+plan.size)
      :plan.topology==="voxel"?t("3D 体素 "+plan.size+"³","3D Voxel "+plan.size+"³"):plan.size+"×"+plan.size;
    const originTag=plan.fresh?t("t 0 多种子 ("+plan.seeds.join(",")+")","t 0 seeds ("+plan.seeds.join(",")+")")
      :t("游标分叉 t "+plan.forkTick,"Fork at t "+plan.forkTick);
    const counts={extinct:0,uniform:0,spots:0,labyrinth:0,waves:0};let revs=0;
    for(const r of rows){counts[r.phase]++;if(r.reversal!==null)revs++;}
    const maxAbs=Math.max(.02,...rows.map(r=>Math.abs(r.delta)));
    const payload=rows.map((r,idx)=>({
      idx,i:r.i,j:r.j,x:r.x,y:r.y,mean:Number(r.mean.toFixed(6)),baseline:Number(r.baseline.toFixed(6)),
      delta:Number(r.delta.toFixed(6)),sdSpace:Number(r.sdSpace.toFixed(5)),gradEnergy:Number(r.gradEnergy.toFixed(5)),
      sdSeed:Number(r.sdSeed.toFixed(5)),reversal:r.reversal,phase:r.phase,
      phaseLabel:t(...phaseLabels[r.phase]),color:phaseColors[r.phase],shot:safeShots[idx]
    }));
    const studyPkg=pack(plan,rows);
    const csvText=studyPkg.csv;
    const endScript="</scr"+"ipt>";
    const safeRows=JSON.stringify(payload).replaceAll("<","\\u003c");
    const safeStudy=JSON.stringify(studyPkg).replaceAll("<","\\u003c");
    const safeCsv=JSON.stringify(csvText).replaceAll("<","\\u003c");
    const nx=plan.x.values.length,ny=plan.y?plan.y.values.length:1;
    const legendHtml=Object.entries(phaseLabels).map(([k,lbl])=>
      `<span><i style="background:${phaseColors[k]}"></i>${escHtml(t(...lbl))} ${counts[k]}</span>`
    ).join("")+(revs?`<span>★ ${escHtml(t("反转","Rev"))} ${revs}</span>`:"");
    const defIdx=Math.floor(rows.length/2);
    return `<!doctype html>
<html lang="${english?"en":"zh-CN"}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>OCC · ${escHtml(title)}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:${bg};color:${ink};font:14px/1.55 system-ui,"Microsoft YaHei",sans-serif;padding:22px;font-variant-numeric:tabular-nums}
main{max-width:1080px;margin:0 auto}
h1{margin:0 0 4px;font-size:22px}
.meta{color:${sub};font-size:13px;margin-bottom:14px}
.legend{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 14px}
.legend span{display:inline-flex;align-items:center;gap:5px;font-size:12px;padding:3px 9px;border-radius:99px;background:${card};border:1px solid ${line}}
.legend i{width:8px;height:8px;border-radius:99px;display:inline-block}
.layout{display:grid;grid-template-columns:minmax(280px,1.25fr) minmax(260px,.95fr);gap:18px;align-items:start}
@media(max-width:780px){.layout{grid-template-columns:1fr}}
.card{background:${card};border:1px solid ${line};border-radius:14px;padding:14px}
#grid{display:grid;grid-template-columns:52px repeat(${nx},minmax(0,1fr));gap:6px;align-items:stretch}
.ax{font:11px Consolas,monospace;color:${sub};display:flex;align-items:center;justify-content:center}
.tile{position:relative;padding:0;border:2px solid ${line};border-radius:9px;overflow:hidden;aspect-ratio:1/1;background:${bg};cursor:pointer;transition:transform .12s,border-color .15s}
.tile:hover{transform:scale(1.03);border-color:${mint};z-index:2}
.tile[aria-selected=true]{border-color:${mint};box-shadow:0 0 0 3px ${isPaper?"rgba(184,66,43,.28)":"rgba(110,240,210,.32)"};z-index:3}
.tile img{width:100%;height:100%;display:block;object-fit:cover}
.tile .dnum{display:none;width:100%;height:100%;align-items:center;justify-content:center;font:700 12px Consolas,monospace}
.delta-mode .tile img{display:none}.delta-mode .tile .dnum{display:flex}
.dot{position:absolute;top:4px;left:4px;width:7px;height:7px;border-radius:99px;box-shadow:0 0 0 1px rgba(0,0,0,.6)}
.star{position:absolute;top:2px;right:4px;font:700 11px/1 system-ui;color:#ffd187;text-shadow:0 1px 3px rgba(0,0,0,.95)}
.foot{text-align:center;font:12px Consolas,monospace;color:${sub};margin-top:8px}
#spot{width:100%;border-radius:10px;border:1px solid ${line};display:block;aspect-ratio:1/1;object-fit:cover;background:${bg}}
table{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px}
th,td{padding:6px 8px;border-bottom:1px solid ${line};text-align:right}th:first-child,td:first-child{text-align:left;color:${sub}}
.bar{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
button.act{padding:8px 13px;border:1px solid ${line};border-radius:9px;background:${card};color:${ink};font:600 13px system-ui;cursor:pointer}
button.act.pri{background:${mint};border-color:transparent;color:${isPaper?"#fdf9f0":"#072026"}}
button.act:hover{filter:brightness(1.08)}
.pos{color:${mint}}.neg{color:${amber}}
</style>
</head>
<body><main>
<h1>${escHtml(title)}</h1>
<div class="meta">OCC · ${escHtml(topoTag)} · ${escHtml(t(...chSpec.label))} · ${escHtml(originTag)} · ${plan.steps} ${escHtml(t("步","steps"))} · ${escHtml(t("透镜：","Lens: "))}${escHtml(lens)}</div>
<div class="legend">${legendHtml}</div>
<div class="layout">
  <div class="card">
    <div id="grid"></div>
    <div class="foot">X: ${escHtml(xName)}${yName?"  ·  Y: "+escHtml(yName):""}</div>
    <div class="bar">
      <button id="toggle" class="act" type="button">${escHtml(t("切换：净差热图 Δ","Toggle: Δ Heatmap"))}</button>
      <button id="dl-study" class="act pri" type="button">${escHtml(t("下载可复验研究包 JSON","Download study JSON"))}</button>
      <button id="dl-csv" class="act" type="button">${escHtml(t("导出 CSV","Export CSV"))}</button>
    </div>
  </div>
  <div class="card">
    <img id="spot" alt="Spotlight">
    <table><tbody id="diag"></tbody></table>
  </div>
</div>
<script id="occ-atlas-rows" type="application/json">${safeRows}${endScript}
<script id="occ-atlas-study" type="application/json">${safeStudy}${endScript}
<script id="occ-atlas-csv" type="application/json">${safeCsv}${endScript}
<script>(()=>{const rows=JSON.parse(document.getElementById("occ-atlas-rows").textContent),xVals=${JSON.stringify(plan.x.values)},yVals=${JSON.stringify(plan.y?plan.y.values:[0])},maxAbs=${maxAbs},hasY=${Boolean(plan.y)},xLbl=${JSON.stringify(xName)},yLbl=${JSON.stringify(yName)},L={phase:${JSON.stringify(t("形态相区","Phase"))},mean:${JSON.stringify(t("终态均值 μ","Mean μ"))},base:${JSON.stringify(t("A 基准均值","Control A"))},delta:${JSON.stringify(t("净差 Δ (B−A)","Delta (B−A)"))},sd:${JSON.stringify(t("空间标准差 σs","Spatial σs"))},grad:${JSON.stringify(t("梯度能量 E∇","Gradient E∇"))},seed:${JSON.stringify(t("种子波动 σseed","Seed σ"))},rev:${JSON.stringify(t("首次反转步","Reversal tick"))},none:${JSON.stringify(t("未反转","None"))},lens:${JSON.stringify(t("切换：净差热图 Δ","Toggle: Δ Heatmap"))},img:${JSON.stringify(t("切换：相图预览","Toggle: Lens tiles"))}};function ramp(v){const s=[[31,84,143],[43,126,161],[220,229,232],[232,159,78],[184,59,42]],u=Math.max(0,Math.min(1,v))*4,i=Math.min(3,Math.floor(u)),f=u-i,a=s[i],b=s[i+1];return "rgb("+Math.round(a[0]+(b[0]-a[0])*f)+","+Math.round(a[1]+(b[1]-a[1])*f)+","+Math.round(a[2]+(b[2]-a[2])*f)+")";}const grid=document.getElementById("grid"),by=new Map(rows.map(r=>[r.i+","+r.j,r]));let sel=${defIdx},dm=false;function show(idx){sel=idx;const r=rows[idx];document.getElementById("spot").src=r.shot;document.querySelectorAll(".tile").forEach(b=>b.setAttribute("aria-selected",String(Number(b.dataset.i)===idx)));const items=[[L.phase,r.phaseLabel],[xLbl,String(r.x)],...(hasY?[[yLbl,String(r.y)]]:[]),[L.mean,r.mean.toFixed(5)],[L.base,r.baseline.toFixed(5)],[L.delta,(r.delta>=0?"+":"")+r.delta.toFixed(5)],[L.sd,r.sdSpace.toFixed(4)],[L.grad,r.gradEnergy.toFixed(4)],[L.seed,r.sdSeed.toFixed(5)],[L.rev,r.reversal===null?L.none:"★ t "+r.reversal]];document.getElementById("diag").innerHTML=items.map(([k,v])=>"<tr><th>"+k+"</th><td>"+v+"</td></tr>").join("");}for(let j=yVals.length-1;j>=0;j--){const yl=document.createElement("div");yl.className="ax";yl.textContent=hasY?String(yVals[j]):"";grid.append(yl);for(let i=0;i<xVals.length;i++){const r=by.get(i+","+j),btn=document.createElement("button");btn.type="button";btn.className="tile";if(r){btn.dataset.i=String(r.idx);const img=document.createElement("img");img.src=r.shot;img.alt=r.phaseLabel;const d=Math.max(-1,Math.min(1,r.delta/maxAbs)),dv=document.createElement("div");dv.className="dnum";dv.style.background=ramp((d+1)*.5);dv.style.color=Math.abs(d)>.5?"#fff":"#0f1c24";dv.textContent=(r.delta>=0?"+":"")+r.delta.toFixed(2);const dot=document.createElement("span");dot.className="dot";dot.style.background=r.color;btn.append(img,dv,dot);if(r.reversal!==null){const st=document.createElement("span");st.className="star";st.textContent="★";btn.append(st);}btn.onclick=()=>show(r.idx);}grid.append(btn);}}grid.append(document.createElement("div"));for(let i=0;i<xVals.length;i++){const xl=document.createElement("div");xl.className="ax";xl.textContent=String(xVals[i]);grid.append(xl);}document.getElementById("toggle").onclick=()=>{dm=!dm;grid.classList.toggle("delta-mode",dm);document.getElementById("toggle").textContent=dm?L.img:L.lens;};function dl(txt,name,type){const b=new Blob([txt],{type});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3);}document.getElementById("dl-study").onclick=()=>dl(document.getElementById("occ-atlas-study").textContent,${JSON.stringify("occ-universe-study-"+plan.model+".json")},"application/json");document.getElementById("dl-csv").onclick=()=>dl(JSON.parse(document.getElementById("occ-atlas-csv").textContent),${JSON.stringify("occ-universe-atlas-"+plan.model+".csv")},"text/csv;charset=utf-8");show(sel);})();${endScript}
</main></body></html>`;
  }

  return {
    BUDGET,MAX_AXIS,MAX_SEEDS,MAX_STEPS,
    phaseLabels,phaseColors,defaultAxes,classifyPhase,prepare,candidate,run,practice,csv,pack,unpack,compare,exhibit,serializeState,deserializeState,
    population,packPopulation,replayPopulation,nicheOrigin,populationCost
  };
}
const UniverseAtlas=createUniverseAtlas();
if(typeof window!=="undefined")Object.assign(window,{UniverseAtlas});

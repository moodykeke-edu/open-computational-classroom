"use strict";

const UniverseSession=(()=>{
  const A=UniverseArena,At=UniverseAtlas;
  const version="occ-universe-2";
  const maxBytes=48*1024*1024;
  const maxActions=4096;
  const workLimit=16000000;

  function pair(a,b){
    if(a.model!==b.model||a.size!==b.size||a.topology!==b.topology||a.agentCount!==b.agentCount)
      throw new Error("Mismatched experiments");
  }
  function origin(recipeA,recipeB,stateA=null,stateB=null){
    pair(recipeA,recipeB);
    if(stateA&&stateA.tick!==stateB.tick)throw new Error("Different clocks");
    return {recipeA:A.validateRecipe(recipeA),recipeB:A.validateRecipe(recipeB),
      stateA:stateA?A.clone(stateA):null,stateB:stateB?A.clone(stateB):null,actions:[]};
  }
  function append(log,action){
    return {...log,actions:log.actions.concat(action)};
  }
  function measure(state,steps){
    return (state.count+(state.agents?.x.length||0))*steps;
  }
  function needsCheckpoint(log,state){
    return !log||log.actions.length>=maxActions||measure(state,state.tick-(log.stateA?.tick??0))>workLimit;
  }
  function paint(state,recipe,channel,id){
    if(!Number.isInteger(channel)||channel<0||channel>3||!Number.isInteger(id)||id<0||id>=state.count)
      throw new RangeError("Paint coordinates");
    const value=A.models[recipe.model].channels[channel].max,N=state.size;
    if(state.topology==="grid")A.paint(state,channel,id%N,Math.floor(id/N),Math.max(1,Math.round(N*.04)),value,recipe.boundary);
    else A.paintCell(state,channel,id,1,value,recipe.boundary);
  }
  function advance(stateA,stateB,recipeA,recipeB,steps){
    let a=stateA,b=stateB;
    for(let i=0;i<steps;i++)({stateA:a,stateB:b}=A.stepPair(a,b,recipeA,recipeB));
    return {stateA:a,stateB:b};
  }
  function evidence(a,b){
    return [At.serializeState(a),At.serializeState(b)];
  }
  function pack({recipeA,recipeB,stateA,stateB,view,log}){
    pair(recipeA,recipeB);
    if(stateA.tick!==stateB.tick)throw new Error("Different clocks");
    if(needsCheckpoint(log,stateA))log=origin(recipeA,recipeB,stateA,stateB);
    const start=log.stateA?.tick??0;
    // A directly imported field is an experimental input. Check its first local transition as well.
    const probe=start===stateA.tick&&log.stateA;
    const next=probe?advance(stateA,stateB,recipeA,recipeB,1):null;
    return {version,model:recipeA.model,recipeA,recipeB,steps:stateB.tick,view,
      origin:{recipeA:log.recipeA,recipeB:log.recipeB,
        states:log.stateA?evidence(log.stateA,log.stateB):null},
      actions:log.actions,expected:evidence(stateA,stateB),next:next?evidence(next.stateA,next.stateB):null};
  }
  function* restore(data){
    const legacy=data.version==="occ-universe-1";
    if((!legacy&&data.version!==version)||!Number.isSafeInteger(data.steps)||data.steps<0)
      throw new Error("Invalid session");
    const finalA=A.validateRecipe(data.recipeA),finalB=A.validateRecipe(data.recipeB);
    pair(finalA,finalB);
    if(!legacy&&data.model!==finalA.model)throw new Error("Model mismatch");
    const base=legacy?data:data.origin;
    let recipeA=A.validateRecipe(base.recipeA),recipeB=A.validateRecipe(base.recipeB);
    pair(recipeA,recipeB);pair(recipeA,finalA);
    if(!legacy&&base.states!==null&&(!Array.isArray(base.states)||base.states.length!==2||!base.states[0]||!base.states[1]))
      throw new Error("Invalid checkpoint");
    const actions=legacy?[]:data.actions;
    if(!Array.isArray(actions)||actions.length>maxActions)throw new Error("Invalid actions");
    let stateA=base.states&&!legacy?At.deserializeState(base.states[0],recipeA):A.start(recipeA);
    let stateB=base.states&&!legacy?At.deserializeState(base.states[1],recipeB):A.start(recipeB);
    const start=stateA.tick,span=data.steps-start;
    if(start!==stateB.tick||span<0||measure(stateA,span)>(legacy?140000000:workLimit))
      throw new RangeError("Replay limit");
    let log=origin(recipeA,recipeB,base.states&&!legacy?stateA:null,base.states&&!legacy?stateB:null);
    const meta=()=>({recipeA,recipeB,log});
    const timeline=A.createTimeline(stateA,stateB,64,meta());
    const stride=Math.max(1,Math.ceil(span/48));
    let k=0;
    for(;;){
      let changed=false;
      while(k<actions.length&&actions[k].tick===stateA.tick){
        const event=actions[k++];
        if(event.kind==="paint")paint(stateB,recipeB,event.channel,event.id);
        else if(event.kind==="sync"){recipeA=recipeB;stateA=A.clone(stateB);}
        else if(event.kind==="recipe"){recipeB=A.validateRecipe(event.recipe);pair(recipeA,recipeB);}
        else throw new Error("Unknown intervention");
        log=append(log,event);changed=true;
      }
      if(changed||stateA.tick!==start&&((stateA.tick-start)%stride===0||stateA.tick===data.steps))
        timeline.record(stateA,stateB,meta());
      if(stateA.tick===data.steps)break;
      ({stateA,stateB}=advance(stateA,stateB,recipeA,recipeB,1));
      yield stateA.tick;
    }
    if(k!==actions.length||JSON.stringify([recipeA,recipeB])!==JSON.stringify([finalA,finalB]))
      throw new Error("Recipe history mismatch");
    if(!legacy){
      if(JSON.stringify(evidence(stateA,stateB))!==JSON.stringify(data.expected))throw new Error("Replay mismatch");
      if(span===0&&log.stateA){
        const next=advance(stateA,stateB,recipeA,recipeB,1);
        if(JSON.stringify(evidence(next.stateA,next.stateB))!==JSON.stringify(data.next))
          throw new Error("Checkpoint transition mismatch");
      }else if(data.next!==null)throw new Error("Unexpected transition");
    }
    return {model:recipeA.model,recipeA,recipeB,stateA,stateB,log,timeline,start,legacy};
  }
  return {version,maxBytes,origin,append,needsCheckpoint,paint,advance,pack,restore};
})();
if(typeof window!=="undefined")Object.assign(window,{UniverseSession});

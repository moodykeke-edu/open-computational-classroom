const Workshop=(()=>{
  function trial(save){
    const sail=(ships,lights,t)=>({ships,lights,t});
    const start=t=>sail([4,0,0],[0,2,0],t);
    const previous=[[start(1),start(1)],[start(6),start(6)],[start(1),start(4)]];
    const before=previous.reduce((w,[a,b])=>Tide.step(w,a,b).next,Tide.initial());
    const rival=sail([0,4,0],[1,1,0],2);
    const order=start(save?0:5);
    const fourth=Tide.step(before,order,rival);
    const finish=sail([4,0,0],[2,0,0],0);
    const best=Tide.best(fourth.next,0,finish);
    const last=Tide.step(fourth.next,best.action,finish);
    const moves=[...previous,[order,rival],[best.action,finish]];
    return {before,fourth,last,plans:Tide.legal(fourth.next,0).length,moves};
  }
  function review(data){
    if(data?.format!=="occ-tide-1"||!Array.isArray(data.moves)||data.moves.length<1||data.moves.length>5)throw Error("Bad match");
    const predictions=data.predictions;
    if(predictions!==undefined&&(!Array.isArray(predictions)||predictions.length!==data.moves.length))throw Error("Bad log");
    let w=Tide.initial();
    const clone=a=>({ships:a.ships.slice(),lights:a.lights.slice(),t:a.t});
    const records=Array.from(data.moves,(pair,i)=>{
      if(!Array.isArray(pair)||pair.length!==2)throw Error("Bad turn");
      const result=Tide.step(w,pair[0],pair[1]);
      const picks=predictions===undefined?[null,null]:predictions[i];
      if(!Array.isArray(picks)||picks.length!==2||!Array.from(picks).every(n=>[null,0,1,2].includes(n)))throw Error("Bad prediction");
      const row={before:w,a:clone(pair[0]),b:clone(pair[1]),result,picks:picks.slice()};
      w=result.next;return row;
    });
    return {records,w};
  }
  return {trial,review};
})();

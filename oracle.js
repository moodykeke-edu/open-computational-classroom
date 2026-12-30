"use strict";

const Oracle=(()=>{
  const modes=["solo","coop","duel","cpu"];
  const labs={
    signal:{
      size:8,initial:4,
      args:i=>[i>>2,i>>1&1,i&1],
      rules:[
        ["至少一个开","At least one on","x+y+t>=1"],
        ["恰好一个开","Exactly one on","x+y+t=1"],
        ["至少两个开","At least two on","x+y+t>=2"],
        ["恰好两个开","Exactly two on","x+y+t=2"],
        ["奇数个开","Odd number on","(x+y+t)%2=1"],
        ["左、右不同","Left and right differ","x!=t"],
        ["左、中都开","Left and middle on","x&&y"],
        ["中间开或左右都开","Middle on or both ends on","y||(x&&t)"]
      ]
    },
    life:{
      size:18,initial:3,
      args:i=>[0,0,0,i%9,i>=9],
      rules:[
        ["3 邻，或活格有 2 邻","3, or live with 2","n=3 || (alive && n=2)"],
        ["死格有 2 邻","Dead with 2","!alive && n=2"],
        ["恰好 3 邻","Exactly 3","n=3"],
        ["至少 4 邻","4 or more","n>=4"],
        ["2 或 3 邻","2 or 3","n=2 || n=3"],
        ["奇数邻居","Odd number","n%2=1"],
        ["活格有 2 至 4 邻","Live with 2 to 4","alive && n>=2 && n<=4"],
        ["活格，或至少 5 邻","Live or at least 5","alive || n>=5"]
      ]
    },
    range:{
      size:36,initial:15,
      args:i=>[i%6,Math.floor(i/6)],
      rules:[
        ["x + y ≤ 3","x + y ≤ 3","x+y<=3"],
        ["x + y ≤ 4","x + y ≤ 4","x+y<=4"],
        ["x、y 都 ≤ 2","Both ≤ 2","max(x,y)<=2"],
        ["x、y 都 ≤ 3","Both ≤ 3","max(x,y)<=3"],
        ["x、y 都 ≤ 4","Both ≤ 4","max(x,y)<=4"],
        ["x² + y² ≤ 9","x² + y² ≤ 9","x^2+y^2<=9"],
        ["x² + y² ≤ 16","x² + y² ≤ 16","x^2+y^2<=16"],
        ["x² + 4y² ≤ 16","x² + 4y² ≤ 16","x^2+4*y^2<=16"]
      ]
    }
  };
  const ids=(mask)=>Array.from({length:8},(_,i)=>i).filter(i=>mask&(1<<i));
  const all=255;
  const models={};
  for(const [id,lab] of Object.entries(labs)){
    const compiled=lab.rules.map(rule=>occCoordinates.compile(rule[2]));
    const outputs=Array.from({length:lab.size},(_,i)=>{
      const args=lab.args(i);
      return compiled.reduce((mask,test,j)=>mask|(Number(test(...args))<<j),0);
    });
    const memo=new Map();
    function split(mask,i){
      if(!Number.isInteger(i)||i<0||i>=outputs.length)throw new RangeError("Invalid probe");
      return [mask&~outputs[i],mask&outputs[i]];
    }
    // A test costs one turn, then the defender chooses the harder branch.
    function best(mask){
      if(!Number.isInteger(mask)||mask<1||mask>all)throw new RangeError("No hypotheses");
      if(memo.has(mask))return memo.get(mask);
      if(!(mask&(mask-1)))return {depth:0,input:null};
      let choice;
      for(let input=0;input<outputs.length;input++){
        const [off,on]=split(mask,input);
        if(!off||!on)continue;
        const depth=1+Math.max(best(off).depth,best(on).depth);
        const gap=Math.abs(ids(off).length-ids(on).length);
        if(!choice||depth<choice.depth||depth===choice.depth&&gap<choice.gap)
          choice={depth,input,gap};
      }
      if(!choice)throw new Error("Observationally identical rules");
      memo.set(mask,choice);
      return choice;
    }
    models[id]={split,best,limit:best(all).depth};
  }
  function create({mode="solo",seed=13,lab="signal"}={}){
    if(!modes.includes(mode)||typeof lab!=="string"||!Object.hasOwn(labs,lab)||
      !Number.isInteger(seed)||seed<0||seed>9999)throw new RangeError("Invalid case");
    return {mode,seed,lab,mask:all,limit:models[lab].limit,log:[],phase:"probe"};
  }
  const best=s=>models[s.lab].best(s.mask);
  const split=(s,i)=>models[s.lab].split(s.mask,i);
  const offset=s=>s.seed*7+Object.keys(labs).indexOf(s.lab);
  function defend(s,input){
    const branches=split(s,input);
    const values=branches.map(mask=>mask?models[s.lab].best(mask).depth*10+ids(mask).length:0);
    if(values[0]===values[1])return Number(WorldGrid.random(offset(s)+input*100000)()>=.5);
    return Number(values[1]>values[0]);
  }
  function observe(s,input,out){
    const mask=split(s,input)[out];
    if(!mask)throw new RangeError("Contradiction");
    const log=s.log.concat({input,out,mask});
    const phase=log.length===s.limit&&ids(mask).length>1?"budget":"judge";
    return {...s,mask,log,phase};
  }
  function probe(s,input){
    if(s.phase!=="probe"||s.log.some(e=>e.input===input))throw new RangeError("Choose a fresh input");
    const branches=split(s,input);
    if(s.mode==="duel")return {...s,phase:"defend",input};
    if(s.mode==="cpu")return observe(s,input,defend(s,input));
    const secret=Math.floor(WorldGrid.random(offset(s))()*8);
    return observe(s,input,Number(Boolean(branches[1]&(1<<secret))));
  }
  function reply(s,out){
    if(s.phase!=="defend"||(out!==0&&out!==1))throw new RangeError("Illegal reply");
    const {input,...rest}=s;
    return observe(rest,input,out);
  }
  function judge(s,claim){
    if(s.phase!=="judge"||claim!==null&&!ids(all).includes(claim))throw new RangeError("Invalid finding");
    const remaining=ids(s.mask);
    if(claim===null&&remaining.length>1)return {...s,phase:"probe"};
    if(remaining.length!==1||claim!==remaining[0])return {...s,phase:"rejected",claim};
    const fresh=Array.from({length:labs[s.lab].size},(_,i)=>i).filter(i=>!s.log.some(e=>e.input===i));
    const sample=fresh[Math.floor(WorldGrid.random(offset(s)+1000000)()*fresh.length)];
    return {...s,phase:"predict",claim,sample};
  }
  function predict(s,out){
    if(s.phase!=="predict"||(out!==0&&out!==1))throw new RangeError("Invalid forecast");
    return {...s,forecast:out,phase:split(s,s.sample)[out]?"won":"missed"};
  }
  return {modes,labs,ids,all,create,best,split,probe,reply,judge,predict};
})();

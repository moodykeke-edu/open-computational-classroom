"use strict";

const occConvention=(()=>{
  const goals=4,group=12;
  const initial=()=>({seed:42,generations:24,symbols:4,noise:0,cost:0});

  function validate(input){
    const within=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
    if(!input||!within(input.seed,0,0xffffffff)||!within(input.generations,1,128)||
      !within(input.symbols,1,goals)||!within(input.noise,0,100)||!within(input.cost,0,30))
      throw new RangeError("Signal experiment conditions");
    const {seed,generations,symbols,noise,cost}=input;
    return {seed,generations,symbols,noise,cost};
  }

  function hits(send,read){
    let correct=0;
    for(let goal=0;goal<goals;goal++){
      const symbol=send[goal];
      if(read[symbol]===goal)correct++;
    }
    return correct;
  }

  // A uniformly replaced symbol carries no information about the balanced target.
  // Sum expected hits in hundredths so selection and ties use only integers.
  const expected=(correct,noise)=>(100-noise)*correct+noise;
  const rate=(send,read,noise)=>expected(hits(send,read),noise)/(100*goals);

  function breed(pool,scores,elite,choices,pick){
    const next=[pool[elite]];
    while(next.length<group){
      const a=pick(group),b=pick(group);
      const child=pool[scores[a]>=scores[b]?a:b].slice();
      if(pick(4)===0&&choices>1){
        const slot=pick(child.length);
        child[slot]=(child[slot]+1+pick(choices-1))%choices;
      }
      next.push(child);
    }
    return next;
  }

  function run(input){
    const options=validate(input);
    const {seed,generations,symbols,noise,cost}=options;
    const rng=WorldGrid.random(seed),pick=n=>Math.floor(rng()*n);
    const found=(length,choices)=>Array.from({length:group},()=>Array.from({length},()=>pick(choices)));
    let senders=found(goals,symbols),readers=found(symbols,goals);
    const history=[];
    for(let generation=0;generation<=generations;generation++){
      const sendScores=Array(group).fill(0),readScores=Array(group).fill(0);
      let total=0;
      for(let i=0;i<group;i++){
        for(let j=0;j<group;j++){
          const score=expected(hits(senders[i],readers[j]),noise);
          sendScores[i]+=score;
          readScores[j]+=score;
          total+=score;
        }
        sendScores[i]-=cost*(new Set(senders[i]).size-1)*goals*group;
      }
      const a=sendScores.indexOf(Math.max(...sendScores)),b=readScores.indexOf(Math.max(...readScores));
      const send=senders[a].slice(),read=readers[b].slice();
      history.push({generation,send,read,used:new Set(send).size,clean:hits(send,read)/goals,
        pair:rate(send,read,noise),mean:total/(100*goals*group*group)});
      if(generation===generations)break;
      senders=breed(senders,sendScores,a,symbols,pick);
      readers=breed(readers,readScores,b,goals,pick);
    }
    return {options,history,senders,readers};
  }

  function compare(input){
    const {options,history,senders}=run(input);
    const otherSeed=(options.seed+1)>>>0;
    const guest=run({...options,seed:otherSeed}),other=guest.history[options.generations];
    const {send,read}=history[options.generations];
    let total=0;
    for(const sender of senders)for(const listener of guest.readers)
      total+=expected(hits(sender,listener),options.noise);
    return {options,history,otherSeed,other,cut:rate(Array(goals).fill(0),read,options.noise),
      swap:rate(send,other.read,options.noise),swapMean:total/(100*goals*group*group)};
  }

  return {initial,validate,run,compare};
})();

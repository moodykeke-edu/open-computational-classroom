"use strict";

const TideStrategy = (() => {
  const options = Object.freeze({
    route:Object.freeze(["value","avoid","shuffle"]),
    split:Object.freeze(["400","310","211"]),
    guard:Object.freeze(["value","track","cover"]),
    power:Object.freeze(["rush","focus","reserve","save"])
  });
  const bots = Object.freeze([
    Object.freeze({route:"value",split:"400",guard:"value",power:"rush"}),
    Object.freeze({route:"avoid",split:"310",guard:"track",power:"focus"}),
    Object.freeze({route:"shuffle",split:"211",guard:"cover",power:"reserve"})
  ]);
  const medium = Object.freeze({route:"value",split:"310",guard:"cover",power:"reserve"});

  function check(config,seed) {
    if (!Number.isSafeInteger(seed) || seed<0 || seed>0xffffffff) throw new RangeError("Invalid strategy seed");
    for (const [key,choices] of Object.entries(options)) {
      if (!choices.includes(config?.[key])) throw new RangeError("Invalid strategy " + key);
    }
  }

  function lanes(random) {
    const order=[0,1,2];
    for (let i=2;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    return order;
  }
  function assign(order,pattern) {
    const units=[0,0,0];
    order.forEach((lane,i)=>units[lane]=Number(pattern[i]));
    return units;
  }

  function choose(config,state,side,previous,seed) {
    // Separate streams make a paired experiment insensitive to the other player's random draws.
    const random=WorldGrid.random(seed ^ Math.imul(2*state.round+side,0x9e3779b1));
    const values=Tide.values(state.round), high=(a,b)=>values[b]-values[a];
    const attack=lanes(random), defend=lanes(random).sort(high);
    if (config.route!=="shuffle") attack.sort(high);
    if (previous) {
      const {lamps,fleet}=Tide.deploy(previous);
      if (config.route==="avoid") attack.sort((a,b)=>lamps[a]-lamps[b]);
      if (config.guard==="track") defend.sort((a,b)=>fleet[b]-fleet[a]);
    }
    const ships=assign(attack,config.split);
    const lights=assign(defend,config.guard==="cover"?"110":"200");
    const base={ships,lights,t:0};
    if (config.power==="save") return base;

    // Forecast only the rival's base layout. Last round's paid tactic may now be on cooldown.
    const rival=previous ? {ships:previous.ships,lights:previous.lights,t:0}
      : {ships:assign(defend,"310"),lights:assign(defend,"200"),t:0};
    const rush=attack.map(lane=>lane+1), focus=defend.map(lane=>lane+4);
    const candidates=config.power==="rush" ? rush : config.power==="focus" ? focus : [0,...focus,...rush];
    let best=base, margin=-Infinity;
    for (const t of candidates) {
      if (!Tide.available(state,side,t)) continue;
      const action={ships,lights,t};
      const {points,next}=side===0 ? Tide.step(state,action,rival) : Tide.step(state,rival,action);
      if (config.power==="reserve" && t && state.round<5 && next.energy[side]<4) continue;
      const gain=points[side]-points[1-side];
      if (gain>margin) { best=action; margin=gain; }
    }
    return best;
  }

  function play(config,state,side,history,seed=1) {
    check(config,seed);
    if ((side!==0 && side!==1) || !Array.isArray(history) || history.length!==state.round-1 || history.length>4) {
      throw new RangeError("Expected revealed rounds only");
    }
    let verified=Tide.initial();
    for (const pair of history) {
      if (!Array.isArray(pair) || pair.length!==2) throw new RangeError("Invalid round");
      verified=Tide.step(verified,pair[0],pair[1]).next;
    }
    for (const key of ["score","energy","blocked"]) {
      if (!Array.isArray(state[key]) || state[key].length!==2 || verified[key].some((n,i)=>n!==state[key][i])) {
        throw new RangeError("History and public state disagree");
      }
    }
    return choose(config,verified,side,history[history.length-1]?.[1-side],seed);
  }

  function match(config,bot,seed) {
    const moves=[], spent=[0,0];
    let state=Tide.initial();
    for (let i=0;i<5;i++) {
      const prior=moves[i-1];
      const a=choose(config,state,0,prior?.[1],seed);
      const b=choose(bots[bot],state,1,prior?.[0],seed);
      const result=Tide.step(state,a,b);
      moves.push([a,b]);
      spent[0]+=result.spent[0];
      spent[1]+=result.spent[1];
      state=result.next;
    }
    return {bot,seed,score:state.score,spent,moves};
  }

  function run(config,seed=1,count=30) {
    check(config,seed);
    if (!Number.isSafeInteger(count) || count<1 || count>300) throw new RangeError("Invalid match count");
    const random=WorldGrid.random(seed);
    const result={wins:0,draws:0,losses:0,margin:0,spent:0,games:[]};
    for (let i=0;i<count;i++) {
      const game=match(config,i%bots.length,Math.floor(random()*0x100000000));
      const diff=game.score[0]-game.score[1];
      result[diff>0?"wins":diff<0?"losses":"draws"]++;
      result.margin+=diff;
      result.spent+=game.spent[0];
      result.games.push(game);
    }
    return result;
  }

  return {options,bots,medium,play,run};
})();

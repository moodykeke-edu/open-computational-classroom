"use strict";

const WorldWFC=(()=>{
  /** @typedef {{order:"entropy"|"fewest"|"scan",draw:"weighted"|"uniform"|"first"}} Strategy */
  /** @typedef {{neighbors:number[][],domains:number[],weights:number[],allowed:number[],seed:number,limit?:number,strategy?:Strategy}} Problem */
  /** @typedef {{kind:"select"|"reduce"|"conflict"|"backtrack",cell:number,from:number,before:number,after:number,entropy:number,depth:number,choices?:number}} Change */
  /** @typedef {"solved"|"impossible"|"limit"} Status */
  /** @param {unknown} [value] @returns {Strategy} */
  function strategy(value){
    if(value===undefined)return {order:"entropy",draw:"weighted"};
    if(!value||typeof value!=="object"||Array.isArray(value)||Reflect.ownKeys(value).length!==2)
      throw new TypeError("Invalid strategy");
    /** @param {string} key @returns {unknown} */
    const option=key=>Object.getOwnPropertyDescriptor(value,key)?.value;
    const order=option("order"),draw=option("draw");
    if((order!=="entropy"&&order!=="fewest"&&order!=="scan")||
       (draw!=="weighted"&&draw!=="uniform"&&draw!=="first"))throw new TypeError("Invalid strategy");
    return {order,draw};
  }
  /** @param {number[]} weights */
  function checkWeights(weights){
    if(!Array.isArray(weights)||!weights.length||weights.length>20)throw new RangeError("Expected 1 to 20 weights");
    for(const w of weights)if(!Number.isFinite(w)||w<=0)throw new RangeError("Invalid weight");
  }
  /** @param {number} mask @param {number} size */
  function checkMask(mask,size){
    if(!Number.isInteger(mask)||mask<0||mask>=(1<<size))throw new RangeError("Invalid tile mask");
  }
  /** @param {Problem} input */
  function validate(input){
    const {neighbors,domains,weights,allowed,seed,limit=20000}=input;
    checkWeights(weights);
    if(!Number.isInteger(seed)||seed<0||seed>999999)throw new RangeError("Invalid seed");
    if(!Number.isInteger(limit)||limit<0||limit>100000)throw new RangeError("Invalid event limit");
    if(!Array.isArray(allowed)||allowed.length!==weights.length)throw new TypeError("Invalid compatibility table");
    for(const mask of allowed)checkMask(mask,weights.length);
    for(let i=0;i<allowed.length;i++)for(let j=0;j<i;j++){
      if(((allowed[i]>>j)&1)!==((allowed[j]>>i)&1))throw new TypeError("Asymmetric compatibility");
    }
    if(!Array.isArray(domains)||!domains.length||!Array.isArray(neighbors)||neighbors.length!==domains.length)
      throw new TypeError("Missing cell domains");
    for(const mask of domains)checkMask(mask,weights.length);
    /** @type {Set<number>[]} */
    const links=[];
    for(const row of neighbors){
      if(!Array.isArray(row))throw new TypeError("Invalid neighbor list");
      const seen=new Set(row);
      if(seen.size!==row.length)throw new TypeError("Repeated neighbor");
      links.push(seen);
    }
    for(let i=0;i<links.length;i++)for(const j of links[i]){
      if(!Number.isInteger(j)||i===j||!links[j]?.has(i))throw new TypeError("Invalid undirected edge");
    }
    return limit;
  }
  // Normalize within this domain so that even a pair of very large weights has a finite sum.
  /** @param {number} mask @param {number[]} weights */
  function distribution(mask,weights){
    let scale=0,total=0;
    for(let i=0;i<weights.length;i++)if(mask&(1<<i))scale=Math.max(scale,weights[i]);
    for(let i=0;i<weights.length;i++)if(mask&(1<<i))total+=weights[i]/scale;
    return {scale,total};
  }
  /** @param {number} mask @param {number[]} weights */
  function entropy(mask,weights){
    checkWeights(weights);
    checkMask(mask,weights.length);
    if(!(mask&(mask-1)))return 0;
    const {scale,total}=distribution(mask,weights);
    let bits=0;
    for(let i=0;i<weights.length;i++)if(mask&(1<<i)){
      const p=weights[i]/scale/total;
      if(p>0)bits-=p*Math.log2(p);
    }
    return Math.max(Number.MIN_VALUE,bits);
  }
  /** @param {number} mask @param {number[]} allowed */
  function support(mask,allowed){
    let union=0;
    for(let t=0;t<allowed.length;t++)if(mask&(1<<t))union|=allowed[t];
    return union;
  }
  /** @param {Problem} input */
  function solve(input){
    const limit=validate(input);
    const {weights,neighbors,allowed}=input;
    const policy=strategy(input.strategy);
    const drawWeights=policy.draw==="uniform"?weights.map(()=>1):weights;
    const domains=input.domains.slice(),random=WorldGrid.random(input.seed);
    /** @type {Change[]} */
    const events=[];
    /** @type {Change[]} */
    const trail=[];
    /** @type {{cell:number,remaining:number,start:number}[]} */
    const choices=[];
    /** @type {Map<number,number>} */
    const scores=new Map();
    /** @param {Status} status */
    function finish(status){return {status,events,domains};}
    /** @param {number} mask */
    function score(mask){
      const cached=scores.get(mask);
      if(cached!==undefined)return cached;
      const value=entropy(mask,weights);
      scores.set(mask,value);
      return value;
    }
    /** @param {Change["kind"]} kind @param {number} cell @param {number} after @param {number} from @param {number} [depth] */
    function record(kind,cell,after,from,depth=choices.length){
      if(events.length>=limit)return false;
      const before=domains[cell];
      /** @type {Change} */
      const event={kind,cell,from,before,after,entropy:score(before),depth};
      if(kind==="select")event.choices=choices[depth-1].remaining;
      events.push(event);
      if(kind!=="backtrack")trail.push(event);
      domains[cell]=after;
      return true;
    }
    /** @param {number[]} queue @returns {"ok"|"conflict"|"limit"} */
    function propagate(queue){
      const pending=new Uint8Array(domains.length);
      for(const i of queue)pending[i]=1;
      for(const from of queue){
        pending[from]=0;
        const union=support(domains[from],allowed);
        for(const cell of neighbors[from]){
          const after=domains[cell]&union;
          if(after===domains[cell])continue;
          if(!record(after?"reduce":"conflict",cell,after,from))return "limit";
          if(!after)return "conflict";
          if(!pending[cell]){queue.push(cell);pending[cell]=1;}
        }
      }
      return "ok";
    }
    /** @param {number} mask */
    function count(mask){
      let n=0;
      for(;mask;mask&=mask-1)n++;
      return n;
    }
    function minimum(){
      let best=Infinity;
      const ties=[];
      for(let i=0;i<domains.length;i++){
        const mask=domains[i];
        if(!(mask&(mask-1)))continue;
        if(policy.order==="scan")return i;
        const value=policy.order==="fewest"?count(mask):score(mask);
        if(value<best){best=value;ties.length=0;}
        if(value===best)ties.push(i);
      }
      return ties.length>1?ties[Math.floor(random()*ties.length)]:ties[0];
    }
    /** @param {number} mask */
    function draw(mask){
      if(policy.draw==="first")return mask&-mask;
      const {scale,total}=distribution(mask,drawWeights);
      let target=random()*total,last=0;
      for(let i=0;i<weights.length;i++)if(mask&(1<<i)){
        last=1<<i;
        target-=drawWeights[i]/scale;
        if(target<0)return last;
      }
      return last;
    }
    const empty=domains.indexOf(0);
    if(empty>=0)return finish(record("conflict",empty,0,-1)?"impossible":"limit");
    let result=propagate(domains.map((_,i)=>i));
    while(result!=="limit"){
      if(result==="conflict"){
        // Undo only the failed suffix. Earlier choices and initial propagation remain in force.
        while(choices.length&&!choices[choices.length-1].remaining)choices.pop();
        if(!choices.length)return finish("impossible");
        const {start}=choices[choices.length-1];
        while(trail.length>start){
          const previous=trail[trail.length-1];
          const depth=previous.depth-Number(previous.kind==="select");
          if(!record("backtrack",previous.cell,previous.before,-1,depth))return finish("limit");
          trail.pop();
        }
      }else{
        const cell=minimum();
        if(cell===undefined)return finish("solved");
        choices.push({cell,remaining:domains[cell],start:trail.length});
      }
      const choice=choices[choices.length-1],selected=draw(choice.remaining);
      if(!record("select",choice.cell,selected,-1))return finish("limit");
      choice.remaining^=selected;
      result=propagate([choice.cell]);
    }
    return finish("limit");
  }
  return {solve,entropy,strategy,support};
})();

"use strict";

const WorldEco=(()=>{
  /** @typedef {{setup:{seed:number},neighbors:number[][],levels:number[],solution:{domains:number[]}}} Run */
  /** @typedef {ReturnType<typeof WorldFlow.start>} Rain */
  /** @typedef {{source:number,spread:number,shade:number,competition:boolean}} Options */
  /** @typedef {{tick:number,options:Options,stage:number[],age:number[],moisture:number[],fitness:number[]}} Eco */
  /** @typedef {{id:number,tick:number,stage:number,age:number,moisture:number,rain:number,water:number,
   *   slope:number,seeds:number,mature:number,spread:number,shade:number,competition:boolean,draw:number}} Input */
  /** @param {unknown} value @param {number} [min] @param {number} [max] */
  function integer(value,min=0,max=Number.MAX_SAFE_INTEGER){
    if(typeof value!=="number"||!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError("Invalid ecology quantity");
    return value;
  }
  /** @param {unknown} input @param {string[]} keys */
  function fields(input,keys){
    if(!input||typeof input!=="object"||Array.isArray(input)||Reflect.ownKeys(input).length!==keys.length||
       !keys.every(k=>Object.hasOwn(input,k)))throw new TypeError("Invalid ecology fields");
    return /** @type {Record<string,unknown>} */(input);
  }
  /** @param {Run} run @param {number} id */
  function eligible(run,id){
    const mask=run.solution.domains[id];
    return mask===2||mask===4;
  }
  /** @param {Run} run @param {unknown} input @returns {Options} */
  function settings(run,input){
    const raw=fields(input,["source","spread","shade","competition"]);
    const source=integer(raw.source,-1,run.levels.length-1),{competition}=raw;
    if((source>=0&&!eligible(run,source))||typeof competition!=="boolean")throw new Error("Invalid ecology source or competition");
    return {source,spread:integer(raw.spread,0,100),shade:integer(raw.shade,0,100),competition};
  }
  /** @param {Run} run @param {Rain} rain */
  function checkTerrain(run,rain){
    const {levels,neighbors,solution:{domains}}=run,n=integer(levels.length,1,529);
    integer(run.setup.seed,0,999999);
    integer(rain.tick);
    for(const v of [levels,neighbors,domains,rain.bed,rain.water])
      if(!Array.isArray(v)||v.length!==n)throw new TypeError("Invalid ecology map");
    for(let i=0;i<n;i++){
      const z=integer(levels[i],0,6),mask=integer(domains[i],1,64);
      if(mask&(mask-1)||(z===0)!==(mask===1))throw new Error("Expected a completed map");
      integer(rain.bed[i],z?1:0,z?96:0);
      integer(rain.water[i],0,z?Number.MAX_SAFE_INTEGER:0);
      const row=neighbors[i];
      if(!Array.isArray(row)||row.length>=n)throw new Error("Invalid ecology neighbors");
      for(const j of row){
        integer(j,0,n-1);
        if(i===j||!Array.isArray(neighbors[j])||!neighbors[j].includes(i))throw new Error("Invalid ecology edge");
      }
      if(new Set(row).size!==row.length)throw new Error("Repeated ecology edge");
    }
    const {source,duration,rain:amount}=rain.options;
    integer(source,-1,n-1);
    if(source>=0&&!levels[source])throw new RangeError("Invalid rain source");
    integer(duration,0,256);
    integer(amount,1,16);
  }
  /** @param {number} seed @param {number} tick @param {number} id */
  function draw(seed,tick,id){
    integer(seed,0,999999);
    integer(tick,1);
    integer(id,0,528);
    // Independent draws keep a cell's sample unchanged when another cell stops growing.
    let x=seed^Math.imul(id+1,0x9e3779b1)^Math.imul(tick,0x85ebca6b)^Math.imul(Math.floor(tick/4294967296),0xc2b2ae35);
    x=Math.imul(x^(x>>>16),0x7feb352d);
    x=Math.imul(x^(x>>>15),0x846ca68b);
    return ((x^(x>>>16))>>>0)%100;
  }
  /** @param {Run} run @param {Rain} frame @param {number[]} stage @param {number} id */
  function surroundings(run,frame,stage,id){
    let slope=0,seeds=0,mature=0;
    for(const j of run.neighbors[id]){
      slope=Math.max(slope,Math.abs(frame.bed[id]-frame.bed[j]));
      if(stage[j]>=2)seeds++;
      if(stage[j]>=3)mature++;
    }
    return {rain:WorldFlow.rainAt(frame.options,frame.tick,id,frame.bed[id]),water:frame.water[id],slope,seeds,mature};
  }
  /** @param {number} rain @param {number} water @param {number} shade */
  function target(rain,water,shade){
    return Math.min(100,12+16*rain+6*Math.min(15,water)+Math.floor(shade/5));
  }
  /** @param {number} moisture @param {number} slope @param {number} shade @param {number} mature @param {boolean} competition */
  function suitability(moisture,slope,shade,mature,competition){
    const penalty=competition?Math.min(36,6*mature):0;
    const fitness=Math.max(0,100-2*Math.abs(moisture-50)-Math.floor(slope/2)-Math.floor(shade/2)-penalty);
    return {penalty,fitness};
  }
  const minimum=[20,20,20,30,44],growth=[0,35,55,70],wait=[0,2,3,4];
  /** @param {Input} input */
  function predict(input){
    const {id,tick,stage:before,age:prior,moisture:old,rain,water,slope,seeds,mature,spread,shade,competition,draw}=input;
    integer(id,0,528);
    integer(tick,1);
    integer(before,0,4);
    integer(prior,0,before?tick-1:0);
    integer(old,0,100);
    integer(rain,0,16);
    integer(water);
    integer(slope,0,96);
    integer(seeds,0,528);
    integer(mature,0,seeds);
    integer(spread,0,100);
    integer(shade,0,100);
    integer(draw,0,99);
    if(typeof competition!=="boolean")throw new TypeError("Invalid competition");
    const moisture=Math.floor((3*old+target(rain,water,shade))/4);
    const {penalty,fitness}=suitability(moisture,slope,shade,mature,competition);
    const chance=!before&&fitness>=35?Math.min(100,Math.floor(spread*fitness*seeds/100)):0;
    let after=before,rule="stay";
    if(moisture<15||moisture>85||fitness<minimum[before]){
      after=Math.max(0,before-1);
      rule=moisture<15?"dry":moisture>85?"wet":"stress";
    }else if(!before&&draw<chance){
      after=1;rule="seed";
    }else if(before>0&&before<4&&prior+1>=wait[before]&&fitness>=growth[before]){
      after++;rule="grow";
    }
    const age=before===after&&after?prior+1:0;
    return {id,tick,eligible:true,rain,water,slope,shade,seeds,mature,penalty,moisture,fitness,chance,draw,
      before,after,age,rule,input:{...input}};
  }
  /** @param {Run} run @param {Rain} frame @param {Options} options @returns {Eco} */
  function start(run,frame,options){
    checkTerrain(run,frame);
    const config=settings(run,options);
    const stage=run.solution.domains.map((mask,i)=>(config.source<0?mask===4:i===config.source)?4:0);
    const moisture=stage.map((_,i)=>eligible(run,i)?50:0);
    const fitness=stage.map((_,i)=>{
      if(!eligible(run,i))return 0;
      const {slope,mature}=surroundings(run,frame,stage,i);
      return suitability(50,slope,config.shade,mature,config.competition).fitness;
    });
    return {tick:frame.tick,options:config,stage,age:stage.map(()=>0),moisture,fitness};
  }
  /** @param {Run} run @param {Rain} frame @param {Eco} eco @param {number} id */
  function explain(run,frame,eco,id){
    integer(id,0,run.levels.length-1);
    if(integer(frame.tick,1)!==eco.tick+1)throw new Error("Expected the next rain frame");
    const tick=frame.tick,{spread,shade,competition}=eco.options;
    const local=surroundings(run,frame,eco.stage,id);
    if(!eligible(run,id))return {id,tick,eligible:false,...local,shade,penalty:0,moisture:0,fitness:0,
      chance:0,draw:0,before:0,after:0,age:0,rule:"blocked",input:null};
    return predict({id,tick,stage:eco.stage[id],age:eco.age[id],moisture:eco.moisture[id],...local,
      spread,shade,competition,draw:draw(run.setup.seed,tick,id)});
  }
  /** @param {Run} run @param {Rain} frame @param {Eco} eco @returns {Eco} */
  function step(run,frame,eco){
    const stage=[],age=[],moisture=[],fitness=[];
    for(let i=0;i<run.levels.length;i++){
      const cell=explain(run,frame,eco,i);
      stage.push(cell.after);
      age.push(cell.age);
      moisture.push(cell.moisture);
      fitness.push(cell.fitness);
    }
    return {tick:frame.tick,options:{...eco.options},stage,age,moisture,fitness};
  }
  /** @param {Run} run @param {Rain} frame @param {unknown} input @returns {Eco} */
  function restore(run,frame,input){
    const data=fields(input,["tick","options","stage","age","moisture","fitness"]);
    const initial=start(run,frame,/** @type {Options} */(data.options));
    const {tick,options}=initial,n=run.levels.length;
    if(data.tick!==tick)throw new Error("Ecology clock mismatch");
    /** @param {unknown} value @param {number} max */
    function vector(value,max){
      if(!Array.isArray(value)||value.length!==n)throw new TypeError("Invalid ecology vector");
      return Array.from(value,v=>integer(v,0,max));
    }
    const stage=vector(data.stage,4),age=vector(data.age,tick),moisture=vector(data.moisture,100),fitness=vector(data.fitness,100);
    const result={tick,options,stage,age,moisture,fitness};
    if(JSON.stringify(result)===JSON.stringify(initial))return initial;
    if(!tick)throw new Error("Different initial planting");
    // A seed crosses one edge, then needs two complete steps to reach meadow and spread again.
    const distance=stage.map(()=>Infinity),queue=[];
    for(let i=0;i<n;i++)if(initial.stage[i]){distance[i]=0;queue.push(i);}
    if(options.spread)for(const i of queue)for(const j of run.neighbors[i]){
      if(eligible(run,j)&&distance[j]===Infinity){distance[j]=distance[i]+1;queue.push(j);}
    }
    for(let i=0;i<n;i++){
      const s=stage[i],a=age[i],m=moisture[i],f=fitness[i];
      if(!eligible(run,i)){
        if(s||a||m||f)throw new Error("Growth on unavailable terrain");
        continue;
      }
      if(!s&&a)throw new Error("Bare cell with age");
      const earliest=distance[i]?3*distance[i]+[0,-2,0,3,7][s]:4-s;
      if(s&&tick-a<earliest)throw new Error("Unreachable growth stage");
      const {rain,water,slope}=surroundings(run,frame,stage,i);
      const goal=target(rain,water,options.shade);
      if(m<Math.floor(goal/4)||m>Math.floor((300+goal)/4))throw new Error("Inconsistent moisture");
      // Newly changed meadow and shrub cells may have crossed the competition threshold this step.
      let least=0,most=0,possibleSeeds=0;
      for(const j of run.neighbors[i]){
        if(stage[j]===4||stage[j]===3&&age[j])least++;
        if(stage[j]>=3||stage[j]===2&&!age[j])most++;
        if(stage[j]>=2||stage[j]===1&&!age[j])possibleSeeds++;
      }
      let possible=false;
      for(let count=least;count<=most;count++){
        if(suitability(m,slope,options.shade,count,options.competition).fitness===f){possible=true;break;}
      }
      if(!possible)throw new Error("Inconsistent suitability");
      if(a&&(m<15||m>85||f<minimum[s]||s<4&&a>=wait[s]&&f>=growth[s]))
        throw new Error("Inconsistent stage age");
      if(s&&!a){
        const decline=s<4&&(m<15||m>85||f<minimum[s+1]);
        const advance=s===1?f>=35&&draw(run.setup.seed,tick,i)<Math.floor(options.spread*f*possibleSeeds/100):
          f>=growth[s-1]&&tick>=wait[s-1];
        if(!decline&&!advance)throw new Error("Inconsistent stage change");
      }
    }
    return result;
  }
  /** @param {Run} run @param {Rain} frame @param {Eco} eco */
  function csv(run,frame,eco){
    if(frame.tick!==eco.tick)throw new Error("Ecology clock mismatch");
    const {tick,stage,age,moisture,fitness,options:{source,spread,shade,competition}}=eco;
    const rows=["tick,cell,tile,eligible,bed,rain,water,slope,moisture,fitness,stage,age,source,spread,shade,competition"];
    for(let i=0;i<stage.length;i++){
      const {rain,water,slope}=surroundings(run,frame,stage,i);
      rows.push([tick,i,31-Math.clz32(run.solution.domains[i]),Number(eligible(run,i)),frame.bed[i],rain,
        water,slope,moisture[i],fitness[i],stage[i],age[i],source,spread,shade,Number(competition)].join(","));
    }
    return rows.join("\r\n")+"\r\n";
  }
  return {eligible,start,step,restore,explain,predict,draw,csv};
})();

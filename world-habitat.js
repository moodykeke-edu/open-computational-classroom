"use strict";

const WorldHabitat=(()=>{
  /** @typedef {{id:number,x:number,y:number,z:number,neighbors:number[]}} Cell */
  /** @typedef {{kind:string,seed:number,size:number,cells:Cell[]}} Space */
  /** @typedef {"height"|"water"|"light"|"heat"|"food"|"toxin"|"grass"|"grazer"|"wolf"} Field */
  /** @typedef {{tick:number}&Record<Field,number[]>} State */
  /** @typedef {{rain:number,sun:number,wind:number,diffusion:number,migration:number,hunt:number,
   *   symbiosis:number,rules:Partial<Record<Field,(id:number)=>number>>}} Options */
  /** @type {Field[]} */
  const fields=["height","water","light","heat","food","toxin","grass","grazer","wolf"];
  const labels={
    fixed:["地势保持","Fixed elevation"],flow:["邻格交换","Edge transfer"],
    rain:["降水补给","Rainfall"],evap:["蒸发","Evaporation"],uptake:["植被耗水","Water uptake"],
    sunlight:["季节日照","Seasonal sunlight"],shade:["邻草遮蔽","Neighbor shade"],
    haze:["污染遮光","Haze"],ambient:["环境换热","Ambient exchange"],warming:["光照增温","Solar warming"],
    elevation:["海拔降温","Elevation cooling"],cooling:["水分降温","Water cooling"],
    fertility:["土壤恢复","Soil recovery"],roots:["植被吸收","Plant uptake"],wet:["水分补养","Moisture supply"],
    decay:["自然降解","Natural decay"],clean:["植被净化","Plant removal"],
    growth:["本地生长","Local growth"],seed:["邻格种子萌发","Incoming germination"],
    grazing:["采食","Grazing"],mutual:["互惠作用","Mutual benefit"],stress:["水热胁迫","Water and heat stress"],
    upkeep:["自然损耗","Natural loss"],pollution:["污染损耗","Pollution loss"],crowding:["密度制约","Crowding"],
    feeding:["采食转化","Forage gain"],hunt:["被捕食","Predation"],prey:["捕食转化","Prey gain"],
    rule:["自定规则","Custom rule"],clip:["范围修正","Range correction"],bounded:["自定规则与范围修正","Bounded custom rule"]
  };
  /** @typedef {{code:keyof typeof labels,amount:number,neighbor:number|null}} Term */
  /** @typedef {{id:number,key:Field,terms:Term[],raw:number,natural:number,
   *  add:(code:Term["code"],amount:number,neighbor?:number)=>void,
   *  plants:{neighbor:number,seed:number,shade:number}[]}} Observation */
  /** @returns {Options} */
  function defaults(){
    return {rain:.52,sun:.72,wind:.65,diffusion:.36,migration:.42,hunt:.55,symbiosis:.5,rules:{}};
  }
  /** @param {number} x */
  function clamp(x){return Math.min(1,Math.max(0,x));}
  /** @param {number} x */
  function unit(x){return Number.isFinite(x)&&x>=0&&x<=1;}
  /** @param {Space} space @param {State} state */
  function check(space,state){
    if(!Number.isSafeInteger(state.tick)||state.tick<0)throw new RangeError("Invalid habitat clock");
    const n=space.cells.length;
    for(const key of fields){
      const row=state[key];
      if(!Array.isArray(row)||row.length!==n)throw new TypeError("Invalid habitat field "+key);
      for(let i=0;i<n;i++)if(!unit(row[i]))throw new RangeError("Invalid "+key+" at "+i);
    }
  }
  /** @param {Space} space @returns {State} */
  function start(space){
    const sample=WorldGrid.random(space.seed);
    const phase=()=>sample()*2*Math.PI;
    const a=phase(),b=phase(),c=phase(),d=phase(),e=phase();
    const px=.24+.52*sample(),py=.24+.52*sample();
    /** @type {State} */
    const state={tick:0,height:[],water:[],light:[],heat:[],food:[],toxin:[],grass:[],grazer:[],wolf:[]};
    for(const {x,y,z} of space.cells){
      const ridge=Math.sin(7*x+4*y+a)*Math.cos(6*y+3*z+b);
      const stream=x-.5-.18*Math.sin(7*y+2*z+c)-.06*Math.cos(15*y+d);
      const valley=Math.exp(-stream*stream*140);
      const altitude=.54+.26*ridge+.13*Math.cos(12*x-8*y+6*z+d)+.06*Math.sin(20*y+13*x+e);
      const h=clamp(altitude-.43*valley+.06*(sample()-.5));
      const w=clamp(.16+.36*(1-h)+.48*valley+.16*Math.max(0,.45-h));
      const f=clamp(.5+.25*Math.sin(8*x+3*z+b)*Math.sin(7*y+c)+.2*w);
      const p=.64*Math.exp(-55*((x-px)**2+(y-py)**2+(z*.4)**2));
      const g=clamp((.62+.22*Math.sin(12*y+6*x+4*z+d)+.12*sample())*(1-.75*p)*(1-.4*h)-1.8*Math.max(0,w-.61));
      const herd=Math.cos(9*x-4*y+6*z+a)+Math.sin(12*y+e);
      const pack=Math.sin(9*x+5*y+e)+Math.cos(11*y-5*z+a);
      state.height.push(h);
      state.water.push(w);
      state.light.push(.72*(1-.2*g)*(1-.24*p));
      state.heat.push(.72-.21*h-.13*w);
      state.food.push(f);
      state.toxin.push(p);
      state.grass.push(g);
      state.grazer.push(g*clamp(.22+.48*herd));
      state.wolf.push(.62*g*clamp(.5*pack-.14));
    }
    return state;
  }
  /** @param {Cell} a @param {Cell} b @param {boolean} sphere */
  function east(a,b,sphere){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    const projection=sphere?2*((a.z-.5)*dx-(a.x-.5)*dz):dx;
    return projection/(Math.sqrt(dx*dx+dy*dy+dz*dz)||1);
  }
  /** @param {number} a @param {number} b @param {number} direction */
  function transfer(a,b,direction){
    return direction>0?clamp(direction)*a*(1-b):-clamp(-direction)*b*(1-a);
  }
  /** @param {State} s @param {number} i @param {number} j */
  function forage(s,i,j){
    return s.grass[j]-s.grass[i]+.6*(s.wolf[i]-s.wolf[j])+.4*(s.toxin[i]-s.toxin[j]);
  }
  /** @param {State} s @param {number} i @param {number} j */
  function prey(s,i,j){
    return s.grazer[j]-s.grazer[i]+.25*(s.toxin[i]-s.toxin[j]);
  }
  /** @param {State} state */
  function animals(state){
    /** @param {number[]} values */
    const peak=values=>values.indexOf(Math.max(...values));
    return {grazer:peak(state.grazer),wolf:peak(state.wolf)};
  }
  /** @param {Space} space @param {State} state @param {ReturnType<typeof animals>} pair @param {number} migration */
  function follow(space,state,pair,migration){
    const time=space.seed^Math.imul(state.tick+1,0x9e3779b1)^Math.imul(Math.floor(state.tick/4294967296),0x85ebca6b);
    /** @param {number} id @param {typeof forage} gain @param {number} salt */
    function move(id,gain,salt){
      const random=WorldGrid.random(time^salt^Math.imul(id+1,0x7feb352d));
      const {neighbors}=space.cells[id];
      if(!neighbors.length||random()>=migration)return id;
      let best=id,score=0;
      for(const j of neighbors){
        const value=gain(state,id,j);
        if(value>score||value===score&&score>0&&j<best){best=j;score=value;}
      }
      // Explore occasionally even at a local maximum. Each individual has its own random stream.
      return random()<.12?neighbors[Math.floor(random()*neighbors.length)]:best;
    }
    return {grazer:move(pair.grazer,forage,0x165667b1),wolf:move(pair.wolf,prey,0xc2b2ae35)};
  }
  /** @param {Space} space @param {State} state @param {Options} options @param {Observation} [watch] @returns {State} */
  function step(space,state,options,watch){
    check(space,state);
    if(state.tick===Number.MAX_SAFE_INTEGER)throw new RangeError("Habitat clock exhausted");
    const {rain,sun,wind,diffusion,migration,hunt,symbiosis,rules}=options;
    if(![rain,sun,wind,diffusion,migration,hunt,symbiosis].every(unit))throw new RangeError("Invalid habitat parameters");
    if(!rules||typeof rules!=="object"||Array.isArray(rules))throw new TypeError("Invalid habitat rules");
    const keys=/** @type {Field[]} */(Object.keys(rules));
    for(const key of keys)if(!fields.includes(key)||typeof rules[key]!=="function")throw new TypeError("Invalid habitat rule");
    const {height,water,light,heat,food,toxin,grass,grazer,wolf,tick}=state;
    const {cells,kind}=space;
    const herdStock=grazer.slice(),packStock=wolf.slice();
    for(const {id:i} of cells){
      const g=grass[i],a=grazer[i],b=wolf[i],p=toxin[i];
      const intake=.32*g*a,kill=.48*hunt*a*b;
      const herdGain=.68*intake,herdBase=.055,herdDensity=.11*a,herdToxin=.14*p;
      const packGain=.66*kill,packBase=.029,packDensity=.14*b,packToxin=.09*p;
      const herd=a+herdGain-kill-(herdBase+herdDensity+herdToxin)*a;
      const pack=b+packGain-(packBase+packDensity+packToxin)*b;
      herdStock[i]=clamp(herd);
      packStock[i]=clamp(pack);
      if(watch?.id===i){
        const {add,key}=watch;
        if(key==="grazer"){
          add("feeding",herdGain);add("hunt",-kill);add("upkeep",-herdBase*a);
          add("crowding",-herdDensity*a);add("pollution",-herdToxin*a);
          if(herdStock[i]!==herd)add("clip",herdStock[i]-herd);
        }else if(key==="wolf"){
          add("prey",packGain);add("upkeep",-packBase*b);
          add("crowding",-packDensity*b);add("pollution",-packToxin*b);
          if(packStock[i]!==pack)add("clip",packStock[i]-pack);
        }
      }
    }
    const next={tick:tick+1,height:height.slice(),water:water.slice(),light:light.slice(),heat:heat.slice(),
      food:food.slice(),toxin:toxin.slice(),grass:grass.slice(),grazer:herdStock.slice(),wolf:packStock.slice()};
    const season=.84+.16*Math.cos((tick%96)*Math.PI/48),air=2*wind-1;
    const seeds=cells.map(()=>0),shade=cells.map(()=>0);
    // One signed transfer per undirected edge keeps both ends in balance on irregular meshes.
    for(const cell of cells){
      const {id:i,neighbors}=cell;
      for(const j of neighbors){
        if(j<i)continue;
        const other=cells[j],weight=1/Math.max(neighbors.length,other.neighbors.length);
        const adv=air*east(cell,other,kind==="sphere");
        const slope=height[i]-height[j]+(kind==="volume"?.36*(cell.z-other.z):0);
        const head=.75*slope+.45*(water[i]-water[j]);
        const flow=weight*(.65*Math.min(water[i],Math.max(-water[j],head))+.18*diffusion*(water[i]-water[j]));
        const warmth=weight*.42*diffusion*(heat[i]-heat[j]);
        const nutrients=weight*.22*diffusion*(food[i]-food[j]);
        const drift=weight*(.4*diffusion*(toxin[i]-toxin[j])+.46*transfer(toxin[i],toxin[j],adv));
        const herd=migration*weight*(.13*(herdStock[i]-herdStock[j])+.72*transfer(herdStock[i],herdStock[j],forage(state,i,j)));
        const pack=migration*weight*(.1*(packStock[i]-packStock[j])+.85*transfer(packStock[i],packStock[j],prey(state,i,j)));
        next.water[i]-=flow;next.water[j]+=flow;
        next.heat[i]-=warmth;next.heat[j]+=warmth;
        next.food[i]-=nutrients;next.food[j]+=nutrients;
        next.toxin[i]-=drift;next.toxin[j]+=drift;
        next.grazer[i]-=herd;next.grazer[j]+=herd;
        next.wolf[i]-=pack;next.wolf[j]+=pack;
        const seedI=grass[j]*(.02+.09*Math.max(0,-adv))/neighbors.length;
        const seedJ=grass[i]*(.02+.09*Math.max(0,adv))/other.neighbors.length;
        const shadeI=grass[j]/neighbors.length,shadeJ=grass[i]/other.neighbors.length;
        seeds[i]+=seedI;seeds[j]+=seedJ;
        shade[i]+=shadeI;shade[j]+=shadeJ;
        if(watch&&(watch.id===i||watch.id===j)){
          const {key,add}=watch,first=watch.id===i,neighbor=first?j:i;
          if(key==="grass"||key==="light"){
            watch.plants.push({neighbor,seed:first?seedI:seedJ,shade:first?shadeI:shadeJ});
          }else if(key!=="height"){
            const amount={water:flow,heat:warmth,food:nutrients,toxin:drift,grazer:herd,wolf:pack}[key];
            add("flow",first?-amount:amount,neighbor);
          }
        }
      }
    }
    for(const {id:i} of cells){
      const h=height[i],w=water[i],l=light[i],t=heat[i],f=food[i],p=toxin[i];
      const g=grass[i],a=grazer[i];
      const comfort=clamp(1-1.5*Math.abs(t-.53))*clamp(1-2*Math.abs(w-.47));
      const quality=comfort*Math.sqrt(l*f)*(1-p);
      const local=.6*g,growth=(local+seeds[i])*quality*(1-g);
      const rainfall=.064*rain*(1-.13*h),evap=.026+.065*t,uptake=.026*g;
      const sunRate=.55,sunlight=sun*season,screen=.2,haze=.24*p,incident=sunlight*(1-screen*shade[i]);
      const heatRate=.24,ambient=.2,warming=.8*l,elevation=.17*h,cooling=.13*w;
      const fertility=.026*(.7-f),roots=.036*g*f,recycle=.035*symbiosis*a,wet=.014*(1-f)*w;
      const decay=.012,clean=.038*g;
      const grazing=.32*g*a,upkeep=.02,shadow=.04,pollution=.12*p,stress=.09*(1-comfort),mutual=.025*symbiosis*a*g;
      next.water[i]+=rainfall-(evap+uptake)*w;
      next.light[i]+=sunRate*(incident*(1-haze)-l);
      next.heat[i]+=heatRate*(ambient+warming-elevation-cooling-t);
      next.food[i]+=fertility-roots+recycle+wet;
      next.toxin[i]-=(decay+clean)*p;
      next.grass[i]+=growth-grazing-(upkeep+shadow*shade[i]+pollution+stress)*g+mutual;
      if(watch?.id!==i)continue;
      const {add,key,plants}=watch;
      if(key==="height")add("fixed",0);
      if(key==="water"){
        add("rain",rainfall);add("evap",-evap*w);add("uptake",-uptake*w);
      }else if(key==="light"){
        add("sunlight",sunRate*(sunlight-l));
        for(const edge of plants)add("shade",-sunRate*sunlight*screen*edge.shade,edge.neighbor);
        add("haze",-sunRate*incident*haze);
      }else if(key==="heat"){
        add("ambient",heatRate*(ambient-t));add("warming",heatRate*warming);
        add("elevation",-heatRate*elevation);add("cooling",-heatRate*cooling);
      }else if(key==="food"){
        add("fertility",fertility);add("roots",-roots);add("mutual",recycle);add("wet",wet);
      }else if(key==="toxin"){
        add("decay",-decay*p);add("clean",-clean*p);
      }else if(key==="grass"){
        add("growth",local*quality*(1-g));add("grazing",-grazing);add("upkeep",-upkeep*g);
        add("pollution",-pollution*g);add("stress",-stress*g);add("mutual",mutual);
        for(const edge of plants){
          add("seed",edge.seed*quality*(1-g),edge.neighbor);
          add("shade",-shadow*edge.shade*g,edge.neighbor);
        }
      }
    }
    for(const key of fields){
      const update=Object.hasOwn(rules,key)?rules[key]:undefined;
      const row=next[key];
      for(let i=0;i<row.length;i++){
        const value=update?update(i):row[i];
        if(!Number.isFinite(value))throw Object.assign(new RangeError("Invalid "+key+" at "+i),{field:key,id:i});
        const result=clamp(value);
        if(watch?.id===i&&watch.key===key){
          watch.natural=clamp(row[i]);watch.raw=value;
          if(update){
            watch.terms.length=0;
            watch.add("rule",value-state[key][i]);
          }
          if(value!==result)watch.add("clip",result-value);
        }
        row[i]=result;
      }
    }
    return next;
  }
  /** @param {Space} space @param {State} state @param {Options} options @param {Field} key @param {number} id */
  function explain(space,state,options,key,id){
    if(!fields.includes(key)||!Number.isSafeInteger(id)||id<0||id>=space.cells.length)throw new RangeError("Invalid probe");
    /** @type {Term[]} */
    const terms=[];
    /** @type {Observation} */
    const watch={id,key,terms,raw:0,natural:0,plants:[],add:(code,amount,neighbor)=>terms.push({code,amount,neighbor:neighbor??null})};
    const after=step(space,state,options,watch)[key][id],before=state[key][id],delta=after-before;
    const override=Object.hasOwn(options.rules,key);
    let total=terms.reduce((sum,term)=>sum+term.amount,0);
    // Large custom values can lose all fractional digits when the clipping adjustment cancels them.
    if(override&&Math.abs(total-delta)>1e-12){
      terms.length=0;
      watch.add("bounded",delta);
      total=delta;
    }
    return {key,id,tick:state.tick,before,after,delta,terms,override,raw:watch.raw,natural:watch.natural,total};
  }
  return {fields,defaults,start,step,check,animals,follow,labels,explain};
})();

"use strict";

const WorldTimeline=(()=>{
  const H=WorldHabitat,fields=H.fields;
  const keys=["rain","sun","wind","diffusion","migration","hunt","symbiosis"];
  const variables=["x","y","z","t","n","env",...fields,...keys];
  /** @typedef {ReturnType<typeof WorldSpace.make>} Space */
  /** @typedef {ReturnType<typeof H.start>} State */
  /** @typedef {typeof fields[number]} Field */
  /** @typedef {{knobs:Record<string,number>,rules:Partial<Record<Field,string>>}} Recipe */
  /** @typedef {ReturnType<typeof H.animals>} Animals */
  /** @typedef {[number,number][]} Patch */
  /** @typedef {{type:"recipe",value:Recipe}|{type:"sync"}|{type:"paint",key:Field,ids:number[],value:number}|
   * {type:"patch",key:Field,a:Patch,b:Patch}|
   * {type:"release",id:number,species:keyof Animals}} Change */
  /** @typedef {{a:State,b:State,alpha:Recipe,beta:Recipe,animalsA:Animals,animalsB:Animals}} Pair */
  /** @typedef {Pair & {changes:Change[]}} Frame */
  /** @typedef {{frames:Frame[],cursor:number}} Track */
  /** @typedef {{space:Space,track:Track,other:Track|null}} Book */
  const limit=96;
  /** @param {unknown} value @param {string[]} [names] */
  function object(value,names){
    if(!value||typeof value!=="object"||Array.isArray(value)||
      names&&(Object.keys(value).length!==names.length||!names.every(n=>Object.hasOwn(value,n))))throw new Error("Shape");
    return /** @type {Record<string,unknown>} */(value);
  }
  /** @param {unknown} v @param {number} lo @param {number} hi */
  function integer(v,lo,hi){
    if(typeof v!=="number"||!Number.isSafeInteger(v)||v<lo||v>hi)throw new RangeError("Integer");
    return v;
  }
  /** @param {unknown} v */
  function unit(v){
    if(typeof v!=="number"||!Number.isFinite(v)||v<0||v>1)throw new RangeError("Fraction");
    return v;
  }
  /** @param {unknown} v */
  function field(v){
    const name=fields.find(k=>k===v);
    if(!name)throw new Error("Field");
    return name;
  }
  /** @param {unknown} value @returns {Recipe} */
  function recipe(value){
    const obj=object(value,["knobs","rules"]),knobs=object(obj.knobs,keys),rules=object(obj.rules);
    /** @type {Recipe} */
    const out={knobs:{},rules:{}};
    for(const k of keys)out.knobs[k]=unit(knobs[k]);
    for(const [name,source] of Object.entries(rules)){
      const key=field(name);
      if(typeof source!=="string")throw new Error("Formula");
      occCoordinates.field(source,variables);
      out.rules[key]=source;
    }
    return out;
  }
  function standard(){
    const {rules,...knobs}=H.defaults();
    return recipe({knobs,rules});
  }
  /** @param {Space} space @param {State} s @param {Recipe} r @param {Field} key @param {number} id */
  function sample(space,s,r,key,id){
    const {x,y,z,neighbors}=space.cells[id];
    const n=neighbors.reduce((sum,j)=>sum+s[key][j],0)/neighbors.length;
    /** @type {Record<string,number>} */
    const ctx={x,y,z,t:s.tick,n,env:s[key][id],...r.knobs};
    for(const k of fields)ctx[k]=s[k][id];
    return ctx;
  }
  /** @param {Space} space @param {State} s @param {Recipe} r */
  function parameters(space,s,r){
    const options=H.defaults();
    Object.assign(options,r.knobs);
    for(const k of fields){
      const source=r.rules[k];
      if(source){
        const read=occCoordinates.field(source,variables);
        options.rules[k]=id=>read(sample(space,s,r,k,id));
      }
    }
    return options;
  }
  /** @param {Space} space @param {State} s @param {Recipe} r */
  function evolve(space,s,r){
    return H.step(space,s,parameters(space,s,r));
  }
  /** @param {Space} space @param {State} s @param {Recipe} r @param {Field} key @param {number} id */
  function explain(space,s,r,key,id){
    return H.explain(space,s,parameters(space,s,r),key,id);
  }
  /** @param {Space} space @param {Pair} pair @returns {Frame} */
  function next(space,{a,b,alpha,beta,animalsA,animalsB}){
    const a1=evolve(space,a,alpha);
    const b1=a===b&&alpha===beta?a1:evolve(space,b,beta);
    return {a:a1,b:b1,alpha,beta,animalsA:H.follow(space,a,animalsA,alpha.knobs.migration),
      animalsB:H.follow(space,b,animalsB,beta.knobs.migration),changes:[]};
  }
  /** @param {Book} book */
  function now(book){return book.track.frames[book.track.cursor];}
  /** @param {Space} space @param {Recipe} [beta] @returns {Book} */
  function make(space,beta){
    const a=H.start(space),alpha=standard(),animalsA=H.animals(a);
    const frame={a,b:a,alpha,beta:beta?recipe(beta):alpha,animalsA,animalsB:animalsA,changes:[]};
    return {space,track:{frames:[frame],cursor:0},other:null};
  }
  // Frames are immutable. A running track shifts its own array as the replay window slides.
  /** @param {Book} book @param {boolean} [fromCursor] @returns {Book} */
  function copy(book,fromCursor=false){
    const {space,track,other}=book;
    return {space,track:{cursor:track.cursor,frames:track.frames.slice(0,fromCursor?track.cursor+1:undefined)},
      other:other?{cursor:other.cursor,frames:other.frames.slice()}:null};
  }
  /** @param {Book} book */
  function step(book){
    const track=book.track;
    if(track.cursor+1===track.frames.length){
      const item=next(book.space,now(book));
      if(track.frames.length===limit){track.frames.shift();track.cursor--;}
      track.frames.push(item);
    }
    return track.frames[++track.cursor];
  }
  /** @param {Book} book @param {number} index */
  function seek(book,index){book.track.cursor=integer(index,0,book.track.frames.length-1);}
  /** @param {Book} book */
  function swap(book){
    if(!book.other)throw new Error("No branch");
    [book.track,book.other]=[book.other,book.track];
  }
  /** @param {unknown} raw @param {number} size @returns {Patch} */
  function patch(raw,size){
    if(!Array.isArray(raw)||raw.length>size)throw new Error("Patch");
    const seen=new Set();
    /** @type {Patch} */
    const result=[];
    for(const pair of raw){
      if(!Array.isArray(pair)||pair.length!==2)throw new Error("Patch cell");
      const id=integer(pair[0],0,size-1);
      if(seen.has(id))throw new Error("Duplicate cell");
      seen.add(id);
      result.push([id,unit(pair[1])]);
    }
    return result;
  }
  /** @param {unknown} raw @param {number} size @returns {Change} */
  function change(raw,size){
    const c=object(raw);
    if(c.type==="recipe")return {type:"recipe",value:recipe(c.value)};
    if(c.type==="sync")return {type:"sync"};
    if(c.type==="patch"){
      object(c,["type","key","a","b"]);
      const a=patch(c.a,size),b=patch(c.b,size);
      if(!a.length&&!b.length)throw new Error("Empty patch");
      return {type:"patch",key:field(c.key),a,b};
    }
    if(c.type==="release"){
      object(c,["type","species","id"]);
      if(c.species!=="grazer"&&c.species!=="wolf")throw new Error("Unknown species");
      return {type:"release",species:c.species,id:integer(c.id,0,size-1)};
    }
    if(c.type!=="paint"||!Array.isArray(c.ids)||!c.ids.length||c.ids.length>size)throw new Error("Brush");
    return {type:"paint",key:field(c.key),value:unit(c.value),ids:[...new Set(c.ids.map(i=>integer(i,0,size-1)))]};
  }
  /** @param {Frame} f @param {Change} c @returns {Frame} */
  function amend(f,c){
    const changes=f.changes.slice();
    const last=changes.at(-1);
    if(last?.type===c.type&&(c.type==="sync"||c.type==="recipe"))changes.pop();
    if(changes.length>=1024)throw new Error("Too many edits in one round");
    changes.push(c);
    if(c.type==="sync")return {...f,a:f.b,alpha:f.beta,animalsA:f.animalsB,changes};
    if(c.type==="release")return {...f,animalsA:{...f.animalsA,[c.species]:c.id},
      animalsB:{...f.animalsB,[c.species]:c.id},changes};
    if(c.type==="recipe")return {...f,beta:c.value,changes};
    if(c.type==="patch"){
      const {key}=c;
      /** @param {State} state @param {Patch} pairs */
      const write=(state,pairs)=>{
        if(!pairs.length)return state;
        const values=state[key].slice();
        for(const [id,value] of pairs)values[id]=value;
        return {...state,[key]:values};
      };
      return {...f,a:write(f.a,c.a),b:write(f.b,c.b),changes};
    }
    const values=f.b[c.key].slice();
    for(const i of c.ids)values[i]=c.value;
    return {...f,b:{...f.b,[c.key]:values},changes};
  }
  /** @param {Book} book @param {Change} input */
  function edit(book,input){
    const {space,track}=book;
    const c=change(input,space.cells.length);
    const updated=amend(now(book),c);
    if(c.type==="recipe")evolve(space,updated.b,updated.beta);
    if(track.cursor+1<track.frames.length)book.other=track;
    book.track={frames:[...track.frames.slice(0,track.cursor),updated],cursor:track.cursor};
  }
  /** @param {Book} book */
  function branch(book){
    const {track}=book;
    const updated=amend(now(book),{type:"sync"});
    book.other=track;
    book.track={frames:[...track.frames.slice(0,track.cursor),updated],cursor:track.cursor};
  }
  /** @param {Space} space @param {number} id @param {number} radius
   * @param {(id:number,distance:number)=>boolean} [accept] */
  function area(space,id,radius,accept){
    const seen=new Set([integer(id,0,space.cells.length-1)]);
    integer(radius,0,space.cells.length);
    if(accept&&!accept(id,0))return [];
    const ids=[id];
    let start=0,end=1;
    for(let k=1;k<=radius&&start<end;k++){
      for(;start<end;start++)for(const j of space.cells[ids[start]].neighbors)if(!seen.has(j)){
        seen.add(j);
        if(!accept||accept(j,k))ids.push(j);
      }
      end=ids.length;
    }
    return ids;
  }
  /** @param {Track} track */
  function encode(track){
    const {a,b,alpha,beta,animalsA,animalsB}=track.frames[0];
    return {a,b,alpha,beta,animalsA,animalsB,cursor:track.cursor,steps:track.frames.slice(1).map(f=>f.changes)};
  }
  /** @param {Book} book */
  function save(book){
    const {kind,size,seed}=book.space;
    return {version:"occ-biosphere-1",kind,size,seed,track:encode(book.track),other:book.other?encode(book.other):null};
  }
  /** @param {Space} space @param {unknown} value @returns {Track} */
  function decode(space,value){
    const raw=object(value);
    const tracked=Object.hasOwn(raw,"animalsA")||Object.hasOwn(raw,"animalsB");
    object(raw,["a","b","alpha","beta","cursor","steps",...tracked?["animalsA","animalsB"]:[]]);
    /** @param {unknown} input */
    function positions(input){
      const p=object(input,["grazer","wolf"]),end=space.cells.length-1;
      return {grazer:integer(p.grazer,0,end),wolf:integer(p.wolf,0,end)};
    }
    /** @param {unknown} input */
    function state(input){
      const data=/** @type {State} */(object(input,["tick",...fields]));
      H.check(space,data);
      return data;
    }
    const a=state(raw.a),b=state(raw.b),alpha=recipe(raw.alpha),beta=recipe(raw.beta);
    const animalsA=tracked?positions(raw.animalsA):H.animals(a);
    const animalsB=tracked?positions(raw.animalsB):H.animals(b);
    if(a.tick!==b.tick||!Array.isArray(raw.steps)||raw.steps.length>=limit)throw new Error("Time");
    const cursor=integer(raw.cursor,0,raw.steps.length);
    /** @type {Frame[]} */
    const frames=[{a,b,alpha,beta,animalsA,animalsB,changes:[]}];
    for(const list of raw.steps){
      if(!Array.isArray(list)||list.length>1024)throw new Error("Edits");
      let frame=next(space,frames[frames.length-1]);
      for(const event of list)frame=amend(frame,change(event,space.cells.length));
      frames.push(frame);
    }
    return {frames,cursor};
  }
  /** @param {unknown} input @returns {Book} */
  function restore(input){
    const file=object(input,["version","kind","size","seed","track","other"]);
    if(file.version!=="occ-biosphere-1")throw new Error("Version");
    const kind=/** @type {Space["kind"]} */(file.kind);
    const space=WorldSpace.make(kind,integer(file.size,5,23),integer(file.seed,0,999999));
    return {space,track:decode(space,file.track),other:file.other===null?null:decode(space,file.other)};
  }
  return {keys,variables,standard,recipe,sample,evolve,explain,copy,make,now,step,seek,swap,branch,edit,area,save,restore,limit};
})();

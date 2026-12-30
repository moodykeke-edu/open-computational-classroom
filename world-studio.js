"use strict";

const WorldStudio=(()=>{
  const T=WorldTimeline;
  /** @typedef {ReturnType<typeof T.make>} Book */
  /** @typedef {Book["space"]} Space */
  /** @typedef {ReturnType<typeof T.standard>} Recipe */
  /** @typedef {typeof WorldHabitat.fields[number]} Field */
  /** @typedef {{theme:string,colors:string[],curve:string,gridWidth:number,gridColor:string}} Style */
  /** @typedef {Style & {yaw:number,pitch:number,zoom:number,panX:number,panY:number,relief:number,slice:number,
   * selected:number,display:string,field:Field,side:string,tracked:string}} Design */
  /** @typedef {{kind:Space["kind"],size:number,seed:number,key:string,amount:number,field:Field}} Preset */
  /** @type {{spaces:Record<Space["kind"],[string,string]>,fields:Record<Field,[string,string]>,knobs:Record<string,[string,string]>}} */
  const labels={
    spaces:{square:["方格","Square"],hex:["六边形","Hexagons"],voronoi:["不规则多边形","Voronoi"],sphere:["球面","Sphere"],volume:["立体分层","Volume"]},
    fields:{height:["海拔","Height"],water:["含水量","Water"],light:["光照","Light"],heat:["温度","Heat"],food:["养分","Nutrients"],toxin:["污染","Pollution"],grass:["植被","Plants"],grazer:["食草动物","Grazers"],wolf:["狼群","Wolves"]},
    knobs:{rain:["降雨","Rain"],sun:["日照","Sunlight"],wind:["风向","Wind"],diffusion:["扩散","Diffusion"],migration:["迁徙","Migration"],hunt:["捕食","Hunting"],symbiosis:["共生","Symbiosis"]}
  };
  /** @type {Record<string,Preset>} */
  const presets={
    rain:{kind:"voronoi",size:15,seed:39,key:"rain",amount:.90,field:"grass"},
    spill:{kind:"hex",size:17,seed:21,key:"wind",amount:0,field:"toxin"},
    predator:{kind:"square",size:17,seed:42,key:"hunt",amount:0,field:"grazer"},
    planet:{kind:"sphere",size:13,seed:53,key:"symbiosis",amount:1,field:"food"},
    caves:{kind:"volume",size:9,seed:28,key:"rain",amount:.12,field:"water"}
  };
  /** @param {string} name */
  function create(name){
    if(!Object.hasOwn(presets,name))throw new Error("Preset");
    const p=presets[name],r=T.standard();
    r.knobs[p.key]=p.amount;
    return T.make(WorldSpace.make(p.kind,p.size,p.seed),r);
  }
  /** @param {string} token */
  function terrain(token){
    if(token.length>6000||!/^(square|hex|voronoi):\d+:\d+:[\d,]+:[\d,]*:[\d,]*$/.test(token))throw new Error("Map");
    const [kind,size,seed,levels,depth,stage]=token.split(":");
    const space=WorldSpace.make(/** @type {Space["kind"]} */(kind),Number(size),Number(seed));
    /** @param {string} s @param {number} max */
    function values(s,max){
      const parts=s.split(",");
      if(parts.length!==space.cells.length||parts.some(v=>!v))throw new Error("Terrain");
      return parts.map(v=>range(Number(v),0,max,true));
    }
    const bed=values(levels,96),pool=depth?values(depth,96):null,plants=stage?values(stage,4):null;
    const book=T.make(space),f=T.now(book),state=f.a;
    state.height=bed.map(n=>n/96);
    state.water=bed.map((z,i)=>z===0?1:pool?.[i]?Math.min(1,.36+pool[i]/12):.24+.28*(1-z/96));
    state.grass=state.grass.map((v,i)=>bed[i]===0?0:plants?plants[i]/4:v);
    for(const key of ["grazer","wolf"]){
      const row=key==="grazer"?state.grazer:state.wolf;
      for(let i=0;i<bed.length;i++)if(!state.grass[i])row[i]=0;
    }
    f.animalsA=f.animalsB=WorldHabitat.animals(state);
    return book;
  }
  /** @param {Space} space @param {Field} [field] @returns {Design} */
  function initial(space,field="grass"){
    const kind=space.kind;
    return {theme:"lagoon",colors:WorldPaint.palette("lagoon"),curve:"x",gridWidth:0,gridColor:"#193e48",
      yaw:kind==="volume"?.6:-.43,pitch:kind==="sphere"?.18:kind==="volume"?.8:.73,zoom:1,panX:0,panY:0,
      relief:.7,slice:-1,selected:-1,display:"art",field,side:"b",tracked:"none"};
  }
  /** @param {number[]} row */
  function mean(row){return row.length&&row.every(v=>v===row[0])?row[0]:row.reduce((a,b)=>a+b,0)/row.length;}
  /** @param {unknown} value @param {string[]} choices */
  function choice(value,choices){
    if(typeof value!=="string"||!choices.includes(value))throw new Error("Choice");
    return value;
  }
  /** @param {unknown} v @param {number} lo @param {number} hi @param {boolean} [whole] */
  function range(v,lo,hi,whole=false){
    if(typeof v!=="number"||!Number.isFinite(v)||v<lo||v>hi||(whole&&!Number.isInteger(v)))throw new Error("Range");
    return v;
  }
  /** @param {unknown} v */
  function color(v){
    if(typeof v!=="string"||!/^#[a-f0-9]{6}$/i.test(v))throw new Error("Color");
    return v;
  }
  /** @param {unknown} source */
  function curve(source){
    if(typeof source!=="string")throw new Error("Color expression");
    const f=occCoordinates.numeric(source,["x"]);
    return (/** @type {number} */ x)=>{
      const v=f(x,0);
      return Number.isFinite(v)?Math.max(0,Math.min(1,v)):x;
    };
  }
  /** @param {Style} v @returns {Style} */
  function style(v){
    if(!Array.isArray(v.colors)||v.colors.length!==5)throw new Error("Colors");
    curve(v.curve);
    return {theme:choice(v.theme,["lagoon","dusk","ink","custom"]),colors:v.colors.map(color),
      curve:v.curve,gridColor:color(v.gridColor),gridWidth:range(v.gridWidth,0,4)};
  }
  /** @param {Design} v @param {Space} space @returns {Design} */
  function design(v,space){
    return {...style(v),tracked:choice(v.tracked??"none",["none","grazer","wolf"]),yaw:range(v.yaw,-Math.PI*2,Math.PI*2),pitch:range(v.pitch,space.kind==="sphere"?-1.35:0,1.35),relief:range(v.relief,0,1),
      slice:range(v.slice,-1,space.layers-1,true),selected:range(v.selected,-1,space.cells.length-1,true),
      zoom:range(v.zoom,.35,5),panX:range(v.panX,-3,3),panY:range(v.panY,-3,3),side:choice(v.side,["a","b","both"]),
      display:choice(v.display,["art","graph","heatmap","delta"]),field:/** @type {Field} */(choice(v.field,WorldHabitat.fields))};
  }
  /** @param {Book} book @param {Design} view */
  function kit(book,view){
    return {version:"occ-habitat-kit-1",recipe:T.recipe(T.now(book).beta),style:style(view)};
  }
  /** @param {Book} book @param {Design} view @param {ReturnType<typeof kit>} input */
  function applyKit(book,view,input){
    if(input.version!=="occ-habitat-kit-1")throw new Error("Kit");
    const next={...view,...style(input.style)};
    T.edit(book,{type:"recipe",value:T.recipe(input.recipe)});
    return next;
  }
  /** @param {Book} book @returns {Book} */
  function snapshot(book){
    return {space:book.space,track:{frames:[T.now(book)],cursor:0},other:null};
  }
  /** @param {Book} book @param {Design} view @param {string} name @param {string} note @param {string} lesson */
  function project(book,view,name,note,lesson){
    if(typeof name!=="string"||name.length>60||typeof note!=="string"||note.length>1000)throw new Error("Text");
    return {version:"occ-ecosystem-1",run:T.save(book),view:design(view,book.space),name,note,
      lesson:choice(lesson,[...Object.keys(presets),"custom"])};
  }
  /** @param {ReturnType<typeof project>} data */
  function restore(data){
    if(data.version!=="occ-ecosystem-1")throw new Error("Project");
    const book=T.restore(data.run),{view,name,note,lesson}=project(book,data.view,data.name,data.note,data.lesson);
    return {book,view,name,note,lesson};
  }
  /** @param {Book} book */
  function csv(book){
    const fields=WorldHabitat.fields;
    const rows=[["round","branch",...fields,...T.keys].join(",")];
    for(const f of book.track.frames){
      for(const key of /** @type {const} */(["a","b"])){
        const state=f[key],knobs=(key==="a"?f.alpha:f.beta).knobs;
        rows.push([state.tick,key.toUpperCase(),...fields.map(k=>mean(state[k])),...T.keys.map(k=>knobs[k])].join(","));
      }
    }
    return rows.join("\r\n")+"\r\n";
  }
  /** @param {Book} book */
  function positions(book){
    return ["round,A_grazer,B_grazer,A_wolf,B_wolf",...book.track.frames.map(({a,animalsA:x,animalsB:y})=>
      [a.tick,x.grazer,y.grazer,x.wolf,y.wolf].join(","))].join("\r\n")+"\r\n";
  }
  return {labels,presets,create,terrain,initial,mean,style,curve,kit,applyKit,snapshot,project,restore,csv,positions};
})();

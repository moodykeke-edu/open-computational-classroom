"use strict";

const WorldTrial=(()=>{
  /** @typedef {Parameters<typeof WorldResidence.start>[0]} Plan */
  /** @typedef {ReturnType<typeof WorldResidence.start>} Track */
  /** @typedef {NonNullable<NonNullable<Track["options"]["adaptive"]>["engineering"]>} Works */
  /** @typedef {NonNullable<Works["strategy"]>} Strategy */
  /** @typedef {{mode:"traffic"|"pressure"|"migration",colors:[string,string,string],curve:string}} Art */
  /** @param {Art} input @returns {Art} */
  function style(input){
    const {mode,colors,curve}=input;
    if(Object.keys(input).length!==3||!["traffic","pressure","migration"].includes(mode)||
      !Array.isArray(colors)||colors.length!==3||![...colors].every(c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c)))
      throw new TypeError("Invalid palette");
    const art={mode,colors:/** @type {Art["colors"]} */([...colors]),curve};
    const apply=occCoordinates.numeric(curve,["x"]);
    for(let i=0;i<=100;i++)if(!Number.isFinite(apply(i/100,0)))throw new RangeError("Invalid curve");
    return art;
  }
  /** @param {Art} art */
  function transform({curve}){
    const read=occCoordinates.numeric(curve,["x"]);
    return (/** @type {number} */ x)=>{
      const value=read(x,0);
      return Number.isFinite(value)?Math.max(0,Math.min(1,value)):x;
    };
  }
  /** @param {Strategy} strategy */
  function program({cost,priority,weights}){
    const nodes=Object.fromEntries(weights.flatMap((value,id)=>value?[[id,value]]:[]));
    return "const nodes = "+JSON.stringify(nodes)+";\n"+
      "const cost = "+JSON.stringify(cost)+";\nconst priority = "+JSON.stringify(priority)+";\n"+
      "const weights = bed.map((_, id) => nodes[id] ?? 0);\npublishCells({cost, priority, weights});";
  }
  /** @param {string} source */
  function expressions(source){
    if(typeof source!=="string"||source.length>8192)throw new TypeError("Invalid strategy source");
    // Only the generated header is editable. Text elsewhere may be JavaScript comments or string content.
    const header=/^const nodes = (\{[^\r\n]*\});\r?\nconst cost = ("[^\r\n]*");\r?\nconst priority = ("[^\r\n]*");(?=\r?\n|$)/.exec(source);
    if(!header)throw new TypeError("Expected a strategy header");
    JSON.parse(header[1]);
    /** @param {string} literal @returns {string} */
    function read(literal){
      const value=JSON.parse(literal);
      if(JSON.stringify(value)!==literal)throw new TypeError("Expected a formula literal");
      occCoordinates.numeric(value);
      return value;
    }
    return {cost:read(header[2]),priority:read(header[3])};
  }
  /** @param {string} source @param {"cost"|"priority"} key @param {string} value */
  function rewrite(source,key,value){
    if(key!=="cost"&&key!=="priority")throw new TypeError("Unknown strategy expression");
    const current=expressions(source)[key];
    occCoordinates.numeric(value);
    const prefix="const "+key+" = ";
    const next=source.replace(prefix+JSON.stringify(current)+";",()=>prefix+JSON.stringify(value)+";");
    if(next.length>8192)throw new RangeError("Strategy source too long");
    return next;
  }
  /** @param {Plan} plan @param {Track} track @param {number} [index] */
  function probe(plan,track,index){
    const frame=WorldResidence.current(track),a=frame.adaptive,events=a?.engineering?.diversions;
    if(!a||!events)return null;
    const i=index===undefined?events.findIndex(q=>q.to.length>1):index;
    if(!Number.isInteger(i)||!events[i]?.to.length)return null;
    const {capacity}=track.options;
    // Replay the accepted attempt before the new reservations were committed.
    const {load,to,threshold}=WorldResidence.search(plan,frame,capacity,i);
    const id=to[1],x=load[id],alive=plan.plots[id].distance===0||a.roads.includes(id);
    return {home:events[i].id,id,cell:{x,y:a.flow.water[id],t:frame.tick,n:capacity-x,alive,env:threshold}};
  }
  /** @param {string} code @param {number} id @param {number} value */
  function mark(code,id,value){
    const line=/^const nodes = (\{[^\r\n]*\});/;
    const match=line.exec(code);
    if(!match||!Number.isSafeInteger(id)||id<0||!Number.isInteger(value)||value<0||value>999)throw new TypeError("Check nodes");
    const nodes=JSON.parse(match[1]);
    if(value)nodes[id]=value;
    else delete nodes[id];
    const result=code.replace(line,()=>"const nodes = "+JSON.stringify(nodes)+";");
    if(result.length>8192)throw new RangeError("Too many nodes");
    return result;
  }
  /** @param {number} size @param {string} [cost] @param {string} [priority] @returns {Strategy} */
  function defaultRule(size,cost="3*x + y",priority="-x"){
    const strategy={cost,priority,weights:Array(size).fill(0),source:""};
    strategy.source=program(strategy);
    return strategy;
  }
  /** @param {Plan} plan @param {Track} track @param {Strategy} rule */
  function start(plan,track,rule){
    const opts=track.options,adaptive=opts.adaptive;
    if(!adaptive?.engineering)throw new TypeError("No grading");
    const {edits,lift}=adaptive.engineering;
    const base={edits,lift,detour:true};
    const spare={...base,spare:/** @type {const} */(true)};
    return [base,spare,{...spare,strategy:defaultRule(plan.plots.length,"0")},{...spare,strategy:rule}].map((engineering,index)=>{
      const run=WorldResidence.start(plan,{...opts,policy:"near",adaptive:{...adaptive,engineering}});
      return {index,run,wait:0,moves:0,spent:0,rows:/** @type {number[][]} */([])};
    });
  }
  /** @param {Plan} plan @param {ReturnType<typeof start>} series */
  function step(plan,series){
    const next=series.map(({run})=>{
      const copy={...run,frames:run.frames.slice()};
      WorldResidence.advance(plan,copy);
      return copy;
    });
    for(const [i,line] of series.entries()){
      line.run=next[i];
      const f=WorldResidence.current(line.run);
      line.wait+=f.waiting;line.moves+=f.arrived+f.left;line.spent+=f.spent;
      line.rows.push([f.tick,f.demand,f.served,f.waiting,f.arrived,f.left,f.spent,f.adaptive?.roads.length??0,line.wait]);
    }
  }
  /** @param {Track} track @param {number[][][]} data */
  function restore(track,data){
    const {adaptive,demand,budget}=track.options;
    if(!adaptive?.engineering||!Array.isArray(data)||data.length!==4||!data[0]?.length||data[0].length>1000)
      throw new TypeError("Invalid comparison record");
    return Array.from(data,(rows,index)=>{
      if(!Array.isArray(rows)||rows.length!==data[0].length)throw new TypeError("Mismatched comparison length");
      let wait=0,moves=0,spent=0,previous=0,roads=0;
      for(const [i,row] of rows.entries()){
        if(!Array.isArray(row)||row.length!==9||![...row].every(q=>Number.isSafeInteger(q)&&q>=0))throw new RangeError("Invalid metric");
        const [tick,need,housed,waiting,arrived,left,used,exits,total]=row;
        if(tick!==i+1||need!==demand[i%demand.length]||need!==housed+waiting||previous+arrived-left!==housed||
           left>previous||used>budget||exits<roads||exits>roads+1||total!==wait+waiting)
          throw new RangeError("Inconsistent totals");
        previous=housed;roads=exits;wait=total;spent+=used;moves+=arrived+left;
      }
      return {index,rows,wait,moves,spent};
    });
  }
  /** @param {{index:number,rows:number[][]}[]} series */
  function csv(series){
    const rows=["strategy,round,demand,housed,waiting,arrivals,departures,materials,new_exits_total,waiting_total"];
    for(const {index,rows:data} of series)for(const row of data)
      rows.push([["flood","spare","distance","custom"][index],...row].join(","));
    return rows.join("\r\n")+"\r\n";
  }
  return {style,transform,program,expressions,rewrite,probe,mark,defaultRule,start,step,csv,restore};
})();

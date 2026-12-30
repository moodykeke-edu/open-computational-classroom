"use strict";

const WorldWatch=(()=>{
  const T=WorldTimeline,W=WorldSweep;
  /** @typedef {ReturnType<typeof T.make>} Book */
  /** @typedef {typeof WorldHabitat.fields[number]} Field */
  /** @typedef {{field:Field,metric:"mean"|"max"|"cell",cell:number,until:string,threshold:number,steps:number}} Options */
  const events=["reverse","above","below","gap","finish"];
  /** @param {Book} book @param {Options} o */
  function validate(book,o){
    if(!events.includes(o.until)||!WorldHabitat.fields.includes(o.field)||!["mean","max","cell"].includes(o.metric)||
      !Number.isInteger(o.cell)||o.cell<0||o.cell>=book.space.cells.length||
      !Number.isInteger(o.steps)||o.steps<1||o.steps>10000||!Number.isFinite(o.threshold)||o.threshold<0||o.threshold>1)
      throw new RangeError("Observation");
  }
  /** @param {Book} book @param {Options} o */
  function* run(book,o){
    validate(book,o);
    const track=T.copy(book,true);
    let last=0,hit=false;
    for(let i=0;i<=o.steps;i++){
      const frame=i?T.step(track):T.now(track);
      const a=W.measure(frame.a,o.field,o.metric,o.cell),b=W.measure(frame.b,o.field,o.metric,o.cell);
      const gap=b-a,sign=W.sign(gap);
      hit=o.until==="reverse"?!!(last&&sign&&last!==sign):
        o.until==="above"?b>=o.threshold:o.until==="below"?b<=o.threshold:
          o.until==="gap"?Math.abs(gap)>=o.threshold:false;
      if(sign)last=sign;
      yield {i,tick:frame.a.tick,a,b,gap,hit};
      if(hit)break;
    }
    return track;
  }
  /** @param {Book} book @param {number} steps */
  function* replay(book,steps){
    if(!Number.isInteger(steps)||steps<0||steps>10000)throw new RangeError("Step");
    const out=T.copy(book,true);
    for(let i=1;i<=steps;i++){T.step(out);yield i;}
    return out;
  }
  /** @param {Book} book @param {Options} o
   * @param {{tick:number,a:number,b:number,gap:number,hit:boolean}[]} rows */
  function csv(book,o,rows){
    const {kind,size,seed}=book.space;
    return ["space,size,seed,field,measure,cell,event,threshold,limit,tick,A,B,B_minus_A,hit",
      ...rows.map(r=>[kind,size,seed,o.field,o.metric,o.metric==="cell"?o.cell:"",o.until,
        ["finish","reverse"].includes(o.until)?"":o.threshold,o.steps,r.tick,r.a,r.b,r.gap,Number(r.hit)].join(","))
    ].join("\r\n")+"\r\n";
  }
  /** @typedef {Parameters<typeof W.prepare>[1]} Sweep */
  /** @typedef {{mode:"watch",options:Options}|{mode:"sweep",options:Sweep}} Study */
  /** @param {Book} book @param {Study} study @returns {Study} */
  function settings(book,study){
    if(study.mode==="watch"){
      const {field,metric,cell,steps,until,threshold}=study.options;
      const options={field,metric,cell,steps,until,threshold};
      validate(book,options);
      return {mode:"watch",options};
    }
    if(study.mode!=="sweep")throw new Error("Mode");
    const {x,y,fresh,seeds,field,metric,cell,steps}=W.prepare(book,study.options);
    if(cell<0)throw new Error("Cell");
    return {mode:"sweep",options:{x,y,seeds:fresh?[...seeds]:[],field,metric,cell,steps}};
  }
  /** @param {Book} book @param {Parameters<typeof WorldStudio.project>[1]} view
   * @param {Study} study @param {string} csv */
  function pack(book,view,study,csv){
    if(typeof csv!=="string"||!csv.length||csv.length>4000000)throw new Error("Reference");
    const source=WorldStudio.project(WorldStudio.snapshot(book),view,"","","custom");
    return {version:"occ-study-1",source,study:settings(book,study),csv};
  }
  /** @param {ReturnType<typeof pack>} data */
  function unpack(data){
    if(data.version!=="occ-study-1"||data.source.run.other!==null||
      data.source.run.track.steps.length||data.source.run.track.cursor!==0)throw new Error("Study");
    const {book,view}=WorldStudio.restore(data.source);
    const {study,csv}=pack(book,view,data.study,data.csv);
    return {book,view,study,csv};
  }
  /** @param {string} original @param {string} current */
  function compare(original,current){
    if(original===current)return 0;
    const a=original.split("\r\n"),b=current.split("\r\n");
    for(let i=0;i<Math.max(a.length,b.length);i++)if(a[i]!==b[i])return i+1;
    return 0;
  }
  return {events,run,replay,csv,pack,unpack,compare};
})();

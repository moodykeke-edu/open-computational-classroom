"use strict";

const WorldBrush=(()=>{
  const T=WorldTimeline,variables=[...T.variables,"d","noise"];
  const version="occ-brush-1";
  /** @typedef {ReturnType<typeof T.make>} Book */
  /** @typedef {typeof WorldHabitat.fields[number]} Field */
  /** @typedef {"a"|"b"} Side */
  /** @typedef {{key:Field,target:Side|"both",scope:"all"|"radius"|"connected",
   * id:number,radius:number,mask:string,formula:string}} Options */
  /** @typedef {{ids:number[],values:number[],before:number,after:number,changed:number,clipped:number}} Result */

  /** @param {unknown} input @returns {Options} */
  function options(input){
    const keys=["key","target","scope","id","radius","mask","formula"];
    if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).length!==keys.length||
      !keys.every(k=>Object.hasOwn(input,k)))throw new TypeError("Brush settings");
    const {key,target,scope,id,radius,mask,formula}=/** @type {Options} */(input);
    if(!WorldHabitat.fields.includes(key)||!["a","b","both"].includes(target)||
      !["all","radius","connected"].includes(scope))throw new TypeError("Brush mode");
    if(!Number.isSafeInteger(id)||id<0||!Number.isSafeInteger(radius)||radius<0)throw new RangeError("Brush range");
    return {key,target,scope,id,radius,mask,formula};
  }
  /** @param {unknown} input */
  function checked(input){
    const brush=options(input);
    occCoordinates.field(brush.mask,variables);
    occCoordinates.field(brush.formula,variables);
    return brush;
  }
  /** @param {unknown} input */
  function pack(input){return {version,...checked(input)};}
  /** @param {unknown} input */
  function unpack(input){
    if(!input||typeof input!=="object"||Array.isArray(input)||!("version" in input))
      throw new Error("Brush version");
    const {version:format,...brush}=input;
    if(format!==version)throw new Error("Brush version");
    return checked(brush);
  }
  /** @param {Book} book @param {Field} key */
  function reader(book,key){
    const {space}=book,frame=T.now(book);
    const random=WorldGrid.random(space.seed^0x72bc4d3f);
    const noise=space.cells.map(()=>random());
    /** @param {Side} side @param {number} id @param {number} d */
    return (side,id,d)=>{
      const cell=T.sample(space,frame[side],side==="a"?frame.alpha:frame.beta,key,id);
      cell.noise=noise[id];
      cell.d=d;
      return cell;
    };
  }
  /** @param {Book} book @param {{key:Field,id:number}} brush @param {Side} side */
  function sample(book,{key,id},side){
    if(!Number.isSafeInteger(id)||!book.space.cells[id]||!WorldHabitat.fields.includes(key)||
      (side!=="a"&&side!=="b"))throw new Error("Brush probe");
    return reader(book,key)(side,id,0);
  }
  /** @param {Book} book @param {Options} input */
  function preview(book,input){
    const {key,target,scope,id,radius,mask,formula}=options(input);
    const {space}=book,count=space.cells.length,frame=T.now(book);
    if(radius>count||id>=count)throw new RangeError("Brush range");
    const match=occCoordinates.field(mask,variables),value=occCoordinates.field(formula,variables);
    const read=reader(book,key),distances=new Int32Array(count);
    // Keep d independent of mask boundaries, including holes in a connected region.
    const cells=T.area(space,id,scope==="radius"?radius:count,(i,d)=>{distances[i]=d;return true;});
    /** @param {Side} side @returns {Result|null} */
    function calculate(side){
      if(target!=="both"&&target!==side)return null;
      const values=frame[side][key].slice();
      let before=0,after=0,changed=0,clipped=0;
      /** @param {number} i */
      function select(i){
        const cell=read(side,i,distances[i]),yes=match(cell);
        if(!Number.isFinite(yes))throw new RangeError("Mask "+side+" "+i);
        if(!yes)return false;
        const raw=value(cell);
        if(!Number.isFinite(raw))throw new RangeError("Formula "+side+" "+i);
        const next=Math.min(1,Math.max(0,raw));
        if(raw!==next)clipped++;
        if(next!==values[i])changed++;
        before+=values[i];
        after+=next;
        values[i]=next;
        return true;
      }
      const ids=scope==="connected"?T.area(space,id,count,select):cells.filter(select);
      const divisor=ids.length||1;
      return {ids,values,before:before/divisor,after:after/divisor,changed,clipped};
    }
    return {a:calculate("a"),b:calculate("b")};
  }
  /** @param {Book} book @param {Options} input */
  function apply(book,input){
    const result=preview(book,input),{key}=input;
    const frame=T.now(book);
    /** @param {Side} side @returns {[number,number][]} */
    function updates(side){
      const part=result[side];
      if(!part)return [];
      return part.ids.filter(i=>part.values[i]!==frame[side][key][i]).map(i=>[i,part.values[i]]);
    }
    const a=updates("a"),b=updates("b");
    if(a.length||b.length)T.edit(book,{type:"patch",key,a,b});
    return result;
  }
  return {variables,sample,preview,apply,pack,unpack};
})();

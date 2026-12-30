"use strict";

function createOccCoordinates(){
  /** @typedef {Record<string,number>} Cell */
  /** @typedef {(cell:Cell)=>number} Read */
  /** @typedef {(a:number,b:number)=>number} Operation */
  /** @typedef {{id:number,op:string,args:(number|null)[],value?:number}} Node */
  /** @typedef {{nodes:Node[],root:number}} Graph */
  /** @type {Map<string,Read>} */
  const variables=new Map([
    ["x",c=>c.x],["y",c=>c.y],["t",c=>c.t],["n",c=>c.n],["alive",c=>c.alive],["env",c=>c.env]
  ]);
  const extra=new Set(["z","height","water","light","heat","food","toxin","grass","grazer","wolf",
    "rain","sun","wind","diffusion","migration","hunt","symbiosis","d","noise",
    "u","v","w","s","nu","nv","nw","lapU","lapV","wx","wy","feed","kill","rate"]);
  for(const key of extra)variables.set(key,c=>c[key]);
  /** @type {Map<string,(a:number)=>number>} */
  const functions=new Map([
    ["abs",Math.abs],["sin",Math.sin],["cos",Math.cos],["sqrt",Math.sqrt],["floor",Math.floor]
  ]);
  /** @type {Map<string,Operation>} */
  const sums=new Map([["+",(a,b)=>a+b],["-",(a,b)=>a-b]]);
  /** @type {Map<string,Operation>} */
  const products=new Map([["*",(a,b)=>a*b],["/",(a,b)=>a/b],["%",(a,b)=>a%b]]);
  /** @type {Map<string,(a:number,b:number)=>boolean>} */
  const comparisons=new Map([
    ["=",(a,b)=>a===b],["!=",(a,b)=>a!==b],
    ["<",(a,b)=>a<b],[">",(a,b)=>a>b],["<=",(a,b)=>a<=b],[">=",(a,b)=>a>=b]
  ]);
  const aliases=new Map([["==","="],["≤","<="],["≥",">="],["≠","!="],["×","*"],["÷","/"],["−","-"]]);
  const prefixes=new Map([["neg","-"],["pos","+"],["!","!"]]);

  /** @param {string} message @param {number} position @returns {never} */
  function fail(message,position){
    throw Object.assign(new SyntaxError(message),{position});
  }
  /** @param {string} op @returns {0|1|2} */
  function arity(op){
    if(op==="number"||variables.has(op))return 0;
    if(functions.has(op)||prefixes.has(op))return 1;
    if(sums.has(op)||products.has(op)||comparisons.has(op)||["^","min","max","&&","||"].includes(op))return 2;
    return fail("Unknown operation",0);
  }
  /** @param {string[]} ops @param {Read[]} inputs @returns {Read} */
  function compare(ops,inputs){
    const tests=ops.map(op=>{
      const test=comparisons.get(op);
      if(!test)fail("Unknown comparison",0);
      return test;
    });
    return cell=>{
      let a=inputs[0](cell);
      for(let i=0;i<tests.length;i++){
        const b=inputs[i+1](cell);
        if(!Number.isFinite(a)||!Number.isFinite(b))return NaN;
        if(!tests[i](a,b))return 0;
        a=b;
      }
      return 1;
    };
  }
  /** @param {string} name @param {Read[]} inputs @param {number} [value] @returns {Read} */
  function reader(name,inputs,value){
    if(value!==undefined)return ()=>value;
    const variable=variables.get(name);
    if(variable)return variable;
    const [left,right]=inputs;
    const fn=functions.get(name);
    if(fn)return cell=>fn(left(cell));
    if(prefixes.has(name))return cell=>{
      const a=left(cell);
      if(!Number.isFinite(a))return NaN;
      return name==="neg"?-a:name==="!"?Number(!a):a;
    };
    if(name==="&&"||name==="||"){
      const and=name==="&&";
      return cell=>{
        for(const read of inputs){
          const value=read(cell);
          if(!Number.isFinite(value))return NaN;
          if(Boolean(value)!==and)return Number(!and);
        }
        return Number(and);
      };
    }
    if(comparisons.has(name))return compare([name],inputs);
    const op=sums.get(name)??products.get(name)??(name==="min"?Math.min:name==="max"?Math.max:Math.pow);
    return cell=>{
      const a=left(cell),b=right(cell);
      return Number.isFinite(a)&&Number.isFinite(b)?op(a,b):NaN;
    };
  }
  /** @template T
   * @param {string} text @param {string[]|undefined} allowed
   * @param {(name:string,inputs:T[],value?:number)=>T} build
   * @param {(ops:string[],inputs:T[])=>T} chain */
  function parse(text,allowed,build,chain){
    if(typeof text!=="string")fail("Expected expression",0);
    if(text.length>512)fail("Expression too long",512);
    if(allowed!==undefined&&(!Array.isArray(allowed)||allowed.some(name=>typeof name!=="string")))
      fail("Expected variable names",0);
    const source=text.replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0));
    const pattern=/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|==|!=|<=|>=|&&|\|\||\S/g;
    const tokens=Array.from(source.matchAll(pattern),m=>({value:aliases.get(m[0])??m[0],position:m.index}));
    tokens.push({value:"",position:text.length});
    let i=0;
    const peek=()=>tokens[i].value;
    /** @param {string} value */
    function expect(value){
      if(peek()!==value)fail("Expected "+value,tokens[i].position);
      i++;
    }
    /** @param {number} depth @returns {T} */
    function atom(depth){
      const {value,position}=tokens[i++];
      if(depth>32)fail("Expression too deep",position);
      if(value==="("){
        const read=expression(depth+1);
        expect(")");
        return read;
      }
      if(value==="-"||value==="+"||value==="!"){
        return build(value==="-"?"neg":value==="+"?"pos":"!",[power(depth+1)]);
      }
      const variable=variables.get(value);
      if(variable){
        if(allowed?!allowed.includes(value):extra.has(value))fail("Variable not allowed",position);
        return build(value,[]);
      }
      const fn=functions.get(value);
      if(fn||value==="min"||value==="max"){
        expect("(");
        let read=expression(depth+1);
        if(!fn){
          do{
            expect(",");
            read=build(value,[read,expression(depth+1)]);
          }while(peek()===",");
        }
        expect(")");
        return fn?build(value,[read]):read;
      }
      const number=Number(value);
      if(!value||Number.isNaN(number))fail("Expected value",position);
      if(!Number.isFinite(number))fail("Invalid number",position);
      return build("number",[],number);
    }
    /** @param {number} depth @returns {T} */
    function power(depth){
      const left=atom(depth);
      if(peek()!=="^")return left;
      i++;
      return build("^",[left,power(depth+1)]);
    }
    /** @param {number} depth @param {boolean} [product] @returns {T} */
    function sum(depth,product=false){
      const ops=product?products:sums;
      const term=()=>product?power(depth):sum(depth,true);
      let left=term();
      while(ops.has(peek())){
        const name=tokens[i++].value;
        left=build(name,[left,term()]);
      }
      return left;
    }
    /** @param {number} depth @returns {T} */
    function comparison(depth){
      const left=sum(depth);
      if(!comparisons.has(peek()))return left;
      const ops=[],inputs=[left];
      while(comparisons.has(peek())){
        ops.push(tokens[i++].value);
        inputs.push(sum(depth));
      }
      return chain(ops,inputs);
    }
    /** @param {number} depth @param {boolean} [and] @returns {T} */
    function expression(depth,and=false){
      const term=()=>and?comparison(depth):expression(depth,true);
      const parts=[term()];
      while(peek()===(and?"&&":"||")){
        i++;
        parts.push(term());
      }
      return parts.length===1?parts[0]:build(and?"&&":"||",parts);
    }
    const read=expression(0);
    if(peek())fail("Unexpected token",tokens[i].position);
    return read;
  }
  /** @param {string} text @param {string[]} [allowed]
   * @returns {(x:number,y:number,t?:number,n?:number,alive?:boolean,env?:number)=>number} */
  function numeric(text,allowed){
    const read=field(text,allowed);
    return (x,y,t=0,n=0,alive=false,env=0)=>{
      const value=read({x,y,t,n,alive:Number(alive),env});
      return Number.isFinite(value)?value:NaN;
    };
  }
  /** @param {string} text @param {string[]} [allowed] */
  function field(text,allowed){
    return parse(text,allowed,reader,compare);
  }
  /** @param {string} text
   * @returns {(x:number,y:number,t?:number,n?:number,alive?:boolean,env?:number)=>boolean} */
  function compile(text){
    const read=numeric(text);
    return (x,y,t=0,n=0,alive=false,env=0)=>Boolean(read(x,y,t,n,alive,env));
  }
  /** @param {string} text @param {string[]} [allowed] @returns {Graph} */
  function graph(text,allowed){
    /** @type {Node[]} */
    const nodes=[];
    /** @type {Map<string,number>} */
    const inputs=new Map();
    /** @param {string} op @param {number[]} args @param {number} [value] @returns {number} */
    function add(op,args,value){
      const shared=inputs.get(op);
      if(shared!==undefined)return shared;
      if(args.length>2)return args.reduce((a,b)=>add(op,[a,b]));
      const id=nodes.length;
      nodes.push({id,op,args,...value!==undefined&&{value}});
      if(variables.has(op))inputs.set(op,id);
      return id;
    }
    const root=parse(text,allowed,add,(ops,args)=>{
      const tests=ops.map((op,i)=>add(op,[args[i],args[i+1]]));
      return tests.reduce((a,b)=>add("&&",[a,b]));
    });
    return {nodes,root};
  }

  /** @typedef {{text:string,op:string,rank:number,last?:number,tail?:string}} Fragment */
  /** @param {Node} node @param {Fragment[]} children @returns {Fragment} */
  function format({op,args,value},[left,right]){
    if(op==="number"){
      if(typeof value!=="number"||!Number.isFinite(value))fail("Invalid number",0);
      const text=Object.is(value,-0)?"-0":String(value);
      return {op,text,rank:text.startsWith("-")?6:8};
    }
    if(variables.has(op))return {op,text:op,rank:8};
    if(functions.has(op))return {op,text:op+"("+left.text+")",rank:8};
    if(op==="min"||op==="max"){
      const start=left.op===op?left.text.slice(0,-1):op+"("+left.text;
      return {op,text:start+","+right.text+")",rank:8};
    }
    /** @param {Fragment} part @param {number} min */
    const wrap=(part,min)=>part.rank<min?"("+part.text+")":part.text;
    const prefix=prefixes.get(op);
    if(prefix)return {op,text:prefix+wrap(left,6),rank:6};
    if(op==="^")return {op,text:wrap(left,8)+"^"+wrap(right,6),rank:7};
    if(comparisons.has(op)){
      const tail=op+wrap(right,4);
      return {op,text:wrap(left,4)+tail,rank:3,last:args[1]??undefined,tail};
    }
    if(op==="&&"||op==="||"){
      const rank=op==="&&"?2:1;
      return {op,text:wrap(left,rank)+op+wrap(right,rank),rank};
    }
    const rank=sums.has(op)?4:5;
    return {op,text:wrap(left,rank)+op+wrap(right,rank+1),rank};
  }
  /** @param {Graph} data @param {string[]|undefined} allowed
   * @param {{cell:Cell,values:Map<number,number>}} [probe] */
  function render(data,allowed,probe){
    if(!data||!Array.isArray(data.nodes))fail("Invalid graph",0);
    /** @type {Map<number,Node>} */
    const index=new Map();
    for(const node of data.nodes){
      if(!node||!Number.isSafeInteger(node.id)||node.id<0||index.has(node.id))fail("Invalid node ID",0);
      index.set(node.id,node);
    }
    /** @type {Map<number,Fragment>} */
    const memo=new Map();
    const path=new Set();
    /** @param {number|null} id @returns {Fragment} */
    function visit(id){
      if(id===null)fail("Missing input",0);
      const saved=memo.get(id);
      if(saved)return saved;
      const node=index.get(id);
      if(!node)fail("Missing node",0);
      if(path.has(id))fail("Cycle",0);
      if(path.size>=512)fail("Expression too long",512);
      const {op,args}=node;
      if(!Array.isArray(args)||args.length!==arity(op))fail("Wrong input count",0);
      path.add(id);
      const children=Array.from(args,visit);
      path.delete(id);
      const [left,right]=children;
      const cmp=op==="&&"&&right.tail&&args[1]!==null?index.get(args[1]):undefined;
      // Recover a comparison chain without duplicating its shared middle terms.
      const part=cmp&&left.last===cmp.args[0]?
        {op,text:left.text+right.tail,rank:3,last:right.last}:format(node,children);
      if(part.text.length>512)fail("Expression too long",512);
      if(probe){
        const reads=args.map(child=>{
          const v=probe.values.get(child??-1);
          if(v===undefined)fail("Missing input",0);
          return ()=>v;
        });
        const value=reader(op,reads,op==="number"?node.value:undefined)(probe.cell);
        probe.values.set(id,Number.isFinite(value)?value:NaN);
      }
      memo.set(id,part);
      return part;
    }
    const text=visit(data.root).text;
    numeric(text,allowed);
    return text;
  }
  /** @param {Graph} data @param {string[]} [allowed] */
  function formula(data,allowed){
    return render(data,allowed);
  }
  /** @param {Graph} data @param {{x:number,y:number,t:number,n:number,alive:boolean,env:number}} cell
   * @param {string[]} [allowed] */
  function trace(data,cell,allowed){
    /** @type {Map<number,number>} */
    const values=new Map();
    render(data,allowed,{cell:{...cell,alive:Number(cell.alive)},values});
    return values;
  }
  /** @param {string} text @param {string[]} [allowed] @param {(name:string)=>string} [mapVar] @returns {string} */
  function glsl(text,allowed,mapVar=name=>"v_"+name){
    const data=graph(text,allowed);
    /** @type {Map<number,Node>} */
    const byId=new Map(data.nodes.map(n=>[n.id,n]));
    /** @param {number|null} id @returns {string} */
    function emit(id){
      if(id===null)fail("Missing input",0);
      const node=byId.get(id);
      if(!node)fail("Missing node",0);
      const {op,args,value}=node;
      if(op==="number"){
        const n=Object.is(value,-0)?0:/** @type {number} */(value);
        const s=String(n);
        return /[.eE]/.test(s)?s:s+".0";
      }
      if(!args.length)return mapVar(op);
      const c=args.map(emit);
      if(op==="neg")return "(-("+c[0]+"))";
      if(op==="pos")return "(+("+c[0]+"))";
      if(op==="!")return "(("+c[0]+")==0.0?1.0:0.0)";
      if(op==="sqrt")return "occ_sqrt("+c[0]+")";
      if(functions.has(op))return op+"("+c[0]+")";
      if(op==="min"||op==="max")return op+"("+c[0]+","+c[1]+")";
      if(op==="^")return "occPow("+c[0]+","+c[1]+")";
      if(op==="/")return "occDiv("+c[0]+","+c[1]+")";
      if(op==="%")return "("+c[0]+"-"+c[1]+"*trunc(occDiv("+c[0]+","+c[1]+")))";
      if(sums.has(op)||op==="*")return "("+c[0]+op+c[1]+")";
      if(comparisons.has(op)){
        const sym=op==="="?"==":op;
        return "(("+c[0]+sym+c[1]+")?1.0:0.0)";
      }
      if(op==="&&")return "((("+c[0]+")!=0.0&&("+c[1]+")!=0.0)?1.0:0.0)";
      if(op==="||")return "((("+c[0]+")!=0.0||("+c[1]+")!=0.0)?1.0:0.0)";
      return fail("Unsupported operation",0);
    }
    return emit(data.root);
  }
  const glslHelpers=`bool occInvalid=false;
float occFault(){occInvalid=true;return uintBitsToFloat(0x7fc00000u);}
float occDiv(float a,float b){return b==0.0?occFault():a/b;}
float occ_sqrt(float a){return a<0.0?occFault():sqrt(a);}
float occPow(float a,float b){
  if((a<0.0&&b!=trunc(b))||(a==0.0&&b<0.0))return occFault();
  if(b==0.0)return 1.0;
  float p=pow(abs(a),b);
  return a<0.0&&mod(abs(b),2.0)==1.0?-p:p;
}`;
  return {compile,numeric,field,arity,graph,formula,trace,glsl,glslHelpers};
}
const occCoordinates=createOccCoordinates();
if(typeof window!=="undefined")Object.assign(window,{occCoordinates});

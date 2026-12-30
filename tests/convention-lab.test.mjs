import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const source=["world-grid.js","convention.js","convention-lab.js"].map(file=>
  readFileSync(new URL("../"+file,import.meta.url),"utf8")).join("\n");
const {lab,defaults}=runInNewContext(source+"\n({lab:conventionLab,defaults:occConvention.initial()})");
const state=options=>({generation:options.generations,mode:"swap",prediction:"<test>",revision:"再试一次",
  study:lab.study(options,true)});

test("recompute every pair, frozen controls and scan before restoring a convention file",()=>{
  const value=lab.pack(state(defaults));
  const clone=()=>JSON.parse(JSON.stringify(value));
  const reordered=Object.fromEntries(Object.entries(clone()).reverse());
  assert.deepEqual(lab.pack(lab.restore(reordered)),value);
  const restored=lab.restore(clone());
  assert.equal(restored.values.seed,"42");
  assert.equal(restored.study.scan.length,16);
  assert.equal(restored.study.scan[0].swap,0);
  assert.equal(restored.study.scan[13].swap,1);
  for(const edit of [
    d=>d.expected.history[1].mean+=.01,d=>d.expected.other.read[2]=42,
    d=>d.expected.cut=0,d=>d.expected.swap=1,d=>d.expected.swapMean+=.1,d=>d.expected.scan[0].swap=1,
    d=>d.expected.history[0].send.reverse(),d=>d.expected.scan.pop(),d=>d.options.cost=31,
    d=>d.expected.history.pop(),d=>d.generation=0,d=>d.mode="other",d=>d.extra=1,
    d=>d.prediction="a".repeat(601),d=>d.options.generations=100000,d=>d.version="unknown"]){
    const bad=clone();edit(bad);
    assert.notDeepEqual(bad,clone());
    assert.throws(()=>lab.restore(bad));
  }
});

test("full 128 generations, notes and scan fit the file limit and export a clean numeric table",()=>{
  const options={...defaults,generations:128,noise:13,seed:0xffffffff};
  const data={...state(options),prediction:"新".repeat(600),revision:"\u0000".repeat(600)};
  const report=JSON.stringify(lab.pack(data));
  assert.ok(Buffer.byteLength(report)<131072);
  const restored=lab.restore(JSON.parse(report));
  assert.equal(restored.study.otherSeed,0);
  const rows=lab.csv(data.study).trim().split("\r\n").map(r=>r.split(","));
  assert.equal(rows.length,1+4*129);
  assert.ok(rows.every(r=>r.length===rows[0].length));
  assert.ok(rows.slice(1).flat().every(c=>/^[\d.]*$/.test(c)));
  assert.equal(rows[1][15],"");
  assert.equal(Number(rows.at(-1)[14]),restored.study.swap);
  assert.equal(Number(rows.at(-1)[15]),0);
});

test("unswept history and a selected intermediate generation round trip with zero charge",()=>{
  const values=Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,String(v)]));
  assert.deepEqual(lab.parse(values),defaults);
  for(const v of [""," ","1e2","0.2","-3","4294967296"])assert.throws(()=>lab.parse({...values,seed:v}));
  const file=lab.pack({study:lab.study(defaults,false),mode:"pair",generation:2,prediction:"",revision:""});
  assert.equal(lab.restore(file).generation,2);
  assert.equal(file.expected.scan.length,0);
});

test("rebuilding a translated seed table preserves unrun or invalid settings until explicit retry",()=>{
  const controls=new Map();
  const host={content:{},say:a=>a,document:{getElementById:id=>controls.get(id)}};
  const view=runInNewContext(source+"\nconventionLab",host);
  const node=()=>({setAttribute(k,v){this[k]=v;},scrollIntoView(){},querySelectorAll:()=>[]});
  const get=k=>controls.get("cv-"+k);
  let seed;
  function rebuild(){
    controls.clear();
    for(const id of ["time","origin","flow","key","pair","cut","swap","result","timeline","generation",
      "seed","generations","noise","symbols","cost","prediction","revision","run","reset","scan",
      "msg","chart","save","load","file","file-msg","grid","csv"])controls.set("cv-"+id,node());
    Object.defineProperty(get("grid"),"innerHTML",{set(html){
      seed=html?{...node(),dataset:{seed:"0"}}:null;
    }});
    get("grid").querySelectorAll=()=>seed?[seed]:[];
    view.show();
  }
  rebuild();get("run").onclick();get("scan").onclick();
  for(const value of ["5","35"]){
    get("cost").value=value;get("cost").oninput();
    host.say=(_,b)=>b;rebuild();
    assert.equal(seed.disabled,true);
    seed.onclick();
    assert.equal(get("cost").value,value);
    assert.equal(get("save").disabled,true);
    assert.equal(get("run").disabled,value==="35");
  }
  get("cost").value="0";get("cost").oninput();
  assert.equal(seed.disabled,false);
  seed.onclick();
  assert.equal(get("seed").value,"0");
  assert.match(get("result").innerHTML,/Expected hits 0%/);
});

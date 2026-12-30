import assert from 'node:assert/strict';
import {resolveObjectURL} from 'node:buffer';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext, Script, runInContext} from 'node:vm';
import {Worker as Thread} from 'node:worker_threads';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const html=read('tidal-duel.html');
const scripts=[...html.matchAll(/<script src="(tidal-[\w-]+\.js)"><\/script>/g)]
  .map(([,filename])=>new Script(read(filename),{filename}));

function board(hash=''){
  const ids=Object.fromEntries([...html.matchAll(/\bid="([\w-]+)"/g)].map(([,id])=>[id,{innerHTML:'',replaceChildren(){this.innerHTML='';}}]));
  const events={}, labels=[], workers=[];
  const noop=()=>{}, gradient=()=>({addColorStop:noop});
  const paint={createLinearGradient:gradient,createRadialGradient:gradient,fillText:value=>labels.push(value)};
  for(const k of 'arc beginPath clearRect closePath drawImage fill fillRect lineTo moveTo restore roundRect save scale setLineDash setTransform stroke translate'.split(' '))paint[k]=noop;
  const document={
    documentElement:{}, createElement:()=>({getContext:()=>paint}),
    getElementById:id=>ids[id],querySelector:()=>null,
    addEventListener:(name,fn)=>events[name]=fn
  };
  Object.assign(ids.sea,{ownerDocument:document,getContext:()=>paint,setAttribute:noop});
  Object.assign(ids.modal,{classList:{toggle:noop},showModal(){this.open=true;},close(){this.open=false;}});
  class Worker {
    constructor(url){this.blob=resolveObjectURL(url);}
    postMessage(input){this.data=structuredClone(input);workers.push(this);}
    terminate(){this.stopped=true;}
  }
  const context=createContext({document,window:{addEventListener:noop},location:{hash,search:''},
    matchMedia:()=>({matches:true}),URLSearchParams,URL,Blob,Worker});
  for(const script of scripts)script.runInContext(context);
  const click=go=>{
    const regions=ids.modal.open?[ids.accept,ids.help]:Object.values(ids).filter(n=>n!==ids.accept&&n!==ids.help);
    const tag=new RegExp('<button [^>]*data-go="'+go+'"[^>]*>');
    assert.ok(regions.some(n=>{const found=tag.exec(n.innerHTML);return found&&!found[0].includes('disabled');}),go);
    events.click({target:{closest:()=>({dataset:{go}})}});
  };
  return {ids,labels,workers,click,...runInContext('({Workshop,Tide})',context)};
}

test('classic scripts draw both languages and launch the actual adviser source with public state only',async()=>{
  assert.doesNotMatch(html,/\b(?:src|href)=["'](?:https?:|\/\/|[a-z]:[\\/])/i);
  const {ids,labels,workers,click,Tide}=board();
  assert.ok(labels.includes('北线'));
  click('lang');
  assert.ok(labels.includes('North'));
  click('fleet-0');click('pick-1');click('solve');
  const [worker]=workers;
  assert.deepEqual(worker.data,{state:structuredClone(Tide.initial()),side:0,count:256,full:true});
  const source=await worker.blob.text();
  const bridge='const {parentPort,workerData}=require("node:worker_threads");globalThis.postMessage=m=>parentPort.postMessage(m);';
  const thread=new Thread(bridge+'\n'+source+'\nonmessage({data:workerData});',{eval:true,workerData:worker.data});
  try{
    const [data]=await once(thread,'message');
    assert.equal(data.pairs,396900);
    assert.ok(Number.isFinite(data.lower)&&Number.isFinite(data.upper)&&data.lower<=data.upper);
    assert.ok(Tide.legal(Tide.initial(),0).some(a=>JSON.stringify(a)===JSON.stringify(data.action)));
    worker.onmessage({data});
    assert.ok(worker.stopped);
    assert.match(ids.panel.innerHTML,/Credits\s+6 \/ 8/);
    click('apply');
  }finally{await thread.terminate();}
});

test('review recomputes results, copies orders and rejects malformed predictions before replacing a live board',async()=>{
  const {Workshop,ids,click}=board();
  const moves=Workshop.trial(true).moves;
  const data={format:'occ-tide-1',moves,score:[999,0],predictions:moves.map(()=>[0,null])};
  const {w,records}=Workshop.review(data);
  assert.deepEqual([...w.score],[42,23]);
  data.predictions[0][0]=2;
  assert.equal(records[0].picks[0],0);
  const old=Workshop.review({format:data.format,moves});
  assert.deepEqual([...old.records[0].picks],[null,null]);
  assert.throws(()=>Workshop.review({...data,predictions:[]}));
  for(const bad of [[0],[null,3],['0',1],[1,false],[0,0,0],null]){
    data.predictions[0]=bad;
    assert.throws(()=>Workshop.review(data));
  }
  data.predictions[0]=[2,null];
  moves[0][0].ships[0]=100;
  assert.equal(records[0].a.ships[0],4);
  assert.throws(()=>Workshop.review(data));
  click('fleet-0');
  const before=ids.panel.innerHTML;
  const text=JSON.stringify(data);
  await ids.open.onchange({target:{files:[{size:text.length,text:async()=>text}]}});
  assert.match(ids.notice.textContent,/原比赛已保留/);
  assert.equal(ids.panel.innerHTML,before);
  assert.ok(!ids.modal.open);
});

test('co-op separates duties, then a league clears plans at handoff and advances once per match',()=>{
  const {ids,click}=board('#coop');
  assert.match(ids.panel.innerHTML,/data-go="shift-lights-0-0"[^>]*disabled/);
  click('fleet-1');click('lock');click('close');
  assert.match(ids.panel.innerHTML,/data-go="shift-ships-0-0"[^>]*disabled/);
  click('revise');click('league');
  assert.match(ids.help.innerHTML,/id="teamCount"/);
  ids.teamCount={value:'3'};
  click('create');click('join');
  assert.match(ids.brief.innerHTML,/第 1 场/);
  for(let i=0;i<5;i++){
    if(i)click('next');
    click('pick-0');click('lock');
    assert.equal(ids.panel.innerHTML,'');
    assert.equal(ids.watch.innerHTML,'');
    click('accept');click('lock');
    assert.match(ids.watch.innerHTML,/预测命中/);
  }
  click('league');
  assert.match(ids.help.innerHTML,/第 2 场/);
  assert.equal(ids.help.innerHTML.match(/data-go="fixture-/g).length,1);
  click('fixture-0');click('confirmLoad');click('league');click('join');
  assert.match(ids.brief.innerHTML,/第 2 场/);
  assert.match(ids.teams.innerHTML,/第 1 轮/);
  assert.equal(ids.teams.innerHTML.match(/ϟ 8/g).length,2);
  assert.doesNotMatch(ids.watch.innerHTML,/预测命中/);
});

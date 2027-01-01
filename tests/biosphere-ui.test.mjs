import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext,runInContext} from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
function lab(search=''){
  const elements=new Map(),frames=new Map(),timers=new Map(),noop=()=>{};
  let serial=0;
  function element(){
    return {
      value:'',dataset:{},style:{},children:[],classList:{toggle:noop},
      set id(id){elements.set(id,this);this.key=id;},get id(){return this.key;},
      get valueAsNumber(){return Number(this.value);},
      get firstChild(){return this.children[0];},get lastChild(){return this.children.at(-1);},
      set innerHTML(html){this.children=Array.from(html.matchAll(/<[a-z]+>/g),element);},
      setAttribute:noop,toggleAttribute:noop,addEventListener:noop,getContext:()=>null,
      getBoundingClientRect:()=>({width:0,height:0}),
      append(...items){
        for(const item of items)if(typeof item==='object')item.parentElement=this;
        this.children.push(...items);
      },
      add(item){this.append(item);},
      replaceChildren(...items){this.children=[];this.append(...items);},
      showModal(){this.open=true;},close(){this.open=false;this.onclose();},
      querySelector:key=>key.startsWith('#')?elements.get(key.slice(1)):null,querySelectorAll:()=>[]
    };
  }
  function $(id){
    if(!elements.has(id))element().id=id;
    return elements.get(id);
  }
  const ctx=createContext({
    URL,URLSearchParams,structuredClone,location:{hash:'',search,href:'about:blank'},
    history:{replaceState:noop},addEventListener:noop,performance,ResizeObserver:class{observe(){}},
    requestAnimationFrame(fn){frames.set(++serial,fn);return serial;},
    cancelAnimationFrame:id=>frames.delete(id),
    setTimeout(fn,delay){timers.set(++serial,{fn,delay});return serial;},clearTimeout:id=>timers.delete(id),
    Option:class{constructor(label,value){this.value=value;}},
    document:{documentElement:{},getElementById:$,createElement:element,addEventListener:noop,
      currentScript:{dataset:{}},readyState:'loading'}
  });
  ctx.window=ctx;
  for(const [,file] of read('biosphere.html').matchAll(/<script src="([^"]+)"/g))
    runInContext(read(file),ctx,{filename:file});
  const draw=()=>{
    for(const [id,fn] of [...frames])if(frames.delete(id))fn(performance.now());
  };
  draw();
  const drop=text=>$('app').ondrop({preventDefault:noop,dataTransfer:{files:[{size:100,text}]}});
  return {$,frames,timers,drop,draw,session:ctx.occSession,sample:ctx.occIdeaSample};
}

function choose($,key,value){
  const control=$('growth-'+key);
  control.value=value;control.onchange();
}

test('the resource trial needs a prediction and replays identical starting cells with one changed rule',()=>{
  const {$,session,sample,draw}=lab('?inquiry=1');
  const initial=session.capture();
  assert.equal($('growth-inquiry').open,true);
  assert.equal($('growth-run').disabled,true);
  assert.equal($('growth-result').textContent,'');
  $('growth-run').onclick();
  $('next').onclick();
  assert.match($('status').textContent,/先预测/);
  assert.deepEqual(session.capture(),initial);
  choose($,'predict','b');
  assert.equal($('growth-run').disabled,false);
  $('growth-run').onclick();
  const project=session.capture(),{a,b,alpha,beta,cursor,steps}=project.run.track;
  assert.deepEqual(a,b);
  assert.ok(a.grass.every(v=>v===.2));
  assert.deepEqual(a.water.slice(0,9),[.1,.1,.1,.5,.5,.5,.9,.9,.9]);
  assert.deepEqual(a.light,a.water.slice().reverse());
  assert.deepEqual({...alpha,rules:{...alpha.rules,grass:beta.rules.grass}},beta);
  assert.match(alpha.rules.grass,/\(water \+ light\) \/ 2/);
  assert.match(beta.rules.grass,/min\(water, light\)/);
  assert.equal(cursor,12);assert.equal(steps.length,12);
  assert.equal(project.view.side,'both');
  assert.match(project.note,/预测 · B 更高/);
  assert.match($('growth-result').textContent,/49\.1%.*22\.1%\n.*-27\.00/);
  const cells=structuredClone(sample().rows);
  assert.deepEqual(cells.map(row=>row.slice(0,2)),[[.1,.9],[.1,.9]]);
  assert.ok(cells[0][2]>.49&&cells[1][2]<.09);
  $('time').value=1;$('time').oninput();draw();
  assert.deepEqual(Array.from(sample().rows,r=>r[2].toFixed(4)),['0.2240','0.1856']);
  $('undo').onclick();assert.deepEqual(session.capture(),initial);
  $('redo').onclick();assert.equal(session.capture().run.track.cursor,1);
  const guest=lab();
  guest.session.restore(JSON.parse(JSON.stringify(project)));
  assert.deepEqual(guest.session.capture(),project);
  assert.deepEqual(structuredClone(guest.sample().rows),cells);
});

test('resource availability can remove or reverse the gap and the full B rule stays editable',()=>{
  const {$,session}=lab('?inquiry=1&lang=en');
  choose($,'predict','a');
  choose($,'map','even');
  assert.equal($('growth-run').disabled,true);
  choose($,'predict','tie');$('growth-run').onclick();
  const even=session.capture();
  assert.match($('growth-result').textContent,/49\.1%.*49\.1%\n.*0\.00 pp/);
  choose($,'map','split');choose($,'rule','max');
  assert.equal($('growth-result').textContent,'');
  choose($,'predict','b');$('growth-run').onclick();
  assert.match($('growth-result').textContent,/49\.1%.*67\.7%/);
  $('lang').onclick();
  assert.match($('growth-result').textContent,/B 更高/);
  $('growth-edit').onclick();
  assert.equal($('code').hidden,false);
  assert.equal($('target').value,'grass');
  assert.match($('formula').value,/max\(water, light\)/);
  $('undo').onclick();
  assert.deepEqual(session.capture(),even);
  assert.equal($('growth-map').value,'even');
  assert.equal($('growth-predict').value,'tie');
});

test('custom scores use only water and light, reject bad values without replacing a live project and respect existing links',()=>{
  const {$,session}=lab('?inquiry=1&case=spill&panel=rules');
  const before=session.capture(),undo=$('undo').disabled;
  assert.equal(before.lesson,'spill');assert.equal($('code').hidden,false);
  for(const source of ['1 / (light - 0.1)','grass','water +','1.01','-water']){
    $('growth-mix').value=source;$('growth-mix').oninput();
    choose($,'predict','a');$('growth-run').onclick();
    assert.ok($('growth-result').textContent);
    assert.deepEqual(session.capture(),before);
    assert.equal($('undo').disabled,undo);
  }
  $('growth-mix').value='water * light';$('growth-mix').oninput();
  choose($,'predict','a');$('lang').onclick();
  assert.equal($('growth-rule').value,'custom');
  assert.equal($('growth-mix').value,'water * light');
  const translated=session.capture();
  $('growth-run').onclick();
  assert.match(session.capture().run.track.beta.rules.grass,/water \* light/);
  $('undo').onclick();assert.deepEqual(session.capture(),translated);
});

test('translation preserves the active biosphere run, rotation, tools and unsubmitted settings',()=>{
  const {$,session,frames,timers}=lab();
  $('pan').onclick();$('spin').onclick();$('run').onclick();
  $('seed').value='777';$('size').value='13';$('kind').value='square';
  $('formula').value='env + 0.1';$('formula').oninput();
  $('curve').value='x*x';$('curve').oninput();
  const before=session.capture(),[run]=timers.keys(),[spin]=frames.keys();
  $('lang').onclick();
  assert.match($('run').textContent,/Pause/);
  assert.equal($('spin').textContent,'Stop rotation');
  assert.ok(timers.has(run)&&frames.has(spin));
  assert.equal($('stage').dataset.tool,'pan');
  assert.deepEqual(['seed','size','kind','formula','curve'].map(id=>$(id).value),
    ['777','13','square','env + 0.1','x*x']);
  assert.deepEqual(session.capture().run,before.run);
  $('lang').onclick();$('run').onclick();$('spin').onclick();
  assert.ok(!timers.has(run)&&!frames.has(spin));
  $('paint').onclick();$('lang').onclick();
  assert.equal($('stage').dataset.tool,'paint');
  assert.equal($('brush').hidden,false);
});

test('research pause owns no pending frame, repeated resume queues once and cancel retires the job',()=>{
  const {$,frames,session}=lab(),before=session.capture();
  $('research').onclick();
  const [stale]=frames.values();
  assert.equal(frames.size,1);
  for(let i=0;i<3;i++){
    $('r-pause').onclick();
    assert.equal(frames.size,0);
    $('r-pause').onclick();
    assert.equal(frames.size,1);
  }
  stale();
  assert.equal(frames.size,1);
  $('r-cancel').onclick();
  assert.equal(frames.size,0);
  assert.equal($('r-pause').hidden,true);
  $('r-observe').onclick();
  assert.equal(frames.size,1);
  $('r-close').onclick();
  assert.equal(frames.size,0);
  assert.deepEqual(session.capture(),before);
});

test('only the newest biosphere import can replace the project or report an error',async()=>{
  const {$,drop,session}=lab();
  const file=name=>JSON.stringify({...session.capture(),name});
  const a=Promise.withResolvers(),bad=Promise.withResolvers();
  drop(()=>a.promise);drop(()=>bad.promise);drop(async()=>file('B'));
  await new Promise(setImmediate);
  assert.equal(session.capture().name,'B');
  const success=$('status').textContent;
  a.resolve(file('A'));bad.reject(new Error('old read'));
  await new Promise(setImmediate);
  assert.equal(session.capture().name,'B');
  assert.equal($('status').textContent,success);
  $('undo').onclick();
  assert.notEqual(session.capture().name,'B');
});

test('invalid files preserve active playback and a new user command supersedes a pending read',async()=>{
  const {$,drop,session,timers,frames}=lab();
  $('run').onclick();$('spin').onclick();
  const [timer]=timers.keys(),[spin]=frames.keys(),before=session.capture();
  drop(async()=>'{"version":"wrong"}');
  await new Promise(setImmediate);
  assert.ok(timers.has(timer)&&frames.has(spin));
  assert.deepEqual(session.capture(),before);
  const delayed=Promise.withResolvers();
  drop(()=>delayed.promise);$('next').onclick();
  delayed.resolve(JSON.stringify({...before,name:'stale'}));
  await new Promise(setImmediate);
  assert.equal(session.capture().run.track.cursor,1);
  assert.equal(session.capture().name,before.name);
  const again=Promise.withResolvers();
  drop(()=>again.promise);$('run').onclick();
  again.resolve(JSON.stringify(before));
  await new Promise(setImmediate);
  assert.equal(session.capture().run.track.cursor,1);
  assert.match($('run').textContent,/暂停/);
});

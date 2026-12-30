import assert from 'node:assert/strict';
import {webcrypto as crypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext, runInContext, runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../editor-runner.js', import.meta.url), 'utf8');

// Supply inert DOM nodes directly. Browser parsing and sandbox enforcement are
// checked in the browser, not emulated by this small test fixture.
function element(tag, attrs = {}, children = []) {
  return {
    localName: tag, nodeType: 1, namespaceURI: 'http://www.w3.org/1999/xhtml',
    childNodes: children, attrs, style: {}, textContent: '',
    getAttribute(key) { return this.attrs[key] ?? null; },
    setAttribute(key, value) { this.attrs[key] = value; },
    append(...nodes) {
      for (const node of nodes) {
        if (typeof node !== 'string') node.parent = this;
        this.childNodes.push(node);
      }
    },
    remove() {
      if (this.parent) this.parent.childNodes = this.parent.childNodes.filter(n => n !== this);
    },
    replaceChildren(...nodes) { this.childNodes = []; this.append(...nodes); }
  };
}
const text = data => ({nodeType: 3, data});
function clock() {
  const pending = new Map();
  return {
    pending,
    setTimeout(fn, ms) { pending.set(ms, fn); return ms; },
    clearTimeout(id) { pending.delete(id); }
  };
}
function channel() {
  const make = () => ({close() { this.closed = true; }});
  const port1 = make(), port2 = make();
  port1.postMessage = data => { if (!port1.closed) port2.onmessage?.({data}); };
  port2.postMessage = data => { if (!port2.closed) port1.onmessage?.({data}); };
  return {port1, port2};
}
function fixture(nodes = []) {
  const host = element('div'), timer = clock(), receivers = [];
  function Channel() {
    const pair = channel();
    receivers.push(pair.port1);
    return pair;
  }
  let copy;
  const document = {
    createElement(tag) {
      if (tag !== 'template') return element(tag);
      const content = element('fragment');
      return {
        content,
        set innerHTML(value) { assert.equal(typeof value, 'string'); content.childNodes = nodes; },
        get innerHTML() { copy = content; return ''; }
      };
    }
  };
  const runner = runInNewContext(source+'\noccRunner', {...timer, document, MessageChannel: Channel, crypto});
  const run = (code, lang='js', en=true) => runner.run(host, lang, code, en);
  const view = () => {
    const [root] = host.childNodes;
    const [status, output, frame] = root.childNodes;
    return {root, status, output, frame, copy};
  };
  return {host, timer, run, view, runner, receivers, document};
}

// Exercise the actual serialized bootstrap, communication and cleanup in fresh
// realms using only the fixed test programs below. No network or disk loaders.
function launch(frame, hold = false) {
  const callback = frame.srcdoc.match(/<script nonce="[a-f0-9]+">([\s\S]*?)<\/script>/)[1];
  const timer = clock(), blobs = new Map(), parent = {};
  let terminated = false;
  class Blob {
    constructor(parts) { this.text = parts.join(''); }
  }
  const URL = {
    createObjectURL(blob) {
      const url = 'blob:null/'+blobs.size;
      blobs.set(url, blob.text);
      return url;
    },
    revokeObjectURL(url) { blobs.delete(url); }
  };
  class Worker {
    constructor(url) {
      const sandbox = {
        Worker, Blob, URL, navigator: {}, indexedDB: {}, caches: {}, fetch() {},
        postMessage: data => this.onmessage({data}),
        importScripts: path => runInContext(blobs.get(path), sandbox, {timeout:500})
      };
      sandbox.self = sandbox;
      createContext(sandbox);
      runInContext(blobs.get(url), sandbox);
      this.postMessage = data => { if (!hold) sandbox.onmessage({data}); };
    }
    terminate() { terminated = true; }
  }
  const window = {};
  runInNewContext(callback, {window, parent, Blob, Worker, URL, ...timer});
  frame.contentWindow = {
    postMessage(data, target, ports) {
      assert.equal(target, '*');
      window.onmessage({data, source:parent, ports});
    }
  };
  frame.onload();
  return {timer, blobs, terminated: () => terminated};
}

test('rule results use the same isolated channel with a capped JSON payload',()=>{
  const {host,runner}=fixture();
  for(const [code,expected] of [
    ['publishCells([[0,0],[1,1]])','done'],
    ['publishCells("x".repeat(1048576))','error'],
    ['publishCells(undefined)','error']
  ]){
    let result;
    runner.isolate(host,code,data=>{result=data;});
    const [frame]=host.childNodes;
    assert.equal(frame.attrs.sandbox,'allow-scripts');
    assert.equal(launch(frame).terminated(),true);
    assert.equal(result.status,expected);
    if(expected==='done')assert.deepEqual(JSON.parse(result.payload),[[0,0],[1,1]]);
    assert.equal(host.childNodes.length,0);
  }
});

test('lesson source crosses the private channel only after run and never enters frame markup',()=>{
  const {run,view,host,timer} = fixture();
  assert.equal(host.childNodes.length,0);
  const token = '</script><b>literal</b>';
  const close = run('console.log('+JSON.stringify(token)+', 1 + 2)');
  const {frame,status,output,root} = view();
  assert.equal(frame.attrs.sandbox,'allow-scripts');
  assert.equal(frame.hidden,true);
  assert.match(frame.srcdoc,/default-src 'none'; connect-src 'none'/);
  assert.match(frame.srcdoc,/worker-src blob:/);
  assert.doesNotMatch(frame.srcdoc,/unsafe-eval|allow-same-origin|<b>literal/);
  const worker = launch(frame);
  assert.equal(status.textContent,'Completed');
  assert.equal(output.textContent,token+' 3\n');
  assert.equal(root.childNodes.length,2);
  assert.equal(worker.terminated(),true);
  assert.equal(worker.blobs.size+timer.pending.size+worker.timer.pending.size,0);
  close(); close();
  assert.equal(host.childNodes.length,0);
});

test('worker restricts global capabilities, caps output and isolates errors',()=>{
  const {run,view} = fixture();
  function execute(code) {
    run(code);
    const result = view();
    launch(result.frame);
    return [result.status.textContent,result.output.textContent];
  }
  const names=['postMessage','importScripts','Worker','navigator','indexedDB','caches','fetch','WebAssembly'];
  const [status,caps]=execute('console.log('+names.map(n=>'typeof '+n).join(',')+')');
  assert.equal(status,'Completed');
  assert.equal(caps.trim(),names.map(()=>'undefined').join(' '));
  assert.match(execute('const x=1')[0],/No output/);
  assert.match(execute('throw new Error("oops")')[1],/oops/);
  assert.match(execute('const x = ;')[0],/Execution error/);
  assert.equal(execute('console.warn([3, 5], {gap: 2})')[1],'[3, 5] {gap: 2}\n');
  const [cut,lines] = execute('for(let i=0;i<200;i++)console.log(i)');
  assert.match(cut,/truncated/);
  assert.equal(lines.trim().split('\n').length,80);
  assert.equal(execute('console.log("a".repeat(1000))')[1].trim().length,512);
  assert.equal(execute('for(let i=0;i<80;i++)console.log("x".repeat(500))')[1].length,16384);
});

test('timeouts, explicit close, replacement and stale cleanup terminate only their own run',()=>{
  const {host,run,view,timer}=fixture();
  const old = run('', 'js', false);
  const a = view(), worker = launch(a.frame,true);
  worker.timer.pending.get(1500)();
  assert.equal(worker.terminated(),true);
  assert.match(a.status.textContent,/1\.5 秒/);
  const close=run('');
  const b=launch(view().frame,true);
  old();
  assert.equal(b.terminated(),false);
  close();
  assert.equal(b.terminated(),true);
  assert.equal(host.childNodes.length,0);
  run('');
  const c=launch(view().frame,true);
  run('');
  assert.equal(c.terminated(),true);
  timer.pending.get(4500)();
  assert.match(view().status.textContent,/unavailable/);
  assert.equal(timer.pending.size,0);
});

test('a queued response and deadline from A cannot publish after B has finished',()=>{
  const {run,view,timer,receivers}=fixture();
  const closeA=run('console.log("A")'), a=view(), running=launch(a.frame,true);
  const lateReply=receivers[0].onmessage, lateDeadline=timer.pending.get(4500);
  run('console.log("B")');
  assert.equal(running.terminated(),true);
  launch(view().frame);
  lateReply({data:{status:'done',output:'A'}});
  lateDeadline();
  closeA();
  assert.equal(a.output.textContent,'');
  assert.equal(view().output.textContent,'B\n');
  assert.equal(view().status.textContent,'Completed');
  assert.equal(timer.pending.size,0);
});

// Mount the actual studio and runner. The editor and preview each expose one
// editable code block, with manual control over reading files and repainting.
function studio() {
  const {document,runner,timer,receivers}=fixture();
  const controls=new Map();
  const get=selector=>{
    if(!controls.has(selector))controls.set(selector,{
      ...element('div'),add(){},toggleAttribute(){},prepend(){},querySelector(){},querySelectorAll(){return [];},
      value:'',scrollTop:0,scrollHeight:1,clientHeight:1
    });
    return controls.get(selector);
  };
  const create=document.createElement;
  Object.assign(document,{
    documentElement:{},body:{dataset:{}},addEventListener(){},querySelector:get,querySelectorAll:()=>[],
    createElement:tag=>Object.assign(create(tag),{dataset:{}})
  });
  let editor,bar,out;
  const OCCEditor={
    mount(node,{value,onChange}){
      return editor={get:()=>value,set(text){value=text;onChange(text);},focus(){}};
    },
    render(text){
      const pre={dataset:{},firstElementChild:{tagName:'CODE',className:'language-js',textContent:text},
        before(node){bar=node;},after(node){out=node;}};
      get('.essay').querySelectorAll=selector=>selector==='pre'?[pre]:[];
      return '';
    }
  };
  const occMaterial={make:()=>'initial',title:value=>value,library:()=>[],localize:value=>value};
  const app=readFileSync(new URL('../editor.js',import.meta.url),'utf8');
  runInNewContext(app,{...timer,document,window:{innerWidth:1024,addEventListener(){},confirm:()=>true},
    location:{hash:'',search:''},URLSearchParams,Option:class {},zomeUnits:[],occMaterial,OCCEditor,occRunner:runner});
  function open(){
    const read=Promise.withResolvers(), file=get('#openfile');
    file.files=[{size:10,name:'notes.md',text:()=>read.promise}];
    file.onchange();
    return read;
  }
  return {editor,timer,receivers,get,open,run:()=>bar.childNodes.find(b=>b.dataset.run).onclick(),
    output:()=>out.childNodes[0],stop:()=>bar.childNodes.at(-1)};
}

test('editing retires the old run immediately, even before the debounced preview is rebuilt',()=>{
  const {editor,timer,receivers,output,run,stop}=studio();
  run();
  const old=output().childNodes, running=launch(old[2],true), late=receivers[0].onmessage;
  editor.set('console.log("B")');
  assert.equal(running.terminated(),true);
  assert.equal(output(),undefined);
  assert.equal(stop().hidden,true);
  late({data:{status:'done',output:'old'}});
  assert.equal(old[1].textContent,'');
  timer.pending.get(120)();
  run();
  launch(output().childNodes[2]);
  assert.equal(output().childNodes[1].textContent,'B\n');
});

test('a slow file cannot replace a newer draft, report a stale error or cancel its running program',async()=>{
  const {editor,get,open,output,run}=studio();
  const a=open(), broken=open(), b=open();
  b.resolve('console.log("B")');
  await new Promise(resolve=>setImmediate(resolve));
  run();
  const current=launch(output().childNodes[2],true), status=get('#feedback').textContent;
  a.resolve('old');
  broken.reject(new Error('late read error'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(editor.get(),'console.log("B")');
  assert.equal(current.terminated(),false);
  assert.equal(get('#feedback').textContent,status);
});

test('editing supersedes a pending read and the next open still reports its own errors',async()=>{
  const {editor,get,open}=studio();
  const pending=open();
  editor.set('new edit');
  pending.resolve('old');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(editor.get(),'new edit');
  open().reject(new Error('current read error'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(get('#feedback').textContent,/5 MB/);
  assert.equal(editor.get(),'new edit');
});

test('HTML rebuild keeps only inert elements, restricted CSS, IDs, classes and literal text',()=>{
  const css = element('style');
  css.textContent='h2,.info{color:teal;background:url(https://example.invalid)}@import "x";';
  const foreign = element('div');
  foreign.namespaceURI = 'http://www.w3.org/2000/svg';
  const hidden = ['form','input','button','a','img','link','meta','iframe','svg','script','object','base','video'];
  const {run,view} = fixture([css,foreign,...hidden.map(tag=>element(tag)),element('figure',{},[
    element('h2',{class:'info',id:'heading',onclick:'alert()',style:'color:#123456;position:fixed'},[text('<script>')]),
    element('p',{style:'background:image-set("x");font-size:18px;display:flex'},[text('180°')])
  ])]);
  run('<figure>…</figure>','html',false);
  const {output:frame,status,copy} = view();
  assert.match(status.textContent,/HTML 静态预览/);
  assert.equal(frame.attrs.sandbox,'');
  assert.match(frame.srcdoc,/default-src 'none'.*form-action 'none'/);
  assert.doesNotMatch(frame.srcdoc,/script-src|<script/);
  assert.deepEqual(copy.childNodes.map(n=>n.localName),['style','figure']);
  assert.deepEqual(copy.childNodes[0].childNodes,['h2,.info{color:teal}']);
  const [heading,p]=copy.childNodes[1].childNodes;
  assert.deepEqual(heading.attrs,{class:'info',id:'heading',style:'color:#123456'});
  assert.deepEqual(heading.childNodes,['<script>']);
  assert.equal(p.attrs.style,'font-size:18px;display:flex');
});

test('unknown languages, oversized code and deeply nested previews fail closed',()=>{
  let item=text('end');
  for(let i=0;i<20;i++) item=element('div',{},[item]);
  const {run,view}=fixture([item]);
  for(const [code,lang] of [['x'.repeat(32769),'js'],['','py'],['<br>'.repeat(900),'html'],['<div>','html']]){
    run(code,lang);
    assert.equal(view().root.childNodes.length,1);
    assert.ok(view().status.textContent);
  }
});

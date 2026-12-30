import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import MarkdownIt from 'markdown-it';

const source=['coordinates','world-grid','world-space','world-habitat','world-timeline','world-paint','world-studio','world-publish']
  .map(file=>readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8')).join('\n');
const {U,T,P}=runInNewContext(source+'\n({U:WorldStudio,T:WorldTimeline,P:WorldPublish})',
  {},{contextCodeGeneration:{strings:false,wasm:false}});
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
function study(ticks=4){
  const book=U.create('rain'),view=U.initial(book.space);
  const frames=[];
  for(let i=0;i<=ticks;i++){
    const {a,b}=i===0?T.now(book):T.step(book);
    frames.push({tick:b.tick,a:U.mean(a.grass),b:U.mean(b.grass),image});
  }
  view.selected=9;
  const project=U.project(book,view,'沿河地带','作两次对照。','rain');
  return {project,frames};
}
const code=page=>page.match(/<script>([\s\S]+?)<\/script>/)[1];

test('offline page keeps original JSON, names the actual field and validates ordered observations',()=>{
  const {project,frames}=study(5);
  project.run.track.cursor=3;
  const samples=[frames[0],frames[1],frames[3],frames[5]];
  const page=P.exhibit(project,false,samples);
  assert.ok(!source.toLowerCase().includes('</script'));
  assert.ok(page.includes('植被 · 全图均值')&&page.includes('第 3 轮'));
  assert.ok(page.includes('min="0" max="3" value="2"'));
  assert.equal(page.match(/<img\b/g).length,4);
  assert.ok(!page.includes('src="http')&&!page.includes('href="http'));
  const payload=page.match(/href="data:application\/json;charset=utf-8,([^"]+)"/)[1];
  assert.equal(decodeURIComponent(payload),JSON.stringify(project));
  const reloaded=U.restore(JSON.parse(decodeURIComponent(payload)));
  assert.equal(T.now(reloaded.book).b.tick,3);
  for(const bad of [[],[frames[0]],[frames[3],frames[3]],[frames[3],frames[1]],[{...frames[3],a:NaN}],
    [{...frames[3],b:1}],[{...frames[3],image:'https://example.invalid/unsafe'}]]){
    assert.throws(()=>P.exhibit(project,true,bad));
  }
  const one=study(0);
  const only=P.exhibit(one.project,true,one.frames);
  assert.ok(only.includes('id="play" disabled')&&!only.includes('NaN'));
});

test('the embedded player seeks samples, tracks the actual round, pauses and stops at the last shot',()=>{
  const {project,frames}=study(5);
  const samples=[frames[0],frames[2],frames[5]];
  const page=P.exhibit(project,true,samples);
  const buttons={play:{},next:{},prev:{},data:{scrollHeight:20,clientHeight:40},timeline:{
    value:'2',get valueAsNumber(){return Number(this.value);},setAttribute(k,v){this[k]=v;}
  },round:{},a:{},b:{},diff:{},chart:{getBoundingClientRect(){return {left:0,width:320};}}};
  const make=()=>({toggleAttribute(k,v){this[k]=v;}});
  const images=samples.map(make);
  const rows=samples.map(({tick,a,b})=>({...make(),cells:[tick,a,b,b-a].map(v=>({textContent:String(v)})),
    button:{},querySelector(){return this.button;}}));
  const dots=[10,130,310].map(x=>({...make(),getAttribute(){return String(x);}}));
  let task;
  const surface={window:{setInterval(f){task=f;return 1;}},clearInterval(){task=null;},
    document:{documentElement:{lang:'en'},getElementById:k=>buttons[k],
      querySelectorAll:k=>({'figure img':images,'tbody tr':rows,'svg g':dots})[k]}};
  runInNewContext(code(page),surface,{contextCodeGeneration:{strings:false,wasm:false}});
  assert.equal(buttons.round.textContent,'Round 5');
  buttons.prev.onclick();
  assert.equal(buttons.round.textContent,'Round 2');
  assert.equal(buttons.a.textContent,String(samples[1].a));
  assert.deepEqual(images.map(i=>i.hidden),[true,false,true]);
  assert.equal(dots[1]['data-active'],true);
  buttons.next.onclick();buttons.play.onclick();
  assert.ok(buttons.prev.disabled);
  task();assert.equal(buttons.round.textContent,'Round 2');
  buttons.play.onclick();assert.equal(task,null);
  buttons.play.onclick();task();assert.equal(task,null);
  assert.ok(buttons.next.disabled);
  buttons.chart.onclick({clientX:128});
  assert.equal(buttons.round.textContent,'Round 2');
  rows[0].button.onclick();assert.equal(buttons.round.textContent,'Round 0');
  buttons.timeline.value='2';buttons.timeline.oninput();
  assert.equal(buttons.round.textContent,'Round 5');
});

test('Markdown and print share the saved round and nine field means with safe names, notes and formulas',()=>{
  const {project,frames}=study(3);
  project.name='</title> <img src=x> *name*';
  project.note='</script><script>throw 1</script>\n![x](https://example.org/img)\n# injected\n```';
  const {book,view}=U.restore(project);
  T.edit(book,{type:'recipe',value:{...T.now(book).beta,rules:{toxin:'(env<0.5)*env'}}});
  const data=U.project(book,view,project.name,project.note,'rain');
  const original=JSON.stringify(data);
  const page=P.exhibit(data,true,frames),paper=P.report(data,true,image),md=P.markdown(data,true);
  assert.equal(JSON.stringify(data),original);
  assert.equal(page.match(/<script>/gi).length,1);
  assert.equal(page.match(/<\/script>/gi).length,1);
  assert.equal(paper.match(/<img\b/g).length,1);
  assert.equal(paper.match(/<th scope="row">/g).length,9);
  assert.ok(paper.includes('env&lt;0.5')&&paper.includes('Round 3')&&paper.includes('Probe 9'));
  assert.ok(!paper.includes('<script>'));
  for(const value of [frames[3].a,frames[3].b,frames[3].b-frames[3].a]){
    assert.ok(paper.includes(value.toFixed(4))&&md.includes(value.toFixed(4)));
  }
  const rendered=new MarkdownIt({html:true,linkify:true}).render(md);
  assert.equal(rendered.match(/<h1>/g).length,1);
  assert.doesNotMatch(rendered,/<script|<img|<a\s|<em>/);
  assert.ok(rendered.includes('env&lt;0.5'));
  for(const unsafe of ['x','data:image/png;base64,x" onload="x','data:image/svg+xml;base64,PHN2Zz4=']){
    assert.throws(()=>P.report(data,false,unsafe));
  }
});

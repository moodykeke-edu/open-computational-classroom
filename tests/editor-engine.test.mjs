import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext, runInContext} from 'node:vm';

const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const bundle=read('vendor/editor.js');
const sandbox=createContext({URL},{codeGeneration:{strings:false,wasm:false}});
runInContext(bundle,sandbox,{filename:'vendor/editor.js',timeout:5000});
const {OCCEditor}=sandbox;
const {render,css}=OCCEditor;

const source=createContext({});
for(const filename of ['catalog.js','transfer.js','concept-examples.js','zome.js','zome-extensions.js','zome-guides.js','zome-reader.js','methods-core.js','methods-lab.js','methods-teaching.js','methods.js','editor-material.js']){
  runInContext(read(filename),source,{filename});
}
const {occMaterial,labs,notes,concepts,checkpoints,zomeUnits,zomeExtensions}=runInContext(
  '({occMaterial,labs,notes,concepts,checkpoints,zomeUnits,zomeExtensions})',source);
const entries=[['demo','geometry'],['investigation','rules'],...runInContext('methodIds',source).map(id=>['method',id])];
for(const key of runInContext('transferKeys',source))entries.push(['transfer',key]);
for(const [kind,group] of Object.entries({lesson:{...labs,ring:true,universe:true},checkpoint:checkpoints,note:notes,concept:concepts})){
  for(const key of Object.keys(group))entries.push([kind,key]);
}
const knownFigures=new Set(['P25']);
for(const key of Object.keys(checkpoints))entries.push(['inquiry',key]);
for(const [i,unit] of zomeUnits.entries()){
  const n=i+1;
  entries.push(['unit',String(n)],['task','P'+n],['inquiry',String(n)]);
  for(const j of unit.activities.keys()){
    const code=n+'.'+(j+1);
    entries.push(['task',code]);
    knownFigures.add(code);
  }
  for(const k of zomeExtensions[i].keys())entries.push(['task',n+String.fromCharCode(65+k)]);
}

const figures=html=>Array.from(html.matchAll(/<span data-occ-figure="([^"]+)"><\/span>/g),m=>m[1]);
test('Rule practice gives both partners the same executable U rule and an editable comparison',()=>{
  const formula=runInContext(read('coordinates.js')+'\noccCoordinates.field',createContext({}));
  for(const en of [false,true]){
    const item=occMaterial.library(en).find(i=>i.type==='note'&&i.key==='universe');
    assert.match(item.search,en?/rule practice/:/规则演练/);
    const input=occMaterial.make('note','universe',en);
    const html=render(input);
    const u=html.match(/<code>(u [^<]+)<\/code>/)?.[1];
    assert.ok(u);
    assert.equal(formula(u,['u','nu'])({u:0.6,nu:0.4}),0.52);
    assert.match(html,en?/<td>Reference A<\/td>/:/<td>基准 A<\/td>/);
    assert.match(html,en?/<td>Variant<\/td>/:/<td>变体<\/td>/);
    assert.match(input,en?/Generate & compare/:/生成并比较/);
    assert.match(input,en?/counterexample/i:/反例/);
    assert.match(input,en?/Load JSON/:/载入复验 JSON/);
    assert.ok(!input.includes(notes.universe.reveal[Number(en)]));
  }
});
test('Universe handouts distinguish measured parity from a CPU-only check',()=>{
  for(const english of [false,true]){
    const lesson=occMaterial.make('lesson','universe',english);
    assert.match(lesson,english?/not measured/i:/未测/);
    assert.match(lesson,english?/grid/i:/平面/);
    for(const type of ['lesson','note','checkpoint','inquiry']){
      assert.doesNotMatch(occMaterial.make(type,'universe',english,true),/10⁻[⁶⁷]|CPU 精确|exact CPU/i);
    }
  }
});
test('a downloaded inquiry keeps annotations literal and separate from the next question',()=>{
  const answers=['initial\n~~~\n# spoof\n~~~js\nalert(5)\n~~~','<button>test</button>','~','revised'];
  const html=render(occMaterial.make('inquiry','maze',true,false,answers));
  assert.equal((html.match(/<h1>/g)||[]).length,1);
  assert.equal((html.match(/<h2>/g)||[]).length,4);
  assert.doesNotMatch(html,/<button>|language-js/);
  assert.match(html,/initial[\s\S]+revised/);
});
const tags=html=>(html.match(/<[a-z][^>]*>/gi)??[]).join('\n');
test('transfer exports fence both notes and keep invalid readings out of the Markdown table',()=>{
  const note='initial\n~~~~\n# spoof\n~~~js\nalert(5)\n~~~\n<button>test</button>';
  const cells=Array(6).fill('0 | injected |\n# fake');
  const md=occMaterial.make('transfer','proof',true,false,[note,...cells,'010\n# fake','revision\n'+note]);
  const html=render(md);
  assert.equal((html.match(/<h1>/g)||[]).length,1);
  assert.equal((html.match(/<tr>/g)||[]).length,3);
  assert.equal((html.match(/<td\b/g)||[]).length,8);
  assert.equal((html.match(/<pre data-line="\d+">/g)||[]).length,2);
  assert.match(html,/initial[\s\S]+revision/);
  assert.doesNotMatch(html,/injected|fake|<button>|language-js/);
});
const unsafe=/<(?:script|img|image|iframe|object|embed|link|meta|base|style|video|audio|source|form)\b|\s(?:on\w+|src|srcset|poster|srcdoc|xlink:href)\s*=|\sstyle="[^"]*url\s*\(/i;

test('the single classic bundle loads without a DOM, imports or string evaluation',()=>{
  assert.equal(typeof OCCEditor.mount,'function');
  assert.equal(typeof render,'function');
  assert.ok(!/<\/script\b/i.test(bundle),'script can be safely embedded in exported HTML');
  assert.ok(!/<\/style\b|@import\b/i.test(css),'style can be embedded without imports');
  assert.ok(css.includes('SIL OPEN FONT LICENSE Version 1.1'));
  const notice=read('vendor/NOTICE.txt');
  for(const name of ['@codemirror/view','markdown-it','katex','SIL OPEN FONT LICENSE Version 1.1']){
    assert.ok(notice.includes(name),name);
  }
});

test('all 20 KaTeX faces have complete and distinct embedded WOFF2 files, with no URL fallback',()=>{
  const faces=css.match(/@font-face\s*\{[^}]+\}/g);
  assert.equal(faces.length,20);
  assert.equal((css.match(/url\s*\(/gi)??[]).length,faces.length);
  const files=new Set();
  for(const face of faces){
    assert.match(face.split('src:')[0],/font-family:"?KaTeX_/);
    const [,data]=face.match(/url\("data:font\/woff2;base64,([A-Za-z0-9+/=]+)"\) format\("woff2"\)/);
    const bytes=Buffer.from(data,'base64');
    assert.equal(bytes.subarray(0,4).toString('ascii'),'wOF2');
    assert.equal(bytes.readUInt32BE(8),bytes.length);
    files.add(data);
  }
  assert.equal(files.size,faces.length);
});

test('raw HTML stays inert, while ordinary Markdown, footnotes and secure external links work',()=>{
  const html=render([
    '# Heading','', '1. one','2. two','', '| A | B |','| --- | --- |','| 1 | 2 |','',
    'A footnote[^n].','', '[reference](https://example.org/page?a=1&b=2)','', '[^n]: Details.'
  ].join('\n'));
  for(const tag of ['<h1>Heading</h1>','<ol>','<table>','<td>2</td>','class="footnote-ref"','class="footnotes"'])
    assert.ok(html.includes(tag),tag);
  const anchor=html.match(/<a href="https:\/\/example\.org\/page\?a=1&amp;b=2"[^>]*>/)[0];
  assert.match(anchor,/target="_blank"/);
  assert.match(anchor,/rel="noopener noreferrer"/);
  assert.match(anchor,/referrerpolicy="no-referrer"/);
  const raw=render('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
  assert.match(raw,/&lt;script&gt;/);
  assert.doesNotMatch(tags(raw),unsafe);
  for(const url of ['javascript:alert%281%29','jav&#x61;script:alert%281%29','data:text/html,markup',
    'file:///example.txt','//example.org/a','https://name:pass@example.org/','http://example.org/']){
    assert.doesNotMatch(tags(render('[link]('+url+')')),/\shref=|<script\b/i,url);
  }
});

test('OCC references produce local slots, while outside images and forged HTML never load',()=>{
  for(const code of knownFigures){
    const html=render('![figure](occ:'+code+')');
    assert.deepEqual(figures(html),[code]);
    assert.doesNotMatch(tags(html),unsafe);
  }
  for(const path of ['https://example.org/a.png','//example.org/img','file:///photo.png',
    'data:image/png;base64,bm90','occ:P26','occ:0.1','occ:7.1%22onload=x','occ:7.1/extra']){
    const html=render('![<img src=x> ]('+path+')');
    assert.deepEqual(figures(html),[],path);
    assert.doesNotMatch(tags(html),unsafe,path);
  }
  assert.deepEqual(figures(render('<span data-occ-figure="7.1"></span>')),[]);
  assert.deepEqual(figures(render('`![text](occ:P25)`')),[]);
});

test('fences point to their first source line, normalize aliases and retain escaped plain text',()=>{
  const article=[
    '# Header','','```JavaScript title','if (x < 1 && y > 0) x++;','```','',
    '~~~HTML','<script>alert(1)</script>','<p>$x$ ![art](occ:7.1)</p>','~~~','',
    '```python','  print(2)','```'
  ].join('\r\n');
  const html=render(article);
  assert.match(html,/<pre data-line="4"><code class="language-js">if \(x &lt; 1 &amp;&amp; y &gt; 0\) x\+\+;\n<\/code><\/pre>/);
  assert.match(html,/<pre data-line="8"><code class="language-html">&lt;script&gt;alert\(1\)&lt;\/script&gt;\n&lt;p&gt;\$x\$ !\[art\]\(occ:7\.1\)&lt;\/p&gt;\n<\/code><\/pre>/);
  assert.match(html,/<pre data-line="13"><code class="language-python">  print\(2\)\n<\/code><\/pre>/);
  assert.doesNotMatch(tags(html),unsafe);
  assert.doesNotMatch(html,/class="katex"|data-occ-figure/);
  const injected=render('~~~js" onclick="alert(1)\n</code><img src=x>\n~~~');
  assert.doesNotMatch(tags(injected),unsafe);
  assert.match(injected,/&lt;\/code&gt;&lt;img src=x&gt;/);
});

test('inline and display TeX render with MathML, bad formulas fall back safely, and macros stay local',()=>{
  const html=render('A $x^2$ term.\n\n$$\n\\frac{1}{2}\n$$');
  assert.equal((html.match(/class="katex"/g)??[]).length,2);
  assert.equal((html.match(/class="katex-display"/g)??[]).length,1);
  assert.match(html,/<msup>/);
  assert.match(html,/<mfrac>/);
  for(const source of ['\\unknown{<img src=x>}','\\frac{1}{','\\def\\a{\\a}\\a','x'.repeat(4097)]){
    const fallback=render('$'+source+'$');
    assert.match(fallback,/<code class="occ-tex-error">/);
    assert.doesNotMatch(tags(fallback),unsafe);
  }
  for(const source of ['\\includegraphics{https://example.org/x.png}','\\href{https://example.org/}{link}',
    '\\htmlId{editor}{x}','\\htmlStyle{background:url(https://example.org/x)}{x}']){
    const active=tags(render('$'+source+'$'));
    assert.doesNotMatch(active,unsafe);
    assert.doesNotMatch(active,/\shref=|\sid="editor"/i);
  }
  render('$\\gdef\\occprivate{123}$');
  assert.match(render('$\\occprivate$'),/occ-tex-error/);
});

function unescapeTex(text){
  return text.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"')
    .replace(/&#(?:x27|39);|&apos;/g,"'").replaceAll('&amp;','&').trim();
}

function renderedScript(input,html){
  const blocks=[...html.matchAll(/<pre data-line="(\d+)"><code class="language-js">([\s\S]*?)<\/code><\/pre>/g)];
  assert.equal(blocks.length,1);
  const [,line,text]=blocks[0],js=unescapeTex(text);
  assert.equal(js,input.split('\n').slice(Number(line)-1).join('\n').split('\n```')[0]);
  return js;
}

test('world links render runnable propagation and conflict steps in both languages',()=>{
  const model=read('world-lab.html').match(/<script id="world-model">([\s\S]*?)<\/script>/)[1];
  const World=runInContext([read('world-grid.js'),read('world-wfc.js'),model,'World'].join('\n'),createContext({}));
  const execute=js=>{
    const output=[];
    runInContext(js,createContext({console:{log:(_,mask)=>output.push(mask)}}),{timeout:500});
    return output;
  };
  for(const [study,step,expected,retry] of [
    [0,15,[31,30,96],[127,126,0]],
    [2,4,[111,0,16],[95,16,0]],
    [3,5,[95,8,32],[111,40,0]]
  ]){
    const run=World.generate({...World.preset(study?'triangle':'primer'),study});
    const masks=World.replay(run,step),key=World.stepKey(run,step,masks);
    const info=World.explain(run,step,masks);
    assert.deepEqual([info.support,masks[info.cell],info.removed],expected);
    for(const en of [false,true]){
      const input=occMaterial.make('world',key,en),html=render(input);
      assert.equal(/\p{Script=Han}/u.test(input),!en);
      assert.match(html,en?/bitwise AND/:/按位与/);
      assert.match(html,/<table>/);
      assert.match(html,study===2?/∅/:study===3?(en?/Teal/:/青色/):(en?/Grove/:/树林/));
      assert.doesNotMatch(tags(html),unsafe);
      const js=renderedScript(input,html);
      assert.deepEqual(execute(js),expected);
      const alternative=input.match(/`source` (?:改为|to) `(\d+)`/)[1];
      assert.deepEqual(execute(js.replace(/const source = \d+;/,'const source = '+alternative+';')),retry);
    }
  }
  const multiple=occMaterial.make('world','1-0-0-528-17-127-15-63-31-127-62-122-104',false);
  assert.deepEqual(execute(multiple.match(/```js\n([\s\S]*?)\n```/)[1]),[63,63,64]);
});

test('flow worksheets run both routes and match the model, including ties, dry cells and large heads',()=>{
  const Flow=runInContext(read('world-flow.js')+'\nWorldFlow',createContext({}));
  const max=Number.MAX_SAFE_INTEGER;
  for(const [mode,cell,head,water,targets] of [
    [1,12,23,11,[[4,15],[5,7],[8,23]]],
    [0,528,15,12,[[5,0],[1,0],[0,15]]],
    [1,0,42,3,[[1,25],[2,2],[3,21],[4,45]]],
    [0,1,96,0,[[528,0]]],
    [1,2,8,7,[[1,7],[4,8]]],
    [1,3,10,3,[[4,12]]],
    [1,11,max,max-96,[[4,0],[3,0],[2,1]]],
    [0,0,97,96,Array.from({length:528},(_,i)=>[528-i,0])]
  ]){
    const key=[mode,cell,head,water,...targets.flat()].join('-');
    for(const en of [false,true]){
      const input=occMaterial.make('flow',key,en),html=render(input);
      assert.equal(/\p{Script=Han}/u.test(input),!en);
      assert.match(html,/<table>/);
      assert.doesNotMatch(tags(html),unsafe);
      const script=renderedScript(input,html);
      assert.ok(script.includes('const split = '+Boolean(mode)+';'));
      for(const split of [Boolean(mode),!mode]){
        const expected=JSON.stringify(Flow.share(head,water,targets,split?'split':'steep'));
        const output=[];
        const js=script.replace(/const split = (true|false);/,'const split = '+split+';');
        runInContext(js,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
        assert.deepEqual(output,[expected]);
        const sum=JSON.parse(expected).reduce((total,[,q])=>total+q,0);
        assert.ok(input.includes('`'+expected+'` | '+sum+' | '+(water-sum)+' |'));
      }
    }
  }
});

test('flow links require distinct cells, a valid ground height and safe decimal data',()=>{
  const key='1-12-23-11-4-15-5-7-8-23';
  const invalid=[null,1,'','1-12-23-11',key+'-1',key+'-5-10',key+'\n',key+'```js\nalert(1)',
    key+'-9-9007199254740992','0-1-9007199254740992-9007199254740991-0-0'];
  for(const [index,value] of [[0,2],[0,'01'],[1,529],[2,11],[2,108],[3,24],[3,'1e1'],[4,12],
    [4,529],[5,-1],[6,' 5'],[7,'7.0'],[8,'0x8'],[9,'']]){
    const fields=key.split('-');
    fields[index]=value;
    invalid.push(fields.join('-'));
  }
  for(const id of invalid)assert.equal(occMaterial.make('flow',id,false),'',String(id));
});

test('ecology worksheets predict a real next frame and replay a single shade change in both languages',()=>{
  const models=[...read('world-lab.html').matchAll(/<script id="(?:world|river)-model">([\s\S]*?)<\/script>/g)].map(m=>m[1]);
  const {World,River,WorldEco}=runInContext([read('world-grid.js'),read('world-wfc.js'),read('world-flow.js'),
    read('world-eco.js'),...models,'({World,River,WorldEco})'].join('\n'),createContext({structuredClone}));
  const run=World.generate(World.preset('primer'));
  const water=River.start(run,{source:-1,rain:2,duration:0,route:'split',wear:true},'head',10);
  const timeline=River.plant(run,water,{source:38,spread:85,shade:12,competition:true});
  function check(key,info){
    for(const en of [false,true]){
      const input=occMaterial.make('eco',key,en),html=render(input);
      assert.equal(/\p{Script=Han}/u.test(input),!en);
      assert.match(html,/<table>/);
      assert.doesNotMatch(tags(html),unsafe);
      const script=renderedScript(input,html);
      const retry=Number(input.match(/`shade` (?:改为|to) `(\d+)`/)[1]);
      assert.notEqual(retry,info.shade);
      assert.ok(script.includes('const shade = '+info.shade+';'));
      for(const shade of [info.shade,retry]){
        const {moisture,fitness,chance,after,age}=shade===info.shade?info:WorldEco.predict({...info.input,shade});
        const output=[];
        const js=script.replace(/const shade = \d+;/,'const shade = '+shade+';');
        runInContext(js,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
        assert.deepEqual(output,[JSON.stringify([moisture,fitness,chance,after,age])],key);
        assert.ok(input.includes('| '+[shade,moisture,fitness,chance,after].join(' | ')+' '));
      }
    }
  }
  for(const [tick,id] of [[1,37],[1,38],[1,39],[3,37],[6,37],[10,37]]){
    timeline.index=tick-1;
    const {key,info}=River.predictPlant(run,timeline,id);
    const frame=timeline.eco.frames[tick];
    assert.deepEqual([info.after,info.age,info.moisture,info.fitness],
      [frame.stage[id],frame.age[id],frame.moisture[id],frame.fitness[id]]);
    check(key,info);
  }
  const max=Number.MAX_SAFE_INTEGER;
  for(const key of ['0-1-0-0-50-2-1-16-1-1-85-12-1-68','1-7-3-4-0-0-0-0-1-1-80-0-0-0',
    '528-'+max+'-4-2-100-16-'+max+'-96-528-528-100-100-1-99']){
    const [id,tick,stage,age,moisture,rain,water,slope,seeds,mature,spread,shade,competition,draw]=key.split('-').map(Number);
    check(key,WorldEco.predict({id,tick,stage,age,moisture,rain,water,slope,seeds,mature,spread,shade,competition:!!competition,draw}));
  }
});

test('ecology links validate stage age, neighborhood, sample and decimal fields before rendering',()=>{
  const key='37-1-0-0-50-2-1-16-1-1-85-12-1-41';
  const invalid=[null,37,'',key.slice(0,-3),key+'-1',key+'\n',key+'\n```js\nalert(1)','37-2-0-1-50-2-1-16-1-1-85-12-1-41'];
  for(const [index,value] of [[0,529],[1,0],[1,'01'],[2,5],[3,1],[4,101],[5,17],[6,-1],
    [6,'9007199254740992'],[7,97],[8,529],[9,2],[10,101],[11,101],[12,2],[13,100],[13,'1e1']]){
    const fields=key.split('-');
    fields[index]=value;
    invalid.push(fields.join('-'));
  }
  for(const id of invalid)assert.equal(occMaterial.make('eco',id,false),'',String(id));
});

test('route worksheets keep the prior cost fixed and change just one charge in both languages',()=>{
  for(const [key,expected,change,retry] of [
    ['8-9-24-8-3-3-1-1-1-7',[2,3,2,8,15],'waterOn',[2,0,2,5,12]],
    ['528-0-1-96-9007199254740991-4-1-0-1-20000',[12,0,4,17,20017],'waterOn',[12,8,4,25,20025]],
    ['21-20-17-8-0-2-0-1-0-15',[0,0,0,1,16],'plantsOn',[0,0,1,2,17]],
    ['3-4-8-16-0-4-1-1-1-0',[1,0,4,6,6],'plantsOn',[1,0,0,2,2]],
    ['1-2-17-8-0-1-1-0-1-2',[2,0,0,3,5],'slopeOn',[0,0,0,1,3]],
    ['0-528-1-1-0-0-0-0-0-0',[0,0,0,1,1],'slopeOn',[0,0,0,1,1]]
  ]){
    const [from,to]=key.split('-');
    for(const en of [false,true]){
      const input=occMaterial.make('route',key,en),html=render(input);
      assert.equal(/\p{Script=Han}/u.test(input),!en);
      assert.ok(input.includes('#'+from)&&input.includes('#'+to));
      assert.match(html,/<table>/);
      assert.match(html,/BFS.*Dijkstra.*A\*/);
      assert.doesNotMatch(tags(html),unsafe);
      const script=renderedScript(input,html);
      const [,name,flag]=input.match(/`(\w+On)` (?:改为|to) `(true|false)`/);
      assert.equal(name,change);
      const original=name+' = '+(flag!=='true');
      assert.ok(script.includes(original));
      for(const [js,setting,result] of [[script,flag!=='true',expected],[script.replace(original,name+' = '+flag),flag,retry]]){
        const output=[];
        runInContext(js,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
        assert.deepEqual(output,[JSON.stringify(result)],key);
        assert.ok(input.includes('| `'+setting+'` | '+result.join(' | ')+' |'));
      }
    }
  }
});

test('route links require two distinct land cells, three switches and bounded decimal inputs',()=>{
  const key='8-9-24-8-3-3-1-1-1-7';
  const invalid=[null,8,'',key.slice(0,-2),key+'-1',key+'\n',key+'\n```js\nalert(1)'];
  for(const [index,value] of [[0,529],[1,529],[0,9],[0,'08'],[2,0],[2,97],[3,0],[3,97],
    [4,-1],[4,'9007199254740992'],[4,'1e1'],[4,'3.0'],[5,5],[6,2],[7,2],[8,2],[9,20001],[9,'']]){
    const fields=key.split('-');
    fields[index]=value;
    invalid.push(fields.join('-'));
  }
  for(const id of invalid)assert.equal(occMaterial.make('route',id,false),'',String(id));
});

test('both Kruskal worksheets preserve isolated sites, avoid cycles and allow editing the graph',()=>{
  const execute=js=>{
    const output=[];
    runInContext(js,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
    assert.equal(output.length,1);
    return JSON.parse(output[0]);
  };
  for(const [id,expected,changed] of [
    ['1-3-5-8_1-3-7_1-5-6_3-5-2',[2,2,8],[2,2,8]],
    ['528-0-19_0-19-1_0-528-200000_19-528-7',[1,2,8],[1,2,200007]],
    ['0-1-2-3-4_0-1-4_2-3-4_0-2-4_1-2-4_3-4-6',[1,4,18],[1,4,18]],
    ['1-7-9-15-512_1-7-10_9-15-12',[3,2,22],[4,1,12]],
    ['528-0',[2,0,0],[1,1,1]],
    ['0',[1,0,0],[2,0,0]],
    ['528',[1,0,0],[2,0,0]]
  ]){
    for(const en of [false,true]){
      const input=occMaterial.make('network',id,en),html=render(input);
      assert.equal(/\p{Script=Han}/u.test(input),!en);
      assert.match(html,/Kruskal/);
      assert.doesNotMatch(tags(html),unsafe);
      const script=renderedScript(input,html);
      assert.deepEqual(execute(script),expected);
      const [,edit]=input.match(/`((?:sites|edges)\.[^\x60]+;)`/);
      assert.deepEqual(execute(script.replace('console.log',edit+'\nconsole.log')),changed);
    }
  }
});

test('the largest classroom graph fits the existing code runner and rejects excess edges',()=>{
  const sites=Array.from({length:529},(_,i)=>i),edges=[];
  for(let i=528;edges.length<3*sites.length+1;i--){
    for(let j=i-1;j>=0&&edges.length<3*sites.length+1;j--)edges.push(j+'-'+i+'-200000');
  }
  const surplus=edges.pop(),key=[sites.join('-'),...edges].join('_');
  assert.equal(occMaterial.make('network',key+'_'+surplus,false),'');
  const input=occMaterial.make('network',key,true),html=render(input);
  const script=renderedScript(input,html),output=[];
  assert.ok(script.length<=32768);
  runInContext(script,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
  assert.deepEqual(output,[JSON.stringify([1,528,528*200000])]);
});

test('network links require unique decimal site IDs and unique forward edges within the graph',()=>{
  const invalid=[null,0,'','-','0-','01-2','4-4','529','0-528-0','4-5_','4-5__4-5-7','1-2_1-2','1-2_1-2-7-8',
    '1-2_1-1-7','1-2_2-1-7','1-2_1-3-7','1-2_0-1-7','1-2_1-2-7_1-2-8','1-2_1-2-0','1-2_1-2-200001',
    '1-2_1-2-01','1-2_1-2-1e3','1-2_1-2-2.5','1-2_1-2-1\n','1-2_1-2-2\n```js\nalert(1)'];
  for(const id of invalid)assert.equal(occMaterial.make('network',id,false),'',String(id));
});

test('frontage worksheets trace shared edges and grow one floor per round in both languages',()=>{
  for(const [id,expected,retry,next] of [
    ['55-54-43_2-3-2-3',[43,2,2],4,3],
    ['55-54-43_3-3-2-4',[43,2,3],1,0],
    ['528-0_0-1-1-0',[0,1,0],1,1],
    ['0-23-46-69_1-2-6-6',[69,3,1],7,2],
    ['436-459-482-505-528_2-2-7-8',[528,4,2],6,0]
  ]){
    for(const en of [false,true]){
      const input=occMaterial.make('frontage',id,en),html=render(input);
      assert.equal(/\p{Script=Han}/u.test(input),!en);
      assert.doesNotMatch(tags(html),unsafe);
      assert.match(html,/<table>/);
      assert.ok(input.includes('`round` '+(en?'to':'改为')+' `'+retry+'`'));
      const script=renderedScript(input,html),round=Number(id.split('-').at(-1));
      for(const [r,height] of [[round,expected[2]],[retry,next]]){
        const result=[expected[0],expected[1],height],output=[];
        const code=script.replace('round = '+round,'round = '+r);
        runInContext(code,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
        assert.deepEqual(output,[JSON.stringify(result)],id);
        assert.ok(input.includes('| '+r+' | '+result.join(' | ')+' |'));
      }
      const cycle=script.replace('console.log','parent.set('+expected[0]+', home);\nconsole.log');
      assert.throws(()=>runInContext(cycle,createContext({}),{timeout:500}),/Cycle/);
    }
  }
});

test('frontage links reject invalid lot chains and incompatible heights or rounds',()=>{
  const valid='55-54-43_2-3-2-3';
  const invalid=[null,55,'',valid+'_',valid+'-2',valid+'\n',valid+'\n```js\nalert(1)'];
  for(const cells of ['','1','11-11','1-2-1','1-2-3-4-5-6','1-529','-1-2','08-0','1.5-2','1e1-2']){
    invalid.push(cells+'_0-1-5-0');
  }
  for(const values of ['','1-3-2','1-3-2-3','1-0-2-2','1-4-2-2','1-1-1-1','0-3-8-0','3-3-2-10','0-1-2-2','1-3-2-1']){
    invalid.push('55-54-43_'+values);
  }
  invalid.push('1-2-3-4_1-3-3-3');
  for(const id of invalid)assert.equal(occMaterial.make('frontage',id,false),'',String(id));
});

test('residents worksheets conserve occupied floors and separate late requests from moves',()=>{
  for(const [id,expected,retry] of [
    ['0-0-0-0-0-0-0',[0,0,0],1],
    ['30-23-5-0-5-0-23',[28,2,0],29],
    ['18-30-0-12-0-0-30',[18,0,12],19],
    ['12-8-2-0-1-0-10',[10,2,1],11],
    ['6-8-0-2-0-1-9',[6,0,2],7],
    ['9-6-3-0-1-0-8',[9,0,0],10],
    ['1587-0-0-0-0-0-0',[0,1587,0],1586],
    ['5-3-1-0-1-1-4',[4,1,0],4]
  ]){
    const [demand,previous,arrived,left,built,retired,floors]=id.split('-').map(Number);
    for(const en of [false,true]){
      const input=occMaterial.make('residents',id,en),html=render(input);
      assert.equal(/\p{Script=Han}/u.test(input),!en);
      assert.doesNotMatch(tags(html),unsafe);
      assert.match(html,/<table>/);
      assert.ok(input.includes('`demand` '+(en?'to':'改为')+' `'+retry+'`'));
      const script=renderedScript(input,html);
      for(const n of [demand,retry]){
        const output=[],code=script.replace('demand = '+demand,'demand = '+n);
        runInContext(code,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
        const result=[expected[0],expected[1]+n-demand,expected[2]];
        assert.deepEqual(output,[JSON.stringify(result)],id);
        assert.equal(result[0],previous+arrived-left);
        assert.equal(result[0]+result[1],n);
        assert.equal(result[0]+result[2],floors+built-retired);
        assert.ok(input.includes('| '+n+' | '+result.join(' | ')+' |'));
      }
    }
  }
});

test('residents links reject impossible moves, floor counts and nondecimal fields',()=>{
  const key='12-8-2-0-1-0-10';
  const invalid=[null,12,'',key+'-0',key.slice(0,-3),key+'\n',key+'\n```js\nalert(1)',
    '4-8-0-3-0-0-8','4-8-0-5-0-0-8','8-8-1-1-1-0-8','10-8-3-0-3-0-8',
    '12-8-1-0-2-0-9','12-8-2-0-0-0-9','8-8-0-0-0-0-7','5-8-0-3-0-2-9',
    '5-4-1-0-1-1-1587','529-0-529-0-529-1-1','530-0-530-0-530-0-0'];
  for(let i=0;i<7;i++)for(const value of [1588,-1,'01','1e1','1.5','']){
    const fields=key.split('-');
    fields[i]=value;
    invalid.push(fields.join('-'));
  }
  for(const id of invalid)assert.equal(occMaterial.make('residents',id,false),'',String(id));
});

test('extension worksheets rank eligible lanes by score then ID in both languages',()=>{
  for(const [id,standard,retry,later=[-1,0]] of [
    ['27-5-0-1_38-3-1-2_16-3-0-2',[16,3],[27,5]],
    ['16-3-0-2_38-3-1-2_27-5-0-1',[16,3],[27,5]],
    ['528-1-0-1_0-1-4-1',[-1,0],[0,1]],
    ['0-1-0-2_528-1587-9007199254740991-9007199254740991',[528,1587],[528,1587],[528,1587]],
    ['0-1-0-2',[0,1],[0,1]]
  ]){
    for(const en of [false,true]){
      const input=occMaterial.make('extension',id,en),html=render(input);
      assert.equal(/\p{Script=Han}/u.test(input),!en);
      assert.doesNotMatch(tags(html),unsafe);
      assert.match(html,/<table>/);
      assert.ok(input.includes(en?'Standard rule only':'仅复算标准规则'));
      assert.ok(input.includes('`(n>=2)*x`'));
      assert.ok(input.includes('`threshold` '+(en?'to':'改为')+' `1`'));
      assert.ok(input.includes(en?'then to `3`':'再改为 `3`'));
      const script=renderedScript(input,html);
      for(const [threshold,expected] of [[2,standard],[1,retry],[3,later]]){
        const output=[],code=script.replace('threshold = 2','threshold = '+threshold);
        runInContext(code,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
        assert.deepEqual(output,[JSON.stringify(expected)],id);
        assert.ok(input.includes('| '+threshold+' | '+expected.join(' | ')+' |'));
      }
    }
  }
});

test('extension links enforce unique lane IDs, field bounds and the code runner limit',()=>{
  const key='16-3-0-2';
  const invalid=[null,16,'','_'+key,key+'_',key+'__0-1-0-1',key+'-1','16-3-0',key+'\n',
    key+'\n```js\nalert(1)',key+'_16-1-2-3','529-1-0-1','0-0-0-1','0-1588-0-1','0-1-0-0'];
  for(let i=0;i<4;i++)for(const value of [-1,'01','1e1','1.5','',Number.MAX_SAFE_INTEGER+1]){
    const fields=key.split('-');
    fields[i]=value;
    invalid.push(fields.join('-'));
  }
  for(const id of invalid)assert.equal(occMaterial.make('extension',id,false),'',String(id));
  const full=Array.from({length:529},(_,i)=>(528-i)+'-1587-9007199254740991-9007199254740991').join('_');
  assert.equal(occMaterial.make('extension',full+'_'+key,false),'');
  const input=occMaterial.make('extension',full,true),script=renderedScript(input,render(input));
  assert.ok(script.length<=32768);
  const output=[];
  runInContext(script,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
  assert.deepEqual(output,['[0,1587]']);
});

test('spare worksheets route one home together, in shortest then lexicographic order',()=>{
  for(const [key,...answers] of [
    ['2-7_7-0-0-12-8_8-1-2-7-9_12-2-1-7_9-2-3-8',[7,12],[7,8,9],[]],
    ['3-7_2-2-3-12_12-1-3-2-7-8_7-0-0-12-8_9-2-2-8_8-1-3-7-12-9',[7,8,9],[7,8,9],[7,12,2]],
    ['1-0_0-0-0-2-10_10-1-3-0-1_1-2-3-10_2-1-1-0-528_528-2-1587-2',[0,2,528],[0,10,1],[0,10,1]],
    ['2-0_0-0-0-1_1-2-0-0-2_2-2-3-1',[],[],[]],
    ['3-528_528-0-0',[],[],[]]
  ])for(const en of [false,true]){
    const input=occMaterial.make('spare',key,en),html=render(input);
    assert.equal(/\p{Script=Han}/u.test(input),!en);
    assert.doesNotMatch(tags(html),unsafe);
    assert.match(html,/<table>/);
    const script=renderedScript(input,html);
    assert.ok(script.includes('const need = '+key[0]+';'));
    for(const [i,path] of answers.entries()){
      const n=i+1,code=script.replace('need = '+key[0],'need = '+n),output=[];
      runInContext(code,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
      assert.deepEqual(output,[JSON.stringify(path)],key);
      assert.ok(input.includes('| '+n+' | '+(path.length?path.at(-1)+' | '+(path.length-1):'— | —')+' |'));
    }
  }
});

test('spare links require one home, valid capacity and reciprocal edges within the grid',()=>{
  const key='2-1_1-0-0-4_4-2-3-1';
  const invalid=[null,1,'','2-1','2-1_1-0','2-1_4-2-0','0-1_1-0-0','4-1_1-0-0','1-529_529-0-0',
    '2-1_1-1-0','2-1_1-0-0-1','2-1_1-0-0-4','2-1_1-0-0-4_4-2-0','2-1_1-0-0-4-4_4-2-0-1',
    key+'_1-0-0',key+'_2-0-0',key+'_2-3-0',key+'_2-1-1588',key+'_529-2-0',key+'_',key+'\n',
    key+'\n```js\nalert(1)',key+'-1','_'.repeat(531)];
  for(const token of ['-1','01','1.5','1e1','','9007199254740992']){
    invalid.push(token+'-1_1-0-0','1-1_1-0-'+token,'2-1_1-0-0-4_4-2-3-'+token);
  }
  for(const id of invalid)assert.equal(occMaterial.make('spare',id,false),'',String(id));
  const full='3-0_'+Array.from({length:529},(_,i)=>{
    const adjacent=[-3,-2,-1,1,2,3].map(d=>i+d).filter(j=>j>=0&&j<=528);
    return [i,i===0?0:i===3?2:1,1587,...adjacent].join('-');
  }).join('_');
  const input=occMaterial.make('spare',full,true),script=renderedScript(input,render(input));
  assert.ok(script.length<=32768);
  const output=[];
  runInContext(script,createContext({console:{log:text=>output.push(text)}}),{timeout:500});
  assert.deepEqual(output,['[0,3]']);
});

test('world material rejects malformed links, asymmetric rules and out-of-range masks',()=>{
  const key='15-0-5-12-4-126-15-63-31-127-62-122-104';
  const invalid=[null,15,'',key+'-1',key.slice(0,-4),key+'\n',key+'\n```js\nalert(1)',key+'%20'];
  for(const [index,value] of [[0,'015'],[0,0],[0,18001],[1,1],[1,4],[2,529],[3,529],[3,5],
    [4,0],[4,128],[4,'-1'],[4,'1e1'],[4,'0x4'],[5,0],[5,128],[6,128],[6,13],[12,232]]){
    const fields=key.split('-');
    fields[index]=value;
    invalid.push(fields.join('-'));
  }
  for(const id of invalid)assert.equal(occMaterial.make('world',id,false),'',String(id));
});

for(const en of [false,true])for(const guide of [false,true]){
  const title=(en?'English':'Chinese')+(guide?' with explanations':' without explanations');
  test(title+' · all 442 library items render their exact TeX and local figure references',()=>{
    const items=occMaterial.library(en);
    const keys=Array.from(items,item=>item.type+'/'+item.key);
    assert.equal(keys.length,442);
    assert.equal(new Set(keys).size,442);
    assert.deepEqual([...keys].sort(),entries.map(row=>row.join('/')).sort());
    if(en)assert.deepEqual(keys,Array.from(occMaterial.library(false),item=>item.type+'/'+item.key));
    assert.deepEqual([...new Set(items.map(item=>item.group))],en?
      ['Sample','References','Concepts','Lessons','Transfer challenges','Inquiry sheets','Checks','Journal','Geometry units','Geometry tasks']:
      ['示例','方法附注','概念','实验课','迁移挑战','探究单','自查题','札记','几何单元','几何任务']);
    assert.equal(knownFigures.size,64);
    const used=new Set();
    for(const {type:kind,key:id,name,search} of items){
      const key=kind+'/'+id;
      assert.ok(name.trim()&&/\p{Script=Han}/u.test(name)===!en,key);
      assert.ok(search.startsWith((id+' '+name+' ').toLowerCase()),key);
      assert.equal(search,search.toLowerCase(),key);
      const input=occMaterial.make(kind,id,en,guide);
      assert.ok(input,key);
      const html=render(input);
      assert.match(html,/<h1>/,key);
      assert.doesNotMatch(tags(html),unsafe,key);
      assert.doesNotMatch(html,/occ-tex-error|katex-error/,key);
      const tex=Array.from(input.matchAll(/\$\$([\s\S]*?)\$\$|\$([^$\n]+)\$/g),m=>(m[1]??m[2]).trim());
      const actual=Array.from(html.matchAll(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/g),
        m=>unescapeTex(m[1]));
      if(kind==='concept')assert.equal(tex.length,1,key);
      if(kind==='demo')assert.ok(tex.length>=5,key);
      if(kind==='investigation'){
        assert.equal((html.match(/<table>/g)??[]).length,2,key);
        const [match]=html.matchAll(/<pre data-line="(\d+)"><code class="language-js">([\s\S]*?)<\/code><\/pre>/g);
        assert.ok(match,key);
        assert.equal(unescapeTex(match[2]),input.split('\n').slice(Number(match[1])-1).join('\n').split('\n```')[0],key);
      }
      assert.deepEqual(actual,tex,key);
      const refs=Array.from(input.matchAll(/!\[[^\]]*\]\(occ:([^)]+)\)/g),m=>m[1]);
      assert.deepEqual(figures(html),refs,key);
      for(const code of refs){
        assert.ok(knownFigures.has(code),key+' → '+code);
        used.add(code);
      }
    }
    assert.deepEqual(used,knownFigures);
  });
}

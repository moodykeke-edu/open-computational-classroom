import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createContext, runInNewContext, Script } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const index = read('index.html');
const catalog = read('catalog.js');
const { labs, notes, concepts, searchLesson, universeLesson, paths, checkpoints, inquiries } = runInNewContext(
  catalog + '\n({labs, notes, concepts, searchLesson, universeLesson, paths, checkpoints, inquiries})', {}, { filename: 'catalog.js' }
);
const lessons = { ...labs, ring: searchLesson, universe: universeLesson };
const publishedOrder = ['maze','ring','ant','sierpinski','proof','texture','noise','timber','rules','polyhedra','golden','universe'];
const transfers = runInNewContext(read('transfer.js') + '\ntransfers');
const guide = runInNewContext(read('teacher.js') + '\nteacherGuide');
const pages = Object.values(labs).map(lab => lab.file);
const experiments = [...pages,'life-lab.html','world-lab.html'];
const worldScripts = ['coordinates.js','rule-graph.js','editor-runner.js','world-grid.js','world-wfc.js','world-flow.js','world-eco.js','world-route.js','world-network.js','world-settlement.js','world-allocation.js','world-trial.js','world-view.js','world-presets.js','world-ui-core.js','world-ui-town.js','world-ui-network.js','universe-bridge.js','tour.js','world-ui.js'];

function bilingual(pair, name) {
  assert.ok(Array.isArray(pair) && pair.length === 2, name);
  assert.match(pair[0], /\p{Script=Han}/u, name + ' Chinese');
  assert.match(pair[1], /[a-z]/i, name + ' English');
  assert.doesNotMatch(pair[1], /\p{Script=Han}/u, name + ' untranslated');
}

test('all ten labs have bilingual worksheets and twelve lessons', () => {
  assert.deepEqual(Object.keys(labs).sort(), ['ant','golden','maze','noise','polyhedra','proof','rules','sierpinski','texture','timber']);
  assert.equal(new Set(pages).size, 10);
  assert.equal(Object.keys(lessons).length, 12);
  for (const [id, lesson] of Object.entries(lessons)) {
    assert.ok(Number.isInteger(lesson.time) && lesson.time > 0, id + '.time');
    for (const key of ['field', 'title', 'task', 'paper', 'check', 'transfer']) {
      bilingual(lesson[key], id + '.' + key);
    }
    for (const key of ['answer', 'debrief']) {
      assert.ok(!Object.hasOwn(lesson, key));
      bilingual(guide[id][key], id + '.' + key);
    }
    if (id !== 'ring') bilingual(lesson.lead, id + '.lead');
  }
});

test('journal entries reference labs and give bilingual prompts and reading links', () => {
  for (const id of ['ant', 'maze', 'sierpinski', 'rules', ...paths.materials.steps, ...paths.zome.steps]) assert.ok(Object.hasOwn(notes, id), id);
  for (const [id, note] of Object.entries(notes)) {
    assert.ok(Object.hasOwn(lessons, id), id);
    for (const key of ['title', 'opening', 'investigate', 'reveal', 'challenge']) {
      bilingual(note[key], id + '.' + key);
    }
    assert.ok(note.links.length > 0, id + '.links');
    for (const [zh, en, href] of note.links) {
      bilingual([zh, en], id + '.links');
      assert.equal(new URL(href).protocol, 'https:', href);
    }
  }
});

test('concepts have bilingual explanations, complete coverage and acyclic prerequisites', () => {
  const covered = new Set();
  for (const [id, lesson] of Object.entries(lessons)) {
    assert.ok(lesson.concepts.length > 0, id);
    assert.equal(new Set(lesson.concepts).size, lesson.concepts.length, id);
    for (const key of lesson.concepts) {
      assert.ok(Object.hasOwn(concepts, key), id + ' → ' + key);
      covered.add(key);
    }
  }
  assert.deepEqual(covered, new Set(Object.keys(concepts)));
  const done = new Set();
  function visit(id, trail) {
    if (done.has(id)) return;
    const trace = [...trail, id].join(' → ');
    assert.ok(Object.hasOwn(concepts, id), 'Unknown prerequisite ' + trace);
    assert.ok(!trail.includes(id), 'Cycle ' + trace);
    const [zh, en, symbol, dependencies, zhText, enText] = concepts[id];
    bilingual([zh, en], id);
    bilingual([zhText, enText], id + '.explanation');
    assert.ok(symbol.trim() && Array.isArray(dependencies), id);
    for (const dep of dependencies) visit(dep, [...trail, id]);
    done.add(id);
  }
  for (const id of Object.keys(concepts)) visit(id, []);
});

test('every lesson belongs to one route and has an answerable transfer problem', () => {
  const seen = new Set();
  for (const path of Object.values(paths)) {
    bilingual(path.title,'path title');
    bilingual(path.aim,'path aim');
    for (const id of path.steps) {
      assert.ok(!seen.has(id), id);
      seen.add(id);
      const q = checkpoints[id];
      for (const key of ['question','evidence','why']) bilingual(q[key],id + key);
      assert.ok(q.before.length && q.before.every(c => lessons[id].concepts.includes(c)),id);
      assert.ok(Number.isInteger(q.correct) && q.options[q.correct],id);
      assert.equal(q.ask.length,q.options.length,id);
      for(const ask of q.ask)bilingual(ask,id);
      for(const k of ['prior','clarify','plan','probe','rescue','reflect'])bilingual(inquiries[id][k],id);
      for(const n of [0,1]){
        assert.equal(new Set(q.ask.map(o=>o[n])).size,q.options.length);
        assert.ok(q.ask.every(a=>a[n]!==q.why[n]));
      }
      for (const n of [0,1]) assert.equal(new Set(q.options.map(o=>o[n])).size,q.options.length);
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(lessons)));
});

test('the first worksheet gives both languages the same stations and grid as the lab',()=>{
  const model=runInNewContext(read('maze-engine.js')+'\nMaze');
  const size=Math.sqrt(model.ids.length);
  assert.equal(labs.maze.time,40);
  for (const lang of [0,1]) {
    const task=labs.maze.task[lang].replaceAll(' ','');
    assert.ok(task.includes(size+'×'+size));
    for(const [i,name] of Object.entries(model.labels)){
      assert.ok(task.includes(name+'('+model.x(+i)+','+model.y(+i)+')'),name);
    }
    const extension=labs.maze.transfer[lang];
    assert.ok(extension.includes('x=0') && extension.includes('x=4'));
  }
});

test('a witnessed eight-step grid route and a lower bound of seven force an even optimum',()=>{
  const quiz=checkpoints.maze;
  assert.ok(labs.maze.concepts.includes('parity'));
  assert.match(quiz.question[0],/上下左右/);
  const feasible=[7,8].filter(n=>n%2===8%2);
  assert.deepEqual(feasible,[8]);
  for(const answer of quiz.options[quiz.correct])assert.equal(answer,String(feasible[0]));
  assert.match(quiz.why[0],/奇偶/);
  assert.match(quiz.why[1],/parity/);
});

const refFiles=['methods-core.js','methods-lab.js','methods-teaching.js','methods.js'];
const ref=runInNewContext([...refFiles,'concept-examples.js'].map(read).join('\n')+
  '\n({methods,methodIds,methodConcepts,methodLessons,lessonMethods,geometryMethods,conceptExamples})');
test('all topics, concepts and investigations lead to bilingual notes, examples and sources',()=>{
  const keys=new Set(ref.methodIds);
  assert.equal(keys.size,26);
  for(const group of [ref.methods,ref.methodLessons,ref.methodConcepts])assert.deepEqual(new Set(Object.keys(group)),keys);
  assert.deepEqual(new Set(Object.keys(ref.conceptExamples)),new Set(Object.keys(concepts)));
  assert.deepEqual(new Set(Object.values(ref.methodConcepts).flat()),new Set(Object.keys(concepts)));
  assert.deepEqual(new Set(Object.keys(ref.lessonMethods)),new Set(Object.keys(lessons)));
  for(const ids of Object.values(ref.lessonMethods))assert.ok(ids.length&&ids.every(k=>keys.has(k)));
  assert.equal(ref.geometryMethods.length,25);
  assert.ok(ref.geometryMethods.every(k=>keys.has(k)));
  for(const [id,pair] of Object.entries(ref.conceptExamples))bilingual(pair,id);
  for(const [id,item] of Object.entries(ref.methods)){
    for(const k of ['title','idea','origin','use','example','pitfall','question','tryIt']){
      bilingual(item[k],id+k);
      for(const value of item[k])assert.doesNotMatch(value,/[<>]/);
    }
    assert.ok(item.links.length,id);
    for(const [zh,en,link] of item.links){
      bilingual([zh,en],id);
      assert.equal(new URL(link).protocol,'https:');
      assert.doesNotMatch(link,/["<>]/);
    }
  }
});
test('reflections are opt-in, preserve earlier revisions and validate restored files',()=>{
  const scope=runInNewContext(['catalog.js','transfer.js','zome.js','growth.js'].map(read).join('\n')+
    '\nconst say=zh=>zh;({readGrowth,keepReflection,reflections,growthFormat})');
  const {readGrowth,keepReflection,reflections,growthFormat:version}=scope;
  assert.equal(reflections.length,0);
  keepReflection('maze',['','','','']);
  assert.equal(reflections.length,0);
  const draft=['first','','','revised'];
  keepReflection('maze',draft);
  keepReflection('maze',draft);
  draft[3]='updated';
  keepReflection('maze',draft);
  keepReflection('25',['project']);
  assert.equal(reflections.length,3);
  assert.equal(reflections[0].lines[3],'revised');
  const json=JSON.stringify({version,entries:reflections});
  assert.deepEqual(readGrowth(json),reflections);
  for(const data of [null,{}, {version,entries:Array(121).fill(reflections[1])},...[
    {id:'__proto__'}, {id:'0'}, {date:'bad'}, {lines:['one']}, {lines:['a'.repeat(601),'','','']},
    {lines:[1,'','','']}, {lines:['','','','']}
  ].map(change=>({version,entries:[{...reflections[0],...change}]}))]){
    assert.throws(()=>readGrowth(JSON.stringify(data)));
  }
  assert.equal(reflections.length,3);
});
const routes = new Set([
  '#investigation/rules', '#investigation/maze', '#evidence', '#convention', '#pilot', '#demo', '#demo/patterns',
  '#transfer',...Object.keys(paths).map(id=>'#transfer/'+id),
  '#labs', '#notes', '#concepts', '#teach', '#path', '#zome', '#methods', '#growth',
  ...ref.methodIds.map(key=>'#methods/'+key),
  ...Object.entries(paths).flatMap(([key,path])=>path.steps.map(id=>'#path/'+key+'/'+id)),
  ...Array.from({length:25},(_,i)=>'#zome/'+String(i+1).padStart(2,'0')),
  ...Object.keys(paths).map(id => '#path/' + id),
  ...Object.keys(notes).map(id => '#note/' + id),
  ...Object.keys(concepts).map(id => '#concepts/' + id),
  ...Object.keys(concepts).map(id => '#study/' + id),
  ...Object.keys(lessons).map(id => '#teach/' + id)
]);

function localLinks(html, from) {
  const links = [];
  for (const [, ref] of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)) {
    const url = new URL(ref.replaceAll('&amp;', '&'), new URL(from, root));
    if (url.protocol === 'https:') continue;
    assert.ok(url.href.startsWith(root.href), from + ' → ' + ref);
    assert.ok(statSync(url).isFile(), ref);
    if (url.hash && url.pathname.endsWith('/index.html')) assert.ok(routes.has(url.hash), ref);
    links.push(url);
  }
  return links;
}

const scriptTags = html => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
const sources = scriptTags(index).map(([, attrs]) => {
  assert.doesNotMatch(attrs, /\b(?:async|module)\b/i);
  return attrs.match(/\bsrc=["']([^"']+)["']/i)?.[1];
});

// Give the classic scripts a shared global scope and collect the markup they render.
function openHome(english, student = false) {
  const location = new URL('index.html' + (english ? '?lang=en' : ''), root);
  const nodes = new Map();
  function find(key) {
    if (!nodes.has(key)) nodes.set(key, {
      innerHTML: '', value:'',scrollIntoView() {}, setAttribute(k,v){this[k]=String(v);},
      querySelectorAll: () => [], querySelector: selector => selector === '.mapping' ? null : find(selector)
    });
    return nodes.get(key);
  }
  const document = { documentElement: {}, querySelector: selector=>selector==='.mapping'?null:find(selector), getElementById: id => find('#' + id) };
  const window = { scrollTo() {}, addEventListener(event, handler) { this[event] = handler; } };
  const context = createContext({ document, window, location, URL, URLSearchParams });
  for (const src of sources) {
    if (student && src === 'teacher.js') continue;
    new Script(read(src), { filename: src }).runInContext(context);
  }
  assert.equal(document.documentElement.lang, english ? 'en' : 'zh-CN');
  return hash => {
    if (hash) {
      location.hash = hash;
      window.hashchange();
    }
    const html = ['nav', '#content', '.pool', '.panel'].map(key => find(key).innerHTML).join('');
    assert.doesNotMatch(html, /\bundefined\b/);
    return { html, links: localLinks(html, 'index.html') };
  };
}

for (const english of [false, true]) {
  test('file entry and all rendered routes in ' + (english ? 'English' : 'Chinese'), () => {
    assert.deepEqual(sources, ['catalog.js','transfer.js','concept-examples.js','zome.js','zome-extensions.js','zome-guides.js',
      'zome-figures-a.js','zome-figures-b.js','zome-reader.js',...refFiles,'reference.js','growth.js','evidence.js','world-grid.js','convention.js','convention-lab.js','editor-material.js','print-work.js','teacher.js','transfer-view.js','editor-runner.js','idea-bench.js','classroom.js']);
    for (const id of ['brand', 'lang', 'content', 'status']) assert.ok(index.includes('id="' + id + '"'));
    localLinks(index, 'index.html');
    const open = openHome(english);
    const student = openHome(english,true);
    const home = open();
    const city = new URL('mission.html?mission=city'+(english?'&lang=en':''),root);
    for(const show of [open, student]){
      assert.ok(show('#labs').links.some(link=>link.href===city.href+'&trials=1'));
      for(const hash of ['#labs','#path/search','#investigation/maze']){
        assert.ok(show(hash).links.some(link=>link.href===city.href),hash+' city mission');
      }
      for(const hash of ['#teach/maze','#path/search']){
        assert.ok(show(hash).links.some(link=>link.hash==='#investigation/maze'),hash+' mission sheet');
      }
      for(const hash of ['#labs','#teach/maze','#path/search']){
        assert.ok(!show(hash).links.some(link=>link.searchParams.get('mission')==='mouse'));
      }
    }
    const cards=[...home.html.matchAll(/<article class="lesson-card"[\s\S]*?<\/article>/g)];
    const ids=cards.map(([card])=>{
      const id=card.match(/href="#teach\/([^"]+)"/)[1];
      const serial=card.match(/class="serial">(\d+)</)[1];
      assert.equal(serial,String(publishedOrder.indexOf(id)+1).padStart(2,'0'),id);
      return id;
    });
    assert.deepEqual(new Set(ids),new Set(publishedOrder));
    assert.ok(open('#labs').links.some(u=>u.hash==='#pilot'));
    assert.ok(!student('#labs').links.some(u=>u.hash==='#pilot'));
    assert.ok(student('#labs').links.some(u=>u.hash==='#evidence'));
    assert.ok(student('#labs').links.some(u=>u.hash==='#convention'));
    assert.match(student('#convention').html,/id="cv-run"/);
    assert.match(open('#pilot').html,/id="pilot-save"/);
    assert.doesNotMatch(student('#pilot').html,/id="pilot-save"/);
    assert.match(student('#evidence').html,/id="ev-try"/);
    for (const show of [open,student]) {
      const homeLinks=show('#labs').links;
      const game=name=>new URL(name+'.html'+(english?'?lang=en':''),root).href;
      const duel=game('tidal-duel');
      for(const [target,ids] of [['#puzzle',['state','change','example']],['#strategy',['seed','sample','experiment','expectation']]]){
        for(const id of ids){
          const drill=show('#study/'+id);
          assert.ok(drill.links.some(link=>link.href===duel+target),id);
          assert.ok(drill.html.includes(english?'Tidal Duel':'潮汐对决'),id);
        }
      }
      const homeUniverse=homeLinks.filter(link=>link.pathname.endsWith('/universe.html'));
      assert.ok(homeUniverse.length>=8,'home links to Universe & shaders');
      assert.ok(homeUniverse.every(link=>link.searchParams.get('lang')===(english?'en':null)));
      const homeBiosphere=homeLinks.filter(link=>link.pathname.endsWith('/biosphere.html'));
      assert.ok(homeBiosphere.length>=7,'home links to Living worlds');
      assert.ok(homeBiosphere.every(link=>link.searchParams.get('lang')===(english?'en':null)));
      const homeLife=homeLinks.filter(link=>link.pathname.endsWith('/life-lab.html'));
      assert.ok(homeLife.length>=5,'home links to Conway’s Life');
      assert.ok(homeLife.every(link=>link.searchParams.get('mode')==='demo'&&link.searchParams.get('lang')===(english?'en':null)));
      const launches=homeLinks.filter(link=>link.pathname.endsWith('/world-lab.html'));
      assert.deepEqual(launches.map(link=>link.searchParams.get('preset')),[null,'primer','river','basin','estuary','seedling','meadow','woodland','hops','ford','trail','knots','strait','beacons','slate','courtyard','hilltown','tideway','doorstep','switchback','inlet','artery','recede','cascade','causeway','levee','ditch','embank','ridge','refuge','crossing','junction','terrace','lagoon','queue','portfolio','lights','drift','harbor','terraces','crossroads','triangle']);
      assert.ok(launches.every(link=>link.searchParams.get('mode')==='demo'&&link.searchParams.get('lang')===(english?'en':null)));
      const stage = show('#demo');
      for(const target of [game('expedition'),game('harbor'),game('territory'),game('channels'),game('shipyard'),game('cargo'),game('oracle'),duel,duel+'#league',duel+'#strategy']){
        assert.ok(homeLinks.some(link=>link.href===target),target);
        assert.ok(stage.links.some(link=>link.href===target),target);
      }
      assert.ok(stage.html.includes(english?'Workbench':'实验台'));
      assert.ok(stage.html.includes(english?'World growth':'世界生成'));
      assert.deepEqual(Array.from(stage.html.matchAll(/class="serial">([^<]+)/g),m=>m[1]),
        Array.from({length:experiments.length+2},(_,i)=>String(i+1).padStart(2,'0')));
      assert.ok(stage.links.some(url=>url.hash==='#demo/patterns'));
      const section=show('#demo/patterns');
      const presets=section.links.filter(url=>url.searchParams.has('preset'));
      assert.equal(new Set(presets.map(url=>url.href)).size,71);
      const expected={ant:['deletions','pair','start18','start741','four','blank'],
        life:['glider','travel','barrier','blinker','block','beacon','r','r-minus','r-plus','acorn','empty',
          'lattice','ripples','lwss','collision','pulsar','pentadecathlon','diehard','ten-cell','gosper'],
        sierpinski:['pascal','rule','chaos','midpoint'],world:['primer','river','basin','estuary','seedling','meadow','woodland','hops','ford','trail','knots','strait','beacons','slate','courtyard','hilltown','tideway','doorstep','switchback','inlet','artery','recede','cascade','causeway','levee','ditch','embank','ridge','refuge','crossing','junction','terrace','lagoon','queue','portfolio','lights','drift','harbor','terraces','crossroads','triangle']};
      for(const [lab,ids] of Object.entries(expected)){
        const group=presets.filter(url=>url.pathname.endsWith('/'+lab+'-lab.html'));
        assert.deepEqual(group.map(url=>url.searchParams.get('preset')),ids);
        assert.ok(group.every(url=>url.searchParams.get('mode')==='demo'&&url.searchParams.get('lang')===(english?'en':null)));
      }
      const biome=stage.links.find(link=>link.pathname.endsWith('/biosphere.html'));
      assert.ok(biome);
      assert.equal(biome.searchParams.get('lang'),english?'en':null);
      const active=stage.links.filter(link=>link.searchParams.get('mode')==='demo');
      const choices=active.filter(link=>!link.searchParams.has('challenge'));
      const challenges=active.filter(link=>link.searchParams.has('challenge'));
      assert.deepEqual(challenges.map(link=>link.searchParams.get('challenge')),['highway','glider','center']);
      for(const url of challenges){
        const file=url.pathname.split('/').pop();
        assert.ok(read(file).includes(url.searchParams.get('challenge')));
        assert.equal(url.searchParams.get('lang'),english?'en':null);
      }
      assert.equal(new Set(choices.map(link=>link.href)).size,experiments.length+1);
      assert.ok(choices.at(-2).pathname.endsWith('/life-lab.html'));
      assert.equal(choices.at(-1).href,launches[0].href);
      assert.equal(choices.filter(link=>link.searchParams.get('lesson')==='2').length,1);
      assert.ok(choices.every(link=>link.searchParams.get('lang')===(english?'en':null)));
      for(const lab of Object.values(labs))assert.ok(choices.some(link=>link.pathname.endsWith('/'+lab.file)));
    }
    const materials = new Set();
    for (const [id, lab] of Object.entries(labs)) {
      assert.ok(home.html.includes(lab.title[Number(english)]), id);
      const url = new URL(lab.file + (english ? '?lang=en' : ''), root);
      assert.ok(home.links.some(link => link.href === url.href), url.href);
    }
    for (const hash of routes) {
      const { html, links } = open(hash);
      for(const link of links.filter(link=>link.pathname.endsWith('/editor.html'))){
        assert.equal(link.searchParams.get('lang'),english?'en':null);
        materials.add(link.hash);
      }
      const [route, id] = hash.split('/');
      if (!id) continue;
      if(route==='#investigation'&&id==='maze'){
        const sheet=student(hash).html;
        const lang=Number(english);
        for(const page of [html,sheet]){
          assert.ok(page.includes(labs.maze.mission.title[lang]));
          assert.equal((page.match(/class="step"/g)??[]).length,5);
          for(const [heading,prompt] of labs.maze.mission.steps){
            assert.ok(page.includes(heading[lang])&&page.includes(prompt[lang]));
          }
          for(const item of ['9×9','27×27','45×45','BFS','DFS','Dijkstra','A*',english?'Forbidden City':'故宫外绕'])assert.ok(page.includes(item));
          assert.ok(page.includes('id="student"')&&page.includes('href="#teach/maze"'));
          const next='mission.html?mission=mouse'+(english?'&lang=en':'');
          assert.ok(page.indexOf('href="'+next+'"')>page.lastIndexOf('class="step"'));
        }
        assert.doesNotMatch(sheet,/id="teacher"|<details/);
        for(const pair of Object.values(guide.maze.mission)){
          bilingual(pair,'map mission teacher notes');
          assert.ok(html.includes(pair[lang])&&!sheet.includes(pair[lang]));
        }
      }
      if(route==='#investigation'&&id==='rules'){
        assert.ok(links.some(link=>link.hash==='#identify'&&link.pathname.endsWith('/rules-lab.html')));
        assert.ok(links.some(link=>link.hash===hash&&link.pathname.endsWith('/editor.html')));
        const handout=student(hash).html;
        assert.ok(handout.includes('R09')&&handout.includes('id="print-rule"'));
        assert.equal((handout.match(/class="five-cells"/g)??[]).length,5);
        assert.ok(handout.includes(english?'Count possible rules':'计算候选数'));
      }
      if(route==='#transfer'){
        const task=transfers[id];
        assert.ok(paths[id].steps.includes(task.lesson));
        assert.ok(paths[id].steps.includes(task.returnTo));
        assert.ok(ref.methodIds.includes(task.method));
        const labs=links.filter(link=>link.hash.startsWith('#trial-'));
        assert.deepEqual(labs.map(link=>link.hash),Array.from(task.trials,row=>'#trial-'+row[0]));
        for(const link of labs){
          assert.equal(link.searchParams.get('lang'),english?'en':null);
          assert.equal(link.searchParams.get('lesson'),id==='search'?'2':null);
          const lab=lessons[task.lesson==='ring'?'maze':task.lesson];
          assert.ok(link.pathname.endsWith('/'+lab.file),link.href);
        }
        assert.equal((html.match(/data-line="/g)??[]).length,task.readings.flat().length+2);
        assert.ok(html.includes('data-keep="T-'+id+'"')&&html.includes('#methods/'+task.method));
        assert.ok(html.includes('#transfer/'+id)&&student(hash).html.includes(task.title[Number(english)]));
        const paper=html.split('class="worksheet inquiry-print transfer-paper"')[1].split('</section>')[0];
        for(const k of ['problem','instruction','change','ask'])assert.ok(paper.includes(task[k][Number(english)]));
        assert.doesNotMatch(paper,/method-note|textarea|<input|data-keep|data-results/);
      }
      if(['#path','#teach','#note','#zome'].includes(route)){
        const labels=[...html.matchAll(/<span class="method-note noprint" role="note"><a href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>/g)];
        assert.ok(labels.length,hash);
        for(const [,href,label] of labels){
          const link=new URL(href,root);
          assert.equal(link.searchParams.get('lang'),english?'en':null);
          assert.match(link.hash,/^#methods\/[a-z]+$/);
          assert.ok(Object.hasOwn(ref.methods,link.hash.slice(9)),href);
          assert.doesNotMatch(label,/ · |[?？]/);
        }
        if(route!=='#note'){
          for(const name of ['polya','socrates'])assert.ok(labels.some(([,link])=>link.endsWith('#methods/'+name)),hash);
        }
      }
      if (route === '#methods'){
        assert.ok(materials.has('#method/'+id),id);
        assert.ok(html.includes(ref.methods[id].title[Number(english)]),id);
      }
      if (route === '#note') assert.ok(html.includes(notes[id].title[Number(english)]), hash);
      if(route==='#note'&&id==='universe'){
        for(const page of [{html,links},student(hash)]){
          assert.ok(page.links.some(link=>link.pathname.endsWith('/universe.html')&&
            link.searchParams.get('model')==='custom'&&link.searchParams.get('lang')===(english?'en':null)));
          assert.ok(page.html.includes(notes.universe.practice.formula));
          for(const pair of notes.universe.practice.steps)assert.ok(page.html.includes(pair[Number(english)]));
        }
      }
      if (route === '#path') for (const step of paths[id].steps) {
        assert.ok(html.includes(checkpoints[step].question[Number(english)]),hash);
        assert.ok(html.includes(checkpoints[step].evidence[Number(english)]),hash);
        assert.ok(html.includes(inquiries[step].probe[Number(english)]),hash);
        assert.ok(html.includes('id="reason-'+step+'" hidden'),hash);
      }
      if (route === '#concepts') {
        assert.ok(html.includes(concepts[id][english ? 5 : 4]), hash);
        assert.ok(links.some(link=>link.hash==='#study/'+id));
      }
      if (route === '#study') {
        const suffix=english?'?lang=en':'';
        for(const page of [{links},student(hash)]){
          const target=new URL('expedition.html'+suffix+'#'+id,root);
          assert.ok(page.links.some(link=>link.href===target.href),hash);
          if(['grid','frontier','bfs'].includes(id)){
            const channel=new URL('channels.html'+suffix,root);
            assert.ok(page.links.some(link=>link.href===channel.href),hash);
          }
          if(['local','change','experiment','symmetry'].includes(id)){
            const harbor=new URL('harbor.html'+suffix,root);
            assert.ok(page.links.some(link=>link.href===harbor.href),hash);
          }
          const strategy={grid:'greedy',graph:'bfs',frontier:'bfs',bfs:'bfs',dfs:'dfs'}[id];
          if(strategy){
            const board=new URL('territory.html'+suffix,root);
            board.searchParams.set('strategy',strategy);
            assert.ok(page.links.some(link=>link.href===board.href),hash);
          }
        }
        const order = [...html.matchAll(/data-concept="([^"]+)"/g)].map(m=>m[1]);
        assert.equal(order.at(-1),id);
        assert.equal(new Set(order).size,order.length);
        for (const [i,key] of order.entries()) {
          for (const dep of concepts[key][3]) assert.ok(order.slice(0,i).includes(dep),key+' needs '+dep);
          assert.ok(key===id || order.slice(i+1).some(k=>concepts[k][3].includes(key)),key);
        }
        assert.ok(links.some(link=>link.pathname.endsWith('-lab.html')),hash);
      }
      if (route === '#teach') {
        const handout = student(hash).html;
        const number=String(publishedOrder.indexOf(id)+1).padStart(2,'0');
        for(const sheet of [html,handout]){
          assert.ok(sheet.includes(`<b>${number} / 12</b>`),hash+' printed folio '+number);
          assert.ok(sheet.includes(`${number}&#x3000;${lessons[id].field[Number(english)]}&#x3000;`),hash+' lesson heading');
          assert.deepEqual([...sheet.matchAll(/<a href="#teach\/([^"]+)" /g)].map(m=>m[1]),publishedOrder);
        }
        assert.doesNotMatch(handout, /id="teacher"|<details/);
        assert.match(handout, /id="student"/);
        for (const key of ['title', 'task', 'paper', 'check', 'transfer']) {
          const prompt = lessons[id][key][Number(english)];
          assert.ok(html.includes(prompt) && handout.includes(prompt), hash + ' ' + key);
        }
        for (const key of ['answer','debrief']) {
          const text = guide[id][key][Number(english)];
          assert.ok(html.includes(text) && !handout.includes(text), hash + ' ' + key);
        }
        const name = id === 'ring' ? labs.maze.file : lessons[id].file;
        assert.ok(links.some(link => link.pathname === new URL(name, root).pathname &&
          link.searchParams.get('lesson') === (id === 'ring' ? '2' : null) &&
          link.searchParams.get('lang') === (english ? 'en' : null)), hash);
      }
    }
    assert.equal(materials.size,442);
    for(const show of [open,student]){
      const conceptsPage=show('#concepts').html;
      for(const key of publishedOrder)assert.ok(conceptsPage.includes(`<option value="${key}">${lessons[key].field[Number(english)]}</option>`),key);
    }
    for(const key of [...Object.keys(lessons),...Array.from({length:25},(_,i)=>i+1)]){
      assert.ok(materials.has('#inquiry/'+key));
    }
    for (const [kind, entries] of Object.entries({concept:concepts, note:notes, lesson:lessons, checkpoint:checkpoints})) {
      for (const key of Object.keys(entries)) assert.ok(materials.has('#'+kind+'/'+key),key);
    }
    for (let i=1;i<=25;i++)assert.ok(materials.has('#unit/'+i));
    assert.equal([...materials].filter(k=>k.startsWith('#task/')).length,258);
  });
}

test('challenge pages load offline scripts in dependency order',()=>{
  for(const [path,names] of [
    ['expedition.html',['catalog','concept-examples','expedition-cards','expedition-puzzles','expedition']],
    ['territory.html',['territory','territory-ui']],
    ['channels.html',['territory','world-grid','world-route','channel-map','channels','channels-ui']],
    ['harbor.html',['territory','world-grid','world-route','tidal-league','harbor-map','harbor','harbor-blocks','harbor-program','harbor-evolution','harbor-view','harbor-studio','harbor-ui']],
    ['shipyard.html',['territory','world-grid','world-route','channel-map','channels','tidal-league','shipyard','shipyard-ui']],
    ['oracle.html',['world-grid','coordinates','oracle','oracle-ui']],
    ['cargo.html',['world-grid','cargo','cargo-ui']],
    ['scout.html',['maze-engine','mission-scenes','mission-art','scout','scout-book','scout-map','scout-ui']],
    ['scout-inquiry.html',['maze-engine','mission-scenes','mission-art','scout','scout-book','scout-map','scout-rules','scout-inquiry']],
    ['lychee.html',['maze-engine','lychee','voyages-pen','lychee-map','lychee-ui']],
    ['atlas.html',['maze-engine','voyages-pen','lychee','lychee-map','voyages','voyages-capacity','voyages-coast','voyages-canal','voyages-stone','voyages-sea','atlas-scenes','atlas-model','atlas-ui']],
    ['voyages.html',['voyages','voyages-capacity','voyages-pen','voyages-coast','voyages-sea','voyages-canal','voyages-stone','voyages-ui']],
    ['tidal-duel.html',['world-grid','tidal-engine','tidal-horizon','tidal-sea','tidal-workshop','tidal-league','tidal-strategy','tidal-app']]
  ]){
    names.splice(-1,0,'editor-runner','idea-bench');
    const html=read(path);
    const scripts=scriptTags(html);
    assert.deepEqual(scripts.map(([,attrs])=>attrs.trim()),names.map(name=>'src="'+name+'.js"'),path);
    new Script(names.map(name=>read(name+'.js')).join('\n'),{filename:path});
    localLinks(html,path);
  }
});

test('labs have classic scripts, one shared toolbar and valid links', () => {
  for (const path of [...experiments,'mission.html']) {
    const html = read(path);
    const scripts = scriptTags(html);
    assert.ok(scripts.length, path);
    const id = path.replace(/(?:-lab)?\.html$/,'');
    const records = scripts.filter(([,attrs])=>/\bsrc\b/i.test(attrs));
    const sources=['src="records.js" data-lab="'+id+'"'];
    if(id==='maze')sources.unshift('src="maze-engine.js"','src="maze-view.js"','src="maze-ui.js"');
    if(id==='mission')sources.unshift('src="maze-engine.js"','src="mission-scenes.js"','src="mission-art.js"','src="mission-ui.js"','src="mission-scale.js"');
    if(id==='world'){
      sources.unshift(...worldScripts.map(file=>'src="'+file+'"'));
      assert.match(html,/\bid="guide"/);
    }
    if(id==='life')sources.unshift('src="editor-runner.js"','src="life-rules.js"');
    if(['life','ant'].includes(id))sources.unshift('src="coordinates.js"',...id==='life'?['src="rule-graph.js"']:[],'src="field.js"');
    if(!['life','world'].includes(id))sources.splice(-1,0,'src="editor-runner.js"');
    sources.splice(-1,0,'src="idea-bench.js"');
    assert.deepEqual(records.map(m=>m[1].trim()),sources,path);
    assert.match(html,/data-explain/,path);
    const combined = scripts.map(([, attrs, code]) => attrs.includes('src=')?read(attrs.match(/src="([^"]+)"/)[1]):code).join('\n');
    for(const api of ['readSetup','restoreSetup'])assert.ok(combined.includes('function '+api+'('),path);
    assert.equal(combined.includes('window.occNotebook='),!['maze','mission','proof','world'].includes(id),path);
    for (const [, attrs] of scripts) assert.doesNotMatch(attrs,/\bmodule\b/i,path);
    new Script(combined, { filename: path });
    assert.match(html, /<button\b[^>]*\bid="lang"/, path);
    assert.match(combined, /URLSearchParams\(location\.search\)/, path);
    assert.match(combined, /\.get\(["']lang["']\)\s*===\s*["']en["']/, path);
    assert.match(combined, /\?lang=en/, path);
    assert.ok(localLinks(html, path).some(url => url.href === new URL('index.html', root).href), path);
  }
});

const privatePath=/(?:\b[a-z]:[\\/]|file:\/\/|\/(?:Users|home|mnt|root)\/|\.local[\\/]|(?<!\\)\\\\[^\\\s]+\\(?!\\)|\\\\\\\\[^\\\s]+\\\\)/i;
test('both raw and JS-escaped network paths are caught without treating adjacent TeX commands as a share',()=>{
  for(const ref of ['\\\\server\\course','\\\\\\\\server\\\\course','E:\\course','file:///notes']){
    assert.match(ref,privatePath);
  }
  assert.doesNotMatch('\\\\cos\\\\theta',privatePath);
});
test('offline pages avoid remote resource loads and private filesystem paths', () => {
  const files = new Set(readdirSync(root).filter(name => name.endsWith('.html')));
  for (const page of [...files]) {
    for (const [,attrs] of scriptTags(read(page))) {
      const src = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
      if (!src) continue;
      const url = new URL(src,root);
      assert.ok(url.href.startsWith(root.href), page + ' → ' + src);
      files.add(url.pathname.slice(root.pathname.length));
    }
  }
  for (const file of files) {
    const text = read(file);
    if (file === 'vendor/editor.js') {
      // Embedded grammars contain escaped TeX, the CSS keyword "@import" and KaTeX parser.fetch().
      assert.doesNotMatch(text, /\b[a-z]:[\\/]|file:\/\/|\/(?:Users|home|mnt|root)\/|\.local[\\/]|(?<!\\)\\\\[\w.-]+\\[\w.-]|\\\\\\\\[\w.-]+\\\\[\w.-]/i, file);
      assert.doesNotMatch(text, /\bfetch\s*\((?!\s*\))|@import\s/i, file);
    } else {
      assert.doesNotMatch(text, privatePath, file);
      assert.doesNotMatch(text, /\bfetch\s*\(|@import\b/i, file);
    }
    assert.doesNotMatch(text, /\b(?:import|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(/i, file);
    assert.doesNotMatch(text, /(?:\b(?:src|srcset|poster)\s*=|<link\b[^>]*\bhref\s*=|url\()\s*["']?(?:https?:)?\/\//i, file);
  }
});

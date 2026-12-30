import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext, runInNewContext } from 'node:vm';

const context=createContext({TextEncoder,btoa});
for (const filename of ['catalog.js','transfer.js','concept-examples.js','zome.js','zome-extensions.js','zome-guides.js','methods-core.js','methods-lab.js','methods-teaching.js','methods.js','editor-material.js']) {
  const code=readFileSync(new URL('../'+filename,import.meta.url),'utf8');
  runInContext(code,context,{filename});
}
const { labs, searchLesson, notes, concepts, checkpoints, zomeUnits, zomeExtensions, zomeGuides,
  occMaterial:{make} }=runInContext(
  '({labs,searchLesson,notes,concepts,checkpoints,zomeUnits,zomeExtensions,zomeGuides,occMaterial})',context);
const figures=new Set(['P25',...zomeUnits.flatMap((unit,i)=>unit.activities.map((_,j)=>(i+1)+'.'+(j+1)))]);

test('portable Markdown carries a diagram once, preserving code examples and trailing spaces',()=>{
  const {portable,localize}=runInContext('occMaterial',context);
  const example='~~~md\n![example](occ:9.1)\n![another][occ:7.3]\n~~~';
  const text='![A](occ:7.3)  \n\n![B](occ:7.3)\n'+example+'\n';
  const encoded=portable(text,code=>'<svg>'+code+'</svg>');
  assert.equal(encoded.split('data:image/svg+xml').length,2);
  assert.ok(encoded.includes(example));
  assert.equal(localize(encoded),text);
  assert.equal(localize(encoded.trimEnd()),text);
  assert.equal(localize(example),example);
});

function checkPage(text,en) {
  assert.match(text,/^# .+\n\n> OCC · /);
  assert.match(text,/Open Computational Classroom contributors · \[CC BY 4\.0\]\(https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/\)\s*$/);
  assert.doesNotMatch(text,/undefined|\[object Object\]|<script\b|!\[[^\]]*]\((?!occ:)/i);
  if (en) assert.doesNotMatch(text,/\p{Script=Han}/u);
  else assert.match(text,/\p{Script=Han}/u);
  for (const [,alt,code] of text.matchAll(/!\[([^\]]*)]\(occ:([^)]*)\)/g)) {
    assert.ok(figures.has(code),code);
    assert.match(alt,en?/[A-Za-z]/:/\p{Script=Han}/u,code);
  }
}

test('only exact catalogue keys are accepted, without narrowing or coercing input',()=>{
  for (const kind of ['lesson','checkpoint','unit','task','concept','note','inquiry','method','transfer','investigation']) {
    for (const value of ['','__proto__','toString','constructor','prototype','hasOwnProperty',
      'missing','1.1\n','01','1.0','P01','25.1','25AA','99Z',null,undefined,1,{},['1'],Symbol()]) {
      assert.equal(make(kind,value,false,true),'');
    }
  }
  for (const kind of ['__proto__','constructor','toString','missing',null,undefined,{}]) {
    assert.equal(make(kind,'dual',true),'');
  }
  assert.equal(make('task','1',false),'');
  assert.equal(make('unit','1A',true),'');
  assert.equal(make('unit','P1',false),'');
  assert.equal(make('task','P26',true),'');
  assert.equal(make('transfer','T-proof',false),'');
  assert.equal(make('inquiry','T-proof',true),'');
  assert.equal(make('investigation','rules ',true),'');
  assert.equal(make('task','1.1',false,'true'),make('task','1.1',false));
});

for (const en of [false,true]) {
  const pick=pair=>pair[Number(en)];
  const lang=en?'EN':'ZH';
  test(lang+' transfer drafts follow reflection order, normalize readings and keep the blank sheet free of answers',()=>{
    const {inquiry,transfers,transferLabels}=runInContext('({inquiry:occMaterial.inquiry,transfers,transferLabels})',context);
    const settings={search:'8',proof:'010',materials:'001011',zome:'4'};
    assert.deepEqual(Object.keys(transfers),Object.keys(settings));
    assert.equal(inquiry('T-__proto__',en),null);
    for(const [id,item] of Object.entries(transfers)){
      const labels=transferLabels(id,en),sheet=inquiry('T-'+id,en);
      assert.equal(sheet.unit,false);
      assert.equal(sheet.title,pick(item.title));
      assert.deepEqual(sheet.steps.map(step=>step.cue),labels);
      const blank=make('transfer',id,en),guided=make('transfer',id,en,true);
      checkPage(blank,en);
      assert.ok(blank.includes('T-'+id));
      for(const key of ['title','problem','instruction','change','ask','further'])assert.ok(blank.includes(pick(item[key])),key);
      assert.ok(!blank.includes(pick(item.hint))&&guided.includes(pick(item.hint)));
      assert.ok(blank.includes('**'+pick(item.control)+'**　……'));
      const input=item.readings.flat().map(value=>String(value).replace('.',','));
      const lines=['claim',...input,settings[id],'revised'];
      assert.equal(lines.length,labels.length);
      const draft=make('transfer',id,en,false,lines);
      for(const [i,row] of item.readings.entries()){
        const name=item.trials[i][1+Number(en)];
        assert.ok(blank.includes('| '+name+' | '+'… | '.repeat(row.length).trimEnd()),id);
        assert.ok(draft.includes('| '+name+' | '+row.join(' | ')+' |'),id);
      }
      assert.ok(draft.includes('**'+pick(item.control)+'**　'+settings[id]),id);
      assert.match(draft,/claim[\s\S]+revised/);
      assert.equal(make('transfer',id,en,false,Array(labels.length).fill('')),blank);
      assert.equal(make('transfer',id,en,false,Array(labels.length).fill('').map((_,i)=>i&&i<labels.length-1?'99999':'')),blank);
    }
  });
  test(lang+' inquiry sheets separate a conjecture, a plan, evidence and revision from solutions',()=>{
    const {inquiries,zomeInquiry}=runInContext('({inquiries,zomeInquiry})',context);
    const ids=[...Object.keys(checkpoints),...zomeUnits.map((_,i)=>String(i+1))];
    const prompts=new Set();
    for(const id of ids){
      const q=inquiries[id]??zomeInquiry[id];
      const draft=make('inquiry',id,en);
      checkPage(draft,en);
      assert.doesNotMatch(draft,/波利亚|苏格拉底|Pólya|Socrat|#methods\//i);
      assert.equal((draft.match(/^## /gm)||[]).length,4);
      let previous=-1;
      for(const key of ['prior','plan','probe','reflect']){
        const text=pick(q[key]);
        assert.match(text,en?/\?$/:/？$/);
        assert.ok(draft.indexOf(text)>previous,id+key);
        previous=draft.indexOf(text);
        prompts.add(text);
      }
      if(q.rescue){
        assert.ok(!draft.includes(pick(q.rescue))&&!draft.includes(pick(checkpoints[id].why)));
        assert.ok(make('inquiry',id,en,true).includes(pick(q.rescue)));
      }
    }
    assert.equal(prompts.size,148);
  });
  test(lang+' units and all 258 individual tasks retain page references, figures and optional guides',()=>{
    const seen=new Set();
    for (const [i,unit] of zomeUnits.entries()) {
      const n=i+1;
      const full=make('unit',String(n),en);
      const guided=make('unit',String(n),en,true);
      checkPage(full,en);
      checkPage(guided,en);
      const items=[
        ['P'+n,unit.page,unit.project],
        ...unit.activities.map(([page,...pair],j)=>[n+'.'+(j+1),page,pair,zomeGuides[i][j]]),
        ...zomeExtensions[i].map(([page,...pair],j)=>[n+String.fromCharCode(65+j),page,pair])
      ];
      for (const [code,page,pair,guide] of items) {
        const single=make('task',code,en);
        const answer=make('task',code,en,true);
        seen.add(code);
        for (const text of [single,answer,full,guided]) {
          if (text===single || text===answer) checkPage(text,en);
          assert.ok(text.includes(pick(unit.title)) && text.includes(pick(pair)),code);
          assert.ok(text.includes(code) && text.includes('p. '+page),code);
          assert.equal(text.includes('](occ:'+code+')'),figures.has(code),code);
        }
        if (guide) {
          assert.ok(!single.includes(pick(guide)) && !full.includes(pick(guide)),code);
          assert.ok(answer.includes(pick(guide)) && guided.includes(pick(guide)),code);
        } else assert.equal(answer,single);
      }
      assert.equal((full.match(/!\[/g)||[]).length,n===25?1:unit.activities.length);
    }
    assert.equal(seen.size,258);
    assert.equal(figures.size,64);
  });

  test(lang+' each concept contains its notation, meaning and prerequisites',()=>{
    for (const [id,concept] of Object.entries(concepts)) {
      const text=make('concept',id,en);
      checkPage(text,en);
      assert.ok(text.includes(pick(concept)) && text.includes(concept[en?5:4]),id);
      assert.match(text,/\$\$\n[^\n$]+\n\$\$/);
      for (const prior of concept[3]) assert.ok(text.includes(pick(concepts[prior])),id);
    }
    assert.match(make('concept','dual',en),/\\longleftrightarrow/);
    assert.match(make('concept','goldenRatio',en),/\\sqrt\{5\}/);
  });

  test(lang+' journal prompts and citations survive while explanations are opt-in',()=>{
    for (const [id,note] of Object.entries(notes)) {
      const text=make('note',id,en);
      checkPage(text,en);
      for (const field of ['title','opening','investigate','challenge']) assert.ok(text.includes(pick(note[field])),id);
      for (const link of note.links) assert.ok(text.includes('['+pick(link)+']('+link[2]+')'),id);
      assert.ok(!text.includes(pick(note.reveal)),id);
      assert.ok(make('note',id,en,true).includes(pick(note.reveal)),id);
    }
  });

  test(lang+' every lesson and standalone checkpoint works without teacher.js',()=>{
    for (const [id,lesson] of Object.entries({...labs,ring:searchLesson})) {
      const check=checkpoints[id];
      const full=make('lesson',id,en);
      for (const key of ['task','paper','check','transfer']) assert.ok(full.includes(pick(lesson[key])),id);
      assert.ok(full.includes(pick(check.evidence)),id);
      assert.match(full,/\| --- \| --- \| --- \| --- \|/);
      for (const kind of ['lesson','checkpoint']) {
        const blank=make(kind,id,en);
        const guided=make(kind,id,en,true);
        checkPage(blank,en);
        checkPage(guided,en);
        assert.ok(blank.includes(pick(check.question)) && !blank.includes(pick(check.why)),id);
        check.options.forEach(pair=>assert.ok(blank.includes(pick(pair)),id));
        const label=String.fromCharCode(65+check.correct)+'. '+pick(check.options[check.correct]);
        assert.ok(guided.includes('**'+label+'**') && guided.includes(pick(check.why)),id);
        assert.equal(blank,make(kind,id,en),id);
      }
    }
  });

  test(lang+' inverse rules exercise runs independently and keeps both trials for every second seed',()=>{
    const blank=make('investigation','rules',en),guided=make('investigation','rules',en,true);
    checkPage(blank,en);
    checkPage(guided,en);
    assert.ok(blank.startsWith('# '+pick(['从图案反推规则','Inferring a rule from its pattern'])+'\n'));
    assert.doesNotMatch(blank,/\b(?:90|218)\b|[01]{3}→[01]/);
    assert.equal((blank.match(/\| \? /g)??[]).length,24);
    assert.equal(make('investigation','rules',en,'true'),blank);
    for(const term of ['000→0','001→1','010→0','100→1','101→0','011→1','111→0','110→1',
      '$x+n$','$x+(n+1)$','218','18+8+64=90'])assert.ok(guided.includes(term),term);
    const js=blank.match(/```js\n([\s\S]+?)\n```/)[1];
    assert.ok(guided.includes(js));
    function run(seed){
      const out=[];
      const code=js.replace('const seed = "011";','const seed = '+JSON.stringify(seed)+';');
      runInNewContext(code,{console:{log:(...args)=>out.push(args)}},{timeout:1000});
      return out;
    }
    const model=readFileSync(new URL('../rules-lab.html',import.meta.url),'utf8')
      .match(/<script id="rules-model">([\s\S]*?)<\/script>/)[1];
    const rules=runInNewContext(model+'\nRules');
    const single=[18,26,82,90,146,154,210,218];
    const first=single.concat(single.map(n=>n+32)).sort((a,b)=>a-b);
    const results=[single,single,single,[90,218],single,single,[90,218],[90]];
    const label=pick(['候选编号','Candidate rules']);
    for(const [index,expected] of results.entries()){
      const seed=rules.bits(index);
      const out=run(seed);
      const row=rules.run(90,index,1).rows[1].slice(rules.radius-2,rules.radius+3).join('');
      assert.deepEqual(out,[
        ['00100','→','01010','000→0  001→1  010→0  100→1  000→0'],
        [label,first.join(', ')],
        ['01010','→','10001','001→1  010→0  101→0  010→0  100→1'],
        [label,single.join(', ')],
        ['0'+seed+'0','→',row,Array.from(row,(v,i)=>('00'+seed+'00').slice(i,i+3)+'→'+v).join('  ')],
        [label,expected.join(', ')]
      ],seed);
    }
    for(const seed of ['01','0000','120','toString',111,['001']])assert.throws(()=>run(seed),/0.*1/);
  });

  test(lang+' editable demo produces the predicted angle changes with console alone',()=>{
    const text=make('demo','any',en);
    checkPage(text,en);
    assert.match(text,/\(occ:10\.1\)/);
    assert.match(text,/\| ---: \| ---: \| ---: \| --- \|/);
    assert.match(text,/\$\\alpha\$/);
    assert.match(text,/\$\$\n\\alpha=\\frac/);
    const js=text.match(/```js\n([\s\S]+?)\n```/)[1];
    const html=text.match(/```html\n([\s\S]+?)\n```/)[1];
    assert.match(html,/<figure>[\s\S]*<\/figure>/);
    assert.doesNotMatch(html,/<script\b|\bon\w+=|(?:src|href)=/i);
    function run(code) {
      const rows=[];
      runInNewContext(code,{console:{log:(...args)=>rows.push(args.join(' '))}},{timeout:1000});
      return rows.map(row=>Number(row.match(/(-?\d+)°$/)[1]));
    }
    assert.deepEqual(run(js),[180,120,60,0]);
    assert.deepEqual(run(js.replace('const n = 3','const n = 4')),[90,0,-90,-180]);
  });
}

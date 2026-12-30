import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

// Printed pages, independent of the reader data. Each extension pair ends a run
// of letters on one page, with A = 1. Unit 25 opens one page before 25A.
const reference = [
  [1, [3,4,6], [[5,8]]],
  [9, [11,12], [[6,13]]],
  [15, [18,19,21,22], [[7,23]]],
  [25, [26], [[4,28]]],
  [29, [30,32,34], [[4,35],[5,36]]],
  [37, [39,41], [[5,43],[6,44]]],
  [45, [47,49,51], [[5,53]]],
  [55, [57,59], [[4,60],[6,61]]],
  [63, [65,66,67], [[5,69]]],
  [71, [73,76], [[5,78]]],
  [79, [80,81,82], [[4,83],[6,84],[8,85]]],
  [87, [93,94,95], [[5,97],[8,98]]],
  [99, [101,104,106], [[6,108]]],
  [109, [110,112,114], [[6,116],[10,117]]],
  [119, [120,121], [[3,122]]],
  [123, [125,128,130], [[5,132],[10,133]]],
  [135, [136,137], [[3,138]]],
  [139, [142,144,146], [[4,147]]],
  [149, [151,153], [[5,156],[8,157]]],
  [159, [161,163,166], [[5,169],[7,170]]],
  [173, [175,178,179,180], [[6,182]]],
  [183, [184,186], [[7,188],[8,189]]],
  [191, [192,194,196], [[5,198]]],
  [199, [200,203], [[4,204]]],
  [205, [], [[8,206],[11,207],[16,208],[20,209],[25,210],[26,211]]]
];

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const context = createContext({ en: false });
runInContext('const t = pair => pair[Number(en)]', context);
for (const filename of ['zome.js','zome-extensions.js','zome-guides.js',
  'zome-figures-a.js','zome-figures-b.js','zome-reader.js']) {
  runInContext(read(filename), context, { filename });
}
const { zomeUnits, zomeExtensions, zomeGuides, zomeTopics, zomeStages,
  zgTasks, zgAll, zgDecode, zgDiagram } = runInContext(
  '({zomeUnits,zomeExtensions,zomeGuides,zomeTopics,zomeStages,zgTasks,zgAll,zgDecode,zgDiagram})',context);

function bilingual(pair, code) {
  assert.equal(pair.length, 2, code);
  assert.match(pair[0], /\p{Script=Han}/u, code + ' Chinese');
  assert.match(pair[1], /[a-z]/i, code + ' English');
  assert.doesNotMatch(pair[1], /\p{Script=Han}/u, code + ' untranslated');
}

test('five stages contain 25 projects and 63 guided activities at their printed locations', () => {
  assert.equal(zomeStages.length, 5);
  zomeStages.forEach((pair,i)=>bilingual(pair,'stage '+(i+1)));
  for (const rows of [zomeUnits,zomeTopics,zomeGuides,zomeExtensions,zgTasks]) assert.equal(rows.length,25);
  assert.equal(zomeUnits.flatMap(unit=>unit.activities).length,63);
  for (const [i,[page,pages,runs]] of reference.entries()) {
    const n=i+1, unit=zomeUnits[i];
    bilingual(zomeTopics[i].slice(0,2), 'topic '+n);
    bilingual(unit.title, 'title '+n);
    bilingual(unit.project, 'P'+n);
    assert.equal(unit.page,page,'unit '+n);
    assert.equal(unit.explore,n===25 ? 205 : runs[0][1],'explorations '+n);
    assert.deepEqual(Array.from(unit.activities,row=>row[0]),pages,'activities '+n);
    assert.equal(zomeGuides[i].length,pages.length,'guide count '+n);
    unit.activities.forEach((row,j)=>{
      const code=n+'.'+(j+1);
      bilingual(row.slice(1),code);
      bilingual(zomeGuides[i][j],code+' guide');
    });
  }
});

const expected = reference.map(([,pages,runs],i)=>[
  ...pages.map((_,j)=>(i+1)+'.'+(j+1)),
  ...Array.from({length:runs.at(-1)[0]},(_,j)=>(i+1)+String.fromCharCode(65+j)),
  'P'+(i+1)
]);

test('170 lettered prompts map to their own pages and 258 progress keys are unambiguous', () => {
  assert.equal(zomeExtensions.flat().length,170);
  for (const [i,[,pages,runs]] of reference.entries()) {
    const unit=zomeExtensions[i];
    assert.equal(unit.length,runs.at(-1)[0],'extension count '+(i+1));
    unit.forEach(([page,...pair],j)=>{
      const code=expected[i][pages.length+j];
      assert.equal(page,runs.find(([end])=>j<end)[1],code);
      bilingual(pair,code);
    });
    assert.deepEqual([...zgTasks[i]],expected[i],'keys '+(i+1));
  }
  assert.equal(zgAll.size,258);
  assert.deepEqual(new Set(zgAll),new Set(expected.flat()));
});

test('a complete fieldbook survives import with literal notes and independent copies', () => {
  const notes=Array(25).fill('');
  notes[0]='<b>one edge</b> & 两张面';
  notes[24]='图'.repeat(480);
  const done=expected.flat();
  const raw=JSON.stringify({version:'occ-geometry-1',done,notes});
  const restored=zgDecode(raw);
  assert.deepEqual([...restored.done],done);
  assert.deepEqual([...restored.notes],notes);
  restored.done.delete('P25');
  restored.notes[24]='';
  assert.ok(zgDecode(raw).done.has('P25'));
  assert.equal(zgDecode(raw).notes[24],notes[24]);
});

test('invalid imports reject the entire file including a corrupt final note or key', () => {
  const base={version:'occ-geometry-1',done:['1.1','25Z','P25'],notes:Array(25).fill('')};
  for (const raw of ['','{','null','[]','{}','false']) assert.throws(()=>zgDecode(raw));
  for (const patch of [
    {version:'occ-observations-1'}, {version:2}, {done:null}, {done:'P25'},
    {done:['P25','P25']}, {done:[...expected.flat(),'P1']}, {notes:null},
    {notes:base.notes.slice(1)}, {notes:[...base.notes,'']},
    ...['25.1','1.4','1F','25AA','01A','P0','P26','__proto__',1,null,{}].map(
      key=>({done:[...base.done,key]})),
    ...['x'.repeat(481),1,null,[],{}].map(value=>({notes:[...base.notes.slice(1),value]}))
  ]) assert.throws(()=>zgDecode(JSON.stringify({...base,...patch})),/Invalid fieldbook/);
});

const license='https://creativecommons.org/licenses/by/4.0/';
const credit='Open Computational Classroom contributors';

function inspectSvg(svg, title, english) {
  assert.match(svg,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" [^>]*viewBox="0 0 300 190"[^>]*>.*<\/svg>$/s,title);
  assert.ok(svg.includes('aria-label="'+title+'"') && svg.includes('<title>'+title+'</title>'),title);
  if (english) assert.doesNotMatch(svg,/\p{Script=Han}/u,title);
  const metadata=svg.match(/<metadata>([^<]+)<\/metadata>/)?.[1];
  for (const item of [license,credit,'CC BY 4.0']) assert.ok(metadata?.includes(item),title+' '+item);
  // The namespace and the attribution link identify the document. Neither loads resources.
  const content=svg.replace('xmlns="http://www.w3.org/2000/svg"','').replace(license,'');
  assert.doesNotMatch(content,/<(?!\/?(?:svg|title|metadata|rect|g|path|circle|polygon|text)\b)/i,title);
  assert.doesNotMatch(content,/\s(?:[\w-]+:)?(?:src|href|on\w+|style)\s*=|url\s*\(|@import|(?:https?|file|data|javascript):/i,title);
  assert.doesNotMatch(content,/NaN|Infinity|undefined|\bnull\b|&(?!(?:lt|gt|amp|quot|apos);)/,title);
  assert.match(content,/<text\b[^>]*>[^<]+<\/text>/,title);
  assert.match(content,/<path\b[^>]* d="M[-\d.]+,[-\d.]+/,title);
  const points=content.matchAll(/(?:[ML](-?[\d.]+),(-?[\d.]+)|\bc?x="(-?[\d.]+)" c?y="(-?[\d.]+)")/g);
  for (const [,a,b,x,y] of points) {
    const u=Number(a??x),v=Number(b??y);
    assert.ok(u>=0 && u<=300 && v>=0 && v<=190,title+' point '+u+','+v);
  }
  return [...content.matchAll(/<(?:path|circle|polygon)\b[^>]*>/g)].map(m=>m[0]).join('');
}

test('128 licensed offline figures include P25 and preserve the same geometry across languages', () => {
  const terms=read('CONTENT-LICENSE.txt');
  for (const item of [license,credit,'CC BY 4.0']) assert.ok(terms.includes(item),item);
  const seen=new Set();
  for (const [i,[,pages]] of reference.entries()) {
    const n=i+1;
    for (let part=1;part<=(n===25?1:pages.length);part++) {
      const code=n===25?'P25':n+'.'+part;
      const geometry=[false,true].map(english=>{
        context.en=english;
        const title=zomeTopics[i][Number(english)]+' · '+code;
        return inspectSvg(zgDiagram(n,part),title,english);
      });
      assert.equal(geometry[0],geometry[1],code+' translated geometry');
      assert.ok(!seen.has(geometry[0]),code+' repeated geometry');
      seen.add(geometry[0]);
    }
  }
  assert.equal(seen.size,64);
});

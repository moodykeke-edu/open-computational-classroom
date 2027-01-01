import assert from 'node:assert/strict';
import {attachNotebook} from './record-display.mjs';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext, Script} from 'node:vm';

const read = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
const page = read('rules-lab.html');
const scripts = [...page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const Rules = runInNewContext(scripts.find(m=>m[1].includes('id="rules-model"'))[2]+'\nRules');
const triangle = read('sierpinski-lab.html').match(/<script id="sierpinski-model">([\s\S]*?)<\/script>/)[1];
const rule90Rows = runInNewContext(triangle+'\nrule90Rows');
const triples = ['000','001','010','011','100','101','110','111'];
const width = 65, radius = 32;

test('classic scripts compile with the shared notebook and rule lab', () => {
  assert.equal(scripts.length, 5);
  assert.deepEqual(scripts.filter(m=>/\bsrc=/.test(m[1])).map(m=>m[1].trim()),
    ['src="editor-runner.js"','src="idea-bench.js"','src="records.js" data-lab="rules"']);
  new Script(scripts[0][2]+'\n'+scripts[1][2]+'\n'+read('records.js'));
  assert.match(page,/<div id="record"><\/div>/);
  assert.doesNotMatch(page,/<link[^>]*\bhref=|@import|\bfetch\(/i);
  assert.equal(Rules.width,width);
  assert.equal(Rules.radius,radius);
});

// Start with a wide strip. Discard the two cells with unknown neighbours on each
// update. Even at the last step the complete visible window still has exact data.
function reference(rule,seed,limit) {
  const table = rule.toString(2).padStart(8,'0');
  const side = '0'.repeat(radius-1+limit);
  let strip = side + triples[seed] + side;
  const rows = [strip.slice(limit,limit+width)], words = [], counts = Array(8).fill(0);
  for (let n=1;n<=limit;n++) {
    const margin = limit-n;
    let next = '', reads = '';
    for (let i=0;i+2<strip.length;i++) {
      const word = triples.indexOf(strip.slice(i,i+3));
      next += table[7-word];
      if (i>=margin && i<margin+width) {
        reads += word;
        counts[word]++;
      }
    }
    strip = next;
    rows.push(strip.slice(margin,margin+width));
    words[n] = reads;
  }
  return {rows,words,counts};
}

function expected(a,b) {
  let first = null, differences = 0;
  const totals = a.rows.map((row,n)=>{
    const other = b.rows[n];
    let diff = 0;
    for (let i=0;i<width;i++) {
      if (row[i] === other[i]) continue;
      if (!first) first = {row:n,x:i-radius,word:Number(b.words[n][i])};
      diff++;
    }
    differences += diff;
    return [n,row.split('1').length-1,other.split('1').length-1,diff];
  });
  return {totals,differences,first};
}

test('all 256 rules × 8 seeds agree with the wider strip at every visible site for 31 updates', () => {
  for (let seed=0;seed<8;seed++) {
    const a = reference(90,seed,31);
    for (let rule=0;rule<256;rule++) {
      const tag = 'rule '+rule+', seed '+triples[seed];
      const b = reference(rule,seed,31);
      const actual = Rules.compare(rule,seed,31);
      assert.equal(actual.B.rows.length,32,tag);
      assert.equal(actual.B.words.length,32,tag);
      for (let n=0;n<=31;n++) {
        assert.equal(actual.B.rows[n].join(''),b.rows[n],tag+' row '+n);
        if (n) assert.equal(actual.B.words[n].join(''),b.words[n],tag+' lookup row '+n);
      }
      assert.deepEqual([...actual.B.counts],b.counts,tag);
      assert.equal(actual.B.counts.reduce((sum,n)=>sum+n,0),width*31,tag);
      const result = expected(a,b);
      assert.deepEqual(Array.from(actual.totals,row=>[...row]),result.totals,tag);
      assert.equal(actual.differences,result.differences,tag);
      assert.deepEqual(actual.first && {...actual.first},result.first,tag);
    }
  }
});

test('grid parity transfers to Rule 90 from a single origin and fails for a wider seed',()=>{
  const single=Rules.run(90,2,31);
  for(const [n,row] of single.rows.entries()){
    row.forEach((v,i)=>{if(v)assert.equal(Math.abs(i-radius)%2,n%2)});
  }
  const wide=Rules.run(90,7,31);
  assert.equal(wide.rows[1][radius+2],1);
});

test('the single-cell Rule 90 plot matches the dedicated Sierpinski implementation cell by cell', () => {
  const triangleRows = rule90Rows(32);
  const {A,B,first,differences} = Rules.compare(90,2,31);
  assert.equal(first,null);
  assert.equal(differences,0);
  for (let n=0;n<=31;n++) {
    assert.equal(triangleRows[n].length,width);
    for (let i=0;i<width;i++) {
      assert.equal(A.rows[n][i],triangleRows[n][i]);
      assert.equal(B.rows[n][i],triangleRows[n][i]);
      if (A.rows[n][i]) assert.equal(Math.abs(i-radius-n)%2,0);
    }
  }
});

test('first means earliest row then leftmost x, including delayed and edge differences', () => {
  for (const [rule,seed,row,x,word] of [
    [88,2,1,-1,1], [94,2,1,0,2], [74,2,1,1,4], [122,2,2,0,5], [9,0,1,-32,0]
  ]) {
    const result = Rules.compare(rule,seed,row);
    assert.deepEqual({...result.first},{row,x,word});
    assert.equal(result.A.words[row][radius+x],word);
    assert.equal(result.B.words[row][radius+x],word);
    assert.notEqual(result.A.rows[row][radius+x],result.B.rows[row][radius+x]);
  }
  assert.equal(Rules.compare(122,2,1).first,null);
  const alternating = Rules.run(9,0,31);
  for (let n=0;n<=31;n++) assert.equal(alternating.rows[n].join(''),String(n%2).repeat(width));
  assert.deepEqual([...alternating.counts],[16*width,0,0,0,0,0,0,15*width]);
});

test('one edit can stay unused with a single black cell and activate with a triple', () => {
  const single = Rules.compare(218,2,31);
  assert.equal(single.first,null);
  assert.equal(single.differences,0);
  assert.equal(single.B.counts[7],0);
  assert.deepEqual([...single.B.counts],[...single.A.counts]);
  const triple = Rules.compare(218,7,31);
  assert.deepEqual({...triple.first},{row:1,x:0,word:7});
  assert.equal(triple.differences,601);
  assert.equal(triple.B.counts[7],961);
  assert.equal(Rules.compare(94,2,31).differences,431);
});

test('every proposed rule agrees with all observed cells, for each choice of second trial',()=>{
  const target=reference(90,2,2);
  const center=(data,n)=>data.rows[n].slice(radius-2,radius+3);
  for(let seed=0;seed<8;seed++){
    const extra=reference(90,seed,1);
    const {seen,stages}=Rules.identify(seed);
    const expected=[[],[],[]];
    for(let rule=0;rule<256;rule++){
      const first=reference(rule,2,2);
      if(center(first,1)!==center(target,1))continue;
      expected[0].push(rule);
      if(center(first,2)!==center(target,2))continue;
      expected[1].push(rule);
      if(center(reference(rule,seed,1),1)===center(extra,1))expected[2].push(rule);
    }
    assert.deepEqual([...stages[1].candidates],[18,26,82,90,146,154,210,218]);
    assert.equal(stages[2].candidates.length,[8,8,8,2,8,8,2,1][seed]);
    stages.forEach(({before,after,count,candidates},i)=>{
      const data=i===2?extra:target,n=i===1?2:1;
      assert.deepEqual([...candidates],expected[i]);
      assert.equal(candidates.length,2**(8-count));
      assert.equal(before,center(data,n-1));
      assert.equal(after,center(data,n));
    });
    for(const [word,{value,stage,x}] of seen){
      const data=stage===2?extra:target,n=stage===1?2:1;
      assert.equal(Number(data.words[n][radius+x]),word);
      assert.equal(Number(data.rows[n][radius+x]),value);
    }
  }
  for(const seed of [-1,8,2.2,'010',null])assert.throws(()=>Rules.identify(seed),/Invalid rule settings/);
});

test('two updates reveal five entries, and one more trial reveals exactly the three missing ones',()=>{
  const {seen}=Rules.identify(7);
  assert.deepEqual(Array.from(seen,([w,s])=>[w,s.stage,s.x]),[
    [0,0,-2],[1,0,-1],[2,0,0],[4,0,1],[5,1,0],[3,2,-1],[7,2,0],[6,2,1]
  ]);
  for(const rule of Rules.identify(2).stages[1].candidates){
    assert.equal(Rules.compare(rule,2,31).differences,0);
  }
});

test('trial links select only the agreed seed and comparison, independently of language',()=>{
  for(const query of ['', '?lang=en']){
    for(const [hash,seed,differences] of [['#trial-single',2,0],['#trial-triple',7,601]]){
      const url=new URL(query+hash,'https://example.org/rules-lab.html');
      const state=Rules.entry(url.hash);
      assert.deepEqual({...Rules.validate(state)},{...Rules.initial,seed,rule:218,limit:31,row:1,x:0});
      const run=Rules.compare(state.rule,state.seed,state.limit), i=radius+state.x;
      assert.equal(run.differences,differences);
      assert.deepEqual([run.A.rows[state.row][i],run.B.rows[state.row][i]],[0,seed===7?1:0]);
      assert.deepEqual(run.first&&{...run.first},seed===7?{row:1,x:0,word:7}:null);
      state.row=30;
      assert.equal(Rules.entry(hash).row,1);
    }
  }
  for(const hash of ['', '#trial-triple/', '#trial-single?seed=7', '#trial-%74riple', '#trial-left', '#constructor']){
    assert.deepEqual({...Rules.entry(hash)},{...Rules.initial});
  }
});

test('a witness for every rule except 90 distinguishes the center on the first update', () => {
  assert.deepEqual(triples.map((_,i)=>Rules.bits(i)),triples);
  for (let rule=0;rule<256;rule++) {
    const table = rule.toString(2).padStart(8,'0');
    for (let word=0;word<8;word++) assert.equal(Rules.output(rule,word),Number(table[7-word]));
    const seed = Rules.witness(rule);
    if (rule===90) {
      assert.equal(seed,null);
      continue;
    }
    assert.ok(Number.isInteger(seed) && seed>=0 && seed<=7);
    const {A,B} = Rules.compare(rule,seed,1);
    assert.equal(A.words[1][radius],seed);
    assert.equal(B.words[1][radius],seed);
    assert.notEqual(A.rows[1][radius],B.rows[1][radius]);
  }
});

test('CSV includes the initial row, visible bounds and the independent counts through the selected limit', () => {
  for (const [rule,seed,limit] of [[0,7,1],[9,0,9],[30,3,12],[90,2,31],[94,2,31],[218,7,31],[255,0,31]]) {
    const lines = Rules.csv(rule,seed,limit).split('\r\n');
    assert.equal(lines.shift(),'rule_A,rule_B,seed_code,x_min,x_max,n,A_ones,B_ones,different');
    assert.equal(lines.pop(),'');
    assert.equal(lines.length,limit+1);
    const {totals} = expected(reference(90,seed,limit),reference(rule,seed,limit));
    assert.deepEqual(lines,totals.map(row=>[90,rule,seed,-32,32,...row].join(',')));
  }
});

test('records reject substituted results, extra fields, wrong versions and out-of-window cursor positions', () => {
  const valid = {version:'occ-rules-1',rule:90,seed:2,limit:31,row:1,x:0};
  assert.deepEqual({...Rules.initial},valid);
  const bad = [null,undefined,1,[],{},Object.create(valid),{...valid,version:'occ-rules-2'},
    {...valid,first:null},{...valid,counts:[]},{...valid,['__proto__']:{}},{...valid,[Symbol()]:1},
    {...valid,limit:1,row:2}];
  for (const field of Object.keys(valid)) {
    const partial = {...valid};
    delete partial[field];
    bad.push(partial);
  }
  for (const [field,min,max] of [['rule',0,255],['seed',0,7],['limit',1,31],['row',0,31],['x',-32,32]]) {
    for (const value of [min,max]) {
      const input = {...valid,[field]:value};
      const decoded = Rules.validate(input);
      assert.deepEqual({...decoded},input);
      assert.notEqual(decoded,input);
    }
    for (const value of [min-1,max+1,min+0.5,String(max),NaN,Infinity,true,null,undefined]) {
      bad.push({...valid,[field]:value});
    }
  }
  for (const input of bad) assert.throws(()=>Rules.validate(input),/Invalid rule/);
  for (const invalid of [-1,256,1.5,NaN,'90',null]) assert.throws(()=>Rules.witness(invalid));
  for (const fn of [Rules.run,Rules.compare,Rules.csv]) {
    for (const args of [[-1,2,1],[256,2,1],['=1+1',2,1],[90,8,1],[90,'2',1],[90,2,0],[90,2,32],[90,2,Infinity]]) {
      assert.throws(()=>fn(...args),/Invalid rule/);
    }
  }
});

test('the ring agrees with the infinite lesson before signals can cross the ends',()=>{
  for(const seed of [0,1,2,7])for(const ruleB of [0,9,30,90,110,218,255]){
    const ring=Rules.stream({...Rules.liveInitial,seed:triples[seed],size:65,ruleB});
    const lesson=Rules.compare(ruleB,seed,31);
    for(let n=0;n<=31;n++){
      if(n)ring.step();
      const s=ring.stats();
      assert.equal(ring.A[n].join(''),lesson.A.rows[n].join(''));
      assert.equal(ring.B[n].join(''),lesson.B.rows[n].join(''));
      assert.deepEqual([s.row,s.onesA,s.onesB,s.delta],[...lesson.totals[n]]);
    }
    const {first,differences}=ring.stats();
    assert.deepEqual(first&&{...first},lesson.first&&{...lesson.first});
    assert.equal(differences,lesson.differences);
  }
});

test('both rules use periodic neighbours, even for one or two cells, through repeated buffer wraps',()=>{
  function next(row,rule){
    const key=rule.toString(2).padStart(8,'0'),wrapped=row.at(-1)+row+row[0];
    return Array.from(row,(_,i)=>key[7-triples.indexOf(wrapped.slice(i,i+3))]).join('');
  }
  for(const [seed,size,initial] of [
    ['1',1,'1'],['01',2,'01'],['0110',5,'01100'],['101',6,'001010'],['0011101',7,'0011101']
  ])for(const [ruleA,ruleB] of [[170,240],[30,110],[1,0],[255,255],[90,218]]){
    const ring=Rules.stream({...Rules.liveInitial,ruleA,ruleB,size,seed});
    let a=initial,b=initial,differences=0,first=null;
    for(let row=0;row<231;row++){
      const prev=a;
      if(row){
        ring.step();
        a=next(a,ruleA);
        b=next(b,ruleB);
      }
      const changed=Array.from(a,(v,i)=>v===b[i]?0:1);
      const delta=changed.filter(Boolean).length;
      if(delta&&!first){
        const i=changed.indexOf(1);
        first={row,x:i-Math.floor(size/2),word:triples.indexOf((prev.at(-1)+prev+prev[0]).slice(i,i+3))};
      }
      differences+=delta;
      const s=ring.stats();
      assert.equal(ring.A[row%Rules.historySize].join(''),a);
      assert.equal(ring.B[row%Rules.historySize].join(''),b);
      assert.deepEqual({...s,first:s.first&&{...s.first}},{
        row,from:Math.max(0,row-63),delta,differences,first,
        onesA:a.split('1').length-1,onesB:b.split('1').length-1
      });
    }
  }
});

test('a long run reuses fixed storage and keeps the absolute first difference after it scrolls away',()=>{
  const ring=Rules.stream({...Rules.liveInitial,ruleA:0,ruleB:255,size:17});
  const original=[...ring.A,...ring.B];
  for(let i=0;i<100000;i++)ring.step();
  assert.equal(original.length,128);
  [...ring.A,...ring.B].forEach((row,i)=>assert.equal(row,original[i]));
  const stats=ring.stats();
  assert.deepEqual({...stats,first:{...stats.first}},{
    row:100000,from:99937,onesA:0,onesB:17,delta:17,differences:1700000,first:{row:1,x:-8,word:0}
  });
});

test('ring setups are canonical and distinct from notebooks, invalid values and derived state are rejected',()=>{
  const setup={version:'occ-rules-live-1',ruleA:0,ruleB:255,size:2048,speed:30,seed:'01'.repeat(1024)};
  assert.deepEqual({...Rules.validateLive(setup)},setup);
  assert.equal(Rules.stream(setup).A[0].join(''),setup.seed);
  assert.throws(()=>Rules.validate(setup));
  const bad=[null,[],undefined,Rules.initial,Object.create(setup),{...setup,row:5},{...setup,[Symbol()]:true}];
  for(const name of Object.keys(setup)){
    const partial={...setup};
    delete partial[name];
    bad.push(partial);
  }
  for(const [key,values] of Object.entries({
    version:['occ-rules-1',false],size:[0,2049,1.5,'5'],ruleA:[-1,256,NaN,1.5],
    ruleB:[null,true,Infinity,'90',256],speed:[0,31,8.1,'8'],
    seed:['',' ','1 0','1\n','０１','10a','12',1,['1'],'0'.repeat(2049)]
  }))for(const value of values)bad.push({...setup,[key]:value});
  bad.push({...setup,size:1,seed:'01'});
  for(const input of bad){
    assert.throws(()=>Rules.validateLive(input));
    assert.throws(()=>Rules.stream(input));
  }
});

function labUi(hash,globals={}){
  const classes=new Set();
  const element=()=>({
    children:[],classList:{toggle(){}},parentElement:{clientWidth:320},style:{setProperty(k,v){this[k]=v}},dataset:{},
    addEventListener(k,f){this[k]=f},setPointerCapture(id){this.capture=id},
    getBoundingClientRect(){return {width:640,height:320,left:0,top:0}},
    get valueAsNumber(){return this.value===''?NaN:Number(this.value)},
    setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},toggleAttribute(k,v){this[k]=v},
    querySelector:()=>element(),append(child){this.children.push(child)},replaceChildren(...children){this.children=children},
    getContext(){return {
      fillRect(){},strokeRect(){},stroke(){},beginPath(){},moveTo(){},lineTo(){},
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:image=>{this.image=image}
    }}
  });
  const ids=Object.fromEntries([...page.matchAll(/<\w+\b[^>]*\bid="([^"]+)"/g)].map(([,id])=>[id,element()]));
  for(const id of ['seed','extra-seed','arrows'])ids[id].children=Array.from({length:id==='arrows'?4:3},element);
  const document={
    documentElement:{classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)}},
    getElementById:id=>ids[id],createElement:element,querySelector:element,
    querySelectorAll:()=>[],addEventListener(k,f){this[k]=f}
  };
  let n=0;
  const timers=new Map();
  const window={
    addEventListener(k,f){this[k]=f},
    setInterval(f,ms){timers.set(++n,{f,ms});return n},
    clearInterval(id){timers.delete(id)}
  };
  const location={hash,search:'?lang=en&mode=demo'};
  const api={document,window,location,URLSearchParams,...globals};
  runInNewContext(scripts[0][2]+'\n'+scripts[1][2],api);
  return {ids,api,document,window,timers,location};
}

test('continuous controls preserve a lesson, validate before restore and pause on editing or leaving',()=>{
  const {ids,api,document,window,timers,location}=labUi('#trial-triple');
  const click=id=>ids['live-'+id].onclick();
  const edit=(id,value)=>{
    ids['live-'+id].value=value;
    ids['live-'+id].oninput();
  };
  const metric=()=>ids['live-metric'].textContent;
  const lesson=api.readSetup();
  assert.equal(lesson.seed,7);
  assert.equal(ids.live.hidden,true);
  click('toggle');
  assert.equal(ids.lesson.hidden,true);
  assert.match(metric(),/^Row 0/);
  assert.equal(api.readSetup().boundary,'line');
  ids['live-boundary'].value='ring';
  ids['live-boundary'].onchange();
  assert.equal(ids['live-camera'].hidden,true);
  edit('seed','0 1\n0\t1');
  edit('size',4);edit('a',170);edit('b',240);
  const setup={...api.readSetup()};
  assert.deepEqual(setup,{...Rules.liveInitial,seed:'0101',size:4,ruleA:170,ruleB:240});
  click('run');
  assert.equal(ids['live-run'].textContent,'Pause');
  edit('rate',20);
  assert.equal(timers.size,1);
  const [{f,ms}]=timers.values();
  assert.equal(ms,50);
  for(let i=0;i<133;i++)f();
  assert.match(metric(),/^Row 133/);
  assert.match(ids['live-window'].textContent,/n=70…133/);
  assert.throws(()=>api.restoreSetup({...setup,seed:'10102'}));
  assert.throws(()=>api.restoreSetup({...lesson,limit:32}));
  assert.equal(timers.size,1);
  assert.deepEqual({...api.readSetup()},{...setup,speed:20});
  assert.match(metric(),/^Row 133/);
  click('run');
  assert.equal(timers.size,0);
  click('step');
  assert.match(metric(),/^Row 134/);
  click('run');click('step');
  assert.equal(timers.size,0);
  assert.match(metric(),/^Row 135/);
  ids['live-rows'].open=true;
  ids['live-rows'].ontoggle();
  assert.equal(ids['live-bits-a'].textContent,'1010');
  ids.lang.onclick();
  assert.match(metric(),/^第 135 行/);
  click('reset');
  assert.match(metric(),/^第 0 行/);
  assert.equal(ids['live-bits-a'].textContent,'0101');
  assert.equal(ids['live-plot-a'].image.data[4*4+3],0);
  click('run');
  edit('seed','001X');
  assert.equal(timers.size,0);
  assert.equal(ids['live-run'].disabled,true);
  assert.equal(ids['live-result'].hidden,true);
  assert.match(ids['live-error'].textContent,/0 或 1/);
  assert.throws(()=>api.readSetup());
  edit('seed','01010');
  assert.match(ids['live-error'].textContent,/增大环宽/);
  edit('size',5);
  assert.equal(ids['live-run'].disabled,false);
  click('run');document.hidden=true;document.visibilitychange();
  assert.equal(timers.size,0);
  document.hidden=false;document.visibilitychange();
  assert.equal(timers.size,0);
  click('run');window.pagehide();
  assert.equal(timers.size,0);
  click('run');ids['lesson-toggle'].onclick();
  assert.equal(timers.size,0);
  assert.deepEqual(api.readSetup(),lesson);
  api.restoreSetup(setup);
  assert.deepEqual({...api.readSetup()},setup);
  assert.match(metric(),/^第 0 行/);
  click('copy');
  assert.equal(api.readSetup().seed,'111');
  assert.equal(api.readSetup().ruleB,218);
  click('run');
  api.restoreSetup(lesson);
  assert.equal(timers.size,0);
  assert.equal(ids.live.hidden,true);
  assert.deepEqual(api.readSetup(),lesson);
  location.hash='#live';window.hashchange();
  assert.equal(ids.live.hidden,false);
  click('run');location.hash='#trial-single';window.hashchange();
  assert.equal(timers.size,0);
  assert.equal(ids.live.hidden,true);
  assert.equal(api.readSetup().seed,2);
});

test('a direct live link exposes matching first-difference evidence and a paused restart',()=>{
  const {ids,api,timers}=labUi('#live');
  assert.deepEqual({...api.readSetup()},{...Rules.lineInitial});
  assert.equal(timers.size,0);
  ids['live-step'].onclick();
  assert.match(ids['live-first'].textContent,/n=1, x=0.*111/);
  assert.match(ids['live-metric'].textContent,/Row 1.*1 \/ 129.*Total 1/);
  ids['live-run'].onclick();
  api.restoreSetup(api.readSetup());
  assert.match(ids['live-metric'].textContent,/Row 0.*Total 0/);
  assert.equal(timers.size,0);
  assert.equal(ids['live-run'].textContent,'Run');
  api.restoreSetup({...Rules.liveInitial,size:2048,seed:'1'});
  assert.deepEqual({...api.readSetup()},{...Rules.liveInitial,size:2048,seed:'1'});
  const a=ids['live-plot-a'].parentElement,b=ids['live-plot-b'].parentElement;
  assert.equal(a.scrollLeft,864);
  assert.equal(b.scrollLeft,864);
  a.scrollLeft=127;
  a.onscroll();
  assert.equal(b.scrollLeft,127);
  b.scrollLeft=314;
  b.onscroll();
  assert.equal(a.scrollLeft,314);
});

test('all 256 infinite rules match an independent wide strip, including the two changing backgrounds',()=>{
  const seed='1011010001110010',size=19,center=-6,offset=104;
  const left=offset+center-Math.floor(size/2);
  function evolve(row,rule){
    const key=rule.toString(2).padStart(8,'0');
    return row.map((v,i)=>{
      const l=row[i-1]??row[0],r=row[i+1]??row.at(-1);
      return Number(key[7-(4*l+2*v+r)]);
    });
  }
  for(let ruleA=0;ruleA<=255;ruleA++){
    const ruleB=ruleA^(1<<(ruleA%8));
    const run=Rules.stream({...Rules.lineInitial,ruleA,ruleB,seed,size,center});
    let a=Array(2*offset+1).fill(0);
    a.splice(offset-seed.length/2,seed.length,...Array.from(seed,Number));
    let b=a,differences=0,first=null;
    for(let row=0;row<=80;row++){
      const prev=a;
      if(row){
        a=evolve(a,ruleA);
        b=evolve(b,ruleB);
        run.step();
      }
      const changed=a.map((v,i)=>v!==b[i]);
      const globalDelta=changed[0]?Infinity:changed.filter(Boolean).length;
      if(!first&&globalDelta){
        const i=changed.indexOf(true);
        first={row,x:i===0?null:i-offset,word:i===0?7*prev[0]:4*prev[i-1]+2*prev[i]+prev[i+1]};
      }
      differences+=globalDelta;
      const s=run.stats(),idx=row%Rules.historySize;
      assert.equal(run.A[idx].join(''),a.slice(left,left+size).join(''));
      assert.equal(run.B[idx].join(''),b.slice(left,left+size).join(''));
      assert.deepEqual([s.backgroundA,s.backgroundB,s.globalDelta,s.differences,s.delta],
        [a[0],b[0],globalDelta,differences,changed.slice(left,left+size).filter(Boolean).length]);
      assert.deepEqual(s.first&&{...s.first},first);
    }
  }
});

test('a moving seed can leave the window, travel 100000 cells, and reappear across the retained history',()=>{
  const run=Rules.stream({...Rules.lineInitial,seed:'1',size:1,ruleA:170,ruleB:240});
  for(let i=0;i<100000;i++)run.step();
  const s=run.stats();
  assert.deepEqual([s.row,s.from,s.delta,s.globalDelta,s.differences],[100000,99937,0,2,200000]);
  assert.deepEqual({...s.first},{row:1,x:-1,word:1});
  for(const d of [-1,1]){
    run.view(d*s.row,129);
    const [moving,other]=d===-1?[run.A,run.B]:[run.B,run.A];
    for(let n=s.from;n<=s.row;n++){
      const i=n%Rules.historySize;
      assert.equal(moving[i].indexOf(1),64+d*(n-s.row));
      assert.equal(other[i].includes(1),false);
    }
    assert.equal(run.stats().delta,1);
    assert.equal(run.stats().differences,s.differences);
    assert.equal(run.stats().row,s.row);
  }
  run.view(0,1);
  assert.deepEqual(run.stats(),s);
  run.step();
  run.view(100001,1);
  assert.equal(run.B[100001%Rules.historySize][0],1);
});

test('global divergence can be infinite without a leftmost cell and persists in the running total',()=>{
  const run=Rules.stream({...Rules.lineInitial,ruleA:0,ruleB:1,seed:'0',size:4,center:2**35});
  run.step();
  assert.deepEqual({...run.stats().first},{row:1,x:null,word:0});
  assert.equal(run.stats().globalDelta,Infinity);
  assert.equal(run.stats().delta,4);
  run.step();
  run.view(-(2**36),21);
  assert.equal(run.stats().globalDelta,0);
  assert.equal(run.stats().differences,Infinity);
  assert.equal(run.stats().delta,0);
  assert.equal(run.B[1].join(''),'1'.repeat(21));
  assert.equal(run.B[2].join(''),'0'.repeat(21));
  const later=Rules.stream({...Rules.lineInitial,ruleA:1,ruleB:129,seed:'0'});
  later.step();later.step();
  assert.deepEqual({...later.stats().first},{row:2,x:null,word:7});
});

test('line views accept seeds wider than the window and reject unsafe coordinates without changing the run',()=>{
  const config={...Rules.lineInitial,seed:'1011',size:1,center:-2};
  const run=Rules.stream(config);
  assert.equal(run.A[0][0],1);
  run.view(0,4);
  assert.equal(run.B[0].join(''),'1011');
  run.step();
  const before=run.stats(),settings={...run.settings};
  for(const pair of [[1.5,1],[Infinity,1],[Rules.centerLimit+1,1],[0,2049],[0,0],['0',4]]){
    assert.throws(()=>run.view(...pair));
    assert.deepEqual(run.stats(),before);
    assert.deepEqual({...run.settings},settings);
  }
  for(const patch of [{center:null},{boundary:'ring'},{step:0},{size:2.1},{version:'occ-rules-1'}])
    assert.throws(()=>Rules.stream({...config,...patch}));
  assert.throws(()=>Rules.stream({...Rules.liveInitial,center:0}));
  assert.throws(()=>Rules.stream({...Rules.liveInitial,boundary:'line'}));
});

test('panning and zooming keep the clock and progress, and exported conditions restore only the view and start',()=>{
  const {ids,api,timers}=labUi('#live');
  const edit=(id,value)=>{
    ids['live-'+id].value=value;
    ids['live-'+id].oninput();
  };
  const click=id=>ids['live-'+id].onclick();
  const metric=()=>ids['live-metric'].textContent;
  edit('size',1);edit('seed','1');edit('a',170);edit('b',240);
  click('run');
  const [clock]=timers.values();
  for(let i=0;i<90;i++)clock.f();
  assert.match(metric(),/Row 90.*0 \/ 1.*Full row 2.*Total 180/);
  assert.match(ids['live-first'].textContent,/n=1, x=-1/);
  click('locate');
  assert.equal(api.readSetup().center,-1);
  edit('center',90);
  assert.match(metric(),/Row 90.*1 \/ 1.*Total 180/);
  click('out');click('left');click('right');click('in');
  assert.equal(api.readSetup().center,90);
  assert.equal(api.readSetup().size,1);
  assert.deepEqual([...timers.values()],[clock]);
  click('home');
  assert.equal(api.readSetup().center,0);
  assert.equal(api.readSetup().size,129);
  clock.f();
  assert.match(metric(),/Row 91.*0 \/ 129.*Total 182/);
  edit('center','');
  assert.equal(timers.size,0);
  assert.match(ids['live-error'].textContent,/integer/);
  edit('center',91);
  assert.match(metric(),/Row 91.*1 \/ 129.*Total 182/);
  const setup=api.readSetup();
  assert.throws(()=>api.restoreSetup({...setup,center:Infinity}));
  assert.match(metric(),/Row 91/);
  api.restoreSetup(setup);
  assert.match(metric(),/Row 0.*Total 0/);
  assert.equal(api.readSetup().center,91);
  edit('a',0);edit('b',1);edit('seed','0');click('step');
  assert.match(metric(),/Full row ∞.*Total ∞/);
  assert.match(ids['live-first'].textContent,/no leftmost/);
  assert.equal(ids['live-locate'].hidden,true);
  ids.lang.onclick();
  assert.match(ids['live-first'].textContent,/无最左格/);
  assert.match(ids['live-key'].textContent,/背景 A 0 · B 1/);
});

test('a perturbation crossing 2097152 cells still advances and a wide initial seed is accepted',()=>{
  const {ids,api,timers}=labUi('#live');
  const span=2097152;
  const broad={...Rules.lineInitial,size:3,ruleA:0,ruleB:90,center:-span/2,seed:'1'+'0'.repeat(span-2)+'1'};
  api.restoreSetup(broad);
  ids['live-rows'].open=true;
  ids['live-rows'].ontoggle();
  assert.equal(ids['live-bits-a'].textContent,'010');
  ids['live-run'].onclick();
  const [clock]=timers.values();
  clock.f();
  assert.equal(timers.size,1);
  assert.equal(ids['live-step'].disabled,false);
  assert.equal(ids['live-error'].textContent,'');
  assert.match(ids['live-metric'].textContent,/Row 1.*Full row 4.*Total 4/);
  assert.equal(ids['live-bits-a'].textContent,'000');
  assert.equal(ids['live-bits-b'].textContent,'101');
  clock.f();
  assert.match(ids['live-metric'].textContent,/Row 2.*Total 8/);
  api.restoreSetup({...broad,seed:broad.seed+'1'});
  assert.equal(api.readSetup().seed.length,span+1);
  assert.equal(timers.size,0);
  api.restoreSetup({...broad,center:0,seed:'0'.repeat(span)+'1'+'0'.repeat(span)});
  assert.equal(ids['live-bits-a'].textContent,'010');
  ids['live-step'].onclick();
  assert.equal(ids['live-bits-b'].textContent,'101');
  assert.equal(ids['live-error'].textContent,'');
});

test('the 32 MiB budget evicts old rows while keeping absolute evidence, both visible rows and a movable view',()=>{
  assert.equal(Rules.historyBudget,32*1024*1024);
  const span=8388608,left=-span/2;
  const setup={...Rules.lineInitial,size:3,ruleA:204,ruleB:240,center:left,seed:'1'+'0'.repeat(span-2)+'1'};
  const {ids,api}=labUi('#live');
  api.restoreSetup(setup);
  ids['live-rows'].open=true;
  ids['live-rows'].ontoggle();
  for(let i=0;i<20;i++)ids['live-step'].onclick();
  const window=ids['live-window'].textContent;
  const from=Number(window.match(/n=(\d+)…20/)[1]);
  assert.ok(from>0&&from<20);
  assert.equal(ids['live-plot-a'].height,21-from);
  assert.equal(ids['live-plot-b'].height,21-from);
  assert.equal(ids['live-bits-a'].textContent,'010');
  assert.equal(ids['live-bits-b'].textContent,'000');
  assert.match(ids['live-first'].textContent,/n=1, x=-4194304/);
  assert.match(ids['live-metric'].textContent,/Row 20.*Full row 4.*Total 80/);
  ids['live-center'].value=left+20;
  ids['live-center'].oninput();
  assert.equal(ids['live-bits-a'].textContent,'000');
  assert.equal(ids['live-bits-b'].textContent,'010');
  const pixels=ids['live-plot-b'].image.data;
  assert.deepEqual([...pixels.slice(-8,-4)],[165,62,9,255]);
  ids['live-home'].onclick();
  assert.ok(ids['live-window'].textContent.startsWith('n='+from+'…20'));
  assert.match(ids['live-metric'].textContent,/Row 20.*0 \/ 129.*Total 80/);
  ids['live-step'].onclick();
  assert.match(ids['live-metric'].textContent,/Row 21.*Full row 4.*Total 84/);
});

test('continuous review reuses retained rows, respects eviction and resumes at the same frontier',()=>{
  const {ids,api,timers}=labUi('#live');
  const step=()=>ids['live-step'].onclick();
  const back=()=>ids['live-back'].onclick();
  const metric=()=>ids['live-metric'].textContent;
  for(const setup of [Rules.liveInitial,Rules.lineInitial]){
    api.restoreSetup({...setup,size:17,ruleA:0,ruleB:90,seed:'1'});
    assert.equal(ids['live-back'].disabled,true);
    const readings=[metric()];
    for(let i=1;i<=70;i++){step();readings.push(metric());}
    ids['live-run'].onclick();
    for(let i=69;i>=7;i--){back();assert.equal(metric(),readings[i]);}
    assert.equal(timers.size,0);
    assert.equal(ids['live-back'].disabled,true);
    back();assert.equal(metric(),readings[7]);
    if(setup.boundary==='line'){
      ids['live-center'].value=100;
      ids['live-center'].oninput();
      assert.match(metric(),/Row 7.*0 \/ 17/);
      ids['live-center'].value=0;
      ids['live-center'].oninput();
    }
    for(let i=8;i<=70;i++){step();assert.equal(metric(),readings[i]);}
    step();assert.match(metric(),/^Row 71/);
  }
});

test('allocation failure on the second side keeps both previous rows intact and stops the timer',()=>{
  let allocations=0;
  class LimitedBytes extends Uint8Array{
    constructor(n){
      if(n===3&&++allocations===2)throw new RangeError('Insufficient memory');
      super(n);
    }
  }
  const {ids,api,timers}=labUi('#live',{Uint8Array:LimitedBytes});
  api.restoreSetup({...Rules.lineInitial,size:5,seed:'1',ruleA:0,ruleB:90});
  ids['live-rows'].open=true;
  ids['live-rows'].ontoggle();
  ids['live-run'].onclick();
  const [clock]=timers.values();
  clock.f();
  assert.equal(timers.size,0);
  assert.match(ids['live-error'].textContent,/Paused.*allocate memory/);
  assert.match(ids['live-metric'].textContent,/Row 0.*Total 0/);
  assert.equal(ids['live-bits-a'].textContent,'00100');
  assert.equal(ids['live-bits-b'].textContent,'00100');
  ids['live-left'].onclick();
  assert.equal(ids['live-run'].disabled,true);
  ids['live-reset'].onclick();
  assert.equal(ids['live-error'].textContent,'');
  ids['live-step'].onclick();
  assert.match(ids['live-metric'].textContent,/Row 1.*Total 2/);
});

const palette={visible:true,color:'#123456',width:1.5,opacity:.35,background:'#f0e0d0',
  primary:'#204060',secondary:'#406080',accent:'#8c2c14',shape:'square'};

test('lesson appearance paints the grid under the selection and preserves the active cell and zoom',()=>{
  const {api,document,ids,window}=labUi('');
  const {redraw,canvases}=window.occAppearance;
  const calls=[];
  for(const canvas of [ids.A,ids.B]){
    const ctx=canvas.getContext('2d');
    canvas.width=1040;canvas.height=512;
    canvas.getContext=()=>ctx;
    canvas.parentElement.getBoundingClientRect=canvas.getBoundingClientRect;
    ctx.fillRect=()=>calls.push([canvas,'fill',ctx.fillStyle]);
    ctx.stroke=()=>calls.push([canvas,'line',ctx.strokeStyle,ctx.lineWidth,ctx.globalAlpha]);
    ctx.strokeRect=()=>calls.push([canvas,'rect',ctx.strokeStyle,ctx.lineWidth,ctx.globalAlpha]);
  }
  document.documentElement.classList.add('occ-demo');
  api.restoreSetup({...Rules.initial,rule:94});
  ids.A.wheel({clientX:320,clientY:160,deltaY:-100,preventDefault(){}});
  const before=api.readSetup(),inspection=ids.inspect.textContent;
  window.occGrid={...palette};
  calls.length=0;
  redraw();
  assert.equal(canvases().length,2);
  for(const [i,canvas] of [ids.A,ids.B].entries()){
    assert.equal(canvases()[i],canvas);
    const commands=calls.filter(([c])=>c===canvas).map(([, ...args])=>args);
    assert.ok(commands.some(([op,color])=>op==='fill'&&color===palette.background));
    assert.ok(commands.some(([op,color])=>op==='fill'&&color===(i?palette.secondary:palette.primary)));
    assert.deepEqual(commands.find(([,color])=>color===palette.color),['line',palette.color,1.5,.35]);
    assert.deepEqual(commands.at(-1),['rect',palette.accent,4,1]);
    assert.equal(commands.some(([op,color])=>op==='line'&&color===palette.accent),i===1);
  }
  calls.length=0;
  window.occGrid.visible=false;
  redraw();
  assert.equal(calls.some(([,op,color])=>op==='line'&&color===palette.color),false);
  assert.equal(ids.views.style['--zoom'],'1.25');
  assert.equal(ids.inspect.textContent,inspection);
  assert.deepEqual(api.readSetup(),before);
});

test('row colors use the same absolute time in both panels, including after the live buffer wraps',()=>{
  const colors=['#110101','#220202','#330303','#440404','#550505','#660606'];
  const lesson=labUi('');
  lesson.document.documentElement.classList.add('occ-demo');
  lesson.window.occGrid={...palette,colors,temporal:true};
  lesson.api.restoreSetup({...Rules.initial,rule:94});
  const calls=[];
  for(const canvas of [lesson.ids.A,lesson.ids.B]){
    const ctx=canvas.getContext('2d');
    canvas.getContext=()=>ctx;
    ctx.fillRect=(x,y)=>{if(colors.includes(ctx.fillStyle))calls.push([y/16,ctx.fillStyle]);};
    assert.equal(lesson.window.occAppearance.exportPlot(canvas),canvas);
  }
  lesson.window.occAppearance.redraw();
  assert.equal(new Set(calls.map(([n])=>n)).size,32);
  assert.ok(calls.every(([n,ink])=>ink===colors[n%6]));

  const {api,document,ids,window}=labUi('#live');
  document.documentElement.classList.add('occ-demo');
  window.occGrid={...palette,colors,temporal:true,visible:false};
  const a=ids['live-plot-a'],b=ids['live-plot-b'];
  const pixel=(board,y)=>[...board.image.data.slice((y*board.width+64)*4,(y*board.width+65)*4)];
  ids['live-step'].onclick();
  assert.deepEqual(pixel(a,0),[17,1,1,255]);
  assert.deepEqual(pixel(b,1),[140,44,20,255]);
  for(const settings of [Rules.liveInitial,Rules.lineInitial]){
    api.restoreSetup({...settings,ruleA:204,ruleB:204});
    for(let i=0;i<71;i++)ids['live-step'].onclick();
    for(const board of [a,b]){
      for(let y=0;y<64;y++){
        const c=(y+8)%6+1;
        assert.deepEqual(pixel(board,y),[17*c,c,c,255]);
      }
    }
  }
  colors[71%6]='#abcdef';
  window.occAppearance.redraw();
  assert.deepEqual(pixel(a,63),[171,205,239,255]);
  window.occGrid.temporal=false;
  window.occAppearance.redraw();
  assert.deepEqual(pixel(a,63),[32,64,96,255]);
  assert.deepEqual(pixel(b,63),[64,96,128,255]);
  assert.match(ids['live-metric'].textContent,/Row 71/);
});

test('live recoloring and notebook translation keep the running clock and probe',async()=>{
  const {api,document,ids,window,timers}=labUi('#live');
  const {redraw,canvases}=window.occAppearance;
  const a=ids['live-plot-a'],b=ids['live-plot-b'],style=ids['live-views'].style;
  for(const c of [a,b])Object.assign(c,{clientWidth:640,clientHeight:320});
  const pixel=(canvas,x,y)=>[...canvas.image.data.slice((y*canvas.width+x)*4,(y*canvas.width+x+1)*4)];
  document.documentElement.classList.add('occ-demo');
  ids['live-run'].onclick();
  const [clock]=timers.values();
  clock.f();
  a.onpointermove({clientX:320,clientY:7});
  const setup=api.readSetup(),probe=ids['live-probe'].textContent;
  const book=attachNotebook('rules',api);
  book.record();
  await book.checkTranslation(/差异/);
  assert.equal(ids['live-probe'].textContent,probe);
  assert.equal([...timers.values()][0],clock);
  window.occGrid={...palette};
  redraw();
  assert.equal(canvases()[0],a);
  assert.equal(canvases()[1],b);
  assert.deepEqual(pixel(a,0,0),[240,224,208,255]);
  assert.deepEqual(pixel(a,64,0),[32,64,96,255]);
  assert.deepEqual(pixel(b,64,0),[64,96,128,255]);
  assert.deepEqual(pixel(b,64,1),[140,44,20,255]);
  assert.equal(style['--mesh-line-x'],'0px');
  assert.equal(style['--mesh-line-y'],'0px');
  assert.equal(style['--cross-color'],'#101b26bb');
  assert.equal(ids['live-probe'].textContent,probe);
  assert.deepEqual(api.readSetup(),setup);
  ids['live-size'].value=63;
  ids['live-size'].oninput();
  assert.equal(style['--cell-x'],100/63+'%');
  assert.equal(style['--mesh-line-x'],'1.5px');
  assert.equal(style['--mesh-line-y'],'0px');
  assert.equal(style['--mesh-color'],palette.color);
  assert.equal(style['--mesh-opacity'],'0.35');
  a.clientHeight=640;
  window.occGrid.background='#101820';
  redraw();
  assert.equal(style['--mesh-line-y'],'1.5px');
  assert.equal(style['--cross-color'],'#ffffffbb');
  window.occGrid.visible=false;
  redraw();
  assert.equal(style['--mesh-opacity'],'0');
  assert.equal([...timers.values()][0],clock);
  clock.f();
  assert.match(ids['live-metric'].textContent,/^Row 2/);
  window.beforeprint();
  assert.deepEqual(pixel(a,31,0),[20,47,60,255]);
  window.afterprint();
  assert.deepEqual(pixel(a,31,0),[32,64,96,255]);
  api.restoreSetup({...Rules.liveInitial,ruleA:218,ruleB:90});
  ids['live-step'].onclick();
  assert.deepEqual(pixel(b,64,1),[78,34,26,255]);
  ids['live-seed'].value='invalid';
  ids['live-seed'].oninput();
  redraw();
  assert.equal(canvases().length,0);
});

test('desk plots share pointer coordinates and zoom around the cursor without stopping the simulation',()=>{
  const {api,ids,document,window,timers}=labUi('#live');
  const root=document.documentElement.classList;
  const a=ids['live-plot-a'],b=ids['live-plot-b'],probe=ids['live-probe'];
  const event={clientX:160,clientY:2,deltaY:-90,button:0,pointerId:41,preventDefault(){this.prevented=true}};
  a.wheel(event);
  assert.equal(event.prevented,undefined);
  const centerPixel=()=>[...a.image.data.slice(64*4,65*4)];
  assert.deepEqual(centerPixel(),[20,47,60,255]);
  root.add('occ-demo');
  window.resize();
  assert.deepEqual(centerPixel(),[98,223,193,255]);
  ids['live-run'].onclick();
  const [clock]=timers.values();
  assert.equal(ids['live-run']['aria-pressed'],'true');
  clock.f();
  a.onpointermove({...event,clientX:320,clientY:7});
  assert.match(probe.textContent,/x=0.*n=1.*A 0.*B 1/);
  assert.equal(ids['live-views'].style['--cross-x'],'50%');
  b.onpointermove(event);
  const anchored=probe.textContent;
  b.wheel(event);
  assert.equal(event.prevented,true);
  assert.equal(probe.textContent,anchored);
  const zoom=api.readSetup();
  assert.equal(zoom.size,103);
  assert.equal(zoom.center,-6);
  a.onpointerdown(event);
  assert.equal(a.capture,41);
  a.onpointermove({...event,clientX:480});
  a.onpointerup(event);
  assert.equal(api.readSetup().center,-58);
  assert.equal(api.readSetup().size,zoom.size);
  assert.equal([...timers.values()][0],clock);
  const panned=api.readSetup();
  for(const mode of ['occ-fold','occ-focus']){
    root.add(mode);window.resize();
    assert.deepEqual(api.readSetup(),panned);
    root.remove(mode);window.resize();
    assert.deepEqual(api.readSetup(),panned);
  }
  b.ondblclick();
  assert.deepEqual({...api.readSetup()},{...Rules.lineInitial});
  assert.match(ids['live-metric'].textContent,/Row 1.*Total 1/);
  window.occPause();
  assert.equal(ids['live-run']['aria-pressed'],'false');
  assert.equal(timers.size,0);
  window.beforeprint();
  assert.deepEqual(centerPixel(),[20,47,60,255]);
  window.afterprint();
  assert.deepEqual(centerPixel(),[98,223,193,255]);
  root.remove('occ-demo');window.resize();
  assert.deepEqual(centerPixel(),[20,47,60,255]);
});

test('ring view wraps across the seam while the physical ring, clock and export stay unchanged',()=>{
  const {api,ids,document,window}=labUi('#live');
  const ring={...Rules.liveInitial,size:8,seed:'10100001',ruleA:204,ruleB:204};
  document.documentElement.classList.add('occ-demo');
  api.restoreSetup(ring);
  ids['live-step'].onclick();
  ids['live-rows'].open=true;ids['live-rows'].ontoggle();
  ids['live-in'].onclick();
  ids['live-center'].value=3;
  ids['live-center'].oninput();
  assert.deepEqual({...api.readSetup()},ring);
  assert.match(ids['live-window'].textContent,/n=0…1.*x=1 ↷ -4/);
  assert.equal(ids['live-bits-a'].textContent,'0011');
  ids['live-plot-b'].onpointermove({clientX:630,clientY:7});
  assert.match(ids['live-probe'].textContent,/x=-4.*n=1.*A 1.*B 1/);
  ids['live-plot-a'].ondblclick();
  assert.equal(ids['live-bits-b'].textContent,ring.seed);
  document.documentElement.classList.remove('occ-demo');window.resize();
  assert.equal(ids['live-camera'].hidden,true);
  assert.deepEqual({...api.readSetup()},ring);
});

test('lesson charts zoom and pan together, pointer release after a drag does not select a different cell',()=>{
  const {api,document,ids,window}=labUi('#trial-triple');
  document.documentElement.classList.add('occ-demo');
  window.resize();
  const before=api.readExperiment();
  const event={clientX:320,clientY:160,deltaY:-100,button:0,pointerId:5,preventDefault(){}};
  for(const canvas of [ids.A,ids.B])canvas.parentElement.getBoundingClientRect=canvas.getBoundingClientRect;
  ids.A.wheel(event);
  assert.equal(ids.views.style['--zoom'],'1.25');
  assert.equal(ids.views.style['--pan-x'],'-12.5%');
  ids.B.onpointerdown(event);
  ids.B.onpointermove({...event,clientX:384,clientY:200});
  ids.B.onpointerup(event);
  ids.B.onclick(event);
  assert.equal(ids.views.style['--pan-y'],'0%');
  assert.deepEqual(api.readExperiment(),before);
  ids.A.ondblclick();
  assert.equal(ids.views.style['--zoom'],'1');
  assert.equal(ids.views.style['--pan-x'],'0%');
});

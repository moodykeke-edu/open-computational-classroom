import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = name => readFileSync(new URL('../'+name, import.meta.url),'utf8');
const paperSpace = runInNewContext(read('print-work.js')+'\npaperSpace');
const lessons = runInNewContext(read('catalog.js')+'\n({...labs,ring:searchLesson,universe:universeLesson})');
const lines = svg => Array.from(svg.matchAll(/<path d="M(\d+) (\d+)L(\d+) (\d+)"\/>/g),m=>m.slice(1).map(Number));
const dots = svg => Array.from(svg.matchAll(/<circle cx="(\d+)" cy="(\d+)"/g),m=>m.slice(1).map(Number));
const text = svg => Array.from(svg.matchAll(/<text [^>]+>([^<]+)<\/text>/g),m=>m[1]);

function grid(svg,x,y,cols,rows,step) {
  const drawn = new Set(lines(svg).map(segment=>segment.join()));
  for(let i=0;i<=cols;i++)assert.ok(drawn.has([x+i*step,y,x+i*step,y+rows*step].join()));
  for(let j=0;j<=rows;j++)assert.ok(drawn.has([x,y+j*step,x+cols*step,y+j*step].join()));
}

test('all twelve worksheets have standalone bilingual artwork in the same print frame',()=>{
  assert.equal(Object.keys(lessons).length,12);
  const shapes = new Set();
  for(const [id,lesson] of Object.entries(lessons)){
    for(const en of [false,true]){
      const svg=paperSpace(id,en);
      assert.match(svg,/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" role="img" aria-label="[^"]+" viewBox="0 0 600 180"/);
      assert.equal((svg.match(/<svg\b/g)??[]).length,1);
      assert.ok(svg.endsWith('</svg>'));
      assert.doesNotMatch(svg,/\s(?:width|height|href|id|style|preserveAspectRatio)=|<(?!(?:\/?svg|path|circle|\/?text)\b)|undefined|NaN|Infinity/);
      assert.equal(/\p{Script=Han}/u.test(svg),!en,id);
      assert.ok(!svg.includes(lesson.paper[Number(en)]));
      const anchors = Array.from(svg.matchAll(/<text x="(\d+)" y="(\d+)"/g),m=>m.slice(1).map(Number));
      for(const [x,y] of [...dots(svg),...anchors,...lines(svg).flatMap(p=>[p.slice(0,2),p.slice(2)])]){
        assert.ok(x>0&&x<600&&y>0&&y<180,id);
      }
      if(!en) shapes.add(svg);
    }
    assert.deepEqual(lines(paperSpace(id,true)),lines(paperSpace(id,false)));
    assert.deepEqual(dots(paperSpace(id,true)),dots(paperSpace(id,false)));
  }
  assert.equal(shapes.size,12);
  for(const id of ['other','toString','<script>',null,undefined])assert.throws(()=>paperSpace(id),/Unknown worksheet/);
});

test('each distance or search comparison has two complete five-by-five point lattices',()=>{
  for(const id of ['maze','ring']){
    const positions=dots(paperSpace(id));
    assert.equal(positions.length,50);
    for(const offset of [0,300]){
      const half=positions.filter(([x])=>x>offset&&x<offset+300);
      assert.equal(new Set(half.map(p=>p.join())).size,25);
      assert.equal(new Set(half.map(([x])=>x)).size,5);
      assert.equal(new Set(half.map(([,y])=>y)).size,5);
    }
  }
  assert.deepEqual(text(paperSpace('ring',true)).filter(v=>isNaN(Number(v))),['Queue','Stack']);
});

test('ant observations, number triangle, aligned coloring rows and linked builds are blank',()=>{
  const ant=paperSpace('ant',true);
  grid(ant,8,10,5,5,32);
  assert.deepEqual(text(ant).slice(-4),['0','1','4','5']);
  const triangle=paperSpace('sierpinski',true);
  grid(triangle,314,18,15,8,18);
  for(let n=1;n<=8;n++){
    const row=lines(triangle).filter(([x,y,X,Y])=>x===X&&x<300&&y===10+20*(n-1)&&Y-y===20);
    assert.equal(row.length,n+1);
  }
  for(const x of [36,336])grid(paperSpace('proof'),x,23,3,2,76);
  assert.deepEqual(text(paperSpace('golden',true)),['A','A =','B','B =','Equation']);
  assert.deepEqual(text(paperSpace('polyhedra')),['V','E','F']);
});

test('sample grids, centered compass area and indexed automaton rows leave the work to students',()=>{
  grid(paperSpace('texture'),15,10,8,8,20);
  for(const offset of [0,300]){
    grid(paperSpace('noise'),offset+51,8,3,2,64);
    grid(paperSpace('rules'),offset+55,51,5,2,46);
  }
  assert.deepEqual(text(paperSpace('rules')),['A','-2','-1','0','1','2','n=1','n=2','B','-2','-1','0','1','2','n=1','n=2']);
  const timber=paperSpace('timber',true);
  assert.deepEqual(lines(timber).filter(([x])=>x<300),[[140,90,150,90],[145,85,145,95]]);
  assert.deepEqual(dots(timber),[]);
  assert.deepEqual(text(timber),['Band','(0, 24)','(0, 12)']);
});

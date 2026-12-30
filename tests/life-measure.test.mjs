import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const html=readFileSync(new URL('../life-lab.html',import.meta.url),'utf8');
const source=html.match(/<script id="life-model">([\s\S]*?)<\/script>/)[1];
const Life=runInNewContext(source+'\nLife');
const plain=value=>JSON.parse(JSON.stringify(value));
const single=seed=>({version:'occ-life-1',step:0,seed});
const pair=(reference,seed)=>({...single(seed),reference,origin:12});

test('a point counts all eight neighbors even when its measurement area is one cell',()=>{
  const probe={x:-7,y:16,radius:0};
  for(let mask=0;mask<512;mask++){
    const cells=[];
    for(let i=0;i<9;i++)if(mask&(1<<i))cells.push([probe.x+i%3-1,probe.y+Math.floor(i/3)-1]);
    const center=Number(Boolean(mask&16));
    assert.deepEqual(plain(Life.measure(single(cells),probe)),{
      a:null,b:{live:!!center,neighbors:cells.length-center,count:center,row:[center]},difference:null
    });
  }
});

test('the inclusive square and left-to-right section compare coordinates, not just total counts',()=>{
  const probe={x:-2,y:-5,radius:2};
  const a=[[-2,-5],[-4,-5],[-3,-5],[0,-3],[-4,-7],[1,-5]];
  const b=[[-4,-7],[-2,-5],[0,-5],[-1,-4],[0,-3],[-2,-8]];
  const state=pair(a,b),copy=plain(state);
  const expected={
    a:{live:true,neighbors:1,count:5,row:[1,1,1,0,0]},
    b:{live:true,neighbors:1,count:5,row:[0,0,1,0,1]},difference:4
  };
  const first=Life.measure(state,probe);
  assert.deepEqual(plain(first),expected);
  first.a.row.fill(0);
  assert.deepEqual(plain(Life.measure(state,probe)),expected);
  assert.deepEqual(state,copy);
  assert.equal(Life.measure(pair(a,[...a].reverse()),probe).difference,0);
  assert.deepEqual(plain(Life.measure(pair([],b),probe)),{
    a:{live:false,neighbors:0,count:0,row:[0,0,0,0,0]},b:expected.b,difference:5
  });
});

test('a maximum-width section stays exact at the limits of both axes',()=>{
  const m=Life.maxCoord,probe={x:m-96,y:96-m,radius:96};
  const copy=Life.validateProbe(probe);
  assert.notEqual(copy,probe);
  assert.deepEqual(plain(copy),probe);
  const a=[[m-192,-m],[m,192-m],[m-192,probe.y],[m,probe.y],[probe.x-1,probe.y]];
  const b=[[m-192,-m],[m,192-m],[probe.x+1,probe.y]];
  const result=Life.measure(pair(a,b),probe);
  assert.equal(result.difference,4);
  assert.equal(result.a.row.length,193);
  assert.deepEqual(plain(result.a.row),Array.from({length:193},(_,i)=>Number([0,95,192].includes(i))));
  assert.equal(result.b.row[97],1);
  assert.equal(result.a.neighbors,1);
  assert.equal(result.b.neighbors,1);
  assert.equal(Life.measure(single([[m,-m]]),{x:m,y:-m,radius:0}).b.live,true);
});

test('a probe rejects malformed inputs and any square extending outside the model',()=>{
  const m=Life.maxCoord,probe={x:0,y:0,radius:1};
  const inherited=Object.assign(Object.create({x:0}),{y:0,radius:1,extra:0});
  for(const value of [null,[],inherited,{x:0,y:0},{...probe,extra:true},
    ...[NaN,Infinity,-1,1.5,97,'1',null].map(radius=>({...probe,radius})),
    ...['x','y'].flatMap(axis=>[m,-m,m+1,-m-1,0.1,'0',false,NaN,Infinity].map(v=>({...probe,[axis]:v}))) ]){
    assert.throws(()=>Life.validateProbe(value));
    assert.throws(()=>Life.measure(single([]),value));
  }
});

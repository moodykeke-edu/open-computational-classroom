import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const {transfers,transferKey,transferLabels,transferBits,transferNumber,trialSetting,trialResult}=
  runInNewContext(read('transfer.js')+'\n({transfers,transferKey,transferLabels,transferBits,transferNumber,trialSetting,trialResult})');

function model(name){
  if(name==='maze') return runInNewContext(read('maze-engine.js')+'\nMaze');
  const source=read(name+'-lab.html').match(/<script id="([a-z]+)-model">([\s\S]*?)<\/script>/);
  assert.equal(source?.[1],name);
  return runInNewContext(source[2]+'\n'+name[0].toUpperCase()+name.slice(1));
}
const maze=model('maze'),rules=model('rules'),noise=model('noise'),golden=model('golden');

const readings={
  search(hash){
    const {walls,east}=maze.entry(hash);
    const {bfs,dfs}=maze.compare(new Set(walls),east);
    return [bfs,dfs].flatMap(frames=>{
      const tick=frames.findIndex(f=>f.action==='found');
      assert.ok(tick>0);
      return [frames[tick].path.length-1,tick];
    });
  },
  proof(hash){
    const {rule,seed,limit}=rules.entry(hash);
    assert.deepEqual([rule,limit,rules.radius],[218,31,32]);
    const {A,B,differences}=rules.compare(rule,seed,limit);
    return [A.rows[1][rules.radius],B.rows[1][rules.radius],differences];
  },
  materials(hash){
    const {seed,scale}=noise.preset(hash);
    assert.equal(scale,1);
    const {A,B}=noise.experiment(seed,scale);
    return [A.horizontal,A.vertical,B.horizontal,B.vertical];
  },
  zome(hash){
    const state=golden.preset(hash);
    assert.equal(state.tolerance,0.2);
    const {a,b,gap}=golden.compare(state);
    return [a,b,gap];
  }
};

test('each pair of trial links reproduces every worksheet reading from the offline lab',()=>{
  assert.deepEqual(Object.keys(transfers).sort(),Object.keys(readings).sort());
  for(const [key,page] of Object.entries(transfers)){
    assert.equal(transferKey('T-'+key),key);
    assert.equal(page.trials.length,2);
    assert.equal(page.readings.length,page.trials.length);
    for(const [i,[id]] of page.trials.entries()){
      const actual=readings[key]('#trial-'+id);
      assert.equal(actual.length,page.columns.length);
      assert.deepEqual([...page.readings[i]],actual,key+' '+id);
    }
    for(const english of [false,true]){
      const labels=transferLabels(key,english);
      assert.equal(labels.length,page.readings.flat().length+3);
      assert.equal(new Set(labels).size,labels.length);
      for(const label of labels)assert.match(label,english?/^[^\p{Script=Han}]*[a-z]/iu:/\p{Script=Han}/u);
    }
  }
  for(const id of [null,1,'search','T-','T-constructor','T-__proto__','T-proof/1'])assert.equal(transferKey(id),'');
});

test('all integer tolls are checked against the two ring paths, with a tie before the first reversal',()=>{
  const {bfs,dfs}=maze.compare(new Set(maze.maps.ring));
  const short=bfs.at(-1).path,long=dfs.at(-1).path;
  assert.ok(!long.includes(short[1]));
  const hits=[];
  assert.equal(transfers.search.max,12);
  for(let p=1;p<=12;p++){
    assert.equal(trialSetting('search',String(p)),p);
    const a=short.slice(1).reduce((cost,point)=>cost+(point===short[1]?p:1),0);
    const b=long.length-1;
    const result=trialResult('search',p);
    assert.deepEqual({...result},{a,b,hit:a===b+1});
    if(result.hit)hits.push(p);
  }
  assert.deepEqual(hits,[8]);
});

test('the full three-bit truth table separates Rules 90 and 94 at the center for exactly one seed',()=>{
  const hits=[];
  assert.equal(transfers.proof.max,7);
  for(let n=0;n<8;n++){
    const bits=rules.bits(n);
    assert.equal(transferBits('proof',n),bits);
    assert.equal(trialSetting('proof',bits),n);
    const {A,B}=rules.compare(94,n,1);
    const a=A.rows[1][rules.radius],b=B.rows[1][rules.radius];
    const result=trialResult('proof',n);
    assert.deepEqual({...result},{a,b,hit:a!==b},bits);
    if(result.hit)hits.push(bits);
  }
  assert.deepEqual(hits,['010']);
});

test('all 64 boards count each adjacent pair once and only balanced layouts qualify',()=>{
  const hits=[];
  let balanced=0;
  assert.equal(transfers.materials.max,63);
  for(let n=0;n<64;n++){
    const bits=n.toString(2).padStart(6,'0');
    assert.equal(transferBits('materials',n),bits);
    const valid=[...bits].filter(c=>c==='1').length===3;
    if(valid)balanced++;
    assert.equal(trialSetting('materials',bits),valid?n:null,bits);
    let a=0,b=0;
    for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
      if(bits[i]===bits[j])continue;
      const dx=Math.abs(i%3-j%3),dy=Math.abs(Math.floor(i/3)-Math.floor(j/3));
      if(dx+dy===1){a+=dx;b+=dy;}
    }
    const result=trialResult('materials',n);
    assert.deepEqual({...result},{a,b,hit:valid&&a+b===3&&a!==0},bits);
    if(result.hit)hits.push(bits);
  }
  assert.equal(balanced,20);
  assert.deepEqual(hits,['001011','011001','100110','110100']);
});

test('the fixed 0.6 mm allowance holds through three units and fails first on four',()=>{
  const hits=[];
  let previous=true;
  assert.equal(transfers.zome.max,6);
  for(let n=1;n<=6;n++){
    assert.equal(trialSetting('zome',String(n)),n);
    const state={...golden.preset('#trial-once'),a:[n,n,0],b:[0,0,n],tolerance:0.6};
    const {gap,within}=golden.compare(state);
    const result=trialResult('zome',n);
    assert.deepEqual({...result},{a:gap,b:state.tolerance,hit:previous&&!within});
    if(result.hit)hits.push(n);
    previous=within;
  }
  assert.deepEqual(hits,[4]);
});

test('blank settings restore the starting challenge and malformed settings do not coerce',()=>{
  for(const [key,page] of Object.entries(transfers)){
    assert.equal(trialSetting(key,''),page.initial);
    assert.equal(trialResult(key,page.initial).hit,false);
    for(const value of [null,undefined,false,true,0,1,101,111000,['1'],{},' ','-1','+1','1.0','1e0','1 ','0','01']){
      assert.equal(trialSetting(key,value),null,key+' '+String(value));
    }
  }
  for(const [key,value] of [['search','13'],['zome','7'],['proof','102'],['proof','0010'],
    ['materials','010'],['materials','1110000'],['materials','11x100']]){
    assert.equal(trialSetting(key,value),null);
  }
  assert.throws(()=>trialResult('other',1),/Unknown transfer/);
});

test('worksheet readings accept localized nonnegative decimals through 10000 and reject malformed values',()=>{
  for(const [value,expected] of [['0',0],[' ００５ ',5],['.2',0.2],[',4',0.4],['２６１．８',261.8],
    ['523，60',523.6],['10000',10000],['10000.00',10000]]){
    assert.equal(transferNumber(value),expected,value);
  }
  for(const value of [null,undefined,0,1,false,['2'],{},'', '  ','.','2.','-0.1','+1','0x10','2e3',
    '1 2','1,2.3','1,2,3','NaN','Infinity','0.2 mm','1/2','10000.01','9'.repeat(500)]){
    assert.equal(transferNumber(value),null,String(value));
  }
});

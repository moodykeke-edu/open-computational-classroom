import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('../coordinates.js',import.meta.url),'utf8');
const {compile,numeric}=runInNewContext(source+'\noccCoordinates',{},{
  contextCodeGeneration:{strings:false,wasm:false}
});

test('numeric environments feed the sixth argument of cell rules without changing old defaults',()=>{
  const field=numeric('sin((x-t)/3) + cos(y/5) - 0.25',['x','y','t']);
  const rule=compile('env > 0 && (n = 3 || alive && n = 2)');
  const score=numeric('env + n - 2*alive');
  for(let x=-4;x<=4;x++)for(let y=-3;y<=3;y++)for(let t=0;t<8;t++){
    const expected=Math.sin((x-t)/3)+Math.cos(y/5)-.25;
    const env=field(x,y,t);
    assert.equal(env,expected);
    assert.equal(rule(x,y,t,2,true,env),expected>0);
    assert.equal(rule(x,y,t,2,false,env),false);
    assert.equal(score(x,y,t,3,true,env),expected+3-2);
  }
  assert.equal(numeric('t+n+alive+env')(1,2),0);
  assert.equal(compile('env')(1,2,3,4,true),false);
  assert.equal(compile('env')(1,2,3,4,true,-.125),true);
  assert.equal(numeric('env')(1,2,3,4,true,-.125),-.125);
});

test('a variable list restricts every branch at compile time and cannot add new names',()=>{
  const allowed=Object.freeze(['x','y','t']);
  for(const [formula,token] of [
    ['sin(t) + n','n'],['x < y < alive','alive'],['1 || env','env'],
    ['max(1, min(x, env))','env'],['　ｘ＋\n ｅｎｖ','ｅｎｖ']
  ])assert.throws(()=>numeric(formula,allowed),error=>
    error.name==='SyntaxError'&&error.position===formula.lastIndexOf(token),formula);
  assert.equal(numeric('min(3,abs(-2))',[])(0,0),2);
  assert.throws(()=>numeric('x',[]),error=>error.position===0);
  assert.equal(numeric('env',['env'])(0,0,0,0,false,7),7);
  for(const name of ['constructor','toString','__proto__','external'])
    assert.throws(()=>numeric(name,[name]),error=>error.position===0);
  for(const invalid of [null,'x',{},['x',1]])
    assert.throws(()=>numeric('x',invalid),error=>error.name==='SyntaxError');
});

test('nonfinite numeric values yield NaN and reject a cell while finite extremes retain their signs',()=>{
  for(const formula of ['1/0','-1/0','sqrt(-1)','(1e308*2)^0','env!=0','!env','env','abs(env)']){
    const read=numeric(formula),matches=compile(formula);
    for(const env of [NaN,Infinity,-Infinity]){
      assert.ok(Number.isNaN(read(1,2,0,0,false,env)),formula);
      assert.equal(matches(1,2,0,0,false,env),false,formula);
    }
  }
  for(const env of [-Number.MAX_VALUE,-Number.MIN_VALUE,-0,0,Number.MIN_VALUE,Number.MAX_VALUE]){
    assert.equal(numeric('env')(0,0,0,0,false,env),env);
    assert.equal(compile('env')(0,0,0,0,false,env),env!==0);
  }
  assert.equal(numeric('x=0 || 1/x>0')(0,1),1);
  assert.equal(numeric('x!=0 && 1/x>0')(0,1),0);
});

test('compiled masks agree with independent coordinate calculations on both sides of the origin',()=>{
  const masks=[
    ['x=y',(x,y)=>x===y],
    ['x != y && abs(x) == abs(y)',(x,y)=>x!==y&&Math.abs(x)===Math.abs(y)],
    ['9 <= x^2 + y^2 < 49',(x,y)=>Math.hypot(x,y)>=3&&Math.hypot(x,y)<7],
    ['max(abs(x),abs(y))=5 || min(x,y,-1)<-7',(x,y)=>Math.max(Math.abs(x),Math.abs(y))===5||x< -7||y< -7],
    ['floor(sqrt(x*x+y*y)) % 2 = 0',(x,y)=>Math.floor(Math.sqrt(x*x+y*y))%2===0],
    ['sin(x/4)+cos(y/2) > .25',(x,y)=>Math.sin(x/4)+Math.cos(y/2)>.25]
  ];
  for(const [formula,expected] of masks){
    const matches=compile(formula);
    for(let x=-16;x<=16;x++)for(let y=-16;y<=16;y++)
      assert.equal(matches(x,y),expected(x,y),formula+' at '+x+','+y);
  }
});

test('time, neighbor count and alive can change independently between evaluations',()=>{
  const life=compile('n=3 || alive && n=2');
  const move=compile('x-t=y && !alive');
  for(let t=0;t<5;t++)for(let n=0;n<=8;n++)for(const alive of [true,false]){
    assert.equal(life(2,1,t,n,alive),n===3||(alive&&n===2));
    assert.equal(move(2,1,t,n,alive),t===1&&!alive);
  }
  assert.equal(compile('t=n=alive=0')(42,-7),true);
  assert.equal(compile('alive=1')(0,0,0,0,true),true);
  assert.equal(compile('x-y')(1,2),true);
  assert.equal(compile('x-y')(3,3),false);
});

test('powers bind right, a leading minus follows exponentiation and comparisons form chains',()=>{
  for(const formula of [
    '2^3^2 = 512','-2^2 = -4','(-2)^2 = 4','2^-2 = .25','2+3*4^2 = 50',
    '12/3/2 = 2','7-3-2 = 2','-7 % 3 = -1','floor(-.5) = -1',
    '1.2e2 * +1e-2 = 1.2','!0 && !(!1)','1 || 0 && 0',
    '1 < 3 <= 3 > -1','-1 = -1 != 1','(1<2) + (3=3) = 2'
  ])assert.equal(compile(formula)(0,0),true,formula);
  for(const formula of ['3 < 2 < 4','1<2>3','1=2=0','!(1 || 0) && 1'])
    assert.equal(compile(formula)(0,0),false,formula);
});

test('full-width keyboard input and mathematical signs retain their intended meaning',()=>{
  const match=compile('　ｍａｘ（ａｂｓ（ｘ），ａｂｓ（ｙ））≤３ ＆＆ ｘ≠ｙ\n ＆＆ ０ ≤ ｘ×２－ｙ÷２');
  assert.equal(match(2,-3),true);
  assert.equal(match(-2,3),false);
  assert.equal(match(4,3),false);
  assert.equal(match(1,1),false);
  assert.equal(compile('−２ ≥ −３ ｜｜ ｘ＝ｙ')(0,1),true);
});

test('nonfinite operations do not select cells and guarded branches short circuit',()=>{
  for(const formula of ['1/0','1/0 > 1','0%0 != 0','sqrt(-1)!=0','!sqrt(-1)','(10^999)^0','1/(1/0)=0'])
    assert.equal(compile(formula)(0,0),false,formula);
  const reciprocal=compile('x=0 || 1/x>0');
  assert.equal(reciprocal(0,0),true);
  assert.equal(reciprocal(1,0),true);
  assert.equal(reciprocal(-1,0),false);
  assert.equal(compile('!(x!=0 && sqrt(x-1)>0)')(0,0),true);
});

test('syntax errors point to the original zero-based UTF-16 offset, including EOF',()=>{
  for(const [formula,position] of [
    ['',0],['   ',3],['x + ',4],['x === y',4],['  ((x)',6],['y)',1],['x y',2],
    ['2x',1],['x & y',2],['y ! 2',2],['abs()',4],['abs(x,y)',5],['min(x)',5],
    ['max(x,)',6],['cos x',4],['z=0',0],['1e309',0],['.e',0],
    ['  ｘ≤２ ＆＆　？',9],['x\n  + 🐜',6]
  ])assert.throws(()=>compile(formula),error=>error.name==='SyntaxError'&&error.position===position,formula);
});

test('only formula tokens are accepted, even in a branch that would never run',()=>{
  for(const formula of [
    'Math.sin(x)','this','window','globalThis','constructor','__proto__','toString()',
    'x.constructor','x[0]','x; y','x => y','x += 2','x()','0 || (() => 1)()',
    '1 || alert(1)','x /* sample */','"1"','[x,y]','x ? y : 1','{x:1}'
  ])assert.throws(()=>compile(formula),error=>error.name==='SyntaxError'&&Number.isInteger(error.position),formula);
});

test('length and nesting limits reject excessive input at compile time',()=>{
  assert.equal(compile(' '.repeat(511)+'x')(1,0),true);
  assert.throws(()=>compile(' '.repeat(512)+'x'),error=>error.position===512);
  assert.equal(compile('('.repeat(32)+'x'+')'.repeat(32))(1,0),true);
  for(const formula of ['('.repeat(33)+'x'+')'.repeat(33),'!'.repeat(33)+'x','x^'.repeat(33)+'x',
    'abs('.repeat(33)+'x'+')'.repeat(33)])
    assert.throws(()=>compile(formula),error=>error.name==='SyntaxError'&&Number.isInteger(error.position));
});

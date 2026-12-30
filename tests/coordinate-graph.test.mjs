import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../coordinates.js',import.meta.url),'utf8');
const {arity,graph,formula,trace,numeric}=runInNewContext(source+'\noccCoordinates',{},{
  contextCodeGeneration:{strings:false,wasm:false}
});
const cell={x:-2,y:3,t:9,n:3,alive:true,env:0.5};
const read=(expr,c=cell)=>numeric(expr)(c.x,c.y,c.t,c.n,c.alive,c.env);

test('a single neighbor input fans out to two tests and changing one threshold affects just its branch',()=>{
  const model=graph('n=3 || alive && n=2');
  const nodes=op=>model.nodes.filter(node=>node.op===op);
  assert.equal(nodes('n').length,1);
  assert.ok(nodes('=').every(test=>test.args[0]===nodes('n')[0].id));
  const results=trace(model,cell);
  assert.equal(results.size,model.nodes.length);
  assert.deepEqual(Array.from(nodes('='),test=>results.get(test.id)),[1,0]);
  assert.equal(results.get(model.root),1);
  nodes('number')[0].value=4;
  assert.equal(formula(model),'n=4||alive&&n=2');
  for(const n of [0,2,3,4,8])for(const alive of [true,false]){
    const c={...cell,n,alive},expected=Number(n===4||alive&&n===2);
    assert.equal(trace(model,c).get(model.root),expected);
    assert.equal(read(formula(model),c),expected);
  }
});

test('the graph and text editor agree on precedence, functions, unary operations and mathematical glyphs',()=>{
  const cases=[
    ['−２^２',-4],['(−２)^２',4],['2^-2',0.25],['2^3^2',512],['(2^3)^2',64],
    ['+x-(-y)',1],['!alive+env',0.5],['！０^０',0],['(-x)^(y+1)',16],
    ['（ｎ×２＋ｙ）÷３',3],['floor(cos(0)+sqrt(4))+sin(0)',3],
    ['min(x,y,n,abs(x))',-2],['max(2,min(x,y),t)',9],['9/(3/3)',9],['9%(7%4)',0],
    ['1e16+(-1e16+1)',0],['(1e16+-1e16)+1',1],['x−(y−t)',4],
    ['1<2<3',1],['1<2>3',0],['(1<2)=(3<4)',1],['1=(2<3)',1],
    ['9 ≤ x^2+y^2 < 49',1],['abs(x)≠n && env≥.5',1],['n==3 || x=0',1],
    ['x=0 || (env=1 || alive) && y>0',1],['1/0',NaN],['sqrt(-1)',NaN]
  ];
  for(const [input,expected] of cases){
    const model=graph(input),text=formula(model);
    assert.equal(read(text),expected,input+' -> '+text);
    assert.equal(trace(model,cell).get(model.root),expected,input);
    for(const {op,args} of model.nodes)assert.equal(arity(op),args.length,input);
  }
});

test('reconnecting an existing output shares its value and leaves the original draft intact',()=>{
  const draft=graph('3*x+y'),copy=structuredClone(draft);
  const root=copy.nodes.find(n=>n.id===copy.root);
  root.args[1]=root.args[0];
  assert.equal(formula(copy,['x']),'3*x+3*x');
  const unused=copy.nodes.find(n=>n.op==='y');
  unused.args=[null,unused.id];
  const before=structuredClone(copy),values=trace(copy,cell,['x']);
  assert.equal(values.get(copy.root),-12);
  assert.equal(values.has(unused.id),false);
  assert.deepEqual(copy,before);
  assert.equal(formula(draft),'3*x+y');
  const reversed={nodes:[{id:103,op:'^',args:[100,200]},
    {id:200,op:'number',args:[],value:2},{id:100,op:'number',args:[],value:-3}],root:103};
  assert.equal(formula(reversed),'(-3)^2');
  assert.equal(trace(reversed,cell).get(103),9);
});

test('a guarded expression still produces the correct output while the invalid branch is inspected',()=>{
  for(const [input,expected] of [['x=0||1/x>0',1],['x!=0&&1/x>0',0],['x>1>1/x',0]]){
    const g=graph(input),probe={...cell,x:0},values=trace(g,probe);
    assert.equal(values.get(g.root),expected);
    assert.equal(read(formula(g),probe),expected);
    assert.ok(Number.isNaN(values.get(g.nodes.find(n=>n.op==='/').id)));
  }
});

test('the same parser enforces allowed variables, positions and invalid syntax in both directions',()=>{
  for(const input of ['n*2','env || 1','alert(1)','x+','(x+3','x === y','x.y']){
    let offset;
    assert.throws(()=>numeric(input,['x','y']),e=>Number.isInteger(offset=e.position));
    assert.throws(()=>graph(input,['x','y']),e=>e.name==='SyntaxError'&&e.position===offset);
  }
  const model=graph('1||alive');
  assert.throws(()=>formula(model,['x']),/Variable not allowed/);
  assert.throws(()=>trace(model,cell,['x']),/Variable not allowed/);
  for(const op of ['unknown','__proto__','constructor','x+1','1'])assert.throws(()=>arity(op),/Unknown operation/);
});

test('reject holes, cycles, duplicate identities and invalid values before replacing the active formula',()=>{
  for(const change of [
    g=>g.root=55,g=>g.nodes[0].id=-1,g=>g.nodes[0].id=1,g=>g.nodes[2].args.pop(),
    g=>g.nodes[2].args[0]=null,g=>g.nodes[2].args[0]=2,g=>delete g.nodes[2].args[0],
    g=>g.nodes[0].op='constructor',g=>g.nodes[1].value=NaN,g=>g.nodes[1].value='42',
    g=>g.nodes[1].value=Infinity,g=>g.nodes[1].args=[1],g=>g.nodes[0]=null
  ]){
    const model=graph('x+1');
    change(model);
    assert.throws(()=>formula(model),e=>e.name==='SyntaxError');
    assert.throws(()=>trace(model,cell),e=>e.name==='SyntaxError');
  }
  const cyclic=graph('abs(x+1)');
  cyclic.nodes[2].args[0]=cyclic.root;
  assert.throws(()=>formula(cyclic),/Cycle/);
});

test('enforce depth and length limits on the expanded output, keeping legal long chains compact',()=>{
  for(const text of ['x+'.repeat(255)+'y','x<'.repeat(255)+'y','min('+'x,'.repeat(200)+'y)','!'.repeat(32)+'x']){
    const model=graph(text);
    assert.equal(formula(model),text);
    assert.equal(trace(model,cell).get(model.root),read(text));
  }
  const nested=graph('!'.repeat(32)+'x');
  nested.nodes.push({id:33,op:'!',args:[nested.root]});
  nested.root=33;
  assert.throws(()=>formula(nested),/too deep/);
  const shared=graph('x');
  for(let id=1;id<=100;id++)shared.nodes.push({id,op:'+',args:[id-1,id-1]});
  shared.root=100;
  assert.throws(()=>formula(shared),/too long/);
  assert.throws(()=>trace(shared,cell),/too long/);
});

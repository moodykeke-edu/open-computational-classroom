import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const {D,C}=runInNewContext(read('coordinates.js')+'\n'+read('rule-graph.js')+
  '\n({D:occGraphDraft,C:occCoordinates})',{}, {contextCodeGeneration:{strings:false,wasm:false}});
const keys=['n','alive','x','y','env','t'];
const encode=d=>D.serialize(d,keys,'life-rule');
const decode=text=>D.restore(text,keys,'life-rule');

test('reconnecting a node updates only its consumer and prevents a loop before any edit',()=>{
  const draft=D.parse('n=3 || (alive && n=2)',keys),g=draft.graph;
  const first=g.nodes.find(n=>n.op==='=');
  const lit=g.nodes.find(n=>n.op==='alive');
  const before=encode(draft);
  assert.throws(()=>D.connect(g,g.root,first.id,0),/Cycle/);
  assert.throws(()=>D.connect(g,first.id,first.id,1),/Cycle/);
  assert.throws(()=>D.connect(g,999,first.id,1));
  assert.throws(()=>D.connect(g,lit.id,first.id,2));
  assert.equal(encode(draft),before);
  D.connect(g,lit.id,first.id,1);
  assert.equal(C.formula(g),'n=alive||alive&&n=2');
  D.connect(g,lit.id,D.target,0);
  assert.equal(C.formula(g),'alive');
  assert.throws(()=>D.remove(g,lit.id));
  D.remove(g,first.id);
  assert.equal(C.formula(g),'alive');
  assert.ok(g.nodes.some(q=>q.args.includes(null)));
});

test('same graph, layout, shared inputs and unused draft nodes survive an offline round trip',()=>{
  const draft=D.parse('3*x + y',keys);
  draft.graph.nodes.push({id:27,op:'min',args:[null,null]});
  draft.positions[27]={x:480.25,y:80};
  assert.equal(encode(decode(encode(draft))),encode(draft));
  const original=JSON.parse(encode(draft));
  for(const change of [
    d=>d.kind='ink',d=>d.version='wrong',d=>d.graph.nodes.push(d.graph.nodes[1]),d=>d.graph.root=27,
    d=>d.graph.nodes[0].value='1',d=>d.graph.nodes[1].op='color',d=>d.graph.nodes.at(-1).args[0]=27,
    d=>d.graph.nodes.at(-1).args[1]=30,d=>d.source='x',d=>d.positions[27].x=-1,
    d=>d.positions[27].y=150001,d=>delete d.positions[-1],d=>d.positions.bad={},
  ]){
    const data=structuredClone(original);change(data);
    assert.throws(()=>decode(JSON.stringify(data)));
  }
  assert.throws(()=>D.restore(encode(draft),['x'],'life-rule'));
});

test('every term of a full-length comparison chain can be saved and reopened',()=>{
  const chain='1<'.repeat(255)+'1';
  const draft=D.parse(chain,keys);
  assert.equal(draft.graph.nodes.length,765);
  assert.equal(C.formula(decode(encode(draft)).graph),chain);
  const decorated=JSON.parse(encode(draft));
  decorated.graph.comment='extra data';
  decorated.positions[0].custom='extra data';
  decorated.graph.nodes[0].custom='extra data';
  assert.equal(encode(decode(JSON.stringify(decorated))),encode(draft));
});

test('arrangement puts every dependency before its consumer on disjoint node rectangles',()=>{
  for(const source of ['n=3 || (alive && n=2)','3*x+y','x','max(0,x-y)*(n=1||t%4=2)','x*x+y*y<25','x<=y<t']){
    const {graph,positions}=D.parse(source,keys);
    assert.equal(Object.keys(positions).length,graph.nodes.length+1);
    const points=Object.values(positions);
    for(const [i,a] of points.entries())for(const b of points.slice(i+1)){
      assert.ok(Math.abs(a.x-b.x)>=145||Math.abs(a.y-b.y)>=80,source);
    }
    for(const n of [...graph.nodes,{id:D.target,args:[graph.root]}])for(const id of n.args){
      assert.ok(positions[n.id].x>positions[id].x,source);
    }
    D.remove(graph,graph.nodes.find(n=>n.id!==graph.root)?.id??999);
    assert.doesNotThrow(()=>D.layout(graph));
  }
});

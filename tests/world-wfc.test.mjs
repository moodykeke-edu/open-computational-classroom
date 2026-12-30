import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const {WorldGrid,WorldWFC}=runInNewContext(read('world-grid.js')+'\n'+read('world-wfc.js')+'\n({WorldGrid,WorldWFC})');
const {entropy,solve,strategy}=WorldWFC;
const policies=['entropy','fewest','scan'].flatMap(order=>['weighted','uniform','first'].map(draw=>({order,draw})));
const triangle={neighbors:[[1,2],[0,2],[0,1]],domains:[7,7,7],weights:[1,1,1],allowed:[2,1,4],seed:1};
const plain=value=>JSON.parse(JSON.stringify(value));

function replay(input,result){
  const live=[...input.domains],trail=[];
  let depth=0;
  for(const event of result.events){
    const {cell,from,before,after,entropy:bits,kind}=event;
    assert.equal(live[cell],before);
    assert.equal(bits,entropy(before,input.weights));
    if(kind==='backtrack'){
      const prior=trail.pop();
      assert.equal(prior.cell,cell);
      assert.equal(prior.before,after);
      assert.equal(prior.after,before);
      if(prior.kind==='select')depth--;
    }else trail.push(event);
    if(kind==='select'){
      depth++;
      assert.equal(event.choices&before,event.choices);
      assert.equal(event.choices&after,after);
    }else assert.equal(Object.hasOwn(event,'choices'),false);
    assert.equal(event.depth,depth);
    if(kind==='conflict')assert.equal(after,0);
    if(from!==-1){
      assert.ok(input.neighbors[cell].includes(from));
      const support=input.allowed.reduce((sum,m,i)=>live[from]&(1<<i)?sum|m:sum,0);
      assert.equal(WorldWFC.support(live[from],input.allowed),support);
      assert.equal(after,before&support);
    }
    if(kind==='backtrack')assert.equal(after&before,before);
    else assert.equal(after&before,after);
    live[cell]=after;
  }
  assert.deepEqual(live,[...result.domains]);
  for(let i=result.events.length-1;i>=0;i--){
    const {cell,before,after}=result.events[i];
    assert.equal(live[cell],after);
    live[cell]=before;
  }
  assert.deepEqual(live,[...input.domains]);
}

test('a neighbor accepts the union of all supported tiles, including the empty set',()=>{
  const allowed=[2,1,4];
  assert.equal(WorldWFC.support(0,allowed),0);
  assert.equal(WorldWFC.support(5,allowed),6);
  assert.equal(WorldWFC.support(7,allowed),7);
});

test('strategy values are independent and reject extra, inherited and executable options',()=>{
  const defaults={order:'entropy',draw:'weighted'};
  assert.deepEqual(plain(strategy()),defaults);
  strategy().draw='first';
  assert.deepEqual(plain(strategy()),defaults);
  assert.deepEqual(solve(triangle),solve({...triangle,strategy:defaults}));
  for(const policy of policies){
    const copy=strategy(policy);
    assert.deepEqual(plain(copy),policy);
    assert.notEqual(copy,policy);
  }
  let invoked=false;
  const getter={get order(){invoked=true;return 'entropy';},draw:'uniform'};
  for(const candidate of [null,0,true,'scan',[],{},getter,{order:'fewest'},{...defaults,draw:0},
    {...defaults,order:'__proto__'},{...defaults,draw:'constructor'},{...defaults,order:['scan']},
    Object.assign(Object.create(defaults),{x:1,y:2}),{...defaults,[Symbol('extra')]:true},
    JSON.parse('{"order":"scan","draw":"first","__proto__":{}}'),{...defaults,extra:null}]){
    assert.throws(()=>strategy(candidate),/Invalid strategy/);
    assert.throws(()=>solve({...triangle,strategy:candidate}),/Invalid strategy/);
  }
  assert.equal(invoked,false);
});

test('cell order and tile draw can be varied independently and do not change the reported entropy',()=>{
  const input={neighbors:[[],[],[],[]],domains:[1,7,3,11],weights:[1,1,1,100],allowed:[15,15,15,15],seed:9};
  const expected={scan:1,fewest:2,entropy:3};
  for(const policy of policies){
    const result=solve({...input,strategy:policy});
    assert.equal(result.events[0].cell,expected[policy.order]);
    completed(input,result);
    replay(input,result);
  }
});

test('retry choices exclude exhausted alternatives at every depth and budgets preserve exact prefixes',()=>{
  const policy={order:'scan',draw:'first'};
  const input={...triangle,strategy:policy};
  const success=solve(input);
  const retries=success.events.filter(e=>e.kind==='select');
  assert.deepEqual(plain(retries.map(e=>[e.before,e.choices,e.after,e.depth])),[[7,7,1,1],[7,6,2,1],[7,4,4,1]]);
  completed(input,success);
  replay(input,success);
  const nested={...input,neighbors:[[],[2,3],[1,3],[1,2]],domains:[3,3,3,3]};
  const result=solve(nested);
  assert.equal(result.status,'impossible');
  const attempts=result.events.filter(e=>e.kind==='select');
  assert.deepEqual(plain(attempts.map(e=>[e.depth,e.choices])),[[1,3],[2,3],[2,2],[1,2],[2,3],[2,2]]);
  for(let limit=0;limit<=result.events.length;limit++){
    const prefix=solve({...nested,limit});
    assert.equal(prefix.status,limit===result.events.length?'impossible':'limit');
    assert.deepEqual(prefix.events,result.events.slice(0,limit));
    replay(nested,prefix);
  }
});

function completed(input,result){
  assert.equal(result.status,'solved');
  result.domains.forEach((mask,i)=>{
    assert.ok(mask>0&&!(mask&(mask-1)));
    assert.equal(mask&input.domains[i],mask);
    for(const j of input.neighbors[i])assert.ok(input.allowed[Math.log2(mask)]&result.domains[j]);
  });
}

test('weighted entropy in bits selects the least uncertain unresolved cell, even with more options',()=>{
  assert.equal(entropy(0,[1,2]),0);
  assert.equal(entropy(2,[1,2]),0);
  assert.equal(entropy(3,[Number.MAX_VALUE,Number.MAX_VALUE]),1);
  assert.ok(Math.abs(entropy(3,[1,3])-.8112781244591328)<1e-12);
  const input={...triangle,neighbors:[[],[],[]],domains:[1,3,7],allowed:[7,7,7],weights:[1,1,100]};
  const result=solve(input);
  assert.equal(result.events[0].cell,2);
  assert.equal(result.events[0].kind,'select');
  assert.equal(result.events[0].entropy,entropy(7,input.weights));
  completed(input,result);
  replay(input,result);
});

test('seeded draws respect the selected policy, gaps and all twenty tile positions',()=>{
  const input={neighbors:[[]],weights:Array(20).fill(1),domains:[1|(1<<19)],allowed:Array(20).fill(0)};
  input.weights[19]=3;
  for(let seed=0;seed<128;seed++){
    for(const [draw,cutoff] of [['weighted',.25],['uniform',.5],['first',1]]){
      const result=solve({...input,seed,strategy:{order:'scan',draw}});
      assert.equal(result.domains[0],WorldGrid.random(seed)()<cutoff?1:1<<19);
    }
  }
});

test('an odd cycle forces a real contradiction, rollback and a successful alternate choice',()=>{
  const initial=plain(triangle),result=solve(triangle);
  assert.deepEqual(triangle,initial);
  assert.deepEqual(solve(triangle),result);
  assert.deepEqual([...result.domains],[4,4,4]);
  const order=result.events.map(e=>e.kind);
  assert.ok(order.indexOf('conflict')>0);
  assert.ok(order.indexOf('backtrack')>order.indexOf('conflict'));
  assert.ok(order.lastIndexOf('select')>order.lastIndexOf('backtrack'));
  completed(triangle,result);
  replay(triangle,result);
  for(let limit=0;limit<result.events.length;limit++){
    const partial=solve({...triangle,limit});
    assert.equal(partial.status,'limit');
    assert.deepEqual(partial.events,result.events.slice(0,limit));
    replay(triangle,partial);
  }
  assert.deepEqual(solve({...triangle,limit:result.events.length}),result);
});

test('fixed and partial domains propagate before selection, and impossible cases retain the conflict',()=>{
  const chain={...triangle,neighbors:[[1],[0,2],[1]],domains:[1,7,7]};
  const result=solve(chain);
  assert.deepEqual([...result.domains],[1,2,1]);
  assert.ok(result.events.every(e=>e.kind==='reduce'));
  replay(chain,result);
  for(const input of [{...chain,domains:[1,7,2]},{...triangle,domains:[3,3,3]},{...chain,domains:[7,0,7]}]){
    const failure=solve(input);
    assert.equal(failure.status,'impossible');
    assert.equal(failure.events.at(-1).kind,'conflict');
    replay(input,failure);
  }
});

test('all nine strategies agree with exhaustive search on all four-cell graphs and 64 compatibility tables',()=>{
  const edges=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
  const pairs=[[0,0],[0,1],[0,2],[1,1],[1,2],[2,2]];
  for(let table=0;table<64;table++){
    const allowed=[0,0,0];
    pairs.forEach(([a,b],i)=>{
      if(table&(1<<i)){allowed[a]|=1<<b;allowed[b]|=1<<a;}
    });
    for(let graph=0;graph<64;graph++){
      const neighbors=[[],[],[],[]];
      const links=edges.filter((_,i)=>graph&(1<<i));
      for(const [a,b] of links){neighbors[a].push(b);neighbors[b].push(a);}
      const input={neighbors,domains:[7,7,7,7],weights:[1,2,3],allowed,seed:graph*64+table};
      let possible=false;
      for(let code=0;code<81&&!possible;code++){
        const colors=[0,1,2,3].map(i=>Math.floor(code/3**i)%3);
        possible=links.every(([a,b])=>allowed[colors[a]]&(1<<colors[b]));
      }
      for(const policy of policies){
        const result=solve({...input,strategy:policy});
        assert.equal(result.status,possible?'solved':'impossible');
        if(possible)completed(input,result);
      }
    }
  }
});

test('529-cell square, hex and Voronoi maps satisfy every edge and retain their fixed seeds',()=>{
  for(const kind of ['square','hex','voronoi']){
    const {cells}=WorldGrid.make(kind,23,42);
    const input={neighbors:cells.map(c=>c.neighbors),domains:Array(529).fill(7),
      weights:[2,1,2],allowed:[3,7,6],seed:999999};
    input.domains[0]=1;
    input.domains[528]=4;
    const result=solve(input);
    completed(input,result);
    replay(input,result);
  }
});

test('invalid topology, asymmetric rules, weights, domains and budgets fail before solving',()=>{
  for(const patch of [{weights:[]},{weights:Array(21).fill(1)},{weights:[1,0,3]},{weights:[1,NaN,1]},
    {weights:[Infinity,1,1]},{weights:[1,-1,2]},{allowed:[1,1,4]},{allowed:[1,1]},{allowed:[1,1,8]},
    {domains:[-1,2,3]},{domains:[1.1,2,3]},{domains:[8,2,3]},{domains:[1]},{domains:[]},
    {neighbors:[[0],[],[]]},{neighbors:[[1],[],[]]},{neighbors:[[1,1],[0],[]]},
    {neighbors:[[3],[0],[]]},{neighbors:[[],[]]},{neighbors:[null,[],[]]},
    {seed:'1'},{seed:-1},{seed:1000000},{seed:.5},{limit:-1},{limit:1.5},{limit:100001}])
    assert.throws(()=>solve({...triangle,...patch}));
  assert.throws(()=>entropy(8,[1,1,1]));
  assert.throws(()=>entropy(3,[1,0]));
});

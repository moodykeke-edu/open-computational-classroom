import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const source=['world-grid','tidal-engine','tidal-strategy']
  .map(name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8')).join('\n');
const {Tide,TideStrategy:S}=runInNewContext(source+'\n({Tide,TideStrategy})');
const plain=x=>JSON.parse(JSON.stringify(x));

test('all 108 student programs complete five real rounds against each style with legal moves',()=>{
  const {route,split,guard,power}=S.options;
  let n=0;
  for(const r of route)for(const s of split)for(const g of guard)for(const p of power){
    const program=Object.freeze({route:r,split:s,guard:g,power:p});
    const {games}=S.run(program,n++,3);
    assert.deepEqual(plain(games.map(x=>x.bot)),[0,1,2]);
    for(const {score,moves,spent} of games){
      assert.equal(moves.length,5);
      const energy=[0,0];
      let state=Tide.initial();
      for(const [a,b] of moves){
        const step=Tide.step(state,a,b);
        assert.equal([...a.ships].sort((x,y)=>y-x).join(''),s);
        assert.equal(Math.max(...a.lights),g==='cover'?1:2);
        if(p==='save')assert.equal(a.t,0);
        if(p==='rush')assert.equal(a.t>=1&&a.t<=3,state.energy[0]>=4);
        if(p==='focus')assert.equal(a.t>=4,state.energy[0]>=3);
        if(p==='reserve'&&state.round<5)assert.ok(step.next.energy[0]>=4);
        for(const i of [0,1])energy[i]+=step.spent[i];
        state=step.next;
      }
      assert.deepEqual(score,state.score);
      assert.deepEqual(plain(spent),energy);
      assert.ok(energy.every(e=>e<=16));
    }
  }
  assert.equal(n,108);
});

test('paired trials share opponents and seeds, and keep the opening opponent blind to our program',()=>{
  const a=S.run(S.medium,42), b=S.run({...S.medium,split:'400'},42);
  assert.deepEqual(a,S.run(S.medium,42));
  assert.equal(a.games.length,30);
  assert.deepEqual(a.games.slice(0,8),S.run(S.medium,42,8).games);
  assert.notDeepEqual(a.games[0].seed,S.run(S.medium,43,1).games[0].seed);
  assert.equal(S.run(S.medium,0xffffffff,300).games.length,300);
  for(const [i,game] of a.games.entries()){
    assert.equal(game.bot,b.games[i].bot);
    assert.equal(game.seed,b.games[i].seed);
    assert.deepEqual(game.moves[0][1],b.games[i].moves[0][1]);
    assert.notDeepEqual(game.moves[0][0].ships,b.games[i].moves[0][0].ships);
  }
});

test('single-player decisions replay batch orders using only previously revealed rounds',()=>{
  const result=S.run(S.medium,0,12);
  let wins=0,draws=0,losses=0,margin=0,spent=0;
  for(const game of result.games){
    let state=Tide.initial();
    const history=[];
    for(const pair of game.moves){
      const before=JSON.stringify([state,history]);
      const a=S.play(S.medium,state,0,history,game.seed);
      const b=S.play(S.bots[game.bot],state,1,history,game.seed);
      assert.equal(before,JSON.stringify([state,history]));
      assert.deepEqual(plain([a,b]),plain(pair));
      history.push(pair);
      state=Tide.step(state,...pair).next;
      spent+=Tide.cost(a.t);
    }
    const diff=state.score[0]-state.score[1];
    if(diff>0)wins++;else if(diff<0)losses++;else draws++;
    margin+=diff;
  }
  assert.deepEqual({...result,games:null},{wins,draws,losses,margin,spent,games:null});
});

test('avoid and track include the previous paid tactic, from either seat',()=>{
  const me={ships:[4,0,0],lights:[2,0,0],t:0};
  const plan={route:'avoid',guard:'track',split:'400',power:'save'};
  for(const side of [0,1]){
    const face=t=>{
      const enemy={ships:[2,1,1],lights:[1,0,1],t};
      const orders=side?[enemy,me]:[me,enemy];
      const state=Tide.step(Tide.initial(),...orders).next;
      return plain(S.play(plan,state,side,[orders],55));
    };
    assert.deepEqual(face(0),{ships:[0,4,0],lights:[2,0,0],t:0});
    assert.deepEqual(face(5).ships,[0,0,4]);
    assert.deepEqual(face(2).lights,[0,2,0]);
  }
});

test('reserve forgoes an affordable action, then spends in the final round',()=>{
  const {moves}=S.run(S.medium,42,1).games[0];
  const fourth=moves.slice(0,3).reduce((s,p)=>Tide.step(s,...p).next,Tide.initial());
  assert.equal(fourth.energy[0],4);
  assert.ok(Tide.legal(fourth,0).some(a=>a.t!==0));
  assert.equal(moves[3][0].t,0);
  assert.ok(moves[4][0].t>0);
});

test('reject unrecognised rules, invalid limits, unrevealed or inconsistent history',()=>{
  for(const key of Object.keys(S.options))assert.throws(()=>S.run({...S.medium,[key]:'other'}));
  for(const n of [-1,1.5,NaN,'7',0x100000000])assert.throws(()=>S.run(S.medium,n));
  for(const n of [0,1.5,NaN,'7',301])assert.throws(()=>S.run(S.medium,1,n));
  const pair=S.run(S.medium,3,1).games[0].moves[0];
  const first=Tide.initial(),second=Tide.step(first,...pair).next;
  assert.throws(()=>S.play(S.medium,first,0,[pair]));
  assert.throws(()=>S.play(S.medium,second,0,[]));
  assert.throws(()=>S.play(S.medium,first,2,[]));
  assert.throws(()=>S.play(S.medium,{...second,score:[80,80]},0,[pair]));
  assert.throws(()=>S.play(S.medium,second,0,[[pair[0]]]));
});

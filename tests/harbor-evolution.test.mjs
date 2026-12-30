import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const read=file=>readFileSync(new URL("../"+file+".js",import.meta.url),"utf8");
const {P,M,B,E}=runInNewContext(["territory","world-grid","world-route","tidal-league","harbor-map","harbor",
  "harbor-blocks","harbor-program","harbor-evolution"].map(read).join("\n")+
  "\n({P:HarborProgram,M:HarborMap,B:HarborBlocks,E:HarborEvolution})");
const plain=value=>JSON.parse(JSON.stringify(value));
const key=rows=>JSON.stringify(P.program(rows));
const points=stats=>stats.wins*3+stats.draws;
const margin=(stats,lens)=>5*stats.diff-(lens==="thrift"?stats.spent:0);

function run(task,base,options={}){
  const it=E.evolve(task,base,options);
  const {size=24,generations=3}=options;
  const total=size*generations*9;
  for(let done=18;done<=total;done+=18){
    const step=it.next();
    assert.equal(step.done,false);
    assert.deepEqual(plain(step.value),{done,total,generation:Math.ceil(done/(size*9))});
  }
  const result=it.next();
  assert.equal(result.done,true);
  assert.equal(result.value.done,total);
  assert.equal(result.value.history.length,generations);
  return result.value;
}

function tally(games){
  const totals={wins:0,draws:0,losses:0,diff:0,spent:0};
  for(const {state,side} of games){
    const delta=state.hp[side]-state.hp[1-side];
    if(delta>0)totals.wins++;
    else if(delta<0)totals.losses++;
    else totals.draws++;
    totals.spent+=state.spent[side];
    totals.diff+=delta;
  }
  return totals;
}

function replay(task,rows,rival){
  return tally([0,1].map(side=>({side,state:P.match(task.seed,side?[rival,rows]:[rows,rival],true,task.config).state})));
}

test("both ports contribute their own hull and energy totals on an asymmetric chart",()=>{
  const task=P.course(13,{grid:M.edit(M.fresh(),12,3,false)}),a=P.preset(0),b=P.preset(2);
  const expected=replay(task,a,b);
  assert.deepEqual(expected,{wins:0,draws:1,losses:1,diff:-1,spent:74});
  assert.deepEqual(plain(E.evaluate(task,a,[b])),expected);
  assert.deepEqual(plain(E.evaluate(task,b,[a])),replay(task,b,a));
});

// Observe the real matches without substituting synthetic results.
function observe(task,base,options){
  const matches=[],match=P.match;
  P.match=(seed,teams,trace,config)=>{
    const game=match(seed,teams,trace,config);
    matches.push({teams,state:game.state});
    return game;
  };
  try{return {report:run(task,base,options),matches};}
  finally{P.match=match;}
}

function entrants(games,rivals){
  const pool=[];
  for(let i=0;i<games.length;i+=18){
    const pair=games[i+16].teams;
    assert.deepEqual(games[i+17].teams,pair.slice().reverse());
    for(const side of [0,1]){
      const rows=pair[side],start=i+side*8;
      const fixtures=games.slice(start,start+8).map(({teams,state},j)=>{
        assert.equal(key(teams[j%2]),key(rows));
        assert.equal(key(teams[1-j%2]),key(rivals[Math.floor(j/2)]));
        return {state,side:j%2};
      });
      fixtures.push({state:games[i+16].state,side},{state:games[i+17].state,side:1-side});
      pool.push({rows,stats:tally(fixtures)});
    }
  }
  return pool;
}

test("selection ranks ten games per member, keeps elites and produces both crossover and mutation",()=>{
  const task=P.course(24,{grid:M.fresh(24)}),base=P.preset(0),rivals=[1,2,3,0].map(P.preset);
  const first={};
  for(const lens of E.lenses){
    const {report,matches}=observe(task,base,{rate:35,lens});
    first[lens]=report.history[0].stats;
    assert.equal(matches.length,report.done+4);
    const seen=new Set();
    let previous=[],crossed=0,mutated=0;
    for(const [index,champion] of report.history.entries()){
      const pool=entrants(matches.slice(index*216,(index+1)*216),rivals);
      const keys=new Set(pool.map(u=>key(u.rows)));
      keys.forEach(k=>seen.add(k));
      assert.equal(champion.generation,index+1);
      assert.equal(champion.diversity,keys.size);
      const best=Math.max(...pool.map(u=>points(u.stats)));
      const leaders=pool.filter(u=>points(u.stats)===best);
      assert.equal(margin(champion.stats,lens),Math.max(...leaders.map(u=>margin(u.stats,lens))));
      assert.ok(leaders.some(u=>key(u.rows)===key(champion.rows)&&
        Object.keys(u.stats).every(field=>u.stats[field]===champion.stats[field])));
      if(!index){
        assert.ok(!keys.has(key(P.preset(4))));
      }else{
        assert.ok(keys.has(key(report.history[index-1].rows)));
        const clones=new Set(previous.map(key)),crosses=new Set();
        for(const a of previous)for(const b of previous)for(let cut=1;cut<a.length;cut++){
          crosses.add(key(a.slice(0,cut).concat(b.slice(cut-P.limit))));
        }
        let altered=0;
        for(const {rows} of pool){
          const k=key(rows);
          if(clones.has(k))continue;
          if(crosses.has(k))crossed++;
          else altered++;
        }
        assert.ok(altered<=champion.mutations);
        mutated+=altered;
      }
      previous=pool.map(u=>u.rows);
    }
    assert.ok(crossed>0&&mutated>0);
    assert.equal(report.unique,seen.size);
  }
  assert.equal(points(first.damage),points(first.thrift));
  assert.ok(first.damage.diff>first.thrift.diff&&first.damage.spent>first.thrift.spent);
});

test("blocks spar on both sides, stay intact and can be compared to the final rules by replay",()=>{
  const task=P.course(9999,{grid:M.edit(M.fresh(),12,3,false),life:48,waves:3,income:5,bank:0});
  const base=B.preset(),snapshot=plain({task,base});
  const {report,matches}=observe(task,base,{rate:80,lens:"thrift"});
  assert.deepEqual(plain({task,base}),snapshot);
  assert.deepEqual(report.player,base);
  assert.equal(matches.slice(0,report.done).filter(m=>m.teams.some(B.is)).length,24*3*2);
  assert.ok(report.history.every(c=>Array.isArray(P.program(c.rows))));
  assert.equal(report.test.seed,task.seed);
  assert.deepEqual(report.test.config,task.config);
  assert.deepEqual(plain(report.baseline),replay(report.test,base,P.preset(4)));
  assert.deepEqual(plain(report.final),replay(report.test,report.history.at(-1).rows,P.preset(4)));
});

test("transfer redraws all twenty charts and measures both ports without changing the lesson",()=>{
  for(const grid of [null,M.fresh(13)]){
    const task=P.course(13,{grid,waves:3,bank:0,life:45,income:7}),original=plain(task);
    const base=B.preset(1),echo=P.preset(4),games=[];
    for(let k=1;k<=20;k++){
      const seed=(13+7919*k)%10000;
      const config={...task.config,grid:grid?M.fresh(seed):null};
      for(const side of [0,1]){
        const teams=side?[echo,base]:[base,echo];
        games.push({side,state:P.match(seed,teams,true,config).state});
      }
    }
    assert.deepEqual(plain(E.transfer(task,base)),tally(games));
    assert.deepEqual(plain(task),original);
  }
});

test("a cancelled run cannot change the next seeded selection or its holdout scores",()=>{
  const task=P.course(),base=P.preset(0),snapshot=plain({task,base});
  const it=E.evolve(task,base);
  it.next();
  assert.equal(it.return().done,true);
  const result=run(task,base);
  assert.deepEqual(result,run(task,base,{size:24,generations:3,rate:35,lens:"damage"}));
  assert.deepEqual(plain({task,base}),snapshot);
  assert.equal(result.test.seed,3504);
  assert.deepEqual(plain(result.baseline),replay(result.test,base,P.preset(4)));
  assert.deepEqual(plain(result.final),replay(result.test,result.history.at(-1).rows,P.preset(4)));
});

test("trial options, levels and both program formats are checked before the first fixture",()=>{
  const task=P.course(0),base=P.preset(0);
  for(const [name,values] of Object.entries({size:[24,80,200],generations:[3,6,12],rate:[10,35,80],lens:["damage","thrift"]})){
    for(const value of values){
      const it=E.evolve(task,base,{[name]:value});
      assert.equal(it.next().value.done,18);
      it.return();
    }
    for(const value of [null,0,-1,1.5,NaN,Infinity,999,String(values[0]).toUpperCase(),"constructor"]){
      assert.throws(()=>E.evolve(task,base,{[name]:value}).next(),/Invalid breeding trial/);
    }
  }
  for(const data of [null,{...task,seed:10000},{...task,config:{grid:[]}}])
    assert.throws(()=>E.evolve(data,base).next());
  for(const rows of [[],base.slice(0,-1),{...B.preset(),main:[]}]){
    assert.throws(()=>E.evolve(task,rows).next());
  }
});

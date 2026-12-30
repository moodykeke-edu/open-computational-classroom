import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {test} from "node:test";
import assert from "node:assert/strict";

const read=n=>readFileSync(new URL("../"+n,import.meta.url),"utf8");
const html=read("shipyard.html");
const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
const model=scripts.slice(0,-1).map(read).join("\n");
const {S,M}=runInNewContext(model+"\n({S:Shipyard,M:ChannelMap})");
const board={seed:13,edits:[]},blue=S.preset(0),red=S.preset(1);
const plain=x=>JSON.parse(JSON.stringify(x));
const equal=(a,b)=>assert.deepEqual(plain(a),plain(b));
const mirror=i=>i+10-2*(i%11);
const distance=(a,b)=>Math.abs(a%11-b%11)+Math.abs(Math.floor(a/11)-Math.floor(b/11));
function run(iter,total){
  let progress=0;
  for(let item=iter.next();;item=iter.next()){
    if(item.done){
      if(total)assert.equal(progress,total);
      return item.value;
    }
    assert.equal(item.value.done,++progress);
    if(total)assert.equal(item.value.total,total);
  }
}

test("each program sees only the public state and swapping ports mirrors every route",()=>{
  for(const map of [board,{seed:0,edits:[]},{seed:9999,edits:[]},S.mapEdit(board,4,3)]){
    for(let n=0;n<6;n++){
      const a=S.preset(n),b=S.preset((n+1)%6);
      const x=S.match(map,a,b),y=S.match(map,b,a),same=S.match(map,a,a);
      equal(x.score,y.score.slice().reverse());
      equal(x.searched,y.searched.slice().reverse());
      equal(x.energy,y.energy.slice().reverse());
      assert.equal(same.margin,0);
      equal(x.turns[0][0],same.turns[0][0]);
      for(const [r,pair] of x.turns.entries())for(const [i,move] of pair.entries()){
        equal({...move,path:move.path.map(mirror)},y.turns[r][1-i]);
      }
    }
  }
});

test("topmost matching condition wins and all decision metrics derive from the legal path",()=>{
  const a=[S.block(1,"center"),S.block(2,"first"),S.block()];
  const b=[a[1],a[0],a[2]];
  const one=S.match(board,a,red),two=S.match(board,b,red);
  assert.equal(one.turns[0][0].index,0);
  assert.equal(two.turns[0][0].index,0);
  assert.notDeepEqual(one.turns[0][0].path,two.turns[0][0].path);
  for(const when of S.conditions.slice(0,-1)){
    const rows=[S.block(4,when),S.block(0)];
    const match=S.match(board,rows,red);
    for(const [r,[move]] of match.turns.entries()){
      const {owners,goals,map,fuel,pos}=match.states[r];
      const score=i=>owners.reduce((sum,v,id)=>sum+((v&(1<<i))?(goals.includes(id)?5:1)/(v===3?2:1):0),0);
      const dark=goals.filter(id=>!owners[id]);
      const active={first:!r,last:r===2,behind:score(0)<score(1),ahead:score(0)>score(1),
        center:!owners[38],rich:fuel[0]>8,close:dark.some(id=>distance(id,pos[0])<=2)};
      assert.equal(move.index,active[when]?0:1);
      const rule=rows[move.index],{path}=move;
      assert.equal(path[0],pos[0]);
      assert.ok(path.every((id,k)=>map.costs[id]&&(!k||distance(id,path[k-1])===1)));
      const cost=path.slice(1).reduce((v,id)=>v+map.costs[id],0);
      assert.ok(cost<=fuel[0]);
      const reserve=r===2?0:Math.min(2,fuel[0]-cost);
      const fresh=[...new Set(path)].filter(id=>!owners[id]);
      const t=fresh.filter(id=>goals.includes(id)).length,w=fresh.length-t;
      const remaining=dark.filter(id=>!path.includes(id));
      const gap=remaining.length?Math.min(...remaining.map(id=>distance(id,path.at(-1)))):0;
      equal([move.spent,move.reserve,move.towers,move.water,move.gap],[cost,reserve,t,w,gap]);
      assert.equal(move.rank,t*rule.beacon+w*rule.water+reserve*rule.save-gap*rule.pull);
      assert.ok(move.explored>0&&move.explored<=(fuel[0]+1)*rule.width);
    }
  }
});

test("invalid blocks fail before racing and programs detach from editable inputs",()=>{
  const fallback=S.block(),first=S.block(0,"first");
  for(const rows of [null,[],[first],[first,first,fallback],[fallback,first],[fallback,fallback],
    [...S.conditions.slice(0,6).map(k=>S.block(1,k)),fallback],[{...first,when:"future"},fallback]])
    assert.throws(()=>S.program(rows));
  for(const change of [{water:0,beacon:0},{beacon:13},{water:7},{save:-1},{pull:5},{width:2},
    {width:"12"},{save:NaN},{beacon:1.2},{water:null}]){
    assert.throws(()=>S.match(board,[{...fallback,...change}],red));
  }
  const copy=S.program([first,fallback]);
  fallback.save=4;first.when="last";
  assert.equal(copy[0].when,"first");
  assert.equal(copy[1].save,1);
});

test("budget, connectivity, symmetry, protected sites and erase work on the canonical board",()=>{
  const a=S.mapEdit(board,6,3);
  equal(a.edits,[[4,3]]);
  const b=S.mapEdit(a,0,0),c=S.mapEdit(b,35,1);
  assert.equal(M.create(c.seed,c.edits).spent,8);
  assert.throws(()=>S.mapEdit(c,1,1),/budget/);
  assert.throws(()=>S.mapEdit(board,2,0),/cut/);
  for(const id of [33,43,13,19,38,57,63,-1,77,1.5])assert.throws(()=>S.mapEdit(board,id,3));
  for(const edits of [[[6,3]],[[0,3]],[[0,2]],[[4,1],[4,3]],[[4,1],[0,1]],[[4,"1"]]])
    assert.throws(()=>M.create(13,edits));
  equal(S.mapEdit(a,4,null),board);
  equal(S.mapEdit(a,6,0),board);
  equal(c.edits,[[0,0],[4,3],[35,1]]);
  equal(board.edits,[]);
});

function connected(costs){
  const seen=new Set([33]);
  for(const i of seen)for(const j of [i+1,i-1,i+11,i-11])
    if(costs[j]&&distance(i,j)===1)seen.add(j);
  return seen.size===costs.filter(Boolean).length;
}

test("an independent flood and all 106 legal one-pair edits recover the worst reversal",()=>{
  const search=run(S.challenge(board,blue,red));
  equal(search.before,[28,23]);
  const costs=M.create(13).costs;
  let least=Infinity,count=0;
  for(let id=0;id<77;id++)if(id<=mirror(id)&&![13,33,38,57].includes(id)){
    for(const cost of [0,1,3,5]){
      if(cost===costs[id])continue;
      const next=costs.slice();
      next[id]=next[mirror(id)]=cost;
      if(!connected(next))continue;
      count++;
      const result=S.match({seed:13,edits:[[id,cost]]},blue,red);
      least=Math.min(least,result.margin);
    }
  }
  assert.equal(count,106);
  assert.equal(search.tried,count);
  assert.equal(search.worst.margin,least);
  equal(search.worst.board,{seed:13,edits:[[4,3]]});
  equal(search.worst.score,[22,29]);
  equal(S.match(search.worst.board,blue,red).score,search.worst.score);
});

test("the 100-map trial, first-loss shortcut and chosen counterexample all reproduce",()=>{
  const seq=S.sequence(13,1000);
  assert.equal(new Set(seq).size,1000);
  assert.ok(seq.every((seed,k)=>seed===(13+7919*k)%10000));
  for(const bad of [0,1001,"10",2.5])assert.throws(()=>S.sequence(13,bad));
  const summary=run(S.testMaps(board,blue,red,100),100);
  equal(summary,{wins:41,draws:19,losses:40,margin:33,energy:2308,work:18549,
    first:{board:{seed:7932,edits:[]},score:[23.5,27.5]}});
  const early=run(S.testMaps(board,blue,red,100,true));
  equal(early.first,summary.first);
  assert.equal(early.wins+early.draws+early.losses,2);
  equal(S.match(early.first.board,blue,red).score,early.first.score);
  const edited=S.mapEdit(board,4,3);
  const start=run(S.testMaps(edited,blue,red,100,true));
  equal(start.first.board,edited);
  assert.equal(start.losses,1);
});

test("every team meets every rival once per map and rankings, energy and work follow the replays",()=>{
  const teams=Array.from({length:6},(_,i)=>S.preset(i)),edited=S.mapEdit(board,4,3);
  assert.throws(()=>run(S.tournament(teams.slice(0,2),board,5)));
  assert.throws(()=>run(S.tournament(teams,board,4)));
  const out=run(S.tournament(teams,edited,5),75);
  const seen=new Set();
  const rows=teams.map(()=>({points:0,for:0,against:0,energy:0,work:0}));
  for(const {seed,a,b,score} of out.matches){
    assert.ok(a!==b);
    const id=[seed,Math.min(a,b),Math.max(a,b)].join("-");
    assert.ok(!seen.has(id));seen.add(id);
    const map=seed===13?edited:{seed,edits:[]};
    const game=S.match(map,teams[a],teams[b]);
    equal(score,game.score);
    for(const [i,t] of [a,b].entries()){
      rows[t].points+=score[i]>score[1-i]?3:score[i]===score[1-i]?1:0;
      rows[t].for+=score[i];rows[t].against+=score[1-i];
      rows[t].work+=game.searched[i];rows[t].energy+=game.energy[i];
    }
  }
  assert.equal(seen.size,75);
  equal([...new Set(out.matches.map(g=>g.seed))],S.sequence(13,5));
  const order=rows.map((r,team)=>({...r,team,diff:r.for-r.against})).sort((a,b)=>
    b.points-a.points||b.diff-a.diff||b.for-a.for);
  for(const [i,row] of out.rows.entries()){
    const expected=order[i],k=row.team;
    equal([k,row.points,row.for,row.diff,row.played,out.work[k],out.energy[k]],
      [expected.team,expected.points,expected.for,expected.diff,25,expected.work,expected.energy]);
    assert.equal(row.wins+row.draws+row.losses,25);
    assert.equal(row.points,row.wins*3+row.draws);
  }
  const ties=run(S.tournament([blue,blue,blue],board,1),3);
  assert.ok(ties.rows.every(r=>r.rank===1&&r.draws===2));
});

test("portfolios are replayed in full and refuse changed scores, paths, costs, search counts or maps",()=>{
  const v=S.snapshot(board,blue,red,"Alpha"),v2=S.snapshot(S.mapEdit(board,4,3),red,blue,"Beta");
  const file={format:S.format,versions:[v,v2]};
  const loaded=S.decode(plain(file));
  equal(loaded,file.versions);
  loaded[0].paths[0][0][0]=-1;
  assert.equal(v.paths[0][0][0],33);
  for(const corrupt of [
    v=>v.score[1]++,v=>v.energy[0]++,v=>v.searched[1]++,v=>v.paths[1][0].pop(),
    v=>v.paths[0][1][0]=33,v=>v.pair.reverse(),v=>v.pair[0][0].width=0,
    v=>v.board.seed=-1,v=>v.board.edits=[[13,0]],v=>v.board.edits=[],
    v=>v.note="x".repeat(161),v=>delete v.score
  ]){
    const copy=plain(file);
    corrupt(copy.versions[1]);
    assert.throws(()=>S.decode(copy));
  }
  for(const bad of [null,{...file,format:"other"},{...file,versions:[]},{...file,versions:Array(25).fill(v)}])
    assert.throws(()=>S.decode(bad));
  equal(S.decode(file),file.versions);
});

function desk(search=""){
  const elements={},events={},queue=[];
  const getElementById=id=>{
    if(!html.includes('id="'+id+'"')&&!elements.panel?.innerHTML.includes('id="'+id+'"'))return null;
    return elements[id]??={setAttribute(){}};
  };
  runInNewContext(model+"\n"+read(scripts.at(-1)),{
    document:{documentElement:{},getElementById,querySelectorAll:()=>[],addEventListener:(type,fn)=>{events[type]=fn;}},
    location:{search,hash:""},URLSearchParams,clearInterval,matchMedia:()=>({matches:false}),
    window:{addEventListener:(type,fn)=>{events[type]=fn;}},
    performance:{now:()=>0},setTimeout:fn=>queue.push(fn)
  });
  const act=action=>events.click({target:{closest:()=>({dataset:{action}})}});
  const change=(pick,value)=>elements.panel.onchange({target:{dataset:{pick},value:String(value)}});
  const paint=id=>elements.chart.onclick({target:{closest:()=>({dataset:{id}})}});
  const load=(data,size=500)=>elements.file.onchange({target:{files:[{size,text:async()=>JSON.stringify(data)}]}});
  return {elements,act,change,paint,load,print:events.beforeprint,flush:()=>queue.shift()()};
}

test("invalid edits, zero rewards and malformed files leave the interactive workshop usable",async()=>{
  const {elements:e,act,change,paint,load}=desk("?lang=en&seed=13&edits=bad");
  assert.match(e.message.textContent,/invalid edits/i);
  assert.match(e.manual.href,/seed=13/);
  act("tool:0");paint(33);
  assert.match(e.message.textContent,/port/i);
  paint(2);
  assert.match(e.message.textContent,/isolate/i);
  assert.doesNotMatch(e.manual.href,/edits=/);
  act("tool:3");paint(4);
  assert.equal(new URLSearchParams(e.manual.href.split("?")[1]).get("edits"),"[[4,3]]");
  change("weight:0:water",0);
  const prior=e.trace.innerHTML;
  change("weight:0:beacon",0);
  assert.match(e.message.textContent,/positive weight/i);
  assert.equal(e.trace.innerHTML,prior);
  act("tab:book");
  act("record");
  const saved=e.panel.innerHTML;
  const v=S.snapshot(board,blue,red,"<b>student note</b>");
  const bad=plain(v);bad.score[0]++;
  await load({format:S.format,versions:[v,bad]});
  assert.match(e.message.textContent,/unchanged/i);
  assert.equal(e.panel.innerHTML,saved);
  await load({format:S.format,versions:[v]},180001);
  assert.match(e.message.textContent,/unchanged/i);
  await load({format:S.format,versions:[v]});
  assert.match(e.message.textContent,/imported 1/i);
  assert.equal(e.memo1.textContent,v.note);
  assert.ok(!e.panel.innerHTML.includes(v.note));
});

test("the paired lesson changes one condition, wins locally and loses ground over 20 common charts",()=>{
  const {elements:e,flush,print}=desk("?lesson=13");
  flush();
  print();
  assert.match(e.paper.innerHTML,/最后一轮/);
  assert.equal((e.paper.innerHTML.match(/★/g)||[]).length,6);
  assert.match(e.panel.innerHTML,/22 ∶ 29/);
  assert.match(e.panel.innerHTML,/22 ∶ 19/);
  assert.match(e.panel.innerHTML,/6\/6\/8.*\+10/);
  assert.match(e.panel.innerHTML,/5\/4\/11.*-21/);
});

test("bounded map forms and a cancelled series do not overwrite the next comparison",()=>{
  const seed=html.match(/<input id="seed"[^>]*>/)[0];
  for(const attr of ['type="number"','min="0"','max="9999"','step="1"',"required"])
    assert.ok(seed.includes(attr));
  const {elements:e,act,change,flush}=desk("?seed=9999&lang=en");
  e.newMap.onclick();
  assert.match(e.manual.href,/seed=0/);
  act("tab:league");
  act("race");
  assert.match(e.panel.innerHTML,/<progress/);
  act("cancel");
  act("tab:test");
  change("sample",10);
  act("batch");
  const running=e.panel.innerHTML;
  flush();
  assert.equal(e.panel.innerHTML,running);
  flush();
  assert.doesNotMatch(e.panel.innerHTML,/<progress/);
  assert.match(e.panel.innerHTML,/Different maps/);
  assert.doesNotMatch(e.panel.innerHTML,/Round robin/);
});

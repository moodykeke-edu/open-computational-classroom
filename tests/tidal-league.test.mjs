import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const source = ["tidal-engine.js","tidal-league.js"].map(name =>
  readFileSync(new URL("../"+name,import.meta.url),"utf8")).join("\n");
const {create,record,standings,encode,decode} = runInNewContext(source+"\nTideLeague");
const plain = value => JSON.parse(JSON.stringify(value));
const north = (protectedLane,t=0) => ({
  ships:[4,0,0],lights:protectedLane ? [2,0,0] : [0,2,0],t
});
// North is worth 10 across all five rounds. Two lights reduce four arrivals to two.
const game = (a=true,b=false) => Array.from({length:5},()=>[north(a),north(b)]);

test("each pair plays once, with fair byes, balanced sides and no run of three starts",()=>{
  for (const count of [3,4,5,6]) {
    const {schedule} = create(count);
    const teams = Array.from({length:count},(_,i)=>i);
    const rounds = count%2 ? count : count-1;
    const perRound = Math.floor(count/2);
    const pairs = new Set(), byes = [], starts = teams.map(()=>"");
    assert.equal(schedule.length, count*(count-1)/2);
    for (let i=0; i<rounds; i++) {
      const fixtures = schedule.slice(i*perRound,(i+1)*perRound);
      const players = [];
      const rest = fixtures[0].bye;
      if (count%2) {
        players.push(rest);
        byes.push(rest);
      } else assert.equal(rest,null);
      for (const {round,a,b,bye} of fixtures) {
        assert.equal(round,i+1);
        assert.equal(bye,rest);
        players.push(a,b);
        pairs.add([a,b].sort().join("/"));
        starts[a]+="A";
        starts[b]+="B";
      }
      assert.deepEqual(players.sort(),teams);
    }
    assert.equal(pairs.size,schedule.length);
    assert.deepEqual(byes.sort(),count%2 ? teams : []);
    for (const sides of starts) {
      const first = sides.replaceAll("B","").length;
      assert.ok(Math.abs(2*first-sides.length)<=1);
      assert.doesNotMatch(sides,/AAA|BBB/);
    }
  }
});

test("the three-team table awards 3/1/0, uses margin then goals, and shares ranks",()=>{
  const initial = create(3);
  const [{a,b,bye}] = initial.schedule;
  const first = record(initial,game());
  assert.deepEqual(plain(first.results[0].score),[30,20]);
  assert.deepEqual(plain(standings(first)),[
    {team:a,played:1,wins:1,draws:0,losses:0,for:30,against:20,diff:10,points:3,rank:1},
    {team:bye,played:0,wins:0,draws:0,losses:0,for:0,against:0,diff:0,points:0,rank:2},
    {team:b,played:1,wins:0,draws:0,losses:1,for:20,against:30,diff:-10,points:0,rank:3}
  ]);
  const tied = standings(record(record(first,game()),game()));
  assert.deepEqual(plain(tied.map(x=>x.team)),[0,1,2]);
  assert.ok(tied.every(x=>x.rank===1 && x.points===3 && x.wins===1 && x.losses===1));
  const bigWin = game();
  bigWin[0][0].t = 4;
  const byDiff = standings(record(record(record(initial,bigWin),game()),game()));
  assert.deepEqual(plain(byDiff.map(x=>[x.team,x.points,x.diff,x.rank])),
    [[a,3,6,1],[bye,3,0,2],[b,3,-6,3]]);
  const draw = game(true,true);
  const byGoals = standings(record(record(record(initial,game(false,false)),draw),draw));
  assert.ok(byGoals.every(x=>x.draws===2 && x.points===2 && x.diff===0));
  assert.deepEqual(plain(byGoals.map(x=>[x.for,x.rank])),[[50,1],[50,1],[40,3]]);
});

test("every fixture starts with fresh batteries and cooldowns, including after a saved round",()=>{
  for (const count of [3,4,5,6]) {
    let league = create(count);
    const full = [1,2,3,0,1].map(t=>[north(true,t),north(false,t)]);
    for (let i=0; i<league.schedule.length; i++) {
      const previous = league;
      league = record(previous,full);
      assert.equal(previous.results.length,i);
      assert.equal(league.results.length,i+1);
      assert.deepEqual(league.results[i].score,league.results[0].score);
      const loaded = decode(plain(encode(league)));
      assert.deepEqual(loaded,league);
      league = loaded;
    }
    const rows = standings(league);
    assert.ok(rows.every(row=>row.played===count-1));
    assert.equal(rows.reduce((s,x)=>s+x.diff,0),0);
    assert.throws(()=>record(league,full),/complete/);
  }
});

test("export isolates validated orders and reopening recalculates scores, fixtures and standings",()=>{
  const moves = game();
  moves[0][0].notes = "private";
  const current = record(create(4),moves);
  moves[0][0].ships[0] = 999;
  const data = plain(encode(current));
  assert.deepEqual(data,{format:"occ-tide-league-1",count:4,matches:[game()]});
  const forged = {...data,score:[88,0],schedule:[],results:[],standings:[{points:99}]};
  forged.matches[0][0][1].name = "ignored";
  const loaded = decode(forged);
  assert.deepEqual(loaded,current);
  const second = encode(loaded);
  second.matches[0][0][0].lights[0] = 100;
  forged.matches[0][0][0].ships[0] = 100;
  assert.deepEqual(plain(loaded.results[0].moves),game());
});

test("invalid fixtures, cards, overdraws and formats cannot partially update the running league",()=>{
  for (const count of [null,2,7,3.5,"4",NaN,Infinity]) assert.throws(()=>create(count));
  const current = record(create(3),game());
  const snapshot = plain(current);
  const data = plain(encode(current));
  for (const bad of [null,{},[],{...data,format:"occ-tide-1"},{...data,count:7},
    {...data,matches:{}},{...data,matches:Array(2)},{...data,matches:Array(4).fill(game())}]) {
    assert.throws(()=>decode(bad));
  }
  const short = game().slice(1);
  const repeated = [1,1,0,0,0].map(t=>[north(true,t),north(false)]);
  const broke = [1,2,3,1,0].map(t=>[north(true),north(false,t)]);
  for (const bad of [null,short,Array(5),[...game(),...short],[...short,[]],[...short,[north(true)]],
    [...short,[north(true),{...north(false),ships:[5,0,0]}]],repeated,broke]) {
    assert.throws(()=>record(current,bad));
    assert.throws(()=>decode({...data,matches:[...data.matches,bad]}));
    assert.deepEqual(plain(current),snapshot);
  }
});

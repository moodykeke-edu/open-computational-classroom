import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Script, runInNewContext } from "node:vm";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const html = read("proof-lab.html");
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const lab = scripts.slice(0,2).map(m=>m[2]).join("\n");
const lean = read("Ant.lean").replaceAll("\r\n", "\n");
const model = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const { levels, newRound, answer, openLevel, finished, retry, squareBit, checkUndo } =
  runInNewContext(model + "\n({levels,newRound,answer,openLevel,finished,retry,squareBit,checkUndo})");
const keys = ["BA", "CB", "AC", "BA", "CB", "ACB"];
const index = letter => "ABC".indexOf(letter);

test("the six finished proofs match the checked Ant.lean declarations and tactics", () => {
  assert.equal(levels.length, keys.length);
  const names = [];
  for (const level of levels) {
    for (const snippet of level.solution.split("\n\n")) {
      const name = snippet.match(/^theorem (\w+)/)[1];
      assert.ok(lean.includes("\n" + snippet + "\n"), name);
      assert.ok(lean.includes("#print axioms " + name + "\n"), name);
      names.push(name);
    }
  }
  assert.deepEqual(names, ["blackWest", "whiteWest", "flipTwice", "differentTurns",
    "samePose", "differentNext", "poseIsInsufficient", "undoStep"]);
  for (const helper of ["retreatMove", "restoreBoard", "unturnTurn"]) {
    assert.ok(lean.includes("theorem " + helper + " "));
    assert.ok(levels.at(-1).solution.includes(helper));
  }
});

test("13 moves, 26 targeted corrections, both languages, one accepted action per goal", () => {
  const round = newRound();
  for (const [i, level] of levels.entries()) {
    openLevel(round, i);
    assert.equal(level.steps.length, keys[i].length);
    for (const msg of [level.name, level.title, level.rule, level.given, level.caption, level.takeaway]) {
      assert.equal(msg.length, 2);
      assert.ok(msg.every(s => s.trim()));
    }
    for (const [j, step] of level.steps.entries()) {
      assert.deepEqual([step.ask.length, step.why.length, step.options.length], [2, 2, 3]);
      assert.ok(step.goal.trim());
      const correct = index(keys[i][j]);
      for (const [k, option] of step.options.entries()) {
        assert.ok([...option, ...step.ask, ...step.why].every(s => s.trim()));
        assert.equal(option.length, k === correct ? 2 : 4);
        if (k === correct) continue;
        answer(round, k);
        assert.equal(round.wrong, k);
        assert.equal(round.positions[i], j);
      }
      answer(round, correct);
      assert.equal(round.wrong, null);
      assert.equal(round.positions[i], j + 1);
    }
    assert.ok(finished(round, i));
    answer(round, 1);
    assert.ok(finished(round, i));
  }
  assert.ok(levels.every((_, i) => finished(round, i)));
  retry(round);
  assert.equal(round.positions[5], 0);
  assert.ok(finished(round, 4));
});

test("changing levels preserves partial work, retry clears the current error", () => {
  const round = newRound();
  answer(round, index("B"));
  openLevel(round, 5);
  for (const bad of [-1, 3, 0.5, "0", undefined]) answer(round, bad);
  assert.equal(round.positions[5], 0);
  answer(round, index("C"));
  assert.equal(round.wrong, 2);
  retry(round);
  assert.equal(round.wrong, null);
  openLevel(round, 0);
  assert.equal(round.positions[0], 1);
  answer(round, index("A"));
  assert.ok(finished(round, 0));
});

test("the growing square encoding assigns every cell a distinct bit, beginning at the ant",()=>{
  const bits=new Set();
  for(let r=0;r<=12;r++){
    for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++){
      if(Math.max(Math.abs(x),Math.abs(y))!==r)continue;
      bits.add(squareBit(x,y));
    }
    assert.equal(bits.size,(2*r+1)**2);
    for(let i=0;i<bits.size;i++)assert.ok(bits.has(1n<<BigInt(i)));
  }
  assert.equal(squareBit(0,0),1n);
});

test("undoStep examples honor both turn tables and preserve every cell outside the displayed board",()=>{
  const turnWhite=[1,2,3,0],turnBlack=[3,0,1,2],moves=[[0,1],[1,0],[0,-1],[-1,0]];
  for(const first of [0n,1n<<233n]){
    for(let i=first;i<first+2048n;i++){
      const {before,after,undo,ok}=checkUndo(i);
      const dir=Number(i%4n),board=i/4n;
      const turned=(board%2n?turnBlack:turnWhite)[dir];
      assert.deepEqual({...before},{x:0,y:0,dir,board});
      assert.deepEqual([after.x,after.y],moves[turned]);
      assert.equal(after.dir,turned);
      assert.equal(after.board,board%2n?board-1n:board+1n);
      assert.equal(ok,true);
      assert.deepEqual(before,undo);
    }
  }
  assert.throws(()=>checkUndo(-1n));
});

test("the offline proof source and shared toolbar are available in presentation mode", () => {
  assert.doesNotMatch(html, /<link[^>]*href=|\bfetch\(/i);
  assert.match(html, /href="Ant\.lean"/);
  assert.match(html, /<a id="compare" href="Ant\.lean" data-demo-only hidden>/);
  assert.doesNotMatch(html, /<details(?! data-explain)/);
  assert.equal(scripts.length, 5);
  assert.deepEqual(scripts.filter(([,attrs])=>/\bsrc=/i.test(attrs)).map(m=>m[1].trim()),
    ['src="editor-runner.js"','src="idea-bench.js"','src="records.js" data-lab="proof"']);
  assert.equal(scripts[2][2],"");
  new Script(lab+"\n"+read("records.js"));
});

test("loading a proof setup reopens just its starting goal and never imports answers", () => {
  const node=()=>({
    children:[],
    get firstElementChild(){return this.children[0];},
    append(...items){this.children.push(...items);},
    replaceChildren(){this.children=[];},
    setAttribute(key,value){this[key]=String(value);},
    focus(){},click(){this.onclick();},getBoundingClientRect(){return {top:0,bottom:1};}
  });
  const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,node()]));
  let demo=false;
  const app={document:{documentElement:{classList:{contains:key=>demo&&key==="occ-demo"}},
    addEventListener(key,listener){this[key]=listener;},getElementById:id=>ids[id],createElement:node},
    location:{search:"?lang=en"},window:{innerHeight:800},URLSearchParams};
  runInNewContext(lab,app);
  const live=app.window.occStream;
  const key=(name,overrides={})=>{
    let handled=false;
    app.document.keydown({key:name,target:{closest:()=>null},preventDefault(){handled=true;},...overrides});
    return handled;
  };
  assert.equal(key("B"),false);
  demo=true;
  for(const override of [{repeat:true},{isComposing:true},{altKey:true},{ctrlKey:true},{metaKey:true},
    {defaultPrevented:true},{target:{closest:()=>true}}])assert.equal(key("B",override),false);
  assert.equal(key("D"),false);
  assert.equal(key("a"),true);
  assert.match(ids.feedback.textContent,/Try again/);
  assert.equal(key("B"),true);
  assert.equal(ids.goal.textContent,levels[0].steps[1].goal);
  const goal=ids.goal.textContent;
  live.step();
  assert.equal(ids.instances.hidden,false);
  assert.equal(key("a"),false);
  assert.match(ids.instanceValue.textContent,/Case 1 .*White/);
  for(let i=0;i<4;i++)live.step();
  assert.match(ids.instanceValue.textContent,/Case 5 .*Black/);
  assert.match(ids.instanceCheck.textContent,/restored/);
  assert.equal((ids.caseDiagram.innerHTML.match(/<rect /g)||[]).length,75);
  ids.lang.onclick();
  assert.match(ids.caseScope.textContent,/通用证明.*undoStep/);
  assert.match(ids.instanceValue.textContent,/实例 5/);
  ids.lang.onclick();
  live.reset();
  assert.equal(ids.instances.hidden,true);
  assert.equal(ids.goal.textContent,goal);
  live.step();
  assert.match(ids.instanceValue.textContent,/Case 1 /);
  for(const [level,key] of keys.entries()){
    const setup={version:"occ-proof-1",level};
    app.restoreSetup(setup);
    assert.equal(ids.instances.hidden,true);
    assert.equal(ids.goal.textContent,levels[level].steps[0].goal);
    assert.equal(ids.given.textContent,levels[level].given[1]);
    assert.equal(ids.compare.hidden,true);
    ids.options.children[(index(key[0])+1)%3].onclick();
    assert.match(ids.feedback.textContent,/Try again/);
    for(const choice of key)ids.options.children[index(choice)].onclick();
    assert.equal(ids.goal.textContent,levels[level].solution);
    assert.equal(ids.compare.hidden,false);
    assert.deepEqual({...app.readSetup()},setup);
    for(const bad of [null,[],Object.create(setup),{...setup,answer:2},{...setup,version:"occ-maze-1"},
      ...[-1,6,1.5,"0",null,false].map(n=>({...setup,level:n}))]){
      assert.throws(()=>app.restoreSetup(bad),/Invalid proof level/);
      assert.equal(ids.goal.textContent,levels[level].solution);
    }
    app.restoreSetup(setup);
    assert.equal(ids.goal.textContent,levels[level].steps[0].goal);
    assert.equal(ids.feedback.textContent,"");
    assert.equal(ids.next.hidden,true);
    ids.lang.onclick();
    assert.equal(ids.given.textContent,levels[level].given[0]);
    ids.lang.onclick();
  }
});

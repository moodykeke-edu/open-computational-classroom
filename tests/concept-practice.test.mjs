import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {createContext,runInContext} from "node:vm";

const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
const data=createContext({});
for(const file of ["catalog.js","concept-examples.js","editor-material.js"])runInContext(read(file),data,{filename:file});
const {concepts,conceptDrills,conceptPhases,lessonBook,occMaterial}=runInContext(
  "({concepts,conceptDrills,conceptPhases,lessonBook,occMaterial})",data);

test("every concept has five distinct bilingual prompts connected to a lesson that teaches it",()=>{
  assert.deepEqual(new Set(Object.keys(conceptDrills)),new Set(Object.keys(concepts)));
  assert.equal(conceptPhases.length,5);
  const seen=[new Set(),new Set()];
  for(const [id,{lab,steps}] of Object.entries(conceptDrills)){
    assert.ok(lessonBook[lab]?.concepts.includes(id),id);
    assert.equal(steps.length,conceptPhases.length,id);
    for(const pair of steps){
      assert.equal(pair.length,2,id);
      assert.match(pair[0],/\p{Script=Han}/u);
      assert.match(pair[1],/[a-z]/i);
      assert.doesNotMatch(pair[1],/\p{Script=Han}/u);
      for(const [lang,line] of pair.entries()){
        assert.doesNotMatch(line,/[<>]/);
        assert.ok(!seen[lang].has(line),id+" "+line);
        seen[lang].add(line);
      }
    }
    for(const lang of [0,1]){
      const sheet=occMaterial.make("concept",id,Boolean(lang));
      assert.ok(sheet.includes(lessonBook[lab].field[lang]),id);
      let last=-1;
      for(const [i,pair] of steps.entries()){
        const at=sheet.indexOf(pair[lang]);
        assert.ok(at>last,id);
        assert.ok(sheet.includes(conceptPhases[i].cue[lang]),id);
        last=at;
      }
    }
  }
});

test("student practice remembers each concept independently and exports literal drafts in the chosen language",()=>{
  const location=new URL("../index.html#study/bfs",import.meta.url);
  const fields=conceptPhases.map((_,i)=>({dataset:{response:String(i)},closest(){return this;}}));
  const save={},panel={
    dataset:{},
    querySelector:q=>q==="[data-save-draft]"?save:null,
    querySelectorAll:q=>q==="[data-response]"?fields:[]
  };
  const main={
    set innerHTML(value){
      this.markup=value;
      const match=value.match(/data-inquiry="([^"]+)" data-concept-practice="([^"]+)"/);
      assert.ok(match);
      panel.dataset={inquiry:match[1],conceptPractice:match[2]};
    },
    querySelector:()=>null,
    querySelectorAll:q=>q==="[data-inquiry]"?[panel]:[]
  };
  const lang={},document={documentElement:{},querySelector:q=>q==="#content"?main:q==="#lang"?lang:{}};
  const window={scrollTo(){},addEventListener(name,handler){this[name]=handler;}};
  const context=createContext({URL,URLSearchParams,location,window,document,history:{replaceState(){}}});
  for(const [,file] of read("index.html").matchAll(/<script src="([^"]+)"/g)){
    if(file!=="teacher.js")runInContext(read(file),context,{filename:file});
  }
  let file;
  context.zgDownload=(name,mime,body)=>{file={name,mime,body};};
  assert.match(main.markup,/maze-lab\.html\?lesson=2" target="_blank" rel="noopener"/);
  const entries=["甲组","3 → 5","~~~\n<script>test</script>","*同伴记录*","新路线"];
  for(const [i,line] of entries.entries()){
    fields[i].value=line;
    fields[i].oninput();
  }
  location.hash="#study/dfs";window.hashchange();
  assert.ok(fields.every(field=>field.value===""));
  fields[0].value="other task";fields[0].oninput();
  location.hash="#study/bfs";window.hashchange();lang.onclick();
  assert.match(main.markup,/maze-lab\.html\?lesson=2&lang=en/);
  assert.deepEqual(Array.from(fields,f=>f.value),entries);
  assert.doesNotMatch(main.markup,/甲组|<script>/);
  save.onclick();
  assert.equal(file.name,"OCC-concept-bfs-en.md");
  assert.equal(file.body,occMaterial.make("concept","bfs",true,false,entries));
  assert.match(file.body,/~~~~text\n~~~\n<script>test<\/script>\n~~~~/);
  assert.doesNotMatch(file.body,/other task/);
});

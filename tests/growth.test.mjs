import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const code=['catalog.js','zome.js','transfer.js','editor-material.js','growth.js'].map(file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')).join('\n');
const version='occ-reflections-1';
const fileText=entries=>JSON.stringify({version,entries});
const row=(id,n,text)=>({id,date:new Date(1700000000000+n).toISOString(),
  lines:id==='25'?[text]:['prediction','','',text]});
const first=row('maze',1,'earlier'),next=row('maze',2,'later'),note=row('25',3,'geometry');
const {recentReflection,mergeGrowth,readGrowth,transferLabels,transfers}=runInNewContext(
  code+'\n({recentReflection,mergeGrowth,readGrowth,transferLabels,transfers})');

test('recall matches topic and nonblank line by time even when the file is unordered',()=>{
  const blank=row('maze',4,'  '),tie=row('maze',2,'same time');
  const rows=[next,first,note,blank,tie];
  assert.equal(recentReflection('maze',3,rows),tie);
  assert.equal(recentReflection('maze',0,rows),blank);
  assert.equal(recentReflection('25',0,rows),note);
  assert.equal(recentReflection('25',3,rows),undefined);
  assert.equal(recentReflection('maze',2,rows),undefined);
  assert.equal(recentReflection('ant',3,rows),undefined);
});

test('merge compares full snapshots and is idempotent without mutating either input',()=>{
  const sameTime=row('maze',1,'revised');
  const laterCopy=row('maze',5,'earlier');
  const current=Object.freeze([next]);
  const incoming=Object.freeze([note,sameTime,first,{...first},laterCopy,{...next}]);
  const result=mergeGrowth(current,incoming);
  assert.deepEqual([...result],[sameTime,first,next,note,laterCopy]);
  assert.deepEqual(mergeGrowth(result,incoming),result);
  const full=Array.from({length:120},(_,i)=>row('maze',i,'x'));
  assert.deepEqual([...mergeGrowth(full,[full[119]])],full);
  assert.throws(()=>mergeGrowth(full.slice(1),[note,first]),/full/);
  assert.equal(full.length,120);
});

function review(entries){
  const downloads=[],nodes=new Map();
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,{value:'',isConnected:true,add(){}});
    return nodes.get(id);
  };
  const blocks=()=>[...get('growth-items').innerHTML.matchAll(/data-entry="(\d+)"/g)].map(([,i])=>({
    dataset:{entry:i},querySelector:selector=>get(i+selector)
  }));
  get('growth-items').querySelectorAll=blocks;
  const scope={
    content:{},document:{getElementById:get,createElement:()=>({})},window:{confirm:()=>true},
    en:false,t:pair=>pair[0],say:zh=>zh,sections:{growth:['记录']},intro:()=>'',Option:class {},
    lessonPath:id=>'#path/'+id,zgPath:n=>'#zome/'+n,
    drafts:new Map(),location:{},
    zgDownload:(name,type,raw)=>downloads.push({name,type,raw}),initial:fileText(entries)
  };
  for(let i=0;i<120;i++)get(i+'dl').append=()=>{};
  const api=runInNewContext(code+'\nreflections=readGrowth(initial);growthPage();({entries:()=>reflections,recentReflection,wireGrowth})',scope);
  const select=id=>{get('growth-filter').value=id;get('growth-filter').onchange()};
  const load=async(raw,merge=true)=>{
    const file=get(merge?'growth-merge-file':'growth-file');
    file.files=[{size:raw.length,text:async()=>raw}];
    await file.onchange();
  };
  const saveDraft=(id,lines)=>{
    scope.drafts.set(id,lines);
    const status={},button={dataset:{keep:id},parentElement:{querySelector:()=>status}};
    scope.content.querySelectorAll=()=>[button];
    api.wireGrowth();
    button.onclick();
    return status.textContent;
  };
  return {...api,get,select,load,downloads,window:scope.window,drafts:scope.drafts,saveDraft};
}

test('topic download excludes unrelated reflections, even after removing the last visible entry',()=>{
  const {get,select,downloads}=review([first,note,next]);
  select('maze');
  get('save-growth').onclick();
  assert.equal(downloads[0].name,'occ-reflections-maze.json');
  assert.deepEqual([...readGrowth(downloads[0].raw)].map(e=>e.id),['maze','maze']);
  assert.ok(!downloads[0].raw.includes('geometry'));
  get('backup-growth').onclick();
  assert.equal(downloads[1].name,'occ-reflections.json');
  assert.equal(readGrowth(downloads[1].raw).length,3);
  get('1[data-remove]').onclick();
  assert.equal(get('growth-filter').value,'maze');
  get('0[data-remove]').onclick();
  assert.equal(get('growth-filter').value,'maze');
  assert.equal(get('save-growth').disabled,true);
  assert.equal(get('backup-growth').disabled,false);
  get('save-growth').onclick();
  assert.equal(downloads.length,2);
  select('25');
  get('save-growth').onclick();
  assert.deepEqual(JSON.parse(downloads[2].raw),{version,entries:[note]});
});

test('invalid and over-limit files preserve the entire current collection, and replacement needs consent',async()=>{
  const original=Array.from({length:119},(_,i)=>row('maze',i,'x'));
  const {get,entries,select,window,load,recentReflection}=review(original);
  select('maze');
  const saved=entries();
  await load(fileText([next,{...first,id:'unknown'}]));
  assert.equal(entries(),saved);
  await load(fileText([note,next]));
  assert.equal(entries(),saved);
  assert.match(get('growth-msg').textContent,/120/);
  await load(fileText([note,note]));
  assert.equal(entries().length,120);
  assert.equal(get('growth-filter').value,'maze');
  assert.equal(recentReflection('25',0).lines[0],'geometry');
  await load(fileText([note]));
  assert.equal(entries().length,120);
  window.confirm=()=>false;
  await load(fileText([first]),false);
  assert.equal(entries().length,120);
  window.confirm=()=>true;
  await load(fileText([next,first]),false);
  assert.equal(entries().length,2);
  assert.equal(recentReflection('maze',3).lines[3],'later');
  assert.equal(get('growth-filter').value,'');
});

for(const [key,setting,badSetting] of [
  ['search','8','13'],['proof','010','10'],['materials','001011','000011'],['zome','4','9']
]){
  const id='T-'+key;
  const lines=['claim',...transfers[key].readings.flat().map(String),setting,'revision'];
  const entry={id,lines,date:note.date};
  test(id+' keeps partial readings and restores exact controls and revisions without including other topics',async()=>{
    const {saveDraft,entries,drafts,load,get,select,downloads}=review([first]);
    const partial=['early prediction'];
    saveDraft(id,partial);
    assert.equal(entries()[1].lines.length,transferLabels(key,false).length);
    assert.ok(entries()[1].lines.slice(1).every(v=>v===''));
    saveDraft(id,lines);
    assert.deepEqual([...entries()[2].lines],lines);
    drafts.clear();
    await load(fileText(entries()),false);
    select(id);
    get('save-growth').onclick();
    assert.equal(downloads[0].name,'occ-reflections-'+id+'.json');
    const restored=readGrowth(downloads[0].raw);
    assert.equal(restored.length,2);
    assert.equal(recentReflection(id,lines.length-1,restored).lines.at(-2),setting);
    get('2[data-continue]').onclick();
    assert.deepEqual([...drafts.get(id)],lines);
    drafts.get(id)[0]='changed';
    assert.equal(entries()[2].lines[0],'claim');
  });
  test(id+' rejects malformed readings, controls and lengths before saving or merging',async()=>{
    const {saveDraft,entries,load}=review([first]);
    const before=entries();
    const change=(i,value)=>lines.map((v,j)=>i===j?value:v);
    for(const [i,value] of [[1,'not a number'],[2,'10001'],[3,'0'.repeat(16)],[lines.length-2,badSetting]]){
      const invalid=change(i,value);
      assert.ok(saveDraft(id,invalid).includes(transferLabels(key,false)[i]));
      await load(fileText([note,{...entry,lines:invalid}]));
      assert.equal(entries(),before);
      assert.equal(entries().length,1);
    }
    for(const invalid of [lines.slice(1),[...lines,''],change(0,'x'.repeat(601)),change(1,0),
      change(lines.length-1,'x'.repeat(601)),change(lines.length-2,0)]){
      assert.throws(()=>readGrowth(fileText([{...entry,lines:invalid}])));
    }
    const measured=change(1,'０，５');
    assert.equal(readGrowth(fileText([{...entry,lines:measured}]))[0].lines[1],'０，５');
  });
}

"use strict";
const growthFormat="occ-reflections-1";
const growthLimit=120;
let reflections=[];
function invalidGrowthReading(key,lines){
  return lines.findIndex((line,i)=>{
    if(i===0||i===lines.length-1||line==="")return false;
    return typeof line!=="string"||line.length>15||
      (i===lines.length-2?trialSetting(key,line):transferNumber(line))===null;
  });
}
function validReflection(row){
  if(!row||typeof row.id!=="string"||!Array.isArray(row.lines)||
     typeof row.date!=="string"||!Number.isFinite(Date.parse(row.date))||
     new Date(row.date).toISOString()!==row.date)return false;
  const geometry=Object.hasOwn(zomeInquiry,row.id);
  if(!row.lines.every(line=>typeof line==="string"&&line.length<=(geometry?480:600))||
     !row.lines.some(line=>line.trim()))return false;
  if(geometry||Object.hasOwn(inquiries,row.id))return row.lines.length===(geometry?1:4);
  const key=transferKey(row.id);
  return !!key&&row.lines.length===transferLabels(key,false).length&&invalidGrowthReading(key,row.lines)<0;
}
function readGrowth(raw){
  const doc=JSON.parse(raw);
  if(doc?.version!==growthFormat||!Array.isArray(doc.entries)||doc.entries.length>growthLimit||
    !doc.entries.every(validReflection))throw new Error("Invalid reflections");
  return doc.entries.map(({id,date,lines})=>({id,date,lines})).sort(byReflectionDate);
}
function byReflectionDate(a,b){
  return Date.parse(a.date)-Date.parse(b.date);
}
function recentReflection(id,index,rows=reflections){
  let result;
  for(const row of rows){
    if(row.id===id&&Number.isInteger(index)&&row.lines[index]?.trim()&&
       (!result||byReflectionDate(row,result)>=0))result=row;
  }
  return result;
}
function mergeGrowth(current,incoming){
  const key=({id,date,lines})=>JSON.stringify([id,date,lines]);
  const seen=new Set(current.map(key));
  const result=[...current];
  for(const entry of incoming){
    const value=key(entry);
    if(seen.has(value))continue;
    if(result.length>=growthLimit)throw new RangeError("Collection full");
    seen.add(value);
    result.push(entry);
  }
  return result.sort(byReflectionDate);
}
function downloadGrowth(topic){
  const entries=topic?reflections.filter(entry=>entry.id===topic):reflections;
  if(!entries.length)return;
  zgDownload("occ-reflections"+(topic?"-"+topic:"")+".json","application/json",
    JSON.stringify({version:growthFormat,entries},null,2));
}
function keepReflection(id,lines){
  const entry={id,date:new Date().toISOString(),lines:[...lines]};
  if(!validReflection(entry)){
    const key=transferKey(id),bad=key?invalidGrowthReading(key,lines):-1;
    if(bad>=0){
      const field=say(transferLabels(key,false)[bad],transferLabels(key,true)[bad]);
      return say(`请检查“${field}”的格式或范围，未测可留空。本次未加入。`,
        `Check the format or range of “${field}”. Leave it blank if unmeasured. Entry not added.`);
    }
    return say("先写下一条想法。空白记录不会加入。","Add a thought first. Empty entries are not kept.");
  }
  const last=reflections.findLast(row=>row.id===id);
  if(last&&last.lines.every((line,i)=>line===lines[i]))return say("与上次记录相同，已保留原件。","Unchanged since the last entry.");
  if(reflections.length>=growthLimit)return say("已达 120 份。请下载后整理记录。","120 entries reached. Download and review your collection.");
  reflections.push(entry);
  return say("已在本页留存。关页前到成长记录下载。","Added in this tab. Download from Reflections before closing.");
}
function growthButton(id){
  return `<div class="buttons noprint">
    <button data-keep="${id}">${say("加入成长记录","Keep a reflection")}</button>
    <a class="textlink" href="#growth">${say("查看与保存","Review and save")} →</a>
    <small role="status"></small></div>`;
}
function wireGrowth(){
  for(const button of content.querySelectorAll("[data-keep]")){
    const id=button.dataset.keep;
    button.onclick=()=>{
      const page=occMaterial.inquiry(id,en);
      const lines=page.unit?[zgNotes[Number(id)-1]]:page.steps.map((_,i)=>drafts.get(id)?.[i]??"");
      button.parentElement.querySelector("small").textContent=keepReflection(id,lines);
    };
  }
}
function growthPage(selected="",message=""){
  content.innerHTML=intro(t(sections.growth),say(
    "只保留你主动加入的探究文字、几何笔记或迁移任务的判断、读数、设置与修订。勿填个人信息。刷新前备份全部，分享时可按课题单独下载。",
    "Keep only the inquiry responses, geometry notes or transfer work you choose, including claims, readings, settings and revisions. Omit personal details. Back up before refreshing or download one topic to share."))+
    `<div class="buttons">
     <select id="growth-filter" aria-label="${say("按课题回看","Review by topic")}"><option value="">${say("全部课题","All topics")}</option></select>
     <button id="save-growth" class="primary"></button>
     <button id="backup-growth" hidden></button>
     <button id="load-growth">${say("打开记录","Open JSON")}</button><input hidden type="file" id="growth-file" accept=".json,application/json">
     <button id="merge-growth">${say("合并记录","Merge JSON")}</button><input hidden type="file" id="growth-merge-file" accept=".json,application/json">
     <button id="clear-growth">${say("清空全部记录","Clear all entries")}</button></div>
     <p class="path-progress" id="growth-msg" role="status"></p>
     <div id="growth-items"></div>`;
  const get=key=>document.getElementById(key),filter=get("growth-filter"),holder=get("growth-items"),status=get("growth-msg");
  function update(){
    const rows=reflections.map((row,i)=>({...row,i})).filter(row=>!filter.value||filter.value===row.id);
    status.textContent=rows.length+" / "+reflections.length+say(" 份 · 对照两次解释，哪条证据改变了你的判断？"," entries · Which evidence changed your explanation?");
    const save=get("save-growth"),backup=get("backup-growth");
    save.textContent=(filter.value?say("仅下载本课","Download this topic"):say("备份全部","Back up all"))+" ("+rows.length+")";
    save.disabled=!rows.length;
    backup.textContent=say("备份全部","Back up all")+" ("+reflections.length+")";
    backup.hidden=!filter.value;
    backup.disabled=get("clear-growth").disabled=!reflections.length;
    holder.innerHTML=rows.length?rows.reverse().map(({id,date,i})=>{
      const sheet=occMaterial.inquiry(id,en);
      const href=sheet.unit?zgPath(Number(id)):lessonPath(id);
      return `<section class="reflection" data-entry="${i}"><small>${new Date(date).toLocaleString(en?"en":"zh-CN")}</small>
        <h2><a href="${href}">${sheet.title} →</a></h2>
        <dl></dl><div class="buttons"><button data-continue>${say("从这版继续","Continue from here")}</button>
        <button data-remove>${say("移除此条","Remove entry")}</button></div></section>`;
    }).join(""):filter.value?say("本课暂无记录。可切换到全部课题。","No entries for this topic. Select All topics to see the rest."):
      `<p><a href="#path/search">${say("先试一课","Try a lesson")} →</a>&#x3000;<a href="#zome/01">${say("写一则几何笔记","Write a geometry note")} →</a></p>`;
    for(const block of holder.querySelectorAll("[data-entry]")){
      const i=Number(block.dataset.entry),entry=reflections[i],sheet=occMaterial.inquiry(entry.id,en);
      entry.lines.forEach((line,j)=>{
        if(!line.trim())return;
        const term=document.createElement("dt"),body=document.createElement("dd");
        term.textContent=sheet.unit?say("单元笔记","Unit notes"):sheet.steps[j].cue;
        body.textContent=line;
        block.querySelector("dl").append(term,body);
      });
      block.querySelector("[data-continue]").onclick=()=>{
        const id=entry.id;
        const current=sheet.unit?[zgNotes[Number(id)-1]]:drafts.get(id)??[];
        if(current.some((v,j)=>v&&v!==entry.lines[j])&&!window.confirm(say(
          "替换本课当前草稿？已加入的成长记录会保留。","Replace the current draft for this topic? Saved reflections will stay.")))return;
        if(sheet.unit)zgNotes[Number(id)-1]=entry.lines[0];
        else drafts.set(id,[...entry.lines]);
        location.hash=sheet.unit?zgPath(Number(id)):lessonPath(id);
      };
      block.querySelector("[data-remove]").onclick=()=>{
        if(!window.confirm(say("移除本页的这一条记录？","Remove this entry from the current tab?")))return;
        reflections.splice(i,1);
        growthPage(filter.value);
      };
    }
  }
  const topics=new Set(reflections.map(entry=>entry.id));
  if(selected)topics.add(selected);
  for(const id of topics)filter.add(new Option(occMaterial.inquiry(id,en).title,id));
  filter.value=selected;
  filter.onchange=update;
  get("save-growth").onclick=()=>downloadGrowth(filter.value);
  get("backup-growth").onclick=()=>downloadGrowth("");
  get("clear-growth").onclick=()=>{
    if(window.confirm(say("清空本页所有课题的成长记录？已下载的文件保留。","Clear all topics in this tab? Downloaded files stay on disk."))){
      reflections=[];growthPage();
    }
  };
  for(const merge of [false,true]){
    const file=get(merge?"growth-merge-file":"growth-file");
    get(merge?"merge-growth":"load-growth").onclick=()=>file.click();
    file.onchange=async()=>{
      const source=file.files[0];file.value="";
      if(!source)return;
      try{
        if(source.size>2097152)throw new Error("Large file");
        const incoming=readGrowth(await source.text());
        if(!file.isConnected)return;
        if(merge){
          const combined=mergeGrowth(reflections,incoming);
          const added=combined.length-reflections.length,duplicates=incoming.length-added;
          reflections=combined;
          growthPage(filter.value,say(`新增 ${added} 份，重复 ${duplicates} 份。`,`Added ${added}. Duplicates: ${duplicates}.`));
        }else{
          if(reflections.length&&!window.confirm(say("用文件替换本页所有课题的记录？要保留原记录，请取消并选择“合并记录”。",
            "Replace all topics in this tab? To keep existing entries, cancel and choose Merge JSON.")))return;
          reflections=incoming;
          growthPage();
        }
      }catch(error){
        status.textContent=error instanceof RangeError?say("合并后将超过 120 份。原记录已保留。","Merge would exceed 120 entries. Previous entries kept."):
          say("文件无效。原记录已保留。","Invalid file. Previous entries kept.");
      }
    };
  }
  update();
  if(message)status.textContent=message+" "+status.textContent;
}

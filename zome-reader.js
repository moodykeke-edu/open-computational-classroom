"use strict";
const zomeTopics = [
  ["多边形与转角","Polygons and turns","polygon","polyhedron","cube"],
  ["十二面体和二十面体","Dodecahedra and icosahedra","incidence","dual","dodeca"],
  ["五种正凸多面体","Regular convex solids","polyhedron","deficit","tetra"],
  ["重复计数","Counting twice","incidence","graph","icosa"],
  ["转轴与镜面","Rotation and reflection","symmetry","space","cube"],
  ["欧拉示性数","Euler characteristic","euler","incidence","cube"],
  ["黄金比例","Golden proportions","goldenRatio","scaling","golden"],
  ["周期与平面铺砌","Periodicity and tiling","tiling","symmetry","noise"],
  ["从面到点的对偶","Face–vertex duality","dual","incidence","octa"],
  ["角亏与曲率","Angle deficit and curvature","deficit","euler","icosa"],
  ["内接立方体","Inscribed cubes","symmetry","space","dodeca"],
  ["半正多面体","Semiregular solids","incidence","polygon","icosa"],
  ["球心距和二面角","Strut lengths and dihedrals","dihedral","tolerance","golden"],
  ["带与平行方向","Zones and parallel edges","symmetry","space","cube"],
  ["面积的尺度","Area scaling","scaling","polygon","golden"],
  ["球堆与晶格","Packing and lattices","space","metric","octa"],
  ["体积与相似","Volume and similarity","volume","scaling","golden"],
  ["穹顶的连接","Dome networks","incidence","symmetry","icosa"],
  ["三维坐标","Coordinates in space","space","projection","timber"],
  ["自交与投影","Self-intersection","projection","graph","dodeca"],
  ["四维的投影","Projecting four dimensions","projection","recursion","cube"],
  ["星形化","Stellating faces","polygon","symmetry","octa"],
  ["立体分形","Fractals in space","recursion","scaling","sierpinski"],
  ["欧拉与角亏的证明","Two polyhedral proofs","euler","deficit","tetra"],
  ["开放研究","Open investigations","model","experiment","cube"]
];
const zomeStages = [
  ["从平面走到立体","From plane to solid"],["找不变量与比例","Invariants and ratios"],
  ["拆解与度量","Decompose and measure"],["从结构到坐标","Structures and coordinates"],
  ["高维、递归与证明","Dimensions, recursion and proof"]
];
const zgCode = (unit,index) => unit+String.fromCharCode(65+index);
const zgPath = n=>"#zome/"+serialNo(n);
const zgKey = (u,p) => u+"."+p;
const zgTasks = zomeUnits.map(({activities},i)=>[
  ...activities.map((_,j)=>zgKey(i+1,j+1)),
  ...zomeExtensions[i].map((_,j)=>zgCode(i+1,j)),
  "P"+(i+1)
]);
const zgAll = new Set(zgTasks.flat());
const zgFormat="occ-geometry-1";
let zgDone = new Set();
let zgNotes = Array(25).fill("");
let zgSearch = "";

function zgDecode(raw){
  const data=JSON.parse(raw);
  if(!data||data.version!==zgFormat||!Array.isArray(data.done)||!Array.isArray(data.notes)||
    data.done.length>zgAll.size||data.done.some(k=>!zgAll.has(k))||
    new Set(data.done).size!==data.done.length||data.notes.length!==25||
    data.notes.some(v=>typeof v!=="string"||v.length>480))throw new Error("Invalid fieldbook");
  return {done:new Set(data.done),notes:data.notes};
}
function zgDownload(name,type,source){
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([source],{type}));
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
function zgTools(){
  return `<div class="zg-file noprint"><div class="buttons">
    <b id="zg-progress"></b><button id="zg-save">${say("保存学习进度","Save progress")}</button>
    <button id="zg-open">${say("打开进度","Open progress")}</button>
    <input id="zg-file" type="file" accept=".json,application/json" hidden></div>
    <small id="zg-status" role="status">${say("勾选和笔记只保留在本页，关闭或刷新前请保存 JSON。","Checks and notes stay in this page. Save JSON before closing or refreshing.")}</small></div>`;
}
function zgUpdate(){
  document.getElementById("zg-progress").textContent=say("已自查 ","Reviewed ")+zgDone.size+" / "+zgAll.size;
  for(const el of content.querySelectorAll("[data-zcount]")){
    const keys=zgTasks[Number(el.dataset.zcount)-1];
    el.textContent=keys.filter(k=>zgDone.has(k)).length+" / "+keys.length;
  }
}
function zgWire(){
  const file=document.getElementById("zg-file"),msg=document.getElementById("zg-status");
  for(const el of content.querySelectorAll("[data-zid]")){
    const id=el.dataset.zid;
    el.checked=zgDone.has(id);
    el.onchange=()=>{if(el.checked)zgDone.add(id);else zgDone.delete(id);zgUpdate()};
  }
  document.getElementById("zg-save").onclick=()=>{
    zgDownload("occ-geometry.json","application/json",JSON.stringify({version:zgFormat,done:[...zgDone],notes:zgNotes},null,2));
    msg.textContent=say("已请求保存。请保留下载的进度文件，分享前检查笔记。","Keep the downloaded progress file. Review notes before sharing.");
  };
  document.getElementById("zg-open").onclick=()=>file.click();
  file.onchange=async()=>{
    const input=file.files[0];
    if(!input)return;
    file.value="";
    try{
      if(input.size>131072)throw new Error("Large file");
      const saved=zgDecode(await input.text());
      if((zgDone.size||zgNotes.some(Boolean))&&!window.confirm(say("替换全部 25 单元的进度和笔记？","Replace progress and notes for all 25 units?")))return;
      zgDone=saved.done;zgNotes=saved.notes;
      render();
      if(location.hash.startsWith("#zome"))document.getElementById("zg-status").textContent=say("已恢复学习进度和笔记。","Progress and notes restored.");
    }catch{
      msg.textContent=say("未载入。请选空间搭建手册保存的进度文件。","Not loaded. Choose a geometry fieldbook progress file.");
    }
  };
  zgUpdate();
}
function zgSource(){
  return `<aside class="zg-source noprint">
    <b>Zome Geometry: Hands-on Learning with Zome Models</b> · George W. Hart &amp; Henri Picciotto · Key Curriculum Press · 2001 · ISBN 978-1-55953-385-0
    <p>${say("编号与印刷页供对照。问题、图解和讲解由 OCC 独立设计。原书另含导言 xi、穹顶提示 141、解答 213、资源 257、模型索引 259 和杆件表 265。","Codes and print pages locate topics. OCC created the tasks, drawings and explanations. The book also has an introduction xi, dome notes 141, answers 213, resources 257, model index 259 and struts 265.")}</p>
    <a href="https://www.georgehart.com/zomebook/zomebook.html" target="_blank" rel="noreferrer">${say("作者书目","Authors")}</a>&#x3000;<a href="https://www.zometool.com/shop/zome-geometry" target="_blank" rel="noreferrer">${say("原书与目录","Book and contents")}</a>&#x3000;<a href="https://www.georgehart.com/zomebook/corrections.html" target="_blank" rel="noreferrer">${say("首印勘误及杆号变动","Errata and size changes")}</a>
    </aside>`;
}
function zgFront(){
  content.innerHTML=`<div class="zg-intro"><div class="eyebrow">OCC&#x3000;/&#x3000;ZOME GEOMETRY</div>
    <h1>${say("从一根杆，到四维空间","From one strut to four dimensions")}</h1>
    <p>${say("25 个动手项目，63 项图解活动，170 个拓展问题。用球杆、纸模或方格纸起步。","25 projects, 63 illustrated activities and 170 extensions. Use struts, paper models or grid paper.")}</p>
    <div class="buttons"><a class="primary" href="#zome/01">${say("从第 1 单元开始","Start with unit 1")} →</a>
    <a class="link" href="#path/zome">${say("两节实验课","Two labs")}</a>
    <a class="textlink" href="${labUrl("polyhedra")}">${t(labs.polyhedra.field)} ↗</a>
    <a class="textlink" href="${labUrl("golden")}">${t(labs.golden.field)} ↗</a></div></div>
    ${zgTools()}
    <div class="zg-search"><label for="zg-query">${say("按编号、概念或材料查找","Find by code, topic or material")}</label>
     <input type="search" id="zg-query" placeholder="${say("如 7.3、21D、黄金比、球心","Try 7.3, 21D, dual or lattice")}">
     <output id="zg-total"></output></div>
    ${zomeStages.map((stage,i)=>`<section class="zg-stage" data-stage>
      <h2><span>${serialNo(i+1)}</span> ${t(stage)}</h2>
      <div>${zomeUnits.slice(5*i,5*i+5).map((u,j)=>{
        const n=5*i+j+1;
        return `<a class="zg-entry" data-zu="${n}" href="${zgPath(n)}">
          <b>${serialNo(n)}</b><span>${t(u.title)}<small>${t(zomeTopics[n-1])} · p. ${u.page}</small></span>
          <small data-zcount="${n}"></small><span>→</span></a>`;
      }).join("")}</div></section>`).join("")}
     ${zgSource()}`;
  const input=document.getElementById("zg-query");
  input.value=zgSearch;
  input.oninput=()=>{
    zgSearch=input.value;
    const q=zgSearch.trim().toLowerCase().replace(/^zg-/,"").replace(/^0(?=\d)/,"");
    const code=/^(?:\d+([a-z]|\.\d+)|p\d+)$/.test(q);
    let count=0;
    for(const a of content.querySelectorAll("[data-zu]")){
      const i=Number(a.dataset.zu)-1,unit=zomeUnits[i];
      a.hidden=code?!zgTasks[i].includes(q.toUpperCase()):
        ![i+1,serialNo(i+1),...zomeTopics[i],...unit.title,...unit.project,...unit.activities.flat(),...zomeExtensions[i].flat()].join(" ").toLowerCase().includes(q);
      if(!a.hidden)count++;
    }
    for(const g of content.querySelectorAll("[data-stage]"))g.hidden=!g.querySelector("[data-zu]:not([hidden])");
    document.getElementById("zg-total").textContent=count?count+" / 25":say("未匹配，试试缩短关键词。","No results. Try fewer words.");
  };
  input.oninput();
}
function zgDiagram(n,part){
  const draw=n<=10?zomeFigureA:zomeFigureB;
  const label=t(zomeTopics[n-1])+" · "+(n===25?"P25":zgKey(n,part));
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}" viewBox="0 0 300 190" width="600" height="380" font-family="system-ui,sans-serif" fill="#153541"><title>${label}</title><metadata>OCC Geometry fieldbook 0.30.0 · © 2026 Open Computational Classroom contributors · CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/</metadata><rect width="300" height="190" fill="#fffdf7"/>${draw(n,part,en)}</svg>`;
}
function zgSketch(n){
  const isPrism=n===4;
  const label=isPrism?say("五棱柱","Pentagonal prism"):say("两座四棱锥","Two pyramids");
  const fields=isPrism?[say("按棱分类","Edge classes"),say("按面计数","Face counts")]:
    [say("顶点坐标","Coordinates"),say("连杆表","Strut list")];
  return `<div class="zg-sketch printOnly">
    <div><b>${label}</b>
      <svg width="100%" height="100%" aria-hidden="true">
        <defs><pattern id="grid" patternUnits="userSpaceOnUse" width="5mm" height="5mm"><path d="M0 0V20M0 0H20" stroke="#b5c3c4" stroke-width="1.2"/></pattern></defs>
        <rect width="100%" height="100%" fill="url(#grid)"/>
      </svg>
    </div>
    <div>${fields.map(field=>`<b>${field}</b>${printLines(3)}`).join("")}</div>
  </div>`;
}
function zgUnit(n){
  const u=zomeUnits[n-1], topic=zomeTopics[n-1], list=zomeExtensions[n-1];
  const [, ,first,second,example]=topic;
  const solid=["tetra","cube","octa","dodeca","icosa"].includes(example);
  const related=solid?"polyhedra":example;
  const lab=labUrl(related)+(solid?"#"+example:"");
  const check=k=>`<label class="zg-checkbox noprint"><input data-zid="${k}" type="checkbox"> ${say("已自查","Reviewed")} ${k}</label>`;
  const heading=(part,label)=>{
    const key="ZG-"+serialNo(n)+"."+part;
    return `<div class="zg-label noprint"><b>OCC&#x3000;/&#x3000;${key}</b><span>${label}</span><span>${printEdition}&#x3000;·&#x3000;${en?"EN":"ZH"}</span></div>`+
      printHeader(say("空间搭建","Geometry"),label,key);
  };
  const foot=part=>printFooter(serialNo(2*(n-1)+part)+" / 52","Hart &amp; Picciotto · <i>Zome Geometry</i> (2001)");
  const warning=n===18?say("只做桌面模型。先量球心距，再核对杆号。","Tabletop models only. Measure center spacing and check strut sizes."):
    n===7||n===13?say("不同套件的杆号可能不同，先量球心距。","Kit numbers vary. Measure center spacing first."):"";
  const pages=Math.ceil(list.length/10);
  content.innerHTML=`<div class="zg-nav noprint">
     <a href="#zome">← ${say("全部单元","All units")}</a>
     ${editLink("unit",n,say("编辑整个单元","Edit this unit"))}
     <select id="zg-choose" aria-label="${say("单元","Unit")}">${zomeTopics.map((row,i)=>`<option value="${i+1}" ${i+1===n?"selected":""}>${serialNo(i+1)} · ${t(row)}</option>`).join("")}</select>
     <button id="zg-print">${say("打印本单元空白任务单","Print blank unit sheets")}</button>
    </div>
    <div class="zg-work">
    <section class="zg-page" data-activities="${u.activities.length}">
      ${heading(1,t(topic))}
      <h1>${t(u.title)}</h1>
      <div class="zg-project"><div><b>${say("搭建与复核","Build and check")}&#x3000;·&#x3000;P${n}</b>
       <p>${t(u.project)}${methodNote(geometryMethods[n-1])}</p>${warning?`<p class="zg-warn">${warning}</p>`:""}<div class="zg-actions noprint">${check("P"+n)}${editLink("task","P"+n)}</div></div>
       ${n===25?`<figure>${zgDiagram(25,1)}<button class="noprint" data-savefig="1">${say("保存图解 SVG","Save SVG")}</button></figure>`:""}
      </div>
      ${inquiryPanel(String(n),n-1)}
      <div class="zg-tools noprint">
       <a class="primary" target="_blank" rel="noopener" href="${lab}">${say("关联实验","Related lab")} · ${t(labs[related].field)} ↗</a>
       <a href="#study/${first}">${t(concepts[first])}</a><a href="#study/${second}">${t(concepts[second])}</a>
      </div>
      ${u.activities.map(([page,zh,eng],j)=>{
        const code=zgKey(n,j+1);
        return `<section class="zg-task" data-task="${code}">
           <figure>${zgDiagram(n,j+1)}
            <button class="noprint" data-savefig="${j+1}">${say("保存图解 SVG","Save SVG")}</button></figure>
           <div><div class="zg-code"><b>${code}</b><small>p. ${page}</small>${editLink("task",code)}${check(code)}</div>
            <p>${say(zh,eng)}</p>
            <details class="noprint"><summary>${say("先动手，再核对思路","Try it, then check the reasoning")}</summary>
              <p>${t(zomeGuides[n-1][j])}</p></details>
           </div></section>`;
      }).join("")}
      ${n===4||n===25?zgSketch(n):""}
      <div class="zg-paper printOnly"><b>${n===4?say("复核意见","Audit note"):n===25?say("猜想与复核","Conjecture and check"):say("画图与推理","Sketch and reasoning")}</b></div>
      ${foot(1)}
    </section>
    ${Array.from({length:pages},(_,p)=>`<section class="zg-page zg-extra">
      ${heading(p+2,t(topic))}
      <h2>${say("拓展研究","Investigations")}${pages>1?" · "+(p+1)+"/"+pages:""}</h2>
      <p class="muted">${pages>1?say("从 25A 至 25Z 任选一题，画图并写出可检验的判断。","Choose one of 25A to 25Z. Sketch the model and give a testable claim."):say("任选一题，画图并写出可检验的判断。","Choose one. Sketch the model and give a testable claim.")}</p>
      ${list.slice(p*10,p*10+10).map(([page,zh,eng],j)=>{
        const code=zgCode(n,p*10+j);
        return `<div class="zg-prompt" data-task="${code}"><b>${code}<small>p. ${page}</small></b>
          <p>${say(zh,eng)}${code==="21D"?`<small class="zg-warn noprint">${say("对读原书时，请核对 600 胞体的首印勘误。","For the original construction, check the first-printing 600-cell correction.")}</small>`:""}</p><div class="zg-actions noprint">${editLink("task",code)}${check(code)}</div></div>`;
      }).join("")}
      <div class="zg-paper printOnly"><b>${say("我的证据","My evidence")}</b><span>${say("题号","Task")}</span></div>
      ${foot(p+2)}</section>`).join("")}
    </div>
    <section class="zg-journal noprint">
      <label for="zg-note">${say("单元笔记 · 记下题号和原猜想，再添核查证据与修订。请勿填写个人信息。","Unit notes · Keep the task code and first conjecture. Add evidence and revisions. Omit personal details.")}</label>
      <textarea id="zg-note" rows="3" maxlength="480"></textarea>${growthButton(String(n))}${zgTools()}
      <div class="zg-nav">${n>1?`<a href="${zgPath(n-1)}">← ${say("上一单元","Previous unit")}</a>`:""}
      <a href="#zome">${say("目录","All units")}</a>
      ${n<25?`<a href="${zgPath(n+1)}">${say("下一单元","Next unit")} →</a>`:""}</div>
    </section>${zgSource()}`;
  const note=document.getElementById("zg-note");
  wireInquiries();
  wireGrowth();
  note.value=zgNotes[n-1];
  note.oninput=()=>{zgNotes[n-1]=note.value};
  document.getElementById("zg-print").onclick=()=>window.print();
  document.getElementById("zg-choose").onchange=e=>{location.hash=zgPath(Number(e.target.value))};
  for(const button of content.querySelectorAll("[data-savefig]")){
    const part=Number(button.dataset.savefig);
    button.onclick=()=>zgDownload("OCC-ZG-"+(n===25?"P25":zgKey(n,part))+(en?"-en":"-zh")+".svg","image/svg+xml;charset=utf-8",zgDiagram(n,part));
  }
}
function zomeReader(key){
  const n=Number(key);
  if(Number.isInteger(n)&&n>=1&&n<=zomeUnits.length)zgUnit(n);
  else zgFront();
  zgWire();
}

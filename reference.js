"use strict";
function noteName(id){
  if(id==="polya")return say("波利亚解题法","Pólya’s method");
  if(id==="peano")return say("皮亚诺公理","Peano axioms");
  return t(methods[id].title).split(" · ")[0];
}
const methodTags=ids=>`<div class="tags">${ids.map(id=>`<a class="tag" href="#methods/${id}">${noteName(id)}</a>`).join("")}</div>`;
const methodNote=id=>`<span class="method-note noprint" role="note"><a href="index.html${en?"?lang=en":""}#methods/${id}" target="_blank" rel="noopener">${noteName(id)}</a></span>`;
const subjectNote=id=>lessonMethods[id].find(key=>methodLessons[key]===id&&key!=="polya"&&key!=="socrates")
  ??lessonMethods[id].find(key=>key!=="polya"&&key!=="socrates");
const methodsFor=concept=>methodIds.filter(id=>methodConcepts[id].includes(concept));
const lessonPath=id=>transferKey(id)?"#transfer/"+transferKey(id):"#path/"+Object.keys(paths).find(key=>paths[key].steps.includes(id))+"/"+id;
let methodQuery="", shelfChoice="";
function referenceIndex(){
  content.innerHTML=intro(t(sections.methods),say(
    "沿一个难题查方法，带一个新问题回到实验。也可以从术语和符号出发。",
    "Find a strategy for a difficulty. Return to the lab with a new question, or start with a term or symbol."))+
    `<div class="buttons ref-tools">
      <input type="search" id="ref-query" aria-label="${say("检索附注","Search notes")}" placeholder="${say("作者、方法、概念或课题…","Author, strategy, term, lesson…")}" />
      <select id="ref-shelf" aria-label="${say("选择分目","Choose a section")}"><option value="">${say("全部分目","All sections")}</option>
      ${methodShelves.map((s,i)=>`<option value="${i}">${t(s)}</option>`).join("")}</select>
      <a class="link" href="#concepts">${t(sections.concepts)} · ${conceptIds.length} →</a>
      <a class="textlink" href="#growth">${t(sections.growth)} →</a>
    </div><div class="row ref-result"><output id="ref-count" aria-live="polite"></output>
    <button id="ref-reset">${say("清除筛选","Clear filters")}</button></div>
    ${methodShelves.map(([zh,eng,ids],i)=>`<section data-shelf="${i}" class="ref-shelf">
      <h2><span class="serial">${serialNo(i+1)}</span>${say(zh,eng)}</h2>
      ${ids.map(id=>`<a href="#methods/${id}" data-ref="${id}">
        <strong>${t(methods[id].title)}</strong><span>${t(methods[id].idea)}</span><b>→</b></a>`).join("")}</section>`).join("")}
    <p class="muted">${say("分目按用途编排。教学研究、价值立场和仍在试验的做法分别说明，来源链接需联网。",
      "Grouped by purpose. Entries distinguish research, perspectives and emerging practices. External sources require internet access.")}</p>`;
  const query=document.getElementById("ref-query"),shelf=document.getElementById("ref-shelf");
  query.value=methodQuery;
  shelf.value=shelfChoice;
  function filter(){
    methodQuery=query.value;
    shelfChoice=shelf.value;
    const term=methodQuery.trim().toLowerCase();
    let count=0;
    for(const section of content.querySelectorAll("[data-shelf]")){
      let visible=false;
      for(const link of section.querySelectorAll("[data-ref]")){
        const key=link.dataset.ref;
        const words=[key,...Object.values(methods[key]).flat(2),...methodConcepts[key].flatMap(c=>concepts[c].slice(0,3)),
          ...lessonIds.filter(id=>lessonMethods[id].includes(key)).flatMap(id=>lesson(id).title)];
        link.hidden=(shelfChoice!==""&&section.dataset.shelf!==shelfChoice)||!words.join(" ").toLowerCase().includes(term);
        if(!link.hidden){visible=true;count++}
      }
      section.hidden=!visible;
    }
    document.getElementById("ref-count").textContent=count?count+" / "+methodIds.length:say("未找到，试试缩短关键词。","No match. Try fewer words.");
  }
  document.getElementById("ref-reset").onclick=()=>{query.value=shelf.value="";filter();query.focus()};
  query.oninput=shelf.onchange=filter;
  filter();
}

function proofChain(){
  const host=document.getElementById("mini");
  host.innerHTML=`<h2>${say("哪一步失去了根据？","Which step loses its justification?")}</h2>
    <p>${say("假定只用归纳法证明 P(n)。先预测撤掉一条推理后，还能推出哪些结论？",
      "Suppose induction is our only argument for P(n). Predict which claims you can still reach if one step is missing.")}</p>
    <div class="buttons"><button id="base-case"></button>
      <label>${say("拿掉一环","Remove a link")} <select id="gap"><option value="8">${say("保留所有环节","Keep every link")}</option>
        ${Array.from({length:8},(_,n)=>`<option value="${n}">${n} → ${n+1}</option>`).join("")}</select></label></div>
    <div class="chain" aria-hidden="true"></div><p role="status"></p>
    <small>${say("只画出前九项。一般性来自对任意 k 建立推理，缺少理由的命题仍可能为真。",
      "Only nine cases are shown. Generality requires a step valid for every k. An unproved claim might still be true.")}</small>`;
  const base=document.getElementById("base-case"),gap=document.getElementById("gap");
  let start=true;
  function update(){
    const end=start?Number(gap.value):-1;
    base.textContent=start?say("撤去 P(0)","Remove P(0)"):say("恢复 P(0)","Restore P(0)");
    host.querySelector(".chain").innerHTML=Array.from({length:9},(_,i)=>
      `<span class="${i<=end?"reached":""}">${i<=end?"✓":"?"} P(${i})</span>`).join("");
    host.querySelector("[role=status]").textContent=end===-1?say("没有出发点，递推关系独自能推出第一项吗？","No starting point. Does a conditional alone prove the first claim?"):
      end===8?say("图中的九项都有根据。若只验这八次过渡，P(9) 的理由在哪里？","All nine shown are justified. If only these eight transitions are verified, what justifies P(9)?"):
      say(`可推到 P(${end})。要继续，得补上哪一步，或另证哪一个起点？`,`You can reach P(${end}). Which step or new base case would let you continue?`);
  }
  base.onclick=()=>{start=!start;update()};
  gap.onchange=update;
  update();
}
function questionLab(){
  const host=document.getElementById("mini");
  const choices=[
    ["先找到的一定最短。","The first path must be shortest.","若从同一处先往另一侧走，终点不动，先找到的路会改变吗？","If you start in the opposite direction, can the first path change even with the same destination?"],
    ["这次走了 5 步，所以最短。","I got five steps, so it is shortest.","5 步给出了上界。横、纵坐标各要改变多少？这又给出什么界？","Five gives an upper bound. How far must each coordinate change? What bound does that give?"],
    ["最少步就是最便宜。","Fewest steps means cheapest.","两条路分别走 5 步和 11 步，每步 1 元。短路上有一步改收 8 元，你会改走哪边？","Two routes take 5 and 11 steps at one coin each. One step on the shorter route now costs 8. Which route do you prefer?"]
  ];
  host.innerHTML=`<h2>${say("换你来追问","Your turn to ask")}</h2><p>${say("外圈迷宫从 P(1,4) 到 B(4,2)。挑一句同伴的话，先想好你会问什么，再对照。","In the ring maze go from P(1,4) to B(4,2). Pick a claim. Form your own question before comparing.")}</p>
    <div class="buttons">${choices.map((c,i)=>`<button data-claim="${i}" aria-pressed="false">${t(c)}</button>`).join("")}</div><p role="status"></p>`;
  const buttons=host.querySelectorAll("[data-claim]");
  for(const btn of buttons)btn.onclick=()=>{
    for(const b of buttons)b.setAttribute("aria-pressed",String(b===btn));
    host.querySelector("[role=status]").textContent=t(choices[Number(btn.dataset.claim)].slice(2));
  };
}
function reference(id){
  if(!Object.hasOwn(methods,id)){referenceIndex();return}
  const item=methods[id], target=methodLessons[id], unit=Object.hasOwn(zomeInquiry,target);
  const shelf=methodShelves.find(row=>row[2].includes(id));
  const questions=["socrates","critical"].includes(id), chain=["induction","peano"].includes(id);
  const other=methodIds.filter(key=>key!==id&&methodConcepts[key].some(c=>methodConcepts[id].includes(c))).slice(0,4);
  const number=serialNo(methodIds.indexOf(id)+1);
  content.innerHTML=`<article class="ref-copy">
    <div class="buttons noprint"><a href="#methods">← ${t(sections.methods)}</a>${editLink("method",id)}
      <button id="ref-print">${say("打印本篇","Print this note")}</button></div>
    ${printHeader(t(sections.methods),t(shelf),"N"+number)}
    <div class="eyebrow noprint">N${number}&#x3000;/&#x3000;${t(shelf)}</div>
    <h1>${t(item.title)}</h1><p class="ref-idea">${t(item.idea)}</p>
    ${methodSections.map(([key,zh,eng])=>`<section><h2>${say(zh,eng)}</h2><p>${t(item[key])}</p></section>
      ${key==="use"&&(questions||chain)?'<div class="noprint" id="mini"></div>':""}`).join("")}
    <div class="buttons noprint">${unit?`<a class="primary" href="${zgPath(Number(target))}">${t(zomeUnits[Number(target)-1].title)} →</a>`:
      `<a class="primary" href="${lessonPath(target)}">${t(lesson(target).title)} →</a>
       <a class="link" href="${lessonUrl(target)}" target="_blank" rel="noopener">${say("进入实验","Open lab")} ↗</a>`}</div>
    <div class="noprint"><h2>${t(sections.concepts)}</h2>${tags(methodConcepts[id])}
    ${other.length?`<h2>${say("关联附注","Related notes")}</h2>${methodTags(other)}`:""}</div>
    <div class="ref-links"><h2>${say("资料出处","Sources")}</h2>
      ${item.links.map(link=>`<a class="noprint" href="${link[2]}" target="_blank" rel="noreferrer">${t(link)} ↗</a><span class="printOnly">${t(link)}</span>`).join("")}</div>
    ${printFooter(number+" / "+methodIds.length)}
    </article>`;
  document.getElementById("ref-print").onclick=()=>window.print();
  if(chain)proofChain();
  if(questions)questionLab();
}

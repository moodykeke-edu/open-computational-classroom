"use strict";

let en = new URLSearchParams(location.search).get("lang")==="en";
const t = pair=>pair[Number(en)];
const say = (zh,eng)=>t([zh,eng]);

function studio(){
  const $=selector=>document.querySelector(selector);
  const preview=$(".essay"), paper=$("#paper"), stats=$("#stats"), feedback=$("#feedback");
  const linkedMaterial=hash=>{
    const parts=(hash.slice(1)||"demo/geometry").split("/");
    return parts.length===2?occMaterial.make(parts[0],parts[1],en):"";
  };
  let activeHash=location.hash;
  const original=linkedMaterial(activeHash);
  const demo=()=>occMaterial.make("demo","geometry",en);
  const language=()=>en?"en":"zh-CN";
  const maxSize=300000;
  const mdExt={js:"js",javascript:"js",html:"html",lean:"lean",python:"py",css:"css",json:"json"};
  const available=new Map();
  for(const [i,u] of zomeUnits.entries()){
    for(const j of u.activities.keys())available.set(zgKey(i+1,j+1),[i+1,j+1]);
  }
  available.set("P25",[25,1]);
  const svg=code=>available.has(code)?zgDiagram(...available.get(code)):"";
  const stamp=()=>say("开放计算思维课堂　/　学习手记","Open Computational Classroom　/　Field notes");
  let scale=17, timer, rendered, editor;
  let baseline=original||demo();
  const versions=[];
  let openRevision=0;
  const stops=new Set();
  function stopRuns(){
    for(const stop of stops)stop();
  }
  const label=(selector,name)=>{
    $(selector).title=name;
    $(selector).setAttribute("aria-label",name);
  };
  function button(parent,name,action,title=name,id=""){
    const b=document.createElement("button");
    b.textContent=name;b.title=title;b.setAttribute("aria-label",title);
    if(id)b.id=id;
    b.onclick=action;
    parent.append(b);
    return b;
  }
  function report(message,error=false){
    feedback.textContent=message;
    feedback.toggleAttribute("data-error",error);
  }
  const title=value=>occMaterial.title(value,en);
  const basename=()=>"OCC-"+(title(editor.get()).replace(/[^\p{L}\p{N}_.-]+/gu,"-").slice(0,56).replace(/[-.]+$/,"")||"Notes");
  function download(name,mime,text){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([text],{type:mime+";charset=utf-8"}));
    a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),15000);
  }
  async function copy(text){
    try{
      await navigator.clipboard.writeText(text);
      report(say("已复制。","Copied."));
    }catch{
      $("#manual h2").textContent=say("按 Ctrl+C 或长按复制","Press Ctrl+C or touch and hold to copy");
      $("#clip").value=text;
      $("#manual").showModal();
      $("#clip").select();
    }
  }
  function codeTools(pre,index){
    const node=pre.firstElementChild;
    if(!node||node.tagName!=="CODE")return;
    const source=node.textContent;
    const type=(node.className.match(/\blanguage-([\w+-]+)/i)?.[1]||"text").toLowerCase();
    const ext=Object.hasOwn(mdExt,type)?mdExt[type]:"txt";
    const strip=document.createElement("div"), out=document.createElement("div");
    strip.className="codebar";out.className="runout";
    const strong=document.createElement("b");
    strong.textContent=type.toUpperCase();
    strip.append(strong);
    const line=Number(pre.dataset.line);
    if(line)button(strip,say("编辑","Edit"),()=>{
      if(document.body.dataset.mode==="read")mode("split");
      editor.goTo(line);
    });
    button(strip,say("复制","Copy"),()=>copy(source));
    button(strip,say("源码","Save"),()=>download(basename()+"-"+(index+1)+"."+ext,"text/plain",source));
    if(ext==="js"||ext==="html"){
      let close;
      const run=button(strip,ext==="js"?say("运行 JS","Run JS"):say("预览 HTML","View HTML"),()=>{
        if(rendered!==editor.get()){refresh();return}
        close=occRunner.run(out,ext,source,en);
        stops.add(stopRun);
        stop.hidden=false;
        report(ext==="js"?say("隔离运行 · 最长 1.5 秒。","Isolated run · 1.5 s limit."):say("仅预览结构和基本样式。","Structure and basic styles only."));
      });
      run.className="accent";run.dataset.run=ext;
      function stopRun(){
        stops.delete(stopRun);
        close?.();
        close=null;
        stop.hidden=true;
      }
      const stop=button(strip,say("关闭","Close"),stopRun);
      stop.hidden=true;
    }
    pre.before(strip);pre.after(out);
  }
  function refresh(){
    clearTimeout(timer);
    const value=editor.get();
    if(rendered===value)return;
    stopRuns();
    rendered=value;
    const relative=paper.scrollTop/Math.max(1,paper.scrollHeight-paper.clientHeight);
    const imprint=document.createElement("div");
    imprint.className="imprint";imprint.textContent=stamp();
    const outline=$("#outline");
    outline.replaceChildren(new Option(say("文档大纲","Contents"),""));
    try{
      if(value.length>maxSize)throw new RangeError();
      preview.innerHTML=OCCEditor.render(value);
      preview.prepend(imprint);
      for(const token of preview.querySelectorAll("[data-occ-figure]")){
        const art=svg(token.dataset.occFigure);
        if(art){
          token.innerHTML=art;
          token.firstElementChild.classList.add("diagram");
        }else token.textContent=say("图号不存在","Unknown diagram");
      }
      for(const a of preview.querySelectorAll("a[href]")){
        if(!a.getAttribute("href").startsWith("#")){
          a.target="_blank";a.rel="noopener noreferrer";
        }
      }
      preview.querySelectorAll("pre").forEach(codeTools);
      for(const formula of preview.querySelectorAll(".katex")){
        const tex=formula.querySelector("annotation")?.textContent;
        if(!tex)continue;
        formula.title=say("复制 LaTeX 公式","Copy LaTeX");
        formula.tabIndex=0;
        formula.onclick=()=>copy(tex);
        formula.onkeydown=e=>{if(e.key==="Enter")copy(tex)};
      }
      const headings=preview.querySelectorAll("h1,h2,h3,h4");
      headings.forEach((h,i)=>outline.add(new Option((i+1)+"　"+h.textContent.slice(0,70),String(i))));
      outline.onchange=()=>{
        if(outline.value)headings[Number(outline.value)].scrollIntoView({block:"start"});
        outline.value="";
      };
      paper.scrollTop=relative*(paper.scrollHeight-paper.clientHeight);
      if(preview.querySelector(".occ-tex-error"))report(say("请检查标红的公式。","Check formulas in red."),true);
    }catch{
      preview.textContent=say("无法排版。请缩短文稿或检查公式。仍可下载 Markdown。","Unable to typeset. Shorten the document or check formulas. Markdown is still available.");
      report(preview.textContent,true);
      rendered=null;
    }
    stats.textContent=(value===baseline?"":"● ")+value.length+say(" 字符　·　"," characters　·　")+value.split("\n").length+say(" 行"," lines");
    document.title="OCC · "+title(value);
  }
  function mode(next){
    document.body.dataset.mode=next;
    for(const b of document.querySelectorAll("[data-layout]"))b.setAttribute("aria-pressed",String(b.dataset.layout===next));
    if(next!=="edit")refresh();
  }
  function change(){
    openRevision++;
    stopRuns();
    clearTimeout(timer);
    timer=setTimeout(refresh,120);
  }
  function insert(value){
    if(document.body.dataset.mode==="read")mode("split");
    editor.insert(value);editor.focus();
  }
  globalThis.occIdeaSample=()=>{
    const blocks=editor.get().split(/\n\s*\n/).filter(Boolean).slice(0,64);
    return {
      title:["哪段文字更需要一张示意图？","Which paragraph needs a diagram?"],
      labels:[["字符","Characters"],["数字","Digits"],["问号","Questions"]],
      rows:(blocks.length?blocks:['']).map(b=>[b.length,(b.match(/\d/g)||[]).length,(b.match(/[?？]/g)||[]).length]),
      weight:[1,0,0],alternative:[0,1,5]
    };
  };

  function snapshot(){
    const value=editor.get();
    if(!value||versions[0]?.text===value)return;
    versions.unshift({text:value,time:new Date().toLocaleTimeString(language())});
    if(versions.length>10)versions.pop();
  }
  function replace(text,saved=false){
    if(text.length>maxSize){
      report(say("请将文稿拆成 30 万字符以内的文件。","Split the file into documents under 300,000 characters."),true);
      return false;
    }
    if(editor.get()!==baseline&&!window.confirm(say("替换当前内容？旧稿暂存到本页版本，关闭前请下载。","Replace your draft? The old version stays in this tab until closed.")))return false;
    snapshot();
    if(saved)baseline=text;
    editor.set(text);refresh();paper.scrollTop=0;
    return true;
  }
  function historyList(){
    const list=$("#revisions");
    list.replaceChildren();
    for(const v of versions){
      const li=document.createElement("li");
      button(li,v.time+"　"+title(v.text)+"　·　"+v.text.length,()=>{
        if(replace(v.text))$("#history").close();
      });
      list.append(li);
    }
  }
  function saveVersion(){
    snapshot();historyList();report(say("已在本页保留一版。","Snapshot kept in this tab."));
  }
  $("#pin").onclick=saveVersion;
  for(const b of document.querySelectorAll("dialog .close")){
    b.onclick=()=>b.closest("dialog").close();
  }
  const library=$("#library"),results=$("#results"),find=$("#find"),filter=$("#filter");
  let items=[];
  const selected=()=>results.value===""?null:items[Number(results.value)];
  const material=item=>occMaterial.make(item.type,item.key,en,$("#useHelp").checked);
  const buttons=$("#insertions");
  const artOnly=button(buttons,"",()=>{
    const item=selected();
    if(item&&available.has(item.key)){
      library.close();
      insert("\n\n![OCC · "+item.key+"](occ:"+item.key+")\n\n");
    }
  });
  const append=button(buttons,"",()=>{
    const item=selected();
    if(item){library.close();insert("\n\n"+material(item)+"\n")}
  });
  const use=button(buttons,"",()=>{
    const item=selected();
    if(item&&replace(material(item),true))library.close();
  });
  use.className="accent";
  results.onchange=()=>{
    const item=selected();
    artOnly.hidden=!item||item.type!=="task"||!available.has(item.key);
    use.disabled=append.disabled=!item;
  };
  results.ondblclick=()=>use.click();
  find.oninput=filter.onchange=()=>{
    const query=find.value.trim().toLowerCase().replace(/^zg-/,"");
    const filtered=items.filter(item=>(!filter.value||item.group===filter.value)&&item.search.includes(query));
    const options=filtered.map(item=>new Option(item.group+"　·　"+item.name,items.indexOf(item)));
    results.replaceChildren(...options);
    const exact=filtered.findIndex(item=>item.key.toLowerCase()===query);
    if(options.length)results.selectedIndex=Math.max(0,exact);
    results.onchange();
  };
  const files=$("#files");
  const file=$("#openfile");
  function save(){
    const value=editor.get();
    download(basename()+".md","text/markdown",occMaterial.portable(value,svg));
    baseline=value;stats.textContent=stats.textContent.replace(/^● /,"");
    report(say("已请求下载可编辑的 Markdown，内含本地图解。","Markdown download requested with local diagrams included."));
  }
  function typesetCopy(){
    const page=preview.cloneNode(true);
    for(const x of page.querySelectorAll(".codebar,.runout"))x.remove();
    for(const formula of page.querySelectorAll(".katex")){formula.removeAttribute("tabindex");formula.removeAttribute("title")}
    for(const line of page.querySelectorAll("h1+blockquote")){
      if(line.textContent.trim().startsWith("OCC ·"))line.classList.add("source-line");
    }
    for(const link of page.querySelectorAll('hr+p>a[href="https://creativecommons.org/licenses/by/4.0/"]')){
      const credit=link.parentElement;
      credit.classList.add("credit-line");
      const note=credit.previousElementSibling.previousElementSibling;
      if(!note||note.parentElement!==page)continue;
      let start=note;
      if(note.querySelector('a[href="https://www.georgehart.com/zomebook/zomebook.html"]')){
        note.classList.add("source-note");
        if(start.previousElementSibling?.matches("p"))start=start.previousElementSibling;
      }
      if(start.previousElementSibling?.matches("h2"))start=start.previousElementSibling;
      const list=start.previousElementSibling;
      if(list?.matches("ul")&&list.childElementCount<=10&&list.previousElementSibling?.matches("h2")){
        start=list.previousElementSibling;
      }
      const end=document.createElement("div");
      end.className="closing-section";
      const range=document.createRange();
      range.setStartBefore(start);
      range.setEndAfter(credit);
      range.surroundContents(end);
    }
    for(const illustration of page.querySelectorAll("p:has(> [data-occ-figure]:only-child)")){
      const text=illustration.previousElementSibling;
      if(!text?.matches("p")||text.textContent.length>350||text.querySelector(".katex,svg")||
         illustration.childNodes.length!==1||!illustration.querySelector("svg"))continue;
      const pair=document.createElement("div");
      pair.className="illustrated";
      text.before(pair);
      pair.append(text,illustration);
    }

    // Measure the A4 text area once, including for the script-free reading copy.
    const probe=document.createElement("div"), styles=document.createElement("style");
    probe.style.cssText="position:fixed;inset:0 auto auto 0;width:174mm;height:265mm;visibility:hidden;contain:strict";
    styles.textContent=OCCEditor.css+"\n"+$("#typography").textContent+$("#print-type").textContent;
    probe.attachShadow({mode:"closed"}).append(styles,page);
    document.body.append(probe);
    try{
      const height=probe.clientHeight;
      const sizes=[];
      for(const math of page.querySelectorAll(".katex")){
        const box=math.closest(".katex-display,p,li,th,td,h1,h2,h3,h4,h5,h6,blockquote")||page;
        const css=getComputedStyle(box);
        const width=box.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
        if(!(width>0 && height>0))continue;
        // KaTeX can wrap at operators. Fit only indivisible terms, e.g. a matrix.
        let ratio=1;
        for(const term of math.querySelectorAll(":scope>.katex-html>.katex-base")){
          const rect=term.getBoundingClientRect();
          ratio=Math.min(ratio,width*.98/rect.width,height*.9/rect.height);
        }
        if(ratio<1)sizes.push([math,parseFloat(getComputedStyle(math).fontSize)*ratio]);
      }
      for(const [math,size] of sizes)math.style.setProperty("--math-size",size+"px");
      const blocks=[...page.querySelectorAll("pre,table,blockquote,.katex-display,.closing-section"),
        ...Array.from(page.querySelectorAll("p>[data-occ-figure]"),figure=>figure.parentElement)];
      const tall=blocks.map(block=>block.offsetHeight>height*(block.classList.contains("closing-section")?.7:.42));
      blocks.forEach((block,i)=>{
        if(tall[i])block.classList.add("flow-across");
        else if(block.previousElementSibling?.matches("p"))block.classList.add("keep-intro");
      });
    }finally{
      probe.remove();
      page.remove();
    }
    return page;
  }
  async function reader(){
    refresh();
    if(rendered===null)return;
    await document.fonts.ready;
    const page=typesetCopy();
    const safeTitle=document.createElement("span");
    safeTitle.textContent=document.title;
    const policy="default-src 'none'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'";
    const html='<!doctype html><html lang="'+language()+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="referrer" content="no-referrer"><title>'+safeTitle.innerHTML+'</title>'+
      '<style>'+OCCEditor.css+'\n'+$("#typography").textContent+'@media screen{body{margin:4vw auto;padding:0 5vw;background:#fffef9}}</style>'+
      $("#print-type").outerHTML+'<body>'+page.outerHTML+'</body></html>';
    download(basename()+".html","text/html",html);
    report(say("已导出离线阅读页，未附运行结果或版本历史。","Offline reading copy exported without execution results or history."));
  }
  function clearPrint(){
    $("#print-sheet")?.remove();
    document.body.classList.remove("printing");
  }
  window.addEventListener("beforeprint",()=>{
    clearPrint();
    refresh();
    if(rendered===null)return;
    const page=typesetCopy();
    page.id="print-sheet";
    document.body.append(page);
    document.body.classList.add("printing");
  });
  window.addEventListener("afterprint",clearPrint);
  async function print(){
    refresh();
    if(rendered===null)return;
    report(say("在打印窗口选择“另存为 PDF”，关闭浏览器页眉页脚。","Choose Save as PDF and disable browser headers and footers."));
    await document.fonts.ready;
    window.print();
  }
  async function open(input){
    if(!input)return;
    const request=++openRevision;
    try{
      if(input.size>5000000)throw new RangeError();
      const ext=input.name.split(".").pop().toLowerCase();
      let text=await input.text();
      if(request!==openRevision)return;
      text=text.replace(/\r\n?/g,"\n");
      if(["html","js","lean","py"].includes(ext)){
        const fence="`".repeat(1+Math.max(2,...Array.from(text.matchAll(/^ {0,3}(`{3,})/gm),m=>m[1].length)));
        text=fence+(ext==="py"?"python":ext)+"\n"+text+"\n"+fence+"\n";
      }else if(["md","markdown","txt"].includes(ext))text=occMaterial.localize(text);
      else throw new Error();
      if(replace(text,true))report(say("已打开。代码只在点击运行后执行。","Opened. Code runs only on request."));
    }catch{
      if(request!==openRevision)return;
      report(say("请选择 5 MB 以内的 Markdown、文本或代码文件。","Choose a Markdown, text or code file up to 5 MB."),true);
    }
  }
  file.onchange=()=>{open(file.files[0]);file.value=""};
  document.addEventListener("dragover",e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault()});
  document.addEventListener("drop",e=>{
    if(!e.dataTransfer.files.length)return;
    e.preventDefault();e.stopPropagation();open(e.dataTransfer.files[0]);
  },true);
  const langButton=$("#lang");
  const setButton=(node,name,tip=name)=>{node.textContent=name;node.title=tip;node.setAttribute("aria-label",tip);};
  const bNew=button(files,"",()=>{if(replace("",true)){mode("split");editor.focus()}});
  const bOpen=button(files,"",()=>file.click(),"","open");
  const bCopyMd=button(files,"",()=>copy(editor.get()),"","copy");
  const bSave=button(files,"",save,"","save");bSave.className="primary";
  const bPdf=button(files,"",print,"","pdf");
  const bShare=button(files,"",reader,"","share");
  files.append(langButton);

  const tools=$(".tools");
  const bBrowse=button(tools,"",()=>{find.oninput();library.showModal();find.focus();find.select()},"","browse");
  const wrap=(name,before,after,placeholder,tip)=>button(tools,name,()=>editor.wrap(before,after,placeholder()),tip());
  const bH2=wrap("H2","\n## ","\n",()=>say("小标题","Heading"),()=>say("二级标题","Heading 2"));
  const bBold=wrap("𝐁","**","**",()=>say("重点","Bold"),()=>say("粗体","Bold"));
  const bMath=wrap("𝑥²","$","$",()=>"x^2",()=>say("行内公式","Inline math"));
  const bDisp=wrap("∑","\n\n$$\n","\n$$\n\n",()=>"\\sum_{i=1}^n i = \\frac{n(n+1)}2",()=>say("独立公式","Display math"));
  const bTable=button(tools,"",()=>insert(say("\n\n| 条件 | 观察 | 解释 |\n| --- | --- | --- |\n| A | | |\n| B | | |\n\n","\n\n| Condition | Observation | Reason |\n| --- | --- | --- |\n| A | | |\n| B | | |\n\n")));
  const bJs=wrap("JS","\n\n```js\n","\n```\n\n",()=>"console.log(2 ** 5)",()=>say("JavaScript 代码块","JavaScript block"));
  const bHtml=wrap("HTML","\n\n```html\n","\n```\n\n",()=>"<h2 style='color:teal'>OCC</h2>",()=>say("HTML 片段","HTML block"));
  const bFind=button(tools,"",()=>editor.search(),"","find-text");
  const layoutButtons=Object.fromEntries(["edit","split","read"].map(key=>{
    const b=button($("#modes"),"",()=>mode(key));
    b.dataset.layout=key;
    return [key,b];
  }));
  const bCopyText=button($("#modes"),"",()=>{
    refresh();
    const page=preview.cloneNode(true);
    for(const item of page.querySelectorAll(".runout,.codebar,.imprint"))item.remove();
    for(const formula of page.querySelectorAll(".katex"))formula.replaceWith("$"+formula.querySelector("annotation").textContent+"$");
    for(const figure of page.querySelectorAll(".diagram"))figure.replaceWith("["+figure.getAttribute("aria-label")+"]");
    for(const row of page.querySelectorAll("tr"))row.replaceWith([...row.cells].map(c=>c.textContent).join("\t")+"\n");
    copy(page.textContent.trim());
  });
  const edits=$("#edits");
  const bUndo=button(edits,"↶",()=>editor.undo(),"","undo");
  const bRedo=button(edits,"↷",()=>editor.redo(),"","redo");
  const bHistory=button(edits,"",()=>{historyList();$("#history").showModal()});
  for(const [selector,step] of [["#reduce",-1],["#enlarge",1]])$(selector).onclick=()=>{
    scale=Math.min(26,Math.max(14,scale+step));
    document.documentElement.style.setProperty("--scale",scale+"px");
  };
  function applyLanguage(){
    document.documentElement.lang=language();
    $("#back").href="index.html"+(en?"?lang=en":"");
    $(".brand span").textContent=say("图文编辑器","Studio");
    $("#preview-label").textContent=say("02　/　预览","02　/　Preview");
    label("#reduce",say("缩小字号","Smaller text"));
    label("#enlarge",say("放大字号","Larger text"));
    label("#outline",say("按标题跳转","Go to heading"));
    setButton(langButton,say("English","中文"),say("切换语言","Switch language"));
    setButton(bNew,say("新建","New"));
    setButton(bOpen,say("打开","Open"),say("导入 Markdown 或代码","Open Markdown or code"));
    setButton(bCopyMd,say("复制 MD","Copy MD"),say("复制 Markdown","Copy Markdown"));
    setButton(bSave,say("下载 MD","Save MD"),say("下载 Markdown · Ctrl+S","Download Markdown · Ctrl+S"));
    setButton(bPdf,say("存为 PDF","Save PDF"),say("打印或另存为 PDF","Print or save as PDF"));
    setButton(bShare,say("分享网页","Share HTML"),say("下载独立的离线阅读页","Download a self-contained reading page"));
    setButton(bBrowse,say("＋ 素材","＋ Library"),say("查找课堂素材","Browse materials"));
    setButton(bH2,"H2",say("二级标题","Heading 2"));
    setButton(bBold,"𝐁",say("粗体","Bold"));
    setButton(bMath,"𝑥²",say("行内公式","Inline math"));
    setButton(bDisp,"∑",say("独立公式","Display math"));
    setButton(bTable,say("表格","Table"));
    setButton(bJs,"JS",say("JavaScript 代码块","JavaScript block"));
    setButton(bHtml,"HTML",say("HTML 片段","HTML block"));
    setButton(bFind,say("查找","Find"),say("查找和替换 · Ctrl+F","Find and replace · Ctrl+F"));
    setButton(layoutButtons.edit,say("写作","Write"));
    setButton(layoutButtons.split,say("对照","Split"));
    setButton(layoutButtons.read,say("阅读","Read"));
    setButton(bCopyText,say("复制正文","Copy text"));
    setButton(bUndo,"↶",say("撤销","Undo"));
    setButton(bRedo,"↷",say("重做","Redo"));
    setButton(bHistory,say("版本","History"));
    $("#history h2").textContent=say("本页版本","Tab history");
    $("#history p").textContent=say("点击一版恢复。最多保留最近 10 版，刷新或关页前请下载 Markdown。","Choose a version to restore. The last 10 snapshots stay in this tab. Download Markdown before refreshing or closing.");
    $("#pin").textContent=say("保留当前稿","Keep a snapshot");
    for(const b of document.querySelectorAll("dialog .close"))b.setAttribute("aria-label",say("关闭","Close"));
    $("#library h2").textContent=say("从课堂选取材料","Choose classroom material");
    $("#library label span").textContent=say("附自查讲解（如有）","Include explanations when available");
    find.placeholder=say("编号、知识点或关键词…","Code, topic, or keyword…");
    label("#find",find.placeholder);
    label("#filter",say("资源类型","Resource type"));
    label("#results",say("匹配的资源","Matching resources"));
    setButton(artOnly,say("只插图","Diagram"));
    setButton(append,say("插入光标处","Insert"));
    setButton(use,say("作为新稿","Open as draft"));
    items=occMaterial.library(en);
    filter.replaceChildren(new Option(say("全部","All"),""));
    for(const group of new Set(items.map(item=>item.group)))filter.add(new Option(group,group));
    find.oninput();
    if(editor){rendered=null;refresh();}
  }
  langButton.onclick=()=>{
    en=!en;
    try{
      const url=new URL(location.href);
      if(en)url.searchParams.set("lang","en");else url.searchParams.delete("lang");
      history.replaceState(null,"",url);
    }catch{ /* File origins can restrict query updates. */ }
    applyLanguage();
  };
  applyLanguage();
  editor=OCCEditor.mount($("#mount"),{value:baseline,onChange:change,lang:language()});
  window.addEventListener("hashchange",()=>{
    const next=location.hash;
    if(next===activeHash)return;
    const draft=linkedMaterial(next);
    if(!draft)return;
    if(replace(draft,true)){
      activeHash=next;
      report(say("已打开素材。上一份文稿可在本页版本中查看。","Material opened. Find the previous draft in tab history."));
    }else{
      try{history.replaceState(null,"",location.pathname+location.search+activeHash)}
      catch{location.hash=activeHash}
    }
  });
  document.addEventListener("keydown",event=>{
    if(!(event.ctrlKey||event.metaKey)||event.altKey||$("dialog[open]"))return;
    const key=event.key.toLowerCase();
    if(key==="s"){event.preventDefault();if(event.shiftKey)reader();else save()}
    if(key==="p"){event.preventDefault();print()}
  });
  window.addEventListener("beforeunload",event=>{
    if(editor.get()!==baseline){event.preventDefault();event.returnValue=true}
  });
  mode(window.innerWidth<=740?"read":"split");
  report(say("点击公式复制 LaTeX　·　Ctrl+S 下载　·　草稿只留在本页","Click math to copy LaTeX · Ctrl+S to download · Drafts stay in this tab"));
}
studio();

"use strict";
const WorldPublish=(()=>{
  /** @typedef {ReturnType<typeof WorldStudio.project>} Project */
  /** @typedef {{image:string,tick:number,a:number,b:number}} Shot */
  /** @param {string} text */
  function html(text){
    return text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      .replaceAll('"',"&quot;").replaceAll("'","&#39;");
  }
  /** @param {string} text */
  function literal(text){
    return text.replace(/[!-/:-@[-`{-~]/g,mark=>"\\"+mark);
  }
  /** @param {string} url */
  function raster(url){
    if(!/^data:image\/(?:webp|png|jpeg);base64,[a-zA-Z0-9+/]+={0,2}$/.test(url))throw new Error("Expected a raster image");
    return url;
  }
  /** @param {number} value */
  function fixed(value){return value.toFixed(4).replace(/^-0\.0000$/,"0.0000");}
  /** @param {number} value */
  function signed(value){return (value>=.00005?"+":"")+fixed(value);}
  /** @param {Project} project @param {boolean} english */
  function evidence(project,english){
    const {book,view,name,note}=WorldStudio.restore(project);
    const {a,b,alpha,beta}=WorldTimeline.now(book),{space}=book;
    /** @param {string} zh @param {string} en */
    const t=(zh,en)=>english?en:zh;
    const {fields:fieldNames,knobs:knobNames,spaces:spaceNames}=WorldStudio.labels;
    /** @type {Record<keyof typeof fieldNames,string>} */
    const labels=/** @type {any} */(Object.fromEntries(Object.entries(fieldNames).map(([k,pair])=>[k,t(...pair)])));
    /** @type {Record<string,string>} */
    const knobs=Object.fromEntries(Object.entries(knobNames).map(([k,pair])=>[k,t(...pair)]));
    /** @type {Record<keyof typeof spaceNames,string>} */
    const kinds=/** @type {any} */(Object.fromEntries(Object.entries(spaceNames).map(([k,pair])=>[k,t(...pair)])));
    const title=name.trim()||t("生态观察","Habitat study");
    const meta=[kinds[space.kind],space.cells.length+t(" 格"," cells"),t("种子 ","Seed ")+space.seed].join(" · ");
    const round=t("第 ","Round ")+a.tick+t(" 轮","");
    const table=WorldHabitat.fields.map(key=>{
      const x=WorldStudio.mean(a[key]),y=WorldStudio.mean(b[key]);
      return [labels[key],fixed(x),fixed(y),signed(y-x)];
    });
    const conditions=WorldTimeline.keys.map(k=>[knobs[k],String(alpha.knobs[k]),String(beta.knobs[k])]);
    const changed=conditions.filter(([,x,y])=>x!==y).map(([key,x,y])=>key+" "+x+" → "+y);
    const rules=[];
    for(const [label,recipe] of /** @type {const} */([["A",alpha],["B",beta]])){
      for(const key of WorldHabitat.fields){
        const source=recipe.rules[key];
        if(source)rules.push([label+" · "+labels[key],source]);
      }
    }
    const field=view.field,metric=labels[field];
    const diff=a[field].map((value,i)=>b[field][i]-value);
    const peak=diff.reduce((best,d,i)=>Math.abs(d)>Math.abs(diff[best])?i:best,0);
    const local=diff[peak]===0?t("两案对应格的数值相同","A and B match at every cell"):
      t("最大绝对差在 ","Largest absolute gap at cell ")+peak+t(" 号格","")+"　A "+fixed(a[field][peak])+"　B "+fixed(b[field][peak]);
    const probe=view.selected;
    const detail=probe<0?"":t("观察格 ","Probe ")+probe+"　A "+fixed(a[field][probe])+"　B "+fixed(b[field][probe]);
    return {t,title,meta,note:note.trim(),metric,round,table,conditions,changed,rules,local,detail,book,field,view};
  }
  /** @param {Project} project @param {boolean} english */
  function markdown(project,english){
    const {t,title,meta,note,metric,round,table,conditions,rules,local,detail,view}=evidence(project,english);
    const lines=["# "+literal(title.replace(/[\r\n]/g," ")),"OCC · "+meta+" · "+round];
    if(note)lines.push(note.split(/\r\n?|\n/).map(p=>"> "+literal(p)).join("\n"));
    lines.push("## "+metric,local);
    if(detail)lines.push(detail);
    lines.push("| "+t("全图均值","Mean across all cells")+" | A | B | B − A |\n|---|---:|---:|---:|\n"+
      table.map(row=>"| "+row.join(" | ")+" |").join("\n"));
    lines.push("## "+t("当前参数","Current parameters"),
      "| "+t("参数","Parameter")+" | A | B |\n|---|---:|---:|\n"+conditions.map(row=>"| "+row.join(" | ")+" |").join("\n"));
    for(const [label,source] of rules)lines.push("### "+label,"```text\n"+source+"\n```");
    lines.push("## "+t("色标函数","Color function"),"```text\n"+view.curve+"\n```");
    lines.push(t("复验时，在 OCC 生态实验台载入配套的作品 JSON，核对保存轮和当前参数。",
      "To reproduce this run, open the matching project JSON in OCC and check the saved round and parameters."));
    return lines.join("\n\n")+"\n";
  }
  /** @param {Project} project @param {boolean} english @param {string} image */
  function report(project,english,image){
    const {t,title,meta,round,note,metric,table,changed,rules,local,detail}=evidence(project,english);
    const rows=table.map(([key,...cells])=>`<tr><th scope="row">${key}</th>${cells.map(v=>"<td>"+v+"</td>").join("")}</tr>`).join("");
    return `<h1>${html(title)}</h1><p>OCC · ${meta} · ${round}</p>
      <img src="${raster(image)}" alt="${metric}">
      <article><h2>${metric} · ${t("左 A　右 B","A on the left · B on the right")}</h2><p>${local}${detail?"\n"+detail:""}</p>
      <table><thead><tr><th>${t("全图均值","Mean across all cells")}</th><th>A</th><th>B</th><th>B − A</th></tr></thead><tbody>${rows}</tbody></table></article>
      ${changed.length?"<p>"+t("参数差异","Settings")+"　"+changed.join(" · ")+"</p>":""}
      ${rules.map(([key,expr])=>"<p>"+key+"　<code>"+html(expr)+"</code></p>").join("")}
      ${note?"<h2>"+t("观察记录","Observations")+"</h2><p>"+html(note)+"</p>":""}`;
  }
  function playback(){
    /** @param {string} id */
    const get=id=>/** @type {HTMLElement} */(document.getElementById(id));
    const frames=Array.from(document.querySelectorAll("figure img"));
    const slider=/** @type {HTMLInputElement} */(get("timeline"));
    const prev=/** @type {HTMLButtonElement} */(get("prev"));
    const next=/** @type {HTMLButtonElement} */(get("next"));
    const play=/** @type {HTMLButtonElement} */(get("play"));
    const marks=/** @type {HTMLTableRowElement[]} */(Array.from(document.querySelectorAll("tbody tr")));
    const dots=Array.from(document.querySelectorAll("svg g"));
    const en=document.documentElement.lang==="en";
    let timer=0;
    /** @param {number} index */
    function show(index){
      const last=frames.length-1;
      slider.value=String(index);
      prev.disabled=index===0;next.disabled=index===last;
      frames.forEach((image,i)=>{
        image.toggleAttribute("hidden",i!==index);
        marks[i].toggleAttribute("data-active",i===index);
        dots[i].toggleAttribute("data-active",i===index);
      });
      const data=get("data");
      if(data.scrollHeight>data.clientHeight){
        const pane=data.getBoundingClientRect(),row=marks[index].getBoundingClientRect();
        if(row.top<pane.top)data.scrollTop+=row.top-pane.top;
        if(row.bottom>pane.bottom)data.scrollTop+=row.bottom-pane.bottom;
      }
      const values=marks[index].cells;
      get("round").textContent=(en?"Round ":"第 ")+values[0].textContent+(en?"":" 轮");
      slider.setAttribute("aria-valuetext",get("round").textContent||"");
      for(const [j,id] of ["a","b","diff"].entries())get(id).textContent=values[j+1].textContent;
    }
    function stop(){
      clearInterval(timer);timer=0;play.textContent=en?"Play":"播放";
    }
    play.onclick=()=>{
      if(timer){stop();return;}
      if(slider.valueAsNumber===frames.length-1)show(0);
      play.textContent=en?"Pause":"暂停";
      timer=window.setInterval(()=>{
        show(Math.min(slider.valueAsNumber+1,frames.length-1));
        if(slider.valueAsNumber===frames.length-1)stop();
      },1000);
    };
    prev.onclick=()=>{stop();show(slider.valueAsNumber-1);};
    next.onclick=()=>{stop();show(slider.valueAsNumber+1);};
    slider.oninput=()=>{stop();show(slider.valueAsNumber);};
    marks.forEach((row,i)=>{
      const button=/** @type {HTMLButtonElement} */(row.querySelector("button"));
      button.onclick=()=>{stop();show(i);};
    });
    get("chart").onclick=event=>{
      stop();
      const rect=get("chart").getBoundingClientRect();
      const x=(event.clientX-rect.left)/rect.width*320;
      const xs=dots.map(d=>Number(d.getAttribute("data-x")));
      show(xs.reduce((best,n,i)=>Math.abs(n-x)<Math.abs(xs[best]-x)?i:best,0));
    };
    show(slider.valueAsNumber);
  }
  const css=`
*{box-sizing:border-box}
body{margin:0 auto;padding:0 clamp(16px,3.5vw,56px) 22px;max-width:1540px;background:#0b1b26;color:#e7f1ed;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
header,nav,footer,.row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
header,footer{border-bottom:1px solid #31495a;font-size:13px;padding:16px 0;color:#acbfc9}
header strong{font:600 16px Georgia,serif;color:#8cd9ca;letter-spacing:.08em}footer{border-top:1px solid #31495a;border-bottom:0;margin-top:20px}
button,a{display:inline-block;cursor:pointer;background:#193345;color:#ecf4f4;border:1px solid #395668;border-radius:7px;padding:7px 13px;font:inherit;text-decoration:none}
a,#play{background:#97e2ce;color:#0b242b;font-weight:600}button:disabled{opacity:.45;cursor:default}
:focus-visible{outline:3px solid #ffe5a2;outline-offset:3px}
h1{font:500 clamp(25px,3.2vw,47px)/1.3 Georgia,SimSun,serif;margin:20px 0 8px;overflow-wrap:anywhere}
h2{margin:0;font-size:18px}main{display:grid;gap:clamp(18px,3.2vw,45px);grid-template-columns:minmax(0,1fr) minmax(290px,27%);align-items:start;margin-top:22px}
figure{margin:0;min-width:0}img{width:100%;display:block;max-height:64vh;object-fit:contain;border-radius:10px;background:#071621}
nav{margin:12px 0}#round{margin-right:auto;font-weight:600}
input[type=range]{width:100%;margin:6px 0;accent-color:#94dfcf;cursor:pointer}
p{margin:8px 0;color:#b4c7d2;font-size:14px;overflow-wrap:anywhere;white-space:pre-wrap}small{color:#b4c7d2}
#a,.a{color:#ffca85}#b,.b{color:#82e9c8}
.nums{margin:8px 0 12px;display:grid;grid-template-columns:repeat(3,1fr);font-size:12px;color:#adc1cc;gap:8px}
.nums strong{display:block;color:#eef2ef;font-size:clamp(18px,1.7vw,26px);font-weight:500}
svg{display:block;width:100%;cursor:crosshair;background:#102635;border-radius:8px}
g{opacity:.6}g[data-active]{opacity:1}g[data-active] circle{stroke:white;stroke-width:1.6}
table{width:100%;border-collapse:collapse;text-align:right;font-size:13px}
th,td{padding:4px 2px;border-bottom:1px solid #28414f}th{text-align:left;font-weight:500}thead th:not(:first-child){text-align:right}
th button{padding:3px 8px;border:0;background:transparent;color:inherit;text-decoration:underline;text-underline-offset:3px}
tr[data-active]{background:#1b4248;color:#b6f2e2}details{margin-top:14px}summary{cursor:pointer;color:#8cd9ca}
#data{max-height:31vh;overflow:auto}
[hidden]{display:none!important}
@media(max-width:850px){main{grid-template-columns:1fr;margin-top:10px}aside{max-width:560px;width:100%;margin:auto}nav{gap:5px;font-size:13px}nav button{padding:7px}#data{max-height:none}.nums strong{font-size:21px}}
@media print{body{background:white;color:#122533;padding:0}a,button,nav button,input,details,footer{display:none}p,small,header,.nums strong,#a,#b{color:inherit}main{display:block}img{max-height:34vh}aside{max-width:90mm;margin:auto}}
`;
  /** @param {Project} project @param {boolean} english @param {Shot[]} shots */
  function exhibit(project,english,shots){
    const {t,title,note,meta,metric,book,round,local,detail,field,changed}=evidence(project,english);
    const {track}=book,last=shots.length-1;
    const current=shots.findIndex(s=>s.tick===WorldTimeline.now(book).a.tick);
    if(current<0||shots.length>track.frames.length)throw new Error("Missing saved round");
    for(const [i,s] of shots.entries()){
      const frame=track.frames[s.tick-track.frames[0].a.tick];
      if(!frame||frame.a.tick!==s.tick||(i>0&&s.tick<=shots[i-1].tick)||
          !Number.isFinite(s.a)||!Number.isFinite(s.b)||
          Math.abs(s.a-WorldStudio.mean(frame.a[field]))>1e-9||
          Math.abs(s.b-WorldStudio.mean(frame.b[field]))>1e-9)throw new Error("Inconsistent observation");
    }
    const values=shots.flatMap(s=>[s.a,s.b]);
    const lo=Math.floor(Math.min(...values)*100)/100,hi=Math.ceil(Math.max(...values)*100)/100;
    /** @param {number} i */
    const x=i=>last?10+300*(shots[i].tick-shots[0].tick)/(shots[last].tick-shots[0].tick):160;
    /** @param {number} n */
    const y=n=>hi===lo?64:115-102*(n-lo)/(hi-lo);
    const ab=t("左 A　右 B","A on the left · B on the right");
    const pictures=shots.map((s,i)=>`<img${i===current?"":" hidden"} src="${raster(s.image)}" alt="${ab} · ${s.tick}">`).join("");
    const rows=shots.map(s=>`<tr><th scope="row"><button>${s.tick}</button></th><td>${fixed(s.a)}</td><td>${fixed(s.b)}</td><td>${signed(s.b-s.a)}</td></tr>`).join("");
    const dots=shots.map((s,i)=>`<g data-x="${x(i)}"><circle cx="${x(i)}" cy="${y(s.a)}" r="3" fill="#ffca85"/><circle cx="${x(i)}" cy="${y(s.b)}" r="3" fill="#82e9c8"/></g>`).join("");
    const curves=(/** @type {const} */(["a","b"])).map(key=>`<polyline stroke="${key==="a"?"#ffca85":"#82e9c8"}" fill="none" stroke-width="2.3" points="${shots.map((v,i)=>x(i)+","+y(v[key])).join(" ")}"/>`).join("");
    const end="</scr"+"ipt>";
    const heading=t("全图均值","Mean across all cells");
    return `<!doctype html><html lang="${t("zh-CN","en")}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<title>${html(title)} · OCC</title><style>${css}</style></head>
<body><header><strong>OCC　/　${t("生态实验","HABITAT STUDY")}</strong><span>${meta}</span>
<a id="project" download="occ-ecosystem-${book.space.seed}.json" href="data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(project))}">${t("下载作品","Project")} JSON ↓</a></header>
<h1>${html(title)}</h1><main><figure><div class="row"><small>${ab}</small><small>${shots.length} ${t("幅对照","comparisons")}</small></div>
${pictures}<nav><strong id="round" aria-live="polite"></strong><button id="prev">${t("上一张","Previous")}</button><button id="play"${last?"":" disabled"}>${t("播放","Play")}</button><button id="next">${t("下一张","Next")}</button></nav>
<input type="range" id="timeline" min="0" max="${last}" value="${current}" aria-label="${t("画面位置","Frame")}"${last?"":" disabled"}>
<div class="row"><small>${shots[0].tick}</small><small>${shots[last].tick}</small></div>
<figcaption><p>${html(note)}</p></figcaption></figure>
<aside><h2>${metric} · ${heading}</h2>
<div class="nums"><div>A<strong id="a"></strong></div><div>B<strong id="b"></strong></div><div>B − A<strong id="diff"></strong></div></div>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 128" id="chart" role="img" aria-label="${heading}">
<path d="M0 13H320M0 64H320M0 115H320" stroke="#324855"/>${curves}${dots}</svg>
<div class="row"><small>${t("纵轴","Scale")}　${lo.toFixed(2)} – ${hi.toFixed(2)}</small><small>${t("轮次","Round")}　${shots[0].tick} – ${shots[last].tick}</small></div>
<details open><summary>${t("对照数据","Round data")}</summary><div id="data"><table><thead><tr><th>${t("轮次","Round")}</th><th class="a">A</th><th class="b">B</th><th>B − A</th></tr></thead><tbody>${rows}</tbody></table></div></details>
<p>${t("保存位置","Saved")} · ${round}\n${local}${detail?"\n"+detail:""}${changed.length?"\n"+changed.join(" · "):""}</p></aside></main>
<footer><span>Open Computational Classroom</span><span>${t("将作品 JSON 载入 OCC 生态实验台可继续推演。","Load the project JSON into OCC to resume this experiment.")}</span></footer>
<script>(${playback.toString()})();${end}</body></html>`;
  }
  return {exhibit,markdown,report};
})();

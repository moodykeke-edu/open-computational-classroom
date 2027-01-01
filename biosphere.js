"use strict";

function readSetup(){return window.occSession.capture();}
function restoreSetup(data){window.occSession.restore(data);}

(()=>{
  const $=id=>document.getElementById(id);
  const S=WorldStudio,T=WorldTimeline,P=WorldPaint,H=WorldHabitat;
  const query=new URLSearchParams(location.search);
  let en=query.get("lang")==="en";
  const t=(zh,eng)=>en?eng:zh;
  const names={
    ...S.labels.spaces,...S.labels.fields,...S.labels.knobs,
    art:["生态图景","Landscape"],graph:["邻接图","Adjacency"],heatmap:["分布图","Field map"],delta:["差异图","Difference"],
    lagoon:["晴湾","Lagoon"],ink:["水墨","Ink"],dusk:["暮色","Dusk"],custom:["自定义","Custom"],
    x:["横坐标","X"],y:["纵坐标","Y"],z:["空间坐标","Z"],t:["轮次","Round"],n:["邻格均值","Neighbor mean"],env:["本格原值","Current value"]
  };
  const cases={
    rain:["雨季河谷","Rain valley","雨水越多，植被就越茂盛吗？","Does more rain always help plants?",
      "A 降雨 52%，B 降雨 90%。比较第 12 轮与第 48 轮的植被均值，再查看含水量。",
      "Rain is 52% in A and 90% in B. Compare plant means in rounds 12 and 48, then examine water."],
    spill:["风与河湾","Crosswinds","风向改变后，污染会移往哪里？","Which way will the plume move?",
      "将污染分布图并排显示。A 向东吹，B 向西吹。比较污染中心的位置与总量。",
      "Compare the two pollution maps. Wind blows east in A and west in B. Track the position and total size of the plume."],
    predator:["草地与狼","Grassland","没有捕食，哪种生物先改变？","What changes first without hunting?",
      "B 的捕食强度为零。先观察食草动物，再比较植被和狼群密度。",
      "Hunting is off in B. Track grazers first, then compare plants and wolves."],
    planet:["共生星球","Symbiosis","共生会怎样改变养分循环？","How does mutualism affect nutrients?",
      "B 共生强度为 100%。旋转球体，找到一处养分差异明显的格子。",
      "Mutualism is 100% in B. Rotate the sphere and find a cell where nutrient levels diverge."],
    caves:["地下水层","Aquifer","上层降雨如何影响下层？","How does rain affect lower layers?",
      "B 降雨为 12%。在画面中逐层切换，观察同一位置的水分变化。",
      "Rain is 12% in B. Switch layers under View and compare water at the same location."],
    custom:["我的世界","My world","哪一项改动对结果影响最大？","Which change matters most?",
      "以当前 B 为起点新建分支。每次只改一个条件，观察两条曲线的分离时刻。",
      "Fork from B. Change one condition at a time and locate the first divergence."]
  };
  const examples=[
    ["grass","grass + 0.18 * (n - grass) + 0.07 * light * water - 0.15 * toxin","水光与生长","Light and water"],
    ["water","env + diffusion * (n - env) + 0.06 * rain - 0.05 * heat","蒸发与扩散","Water exchange"],
    ["height","0.48 + 0.22 * sin(12*x + t/12) * cos(9*y) + 0.18 * z","起伏山脊","Moving ridges"],
    ["toxin","max(0, env + 0.32*(n-env) - 0.06*grass)","植被净化","Plant uptake"],
    ["light","max(0, sin(t/12 + x*3)) * (1 - 0.5*grass)","日照变化","Sun cycle"],
    ["grazer","grazer + 0.13*grass - 0.32*wolf + migration*(n-env)","觅食与迁徙","Foraging"],
    ["grass","abs(x-y) < 0.05 || (n > 0.35 && light > 0.45)","从对角线出发","Diagonal seed"]
  ];
  const name=k=>t(...names[k]);
  const label=k=>t(cases[k][0],cases[k][1]);
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
  const pct=x=>(x*100).toFixed(1)+"%";
  const fmt=x=>String(Number(x.toFixed(5)));
  const text=(id,s)=>{$(id).textContent=s;};
  const on=(id,fn)=>{$(id).onclick=fn;};
  const press=(id,active)=>$(id).setAttribute("aria-pressed",String(active));
  const opts=(id,keys,read=name,selected=$(id).value)=>{
    const el=$(id);el.replaceChildren(...keys.map(k=>new Option(read(k),k)));
    if(keys.map(String).includes(String(selected)))el.value=selected;
  };
  const later=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
  let messageTimer;
  function notify(message,error=false){
    clearTimeout(messageTimer);text("status",message);$("status").toggleAttribute("data-error",error);
    messageTimer=setTimeout(()=>text("status",""),error?7300:3400);
  }
  function failure(e){
    const msg=Number.isInteger(e.position)?t("检查公式字符 ","Check formula at character ")+(e.position+1):
      e.field?t("结果未定义，检查 ","Undefined value in ")+name(e.field)+" #"+e.id:
      t("操作未完成，请检查参数、表达式或文件。","Check the settings, formula or file.");
    notify(msg,true);
    return msg;
  }
  let lesson=Object.hasOwn(S.presets,query.get("case"))?query.get("case"):"rain";
  let book=S.create(lesson),view=S.initial(book.space,S.presets[lesson].field);
  let previous=null,tab="lab",tool="orbit",speed=4,timer=null,rotating=null,drag=null,ready=false;
  const hits={a:[],b:[]},now=()=>T.now(book);
  const project=()=>S.project(book,view,$("name").value,$("notes").value,lesson);
  globalThis.occIdeaSample=()=>{
    const frame=book.track.frames[book.track.cursor],i=selected();
    return {
      title:["有水有光，植物就一定长得好吗？","Will more water and light always help plants?"],
      labels:[["水","Water"],["光","Light"],["植被","Grass"]],
      names:[["A","A"],["B","B"]],
      rows:[frame.a,frame.b].map(s=>[s.water[i],s.light[i],s.grass[i]]),
      weight:[0,0,1],alternative:[1,1,0]
    };
  };

  const selected=()=>view.selected<0?Math.floor(book.space.cells.length/2):view.selected;
  let probeSide="b",kymoSide="b";
  const current=()=>view.side==="both"?probeSide:view.side;
  const past=[],future=[],drafts=new Map(),settings=new Map();
  let reference=null,results={};
  let pendingRead=null;
  function cancelRead(){pendingRead=null;}
  $("app").addEventListener("input",cancelRead);
  const snapshot=()=>({book:T.copy(book),view:structuredClone(view),lesson,probeSide,
    name:$("name").value,note:$("notes").value,drafts:new Map(drafts),curveDraft,curveText:$("curve").value});
  function undoControls(){
    $("undo").disabled=!past.length;$("redo").disabled=!future.length;
  }
  function pushUndo(before){
    past.push(before);future.length=0;
    // Most edits share all frames except the cursor. Long runs may retain many whole tracks.
    const frames=new Set();
    for(let i=past.length-1;i>=0;i--){
      const {book:b}=past[i];
      for(const track of [b.track,b.other])if(track)for(const f of track.frames)frames.add(f);
      if(past.length-i>32||frames.size*b.space.cells.length>1500000&&i<past.length-1){
        past.splice(0,i+1);break;
      }
    }
    undoControls();
  }
  function change(fn){
    cancelRead();
    const before=snapshot();
    fn();pushUndo(before);
  }
  function travel(source,dest){
    if(!source.length)return;
    pause();stopSpin();dest.push(snapshot());
    const entry=source.pop();
    ({book,view,lesson,probeSide}=entry);
    $("name").value=entry.name;$("notes").value=entry.note;
    drafts.clear();for(const [k,v] of entry.drafts)drafts.set(k,v);
    curveDraft=entry.curveDraft;results={};reference=null;
    initialize();
    if(curveDraft)$("curve").value=entry.curveText;
    undoControls();
  }
  on("undo",()=>travel(past,future));on("redo",()=>travel(future,past));
  function research(start){
    pause();stopSpin();
    openResearch({book,view,lesson,id:selected(),side:current(),t,name,saveText,surface,saved:settings,results,reference,
      annotate(line){
        const notes=$("notes"),value=[notes.value,line].filter(Boolean).join("\n\n");
        if(value.length>notes.maxLength)return false;
        notes.value=value;return true;
      },
      accept(result,field,id,side,display,custom){
        if(result)change(()=>{book=result;if(custom)lesson="custom";});
        Object.assign(view,{field,selected:id,side,display});
        probeSide=side==="a"?"a":"b";initialize();
        if(!result)probe(id);
        section("lab");
        if(result)notify(t("可撤销并返回原现场。","Undo returns to the original project."));
      }
    },start);
  }
  on("research",()=>research("watch"));
  on("drivers",()=>research("cause"));
  on("assign",()=>research("brush"));
  const draft=()=>T.recipe(now().beta);
  const starters=()=>Object.fromEntries(T.variables.map(k=>[k,name(k)]));
  const panel=show=>{$("panel").hidden=!show;press("panel-btn",show);};
  function section(next){
    tab=next;
    for(const id of ["lab","code","art","work"]){$(id).hidden=tab!==id;press("tab-"+id,tab===id);}
    panel(true);$("scroll").scrollTop=0;
    if(tab==="lab")schedule();
  }
  function playbackLabels(){
    text("run",timer===null?t("▶ 运行","▶ Run"):t("Ⅱ 暂停","Ⅱ Pause"));
    text("spin",rotating===null?t("自动旋转","Rotate"):t("停止旋转","Stop rotation"));
    press("run",timer!==null);press("spin",rotating!==null);
  }
  function pause(){
    cancelRead();
    if(timer!==null)clearTimeout(timer);
    timer=null;playbackLabels();
  }
  function stopSpin(){
    if(rotating!==null)cancelAnimationFrame(rotating);
    rotating=null;playbackLabels();
  }
  function knob(parent,id,caption,max,step,value,print,update){
    const row=document.createElement("label"),range=document.createElement("input"),out=document.createElement("output");
    row.className="knob";range.id=id;range.type="range";range.min=0;range.max=max;range.step=step;range.value=value;
    out.textContent=print(value);range.oninput=()=>{out.textContent=print(range.valueAsNumber);};
    range.onchange=()=>update(range.valueAsNumber);
    row.append(caption,range,out);$(parent).append(row);
  }
  function changeRecipe(r){
    pause();
    try{
      change(()=>T.edit(book,{type:"recipe",value:r}));
      refresh();
      return true;
    }catch(e){failure(e);refresh();return false;}
  }
  function knobs(){
    $("knobs").replaceChildren();
    for(const k of T.keys){
      knob("knobs","param-"+k,name(k),1,.01,now().beta.knobs[k],
        x=>k==="wind"?(x===.5?t("静","Calm"):(x<.5?"←":"→")+Math.round(Math.abs(2*x-1)*100)):Math.round(x*100)+"%",
        x=>{const r=draft();r.knobs[k]=x;changeRecipe(r);});
    }
    $("intensity").replaceChildren();
    knob("intensity","amount",t("赋值","Set to"),1,.01,amount,pct,x=>amount=x);
  }
  let amount=.9,curveDraft=false;
  function viewControls(){
    $("theme").value=view.theme;$("grid-color").value=view.gridColor;
    $("swatches").replaceChildren();
    const labels=t(["深水","浅水","草地","树冠","暖光"],["Deep water","Shallows","Meadow","Canopy","Glow"]);
    view.colors.forEach((color,index)=>{
      const el=document.createElement("input");el.type="color";el.value=color;
      el.setAttribute("aria-label",labels[index]);el.title=labels[index];
      el.oninput=()=>{view.colors[index]=el.value;view.theme="custom";$("theme").value="custom";updateMode();};
      $("swatches").append(el);
    });
    $("view-options").replaceChildren();
    for(const [k,caption,max,step] of [["relief",t("地势","Relief"),1,.01],["pitch",t("倾角","Tilt"),1.35,.01],["gridWidth",t("网格线宽","Grid width"),4,.05]]){
      knob("view-options",k,caption,max,step,view[k],v=>v.toFixed(2),v=>{view[k]=v;schedule();});
      if(k==="pitch"&&book.space.kind==="sphere"){$(k).min=-1.35;$(k).value=view.pitch;}
      $(k).addEventListener("input",()=>{view[k]=$(k).valueAsNumber;schedule();});
    }
    $("slice").hidden=book.space.layers===1;
    opts("slice",Array.from({length:book.space.layers+1},(_,i)=>i-1),k=>k<0?t("全部层","All layers"):t("第 ","Layer ")+(k+1)+t(" 层",""),view.slice);
    if(!curveDraft)$("curve").value=view.curve;
  }
  function labels(){
    document.documentElement.lang=t("zh-CN","en");
    document.title="OCC · "+t("生态演化","Living worlds");
    const href=t("","?lang=en");
    $("home").href="index.html"+href+"#demo";$("editor").href="editor.html"+href;
    for(const k of ["life","world"])$(k).href=k+"-lab.html?mode=demo"+t("","&lang=en");
    const captions={
      research:["研究台","Investigate"],drivers:["单步收支","Drivers"],assign:["空间赋值","Paint fields"],
      "agent-title":["个体追踪","Track an animal"],"agent-show":["找个体","Locate"],release:["在观察格放置 A、B 两只个体","Place in both at probe"],
      "locate-id":["定位","Find"],peak:["本案最高","Peak"],"peak-diff":["最大差异","Max gap"],
      "title-name":["生态演化","Living worlds"],"toolbar-save":["保存现场","Save"],"toolbar-load":["打开","Open"],lang:["English","简体中文"],help:["指南","Guide"],focus:["专注","Focus"],publish:["作品 ↗","Share ↗"],
      "brief-tag":["课堂探究问题","CLASSROOM QUESTION"],
      orbit:["旋转","Orbit"],pan:["平移","Pan"],paint:["画笔","Paint"],"panel-btn":["面板","Panel"],"exit-focus":["退出","Exit"],branch:["新分支","Fork"],swap:["交换分支","Swap"],reset:["最早一轮","First"],
      "tab-lab":["实验","Lab"],"tab-code":["规则","Rules"],"tab-art":["画面","View"],"tab-work":["作品","Share"],
      fork:["以 B 为起点","Fork from B"],back:["交换分支","Swap tracks"],climate:["环境与物种","Environment"],scope:["编辑 B","Edit B"],standard:["标准参数","Defaults"],sync:["复制 B 到 A","Copy B to A"],
      "space-title":["生成空间","New space"],"seed-label":["种子","Seed"],"size-label":["边长 / 分辨率","Size · 5–23"],dice:["随机种子","Shuffle seed"],"keep-text":["沿用 B 的参数和规则","Keep B settings and rules"],generate:["生成","Generate"],"undo-new":["返回上一作品","Previous world"],
      "program-title":["自定义下一轮 · B","Next round · B"],graph:["规则图","Graph"],trial:["试算","Preview"],apply:["应用到 B","Apply to B"],revert:["内置规则","Built-in"],"use-example":["填入示例","Insert"],
      "bundle-title":["可复用组件","Reusable kit"],"kit-save":["导出组件","Save kit"],"kit-load":["导入组件","Load kit"],
      "view-title":["视角与配色","Camera and palette"],"reset-view":["视角复位","Recenter"],"line-label":["网格颜色","Grid"],"curve-title":["色标函数","Color mapping"],"curve-graph":["规则图","Graph"],"curve-apply":["应用色标","Apply colors"],"curve-reset":["线性","Linear"],
      "curve-note":["x 为当前图层的数值。生态图景和邻接图以植被值取色，着色只改变画面。","x is the mapped value. Landscape and graph use plant cover. Colors affect the view only."],
      "art-title":["图景","Artwork"],png:["高清 PNG","Save PNG"],"work-title":["作品与记录","Project"],save:["保存现场","Save project"],load:["载入现场","Open project"],
      "save-help":["现场保留双案、分支和最近 96 轮。展页可离线播放，并附完整现场。","Projects keep both sides, an alternate branch and 96 frames. Exhibits include a replay and the project."],
      showcase:["导出展页","Exhibit HTML"],image:["高清 PNG","Save PNG"],methods:["实验方法","Methods"],links:["其他工具","More tools"],world:["世界生成","World growth"],life:["生命游戏","Life"],editor:["图文编辑","Editor"],close:["关闭","Close"],
      "bridge-title":["跨台互通 · 宇宙着色器台","Cross-Lab Bridge · Universe"],
      "bridge-desc":["将当前 B 案的水分、温度、植被与海拔打包为 occ-bridge-1，一键送入 WebGL2 / 测地二十面体球面 / 3D 体素宇宙实验台。",
        "Send B's water, heat, grass and height via occ-bridge-1 to the WebGL2 / geodesic sphere / 3D voxel Universe lab."],
      "to-universe":["送入宇宙台 ↗","Send to Universe ↗"],
      "bridge-save":["导出 .bridge.json","Export .bridge.json"]
    };
    for(const [k,words] of Object.entries(captions))text(k,t(...words));
    growthLabels();
    displayLabels();
    const hints={undo:["撤销实验改动 · Ctrl+Z","Undo edit · Ctrl+Z"],redo:["重做 · Ctrl+Y","Redo · Ctrl+Y"],tracked:["观察物种","Track species"],paths:["下载逐轮格号","Download individual tracks"],cell:["观察格编号","Cell ID"],cases:["实验案例","Scenario"],display:["显示模式","Display"],"field-select":["观察指标","Metric"],kind:["空间结构","Topology"],rate:["每秒目标轮数","Target rounds per second"],time:["时间轴","Timeline"],target:["更新字段","Target field"],formula:["下一轮表达式","Update expression"],examples:["示例公式","Formula examples"],theme:["配色方案","Palette"],slice:["空间层","Slice"],curve:["色标公式","Color formula"],radius:["画笔半径","Brush radius"],"brush-field":["画笔字段","Brush field"],"zoom-in":["放大","Zoom in"],"zoom-out":["缩小","Zoom out"],fit:["视角复位","Fit"],prev:["回看一轮","Previous"],next:["前进一步","Step"],jump:["推进 24 轮","Advance 24"],name:["作品名","Title"],notes:["预测、观察与解释","Predictions, observations and explanation"],a:["A 案","World A"],b:["B 案","World B"]};
    for(const [id,words] of Object.entries(hints)){
      const caption=t(...words);$(id).title=caption;$(id).setAttribute("aria-label",caption);
    }
    $("notes").placeholder=t(...hints.notes);
    opts("cases",Object.keys(cases),label,lesson);
    const customOption=$("cases").querySelector('option[value="custom"]');
    if(customOption)customOption.disabled=true;
    opts("display",["art","graph","heatmap","delta"]);
    opts("field-select",H.fields);opts("target",H.fields,name,$("target").value||"grass");
    opts("brush-field",H.fields,name,$("brush-field").value||"water");
    opts("radius",[0,1,2,3],k=>k?t("邻域 ","Radius ")+k:t("单格","Cell"));
    opts("tracked",["none","grazer","wolf"],k=>k==="none"?t("隐藏轨迹","Hide trail"):name(k),view.tracked);
    opts("kind",["square","hex","voronoi","sphere","volume"]);
    opts("theme",["lagoon","dusk","ink","custom"]);
    opts("rate",[1,2,4,8,16,32],v=>v+" / s",speed);
    opts("examples",examples.map((_,i)=>i),i=>t(examples[i][2],examples[i][3]));
    text("variables",t("env 是当前值，n 是邻格均值。坐标与各场取值为 0 至 1，t 为轮次，各字段同时更新。点击变量插入。","env is this value, n the neighbor mean and t the round. Coordinates and fields range from 0 to 1. All fields update together. Select a variable to insert it."));
    $("library").replaceChildren();
    for(const k of T.variables){
      const btn=document.createElement("button");btn.textContent=k;btn.title=name(k);
      btn.onclick=()=>{const f=$("formula");f.setRangeText(k,f.selectionStart,f.selectionEnd,"end");remember();f.focus();};
      $("library").append(btn);
    }
    $("probe-grid").replaceChildren();
    for(const k of H.fields){
      const btn=document.createElement("button");btn.dataset.key=k;
      btn.innerHTML="<span></span><b></b><i></i>";btn.firstChild.textContent=name(k);
      btn.onclick=()=>{view.field=k;view.display="heatmap";$("brush-field").value=k;updateMode();};
      $("probe-grid").append(btn);
    }
    guide();playbackLabels();
  }
  function guide(){
    $("guide-content").innerHTML=t(
      '<h2>生态演化实验</h2><h3>从一次预测开始</h3><p>选“雨季河谷”，A 保留标准条件，B 只提高降雨。先预测第 12 轮和第 48 轮哪一侧植被更多。点 +24 两次后拖动时间轴，核对两个时刻。曲线是各格等权均值。</p>'+
      '<h3>研究台</h3><p>用“自动观测”查找反转。点曲线选择一轮，回到地图。“单步收支”把变化分解到具体因素和邻格。“空间赋值”可用条件与公式改变一片区域。点“参数扫描”，再点“用三个种子复验”，比较各组终值。</p>'+
      '<p>“保存复验包”会保存起点、条件和数据。用“打开”载入，重新计算后核对数据。Ctrl+Z 撤销实验改动，Ctrl+Y 重做。</p>'+
      '<h3>观察与干预</h3><p>拖动旋转，滚轮缩放。点格子读取 9 个值，点侧栏字段查看分布。差异图按 |B − A| 取色。画笔只写 B 案，半径按邻接步数计算。立体空间的不同层可以相互影响。房屋表示适居区域，动物图形表示局部密度。</p>'+
      '<h3>改变规则</h3><p>在“规则”中选择要更新的量。env 是本格当前值，n 是这一量在邻格中的均值。例如 <code>env + 0.3 * (n - env)</code> 会让相邻格逐渐接近。试算不推进时间，应用后从下一轮生效。其他量继续使用各自规则。色标函数只影响图像。</p>'+
      '<h3>分支与保存</h3><p>“以 B 为起点”会把当前 B 复制给 A，另存原轨迹。回看时直接修改 B 也会保留原轨迹，A 继续用原条件。可交换最近两条轨迹，每条保留 96 帧。再次分支会替换备用轨迹。长期保留请导出现场。重新生成空间前可保存作品。</p>'+
      '<h3>模型的尺度</h3><p>这里的数值是 0 到 1 的相对量，一轮是一次同步计算。水分适宜度为 max(0, 1 − 2 × |水分 − 0.47|)。用它解释降雨实验，再换一组种子检验。此模型用于研究假设。</p>'+
      '<p>空格运行或暂停　← → 逐轮查看　F 专注　Esc 退出专注</p>',
      '<h2>Living worlds</h2><h3>Predict</h3><p>Open Rain valley. Only rain differs. Which side will have more vegetation after 12 and 48 rounds? Advance by 24 twice, then scrub. Curves use equal weight for every cell.</p>'+
      '<h3>Investigate</h3><p>Observe a reversal, select a round on the chart and continue from there. Drivers explains the next step. Paint fields applies a formula to selected cells. Try a Sweep with three seeds, then open an individual comparison.</p>'+
      '<p>Save study includes the starting state, settings and measurements. Open it and repeat the run to compare every row. Ctrl+Z undoes an edit, Ctrl+Y redoes it.</p>'+
      '<h3>Probe and intervene</h3><p>Drag to orbit and scroll to zoom. Select a cell to inspect nine values. Select a metric to map it. Difference shows |B − A|. The brush edits B along graph edges, including vertical neighbors. Buildings suggest suitable habitat and animals indicate local density.</p>'+
      '<h3>Program</h3><p>Choose a field under Rules. env is its current value and n its neighbor mean. Try <code>env + 0.3 * (n - env)</code> to smooth local differences. Preview leaves the clock unchanged. Apply to replace this field’s next update. Color mapping only affects the image.</p>'+
      '<h3>Compare</h3><p>Fork from B makes A a copy of B and retains the old track. Editing in the past also keeps the previous track, with A continuing as before. Each track retains 96 frames. Forking again replaces the alternate track. Save a project to keep it.</p>'+
      '<h3>Scale</h3><p>Fields range from 0 to 1 and update together. Water suitability is max(0, 1 − 2 × |water − 0.47|). Explain the rain experiment, then test another seed. This is a model for exploring hypotheses.</p>'+
      '<p>Space runs or pauses. Arrows step through time. F enters focus. Esc leaves focus.</p>');
  }
  let pending=false;
  function schedule(){
    if(pending)return;
    pending=true;requestAnimationFrame(()=>{pending=false;render();});
  }
  function draw(ctx,w,h,frame,side,design=view){
    const k=design.field,mode=design.display==="heatmap"?k:design.display;
    const delta=mode==="delta"?frame.a[k].map((v,i)=>Math.abs(v-frame.b[k][i])):[];
    const result=P.draw(ctx,w,h,book.space,frame[side],{...design,mode,delta,curve:S.curve(design.curve)});
    if(design.tracked!=="none"){
      const {frames}=book.track,key=design.tracked,agents=side==="a"?"animalsA":"animalsB";
      const end=frame.a.tick-frames[0].a.tick,index=new Map(result.map(v=>[v.id,v]));
      ctx.save();ctx.beginPath();
      let prev=-1;
      for(let i=Math.max(0,end-20);i<=end;i++){
        const id=frames[i][agents][key],at=index.get(id);
        if(!at){prev=-1;continue;}
        if(i>0&&(frames[i].changes.some(c=>c.type==="release"&&c.species===key||c.type==="sync"&&side==="a")))prev=-1;
        if(prev===id)continue;
        if(prev<0)ctx.moveTo(at.x,at.y);
        else ctx.lineTo(at.x,at.y);
        prev=id;
      }
      const color=side==="a"?"#ffcf75":"#8dfff5";
      ctx.strokeStyle="#11253f";ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
      const here=index.get(frame[agents][key]);
      if(here){
        ctx.beginPath();ctx.arc(here.x,here.y,7,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
        ctx.strokeStyle="#14253b";ctx.stroke();
        ctx.beginPath();ctx.arc(here.x,here.y,11,0,2*Math.PI);ctx.strokeStyle=color;ctx.stroke();
      }
      ctx.restore();
    }
    return result;
  }
  function surface(canvas,fn){
    const {width:w,height:h}=canvas.getBoundingClientRect();
    if(w<1||h<1)return [];
    const scale=Math.min(2,devicePixelRatio);
    const width=Math.round(w*scale),height=Math.round(h*scale);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const ctx=canvas.getContext("2d");
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
    return fn(ctx,w,h);
  }
  function extractBioSlice(state,field,bins){
    const {kind,cells,layers}=book.space,row=state[field];
    const targetLayer=kind==="volume"?(view.slice>=0?view.slice:Math.floor(layers/2)):0;
    const acc=new Float64Array(bins),cnt=new Uint16Array(bins);
    for(let i=0;i<cells.length;i++){
      const c=cells[i];
      if(kind==="volume"&&c.layer!==targetLayer)continue;
      if(kind==="sphere"){
        if(Math.abs(c.y-.5)>.20)continue;
        const b=Math.max(0,Math.min(bins-1,Math.floor((Math.atan2(c.x-.5,c.z-.5)/(Math.PI*2)+.5)*bins)));
        acc[b]+=row[i];cnt[b]++;
      }else{
        if(Math.abs(c.y-.5)>.14)continue;
        const b=Math.max(0,Math.min(bins-1,Math.floor(c.x*bins)));
        acc[b]+=row[i];cnt[b]++;
      }
    }
    const out=new Float32Array(bins);
    for(let b=0;b<bins;b++){
      if(cnt[b]>0)out[b]=acc[b]/cnt[b];
      else{
        let found=0;
        for(let d=1;d<bins;d++){
          if(b-d>=0&&cnt[b-d]>0){found=acc[b-d]/cnt[b-d];break;}
          if(b+d<bins&&cnt[b+d]>0){found=acc[b+d]/cnt[b+d];break;}
        }
        out[b]=found;
      }
    }
    return out;
  }
  function renderBioKymo(){
    const cv=$("kymo");if(!cv)return;
    const ctx=cv.getContext("2d");if(!ctx)return;
    const {frames,cursor}=book.track,field=view.field,len=frames.length;
    const W=cv.width,H=cv.height,bins=book.space.kind==="sphere"?48:Math.min(48,book.space.size*2);
    const palette=view.theme==="custom"?view.colors:P.palette(view.theme);
    const diffPalette=["#0b1d2e","#246b82","#6ef0d2","#ffd187","#ff5e57"];
    const curveFn=S.curve(view.curve);
    const slices=[];
    for(let i=0;i<len;i++){
      const f=frames[i];
      if(kymoSide==="a")slices.push(extractBioSlice(f.a,field,bins));
      else if(kymoSide==="b")slices.push(extractBioSlice(f.b,field,bins));
      else{
        const sa=extractBioSlice(f.a,field,bins),sb=extractBioSlice(f.b,field,bins);
        const df=new Float32Array(bins);
        for(let k=0;k<bins;k++)df[k]=Math.min(1,Math.abs(sb[k]-sa[k])*2.5);
        slices.push(df);
      }
    }
    const useDiff=kymoSide==="d",img=ctx.createImageData(W,H);
    const parseHex=hex=>[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
    const lut=Array.from({length:129},(_,i)=>parseHex(P.ramp(useDiff?diffPalette:palette,i/128)));
    for(let y=0;y<H;y++){
      const fi=len>1?Math.min(len-1,Math.floor(y*len/H)):0,line=slices[fi];
      for(let x=0;x<W;x++){
        const si=Math.min(bins-1,Math.floor(x*bins/W));
        const raw=line[si],v=useDiff?raw:clamp(curveFn(raw),0,1);
        const rgb=lut[Math.min(128,Math.max(0,Math.round(v*128)))],o=(y*W+x)*4;
        img.data[o]=rgb[0];img.data[o+1]=rgb[1];img.data[o+2]=rgb[2];img.data[o+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
    const cy=len>1?Math.round((cursor+.5)*H/len):Math.round(H/2);
    ctx.strokeStyle="#f4fbff";ctx.lineWidth=1.4;ctx.setLineDash([4,3]);
    ctx.beginPath();ctx.moveTo(0,cy);ctx.lineTo(W,cy);ctx.stroke();ctx.setLineDash([]);
    text("kymo-label",book.space.kind==="sphere"?t("赤道时空剖面 · 点击跳转","Equatorial kymograph · click"):t("中轴时空剖面 · 点击跳转","Midline kymograph · click"));
  }
  function plot(ctx,w,h){
    const {frames,cursor}=book.track,field=view.field;
    const series=["a","b"].map(s=>frames.map(f=>S.mean(f[s][field])));
    const lo=Math.max(0,Math.min(...series.flat())-.012),hi=Math.min(1,Math.max(...series.flat())+.012);
    const x=i=>4+i*(w-8)/Math.max(1,frames.length-1),y=v=>4+(h-8)*(hi-v)/(hi-lo);
    ctx.lineWidth=1;ctx.strokeStyle="#304b59";
    for(const y0 of [4,h/2,h-4]){ctx.beginPath();ctx.moveTo(0,y0);ctx.lineTo(w,y0);ctx.stroke();}
    ctx.strokeStyle="#859eaa";ctx.beginPath();ctx.moveTo(x(cursor),0);ctx.lineTo(x(cursor),h);ctx.stroke();
    ctx.lineWidth=1.9;
    series.forEach((data,i)=>{
      ctx.strokeStyle=ctx.fillStyle=i?"#82e9c8":"#ffca85";
      ctx.beginPath();data.forEach((v,j)=>ctx.lineTo(x(j),y(v)));ctx.stroke();
      ctx.beginPath();ctx.arc(x(cursor),y(data[cursor]),3,0,2*Math.PI);ctx.fill();
    });
  }
  function render(){
    const f=now(),key=view.field,{space,track}=book;
    for(const s of ["a","b"]){
      if($("scene-"+s).hidden)continue;
      let frame=f;
      if(s==="b"&&tool==="paint"&&drag?.ids.size){
        const field=$("brush-field").value,row=f.b[field].slice();
        for(const i of drag.ids)row[i]=amount;
        frame={...f,b:{...f.b,[field]:row}};
      }
      hits[s]=surface($(s),(ctx,w,h)=>draw(ctx,w,h,frame,s));
      text("caption-"+s,s.toUpperCase()+"　"+name(key)+"  "+pct(S.mean(f[s][key])));
    }
    const a=S.mean(f.a[key]),b=S.mean(f.b[key]);
    const tracked=view.tracked;
    $("release").disabled=$("agent-show").disabled=tracked==="none";
    text("agent-info",tracked==="none"?t("个体沿邻接边选择落点，轨迹不改变群落密度。","Tracked individuals move between neighbors without changing population densities."):
      "A #"+f.animalsA[tracked]+"　B #"+f.animalsB[tracked]+t("　最近 20 步","　Last 20 steps"));
    text("metric",name(key)+t(" · 均值"," · mean"));
    text("trend",t("逐格等权","Equal cells"));
    text("value-a","A　"+pct(a));text("value-b","B　"+pct(b));
    const difference=(b-a)*100;
    text("diff","Δ "+(difference>0?"+":"")+(difference&&Math.abs(difference)<.005?difference.toExponential(1):difference.toFixed(2))+t(" 个百分点"," pp"));
    if(tab==="lab"&&!$("panel").hidden){surface($("spark"),plot);renderBioKymo();}
    const id=selected(),cell=space.cells[id],s=current();
    if(document.activeElement!==$("cell"))$("cell").value=id;
    text("site",t("观察格 ","Cell ")+s.toUpperCase()+" · #"+id);
    text("probe","("+[cell.x,cell.y,cell.z].map(v=>v.toFixed(2)).join(", ")+")");
    for(const btn of $("probe-grid").children){
      const v=f[s][btn.dataset.key][id];
      btn.children[1].textContent=pct(v);btn.lastChild.style.width=100*v+"%";
      btn.toggleAttribute("data-current",btn.dataset.key===key);
    }
    text("neighbors",cell.neighbors.length+t(" 个邻格  ·  "," neighbors  ·  ")+name(key)+t("均值 "," mean ")+pct(S.mean(cell.neighbors.map(i=>f[s][key][i]))));
    const start=track.frames[0].a.tick,last=track.frames.at(-1).a.tick;
    text("clock","t "+f.a.tick);text("first",start);text("last",last);
    $("time").max=track.frames.length-1;$("time").value=track.cursor;$("prev").disabled=!track.cursor;
    $("swap").disabled=$("back").disabled=!book.other;
    text("origin",name(space.kind)+"　·　"+space.cells.length+t(" 格"," cells")+"　/　"+space.seed);
    text("evidence","t "+f.a.tick+"　·　"+name(key)+"　A "+pct(a)+"　B "+pct(b));
  }
  function updateMode(){
    $("display").value=view.display;$("field-select").value=view.field;
    for(const s of ["a","b"]){
      $("scene-"+s).hidden=view.side!==s&&view.side!=="both";press("side-"+s,view.side===s);
    }
    press("both",view.side==="both");$("stage").toggleAttribute("data-split",view.side==="both");
    const heat=["heatmap","delta"].includes(view.display);
    text("scale-title",heat?(view.display==="delta"?"|B − A| · ":"")+name(view.field)+"　0":
       view.display==="graph"?t("邻接图 · 植被","Graph · Plants"):t("拖动旋转 · 点格观察","Drag to orbit · Select a cell"));
    $("bar").hidden=!heat;
    if(heat){
      const f=S.curve(view.curve);
      const palette=view.theme==="custom"?view.colors:P.palette(view.theme);
      $("bar").style.background="linear-gradient(to right,"+
        Array.from({length:33},(_,i)=>P.ramp(palette,f(i/32))).join(",")+")";
    }
    text("scale-end",heat?"1":"");schedule();
  }
  function refresh(){
    knobs();updateMode();
    growthFeedback();
    const active=Object.keys(now().beta.rules);
    text("active",active.length?t("已编程　","Programmed　")+active.map(name).join(" · "):t("使用内置模型。组件保存 B 的参数、各场公式和配色。","Built-in model. A kit contains B parameters, rules and colors."));
    $("undo-new").disabled=!previous;
    const task=cases[lesson];
    text("question",t(task[2],task[3]));text("inquiry",t(task[4],task[5]));
    text("brief-q",t(task[2],task[3]));text("brief-hint",t(task[4],task[5]));
    if(ready&&tab==="code")formulaInfo();
  }
  function formulaInfo(){
    const key=$("target").value,rule=now().beta.rules[key];
    text("reading",(rule?t("当前公式　","Active　")+rule:t("当前使用内置模型。","Using the built-in model.")));
  }
  function readRule(){
    const key=$("target").value;
    $("formula").value=drafts.get(key)??now().beta.rules[key]??examples.find(item=>item[0]===key)?.[1]??"env";
    formulaInfo();
  }
  function setTool(next){
    tool=next;$("stage").dataset.tool=tool;
    for(const k of ["orbit","pan","paint"])press(k,tool===k);
    $("brush").hidden=tool!=="paint";
    if(tool==="paint"){
      pause();stopSpin();section("lab");view.side="b";view.display="heatmap";
      view.field=$("brush-field").value;updateMode();
      $("scroll").scrollTop=$("site").offsetTop-$("scroll").offsetTop-24;
    }
  }
  const bridgeReceipts=new WeakMap();
  function showBridgeReceipt(){
    const receipt=bridgeReceipts.get(book.space);
    let box=$("bridge-receipt");
    if(!receipt){if(box)box.hidden=true;return;}
    if(!box){
      box=document.createElement("p");box.id="bridge-receipt";
      box.style.whiteSpace="pre-line";$("bridge-desc").after(box);
    }
    const {envelope:env,audit}=receipt;
    const source=UniverseBridge.sourceNames(env,en);
    const sample=env.originalMeans?" → "+audit.sampleCount:"";
    const lines=[
      `${env.from} ${audit.sourceTopology} (${audit.sourceCount}${sample}) → ${audit.targetTopology} (${audit.targetCount})`,
      t("导入时的归一化均值变化 Δμ，目标减来源。","Normalized Δμ on import, target minus source.")
    ];
    if(env.originalMeans)lines.push(t("原均值由源台提供，括号为抽样漂移 / 投影漂移。","Source-reported means. Parentheses show sampling / projection drift."));
    const targets=[name("water"),name("heat"),t("植被密度","Plant density"),name("height")];
    targets.forEach((field,i)=>lines.push(source[i]+" → "+field+" "+UniverseBridge.driftText(env,i,audit.targetMeans[i],en)));
    box.textContent=lines.join("\n");box.hidden=false;
  }
  function importBridge(input,initial=false){
    const {book:next,audit,envelope}=UniverseBridge.toBiosphere(input,{mode:"idw"});
    const nextView=S.initial(next.space,"grass");
    const title=t("跨台导入","Bridge import")+" · "+envelope.from;
    bridgeReceipts.set(next.space,{audit,envelope});
    if(initial){
      book=next;view=nextView;lesson="custom";$("name").value=title;
    }else activate({book:next,view:nextView,lesson:"custom",name:title});
    notify(t("已创建新的生态实验。请在“作品”核对通道与均值变化。","New ecology experiment. See Share for channel mappings and mean changes."));
  }
  function initialize(){
    showBridgeReceipt();
    const trial=growthRuns.get(book.track.frames[12]);
    $("growth-inquiry").open=Boolean(trial||growthStart===book.track.frames[0]);
    if(trial)for(const [key,value] of Object.entries(trial))$("growth-"+key).value=value;
    else $("growth-predict").value="";
    $("tracked").value=view.tracked;
    $("cell").max=book.space.cells.length-1;
    $("kind").value=book.space.kind;$("size").value=book.space.size;$("seed").value=book.space.seed;
    $("cases").value=lesson;$("target").value=view.field;
    $("brush-field").value=view.field==="grass"?"water":view.field;
    $("name").placeholder=label(lesson);
    setTool("orbit");viewControls();readRule();refresh();render();
  }
  function activate(data){
    pause();stopSpin();
    const before=snapshot();
    previous={book,view,lesson,name:$("name").value,note:$("notes").value};
    results={};reference=null;
    pushUndo(before);drafts.clear();settings.clear();curveDraft=false;probeSide="b";
    ({book,view,lesson}=data);$("name").value=data.name??label(lesson);$("notes").value=data.note??"";
    initialize();section("lab");
  }
  function preset(k){
    if(k==="custom"){
      $("cases").value=lesson;section("lab");$("scroll").scrollTop=$("scroll").scrollHeight;return;
    }
    const next=S.create(k);
    const v=S.initial(next.space,S.presets[k].field);
    if(k==="spill")v.display="heatmap";
    activate({book:next,view:v,lesson:k});
    notify(t("已切换案例，可按撤销返回上一现场。","Scenario switched. Undo returns to the previous world."));
  }
  $("cases").onchange=()=>preset($("cases").value);
  on("undo-new",()=>{if(previous)activate(previous);});
  const growthRules={
    min:["短板 · 取较小值","Smaller value","min(water, light)"],
    sqrt:["几何平均","Geometric mean","sqrt(water * light)"],
    mean:["互补 · 取平均值","Arithmetic mean","(water + light) / 2"],
    max:["取较大值","Larger value","max(water, light)"],
    custom:["自己写","Write your own","0.75 * water + 0.25 * light"]
  };
  const growthMaps={split:["三带 · 水光 1:9、5:5、9:1","Bands · 1:9, 5:5, 9:1"],even:["全图 · 水光 5:5","All cells · 5:5"]};
  const predictions={"":["先选一个","Predict…"],a:["A 更高","A higher"],b:["B 更高","B higher"],tie:["相同","Equal"]};
  const growthRuns=new WeakMap();
  let growthStart;
  function growthLabels(){
    text("growth-question",t("光照能弥补缺水吗？","Can light make up for low water?"));
    text("growth-plan",t("同一张 9 × 9 地图，植被从 20% 起步。每格水光之和为 1，保持不变。A 取两者的平均值，B 由你定。","Same 9 × 9 map, 20% initial cover. Water and light stay fixed and sum to 1 in each cell. A averages them. You set B."));
    text("growth-map-label",t("水与光","Water / light"));
    text("growth-rule-label",t("B 的规则","Rule B"));
    text("growth-model",t("用 water 和 light 写资源值（0 到 1）。每轮植被增加量为植被 × 空地 × 资源值 × 0.6，再扣去原植被的 12%。","Use water and light to score resources from 0 to 1. Each round adds 0.6 × cover × empty space × score and removes 12% of prior cover."));
    text("growth-guess",t("第 12 轮植被均值","Mean cover at t=12"));
    text("growth-run",t("新建对照 · 跑 12 轮","New 12-round trial"));
    text("growth-edit",t("改完整公式","Edit formula"));
    $("growth-mix").setAttribute("aria-label",t("B 的资源表达式","B resource expression"));
    for(const [key,options,initial] of [["rule",growthRules,"min"],["map",growthMaps,"split"],["predict",predictions,""]]){
      const id="growth-"+key;
      opts(id,Object.keys(options),k=>t(...options[k]),$(id).value||initial);
    }
    if(!ready)$("growth-mix").value=growthRules.min[2];
  }
  function growthProject(map,mix){
    const space=WorldSpace.make("square",9,39);
    const makeRule=source=>{
      const r=T.standard();
      r.rules={water:"water",light:"light",grass:"grass + 0.6 * grass * (1 - grass) * ("+source+") - 0.12 * grass"};
      return r;
    };
    const next=T.make(space,makeRule(growthRules.mean[2]));
    const bands=map==="split"?[[.1,.9],[.5,.5],[.9,.1]]:[[.5,.5]];
    const score=occCoordinates.field(mix,["water","light"]);
    for(const [water,light] of bands){
      const v=score({water,light});
      if(!Number.isFinite(v)||v<0||v>1)throw new RangeError("Resource score");
    }
    for(const key of ["grass","water","light"]){
      const b=space.cells.map(({id,x})=>{
        const [water,light]=bands[Math.floor(bands.length*x)];
        return [id,key==="grass"?.2:key==="water"?water:light];
      });
      T.edit(next,{type:"patch",key,a:[],b});
    }
    T.edit(next,{type:"sync"});
    T.edit(next,{type:"recipe",value:makeRule(mix)});
    const v=Object.assign(S.initial(space),{display:"heatmap",side:"both",yaw:0,pitch:0,gridWidth:.7,selected:37});
    return {book:next,view:v,lesson:"custom",name:t("水光与植被","Water, light and cover")};
  }
  function growthReport(frame,trial){
    const a=S.mean(frame.a.grass),b=S.mean(frame.b.grass);
    return t("预测 · ","Prediction · ")+t(...predictions[trial.predict])+
      "\nt 12　A "+pct(a)+"　B "+pct(b)+"\nB − A　"+((b-a)*100).toFixed(2)+t(" 个百分点"," pp");
  }
  function growthFeedback(){
    const frame=book.track.frames[12],trial=growthRuns.get(frame);
    const match=trial&&Object.entries(trial).every(([k,v])=>$("growth-"+k).value===v);
    $("growth-run").disabled=!$("growth-predict").value;
    $("growth-edit").hidden=$("growth-compare").hidden=!match;
    text("growth-result",match?growthReport(frame,trial):"");
    if(match)text("growth-compare",trial.map==="split"?
      t("比较第 12 轮的边带和中带。改成全图 5:5，再猜一次，差距会怎样变？","Compare the outer and middle bands. Predict again with 5:5 everywhere. What happens to the gap?"):
      t("换回三带，水光总量不变。哪一带最能区分这两种规则？","Switch back to bands with the same totals. Which band best distinguishes the rules?"));
  }
  function repredict(){$("growth-predict").value="";growthFeedback();}
  $("growth-rule").onchange=()=>{
    $("growth-mix").value=growthRules[$("growth-rule").value][2];repredict();
  };
  $("growth-mix").oninput=()=>{$("growth-rule").value="custom";repredict();};
  $("growth-map").onchange=repredict;
  $("growth-predict").onchange=growthFeedback;
  on("growth-run",()=>{
    const trial=Object.fromEntries(["map","rule","mix","predict"].map(k=>[k,$("growth-"+k).value]));
    if(!trial.predict)return;
    try{
      const data=growthProject(trial.map,trial.mix);
      for(let i=0;i<12;i++)T.step(data.book);
      const frame=T.now(data.book);
      growthRuns.set(frame,trial);
      data.note=[t(...growthMaps[trial.map]),"A = "+growthRules.mean[2],"B = "+trial.mix,growthReport(frame,trial)].join("\n");
      activate(data);
    }catch(e){
      text("growth-result",e instanceof RangeError?t("请让每个格子的资源值都在 0 到 1 之间。","Each cell needs a score from 0 to 1."):failure(e));
    }
  });
  on("growth-edit",()=>{
    pause();stopSpin();
    if(simpleOn){simpleOn=false;applyDisplayPrefs();displayLabels();}
    $("target").value="grass";readRule();section("code");
  });
  on("dice",()=>{$("seed").value=Math.floor(Math.random()*1000000);});
  on("generate",()=>{
    try{
      const space=WorldSpace.make($("kind").value,$("size").valueAsNumber,$("seed").valueAsNumber);
      const next=T.make(space,$("keep").checked?draft():undefined);
      if($("keep").checked)T.evolve(space,T.now(next).b,T.now(next).beta);
      const v=S.initial(space,view.field);
      if($("keep").checked)Object.assign(v,S.style(view));
      activate({book:next,view:v,lesson:"custom"});
    }catch(e){failure(e);}
  });
  function fit(){
    const d=S.initial(book.space);
    const {pitch,yaw,panX,panY,zoom,relief}=d;
    Object.assign(view,{pitch,yaw,panX,panY,zoom,relief});viewControls();schedule();
  }
  function probe(id){
    if(!Number.isInteger(id)||id<0||id>=book.space.cells.length){
      notify(t("请输入有效格号。","Enter a valid cell ID."),true);return;
    }
    const cell=book.space.cells[id];
    view.selected=id;
    if(book.space.kind==="sphere"){
      view.yaw=-Math.atan2(cell.x-.5,cell.z-.5);
      view.pitch=clamp(Math.asin(clamp(2*cell.y-1,-1,1)),-1.35,1.35);
    }
    if(book.space.kind==="volume")view.slice=cell.layer;
    view.panX=view.panY=0;view.zoom=1;
    viewControls();schedule();
  }
  $("tracked").onchange=()=>{view.tracked=$("tracked").value;schedule();};
  on("agent-show",()=>{pause();stopSpin();probe(now()[current()==="a"?"animalsA":"animalsB"][view.tracked]);});
  on("paths",()=>saveText("animal-tracks.csv",S.positions(book),"text/csv"));
  on("release",()=>{
    pause();
    try{
      change(()=>T.edit(book,{type:"release",id:selected(),species:view.tracked}));view.side="both";updateMode();
      notify(t("个体已放到观察格。","Both individuals start at the probe."));
    }catch(e){failure(e);}
  });
  on("locate-id",()=>probe($("cell").valueAsNumber));
  $("cell").onkeydown=e=>{if(e.key==="Enter")$("locate-id").click();};
  for(const button of ["peak","peak-diff"])on(button,()=>{
    pause();stopSpin();
    const f=now(),k=view.field;
    const data=button==="peak"?f[current()][k]:f.a[k].map((v,i)=>Math.abs(v-f.b[k][i]));
    probe(data.indexOf(Math.max(...data)));
  });
  function zoom(factor){view.zoom=clamp(view.zoom*factor,.35,5);schedule();}
  on("zoom-in",()=>zoom(1.23));on("zoom-out",()=>zoom(1/1.23));on("fit",fit);on("reset-view",fit);
  function seek(i){
    pause();T.seek(book,i);refresh();readRule();
  }
  function advance(n=1){
    if(growthStart===now()&&tab==="lab"&&$("growth-inquiry").open){
      pause();panel(true);
      notify(t("先预测，再点“新建对照”。收起问题可自由运行。","Predict first, then select New 12-round trial. Close the question for free play."));
      return false;
    }
    try{
      const before=now().beta;
      for(let i=0;i<n;i++)T.step(book);
      $("prev").disabled=!book.track.cursor;
      if(before!==now().beta){refresh();readRule();}
      schedule();
      return true;
    }catch(e){pause();failure(e);refresh();return false;}
  }
  function run(){
    cancelRead();
    if(timer!==null){pause();return;}
    if(tool==="paint")setTool("orbit");
    const loop=()=>{if(advance())timer=setTimeout(loop,1000/speed);};
    timer=setTimeout(loop,0);playbackLabels();
  }
  on("run",run);on("prev",()=>seek(Math.max(0,book.track.cursor-1)));
  on("next",()=>{pause();advance();});on("jump",()=>{pause();advance(24);});
  on("reset",()=>seek(0));
  $("time").oninput=()=>seek($("time").valueAsNumber);
  $("spark").onclick=e=>seek(Math.round(clamp((e.offsetX-4)/Math.max(1,$("spark").clientWidth-8),0,1)*(book.track.frames.length-1)));
  for(const [id,val] of [["kymo-b","b"],["kymo-a","a"],["kymo-d","d"]])on(id,()=>{
    kymoSide=val;press("kymo-b",val==="b");press("kymo-a",val==="a");press("kymo-d",val==="d");renderBioKymo();
  });
  $("kymo").onclick=e=>{
    const len=book.track.frames.length;if(len<=1)return;
    const rect=$("kymo").getBoundingClientRect();
    seek(Math.min(len-1,Math.floor(clamp((e.clientY-rect.top)/Math.max(1,rect.height),0,1)*len)));
  };
  $("rate").onchange=()=>speed=Number($("rate").value);
  function fork(){
    pause();try{change(()=>T.branch(book));view.side="both";refresh();notify(t("新分支从当前 B 出发。","Forked from the current B."));}
    catch(e){failure(e);}
  }
  function swap(){
    pause();if(!book.other)return;
    change(()=>T.swap(book));readRule();refresh();
  }
  on("branch",fork);on("fork",fork);on("swap",swap);on("back",swap);
  on("sync",()=>{pause();try{change(()=>T.edit(book,{type:"sync"}));refresh();}catch(e){failure(e);}});
  on("standard",()=>{if(changeRecipe(T.standard()))readRule();});
  for(const k of ["lab","code","art","work"])on("tab-"+k,()=>section(k));
  on("panel-btn",()=>panel($("panel").hidden));
  for(const k of ["orbit","pan","paint"])on(k,()=>setTool(tool===k?"orbit":k));
  for(const side of ["a","b","both"])on(side==="both"?side:"side-"+side,()=>{
    if(side!=="b"&&tool==="paint")setTool("orbit");
    if(side!=="both")probeSide=side;
    view.side=side;updateMode();
  });
  $("display").onchange=()=>{view.display=$("display").value;updateMode();};
  $("field-select").onchange=()=>{view.field=$("field-select").value;$("brush-field").value=view.field;updateMode();};
  $("brush-field").onchange=()=>{view.field=$("brush-field").value;view.display="heatmap";updateMode();};
  $("theme").onchange=()=>{
    view.theme=$("theme").value;
    if(view.theme!=="custom")view.colors=P.palette(view.theme);
    viewControls();updateMode();
  };
  $("grid-color").oninput=()=>{view.gridColor=$("grid-color").value;schedule();};
  $("slice").onchange=()=>{view.slice=Number($("slice").value);schedule();};
  on("spin",()=>{
    if(rotating!==null){stopSpin();return;}
    let last=performance.now();
    const turn=time=>{
      view.yaw=(view.yaw+.00024*Math.min(100,time-last))%(2*Math.PI);last=time;
      schedule();rotating=requestAnimationFrame(turn);
    };
    rotating=requestAnimationFrame(turn);playbackLabels();
  });
  for(const side of ["a","b"]){
    const canvas=$(side);
    function locate(e){
      const rect=canvas.getBoundingClientRect();
      return P.pick(hits[side],e.clientX-rect.x,e.clientY-rect.y);
    }
    function mark(e){
      const id=locate(e);
      if(id<0)return;
      view.selected=id;
      for(const j of T.area(book.space,id,Number($("radius").value)))drag.ids.add(j);
    }
    canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0014));};
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      stopSpin();
      drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,panX:view.panX,panY:view.panY,ids:new Set(),moved:false};
      canvas.setPointerCapture(e.pointerId);
      if(tool==="paint"&&side==="b")mark(e);
    };
    canvas.onpointermove=e=>{
      if(drag?.pointer!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)<3&&!drag.moved)return;
      drag.moved=true;
      if(tool==="paint"){if(side==="b")mark(e);}
      else if(tool==="pan"||e.shiftKey){
        view.panX=clamp(drag.panX+dx/canvas.clientWidth,-3,3);view.panY=clamp(drag.panY+dy/canvas.clientHeight,-3,3);
      }else{
        view.yaw=(drag.yaw+dx*.009)%(Math.PI*2);
        view.pitch=clamp(drag.pitch+dy*.007,book.space.kind==="sphere"?-1.35:0,1.35);$("pitch").value=view.pitch;$("pitch").oninput();
      }
      schedule();
    };
    canvas.onpointercancel=()=>{drag=null;schedule();};
    canvas.onpointerup=e=>{
      if(drag?.pointer!==e.pointerId)return;
      if(tool==="paint"&&drag.ids.size){
        try{change(()=>T.edit(book,{type:"paint",key:$("brush-field").value,value:amount,ids:[...drag.ids]}));refresh();}
        catch(err){failure(err);}
      }else if(!drag.moved){
        probeSide=side;view.selected=locate(e);
        if(tab==="code")formulaInfo();
      }
      drag=null;schedule();
    };
  }
  function preview(source){
    const k=$("target").value,id=selected(),r=draft();
    r.rules[k]=source;
    const f=now();
    const state=T.evolve(book.space,f.b,T.recipe(r));
    return "t "+state.tick+"　#"+id+"　"+fmt(f.b[k][id])+" → "+fmt(state[k][id])+
      t("　全图均值 ","　Mean ")+fmt(S.mean(state[k]));
  }
  const remember=()=>drafts.set($("target").value,$("formula").value);
  $("formula").oninput=remember;
  $("curve").oninput=()=>{curveDraft=true;};
  $("target").onchange=readRule;
  on("use-example",()=>{
    const [k,source]=examples[Number($("examples").value)];
    $("target").value=k;$("formula").value=source;remember();formulaInfo();
  });
  on("trial",()=>{
    pause();
    try{text("reading",preview($("formula").value));}catch(e){text("reading",failure(e));}
  });
  on("apply",()=>{
    const k=$("target").value,r=draft();
    r.rules[k]=$("formula").value;
    if(changeRecipe(r)){
      drafts.delete(k);view.field=k;if(view.side==="a")view.side="b";updateMode();
      notify(t("B 案从下一轮使用新规则。","B uses the new rule from the next step."));
    }
  });
  on("revert",()=>{
    const r=draft();delete r.rules[$("target").value];
    if(changeRecipe(r)){drafts.delete($("target").value);readRule();}
  });
  on("graph",()=>{
    pause();stopSpin();
    const key=$("target").value,id=selected(),f=now();
    occRuleGraph.open({kind:"biosphere",source:$("formula").value,english:en,
      title:name(key)+" · B · #"+id,variables:starters(),output:name(key),
      cell:T.sample(book.space,f.b,f.beta,key,id),resolve:v=>clamp(v,0,1),preview,
      commit(source){$("formula").value=source;remember();text("reading",t("已写入草稿。试算后应用。","Draft updated. Preview and apply."));}
    });
  });
  on("curve-graph",()=>{
    pause();stopSpin();
    occRuleGraph.open({kind:"ink",source:$("curve").value,english:en,title:t("色标","Color scale"),
      variables:{x:t("输入值","Value")},output:t("色标位置","Color position"),cell:{x:.5},
      resolve:v=>clamp(v,0,1),
      preview(source){const f=S.curve(source);return [0,.25,.5,.75,1].map(x=>x+" → "+fmt(f(x))).join("　");},
      commit(source){$("curve").value=source;curveDraft=true;}
    });
  });
  on("curve-apply",()=>{
    try{S.curve($("curve").value);view.curve=$("curve").value;curveDraft=false;updateMode();notify(t("已更新配色。","Color mapping updated."));}
    catch(e){failure(e);}
  });
  on("curve-reset",()=>{curveDraft=false;view.curve=$("curve").value="x";updateMode();});
  function output(blob,name){
    experimentLog.download(blob,"occ-"+name);
  }
  function saveText(name,data,type="application/json"){
    output(new Blob([data],{type:type+";charset=utf-8"}),name);
  }
  window.occSession={capture:()=>structuredClone(project()),restore:data=>activate(S.restore(structuredClone(data)))};
  const maxFileSize=24000000;
  function save(){
    try{
      const blob=new Blob([JSON.stringify(project())],{type:"application/json;charset=utf-8"});
      if(blob.size<=maxFileSize){output(blob,"living-"+lesson+"-"+now().b.tick+".json");return;}
      if(!confirm(t("完整现场超过 24 MB。是否另存当前轮的 A、B 和作品记录？此文件不含历史或备用分支。",
        "The project exceeds 24 MB. Save only the current A/B state and notes? This file omits history and the alternate branch.")))return;
      const copy=S.project(S.snapshot(book),view,$("name").value,$("notes").value,lesson);
      saveText("snapshot-"+now().b.tick+".json",JSON.stringify(copy));
    }catch(e){failure(e);}
  }
  on("save",save);on("toolbar-save",save);
  on("kit-save",()=>saveText("habitat-kit.json",JSON.stringify(S.kit(book,view),null,2)));
  on("bridge-save",()=>{
    pause();stopSpin();
    const env=UniverseBridge.exportBiosphere(book,"b");
    saveText("bridge-"+lesson+"-"+now().b.tick+".bridge.json",JSON.stringify(env,null,2));
    notify(t("已导出桥接信封 .bridge.json。","Exported .bridge.json envelope."));
  });
  on("to-universe",()=>{
    pause();stopSpin();
    const env=UniverseBridge.exportBiosphere(book,"b");
    if(UniverseBridge.stash(env,"universe")){
      location.href="universe.html?from=biosphere"+(en?"&lang=en":"")+"#bridge";
    }else{
      saveText("bridge-"+lesson+"-"+now().b.tick+".bridge.json",JSON.stringify(env,null,2));
      notify(t("本地缓存不可用，已改为导出 .bridge.json。","Storage restricted; exported .bridge.json instead."));
    }
  });
  let loadKind="project";
  function requestFile(kind){
    cancelRead();loadKind=kind;$("file").click();
  }
  on("load",()=>requestFile("project"));on("toolbar-load",()=>requestFile("project"));on("kit-load",()=>requestFile("kit"));
  function loadStudy(data){
    const pack=WorldWatch.unpack(data);
    const {study}=pack,{mode,options:o}=study;
    const values={"r-field":o.field,"r-metric":o.metric,"r-cell":o.cell,"r-steps":o.steps};
    if(mode==="watch")Object.assign(values,{"r-event":o.until,"r-threshold":o.threshold});
    else Object.assign(values,{"r-x":o.x.key,"r-xs":o.x.values.join(", "),"r-y":o.y?.key||"",
      "r-ys":o.y?o.y.values.join(", "):"","r-seeds":o.seeds.join(", ")});
    activate({...pack,name:t("复验记录","Study"),lesson:"custom"});
    settings.set(mode,values);reference=pack;research(mode);
  }
  async function readFile(file,kind){
    if(!file)return;
    const request=pendingRead={};
    let raw;
    try{
      if(file.size>maxFileSize)throw new RangeError("Size");
      raw=await file.text();
    }catch(e){
      if(request===pendingRead){cancelRead();failure(e);}
      return;
    }
    if(request!==pendingRead)return;
    cancelRead();
    try{
      const data=JSON.parse(raw);
      if(data.version==="occ-bridge-1"){importBridge(data);return;}
      if(data.version==="occ-study-1"){loadStudy(data);return;}
      if(kind==="kit"||data.version==="occ-habitat-kit-1"){
        change(()=>{view=S.applyKit(book,view,data);});pause();stopSpin();readRule();viewControls();refresh();
        notify(t("B 已载入组件。","Kit applied to B."));
      }else{
        restoreSetup(data);
        notify(t("已恢复实验现场。","Project restored."));
      }
    }catch(e){failure(e);}
  }
  $("file").onchange=()=>{const file=$("file").files[0];$("file").value="";readFile(file,loadKind);loadKind="project";};
  $("app").ondragover=e=>e.preventDefault();
  $("app").ondrop=e=>{e.preventDefault();readFile(e.dataTransfer.files[0],"auto");};
  function image(frame,w,h,both){
    const canvas=document.createElement("canvas");
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext("2d"),sides=both?["a","b"]:[current()],width=w/sides.length;
    sides.forEach((s,i)=>{
      ctx.save();ctx.translate(i*width,0);
      ctx.beginPath();ctx.rect(0,0,width,h);ctx.clip();
      draw(ctx,width,h,frame,s,{...view,selected:-1,display:both&&view.display==="delta"?"heatmap":view.display});
      if(both){
        ctx.font="600 "+Math.round(width*.027)+"px system-ui";
        ctx.fillStyle=s==="a"?"#ffca85":"#83ebc7";ctx.fillText(s.toUpperCase()+"   "+pct(S.mean(frame[s][view.field])),width*.035,h*.073);
      }
      ctx.restore();
    });
    return canvas;
  }
  function png(){
    pause();stopSpin();
    image(now(),3840,view.side==="both"?1680:2400,view.side==="both").toBlob(blob=>{
      if(blob)output(blob,"world-"+lesson+"-"+now().b.tick+".png");else notify(t("未生成图像。","Image unavailable."),true);
    });
  }
  on("image",png);on("png",png);
  on("markdown",()=>saveText("world.md",WorldPublish.markdown(project(),en),"text/markdown"));
  on("csv",()=>saveText("world.csv",S.csv(book),"text/csv"));
  function report(){
    pause();stopSpin();
    $("printsheet").innerHTML=WorldPublish.report(project(),en,image(now(),2000,906,true).toDataURL("image/png"));
  }
  on("pdf",async()=>{
    report();await $("printsheet").querySelector("img").decode();window.print();
  });
  window.addEventListener("beforeprint",()=>{if(!$("printsheet").childNodes.length)report();});
  window.addEventListener("afterprint",()=>$("printsheet").replaceChildren());
  on("showcase",async()=>{
    pause();stopSpin();
    const data=project(),{frames,cursor}=book.track,field=view.field,shots=[];
    const end=frames.length-1;
    const positions=new Set([cursor,0,end]);
    // Keep the moments when the ranking changes, even between regular samples.
    let previousSign=0;
    for(let i=0;i<=end&&positions.size<11;i++){
      const f=frames[i],sign=Math.sign(S.mean(f.b[field])-S.mean(f.a[field]));
      if(sign&&previousSign&&sign!==previousSign){positions.add(i-1);positions.add(i);}
      if(sign)previousSign=sign;
    }
    for(let i=1;i<16;i++)positions.add(Math.round(i*end/16));
    $("app").inert=true;
    try{
      for(const i of [...positions].sort((a,b)=>a-b)){
        const f=frames[i];
        notify(t("正在生成展页 ","Rendering exhibit ")+(shots.length+1)+" / "+positions.size);
        await later();
        shots.push({tick:f.a.tick,a:S.mean(f.a[field]),b:S.mean(f.b[field]),image:image(f,1440,648,true).toDataURL("image/webp",.9)});
      }
      saveText("gallery-"+lesson+".html",WorldPublish.exhibit(data,en,shots),"text/html");
      notify(t("展页已生成。","Exhibit ready."));
    }catch(e){failure(e);}
    finally{$("app").inert=false;}
  });
  const readPref=k=>{try{return window.localStorage?.getItem(k)??null;}catch{return null;}};
  const writePref=(k,v)=>{try{window.localStorage?.setItem(k,v);}catch{}};
  const validTheme=v=>v==="auto"||v==="light"||v==="dark";
  let themePref=validTheme(query.get("theme"))?query.get("theme"):(validTheme(readPref("occ-theme"))?readPref("occ-theme"):"auto");
  let projectorOn=query.get("stage")==="large"?true:query.get("stage")==="normal"?false:readPref("occ-projector")==="on";
  let simpleOn=!query.get("panel")&&query.get("research")!=="1"&&readPref("occ-simple-biosphere")!=="off";
  const colorQuery=typeof window.matchMedia==="function"?window.matchMedia("(prefers-color-scheme: dark)"):null;
  function displayLabels(){
    text("simple-btn",simpleOn?t("完整研究","Full lab"):t("回精简课堂","Simple view"));
    text("stage-btn",projectorOn?t("退出大屏","Normal text"):t("大屏字号","Large text"));
    text("theme-btn",themePref==="light"?t("亮屏投影","Bright"):themePref==="dark"?t("暗光机房","Dark"):t("外观:自动","Theme: Auto"));
  }
  function applyDisplayPrefs(){
    const resolved=themePref==="light"||themePref==="dark"?themePref:(colorQuery?.matches?"dark":"light");
    const root=document.documentElement;
    if(root.dataset)root.dataset.theme=resolved;
    root.setAttribute?.("data-theme",resolved);
    root.classList?.toggle("occ-projector",projectorOn);
    root.classList?.toggle("occ-simple",simpleOn);
    $("simple-btn").setAttribute("aria-pressed",String(!simpleOn));
    $("stage-btn").setAttribute("aria-pressed",String(projectorOn));
    $("theme-btn").setAttribute("aria-pressed",String(themePref!=="auto"));
  }
  colorQuery?.addEventListener?.("change",()=>{if(themePref==="auto")applyDisplayPrefs();});
  function focus(){ $("app").toggleAttribute("data-focus");schedule(); }
  on("focus",focus);on("exit-focus",focus);
  on("simple-btn",()=>{simpleOn=!simpleOn;writePref("occ-simple-biosphere",simpleOn?"on":"off");applyDisplayPrefs();displayLabels();schedule();});
  on("stage-btn",()=>{projectorOn=!projectorOn;writePref("occ-projector",projectorOn?"on":"off");applyDisplayPrefs();displayLabels();schedule();});
  on("theme-btn",()=>{themePref=themePref==="auto"?"light":themePref==="light"?"dark":"auto";writePref("occ-theme",themePref);applyDisplayPrefs();displayLabels();});
  on("publish",()=>{pause();section("work");});
  on("lang",()=>{
    const wasDefault=$("name").value===label(lesson);
    en=!en;if(wasDefault)$("name").value=label(lesson);
    try{
      const url=new URL(location.href);
      if(en)url.searchParams.set("lang","en");else url.searchParams.delete("lang");
      history.replaceState(null,"",url);
    }catch{ /* File origins can restrict query updates. */ }
    labels();showBridgeReceipt();$("name").placeholder=label(lesson);
    viewControls();refresh();formulaInfo();render();
  });
  function help(){pause();stopSpin();$("guide").showModal();}
  on("help",help);on("methods",help);on("close",()=>$("guide").close());
  document.addEventListener("keydown",e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||$("app").inert||document.querySelector("dialog[open]"))return;
    if(e.ctrlKey||e.metaKey){
      if(e.target.closest("textarea,input:not([type=range]),[contenteditable]"))return;
      const k=e.key.toLowerCase();
      if(k==="z"||k==="y"){
        e.preventDefault();$(k==="y"||e.shiftKey?"redo":"undo").click();
      }
      return;
    }
    if(e.key==="Escape"&&$("app").hasAttribute("data-focus")){focus();return;}
    if(e.target.closest("input,textarea,select,a,summary,[contenteditable=true],[role=slider]")||e.key===" "&&e.target.closest("button"))return;
    if(e.key==="PageDown"||e.key==="PageUp"){
      e.preventDefault();
      if(e.repeat)return;
      $(e.key==="PageDown"?"next":"prev").click();
      return;
    }
    if(e.key===" ")run();
    else if(e.key==="ArrowRight")$("next").click();
    else if(e.key==="ArrowLeft")$("prev").click();
    else if(e.key.toLowerCase()==="f")focus();
    else return;
    e.preventDefault();
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden){pause();stopSpin();}});
  applyDisplayPrefs();
  labels();$("name").value=label(lesson);
  if(lesson==="spill")view.display="heatmap";
  if(query.get("inquiry")==="1"&&!location.hash&&!query.has("case")&&!query.has("panel")&&!query.has("view")){
    const start=growthProject("split",growthRules.min[2]);
    ({book,view,lesson}=start);view.field="water";$("name").value=start.name;
    growthStart=now();
  }
  if(location.hash==="#bridge"){
    const stashed=UniverseBridge.takeStashed("biosphere");
    if(stashed){
      try{importBridge(stashed,true);}catch(e){failure(e);}
    }
  }else if(location.hash.startsWith("#terrain=")){
    try{
      book=S.terrain(location.hash.slice(9));lesson="custom";view=S.initial(book.space,"height");
      const sources={life:t("生命游戏","Life"),ant:t("兰顿蚂蚁","Langton’s ant"),sierpinski:t("分形","Fractal")};
      const from=query.get("from"),field=query.get("field");
      if(Object.hasOwn(sources,from)&&["grass","height","water"].includes(field)){
        Object.assign(view,{field,display:"heatmap",yaw:0,pitch:0,relief:.65,gridWidth:.65});
        $("name").value=sources[from]+" · "+name(field);
        notify(t("图案已写入 A、B，生态从第 0 轮开始。","Pattern loaded on both sides. The new run starts at round 0."));
      }else{
        $("name").value=t("从地形到生态","From terrain to habitat");
        notify(t("已带入地形，两案从同一条件开始。","Terrain loaded into both worlds."));
      }
    }catch(e){failure(e);}
  }
  initialize();section("lab");ready=true;
  const observer=new ResizeObserver(schedule);
  for(const id of ["a","b","spark"])observer.observe($(id));
  if(query.get("view")==="graph"){view.display="graph";updateMode();}
  if(query.get("panel")==="rules")section("code");
  if(["watch","sweep","cause","brush"].includes(query.get("panel")))research(query.get("panel"));
})();

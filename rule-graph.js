"use strict";

const occGraphDraft=(()=>{
  /** @typedef {ReturnType<typeof occCoordinates.graph>} Graph */
  /** @typedef {Graph["nodes"][number]} Part */
  /** @typedef {{x:number,y:number}} Point */
  /** @typedef {{graph:Graph,positions:Record<number,Point>}} Draft */
  // A 511-character chain can contain 256 numbers, 255 comparisons and 254 conjunctions.
  const target=-1,limit=765;
  /** @param {Graph} graph @param {number} id */
  function part(graph,id){
    const node=graph.nodes.find(n=>n.id===id);
    if(!node)throw new TypeError("Unknown node");
    return node;
  }
  /** @param {Graph} graph @param {number} from @param {number} to @param {number} slot */
  function connect(graph,from,to,slot){
    const seen=new Set();
    /** @param {number} id */
    function visit(id){
      if(id===to)throw new Error("Cycle");
      if(seen.has(id))return;
      seen.add(id);
      for(const child of part(graph,id).args)if(child!==null)visit(child);
    }
    visit(from);
    if(to===target)graph.root=from;
    else{
      const node=part(graph,to);
      if(!Number.isInteger(slot)||slot<0||slot>=node.args.length)throw new TypeError("Invalid port");
      node.args[slot]=from;
    }
  }
  /** @param {Graph} graph */
  function layout(graph){
    const depth=new Map();
    /** @type {number[]} */
    const order=[];
    /** @param {number} id @returns {number} */
    function column(id){
      if(depth.has(id))return depth.get(id);
      const args=id===target?[graph.root]:part(graph,id).args;
      const level=1+Math.max(-1,...args.map(k=>k===null?-1:column(k)));
      depth.set(id,level);order.push(id);
      return level;
    }
    column(target);
    for(const {id} of graph.nodes)column(id);
    /** @type {Record<number,Point>} */
    const positions={};
    const columns=Array.from({length:Math.max(...depth.values())+1},()=>/** @type {number[]} */([]));
    // Keep short branches beside their consumer; shared inputs precede every use.
    const parent=new Map();
    for(const id of order.slice().reverse()){
      if(parent.has(id))depth.set(id,parent.get(id)-1);
      const args=id===target?[graph.root]:part(graph,id).args;
      for(const k of args)if(k!==null)parent.set(k,Math.min(parent.get(k)??Infinity,depth.get(id)));
    }
    for(const id of order)columns[depth.get(id)].push(id);
    const height=Math.max(...columns.map(c=>c.length));
    columns.forEach((col,i)=>col.forEach((id,j)=>{
      positions[id]={x:32+i*174,y:30+((height-col.length)/2+j)*105};
    }));
    return positions;
  }
  /** @param {Graph} graph @param {number} id */
  function remove(graph,id){
    if(id===graph.root||id===target)throw new Error("Keep output");
    graph.nodes=graph.nodes.filter(n=>n.id!==id);
    for(const n of graph.nodes)n.args=n.args.map(a=>a===id?null:a);
  }
  /** @param {string} source @param {string[]} variables @returns {Draft} */
  function parse(source,variables){
    const graph=occCoordinates.graph(source,variables);
    return {graph,positions:layout(graph)};
  }
  /** @param {Draft} draft @param {string[]} variables @param {string} kind */
  function serialize({graph,positions},variables,kind){
    const source=occCoordinates.formula(graph,variables);
    return JSON.stringify({version:"occ-rule-graph-1",kind,source,graph,positions});
  }
  /** @param {string} text @param {string[]} variables @param {string} kind @returns {Draft} */
  function restore(text,variables,kind){
    if(text.length>262144)throw new RangeError("Too large");
    const data=JSON.parse(text);
    if(data.version!=="occ-rule-graph-1"||data.kind!==kind||!Array.isArray(data.graph?.nodes)||
       !data.graph.nodes.length||data.graph.nodes.length>limit)throw new TypeError("Invalid graph");
    const {graph,positions}=/** @type {Draft} */(data);
    const ids=new Set(graph.nodes.map(n=>n.id));
    if(ids.size!==graph.nodes.length||!ids.has(graph.root)||!positions||Array.isArray(positions)||Object.keys(positions).length!==ids.size+1)throw new Error("Invalid graph");
    for(const n of graph.nodes){
      if(!Number.isSafeInteger(n.id)||n.id<0||n.id>1000000||typeof n.op!=="string"||!Array.isArray(n.args)||
         n.args.length!==occCoordinates.arity(n.op)||n.args.some(id=>id!==null&&!ids.has(id))||
         (n.op==="number"?!Number.isFinite(n.value)||Object.is(n.value,-0):n.value!==undefined)||
         (!n.args.length&&n.op!=="number"&&!variables.includes(n.op)))throw new Error("Invalid node");
    }
    for(const id of [...ids,target]){
      const p=positions[id];
      if(!p||![p.x,p.y].every(x=>Number.isFinite(x)&&x>=0&&x<=150000))throw new RangeError("Invalid position");
    }
    const done=new Set(),pending=new Set();
    /** @param {number} id */
    function check(id){
      if(done.has(id))return;
      if(pending.has(id))throw new Error("Cycle");
      pending.add(id);
      for(const k of part(graph,id).args)if(k!==null)check(k);
      pending.delete(id);done.add(id);
    }
    for(const id of ids)check(id);
    if(occCoordinates.formula(graph,variables)!==data.source)throw new Error("Inconsistent expression");
    return {graph:{nodes:graph.nodes.map(({id,op,args,value})=>
      op==="number"?{id,op,args,value}:{id,op,args}),root:graph.root},positions:Object.fromEntries(
        [...ids,target].map(id=>[id,{x:positions[id].x,y:positions[id].y}]))};
  }
  return {target,limit,part,parse,connect,layout,remove,serialize,restore};
})();
const occRuleGraph=(()=>{
  const D=occGraphDraft;
  const css=`
  #rg{font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif;color:#e4eef3;background:#142331;border:1px solid #395461;color-scheme:dark;
    border-radius:16px;padding:0;width:min(1260px,96vw);height:min(850px,93dvh);max-width:100vw;max-height:100dvh;box-shadow:0 25px 100px #0007}
  #rg::backdrop{background:#041019c9}
  #rg *{box-sizing:border-box}
  #rg[open]{display:flex;flex-direction:column}
  #rg :is(button,input,select){margin:0;font:inherit;padding:6px 10px;line-height:1.4;border:1px solid #395261;background:#203545;color:#e4eef3;min-height:33px;border-radius:7px;max-width:100%;width:auto}
  #rg button{font-size:13px;font-weight:550;white-space:nowrap;cursor:pointer}
  #rg :is(button,select):hover:not(:disabled){border-color:#72ccbe}
  #rg button:disabled{opacity:.45;cursor:default}
  #rg :focus-visible{outline:2px solid #9ef4dc;outline-offset:2px}
  #rg .rg-row{display:flex;flex-wrap:wrap;align-items:center;gap:7px}
  #rg .rg-grow{flex:1;min-width:0}
  #rg .rg-head{padding:12px 16px;border-bottom:1px solid #2d4554}
  #rg .rg-title{font-size:17px;font-weight:650;margin:0 auto 0 0;overflow-wrap:anywhere}
  #rg .rg-soft{color:#9eb9c6;font-size:12px}
  #rg .rg-title small{display:block;color:#79d4c5;font-size:12px;font-weight:500}
  #rg #rg-apply{background:#80dfc5;color:#0e2d2b;border-color:#80dfc5}
  #rg .rg-bar{padding:8px 15px;gap:6px;border-bottom:1px solid #2c4251}
  #rg .rg-bar select{width:min(175px,42vw);font-size:13px}
  #rg .rg-head,#rg .rg-bar,#rg .rg-foot{flex:none}
  #rg .rg-space{display:grid;grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(0,1fr) 254px;min-height:270px;flex:1}
  #rg-board{position:relative;overflow:auto;overscroll-behavior:contain;background:radial-gradient(circle,#243d50 1px,transparent 1.3px) 0 0/18px 18px,#0c1926;scrollbar-width:thin}
  #rg-bounds{position:relative;overflow:clip}
  #rg-surface{position:absolute;left:0;top:0;transform-origin:top left}
  #rg-wires{position:absolute;inset:0;overflow:visible;pointer-events:none}
  #rg .rg-node{position:absolute;width:127px;height:66px;border:1px solid #405969;border-radius:10px;
    --tone:#87dfc7;background:#172e3d;box-shadow:0 6px 15px #0003}
  #rg .rg-node:not([data-role=output])::after{content:attr(data-tag);position:absolute;right:9px;bottom:7px;font-size:11px;color:#a8bcc8;pointer-events:none}
  #rg .rg-node:not([data-role=output]) b{padding-right:23px}
  #rg .rg-node[data-role=op]{--tone:#adc3ff;background:#1c2e4b}
  #rg .rg-node[data-role=number]{--tone:#f3cb89;background:#352e2b}
  #rg .rg-node[data-role=output]{--tone:#ffd99d;background:#413528;border-color:#b28a5c}
  #rg .rg-node[data-selected]{border-color:var(--tone);box-shadow:0 0 0 3px color-mix(in srgb,var(--tone) 24%,transparent)}
  #rg .rg-node[data-unused]{border-style:dashed;opacity:.77}
  #rg .rg-face{background:transparent;border:0;border-radius:9px;display:block;cursor:grab;padding:6px 13px;touch-action:none;user-select:none;width:100%;height:100%;text-align:left}
  #rg .rg-face:active{cursor:grabbing}
  #rg .rg-face span{display:block;font-size:12px;font-weight:500;text-overflow:ellipsis;overflow:hidden;color:var(--tone)}
  #rg .rg-face b{display:block;font:600 17px/1.5 ui-monospace,Consolas,monospace;text-overflow:ellipsis;overflow:hidden;color:#f4fafc}
  #rg .rg-port{position:absolute;top:var(--y);height:30px;min-height:0;width:30px;padding:0;background:none;border:0;touch-action:none;cursor:crosshair;transform:translate(-50%,-50%);left:0;display:grid;place-items:center}
  #rg .rg-port[data-out]{left:100%}
  #rg .rg-port:after{content:"";width:10px;height:10px;border:2px solid var(--tone);border-radius:50%;background:#0c1926}
  #rg .rg-port[data-full]:after{background:var(--tone);box-shadow:inset 0 0 0 2px #142331}
  #rg .rg-port:hover:after,#rg .rg-port[data-armed]:after{box-shadow:0 0 0 5px #9ed2ff50;background:white}
  #rg .rg-side{border-left:1px solid #324a59;padding:13px;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain}
  #rg .rg-side h3{margin:0 0 8px;font-size:13px;color:#b8d0dd}
  #rg .rg-side label{display:flex;align-items:center;gap:7px;margin:5px 0;color:#d1e0e7;font-size:13px;overflow-wrap:anywhere}
  #rg .rg-side label>span{flex:1;min-width:45px}
  #rg .rg-side select{width:100%;min-width:0;font-size:13px;padding:6px}
  #rg .rg-side input{width:84px;min-width:45px;font:14px ui-monospace,Consolas,monospace}
  #rg .rg-side hr{border:0;border-top:1px solid #354956;margin:13px 0}
  #rg #rg-inspect{display:grid;gap:4px}
  #rg #rg-inspect label{margin:1px 0}
  #rg #rg-inspect .rg-row{margin-top:5px}
  #rg #rg-inspect button{flex:1}
  #rg .rg-side button{padding:5px 7px;font-size:12px}
  #rg #rg-code{font:14px ui-monospace,Consolas,monospace;color:#e8f4f0;min-width:80px;flex:1;background:#0d1c28}
  #rg .rg-foot{padding:12px 15px;background:#142632;border-top:1px solid #324a59}
  #rg #rg-message{display:block;font-size:13px;white-space:pre-wrap;color:#b9d6df;margin:7px 0 0;overflow-wrap:anywhere;max-height:86px;overflow:auto}
  #rg #rg-message[data-error]{color:#ffb688}
  #rg #rg-zoom{min-width:48px;text-align:center}
  #rg #rg-samples{display:grid;gap:2px}
  #rg #rg-samples label{margin:1px 0}
  #rg-visual{display:flex;gap:9px;color:#afc8d5;text-align:center;font-size:11px}
  #rg-visual canvas{position:static;cursor:default;touch-action:auto;display:block;width:64px;height:64px;margin-bottom:3px}
  #rg-visual:empty{display:none}
  #rg .rg-bottom{display:flex;align-items:center;gap:16px}
  #rg .rg-bottom:has(canvas){margin-top:8px}
  #rg #rg-file[hidden],#rg [hidden]{display:none!important}
  @media(max-height:600px){#rg[open]{display:block}#rg .rg-space{height:360px}#rg .rg-foot{position:sticky;bottom:0}}
  @media(max-width:800px){
    #rg{width:100vw;height:100dvh;border-radius:0;border:0}
    #rg .rg-head,#rg .rg-foot,#rg .rg-bar{padding:7px 10px}
    #rg .rg-space{display:flex;flex-direction:column;min-height:335px}
    #rg-board{min-height:220px;flex:1}
    #rg .rg-side{border-left:0;border-top:1px solid #324a59;padding:9px 12px;max-height:29dvh;min-height:112px}
    #rg #rg-samples{grid-template-columns:repeat(auto-fit,minmax(138px,1fr));gap:5px}
    #rg .rg-side input{width:67px}
    #rg .rg-title{font-size:15px;flex-basis:100%}
    #rg .rg-head{justify-content:space-between}
    #rg .rg-title small{display:inline-block;margin-right:10px}
    #rg .rg-bar .rg-grow{display:none}
    #rg .rg-row{gap:5px}
    #rg .rg-row button{padding:5px 7px;font-size:12px}
    #rg .rg-soft{font-size:11px}
    #rg #rg-message{max-height:62px}
    #rg .rg-bottom{gap:9px}
    #rg-visual canvas{width:49px;height:49px}
  }
  @media(max-width:800px) and (max-height:740px){
    #rg-board{min-height:148px}
    #rg .rg-space{min-height:260px}
  }`;
  const names={
    number:["常数","Constant"],neg:["取负","Negate"],pos:["正号","Positive"],"!":["非","Not"],
    "+":["相加","Add"],"-":["相减","Subtract"],"*":["相乘","Multiply"],"/":["相除","Divide"],"%":["取余","Remainder"],
    "^":["乘方","Power"],min:["较小值","Minimum"],max:["较大值","Maximum"],abs:["绝对值","Absolute"],sqrt:["平方根","Square root"],
    floor:["向下取整","Floor"],sin:["正弦","Sine"],cos:["余弦","Cosine"],"=":["等于","Equal"],"!=":["不等于","Not equal"],
    ">":["大于","Greater"],"<":["小于","Less"],">=":["大于等于","At least"],"<=":["小于等于","At most"],
    "&&":["且","And"],"||":["或","Or"]
  };
  function open(config){
    const {english,variables,title,output,preview,commit}=config;
    const t=(zh,en)=>english?en:zh;
    const allowed=Object.keys(variables),kind=config.kind??allowed.join("-");
    const doc=document,box=doc.createElement("dialog");
    box.id="rg";box.setAttribute("aria-labelledby","rg-title");
    box.innerHTML=`<style>${css}</style>
      <div class="rg-row rg-head">
        <h2 class="rg-title"><small>OCC　/　${t("规则图","RULE GRAPH")}</small><span id="rg-title"></span></h2>
        <button id="rg-import">${t("打开图","Open graph")}</button><input id="rg-file" type="file" accept=".json,application/json" hidden>
        <button id="rg-save">${t("保存图","Save graph")}</button>
        <button id="rg-close">${t("取消","Cancel")}</button>
        <button id="rg-apply">${t("写回表达式","Use expression")}</button>
      </div>
      <div class="rg-row rg-bar">
        <select id="rg-menu" aria-label="${t("添加节点类型","New node type")}"></select>
        <button id="rg-add">${t("＋ 节点","＋ Add")}</button>
        <button id="rg-undo">${t("撤销","Undo")}</button><button id="rg-redo">${t("重做","Redo")}</button>
        <div class="rg-grow"></div>
        <button id="rg-read">${t("逐点读数","Trace values")}</button>
        <button id="rg-layout">${t("整理","Arrange")}</button>
        <button id="rg-minus" aria-label="${t("缩小","Zoom out")}">−</button><span id="rg-zoom" class="rg-soft"></span>
        <button id="rg-plus" aria-label="${t("放大","Zoom in")}">＋</button>
        <button id="rg-fit">${t("全图","Fit")}</button>
      </div>
      <div class="rg-space">
        <div id="rg-board" tabindex="0" aria-label="${t("连线画布","Wiring canvas")}"><div id="rg-bounds"><div id="rg-surface">
          <svg id="rg-wires" aria-hidden="true"></svg></div></div></div>
        <div class="rg-side">
          <h3 id="rg-selection"></h3><div id="rg-inspect"></div>
          <hr><div class="rg-row between"><h3 class="rg-grow">${t("试算输入","Sample inputs")}</h3><button id="rg-reset">${t("还原","Restore")}</button></div>
          <div id="rg-samples"></div>
          <p class="rg-soft">${t("输入只用于观察节点值。试算使用实验台的当前条件。","Sample inputs affect node readings only. Preview uses the current experiment.")}</p>
        </div>
      </div>
      <div class="rg-foot"><div class="rg-row">
        <input id="rg-code" aria-label="${t("表达式","Expression")}" spellcheck="false" autocomplete="off">
        <button id="rg-parse">${t("按式绘图","Draw formula")}</button><button id="rg-preview">${t("试算","Preview")}</button>
      </div><div class="rg-bottom"><div id="rg-visual"></div><output id="rg-message" aria-live="polite"></output></div></div>`;
    doc.body.append(box);
    const get=id=>box.querySelector("#rg-"+id),board=get("board"),surface=get("surface"),wires=get("wires");
    const code=get("code"),menu=get("menu"),inspector=get("inspect"),status=get("message");
    get("title").textContent=title;
    const describe=op=>variables[op]?op+" · "+variables[op]:op==="number"?t(...names.number):op+"  "+t(...names[op]);
    const label=n=>"#"+(n.id+1)+"  "+describe(n.op)+(n.op==="number"?" "+n.value:"");
    const options=[...allowed,"number",...Object.keys(names).filter(op=>op!=="number")];
    for(const name of options)menu.add(new Option(describe(name),name));
    menu.value="number";
    const hint=t("从右端口连到左端口。可依次点选，也可拖动连线。虚线框内的节点未接入输出。","Connect a right port to a left port by tapping or dragging. Dashed nodes are outside the output.");
    const history=[],redo=[];
    let initial;
    try{initial=occCoordinates.formula(occCoordinates.graph(config.source,allowed),allowed);}
    catch{initial=null;}
    let draft,selected,cell={...config.cell},scale=1,dirty=false,pending=null,moving=null;
    let steps=[],cursor=0;
    function note(text,error=false){
      get("visual").replaceChildren();
      status.textContent=text;
      status.toggleAttribute("data-error",error);
    }
    const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
    const show=value=>value===undefined?"—":Number.isFinite(value)?String(Number(value.toPrecision(6))):t("未定义","Undefined");
    const parts=()=>[...draft.graph.nodes,{id:D.target,args:[draft.graph.root],op:"out"}];
    const node=id=>D.part(draft.graph,id);
    function snapshot(){return {draft:structuredClone(draft),selected};}
    function keep(before){
      history.push(before);
      if(history.length>50)history.shift();
      redo.length=0;
    }
    function replace(next,remember=true){
      if(remember)keep(snapshot());
      draft=next;selected=draft.graph.root;dirty=false;
      draw();fit();
    }
    function edit(action){
      if(dirty){note(t("表达式已修改，请先按式绘图。","Draw the edited formula first."),true);return;}
      const before=snapshot();
      try{action();keep(before);draw();}
      catch(error){
        draft=before.draft;selected=before.selected;draw();
        note(error.message==="Cycle"?t("该连线会构成循环，原连线已保留。","This would create a cycle. The previous wire is intact."):
          t("未能修改节点。","Unable to change node."),true);
      }
    }
    function travel(from,to){
      if(!from.length||dirty)return;
      to.push(snapshot());
      ({draft,selected}=from.pop());draw();
    }
    get("undo").onclick=()=>travel(history,redo);
    get("redo").onclick=()=>travel(redo,history);
    function measured(){
      const positions=Object.values(draft.positions);
      return [155+Math.max(...positions.map(p=>p.x)),97+Math.max(...positions.map(p=>p.y))];
    }
    function arrangeSize(){
      const [width,height]=measured(),bounds=get("bounds");
      const rect=board.getBoundingClientRect();
      const sw=Math.max(Math.floor(rect.width)-1,width*scale),sh=Math.max(Math.floor(rect.height)-1,height*scale);
      bounds.style.width=sw+"px";bounds.style.height=sh+"px";
      surface.style.width=wires.style.width=width+"px";
      surface.style.height=wires.style.height=height+"px";
      surface.style.transform="translate("+Math.max(0,(sw-width*scale)/2)+"px,"+Math.max(0,(sh-height*scale)/2)+"px) scale("+scale+")";
      get("zoom").textContent=Math.round(scale*100)+"%";
    }
    function fit(minimum=.62){
      const [w,h]=measured(),rect=board.getBoundingClientRect();
      scale=clamp(Math.min((rect.width-4)/w,(rect.height-4)/h),minimum,1.24);
      arrangeSize();board.scrollTo(0,0);
    }
    function zoom(factor){
      const old=scale;
      scale=clamp(scale*factor,.35,2);
      arrangeSize();
      board.scrollLeft=(board.scrollLeft+board.clientWidth/2)*scale/old-board.clientWidth/2;
      board.scrollTop=(board.scrollTop+board.clientHeight/2)*scale/old-board.clientHeight/2;
    }
    get("plus").onclick=()=>zoom(1.2);
    get("minus").onclick=()=>zoom(1/1.2);
    get("fit").onclick=()=>fit(.01);
    get("layout").onclick=()=>{edit(()=>draft.positions=D.layout(draft.graph));fit();};
    const opName=op=>op==="out"?output:describe(op);
    function values(){
      const graph=draft.graph;
      let source="",readings=new Map();
      try{
        source=occCoordinates.formula(graph,allowed);
        readings=occCoordinates.trace(graph,cell,allowed);
        const result=readings.get(graph.root);
        readings.set(D.target,config.resolve?config.resolve(result):result);
        if(Number.isFinite(readings.get(graph.root)))note(hint);
        else note(t("样本结果未定义。请检查除数和函数取值范围。","Undefined sample. Check divisors and function domains."),true);
      }catch(e){
        note(e.message==="Missing input"?t("输出缺少输入。请连接空端口，或更换输出。","Connect the missing inputs or change the output."):
          t("规则超出表达式限制，请缩短公式或减少嵌套。","Shorten the expression or reduce nesting."),true);
      }
      for(const n of parts()){
        const el=surface.querySelector('[data-id="'+n.id+'"]');
        const value=readings.get(n.id)??(n.op==="number"?n.value:allowed.includes(n.op)?Number(cell[n.op]):undefined);
        el.querySelector("b").textContent=show(value);
        el.toggleAttribute("data-unused",!!source&&!readings.has(n.id));
        el.querySelector(".rg-face").title=opName(n.op)+(value===undefined?"":" = "+value);
      }
      cursor=0;
      steps=Array.from(readings);
      get("read").disabled=dirty||!source;
      if(!dirty)code.value=initial===source?config.source:source;
      get("apply").disabled=get("preview").disabled=get("save").disabled=dirty||!source;
      get("undo").disabled=dirty||!history.length;
      get("redo").disabled=dirty||!redo.length;
    }
    function sample(){
      const samples=get("samples");samples.replaceChildren();
      for(const key of allowed){
        const row=doc.createElement("label"),span=doc.createElement("span"),input=doc.createElement("input");
        span.textContent=describe(key);
        input.id="rg-sample-"+key;input.type="number";input.step="any";input.value=Number(cell[key]);
        if(key==="alive"){input.min="0";input.max="1";input.step="1";}
        input.oninput=()=>{
          if(!input.value||!input.checkValidity())return;
          cell[key]=key==="alive"?!!input.valueAsNumber:input.valueAsNumber;
          values();
        };
        input.onchange=()=>{input.value=Number(cell[key]);};
        row.append(span,input);samples.append(row);
      }
    }
    get("reset").onclick=()=>{cell={...config.cell};sample();values();};
    function connect(from,to,slot){
      edit(()=>{D.connect(draft.graph,from,to,slot);selected=to===D.target?from:to;});
    }
    function inspect(id){
      selected=id;
      const end=id===D.target,n=end?null:node(id);
      for(const el of surface.querySelectorAll("[data-id]"))el.toggleAttribute("data-selected",Number(el.dataset.id)===id);
      get("selection").textContent=end?output:t("节点 ","Node ")+"#"+(id+1);
      inspector.replaceChildren();
      if(n){
        const type=menu.cloneNode(true);
        type.id="rg-type";type.setAttribute("aria-label",t("节点类型","Node type"));type.value=n.op;
        type.onchange=()=>edit(()=>{
          n.op=type.value;
          const old=n.args;
          n.args=Array.from({length:occCoordinates.arity(n.op)},(_,j)=>old[j]??null);
          if(n.op==="number")n.value=1;else delete n.value;
        });
        inspector.append(type);
        if(n.op==="number"){
          const row=doc.createElement("label"),input=doc.createElement("input");
          row.textContent=t("常数值","Value");row.className="rg-row";
          input.id="rg-value";input.type="number";input.step="any";input.value=n.value;
          input.onchange=()=>{
            if(!Number.isFinite(input.valueAsNumber)){input.value=n.value;return;}
            edit(()=>n.value=input.valueAsNumber||0);
          };
          input.onkeydown=e=>{if(e.key==="Enter")input.blur();};
          row.append(input);inspector.append(row);
        }
      }
      for(const [i,arg] of (end?[draft.graph.root]:n.args).entries()){
        const row=doc.createElement("label"),select=doc.createElement("select");
        row.textContent=end?t("输出","From"):"AB"[i];
        select.id="rg-arg-"+i;
        if(!end)select.add(new Option(t("断开","Disconnect"),""));
        for(const q of draft.graph.nodes)if(q.id!==id)select.add(new Option(label(q),q.id));
        select.value=arg??"";
        select.onchange=()=>select.value===""?edit(()=>n.args[i]=null):connect(Number(select.value),id,i);
        row.append(select);inspector.append(row);
      }
      if(end)return;
      const bar=doc.createElement("div");bar.className="rg-row";
      const set=doc.createElement("button"),del=doc.createElement("button");
      set.id="rg-root";set.textContent=t("设为输出","Use as output");
      del.id="rg-remove";del.textContent=t("删除","Delete");
      set.disabled=del.disabled=id===draft.graph.root;
      set.onclick=()=>connect(id,D.target,0);
      del.onclick=()=>edit(()=>{D.remove(draft.graph,id);delete draft.positions[id];selected=draft.graph.root;});
      bar.append(set,del);inspector.append(bar);
    }
    get("add").onclick=()=>{
      if(draft.graph.nodes.length>=D.limit){note(t("节点已达上限。","Node limit reached."),true);return;}
      edit(()=>{
        const op=menu.value,ids=new Set(draft.graph.nodes.map(n=>n.id));
        let id=0;
        while(ids.has(id))id++;
        const args=Array(occCoordinates.arity(op)).fill(null);
        if(args.length&&selected!==D.target)args[0]=selected;
        const q={id,op,args,...op==="number"&&{value:1}};
        const anchor=draft.positions[selected];
        const x=Math.min(anchor.x,98000),y=Math.min(anchor.y,50000);
        let top=y+91;
        while(Object.values(draft.positions).some(p=>Math.abs(p.x-x)<142&&Math.abs(p.y-top)<80))top+=91;
        draft.graph.nodes.push(q);draft.positions[id]={x,y:top};selected=id;
      });
      surface.querySelector('[data-id="'+selected+'"]').scrollIntoView({block:"nearest",inline:"nearest"});
    };
    const portY=(count,i)=>count===2?19+28*i:33;
    function wire(a,b,active){
      const path=doc.createElementNS("http://www.w3.org/2000/svg","path");
      const dx=Math.max(28,Math.abs(b.x-a.x)*.48);
      path.setAttribute("d","M"+a.x+" "+a.y+" C"+(a.x+dx)+" "+a.y+" "+(b.x-dx)+" "+b.y+" "+b.x+" "+b.y);
      path.setAttribute("stroke",active?"#ffe0a1":"#67c7be");
      path.setAttribute("stroke-width",active?"3":"2");
      path.setAttribute("fill","none");
      wires.append(path);
    }
    function tip(id){
      const p=draft.positions[id];
      return {x:p.x+127,y:p.y+33};
    }
    function lines(){
      wires.replaceChildren();
      for(const n of parts()){
        const point=draft.positions[n.id];
        for(const [i,from] of n.args.entries())if(from!==null){
          wire(tip(from),{x:point.x,y:point.y+portY(n.args.length,i)},from===selected||n.id===selected);
        }
      }
    }
    function choose(id){
      inspect(id);lines();
    }
    function arm(id){
      pending=pending===id?null:id;
      for(const port of surface.querySelectorAll("[data-out]"))port.toggleAttribute("data-armed",Number(port.dataset.out)===pending);
      note(pending===null?hint:t("已选输出，请点目标节点的左端口。","Output selected. Choose an input port."));
    }
    function release(){
      moving=null;pending=null;
      for(const port of surface.querySelectorAll("[data-armed]"))port.removeAttribute("data-armed");
    }
    function port(id,y,slot){
      const button=doc.createElement("button");
      button.className="rg-port";button.style.setProperty("--y",y+"px");
      const name=id===D.target?output:"#"+(id+1);
      if(slot===undefined){
        button.dataset.out=id;
        button.title=name+t(" 输出"," Output");
        button.onpointerdown=e=>{
          if(e.button!==0||!e.isPrimary)return;
          moving={pointer:e.pointerId,from:id,left:e.clientX,top:e.clientY};
          button.setPointerCapture(e.pointerId);
        };
        button.onpointermove=e=>{
          if(moving?.pointer!==e.pointerId||moving.from!==id)return;
          const rect=surface.getBoundingClientRect();
          lines();wire(tip(id),{x:(e.clientX-rect.left)/scale,y:(e.clientY-rect.top)/scale},true);
        };
        button.onpointerup=e=>{
          if(moving?.pointer!==e.pointerId)return;
          const hit=doc.elementFromPoint(e.clientX,e.clientY)?.closest("[data-slot]");
          moving=null;lines();
          if(hit)connect(id,Number(hit.dataset.to),Number(hit.dataset.slot));
          else arm(id);
        };
        button.onclick=e=>{if(!e.detail)arm(id);};
      }else{
        button.dataset.slot=slot;button.dataset.to=id;
        button.title=name+t(" 输入 "," Input ")+"AB"[slot];
        button.toggleAttribute("data-full",id===D.target||node(id).args[slot]!==null);
        button.onclick=()=>{
          if(pending!==null)connect(pending,id,slot);
          else{choose(id);get("arg-"+slot).focus();}
        };
      }
      button.setAttribute("aria-label",button.title);
      return button;
    }
    function place(el,p){
      el.style.left=p.x+"px";el.style.top=p.y+"px";
    }
    function draw(){
      release();
      surface.replaceChildren(wires);
      for(const {id,op,args} of parts()){
        const el=doc.createElement("div"),face=doc.createElement("button");
        el.className="rg-node";el.dataset.id=id;el.dataset.op=op;el.dataset.tag="#"+(id+1);
        el.dataset.role=id===D.target?"output":variables[op]?"input":op==="number"?"number":"op";
        place(el,draft.positions[id]);
        face.className="rg-face";face.innerHTML="<span></span><b></b>";
        face.querySelector("span").textContent=opName(op);
        face.setAttribute("aria-label",(id===D.target?"":"#"+(id+1)+" ")+opName(op));
        face.onpointerdown=e=>{
          if(e.button!==0||!e.isPrimary||dirty)return;
          choose(id);
          moving={pointer:e.pointerId,left:e.clientX,top:e.clientY,original:draft.positions[id],before:snapshot()};
          face.setPointerCapture(e.pointerId);
        };
        face.onpointermove=e=>{
          if(moving?.pointer!==e.pointerId)return;
          const {original,left,top}=moving;
          const x=clamp(Math.round(original.x+(e.clientX-left)/scale),18,150000);
          const y=clamp(Math.round(original.y+(e.clientY-top)/scale),12,150000);
          place(el,draft.positions[id]={x,y});lines();
        };
        face.onpointerup=e=>{
          if(moving?.pointer!==e.pointerId)return;
          const p=draft.positions[id];
          if(p.x!==moving.original.x||p.y!==moving.original.y){
            keep(moving.before);arrangeSize();values();
          }
          moving=null;
        };
        face.onclick=()=>choose(id);
        el.append(face);
        for(let i=0;i<args.length;i++)el.append(port(id,portY(args.length,i),i));
        if(id!==D.target)el.append(port(id,33));
        surface.append(el);
      }
      inspect(selected);values();lines();arrangeSize();
    }
    surface.onpointercancel=()=>{
      if(moving?.before)draft=moving.before.draft;
      draw();
    };
    function parse(){
      try{replace(D.parse(code.value,allowed));return true;}
      catch(e){
        const at=e.position??0;
        note(t("请检查表达式第 ","Check character ")+(at+1)+t(" 个字符。","."),true);
        code.focus();code.setSelectionRange(at,at+1);return false;
      }
    }
    code.oninput=()=>{
      dirty=true;values();note(t("按回车键更新节点。","Press Enter to rebuild the graph."));
    };
    code.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)parse();};
    get("parse").onclick=parse;
    get("read").onclick=()=>{
      const [id,value]=steps[cursor],n=id===D.target?{args:[draft.graph.root],op:"out"}:node(id);
      const seen=new Map(steps),args=n.args.map(k=>show(seen.get(k)));
      choose(id);
      surface.querySelector('[data-id="'+id+'"]').scrollIntoView({block:"nearest",inline:"nearest"});
      note((cursor+1)+" / "+steps.length+"　"+opName(n.op)+(args.length?"　("+args.join(", ")+")":"")+"　→　"+show(value));
      cursor=(cursor+1)%steps.length;
    };
    get("preview").hidden=!preview;
    get("preview").onclick=()=>{
      try{
        const visual=doc.createDocumentFragment();
        note(preview(code.value,visual));
        get("visual").append(visual);
      }
      catch{note(t("试算未完成，请检查输入值和规则的取值范围。","Preview failed. Check inputs and the rule domain."),true);}
    };
    get("save").onclick=()=>{
      const text=D.serialize(draft,allowed,kind);
      experimentLog.download(new Blob([text],{type:"application/json"}),"occ-"+kind+"-graph.json");
      note(t("图文件保留布局与备用节点。实验现场使用输出表达式。","Graph files include layout and spare nodes. Sessions use the output formula."));
    };
    get("import").onclick=()=>get("file").click();
    get("file").onchange=async e=>{
      const file=e.target.files[0];e.target.value="";
      if(!file)return;
      try{
        if(file.size>262144)throw new Error("Size");
        const next=D.restore(await file.text(),allowed,kind);
        if(box.open)replace(next);
      }catch{note(t("请载入本类规则图文件，检查节点与连线。","Open a matching graph file with valid nodes and wires."),true);}
    };
    get("apply").onclick=()=>{
      try{commit(code.value);box.close();}
      catch{note(t("写回失败，请检查当前模板与表达式。","Unable to write back. Check the template and expression."),true);}
    };
    get("close").onclick=()=>box.close();
    box.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==="Escape"&&pending!==null){e.preventDefault();arm(pending);}
      if(e.target.matches("input,select"))return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){
        e.preventDefault();get(e.shiftKey?"redo":"undo").click();
      }
      if(e.key==="Delete")get("remove")?.click();
    };
    const resizing=new ResizeObserver(()=>{
      if(!moving)arrangeSize();
    });
    box.onclose=()=>{resizing.disconnect();box.remove();};
    box.showModal();sample();
    try{replace(D.parse(config.source,allowed),false);}
    catch{
      replace(D.parse("0",allowed),false);
      dirty=true;code.value=config.source;values();parse();
    }
    resizing.observe(board);
  }
  return {open};
})();

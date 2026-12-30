"use strict";

function openResearch({book,view,lesson,id,side,t,name,saveText,accept,annotate,surface,saved,reference,results},start){
  const T=WorldTimeline,H=WorldHabitat,W=WorldSweep,V=WorldWatch,B=WorldBrush;
  const frame=T.now(book),space=book.space,dialog=document.getElementById("desk");
  const pages={watch:t("自动观测","Observe"),sweep:t("参数扫描","Sweep"),cause:t("单步收支","Drivers"),brush:t("空间赋值","Paint fields")};
  const pct=n=>+(n*100).toFixed(3)+"%";
  const delta=n=>(n>0?"+":"")+(n&&Math.abs(n)<.000005?(100*n).toExponential(2):+(100*n).toFixed(3));
  const pp=n=>delta(n)+t(" 个百分点"," pp");
  const metric={mean:t("全图均值","Mean"),max:t("全图最大值","Maximum"),cell:t("观察格","Cell")};
  function el(parent,tag,caption="",cls=""){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(caption!=="")e.textContent=caption;
    parent.append(e);
    return e;
  }
  const box=(p,cls)=>el(p,"div","",cls),row=p=>box(p,"row"),hint=(p,text)=>el(p,"small",text);
  function button(p,key,caption,action,cls=""){
    const b=el(p,"button",caption,cls);
    if(key)b.id="r-"+key;
    b.onclick=()=>{try{action();}catch(e){error(e);}};
    return b;
  }
  function control(p,key,title,tag){
    const label=el(p,"label",title);
    const node=el(label,tag);node.id="r-"+key;
    return node;
  }
  function select(p,key,title,options,value,format=k=>options[k]){
    const e=control(p,key,title,"select");
    for(const k of Array.isArray(options)?options:Object.keys(options))e.add(new Option(format(k),k));
    e.value=value;
    return e;
  }
  function input(p,key,title,value,min,max){
    const e=control(p,key,title,"input");
    e.type=min==null?"text":"number";
    if(min!=null){e.min=min;e.max=max;}
    e.value=value;
    return e;
  }
  function stats(p,items){
    const grid=box(p,"d-stats");
    for(const [label,value,color] of items){
      const cell=box(grid);hint(cell,label);
      const b=el(cell,"b",value);
      if(color){cell.style.borderColor=color;b.style.color=color;}
    }
  }
  function table(p,labels,cls=""){
    const wrapper=box(p,"d-table"),tab=el(wrapper,"table","",cls);
    const head=el(el(tab,"thead"),"tr");
    for(const k of labels)el(head,"th",k).scope="col";
    return el(tab,"tbody");
  }
  const amber="#ffcc87",mint="#86e7c8";
  dialog.replaceChildren();
  const head=box(dialog,"d-head"),top=row(head);
  el(top,"strong",t("研究台","Investigation")).id="desk-title";
  const tabs=row(top);
  box(top,"grow");
  hint(top,name(space.kind)+" · "+space.seed+" · t "+frame.a.tick);
  button(top,"close",t("关闭","Close"),()=>dialog.close());
  const grid=box(dialog,"d-grid"),controls=box(grid,"d-inputs"),out=box(grid,"d-output");
  const foot=box(dialog,"d-bottom row"),status=el(foot,"output","","grow");
  status.id="r-status";status.setAttribute("role","status");
  const progress=el(foot,"progress");
  let job=null;
  const pause=button(foot,"pause","",()=>{
    if(!job)return;
    if(job.handle===null)process(job);
    else{cancelAnimationFrame(job.handle);job.handle=null;}
    pause.textContent=job.handle===null?t("继续","Resume"):t("暂停","Pause");
  });
  const cancel=button(foot,"cancel",t("取消","Cancel"),()=>{
    finish();message(t("已取消，现场保留。","Cancelled. The project is unchanged."));
  });
  function message(s="",bad=false){
    status.textContent=s;status.classList.toggle("d-hint",bad);
  }
  function error(e){
    let s=t("请检查取值、范围或公式。","Check values, bounds and expressions.");
    if(Number.isInteger(e.position))s=t("检查表达式的第 ","Check character ")+(e.position+1)+t(" 个字符。","");
    else if(e.field)s=name(e.field)+" #"+e.id+t(" 的计算结果无效。"," has an invalid result.");
    else if(e.message==="Budget")s=t("计算量超过 600 万格次。请减少轮数、取值或种子。","Over 6 million cell steps. Reduce steps, values or seeds.");
    else if(e.message==="Duplicate parameter")s=t("两个轴请选择不同参数。","Choose different parameters for the two axes.");
    else if(/^(Mask|Formula) [ab] \d+$/.test(e.message)){
      const [part,side,cell]=e.message.split(" ");
      s=side.toUpperCase()+" #"+cell+" · "+(part==="Mask"?t("条件无效","Invalid mask"):t("赋值无效","Invalid value"));
    }
    message(s,true);
  }
  function finish(){
    if(job&&job.handle!==null)cancelAnimationFrame(job.handle);
    job=null;pause.hidden=cancel.hidden=progress.hidden=true;
    controls.inert=out.inert=tabs.inert=false;
  }
  function process(active){
    const handle=requestAnimationFrame(()=>{
      if(!dialog.open||active!==job||active.handle!==handle)return;
      try{
        const until=performance.now()+10;
        do{
          const result=active.iter.next();
          if(result.done){
            finish();message();active.complete(result.value);return;
          }
          progress.value=active.update(result.value);
        }while(performance.now()<until);
        message(t("推演中　","Running  ")+progress.value+" / "+progress.max);
        process(active);
      }catch(e){finish();error(e);}
    });
    active.handle=handle;
  }
  function run(iter,total,update,complete){
    finish();
    controls.inert=out.inert=tabs.inert=true;
    pause.hidden=cancel.hidden=progress.hidden=false;
    pause.textContent=t("暂停","Pause");
    progress.max=total||1;progress.value=0;
    job={iter,update,complete,handle:null};
    message(t("推演中…","Running…"));process(job);
  }
  function use(result,field,cell,target="both",display=view.display,custom=false){
    dialog.close();accept(result,field,cell,target,display,custom);
  }
  function actions(p,csv,describe){
    const buttons=row(p);
    button(buttons,"csv"+active,"CSV ↓",()=>saveText(active+".csv",csv(),"text/csv"));
    button(buttons,"note"+active,t("记入作品","Add to notes"),()=>{
      const ok=annotate(describe());
      message(ok?t("已附在作品记录中。","Added to project notes."):t("作品记录已满，请先整理。","Notes are full."),!ok);
    });
    return buttons;
  }
  function share(buttons,options,csv,description){
    const mode=active;
    button(buttons,"save-study",t("保存复验包","Save study"),()=>{
      const data=V.pack(book,view,{mode,options},csv());
      saveText(mode+".study.json",JSON.stringify(data));
    });
    if(reference?.study.mode===mode){
      const mismatch=V.compare(reference.csv,csv());
      message(mismatch?t("与载入记录的首处差异在 CSV 第 ","First difference from the loaded CSV at line ")+mismatch+t(" 行。",""):
        t("复验一致。逐行核对了全部 CSV 数据。","Verified. Every CSV line matches the loaded study."),!!mismatch);
    }else message(description);
  }
  function field(p=controls){
    return select(p,"field",t("指标","Field"),H.fields,view.field,name);
  }
  function cell(p=controls){
    return input(p,"cell",t("格号","Cell ID"),id,0,space.cells.length-1);
  }
  function measurements(limit,initial){
    const pair=row(controls),key=field(pair),mode=select(pair,"metric",t("统计量","Measure"),metric,"mean");
    const pair2=row(controls),steps=input(pair2,"steps",t("推演轮数","Steps"),initial,1,limit),probe=cell(pair2);
    mode.onchange=()=>{probe.parentElement.hidden=mode.value!=="cell";};
    mode.onchange();
    return ()=>({field:key.value,metric:mode.value,steps:steps.valueAsNumber,cell:mode.value==="cell"?probe.valueAsNumber:id});
  }
  const label=o=>name(o.field)+" · "+metric[o.metric]+(o.metric==="cell"?" #"+o.cell:"");
  const notes=o=>name(space.kind)+" "+space.size+" · "+label(o);
  const title=s=>el(out,"div",s,"d-title");
  function changed(){
    out.replaceChildren();message();
  }
  function reveal(){
    if(grid.clientWidth<740&&out.childElementCount)grid.scrollTop+=out.getBoundingClientRect().top-grid.getBoundingClientRect().top;
  }
  function canvas(p,cls,draw){
    const c=el(p,"canvas","",cls);
    const size=new ResizeObserver(()=>{if(c.isConnected)surface(c,draw);else size.disconnect();});
    size.observe(c);observers.push(size);
    return c;
  }
  const observers=[];
  function clearPlots(){for(const watcher of observers)watcher.disconnect();observers.length=0;}
  const nav={};
  let active="";
  function stash(){
    if(active) {
      const values={};
      for(const node of controls.querySelectorAll("select,input,textarea"))if(node.id&&node.type!=="file")values[node.id]=node.value;
      if(active==="cause")return;
      if(active!=="brush"&&values["r-metric"]!=="cell")delete values["r-cell"];
      saved.set(active,values);
    }
  }
  function switchTo(key){
    finish();clearPlots();stash();
    active=key;
    for(const k of Object.keys(nav))nav[k].setAttribute("aria-pressed",String(k===key));
    controls.replaceChildren();out.replaceChildren();message();grid.scrollTop=0;
    controls.oninput=changed;controls.onchange=null;
    const ready=({watch,sweep,cause,brush})[key]();
    for(const [id,value] of Object.entries(saved.get(key)||{}))document.getElementById(id).value=value;
    ready();
    if(reference?.study.mode===active&&!out.querySelector(".d-title"))
      message(t("起点和条件已载入。开始计算后将与原记录逐行比对。","Starting state and settings loaded. Run to compare every row."));
  }
  for(const [k,caption] of Object.entries(pages))nav[k]=button(tabs,k,caption,()=>switchTo(k));
  dialog.onclose=()=>{stash();finish();clearPlots();dialog.replaceChildren();};
  dialog.showModal();
  switchTo(Object.hasOwn(pages,start)?start:"watch");


  function watch(){
    const read=measurements(10000,48);
    const events={reverse:t("A、B 首次反转","First reversal"),above:t("B 达到或高于阈值","B at or above"),
      below:t("B 达到或低于阈值","B at or below"),gap:t("绝对差达到阈值","Absolute gap at least"),finish:t("完整推演","All steps")};
    const until=select(controls,"event",t("停止条件","Stop when"),events,"reverse");
    const level=input(controls,"threshold",t("阈值（0 至 1）","Threshold (0 to 1)"),.5,0,1);
    level.step="any";
    until.onchange=()=>{level.parentElement.hidden=["finish","reverse"].includes(until.value);};
    function options(){
      return {...read(),until:until.value,threshold:level.parentElement.hidden?0:level.valueAsNumber};
    }
    function observe(){
      changed();clearPlots();
      const o=options(),rows=[];
      run(V.run(book,o),o.steps,r=>{rows.push(r);return r.i;},end=>{
        results.watch={frame,o,rows,end};
        show(o,rows,end);reveal();
      });
    }
    function show(o,rows,end){
        const last=rows.at(-1);
        let pos=last.i;
        const result=last.hit?events[o.until]+" · t "+last.tick:
          o.until==="finish"?t("推演完成","Complete"):t("区间内未触发","No match in range");
        title(label(o)+"　/　"+result);
        const summary=box(out);
        const plot=canvas(out,"d-plot",(ctx,w,h)=>drawChart(ctx,w,h,rows,pos));
        const head=row(out);
        const slider=el(head,"input");slider.type="range";slider.id="r-cursor";
        slider.setAttribute("aria-label",t("选择实测轮次","Choose a round"));
        slider.min=0;slider.max=pos;slider.value=pos;
        const pick=i=>{
          pos=i;slider.value=i;
          const r=rows[i];
          summary.replaceChildren();
          stats(summary,[["t",r.tick],["A",pct(r.a),amber],["B",pct(r.b),mint],["B − A",pp(r.gap)]]);
          surface(plot,(ctx,w,h)=>drawChart(ctx,w,h,rows,pos));
        };
        slider.oninput=()=>pick(slider.valueAsNumber);
        plot.onclick=e=>pick(Math.max(0,Math.min(last.i,Math.round((e.offsetX-45)*last.i/Math.max(1,plot.clientWidth-60)))));
        const buttons=actions(out,()=>V.csv(book,o,rows),()=>{
          const r=rows[pos];
          return notes(o)+" · "+space.seed+" · t "+rows[0].tick+"–"+last.tick+" · "+result+
            (["finish","reverse"].includes(o.until)?"":" ("+pct(o.threshold)+")")+"\nt "+r.tick+"　A "+pct(r.a)+"　B "+pct(r.b)+"　Δ "+pp(r.gap);
        });
        button(buttons,"open-watch",t("在选中轮次继续","Continue here"),()=>{
          const open=result=>use(result,o.field,o.cell);
          if(pos===last.i)open(end);
          else run(V.replay(book,pos),pos,i=>i,open);
        },"primary");
        pick(pos);
        share(buttons,o,()=>V.csv(book,o,rows),t("拖动刻度或点曲线，选择要继续的轮次。","Use the slider or chart to select a round."));
    }
    button(controls,"observe",t("开始观测","Observe"),observe,"primary");
    hint(controls,t("从当前轮次按现有规则推演，不含之后的手动改动。反转按 B − A 的正负变化判断，忽略绝对值在 10⁻¹² 以内的差。","From the current round, excluding later edits. A reversal is a sign change in B − A, ignoring gaps within 10⁻¹²."));
    hint(controls,t("每次最多 10,000 轮，可接续。CSV 保留本次全程。","Up to 10,000 steps per run. Continue from any round. CSV includes every step."));
    return ()=>{
      controls.querySelector("#r-metric").onchange();until.onchange();
      if(results.watch?.frame===frame&&JSON.stringify(results.watch.o)===JSON.stringify(options())){
        const {o,rows,end}=results.watch;
        show(o,rows,end);
      }else if(!saved.has("watch"))observe();
      else hint(out,t("点开始观测，从当前轮次重新计算。","Start a new observation from the current round."));
    };
  }
  function drawChart(ctx,w,h,rows,pos){
    const low=Math.max(0,Math.min(...rows.map(r=>Math.min(r.a,r.b)))-.005);
    const high=Math.min(1,Math.max(...rows.map(r=>Math.max(r.a,r.b)))+.005);
    const x=i=>45+(w-60)*i/Math.max(1,rows.length-1),y=v=>14+(h-42)*(high-v)/(high-low);
    ctx.textAlign="left";ctx.font="12px Consolas,monospace";ctx.fillStyle="#a9c7d2";
    for(let k=0;k<=4;k++){
      const v=low+(high-low)*k/4;
      ctx.strokeStyle="#254453";ctx.beginPath();ctx.moveTo(45,y(v));ctx.lineTo(w-15,y(v));ctx.stroke();
      ctx.fillText((v*100).toFixed(1)+"%",0,y(v)+4);
    }
    ctx.fillText("t "+rows[0].tick,40,h-4);
    if(rows.length>1){ctx.textAlign="right";ctx.fillText("t "+rows.at(-1).tick,w-10,h-4);}
    ctx.strokeStyle="#bcd8df";ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x(pos),4);ctx.lineTo(x(pos),h-24);ctx.stroke();ctx.setLineDash([]);
    for(const k of ["a","b"]){
      ctx.strokeStyle=ctx.fillStyle=k==="a"?amber:mint;
      ctx.lineWidth=2.1;ctx.beginPath();
      rows.forEach((r,i)=>ctx.lineTo(x(i),y(r[k])));ctx.stroke();
      ctx.beginPath();ctx.arc(x(pos),y(rows[pos][k]),4,0,2*Math.PI);ctx.fill();
    }
  }


  function sweep(){
    const read=measurements(240,24);
    const first=WorldStudio.presets[lesson]?.key||"rain";
    const x=select(controls,"x","X · "+t("参数","Parameter"),T.keys,first,name);
    const xs=input(controls,"xs",t("X 取值","X values"),"0.1, 0.3, 0.52, 0.7, 0.9");
    const y=select(controls,"y","Y · "+t("参数","Parameter"),["",...T.keys],first==="sun"?"rain":"sun",k=>k?name(k):t("仅用 X","X only"));
    const ys=input(controls,"ys",t("Y 取值","Y values"),"0.3, 0.5, 0.72, 0.9");
    y.onchange=()=>{ys.parentElement.hidden=!y.value;};
    const seeds=input(controls,"seeds",t("种子 · 留空用当前 B","Seeds · blank for current B"),"");
    seeds.placeholder=space.seed+", "+((space.seed+1)%1000000)+", "+((space.seed+2)%1000000);
    function list(node){
      const parts=node.value.trim().split(/[,，\s]+/);
      if(parts.some(s=>!/^\d*\.?\d+(?:[eE][+-]?\d+)?$/.test(s)))throw new Error("List");
      return parts.map(Number);
    }
    function options(){
      return {...read(),x:{key:x.value,values:list(xs)},y:y.value?{key:y.value,values:list(ys)}:null,
        seeds:seeds.value.trim()?list(seeds):[]};
    }
    function calculate(){
      changed();
      const o=options(),plan=W.prepare(book,o);
      const rows=[];
      run(W.run(plan),plan.total,part=>{
        if(part.row)rows.push(part.row);
        return part.done;
      },()=>{results.sweep={frame,o,plan,rows};matrix(plan,rows,o);reveal();});
    }
    button(controls,"calculate",t("开始扫描","Run sweep"),calculate,"primary");
    hint(controls,t("各轴输入 1 至 11 个 0 至 1 的值，用逗号分隔。每组最多 240 轮。","Enter 1–11 comma-separated values per axis from 0 to 1. Up to 240 steps per group."));
    hint(controls,t("填写种子会重建初始地图，沿用 B 的参数与规则，最多 8 个种子。基准与实验组使用同一初始场。","Up to 8 seeds. Entering seeds regenerates maps with B settings and rules. Each comparison starts from the same fields."));
    return ()=>{
      controls.querySelector("#r-metric").onchange();y.onchange();
      if(results.sweep?.frame===frame){
        try{
          const {plan,rows,o}=results.sweep;
          if(JSON.stringify(o)===JSON.stringify(options())){matrix(plan,rows,o);return;}
        }catch(e){error(e);}
      }
      hint(out,t("以 B 的参数为基准，比较各组终值、离散程度和差值反转时刻。","Compare endpoints, variation and reversals against B settings."));
      const previous=row(out);
      for(const k of T.keys)hint(previous,name(k)+" "+pct(frame.beta.knobs[k]));
      button(out,"three",t("用三个种子复验","Try three seeds"),()=>{seeds.value=seeds.placeholder;calculate();});
    };
  }
  function matrix(plan,rows,options){
    const {x,y,seeds,steps,tick}=plan;
    const caption=name(x.key)+(y?" × "+name(y.key):"");
    title(caption+"　/　"+label(plan)+"　·　t "+(tick+steps));
    const best=rows.reduce((a,b)=>a.mean>=b.mean?a:b);
    const baseline=best.baseline;
    const origin=plan.fresh?t("种子初始场","New maps"):t("当前 B","Current B");
    const axes=r=>name(x.key)+" "+pct(r.x)+(y?" · "+name(y.key)+" "+pct(r.y):"");
    const start=axes({x:plan.knobs[x.key],y:plan.knobs[y?.key]});
    hint(out,origin+" · "+seeds.join(", ")+"　/　"+t("基准 ","Baseline ")+start+" → "+pct(baseline));
    const toggles=row(out);
    const scale=select(toggles,"scale",t("色阶与读数","Matrix values"),{delta:t("相对基准 · 百分点","Change · pp"),mean:t("终值均值","Endpoint mean"),sd:t("总体标准差","Population SD"),reversal:t("均值差首次反转 · 步","First mean reversal · step")},"delta");
    const state=box(toggles,"grow");
    hint(state,t("终值最高的一组","Highest endpoint"));
    el(state,"div",axes(best)+" · "+pct(best.mean));
    const panel=box(out),summary=box(out),samples=box(out);
    const seed=t("种子","Seed"),rev=t("反转步","Reversal");
    let current=best;
    const describe=()=>notes(plan)+" · "+origin+" "+seeds.join(", ")+" · t "+tick+"–"+(tick+steps)+"\n"+
      t("基准 ","Baseline ")+start+" → "+pct(baseline)+"\n"+axes(current)+" → "+pct(current.mean)+"　σ "+pct(current.sd)+
      "　Δ "+pp(current.delta)+"　"+rev+" "+(current.reversal??"—");
    const buttons=actions(out,()=>W.csv(plan,rows),describe);
    button(buttons,"best",t("定位最高组","Show maximum"),()=>choose(best,true));
    function choose(r,scroll=false){
      current=r;
      for(const b of panel.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.id==="r-pair-"+r.i+"-"+r.j));
      if(scroll)panel.querySelector("[aria-pressed=true]").scrollIntoView({block:"nearest",inline:"nearest"});
      summary.replaceChildren();samples.replaceChildren();
      el(summary,"div",axes(r)+"　·　"+rev+" "+(r.reversal??"—"),"d-title");
      stats(summary,[[t("均值","Mean"),pct(r.mean),mint],[t("差值 · 百分点","Change · pp"),delta(r.delta)],["σ",pct(r.sd)],[t("最小值","Min"),pct(r.min)],[t("最大值","Max"),pct(r.max)]]);
      const body=table(samples,[seed,t("基准","Baseline"),t("终值","Endpoint"),"Δ · pp",rev,""]);
      for(const sample of r.samples){
        const tr=el(body,"tr");
        for(const value of [sample.seed,pct(sample.baseline),pct(sample.value),delta(sample.delta),sample.reversal??"—"])el(tr,"td",value);
        button(el(tr,"td"),"replay-"+sample.seed,t("打开 A/B","Open A/B"),()=>{
          run(W.replay(plan,r.i,r.j,sample.seed),steps,i=>i,
            pair=>use(pair,plan.field,plan.cell,"both","heatmap",true));
        },"d-mini");
      }
    }
    function paint(){
      const k=scale.value,limit=Math.max(...rows.map(r=>Math.abs(r[k]??0)),1e-12);
      panel.replaceChildren();
      const tab=table(panel,[y?name(y.key)+" ↓":name(x.key)+" →",...x.values.map(pct)],"d-heat");
      let tr;
      for(const r of rows){
        if(!r.i){
          tr=el(tab,"tr");
          el(tr,"th",y?pct(r.y):"X").scope="row";
        }
        const n=r[k],caption=n===null?"—":k==="delta"?delta(n):k==="reversal"?n:pct(n);
        const b=button(el(tr,"td"),"pair-"+r.i+"-"+r.j,caption,()=>choose(r));
        b.title=axes(r)+" · "+caption;
        b.setAttribute("aria-label",b.title);
        const strength=Math.abs(n||0)/limit;
        b.style.background=n===null?"#102633":n<0?"hsl(24 47% "+(15+strength*17)+"%)":"hsl(173 53% "+(12+strength*17)+"%)";
      }
      choose(current);
    }
    scale.onchange=paint;paint();
    share(buttons,options,()=>W.csv(plan,rows),t("选择一格查看每个种子。A 为原参数，B 为选中组合。反转步从起点算起，— 表示未观测到。","Choose a cell. A keeps the original settings and B uses the selected pair. Reversals count from the start, — means none observed."));
  }


  function cause(){
    const pair=row(controls),key=field(pair),probe=cell(pair);
    const chosen=select(controls,"side",t("明细","Detailed side"),{a:"A",b:"B"},side);
    const edges=box(controls);
    function show(){
      changed();edges.replaceChildren();
      const k=key.value,i=probe.valueAsNumber,s=chosen.value;
      if(!space.cells[i])throw new Error("Cell");
      const pair=["a","b"].map(which=>T.explain(space,frame[which],which==="a"?frame.alpha:frame.beta,k,i));
      const r=pair[s==="a"?0:1],terms=r.terms;
      title(name(k)+" #"+i+"　/　t "+r.tick+" → "+(r.tick+1));
      stats(out,pair.flatMap((v,j)=>[[j?"B":"A",pct(v.before)+" → "+pct(v.after),j?mint:amber],["Δ "+(j?"B":"A"),pp(v.delta)]]));
      hint(edges,t("沿邻接边查看","Visit a neighbor"));
      const links=row(edges);
      const move=j=>{probe.value=j;show();};
      for(const j of space.cells[i].neighbors)button(links,null,"#"+j,()=>move(j),"d-mini");
      if(i!==id)button(links,"origin",t("返回 #","Back to #")+id,()=>move(id),"d-mini");
      if(r.override){
        const expr=(s==="a"?frame.alpha:frame.beta).rules[k];
        el(out,"code",expr,"d-note");
        hint(out,t("自定结果 ","Custom raw ")+r.raw+"　·　"+t("同一格使用内置规则 ","Built-in result ")+pct(r.natural));
      }
      const sideName=s.toUpperCase();
      const body=table(out,[sideName+" · "+t("作用项","Term"),t("邻格","Neighbor"),t("减少　│　增加","Loss　│　Gain"),"Δ · pp"]);
      const max=Math.max(1e-12,...terms.map(term=>Math.abs(term.amount)));
      for(const item of [...terms].sort((a,b)=>Math.abs(b.amount)-Math.abs(a.amount))){
        const tr=el(body,"tr");el(tr,"td",t(...H.labels[item.code]));
        const spot=el(tr,"td");
        if(item.neighbor!==null)button(spot,null,"#"+item.neighbor,()=>move(item.neighbor),"d-mini");
        const bar=el(box(el(tr,"td"),"d-bar"),"i"),fraction=item.amount/max*50;
        bar.style.width=Math.abs(fraction)+"%";
        bar.style.marginLeft=50+Math.min(0,fraction)+"%";
        bar.style.background=item.amount<0?amber:mint;
        el(tr,"td",delta(item.amount)).style.color=bar.style.background;
      }
      const tr=el(body,"tr");
      el(tr,"th",t("合计","Net")).colSpan=3;el(tr,"th",delta(r.total));
      function csv(){
        const lines=["seed,tick,side,cell,field,before,after,natural,term,neighbor,amount"];
        pair.forEach((v,j)=>{
          for(const item of v.terms)lines.push([space.seed,r.tick,j?"B":"A",i,k,v.before,v.after,v.natural,item.code,item.neighbor,item.amount].join(","));
        });
        return lines.join("\r\n")+"\r\n";
      }
      const buttons=actions(out,csv,()=>sideName+" #"+i+" · "+name(k)+" · t "+r.tick+" → "+(r.tick+1)+" · "+pct(r.before)+" → "+pct(r.after)+"\n"+
        terms.filter(v=>v.amount).map(v=>t(...H.labels[v.code])+(v.neighbor===null?"":" #"+v.neighbor)+" "+pp(v.amount)).join(" · "));
      button(buttons,"locate",t("在地图查看","Locate on map"),()=>{dialog.close();accept(null,k,i,s,"heatmap");});
      button(buttons,"apply-step",t("按预测推进一轮","Apply one step"),()=>{
        const next=T.copy(book,true);T.step(next);use(next,k,i,"both","heatmap");
      },"primary");
      message(t("各项以百分点计。表内按显示精度取舍，合计使用原始值。","Terms are in percentage points. The net uses full precision."));
    }
    controls.oninput=null;
    controls.onchange=()=>{try{show();}catch(e){error(e);}};
    hint(controls,t("按当前规则预测下一轮，不含后续手动编辑。选邻格可追踪流向。","Forecasts the next round without later edits. Select a neighbor to follow a transfer."));
    return ()=>{try{show();}catch(e){error(e);}};
  }


  function brush(){
    const templates=[
      [t("同心山脊","Rings"),"height","all","1","(.5+.5*cos(1.55*d))*(.8+.2*noise)"],
      [t("对角种植带","Diagonal strip"),"grass","all","abs(x-y)<.05","1"],
      [t("连通低地蓄水","Fill lowlands"),"water","connected","height<.55","max(env,.85)"],
      [t("点源扩散初态","Point source"),"toxin","radius","1","1/(1+d)"],
      [t("分层林冠","Canopy"),"grass","all","light>.35","max(env,(.55+.45*z)*noise)"],
      [t("起伏水面","Ripples"),"water","all","1","0.5+0.25*sin(13*x+8*y)+0.15*cos(16*y)"]
    ];
    const example=select(controls,"template",t("起始方案","Templates"),templates.map((_,i)=>i),0,i=>templates[i][0]);
    const pair=row(controls),key=field(pair),target=select(pair,"target",t("写入","Apply to"),{a:"A",b:"B",both:"A + B"},"b");
    const scope=select(controls,"scope",t("范围","Extent"),{all:t("全图","Whole map"),radius:t("邻接半径","Edge radius"),connected:t("与观察格连通","Connected to probe")},"all");
    const limit=row(controls),probe=cell(limit),radius=input(limit,"radius",t("半径","Radius"),3,0,space.cells.length);
    const mask=input(controls,"mask",t("选择条件 · 非零入选","Mask · nonzero selects"),"1");
    const formula=control(controls,"value",t("新值 · 限于 0 至 1","Value · clipped to 0–1"),"textarea");
    mask.maxLength=formula.maxLength=512;formula.rows=2;
    let focused=formula;
    for(const e of [mask,formula])e.onfocus=()=>{focused=e;};
    scope.onchange=()=>{radius.parentElement.hidden=scope.value!=="radius";};
    const spec=()=>({key:key.value,target:target.value,scope:scope.value,id:probe.valueAsNumber,
      radius:scope.value==="radius"?radius.valueAsNumber:0,mask:mask.value,formula:formula.value});
    function load(o){
      key.value=o.key;target.value=o.target;scope.value=o.scope;probe.value=o.id;
      if(o.scope==="radius")radius.value=o.radius;
      mask.value=o.mask;formula.value=o.formula;scope.onchange();preview();
    }
    example.onchange=()=>{
      const [,key,scope,mask,formula]=templates[example.value];
      load({key,scope,mask,formula,id,radius:3,target:target.value});
    };
    const commands=row(controls);
    button(commands,"preview",t("预览","Preview"),preview,"primary");
    button(commands,"save-brush",t("保存方案","Save"),()=>saveText("brush.json",JSON.stringify(B.pack(spec()),null,2)));
    const file=el(controls,"input");
    file.type="file";file.id="r-file";file.hidden=true;file.accept=".json,application/json";
    file.onchange=async()=>{
      const selected=file.files[0];file.value="";
      if(!selected)return;
      try{
        if(selected.size>12000)throw new Error("Brush");
        const o=B.unpack(JSON.parse(await selected.text()));
        if(controls.contains(file)&&dialog.open){example.selectedIndex=-1;load(o);}
      }catch(e){error(e);}
    };
    button(commands,"load-brush",t("打开方案","Load"),()=>file.click());
    const help=el(controls,"details");
    el(help,"summary",t("插入变量","Insert variable"));
    hint(help,t("d 为距观察格的邻接步数，noise 由种子和格号决定。env 为原值，n 为邻格均值。","d counts edges from the probe. noise is fixed per seed and cell. env is the current value, n the neighbor mean."));
    const tags=row(help);
    for(const k of B.variables){
      const b=button(tags,null,k,()=>{
        focused.setRangeText(k,focused.selectionStart,focused.selectionEnd,"end");
        focused.focus();changed();
      },"d-mini");
      b.title=k==="noise"?t("固定噪声","Seeded noise"):k==="d"?t("距离","Distance"):name(k);
    }
    controls.oninput=e=>{
      if(e.target!==file&&e.target!==example){changed();example.selectedIndex=-1;}
    };
    function preview(){
      changed();clearPlots();
      const o=spec(),result=B.preview(book,o);
      const sides=["a","b"].filter(s=>result[s]);
      let s=sides.at(-1);
      title(name(o.key)+"　/　"+t("赋值预览","Field preview"));
      const panel=row(out),details=box(out),maps=box(out,"d-maps");
      const choose=select(panel,"map",t("预览侧","Preview side"),sides,s,k=>k.toUpperCase());
      choose.parentElement.hidden=sides.length===1;
      const mode=select(panel,"look",t("视图","View"),{field:t("分布图","Field"),art:t("生态图景","Landscape"),delta:t("绝对变化","Absolute change")},"field");
      const summary=sides.map(v=>{
        const r=result[v];
        return v.toUpperCase()+" · "+r.changed+" / "+r.ids.length+" · "+pct(r.before)+" → "+pct(r.after);
      }).join("　");
      function paint(){
        s=choose.value;
        maps.replaceChildren();details.replaceChildren();clearPlots();
        const r=result[s];
        stats(details,[[t("选中","Selected"),r.ids.length],[t("改动","Changed"),r.changed,mint],[t("范围修正","Clipped"),r.clipped,amber],[t("选区均值","Mean"),r.ids.length?pct(r.before)+" → "+pct(r.after):"—"]]);
        const diff=r.values.map((v,i)=>Math.abs(v-frame[s][o.key][i]));
        for(const next of [false,true]){
          const wrapper=box(maps);
          hint(wrapper,s.toUpperCase()+" · "+(next?(mode.value==="delta"?t("绝对变化","Absolute change"):t("赋值后","After")):t("原场","Before")));
          const model=next?{...frame[s],[o.key]:r.values}:frame[s];
          const design={...view,selected:o.id,mode:mode.value==="art"?"art":mode.value==="delta"&&next?"delta":o.key,
            curve:WorldStudio.curve("x"),delta:diff,panX:0,panY:0,zoom:1};
          let hits=[];
          const c=canvas(wrapper,"d-map",(ctx,w,h)=>{hits=WorldPaint.draw(ctx,w,h,space,model,design);});
          c.style.cursor="crosshair";
          c.onclick=e=>{
            const i=WorldPaint.pick(hits,e.offsetX,e.offsetY);
            if(i<0)return;
            probe.value=i;
            try{preview();}catch(err){error(err);}
          };
        }
      }
      choose.onchange=mode.onchange=paint;paint();
      if(sides.length>1)hint(out,summary);
      const apply=button(out,"apply",t("写入实验现场","Apply to project"),()=>{
        const next=T.copy(book);B.apply(next,o);
        use(next,o.key,o.id,o.target,mode.value==="art"?"art":"heatmap");
      },"primary");
      apply.disabled=sides.every(v=>!result[v].changed);
      message(apply.disabled?t("没有格子发生变化，请调整条件。","No changes. Check the mask."):t("点击预览图可移动观察格。计算读取赋值前的各场，预览采用线性色标。","Click a map to move the probe. Formulas read original fields. Preview uses a linear scale."));
    }
    return ()=>{if(saved.has("brush")){scope.onchange();try{preview();}catch(e){error(e);}}else example.onchange();};
  }
}

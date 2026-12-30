"use strict";

const HarborStudio=(()=>{
  const P=HarborProgram,H=Harbor,E=HarborEvolution,M=HarborMap;
  const bookFormat="occ-harbor-museum-1",limit=24;
  const escape=value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const tag=(s,max)=>{
    if(typeof s!=="string"||s.length>max)throw new RangeError("text");
    return s;
  };
  function exhibit(title,note,save){
    const {game,rows,task}=P.decode(save);
    return {title:tag(title,40),note:tag(note,240),save:P.encode(game,rows,task)};
  }
  function merge(book,data){
    const entries=data?.format===bookFormat?data.entries:[{title:"",note:"",save:data}];
    if(!Array.isArray(entries)||!entries.length||entries.length>limit)throw new RangeError("entries");
    const next=book.slice(),keys=new Set(next.map(x=>JSON.stringify(x)));
    for(const item of entries){
      const x=exhibit(item.title,item.note,item.save);
      const key=JSON.stringify(x);
      if(!keys.has(key)){next.push(x);keys.add(key);}
      if(next.length>limit)throw new RangeError("limit");
    }
    return next;
  }
  function compare(task,entries){
    const rivals=[1,2,3,4].map(P.preset);
    return entries.map(e=>E.evaluate(task,e.save.program,rivals));
  }
  function open({t,n,choice,button,each,lane,download,refresh,tip,context,assign,install,replay,pickFile}){
    const V=HarborView;
    const number=(k,lo,hi,v)=>`<input type="number" min="${lo}" max="${hi}" data-field="desk:${k}" value="${v}">`;
    const field=(title,control)=>`<label>${title}${control}</label>`;
    const btn=(k,text,css="",active,disabled=false)=>button("desk:"+k,text,css,active,disabled);
    const select=(k,items,value,title,label=String)=>choice("desk:"+k,items,value,title,label);
    const selectLine=(k,items,value,title,label)=>field(title,select(k,items,value,title,label));
    const team=(i)=>t("版本 ","V")+(i+1);
    const verdict=(s,side,mission)=>!s.done?t("进行中","In progress"):
      P.passed(s,side,mission)?t("达到目标","Goal met"):t("未达目标","Goal missed");
    const kinds=()=>({win:t("获胜","Win"),survive:t("保留耐久至少","Keep at least this HP"),
      save:t("获胜且总耗能不超过","Win within energy cap"),strike:t("造成伤害至少","Deal at least this damage")});
    const goalText=({type,value})=>{
      if(type==="win")return kinds().win;
      const label={survive:"HP ≥ ",strike:"Damage ≥ ",save:"Win with energy spent ≤ "};
      return t(kinds()[type]+" ",label[type])+value;
    };
    let draft,brush=0,symmetric=true,undo=[],slot=1,port=0,hull="swift",gun="bolt";
    let book=[],title="",note="",left=0,right=0,comparison=null,remove=-1;
    let job=null,report=null,generation=0;
    const opts={size:24,generations:3,rate:35,lens:"damage"};
    function cancel(){job=null;}
    function clear(){
      cancel();report=null;comparison=null;
    }
    function load(source){
      const task=P.lesson(source);
      draft=task;undo=[];clear();
    }
    function setDraft(task){
      const valid=P.lesson(task);
      undo.push(draft);
      if(undo.length>40)undo.shift();
      draft=valid;
    }
    function init(){
      if(!draft){
        const {task}=context();
        draft=P.lesson(task);
        if(!draft.config.grid)draft.config.grid=M.fresh(task.seed);
      }
    }
    function mapError(err){
      tip(err.message==="cut"?t("这会堵死航道。已保留原图。","A port would be cut off. Map unchanged."):
        t("检查数值范围。港口和塔位不能改。","Check the allowed ranges. Ports and tower pads are fixed."));
    }
    function paint(id){
      if(!draft?.config.grid)return;
      try{
        const grid=M.edit(draft.config.grid,id,brush,symmetric);
        setDraft({...draft,config:{...draft.config,grid}});
        refresh();
      }catch(err){mapError(err);}
    }
    function demo(risk){
      const s=H.create(draft.seed,{...draft.config,risk});
      if(gun!=="none")s.towers[1][slot]={kind:gun,level:1};
      const o={lane:port,fleet:hull,build:"none",target:"first",slot:0};
      const r=M.route(s,0,port,hull);
      const trial=H.step(s,[o,{...o,lane:1,fleet:"swift"}],false);
      return {s,...r,damage:trial.damage[0]};
    }
    function design(){
      init();
      const c=draft.config,free=c.grid!==null,mission=draft.mission;
      const focus=demo(c.risk),base=demo(0);
      const pathLine=(name,r)=>`<tr><th>${name}</th><td>${r.path.length-1}</td><td>${r.time}</td><td>${r.risk}</td><td>${r.damage}</td></tr>`;
      const level=v=>({0:t("只看用时","Time only"),2:t("避塔 +2","Avoid +2"),5:t("避塔 +5","Avoid +5")})[v];
      const map=V.draw(focus.s,null,{en:context().en,edit:free,hidePortBars:true,routes:[focus.path]});
      const blank=t("例如，绕开冰塔","e.g. Sail around Frost");
      return `<div class="sheet">
        <div class="split"><h2>${t("关卡设计室","Level designer")}</h2>
          <div class="line wrap">${btn("import",t("导入关卡","Open level"))}${btn("export",t("下载关卡","Save level"))}${btn("install",t("应用并开局","Play level"),"go")}</div></div>
        <div class="workgrid"><div class="stack">
          <div class="line wrap">
            ${btn("fresh",t("生成自由图","Generate terrain"),"slim")}
            ${btn("straight",t("经典直道","Classic lanes"),"slim",!free)}
            ${btn("undo",t("撤销","Undo"),"slim",undefined,!undo.length)}
            ${btn("clear",t("清空地形","Clear terrain"),"slim",undefined,!free)}
            ${btn("current",t("读取当前局","Load active level"),"slim")}</div>
          <div class="terrain">${map}</div>
          ${free?`<div class="line wrap">${each([0,1,3],k=>btn("paint:"+k,[t("礁石","Reef"),t("水道","Water"),"",t("缓流","Eddy")][k],"",k===brush))}
            ${btn("mirror",symmetric?t("左右同步","Mirror on"):t("单格编辑","Mirror off"),"",symmetric)}</div>`:""}
          <p class="hint">${free?t("选工具，再点海面。三对港口都要连通。生成自由图会按下方海图号重画。","Pick a tool and click water. All three port pairs must stay connected. Generate uses the level seed."):
            t("直道保留每波移动的漩涡。生成自由图后可编辑地形。","Classic eddies shift each wave. Generate terrain to edit cells.")}</p>
          <h3>${t("试航 · 给对方临时放一座塔","Trial run · place a temporary enemy tower")}</h3>
          <div class="editgrid">
          ${selectLine("port",[0,1,2],port,n("route"),lane)}
          ${selectLine("hull",H.fleets,hull,n("fleet"),n)}
          ${selectLine("gun",["none","bolt","frost","splash"],gun,t("试验塔","Test tower"),k=>k==="none"?t("无","Off"):n(k))}
          ${selectLine("slot",[0,1,2,3],slot,n("site"),k=>"#"+(k+1))}</div>
          <div class="table"><table><thead><tr>${each(t(["路径","步数","用时","风险","进港伤害"],["Route","Steps","Time","Risk","Damage"]),k=>`<th>${k}</th>`)}</tr></thead>
          <tbody>${pathLine(level(0),base)}${pathLine(t("当前","Current"),focus)}</tbody></table></div>
          <p class="hint">${t("A* 最小化用时与风险之和。每格代价最多 9。用时不含受击冻结，进港伤害来自实际试算。试验塔不带入开局。","A* minimizes time plus risk, capped at 9 per cell. Time excludes freezing. Damage comes from simulated combat. Trial towers stay here.")}</p>
        </div><div class="stack">
          <h3>${t("课堂任务","Class assignment")}</h3>
          <label class="textField">${t("关卡名","Title")}<input data-text="title" maxlength="40" value="${escape(draft.title)}" placeholder="${blank}"></label>
          <label class="textField">${t("给同学的问题","Question")}<textarea data-text="goal" maxlength="160" rows="3" placeholder="${t("多走几格能多送几艘船？","Can a longer route get more ships through?")}">${escape(draft.goal)}</textarea></label>
          <div class="editgrid">
            ${field(t("海图号","Level seed"),number("seed",0,9999,draft.seed))}
            ${field(t("波数","Waves"),number("waves",3,10,c.waves))}
            ${field(t("港口耐久","Port HP"),number("life",12,48,c.life))}
            ${field(t("每波补给","Income"),number("income",5,12,c.income))}
            ${field(t("结转上限","Bank cap"),number("bank",0,6,c.bank))}
            ${free?selectLine("risk",[0,2,5],c.risk,t("每级塔风险","Risk per level"),level):""}</div>
          <p class="summary">${t("开局能量 ","Starting energy ")}<b>${c.income+c.bank}</b>　${t("每波涨潮前留出预算。","Plan what to bank before the next wave.")}</p>
          <label class="textField">${t("自动判定","Goal check")}${select("mission",Object.keys(kinds()),mission.type,t("达成条件","Requirement"),k=>kinds()[k])}</label>
          ${mission.type==="win"?"":field(t("目标值 ","Threshold "),number("value",1,mission.type==="save"?126:c.life,mission.value))}
          <p class="hint">${t("应用后会重新开局。下载的关卡可交给同学导入，也可在局域网教师台载入。","Applying starts a fresh game. Send the saved level to players or load it in the classroom host.")}</p>
        </div></div></div>`;
    }
    function resultsTable(names,scores){
      return `<div class="table"><table><thead><tr>${each(t(["版本","胜 / 平 / 负","净胜","总耗能"],["Version","W / D / L","Margin","Energy"]),k=>`<th>${k}</th>`)}</tr></thead>
        <tbody>${each(scores,(s,i)=>`<tr><td>${names[i]}</td><td>${s.wins} / ${s.draws} / ${s.losses}</td><td>${s.diff}</td><td>${s.spent}</td></tr>`)}</tbody></table></div>`;
    }
    function museum(){
      const entries=book.map((_,i)=>i);
      const head=`<div class="split"><h2>${t("算法博物馆","Algorithm museum")} · ${book.length} / ${limit}</h2>
        <div class="line wrap">${btn("bring",t("追加作品","Add from file"))}${btn("collection",t("下载成长档案","Save collection"),"dark",undefined,!book.length)}</div></div>`;
      const archive=`<div class="workgrid archive"><div class="stack">
        <h3>${t("展出我的程序与战局","Exhibit my rules and game")}</h3>
        <label class="textField">${t("作品名或小组代号","Title or team tag")}<input maxlength="40" data-text="work" placeholder="${t("例如，南路绕行","e.g. The southern detour")}" value="${escape(title)}"></label>
        <label class="textField">${t("我改了什么？哪一波能证明？","What changed? Which wave shows it?")}<textarea data-text="note" maxlength="240" rows="3">${escape(note)}</textarea></label>
        <div class="split">${btn("store",t("收藏当前版本","Keep this version"),"go",undefined,book.length>=limit)}
        <small>${t("别填姓名。离开前下载档案。","Use a nickname. Save before closing.")}</small></div>
       </div><div class="stack">
        <h3>${t("同场复赛","Same test, two versions")}</h3>
        <p>${t("用当前关卡对战四支固定船队，每队互换港口打两局。只换自己的程序，比较八局表现。","Each version faces four fixed rivals on the active map, once from each port. Compare eight matches per version.")}</p>
        ${book.length>=2?`<div class="line wrap">${select("left",entries,left,t("第一版","First version"),team)}${select("right",entries,right,t("第二版","Second version"),team)}
        ${btn("compare",t("对比","Compare"),"dark",undefined,left===right)}
        ${btn("versus",t("两版对打","Head to head"),"",undefined,left===right)}</div>`:
        `<p class="summary">${t("先存一版，再到编程台改一条指令，存第二版。","Keep a version, edit one command in Program and keep a second version.")}</p>`}
        ${comparison?resultsTable([team(left),team(right)],comparison):""}
       </div></div>`;
      const cards=each(entries.reverse(),i=>{
        const x=book[i],save=x.save,last=save.waves[save.waves.length-1];
        const desc=HarborBlocks.is(save.program)?t("积木程序","Blocks"):save.program.length+t(" 条规则"," rules");
        const record=last?`${last.hp.join(" ∶ ")} · ${t("耗能 ","Energy ")}${last.spent.join(" ∶ ")}`:t("尚未出航","Unplayed");
        return `<article class="piece stack">
          <div class="split"><b>${team(i)}</b><small>${desc} · #${save.seed}</small></div>
          <h3>${escape(x.title||save.lesson.title||team(i))}</h3>
          <p class="memo">${escape(x.note||save.lesson.goal)||t("没有附言","No note")}</p>
          <p class="hint">${record} · ${save.waves.length}/${save.lesson.config.waves} ${t("波","waves")}</p>
          <div class="line wrap">${btn("copy:"+i,t("用此程序","Use rules"),"slim")}
          ${btn("replay:"+i,t("回看","Replay"),"slim",undefined,!last)}
          ${btn("return:"+i,t("恢复战局","Restore"),"slim")}
          ${btn("remove:"+i,remove===i?t("确认移除","Confirm"):t("移除","Remove"),"slim")}</div>
          </article>`;
      });
      return `<div class="sheet">${head}${archive}<p class="hint">${t("导入时逐波重算，保留同学原有的关卡和批注。恢复战局会替换当前进度。","Every imported wave is replayed. Original levels and notes are kept. Restore replaces the current game.")}</p>
        <div class="gallery">${cards}</div></div>`;
    }
    function breedView(){
      const state=context(),{size,generations,rate,lens}=opts;
      const header=`<div class="split"><h2>${t("船队育种场","Fleet evolution")}</h2>
        ${job?btn("cancel",t("停止试验","Stop run"),"dark"):btn("breed",t("开始演化","Evolve"),"go")}</div>
        <p>${t("每一代保留前十分之一。其余位置由比赛中选出的父母交换规则，再按概率增删或改写指令。","Keep the top tenth of each generation. Tournament-selected parents exchange rules. A mutation can insert, remove or rewrite an instruction.")}</p>
        <div class="editgrid">${selectLine("size",E.sizes,size,t("每代数量","Population"))}
          ${selectLine("generations",E.lengths,generations,t("代数","Generations"))}
          ${selectLine("rate",E.rates,rate,t("后代变异率","Mutation rate"),k=>k+"%")}
          ${selectLine("lens",E.lenses,lens,t("同分时","Tiebreak"),k=>k==="damage"?t("比净胜","Margin"):t("兼顾节能","Use less energy"))}</div>
        <p class="summary">${t("每支船队对战冰帆、铁甲、南风、你的程序和一名同代对手，交换两港共打 10 场。","Each fleet plays Ice Sail, Ironclad, Southerly, your own program and one peer, switching sides for ten games.")}
          <b>${generations*size*9} ${t("场选拔赛","selection matches")}</b>　${t("胜 3 平 1。节能时用净胜减去总耗能的五分之一。","Win 3, draw 1. Energy tiebreak subtracts one fifth of energy used from the margin.")}</p>
        <p class="hint">${HarborBlocks.is(state.rows)?t("积木程序作为固定陪练，子代继承的是条件规则卡。","Your blocks are a fixed sparring partner. Offspring inherit rule cards."):
        t("当前规则也在第一代。相同关卡、程序和参数可以重跑。","Your rules are in the founding population. Reuse the level, rules and settings to repeat the run.")}</p>`;
      if(job)return `<div class="sheet">${header}<progress id="progress" max="${job.total}" value="${job.done}"></progress><p id="status" role="status">${job.done} / ${job.total}</p></div>`;
      if(!report)return `<div class="sheet">${header}<div class="origin">
        <b>${t("父代 A","Parent A")}</b>　${t("若能量充足，派装甲舰","If energy is high, sail armor")}<br>
        <b>${t("父代 B","Parent B")}</b>　${t("否则走下路，建冰塔","Else take the bottom lane and build Frost")}<br>
        <b>${t("一次可能的变异","Possible mutation")}</b>　${t("下路 → 防守最薄弱的一路","Bottom → least guarded lane")}</div></div>`;
      const f=report.history[generation];
      const pts=u=>3*u.stats.wins+u.stats.draws;
      const bars=each(report.history,(h,i)=>`<button data-act="desk:gen:${i}" aria-pressed="${i===generation}"><b>${pts(h)}</b><span class="stem" style="height:${6+pts(h)*3}px"></span>${i+1}</button>`);
      return `<section class="sheet">${header}<div class="workgrid"><div class="stack">
        <h3>${t("各代冠军积分","Champion points by generation")}</h3>
        <div class="bars">${bars}</div><p class="hint">${t("点柱子查看该代冠军。累计不同程序 ","Select a bar. Distinct programs seen ")}${report.unique}</p>
        <div class="summary"><b>${t("第 "+f.generation+" 代","Generation "+f.generation)} · #${f.id}</b>　${t("父母 ","Parents ")}${f.parents.join(" × ")||"—"}<br>
        ${t("本代不同程序 ","Distinct ")}${f.diversity} / ${size}　${t("变异个体 ","Mutants ")}${f.mutations}</div>
        ${resultsTable(["#"+f.id],[f.stats])}
        <div class="line wrap">${btn("adopt",t("带回编程台","Use champion"),"dark")}
        ${btn("challenge",t("挑战我的程序","Face my program"))}${btn("keep",t("收入博物馆","Exhibit"))}</div>
        </div><div class="stack">
        <h3>${t("末代冠军复试 · 对手为回声","Final champion vs Echo")}</h3>
        <p>${state.task.config.grid?t("沿用这张自由图，换对手后互换港口。","Same terrain, new rival. Switch sides."):t("换一张图，再换对手。各版本从两港各打一局。","New chart and rival. Play from each port.")} #${report.test.seed}</p>
        ${resultsTable([t("我的程序","My rules"),t("末代冠军","Final winner")],[report.baseline,report.final])}
        <p class="note">${t("选拔赛里得分高，换个对手还行吗？检查两局总耗能与净胜。","Will selection performance carry over? Check the energy and margin across the two games.")}</p>
        <div class="line wrap">${btn("probe",t("看冠军复试","Watch final test"))}
          ${btn("transfer",t("换 20 张图再测","Test 20 new maps"),"dark",undefined,!!report.transfer)}</div>
        ${report.transfer?`<h3>${t("跨图复试 · 各 40 场","Transfer test · 40 games each")}</h3>
          <p class="hint">${t("同样的资源和回声对手，重画 20 张海图，每张交换两港。胜场、净胜与耗能，哪项变化最大？","Keep the same budget and rival. Swap ports on each of 20 new charts. What happened to wins, margin and energy?")}</p>
          ${resultsTable([t("我的程序","My rules"),t("末代冠军","Final winner")],report.transfer)}`:""}</div></div></section>`;
    }
    function start(){
      const {task,rows}=context(),iter=E.evolve(task,rows,opts);
      const active={done:0,total:opts.size*opts.generations*9};
      job=active;report=null;refresh();
      function frame(){
        if(job!==active)return;
        try{
          const deadline=performance.now()+22;
          do{
            const result=iter.next();
            if(result.done){
              report=result.value;generation=report.history.length-1;
              job=null;refresh();return;
            }
            active.done=result.value.done;
          }while(performance.now()<deadline);
          document.getElementById("progress").value=active.done;
          document.getElementById("status").textContent=active.done+" / "+active.total;
          setTimeout(frame,0);
        }catch(err){
          job=null;refresh();mapError(err);
        }
      }
      setTimeout(frame,0);
    }
    function append(data){
      const updated=merge(book,data);
      const changed=updated.length!==book.length;
      book=updated;right=book.length-1;
      left=Math.max(0,right-1);comparison=null;remove=-1;
      return changed;
    }
    function act(v,arg){
      const i=Number(arg),{task,game,rows}=context(),selected=report?.history[generation];
      if(v!=="remove")remove=-1;
      if(v==="breed"){start();return;}
      if(v==="cancel")cancel();
      if(v==="transfer")report.transfer=[report.player,lastWinner()].map(rows=>E.transfer(report.task,rows));
      if(v==="gen")generation=i;
      if(v==="adopt"){assign(selected.rows);return;}
      if(v==="challenge"||v==="probe"){
        const probe=v==="probe",c=probe?report.test:task;
        replay(P.match(c.seed,[probe?lastWinner():selected.rows,probe?P.preset(4):rows],true,c.config));
        return;
      }
      if(v==="import"||v==="bring"){pickFile(v==="bring"?"book":"lesson");return;}
      if(v==="export"){download(P.lesson(draft),"OCC-Level-"+draft.seed);return;}
      if(v==="collection"){download({format:bookFormat,entries:book},"OCC-Museum");return;}
      if(v==="install"){install(P.lesson(draft));return;}
      if(v==="copy"){assign(book[i].save.program);return;}
      if(v==="return"){install(book[i].save.lesson,P.decode(book[i].save));return;}
      if(v==="replay"){replay(P.decode(book[i].save).game);return;}
      if(v==="versus"){replay(P.match(task.seed,[book[left].save.program,book[right].save.program],true,task.config));return;}
      if(v==="compare")comparison=compare(task,[book[left],book[right]]);
      if(v==="remove"){
        if(remove!==i)remove=i;
        else{
          book.splice(i,1);left=0;right=Math.max(0,book.length-1);remove=-1;comparison=null;
        }
      }
      if(v==="store"||v==="keep"){
        try{
          const fresh=v==="keep";
          const result=fresh?P.match(task.seed,[selected.rows,rows],true,task.config):game;
          const save=P.encode(result,fresh?selected.rows:rows,task);
          const name=fresh?t("第 "+selected.generation+" 代","Generation "+selected.generation)+" #"+selected.id:title;
          const added=append({format:bookFormat,entries:[{title:name,note:fresh?t("冠军对战我的程序","Champion vs my program"):note,save}]});
          if(!fresh&&added)title=note="";
          refresh();tip(added?t("已收入博物馆。离开前请下载成长档案。","Added. Save the collection before closing."):t("此版本已收藏。","Already in your collection."));
        }catch{tip(t("档案已满，请先下载并整理。","Collection full. Save it before removing a version."));}
        return;
      }
      if(v==="paint")brush=i;
      if(v==="mirror")symmetric=!symmetric;
      if(v==="current")setDraft(task);
      if(v==="undo"&&undo.length)draft={...undo.pop(),title:draft.title,goal:draft.goal};
      if(v==="fresh"||v==="straight"||v==="clear"){
        const grid=v==="straight"?null:M.fresh(draft.seed);
        if(v==="clear")grid.forEach((_,id)=>{if(M.editable(id))grid[id]=1;});
        setDraft({...draft,config:{...draft.config,grid}});
      }
      refresh();
    }
    function lastWinner(){return report.history[report.history.length-1].rows;}
    function change(k,value){
      const num=Number(value);
      if(k==="left"||k==="right"){
        if(k==="left")left=num;else right=num;
        comparison=null;
      }else if(Object.prototype.hasOwnProperty.call(opts,k)){
        opts[k]=k==="lens"?value:num;
        cancel();report=null;
      }else if(k==="slot")slot=num;
      else if(k==="port")port=num;
      else if(k==="hull")hull=value;
      else if(k==="gun")gun=value;
      else{
        try{
          if(!value)throw new RangeError();
          const next=P.lesson(draft);
          if(k==="mission"){
            next.mission={type:value,value:value==="win"?0:value==="save"?next.config.waves*5:Math.ceil(next.config.life/2)};
          }else if(k==="value")next.mission.value=num;
          else if(k==="seed")next.seed=num;
          else{
            next.config[k]=num;
            if(k==="life"&&["survive","strike"].includes(next.mission.type))
              next.mission.value=Math.min(num,next.mission.value);
          }
          setDraft(next);
        }catch(err){refresh();mapError(err);return;}
      }
      refresh();
    }
    function text(key,value){
      if(key==="note")note=value.slice(0,240);
      if(key==="work")title=value.slice(0,40);
      if(key==="title"||key==="goal")draft={...draft,[key]:value.slice(0,key==="title"?40:160)};
    }
    return {design,museum,breedView,act,change,text,append,paint,clear,cancel,load,goalText,verdict};
  }
  return {open,bookFormat,merge,compare,escape};
})();

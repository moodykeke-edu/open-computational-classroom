"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const text = (id, str) => { if ($(id).textContent !== str) $(id).textContent = str; };
  const pressed = (el, active) => el.setAttribute("aria-pressed",String(active));
  const params = new URLSearchParams(location.search);
  const boards = new Map(), svg = $("board");
  const labels = [...document.querySelectorAll("[data-en]")].map(el=>[el,el.textContent]);
  const arrows = [...document.querySelectorAll("[data-dir]")];
  const rates = [...document.querySelectorAll("[data-rate]")];
  const titles = new Map(MouseContests.ids.map(id=>{
    const {title, source} = MouseContests.get(id);
    return [id,{title,source}];
  }));
  let en = params.get("lang")==="en", book, cursor = null, showHint = params.get("manual")!=="1", zoom = false, known = false;
  let timer = null, watch = null, rate = 4, printing = false;
  const t = (zh, english) => en ? english : zh;
  const seconds = n => n.toFixed(2) + " s";
  const tell = msg => text("feedback",msg);
  const current = () => cursor===null ? book.state : ScoutBook.at(book,cursor);
  const directions = {N:["北","north"],E:["东","east"],S:["南","south"],W:["西","west"]};
  const direction = key => directions[key][Number(en)];
  const active = s => s.path.length>1;
  const label = id => titles.get(id).title[Number(en)];
  const coord = (s,p) => "("+p%s.size+", "+(s.size-1-Math.floor(p/s.size))+")";
  const bestTime = s => s.best===null ? "—" : s.best.toFixed(2);
  const name = run => run.kind==="sprint" ? t("冲刺","Sprint") : t("探路","Scout");
  const reason = run => run.reason==="timeout" ? t("超时","Timeout") :
    run.reason==="return" ? t("提前收车","Recalled") : t("到达","Arrived");

  globalThis.occIdeaSample=()=>{
    const s=current();
    const runs=[...s.history,{path:s.path,turns:s.turns,seconds:s.elapsed}];
    return {
      title:["探得多，是否就更值得？","Is more exploration worth it?"],
      labels:[["走过格数","Distinct cells"],["转弯数","Turns"],["用时秒","Seconds"]],
      names:runs.map((_,i)=>i===runs.length-1?["此刻","Live"]:["第 "+(i+1)+" 趟","Run "+(i+1)]),
      rows:runs.map(r=>[new Set(r.path).size,r.turns,r.seconds]),
      weight:[1,0,0],alternative:[1,-1,-1]
    };
  };

  function select(id) {
    halt(true);
    if (!boards.has(id)) boards.set(id,ScoutBook.create(id));
    book=boards.get(id);
    $("runs").dataset.key="";
    $("note").value=book.note;
    cursor=null; known=false;
    language();
  }

  function language() {
    document.documentElement.lang=t("zh-CN","en");
    document.title=label(book.state.id)+t(" · 未知迷宫"," · Blind maze")+" | OCC";
    for (const [el,zh] of labels) el.textContent=t(zh,el.dataset.en);
    const suffix=t("","?lang=en");
    $("home").href="mission.html"+suffix;
    $("atlas").href="atlas.html"+suffix;
    $("reveal").href="mission.html?mission=mouse&track="+book.state.id+t("","&lang=en");
    $("challengeLink").href="scout.html?track="+book.state.id+"&decision=1"+t("","&lang=en");
    $("inquiry").href="scout-inquiry.html?track="+book.state.id+t("","&lang=en");
    $("note").placeholder=t("这次我决定继续探索／立即冲刺，因为……我预计还能快……秒。","Explore again or sprint now? Explain your choice and estimate how much time you could save.");
    text("lang",t("English","中文"));
    text("source",titles.get(book.state.id).source[Number(en)]);
    $("tracks").setAttribute("aria-label",t("比赛迷宫","Competition maze"));
    $("seek").setAttribute("aria-label",t("按操作回看","Review actions"));
    for (const b of arrows) b.setAttribute("aria-label",t("向","Move ")+direction(b.dataset.dir));
    $("tracks").replaceChildren(...MouseContests.ids.map((id,i)=>{
      const b=document.createElement("button");
      b.textContent="0"+(i+1)+"　"+label(id);
      b.dataset.track=id;
      pressed(b,id===book.state.id);
      b.onclick=()=>{ if (book.state.id!==id) select(id); };
      return b;
    }));
    theme();
    const {size,pitch,id}=book.state;
    text("event",label(id)+"　"+size+" × "+size+"　/　"+Math.round(pitch*100)+t(" 厘米一格"," cm per cell"));
    redraw();
  }

  function theme() {
    text("theme",document.documentElement.classList.contains("dark")?t("亮屏","Light"):t("暗屏","Dark"));
  }

  function map(s,v) {
    const last = s.history.at(-1);
    const safe = known && !watch ? v.confirmed : null;
    const path = watch ? watch.path : safe ? safe.path : active(s) || !last ? s.path : last.path;
    const guide = showHint && !watch && !v.done ? v.guide : [];
    const {size,start,goals,visited,position,heading,walls}=s;
    ScoutMap.draw(svg,{size,start,goals,visited,position,heading,walls,known:s.known,
      path,guide,focus:zoom && !printing,en,pose:watch?.motion.at(watch.time)});
    text("trailLabel",watch?t("冲刺","Sprint"):safe?t("已知快路","Verified"):!active(s)&&last?t("上一趟","Last run"):t("走过","Trail"));
    text("pos",coord(s,s.position));
    pressed($("focus"),zoom);pressed($("hint"),showHint);pressed($("known"),!!safe);
    $("known").hidden=!v.confirmed || !!watch;
    $("hint").disabled=!!watch || v.done;
  }

  function updateDrive(s,v) {
    const locked = !!watch || cursor!==null;
    for (const button of arrows) {
      const key=button.dataset.dir;
      button.disabled=locked || !v.options.includes(key);
      button.classList.toggle("recommend",showHint && !locked && v.hint===key);
    }
    text("bearing",s.heading??"P");
    $("step").disabled=locked || !v.hint;
    $("fork").disabled=locked || !v.hint;
    $("auto").disabled=cursor!==null || (!watch && !timer && !v.hint);
    text("auto",timer?t("暂停","Pause"):watch?t("继续回放","Resume"):v.done?t("已结束","Finished"):
      active(s)?t("继续探路","Continue"):v.confirmed?t("再探一次","Explore again"):t("自动探路","Auto scout"));
    $("turnBack").disabled=locked || !v.canReturn;
    $("sprint").disabled=!watch && (locked || !v.canSprint);
    text("sprint",watch?t("结束回放","End playback"):v.canSprint?
      t("发车冲刺　","Sprint　")+seconds(v.confirmed.seconds):v.done?t("本局结束","Session over"):
      v.canReturn && v.confirmed ? t("先收车，再冲刺","Recall before sprinting"):
      v.confirmed ? t("冲刺时间不足","Not enough time") : t("探明通路后才能冲刺","Verify a path to unlock sprinting"));
    for(const b of rates) pressed(b,Number(b.dataset.rate)===rate);
  }

  function explain(s,v) {
    const last=s.history.at(-1), run=active(s), left=Scout.maxStarts-s.starts;
    const gap=v.confirmed ? Math.max(0,v.confirmed.seconds-v.optimistic.seconds) : null;
    const delta=gap===null?null:gap.toFixed(2);
    const status = cursor!==null ? t("复盘 · 第 "+cursor+" 步","Review · Action "+cursor) :
      watch?t("冲刺回放","Sprint replay"):v.done?t("已结算","Complete"):
      run?t("第 "+s.starts+" 趟 · 探路","Run "+s.starts+" · Scouting"):t("起点待发","At the start");
    text("mode",status);
    let title,help;
    if (watch) {
      title=t("看它在哪里刹车","Where does it brake?");
      help=t("只走已验证的边。回放倍速不影响比赛用时。","Only verified edges are used. Playback speed does not change the result.");
    } else if (v.done) {
      title=s.best===null ? t("机会用完，未留下冲刺成绩","No sprint on record"):
        t("最佳冲刺 ","Best sprint ")+seconds(s.best);
      help=t("回看发车记录。若把其中一次探路改成冲刺，结果会怎样？","Review the log. What if one scouting run had been a sprint?");
    } else if (run) {
      title=v.options.length===1?t("前面无路，掉头试试","Dead end. Turn back."):
        v.options.length>=3?t("到岔口了，往哪边？","Which way at this fork?"):
        s.verifying?t("捷径能走通吗？","Is the shortcut open?"):t("每到一格，看清四边","Sense all four sides");
      const open=v.options.map(direction).join(t("、",", "));
      help=t("可往"+open+"。","Open to "+open+". ")+(showHint&&v.hint?
        t("建议向"+direction(v.hint)+"，橙色虚线还要沿途验证。","Try "+direction(v.hint)+". The dashed path is provisional."):
        t("用方向键驾驶，或让电子鼠自动探路。","Use the arrow keys or auto scout."));
    } else if (v.confirmed) {
      title=left===1?t("最后一次发车","One start left"):gap<1e-8?t("还值得继续探吗？","Keep scouting?"):
        t("继续找捷径，还是马上冲刺？","Explore or sprint now?");
      help=left===1?t("再探一次会用完机会，探路用时不计成绩。","Another scout uses the final start and scores no time."):
        t("现在冲刺能留下成绩。再探一次，要用掉时间和一次发车。","Sprinting records a result. Scouting may improve it but costs time and a start.");
    } else {
      title=t("看不见墙，怎样找到终点？","Can you find the goal without a map?");
      help=last?t("已有探测结果保留。继续靠近金色目标区。","The map stays. Head toward the gold cells."):
        t("从左下角出发。只有走到一格，才能探明它的四边。按方向键或点“走一步”。",
          "Start at the lower left. Each cell reveals its four sides. Use arrows or One step.");
    }
    text("challenge",title);text("decision",help);
    text("explain",gap===null?
      t("暂把未知处当通道，算出冲刺最快可能用时。发现新墙，这个下界可能上升。","The lower bound assumes unseen edges are open. New walls may raise it."):
      gap<1e-8?t("两者相等。即使剩下的边全部畅通，冲刺也不会更快。","The bounds meet. Even opening every unseen edge cannot improve the sprint."):
      t("若未知处都可通过，最多还能快 "+delta+" 秒。能否兑现，要实际探路。","At most "+delta+" s could be saved if all unseen edges were open. Test that assumption."));
    text("reason",t("试着用剩余秒数、未用发车次数和可能节省的秒数说明选择。","Use the time left, remaining starts and potential saving as evidence."));
  }

  function message(s,v) {
    if (cursor!==null) return t("正在回看，回到现场后继续驾驶。","Review only. Return to live to drive.");
    if (watch) return "";
    if (v.done) return s.used>=s.limit?t("模拟时间耗尽。","Time exhausted."):t("五次发车已用完。","All five starts used.");
    if (v.canReturn && v.confirmed && s.starts===Scout.maxStarts-1 && v.remaining<v.confirmed.seconds+5)
      return t("注意时间。若要留出冲刺机会，请尽快收车。","Recall soon to leave time for a sprint.");
    if (!active(s) && s.history.length) {
      const last=s.history.at(-1);
      return t("第 "+s.starts+" 趟","Run "+s.starts)+" · "+name(last)+" · "+reason(last)+" · "+seconds(last.seconds)+t("，已复位。",". Back at start.");
    }
    return t("时间按模拟行驶与探测扣除，讨论时不倒计时。","Only simulated driving and sensing cost time. Pause to discuss.");
  }

  function log(s) {
    const runs=$("runs"), index=cursor??book.actions.length;
    $("seek").max=book.actions.length; $("seek").value=index;
    $("seek").disabled=!book.actions.length || !!watch;
    $("prev").disabled=!index || !!watch;
    $("live").disabled=cursor===null;
    text("index",index+" / "+book.actions.length);
    $("note").readOnly=cursor!==null;
    const key=[en,s.history.length,s.id].join("/");
    if (runs.dataset.key===key) return;
    runs.dataset.key=key;
    runs.replaceChildren();
    if (!s.history.length) {
      const row=runs.insertRow(), empty=row.insertCell();
      empty.colSpan=7;empty.className="empty";empty.textContent=t("发车后，每趟的结果会记在这里。","Completed runs will appear here.");
    }
    let end=0, first=null, cost=0, latest=null;
    s.history.forEach((run,i)=>{
      const row=runs.insertRow();
      if (run.kind==="sprint" && run.seconds===s.best) row.className="lead";
      end+=run.kind==="sprint"?1:run.path.length-1+Number(run.reason==="return");
      if (run.reason==="timeout") end=book.actions.length;
      const route=Scout.view(ScoutBook.at(book,end)).confirmed;
      if (first!==null && run.kind==="scout") cost+=run.seconds;
      if (route) { latest=route.seconds; first??=latest; }
      for (const item of [(i+1)+" · "+name(run),run.path.length-1,run.turns,seconds(run.seconds),
        route?seconds(route.seconds):"—",reason(run)]) row.insertCell().textContent=item;
      const frame=end, b=document.createElement("button");
      b.textContent=t("看路线","Review");
      b.onclick=()=>{
        rewind(frame);
        if (run.kind==="sprint") replay(run);
        $("playground").scrollIntoView({block:"start"});
      };
      row.insertCell().append(b);
    });
    text("compare",cost>0?
      t("首次连通后多花 "+cost.toFixed(2)+" 秒探路，已知最快路线缩短了 "+(first-latest).toFixed(2)+" 秒。",
        "After the first connection, "+seconds(cost)+" of scouting cut the verified time by "+seconds(first-latest)+"."):
      t("可冲用时按这一趟结束时确认的通道计算。","Verified times use only passages known at the end of each run."));
  }

  function redraw(info="") {
    const s=current(),v=Scout.view(s);
    document.body.classList.toggle("review",cursor!==null);
    text("budget",v.remaining.toFixed(2));text("best",bestTime(s));
    $("budget").classList.toggle("warn",v.remaining<60);
    text("count",s.starts+" / "+Scout.maxStarts);
    $("slots").innerHTML=Array.from({length:Scout.maxStarts},(_,i)=>i<s.starts?'<i class="used"></i>':'<i></i>').join("");
    const total=2*s.size*(s.size-1), knownEdges=total-v.unknown;
    text("coverage",t("探明格边 ","Known edges ")+knownEdges+" / "+total);
    $("progress").firstElementChild.style.width=100*knownEdges/total+"%";
    text("elapsed",active(s)?(s.path.length-1)+t(" 步 · "," steps · ")+seconds(s.elapsed):
      s.visited.filter(Boolean).length+t(" 格已到达"," cells visited"));
    text("safe",v.confirmed?seconds(v.confirmed.seconds):t("未连通","No path"));
    text("hope",seconds(v.optimistic.seconds));
    if (!v.confirmed) known=false;
    map(s,v); explain(s,v); updateDrive(s,v);
    log(s);tell(info||message(s,v));
    if (watch) showTime();
  }

  function rewind(k) {
    halt(true);
    cursor=k===book.actions.length?null:k;
    known=false;redraw();
  }

  function halt(clear=false) {
    if (timer!==null) cancelAnimationFrame(timer);
    timer=null;
    if (clear) watch=null;
  }

  function showTime() {
    const pose=watch.motion.at(watch.time);
    ScoutMap.move(svg,pose);
    text("pos",seconds(watch.time)+" / "+seconds(watch.seconds));
    tell(pose.speed.toFixed(2)+" m/s　"+(pose.phase==="turn"?t("停车转向","Turning"):t("冲刺回放","Sprint replay")));
  }

  function replay(run) {
    halt(true);
    const s=current(), kin=Maze.Engine.mouseKinematics(s.config,s);
    const motion=mouseMotion(kin.timing(run.path),kin.accel,s.config.turn,id=>ScoutMap.center(s.size,id));
    watch={path:run.path,seconds:run.seconds,motion,time:0};
    play(false);
  }

  function play(untilFork) {
    if (timer!==null) { halt(); redraw();return; }
    let last=performance.now(), credit=0;
    function frame(now) {
      const duration=Math.min(250,now-last)*rate/1000;
      last=now;
      if (watch) {
        watch.time=Math.min(watch.seconds,watch.time+duration);
        if (watch.time>=watch.seconds) { halt(true);redraw();return; }
        showTime();
      } else {
        credit+=duration;
        let moved=false, info="";
        for (let i=0; i<6; i++) {
          const s=book.state, v=Scout.view(s);
          if (!v.hint) { halt();redraw();return; }
          const nextCost=Scout.travel(s,v.hint).cost;
          if (credit<nextCost) break;
          credit-=nextCost;
          info=advance(v.hint);
          moved=true;
          const after=Scout.view(book.state);
          const fork=untilFork && after.options.length!==2;
          const reroute=info && $("breakWall").checked;
          if (!active(book.state) || !after.hint || fork || reroute) {
            halt();
            redraw(reroute ? info : fork && active(book.state) ? t("已停下。选一个方向，或继续自动探路。","Stopped. Pick a direction or resume.") : "");
            return;
          }
        }
        if (moved) redraw(info);
      }
      timer=requestAnimationFrame(frame);
    }
    timer=requestAnimationFrame(frame);
    redraw();
  }

  function advance(action) {
    const before=Scout.view(book.state);
    const s=ScoutBook.play(book,action);
    known=false;
    if (!active(s)) return "";
    if (before.hint===action && before.guide.length>2 && s.walls[s.position] &
        (1<<[-s.size,1,s.size,-1].indexOf(before.guide[2]-s.position))) {
      return t("新墙挡住原计划，已从当前位置重新找路。","A new wall blocked the plan. Recalculated from here.");
    }
    return "";
  }

  function ask(title,body,yes,fn) {
    const dlg=$("confirm");
    text("confirmTitle",title);text("confirmBody",body);text("accept",yes);
    $("cancel").onclick=()=>dlg.close();
    $("accept").onclick=()=>{dlg.close();fn();};
    dlg.showModal();
  }

  function drive(action) {
    if (cursor!==null || watch || $("confirm").open) return;
    const s=book.state,v=Scout.view(s);
    if (action==="auto" && timer!==null) {halt();redraw();return;}
    if (!v.canScout) return;
    if (directions[action] && !v.options.includes(action)) {
      halt();
      redraw(t("这个方向有墙，换个方向。","A wall blocks that direction."));
      return;
    }
    if (!v.hint && !directions[action]) return;
    halt();
    const go=()=>{
      if (action==="auto" || action==="fork") play(action==="fork");
      else redraw(advance(action==="step"?v.hint:action));
    };
    if (!active(s) && s.starts===Scout.maxStarts-1 && v.canSprint) {
      ask(t("最后一次发车","Final start"),t("探路会用掉最后一次机会。若想记录冲刺成绩，请取消后选择发车冲刺。",
        "Scouting spends the final start. Cancel to score a sprint instead."),t("仍要探路","Scout anyway"),go);
    } else go();
  }

  $("auto").onclick=()=>watch?play(false):drive("auto");
  $("step").onclick=()=>drive("step");
  $("fork").onclick=()=>drive("fork");
  for (const button of arrows) button.onclick=()=>drive(button.dataset.dir);
  for (const button of rates) button.onclick=()=>{
    rate=Number(button.dataset.rate);
    updateDrive(current(),Scout.view(current()));
  };
  $("turnBack").onclick=()=>{
    halt();redraw();
    ask(t("提前收车？","Recall early?"),t("地图会保留，已消耗的时间和发车次数照计。","Keep the map. Time and starts spent remain used."),
      t("收车","Recall"),()=>{ScoutBook.play(book,"return");redraw();});
  };
  $("sprint").onclick=()=>{
    if (watch) {halt(true);redraw();return;}
    if (cursor!==null || !Scout.view(book.state).canSprint) return;
    ScoutBook.play(book,"sprint");
    known=false;
    replay(book.state.history.at(-1));
  };
  $("seek").oninput=()=>rewind(Number($("seek").value));
  $("prev").onclick=()=>rewind(Math.max(0,(cursor??book.actions.length)-1));
  $("live").onclick=()=>rewind(book.actions.length);
  $("note").oninput=()=>{book.note=$("note").value;};
  $("hint").onclick=()=>{showHint=!showHint;redraw();};
  $("known").onclick=()=>{known=!known;redraw();};
  $("focus").onclick=()=>{zoom=!zoom;redraw();};
  $("theme").onclick=()=>{document.documentElement.classList.toggle("dark");theme();};
  $("lang").onclick=()=>{en=!en;language();};
  $("reset").onclick=()=>{
    halt(true);redraw();
    ask(t("重开当前赛图？","Restart this maze?"),t("清除本图的探测、成绩和笔记。其他赛图不受影响。","Clear this map, results and note. Other mazes stay intact."),
      t("重开","Restart"),()=>{const id=book.state.id;boards.delete(id);select(id);});
  };

  function pause() {
    if (timer!==null) { halt();redraw(); }
  }
  $("save").onclick=()=>{
    pause();
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(ScoutBook.save(book))],{type:"application/json"}));
    a.download="occ-scout-"+book.state.id+".json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    tell(t("存档包含完整现场和笔记。","Saved the live session and note."));
  };
  $("open").onclick=()=>{pause();$("file").click();};
  $("file").onchange=async()=>{
    const file=$("file").files[0];
    if (!file) return;
    $("file").value="";
    try {
      if (file.size>65536) throw Error("Record too large");
      const copy=ScoutBook.open(JSON.parse(await file.text()));
      const id=copy.state.id;
      const apply=()=>{
        boards.set(id,copy);
        select(id);
        tell(t("已按发车动作重建赛况。","Restored from recorded actions."));
      };
      const old=boards.get(id);
      if (old && (old.actions.length || old.note)) {
        ask(t("读取存档","Load record"),label(id)+t("已有进度，读取会替换这张图的记录和笔记。"," has progress. Replace its runs and note?"),
          t("读取并替换","Replace"),apply);
      } else apply();
    } catch {
      tell(t("文件无效，已保留原来的赛况。","Invalid record. Your session is unchanged."));
    }
  };
  $("print").onclick=()=>window.print();
  window.onbeforeprint=()=>{
    halt(true);
    printing=true;
    text("printNote",book.note || t("我的预测与证据　____________________________________________","My prediction and evidence ____________________________________"));
    redraw();
  };
  window.onafterprint=()=>{printing=false;redraw();};
  document.addEventListener("visibilitychange",()=>{if (document.hidden) pause();});
  window.addEventListener("pagehide",pause);
  document.onkeydown=e=>{
    if (e.metaKey || e.altKey || e.ctrlKey || $("confirm").open || $("preparing").open || /TEXTAREA|INPUT|SELECT/.test(e.target.tagName)) return;
    const dir={ArrowUp:"N",ArrowRight:"E",ArrowDown:"S",ArrowLeft:"W"}[e.key];
    if (dir) { e.preventDefault();drive(dir); }
    if (e.key==="PageDown" || e.key==="PageUp") {
      e.preventDefault();
      if (watch) return;
      if (e.key==="PageUp") $("prev").click();
      else if (cursor!==null) rewind(cursor+1);
      else drive("step");
    }
    if (e.key===" " && e.target.tagName!=="BUTTON") {
      e.preventDefault();if (!e.repeat) $("auto").click();
    }
  };
  // 为各组重放相同的探测动作，到决策点就停下。每一格仍由传感器按行驶顺序探明。
  function prepare(id) {
    const runs={jp22c:1,jp22s:4,jp22:3}[id], copy=ScoutBook.create(id);
    const dialog=$("preparing");
    text("waiting",t("正在重放探路过程","Replaying the opening runs"));
    $("skipIntro").onclick=()=>dialog.close();
    dialog.showModal();
    function batch() {
      if (!dialog.open) return;
      const until=performance.now()+28;
      for (let i=0;i<40 && copy.state.history.length<runs;i++) {
        ScoutBook.play(copy,"auto");
        if (performance.now()>=until) break;
      }
      text("built",copy.state.history.length+" / "+runs+t(" 趟　"," runs · ")+copy.actions.length+t(" 步"," steps"));
      if (copy.state.history.length<runs) return requestAnimationFrame(batch);
      dialog.close();
      boards.set(id,copy);
      select(id);
      tell(t("已完成 "+runs+" 趟探路。先写下你的判断，再决定下一次发车。",
        runs+" scouting runs completed. Record your prediction before the next start."));
    }
    requestAnimationFrame(batch);
  }
  select(titles.has(params.get("track"))?params.get("track"):MouseContests.ids[0]);
  if (params.get("decision")==="1") prepare(book.state.id);
})();

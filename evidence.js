"use strict";

const evidenceLab=(()=>{
  const version="occ-evidence-1",n=8;
  const modes=["sequence","odd","count"];
  const initial=()=>({source:"01101001",mask:0,mode:"sequence",prediction:"",revision:""});
  let draft=initial(),pending=draft.source,shown=false,dirty=false,serial=0;

  function check(input){
    if(!input||typeof input.source!=="string"||!/^[01]{8}$/.test(input.source)||
      !Number.isInteger(input.mask)||input.mask<0||input.mask>=1<<n||!modes.includes(input.mode)||
      ![input.prediction,input.revision].every(v=>typeof v==="string"&&v.length<=600))
      throw new Error("Trial conditions");
    const {source,mask,mode,prediction,revision}=input;
    return {source,mask,mode,prediction,revision};
  }
  function compare(input){
    const {source,mask,mode}=check(input);
    const flag=Array.from(source,(v,i)=>Number(v)^((mask>>i)&1)).join("");
    const observe=bits=>mode==="count"?String(bits.split("1").length-1):
      mode==="odd"?Array.from(bits,(v,i)=>i%2?"·":v).join(""):bits;
    // A is driven by the flag. B gets the same upstream signal as the flag.
    const a=observe(flag),b=observe(source);
    return {flag,baseline:source,a,b,distinguishable:a!==b};
  }
  function pack(input){
    const trial=check(input);
    if(!trial.mask)throw new Error("No intervention");
    return {version,trial,expected:compare(trial)};
  }
  function restore(data){
    if(data?.version!==version)throw new Error("Trial version");
    const value=pack(data.trial);
    if(!data.expected||Object.entries(value.expected).some(([key,v])=>data.expected[key]!==v))
      throw new Error("Trial evidence");
    return value.trial;
  }

  function show(){
    serial++;
    const $=id=>document.getElementById("ev-"+id);
    const label=mode=>({
      sequence:say("逐拍记录","Every beat"),
      odd:say("只记奇数拍","Odd beats"),
      count:say("只记亮灯总数","Total only")
    })[mode];
    const lamp=(v,i)=>{
      const title=say("第 "+(i+1)+" 拍","Beat "+(i+1))+" · "+
        (v==="·"?say("未观察","not observed"):v==="1"?say("亮","on"):say("灭","off"));
      return `<span class="ev-lamp" data-lit="${v}" role="img" aria-label="${title}" title="${title}">${v==="·"?"?":v}</span>`;
    };
    const flag=(v,i)=>{
      const top=v==="1"?4:18,changed=Boolean(draft.mask&(1<<i));
      const title=say("第 "+(i+1)+" 拍，旗"+(v==="1"?"升":"降")+"，点击翻转",
        "Beat "+(i+1)+", flag "+(v==="1"?"up":"down")+", toggle");
      return `<button data-beat="${i}" aria-label="${title}" aria-pressed="${changed}" title="${title}">
        <svg viewBox="0 0 31 38" aria-hidden="true"><path d="M6 3v32H2h9" fill="none" stroke="currentColor" stroke-width="2"/>
        <path d="M7 ${top}l22 7-22 7z" fill="currentColor"/></svg><span>${v}</span></button>`;
    };
    const track=(name,html)=>`<div class="ev-track"><b>${name}</b>${html}</div>`;
    const lamps=bits=>bits.length===1?`<strong class="ev-total">${bits} / 8</strong>`:Array.from(bits,lamp).join("");
    const readout=(r)=>{
      if(!shown&&draft.mask)return say("已翻旗。控制器仍发出原指令，运行干预后再比较两塔。","Flags changed. Run the intervention with the same controller to compare the lamps.");
      if(!shown)return say("先翻转一面旗。保持控制器的指令不变，再比较两座灯塔。","Flip one flag. Keep the controller fixed and compare both lighthouses.");
      if(!r.distinguishable)return say("这份记录里，两塔的读数相同。保留干预，改为逐拍观察，差异藏在哪一拍？",
        "The readings match. Keep the intervention and inspect every beat. Where is the difference hiding?");
      return say("当前记录能区分两座灯塔。想办法让它们看起来相同，同时至少翻转一面旗。","These readings distinguish the towers. Can you hide the difference while keeping at least one flag flipped?");
    };
    content.innerHTML=`<section class="ev-lab">
      <div class="ev-lead"><div><h1>${say("旗升了，灯就会亮吗？","Does the flag switch on the lamp?")}</h1>
      <p>${say("两座灯塔的旗和灯总是同步。也许旗控制灯，也许控制器分别驱动旗和灯。怎样区分这两种接法？",
        "Both towers light up whenever their flags rise. Does the flag control the lamp, or does one controller drive both? How could you tell?")}</p></div>
      <a class="textlink" href="#labs">${say("回到课堂","Back to class")}</a></div>
      <div class="ev-stage"><div class="ev-board">
        <div class="ev-track ev-ticks"><b>${say("拍次","Beat")}</b>${Array.from({length:n},(_,i)=>`<span>${i+1}</span>`).join("")}</div>
        <div id="ev-rows"></div>
        <p id="ev-reading" role="status"></p>
        <div class="buttons"><button id="ev-try" class="primary"></button>
          <button id="ev-reset">${say("撤销翻旗","Undo flips")}</button></div>
      </div><div class="ev-side">
        <label>${say("先写预测","Make a prediction")}<textarea id="ev-predict" rows="2" maxlength="600" placeholder="${say("如果只翻转第 2 拍的旗……","If I flip just the second flag…")}"></textarea></label>
        <label>${say("干预后，观察者如何记灯？","How will you record the lamps?")}
          <select id="ev-mode">${modes.map(mode=>`<option value="${mode}">${label(mode)}</option>`).join("")}</select></label>
        <label>${say("控制器的八拍指令","Eight controller bits")}<input id="ev-input" inputmode="numeric" maxlength="8" autocomplete="off"></label>
        <div class="buttons"><button id="ev-apply">${say("换用这组指令","Apply new sequence")}</button></div>
        <small>${say("1 表示升旗或亮灯，0 表示降旗或熄灯。问号表示该拍未记录。","1 means up or on, 0 means down or off. A question mark marks an unobserved beat.")}</small>
      </div></div>
      <div class="ev-reflect"><div>
        <h2>${say("怎样让同伴相信你的解释？","What would convince a classmate?")}</h2>
        <label>${say("引用一拍或一组读数。若当时没有翻旗，灯会怎样？","Cite one beat or a count. What would have happened without the flip?")}
        <textarea id="ev-revision" rows="3" maxlength="600"></textarea></label>
        <div class="buttons"><button id="ev-save" class="primary">${say("保存复验包","Save trial")}</button>
        <button id="ev-open">${say("打开复验包","Open trial")}</button><input id="ev-file" type="file" accept=".json" hidden></div>
        <output id="ev-msg" role="status"></output>
        <small>${say("只在本页暂存。文件包含两段文字，分享前请移除个人信息。","Page memory only. Remove personal details from both notes before sharing.")}</small>
      </div><div>
        <details id="ev-reveal"><summary>${say("打开接线盒，核对假设","Inspect the wiring")}</summary>
        <p>${say("A 塔由控制器驱动旗，灯读取旗的位置。B 塔的旗和灯分别读取同一条指令。手动翻旗只覆盖旗的位置。两塔都没有延迟，其他原因暂不纳入模型。",
          "In A, the controller sets the flag and the lamp reads the flag. In B, both read the controller. A manual flip changes the flag alone. These models assume no delay and no other causes.")}</p></details>
        <h3>${say("换个问题","Try another case")}</h3>
        <p>${say("铃声和走廊灯总在同一刻启动。怎样区分声控开关和共用定时器？写出两种接法对同一次干预的不同预测。","A bell and a corridor light start together. How could you distinguish sound control from a shared timer? Predict both outcomes for the same intervention.")}</p>
        <a class="textlink" href="universe.html?model=custom&panel=info${en?"&lang=en":""}">${say("继续追问：三份一致的消息可靠吗？","Can three matching messages be wrong?")}</a>
      </div></div>
    </section>`;
    const message=text=>{$("msg").textContent=text;};
    function redraw(){
      const r=compare(draft);
      const flags=Array.from(r.flag,flag).join("");
      const empty='<span class="ev-wait">'+say("等待干预","Awaiting test")+'</span>';
      $("rows").innerHTML=
        track(say("原指令","Signal"),Array.from(r.baseline,v=>`<span>${v}</span>`).join(""))+
        track(say("原灯 A、B","Both before"),lamps(r.baseline))+
        track(say("点旗翻转","Flip flags"),flags)+
        track(say("灯 A","Lamp A"),shown?lamps(r.a):empty)+track(say("灯 B","Lamp B"),shown?lamps(r.b):empty);
      $("reading").textContent=readout(r);
      $("try").disabled=!draft.mask||shown;
      $("try").textContent=shown?say("已完成干预","Test complete"):say("运行干预","Run intervention");
      $("save").disabled=!shown||pending!==draft.source;
      $("try").disabled||=pending!==draft.source;
      $("reset").disabled=!draft.mask;
      for(const button of $("rows").querySelectorAll("button[data-beat]")){
        button.onclick=()=>{
          const i=Number(button.dataset.beat);
          edit();draft.mask^=1<<i;shown=false;redraw();
          $("rows").querySelector('[data-beat="'+i+'"]').focus({preventScroll:true});
        };
      }
    }
    function pendingNotice(){
      message(pending!==draft.source?say("新指令尚未应用，图中保留原指令。","Pending input. The board still shows the original sequence."):"");
    }
    function edit(){serial++;dirty=true;pendingNotice();}
    function populate(){
      $("predict").value=draft.prediction;$("revision").value=draft.revision;
      $("input").value=pending;$("mode").value=draft.mode;pendingNotice();
      redraw();
    }
    $("predict").oninput=()=>{edit();draft.prediction=$("predict").value;};
    $("revision").oninput=()=>{edit();draft.revision=$("revision").value;};
    $("mode").onchange=()=>{edit();draft.mode=$("mode").value;redraw();};
    $("input").oninput=()=>{
      pending=$("input").value;edit();redraw();
    };
    $("apply").onclick=()=>{
      if(!/^[01]{8}$/.test($("input").value)){
        message(say("请输入恰好八个 0 或 1。","Enter exactly eight zeros or ones."));return;
      }
      draft.source=pending=$("input").value;edit();shown=false;redraw();
    };
    $("try").onclick=()=>{if(draft.mask){edit();shown=true;redraw();}};
    $("reset").onclick=()=>{edit();draft.mask=0;shown=false;redraw();};
    $("save").onclick=()=>{
      if(!shown)return;
      if($("input").value!==draft.source){
        message(say("请先应用新指令或改回原指令。","Apply the new sequence or restore the current input first."));return;
      }
      zgDownload("occ-evidence.json","application/json",JSON.stringify(pack(draft)));dirty=false;
    };
    $("open").onclick=()=>$("file").click();
    $("file").onchange=async()=>{
      const input=$("file"),file=input.files[0];input.value="";
      if(!file)return;
      const token=++serial;
      try{
        if(file.size>16384)throw new Error("File size");
        const trial=restore(JSON.parse(await file.text()));
        if(token!==serial||!input.isConnected)return;
        if(dirty&&!window.confirm(say("用已复验的实验替换当前草稿？","Replace this draft with the verified trial?")))return;
        draft=trial;pending=trial.source;dirty=false;shown=true;populate();
        message(say("原指令、翻旗和两塔读数已复算。","Controller, flips and both readings verified."));
      }catch{
        if(token===serial&&input.isConnected)message(say("复验失败，保留当前实验。","Verification failed. Current trial retained."));
      }
    };
    populate();
  }
  return {show,initial,compare,pack,restore};
})();

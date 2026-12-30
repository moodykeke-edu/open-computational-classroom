"use strict";
const triedTriples=new Set();
function transferSketch(key){
  if(key==="materials"){
    const grid=`<table>${"<tr><td></td><td></td><td></td></tr>".repeat(2)}</table>`;
    return `<div class="sketch-pair">${say("交换前","Before")}${grid} → ${say("交换后","After")}${grid}</div>`;
  }
  if(key==="proof")return `<table class="truth-paper"><tr><th>${say("输入","Input")}</th>
    ${Array.from({length:8},(_,i)=>`<th>${transferBits(key,7-i)}</th>`).join("")}</tr>
    ${[90,94].map(rule=>`<tr><th>${rule}</th>${"<td></td>".repeat(8)}</tr>`).join("")}</table>`;
  return `<div class="space">${printLines(2)}</div>`;
}
function transferPaper(key,stages){
  const page=transfers[key],num=serialNo(transferKeys.indexOf(key)+1);
  const table=`<table><thead><tr><th>${say("条件","Trial")}</th>${page.columns.map(c=>`<th>${t(c)}</th>`).join("")}</tr></thead>
    <tbody>${page.trials.map(row=>`<tr><th>${row[1+Number(en)]}</th>${"<td></td>".repeat(page.columns.length)}</tr>`).join("")}</tbody></table>`;
  const prompts=[t(page.problem),t(page.instruction),t(page.change),t(page.ask)];
  return `<section class="worksheet inquiry-print transfer-paper">${printHeader(say("迁移挑战","Transfer"),t(lesson(page.lesson).field),"T"+num)}
    <div class="sheet-title"><h2>${t(page.title)}</h2><span>${say("组别","Group")}</span></div>
    ${prompts.map((prompt,i)=>`<div class="step"><h3><b>${serialNo(i+1)}</b>${stages[i]}</h3><p>${prompt}</p>
      ${i===1?table:i===2?transferSketch(key):`<div class="space">${printLines(i===3?3:2)}</div>`}</div>`).join("")}
    ${printFooter(num+" / "+serialNo(transferKeys.length))}</section>`;
}
function transferView(target){
  const key=transferKeys.includes(target)?target:transferKeys[0],id="T-"+key,page=transfers[key];
  const labels=transferLabels(key,en),last=labels.length-1;
  const stages=[say("先做判断","Predict"),say("对照两次实验","Compare two trials"),say("改变一个条件","Change one condition"),say("用数据说明理由","Explain with evidence")];
  const heading=i=>`<h2><b>${serialNo(i+1)}</b>${stages[i]}</h2>`;
  const response=i=>`<label>${labels[i]}<textarea rows="${i?4:2}" maxlength="600" data-line="${i}"></textarea></label>`;
  const built=key==="materials"||key==="proof";
  const cells=key==="materials"?6:3;
  content.innerHTML=`<div class="xfer noprint" data-transfer="${key}">
    <div class="tabs"><a href="#path/${key}">← ${t(sections.path)}</a>${transferKeys.map((k,i)=>
      `<a href="#transfer/${k}" ${key===k?'aria-current="page"':""}>T${serialNo(i+1)} · ${t(lesson(transfers[k].lesson).field)}</a>`).join("")}</div>
    ${intro(t(page.title),t(page.problem))}
    <section class="phase">${heading(0)}
      <aside class="recall" data-recall="${page.returnTo}" hidden>
        <strong>${t(lesson(page.returnTo).title)} · ${say("上次的解释","Earlier reasoning")}</strong>
        <p></p>${say("在这个问题中，哪些条件仍然成立？","Which conditions still hold here?")}
      </aside>${response(0)}</section>
    <section class="phase">${heading(1)}<p>${t(page.instruction)}</p>
      <div class="trial-pair">${page.trials.map(([slug,zh,eng],i)=>`<div>
        <a class="primary" href="${lessonUrl(page.lesson)}#trial-${slug}" target="_blank" rel="noopener">${say("打开实验","Open trial")} · ${say(zh,eng)} ↗</a>
        <div class="readings">${page.columns.map((column,j)=>{
          const pos=1+i*page.columns.length+j;
          return `<label>${t(column)}<input inputmode="decimal" maxlength="15" aria-label="${labels[pos]}" data-line="${pos}"></label>`;
        }).join("")}</div></div>`).join("")}</div>
      <div class="buttons"><button data-check>${say("核对读数","Check readings")}</button><span role="status" data-check-msg></span></div>
      <details><summary>${say("读数提示","Reading tip")}</summary>${t(page.hint)}</details>
    </section>
    <section class="phase">${heading(2)}<p>${t(page.change)}</p>
      <div class="trial-board">
        <div><strong id="control-label">${t(page.control)}</strong>
          ${built?`<div class="trial-grid" role="group" aria-labelledby="control-label">${Array.from({length:cells},(_,i)=>`<button data-cell="${i}"></button>`).join("")}</div>
            <small>${key==="materials"?say("依次点两块互换，再点原块可取消。","Pick two tiles to swap. Pick the same tile to cancel."):say("点击翻转黑白。","Select a cell to flip it.")}</small>`:
          `<div class="scale"><input type="range" aria-labelledby="control-label" min="1" max="${page.max}" step="1"><b></b></div>`}
        </div>
        <div><div data-results role="status"></div><div class="buttons"><button data-reset>${say("还原条件","Reset condition")}</button></div></div>
        ${key==="proof"?`<div class="truth-log"><small>${say("本次试过的输入 · 下排为 90 / 94 的输出","Inputs tried here · outputs for 90 / 94 below")}</small>
          <div>${Array.from({length:8},(_,i)=>`<span>${transferBits(key,7-i)}<b data-truth="${7-i}">—</b></span>`).join("")}</div>
          <div class="buttons"><button data-append>${say("把对照表写入说明","Add table to my explanation")}</button><small role="status"></small></div></div>`:""}
      </div>
    </section>
    <section class="phase">${heading(3)}<p>${t(page.ask)}${methodNote("socrates")}</p>${response(last)}
      <details><summary>${say("进一步思考","Go further")}</summary>${t(page.further)}${methodNote(page.method)}</details>
      ${key==="proof"?`<p><a class="textlink" href="#investigation/rules">${say("从图案反推规则","Inferring a rule from its pattern")} →</a></p>`:""}
      ${growthButton(id)}
      <div class="buttons"><button data-md>${say("下载我的记录 MD","Download my work as MD")}</button>
        <button data-paper>${say("打印空白挑战单","Print blank sheet")}</button>
        ${editLink("transfer",key,say("编辑空白稿","Edit blank copy"))}</div>
      <small>${say("只在本页暂存，刷新前请下载。勿填写个人信息。","Drafts stay in this tab. Download before refreshing. Omit personal details.")}</small>
    </section></div>`+transferPaper(key,stages);
  wireInquiries();
  wireGrowth();
  for(const host of content.querySelectorAll("[data-transfer]")){
    const lines=drafts.get(id)??Array(labels.length).fill("");
    const get=selector=>host.querySelector(selector),msg=get("[data-check-msg]");
    const fields=[...host.querySelectorAll("[data-line]")],expected=page.readings.flat();
    for(const input of fields){
      const pos=Number(input.dataset.line);
      input.value=lines[pos];
      input.oninput=()=>{
        lines[pos]=input.value;
        drafts.set(id,lines);
        if(pos>0&&pos<last){
          input.removeAttribute("aria-invalid");
          msg.textContent="";
        }
      };
    }
    get("[data-check]").onclick=()=>{
      const errors=[];
      for(const input of fields){
        const pos=Number(input.dataset.line);
        if(pos===0||pos===last)continue;
        const wrong=transferNumber(lines[pos])!==expected[pos-1];
        input.setAttribute("aria-invalid",String(wrong));
        if(wrong)errors.push(labels[pos]+(lines[pos].trim()?say(" 待复查"," recheck"):say(" 未填"," missing")));
      }
      msg.textContent=errors.length?errors.join(say("，",", ")):say("读数吻合。换一个条件，原来的判断还成立吗？","Readings match. Does your claim survive a change?");
    };
    get("[data-paper]").onclick=()=>window.print();
    get("[data-md]").onclick=()=>{
      const bad=invalidGrowthReading(key,lines);
      if(bad>=0){
        msg.textContent=labels[bad]+say(" 格式无效，未测可留空。"," is invalid. Leave unmeasured values blank.");
        const field=get(`[data-line="${bad}"]`);
        if(field){
          field.setAttribute("aria-invalid","true");
          field.focus();
        }
        return;
      }
      zgDownload("OCC-"+id+"-"+(en?"en":"zh")+".md","text/markdown;charset=utf-8",
        occMaterial.make("transfer",key,en,false,lines));
    };
    wireTrial(host,key,lines);
  }
}
function wireTrial(host,key,lines){
  const page=transfers[key],slot=lines.length-2;
  const buttons=[...host.querySelectorAll("[data-cell]")],slider=host.querySelector("input[type=range]");
  const output=host.querySelector("[data-results]");
  let n=trialSetting(key,lines[slot]),chosen=-1;
  const bar=(label,v,max)=>`<div class="trial-bar"><span>${label}</span><i><i style="width:${v/max*100}%"></i></i><b>${v}</b></div>`;
  function update(){
    const {a,b,hit}=trialResult(key,n);
    let chart="";
    if(slider){
      slider.value=n;
      slider.nextElementSibling.textContent=n;
      chart=key==="search"?bar(say("短路线（元）","Short"),a,16)+bar(say("长路线（元）","Long"),b,16):
        bar(say("总差 mm","Gap mm"),a,1.2)+bar(say("上限 mm","Limit mm"),b,1.2);
    }else{
      const bits=transferBits(key,n);
      if(key==="proof"){
        triedTriples.add(n);
        for(const input of triedTriples){
          const row=trialResult(key,input);
          host.querySelector(`[data-truth="${input}"]`).textContent=row.a+" / "+row.b;
        }
      }
      buttons.forEach((el,i)=>{
        el.textContent=bits[i];
        el.dataset.bit=bits[i];
        el.setAttribute("aria-pressed",String(key==="proof"?bits[i]==="1":chosen===i));
        el.setAttribute("aria-label",say("第 "+(i+1)+" 格","Cell "+(i+1))+" · "+bits[i]);
      });
      chart=key==="proof"?`<b>90 → ${a}&#x3000;94 → ${b}</b>`:
        `<b>${say("左右","Across")} ${a} ＋ ${say("上下","Down")} ${b} ＝ ${a+b}</b>`;
    }
    const message=chosen>=0?say("已选第 "+(chosen+1)+" 格。再选一格。","Cell "+(chosen+1)+" selected. Pick another."):
      hit?say("符合条件。请说明同伴可以怎样验证。","Condition met. How can a partner check your result?"):
      ((key==="search"||key==="zome")&&a>b)?say("已超过，试试更小的值。","Over the threshold. Try a smaller value."):
      say("还没满足条件。","Condition not met yet.");
    output.innerHTML=chart+`<p>${message}</p>`;
  }
  function set(value){
    n=value;
    chosen=-1;
    lines[slot]=slider?String(n):transferBits(key,n);
    drafts.set("T-"+key,lines);
    update();
  }
  if(slider)slider.oninput=()=>set(Number(slider.value));
  buttons.forEach((el,i)=>el.onclick=()=>{
    if(key==="proof")return set(n^(1<<(2-i)));
    if(chosen<0||chosen===i){
      chosen=chosen===i?-1:i;
      return update();
    }
    const bits=[...transferBits(key,n)];
    [bits[i],bits[chosen]]=[bits[chosen],bits[i]];
    set(parseInt(bits.join(""),2));
  });
  host.querySelector("[data-reset]").onclick=()=>set(page.initial);
  if(key==="proof")host.querySelector("[data-append]").onclick=event=>{
    const target=host.querySelector(`[data-line="${slot+1}"]`),msg=event.currentTarget.nextElementSibling;
    const data=[...triedTriples].sort((a,b)=>b-a).map(i=>{
      const row=trialResult(key,i);
      return transferBits(key,i)+"  "+row.a+"   "+row.b;
    });
    const table=["     90  94",...data].join("\n");
    const text=target.value?target.value+"\n"+table:table;
    if(target.value.includes(table))msg.textContent=say("已在说明中。","Already in your notes.");
    else if(text.length>target.maxLength)msg.textContent=say("剩余字数不足。","Not enough space.");
    else{
      target.value=text;
      target.dispatchEvent(new Event("input"));
      msg.textContent=say("已写入 "+data.length+" 组。","Added "+data.length+" rows.");
    }
  };
  update();
}

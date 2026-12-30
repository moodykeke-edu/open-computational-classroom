"use strict";

const HarborBlocks=(()=>{
  const format="occ-harbor-blocks-1",limit=24,budget=64,times=6;
  const parts=["main","A","B"],registers=["x","y","memory"];
  const sensors=["round","energy","health","loss","enemy","damage","enemyFleet","enemyHP","cost1","cost2","cost3"];
  const readable=[...registers,...sensors],outputs=["route","fleet","site","build","target"];
  const commands=[...registers,...outputs,"call"],math=["set","add","sub","mul","mod"];
  const compare={eq:(a,b)=>a===b,ne:(a,b)=>a!==b,lt:(a,b)=>a<b,le:(a,b)=>a<=b,gt:(a,b)=>a>b,ge:(a,b)=>a>=b};
  const check=(ok,reason="invalid")=>{if(!ok)throw new RangeError(reason);};
  const integer=(n,min=0,max=99)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const operand=x=>integer(x)||readable.includes(x);
  const is=rows=>rows?.format===format&&!Array.isArray(rows);
  const exact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&
    keys.every(k=>Object.prototype.hasOwnProperty.call(o,k));
  function choices(cmd){
    if(cmd==="call")return ["A","B"];
    const list=HarborProgram.fields[cmd];
    if(cmd==="route")return [...list,"x","y"];
    if(cmd==="site")return [...list,...registers];
    return list;
  }
  function block(cmd="x",arg=1,when="always",cmp="eq",rhs=0,op="set",count=1){
    return {cmd,arg,when,cmp,rhs,op,count};
  }
  const rowKeys=Object.keys(block());
  function compile(source){
    check(is(source)&&exact(source,["format",...parts]));
    const rows={format};
    let size=0;
    for(const name of parts){
      const list=source[name];
      check(Array.isArray(list)&&(name!=="main"||list.length>0));
      size+=list.length;
      check(size<=limit,"limit");
      rows[name]=Array.from(list,row=>{
        check(exact(row,rowKeys));
        const {cmd,arg,when,cmp,rhs,op,count}=row;
        check(commands.includes(cmd));
        check(integer(count,1,times),"repeat");
        check(when==="always"?cmp==="eq"&&rhs===0:
          readable.includes(when)&&Object.keys(compare).includes(cmp)&&operand(rhs));
        if(registers.includes(cmd)){
          check(math.includes(op)&&operand(arg));
          if(op==="mod")check(integer(arg,1),"mod");
        }else check(op==="set"&&choices(cmd).includes(arg));
        return block(cmd,arg,when,cmp,rhs,op,count);
      });
    }
    // Assume every guard is true so future sensors cannot exceed the step budget.
    const costs={},stack=new Set();
    function measure(name){
      check(!stack.has(name),"recursive");
      if(costs[name]!==undefined)return costs[name];
      stack.add(name);
      let steps=0;
      for(const row of rows[name]){
        steps+=row.count*(1+(row.cmd==="call"?measure(row.arg):0));
        check(steps<=budget,"budget");
      }
      stack.delete(name);
      return costs[name]=steps;
    }
    parts.forEach(measure);
    return {rows,size,steps:costs.main};
  }
  const program=source=>compile(source).rows;
  function preset(i=0){
    const b=block;
    if(i===0)return {format,main:[b("x","memory"),b("call","A","always","eq",0,"set",2),b("route","x"),b("call","B")],
      A:[b("memory",1,"always","eq",0,"add"),b("memory",1,"memory","gt",3)],
      B:[b("fleet","armor","energy","ge",8),b("build","bolt"),b("site","track","loss","gt",0),b("build","frost","enemyFleet","eq",3)]};
    if(i===1)return {format,main:[b("build","splash"),b("fleet","swarm","energy","ge",8),b("call","A","loss","gt",0),b("call","B","memory","ge",6)],
      A:[b("memory","loss","always","eq",0,"add"),b("site","track"),b("build","frost","enemyFleet","eq",3),b("target","strong")],
      B:[b("route","echo"),b("fleet","armor"),b("build","up"),b("memory",0)]};
    if(i===2)return {format,main:[b("x","cost1"),b("y",1),b("call","A"),b("call","B"),b("route","y"),b("build","frost")],
      A:[b("y",2,"cost2","lt","x"),b("x","cost2","y","eq",2)],
      B:[b("y",3,"cost3","lt","x"),b("x","cost3","y","eq",3)]};
    throw new RangeError("invalid");
  }
  function sense(state,side,memory,last){
    const rival=1-side;
    const values={...HarborProgram.sense(state,side,memory,last),damage:last?last.damage[side]:0,
      enemyFleet:last?Harbor.fleets.indexOf(last.orders[rival].fleet)+1:0,enemyHP:state.hp[rival]};
    for(let lane=0;lane<3;lane++){
      const route=HarborMap.route(state,side,lane);
      values["cost"+(lane+1)]=route.time+route.risk;
    }
    return values;
  }
  function decide(state,side,source,memory=1,last=null){
    check(integer(memory)&&integer(side,0,1)&&state?.done===false);
    const {rows,steps}=compile(source),values=sense(state,side,memory,last);
    const regs={x:0,y:0,memory},trace=[];
    const draft={route:"gap",fleet:"swift",site:"cover",build:"none",target:"first"};
    const read=v=>typeof v==="number"?v:registers.includes(v)?regs[v]:values[v];
    function run(name){
      rows[name].forEach(({cmd,arg,when,cmp,rhs,op,count},index)=>{
        for(let lap=1;lap<=count;lap++){
          const left=when==="always"?null:read(when),right=read(rhs);
          const hit=left===null||compare[cmp](left,right);
          const input=operand(arg)?read(arg):arg;
          if(hit&&registers.includes(cmd)){
            const a=regs[cmd];
            const n=op==="set"?input:op==="add"?a+input:op==="sub"?a-input:op==="mul"?a*input:a%input;
            regs[cmd]=Math.max(0,Math.min(99,n));
          }else if(hit&&outputs.includes(cmd)){
            if(registers.includes(arg)){
              const list=cmd==="route"?["top","middle","bottom"]:["one","two","three","four"];
              draft[cmd]=list[Math.max(0,input-1)%list.length];
            }else draft[cmd]=arg;
          }
          trace.push({name,index,lap,hit,left,right,input,...regs,draft:{...draft},cost:Harbor.cost(draft)});
          if(hit&&cmd==="call")run(arg);
        }
      });
    }
    run("main");
    const row={...HarborProgram.block(),...draft};
    const {order}=HarborProgram.decide(state,side,[row],1,last);
    return {index:0,order,values,next:regs.memory,trace,steps:trace.length,maxSteps:steps,cost:Harbor.cost(order)};
  }
  function edit(source,key,value){
    check(typeof key==="string");
    if(key==="new")return {format,main:[block("route","gap")],A:[],B:[]};
    const [name,id,field,...extra]=key.split(".");
    check(extra.length===0);
    if(name==="preset"&&field===undefined&&/^[0-2]$/.test(id))return preset(Number(id));
    const rows=program(source);
    check(parts.includes(name));
    const list=rows[name];
    if(id==="add"&&field===undefined){
      list.push(block());
    }else{
      const i=Number(id);
      check(integer(i,0,list.length-1)&&String(i)===id);
      const row=list[i];
      if(field==="drop")list.splice(i,1);
      else if(field==="up"||field==="down"){
        const j=i+(field==="up"?-1:1);
        check(integer(j,0,list.length-1));
        [list[i],list[j]]=[list[j],list[i]];
      }else if(field==="cmd"){
        check(commands.includes(value));
        row.cmd=value;
        row.op="set";
        row.arg=registers.includes(value)?1:value==="call"&&name==="A"?"B":choices(value)[0];
      }else if(field==="when"){
        row.when=value;
        if(value==="always"){row.cmp="eq";row.rhs=0;}
      }else if(field==="op"){
        row.op=value;
        if(value==="mod"&&!integer(row.arg,1))row.arg=3;
      }else if(field==="cmp")row.cmp=value;
      else{
        check(["arg","rhs","count"].includes(field));
        if(value==="number")value=1;
        if(typeof value==="string"&&/^\d{1,2}$/.test(value))value=Number(value);
        row[field]=value;
      }
    }
    return program(rows);
  }
  const language=en=>(zh,eng)=>en?eng:zh;
  function error(err,en){
    const t=language(en);
    switch(err?.message){
      case "recursive":return t("函数不能直接或间接调用自己。","A function cannot call itself, even indirectly.");
      case "budget":return t("全展开超过 64 步。请减少重复次数。","Over 64 steps when expanded. Reduce the repeats.");
      case "limit":return t("主程序和函数合计最多 24 块。","Use at most 24 blocks across all scripts.");
      case "repeat":return t("每块重复 1 到 6 次。","Repeat each block 1 to 6 times.");
      case "mod":return t("取余的除数填 1 到 99 的整数。","Use a divisor from 1 to 99.");
      default:return t("检查积木。数值只能填 0 到 99 的整数。","Check your blocks. Use whole numbers from 0 to 99.");
    }
  }
  function labels(t){
    return {
      main:t("主程序","Main"),A:t("函数 A","Function A"),B:t("函数 B","Function B"),call:t("调用","Call"),
      when:t("条件","If"),cmp:t("比较","Compare"),rhs:t("右值","Right side"),op:t("运算","Operator"),
      cmd:t("指令","Action"),arg:t("参数","Value"),count:t("重复次数","Repeats"),number:t("数字","Number"),
      eq:"=",ne:"≠",lt:"&lt;",le:"≤",gt:"&gt;",ge:"≥",set:"←",add:"+=",sub:"−=",mul:"×=",mod:"%=",
      x:"X",y:"Y",memory:"M",always:t("总是","Always"),round:t("波次","Wave"),energy:t("能量","Energy"),
      health:t("我方耐久","Our HP"),loss:t("上波失血","Last loss"),enemy:t("上波敌路","Last lane"),
      damage:t("上波伤敌","Last hit"),enemyFleet:t("上波敌船","Last fleet"),enemyHP:t("敌方耐久","Rival HP"),
      cost1:t("上路代价","Top cost"),cost2:t("中路代价","Mid cost"),cost3:t("下路代价","Low cost"),
      route:t("走航道","Lane"),fleet:t("派船队","Fleet"),site:t("选塔位","Pad"),build:t("建造","Build"),target:t("瞄准","Aim"),
      top:t("上路 1","Top 1"),middle:t("中路 2","Mid 2"),bottom:t("下路 3","Low 3"),cycle:t("轮流","Cycle"),
      gap:t("敌方弱路","Find gap"),echo:t("上波敌路","Last lane"),cover:t("补弱路","Cover gap"),track:t("上波敌路","Last lane"),
      one:"#1",two:"#2",three:"#3",four:"#4",swift:t("快艇","Skiffs"),swarm:t("蜂群","Swarm"),armor:t("装甲舰","Armor"),
      none:t("留能","Save"),bolt:t("速射塔","Bolt"),frost:t("冰塔","Frost"),splash:t("浪涌塔","Surge"),up:t("升级","Upgrade"),
      first:t("最前","Leader"),weak:t("低血","Weakest"),strong:t("高血","Strongest")
    };
  }
  const each=(list,fn)=>list.map(fn).join("");
  function editor(rows,size,n,t){
    const button=(id,label,title=label,disabled=false)=>`<button class="slim" data-hb="${id}" title="${title}" aria-label="${title}"${disabled?" disabled":""}>${label}</button>`;
    return each(parts,name=>{
      const list=rows[name];
      const blocks=each(list,(row,i)=>{
        const key=name+"."+i+".",prefix=n[name]+" "+(i+1)+" ";
        const control=(k,v)=>`data-hb="${key+k}" data-was="${v}" aria-label="${prefix+n[k]}"`;
        const select=(k,items,v=row[k],show=x=>n[x])=>`<select ${control(k,v)}>${each(items,x=>`<option value="${x}"${v===x?" selected":""}>${show(x)}</option>`)}</select>`;
        function operandField(k){
          const v=row[k],number=typeof v==="number",mod=k==="arg"&&row.op==="mod";
          return (mod?"":select(k,["number",...readable],number?"number":v))+
            (number?`<input ${control(k,v)} type="number" value="${v}" min="${mod?1:0}" max="99" step="1">`:"");
        }
        const guard=row.when==="always"?"":select("cmp",Object.keys(compare))+operandField("rhs");
        const variable=registers.includes(row.cmd);
        const arg=variable?select("op",math)+operandField("arg"):select("arg",choices(row.cmd));
        return `<div class="hb-row ${variable?"hb-var":row.cmd==="call"?"hb-call":"hb-output"}" data-hb-line="${name+i}">
          <div class="hb-group"><b>${i+1}</b>${select("when",["always",...readable],row.when,x=>x==="always"?n[x]:t("若 ","If ")+n[x])}${guard}</div>
          <div class="hb-group">${select("cmd",commands)}${arg}</div>
          <div class="hb-group">${select("count",[1,2,3,4,5,6],row.count,x=>"×"+x)}
          ${button(key+"up","↑",prefix+t("上移","Up"),!i)}${button(key+"down","↓",prefix+t("下移","Down"),i===list.length-1)}
          ${button(key+"drop","×",prefix+t("移除","Remove"),name==="main"&&list.length===1)}</div>
        </div>`;
      });
      return `<section><div class="split"><h3>${n[name]}</h3>${button(name+".add",t("＋ 积木","＋ Block"),n[name]+t("添加积木"," add block"),size>=limit)}</div>${blocks}</section>`;
    });
  }
  function inspector(rows,active,n,t){
    const {trace,values,order}=active;
    const frames=each(trace,(s,k)=>{
      const row=rows[s.name][s.index],d=s.draft;
      const test=row.when==="always"?"":n[row.when]+" "+s.left+" "+n[row.cmp]+" "+s.right+" → ";
      const input=readable.includes(row.arg)?n[row.arg]+"("+s.input+")":n[row.arg]??s.input;
      const command=n[row.cmd]+" "+(registers.includes(row.cmd)?n[row.op]+" ":"")+input;
      return `<div data-hb-frame="${s.name+s.index}"${k?" hidden":""}>
        <b>${k+1} / ${trace.length}　${n[s.name]} ${s.index+1} · ${s.lap}/${row.count}</b>
        <p>${test}${s.hit?command:t("跳过 ","Skip ")+"<s>"+command+"</s>"}</p>
        <strong>X ${s.x}　Y ${s.y}　M ${s.memory}</strong>
        <p>${n[d.route]} · ${n[d.fleet]} · ${n[d.site]} · ${n[d.build]} · ${n[d.target]}</p>
        <b>${t("预估耗能 ","Planned energy ")}${s.cost} / ${values.energy}</b>
      </div>`;
    });
    const build=order.build==="none"?n.none:"#"+(order.slot+1)+" "+n[order.build];
    const plan=trace[trace.length-1];
    const reason=plan.draft.build===order.build?"":
      order.build==="up"?t("塔位已满，改为升级。","All pads full. Upgrade instead."):
      plan.cost>values.energy?t("能量不足，只出船。","Not enough energy. Sail only."):
      t("没有可用塔位，只出船。","No eligible pad. Sail only.");
    return `<aside class="hb-inspector">
      <h3>${t("单步追踪","Step through")}</h3>
      <div aria-live="polite">${frames}</div>
      <div class="line wrap">
        <button class="slim" data-walk="first" disabled>${t("起点","Start")}</button>
        <button class="slim" data-walk="prev" disabled>${t("上一步","Back")}</button>
        <button class="slim" data-walk="next"${trace.length===1?" disabled":""}>${t("下一步","Next")}</button>
        <button class="slim" data-walk="last"${trace.length===1?" disabled":""}>${t("末步","End")}</button>
      </div>
      <div class="summary"><b>${t("最终出航","Final order")}</b>
        <p>${n[["top","middle","bottom"][order.lane]]} · ${n[order.fleet]} · ${build} · ${n[order.target]}</p>
        <p>${t("实际耗能 ","Energy used ")}${active.cost} / ${values.energy}　M ${values.memory} → ${active.next}</p>
        ${reason?`<p>${reason}</p>`:""}</div>
      <div class="hb-sensors">${each(sensors,k=>`<span>${n[k]} <b>${values[k]}</b></span>`)}</div>
    </aside>`;
  }
  const style=`<style>
    #harborBlocks{margin-top:14px}
    #harborBlocks .hb-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(290px,28%);align-items:start;gap:14px;margin-top:10px}
    .hb-inspector{grid-column:2;grid-row:1;position:sticky;top:10px;background:var(--deep);color:white;padding:14px;border-radius:12px;line-height:1.6;font-size:15px}
    .hb-inspector strong{font:700 19px/1.9 monospace;color:var(--mint)}
    .hb-inspector .line{margin:10px 0;gap:4px}
    .hb-inspector .slim,.hb-inspector .summary{color:var(--ink)}
    .hb-inspector [data-walk=next]{background:var(--amber)}
    .hb-sensors{display:grid;grid-template-columns:1fr 1fr;gap:2px 7px;margin-top:12px;font-size:14px}
    .hb-sensors b{color:var(--amber)}
    #harborBlocks section+section{margin-top:12px}
    .hb-row,.hb-group{display:flex;align-items:center;flex-wrap:wrap;gap:4px}
    .hb-row{background:#e8f5ee;margin-top:5px;padding:6px;border-radius:3px 10px 10px 3px;border-left:5px solid var(--teal);gap:6px 12px}
    .hb-var{background:#e8f1fa;border-color:#4382b7}.hb-call{background:#f1eefc;border-color:#8063bc}
    .hb-row[aria-current=step]{box-shadow:inset 0 0 0 2px #d9810a;background:#fff3d2}
    .hb-group b{min-width:1.4em;text-align:center}
    .hb-group:last-child{margin-left:auto}
    #harborBlocks .hb-group>*{max-width:100%;font-size:14px}
    .hb-group select,.hb-group input{padding:6px 3px}.hb-group input{width:58px}
    #hbError:not(:empty){position:sticky;top:0;background:#fff1da;color:#8f3c12;padding:6px;font-weight:bold;z-index:1}
    @media(max-width:900px){
      #harborBlocks .hb-grid{display:block}
      .hb-inspector{position:static;margin-bottom:12px}
      .hb-sensors{grid-template-columns:repeat(auto-fit,minmax(118px,1fr))}
    }
  </style>`;
  function view(source,active,en=false){
    const {rows,size,steps}=compile(source),t=language(en),n=labels(t);
    const titles=t(["潮汐轮转","见招拆招","勘测员"],["Tidal relay","Counterwatch","Surveyor"]);
    return `<div id="harborBlocks">${style}
      <div class="split"><div class="line wrap"><button class="slim" data-hb="new">${t("从头搭建","Start fresh")}</button><b>${t("载入示例","Load example")}</b>
        ${each(titles,(title,i)=>`<button class="slim" data-hb="preset.${i}">${title}</button>`)}</div>
        <small>${size}/${limit} ${t("块","blocks")} · ${t("最多 ","up to ")}${steps}/${budget} ${t("步","steps")}</small></div>
      <p>${t("每波从主程序第一块开始。X、Y 清零，M 从 1 起步，跨波保留。把「潮汐轮转」的 ×2 改成 ×3，下一波会走哪条路？",
        "Each wave starts at Main. X and Y reset. M starts at 1 and persists. Try changing ×2 to ×3 in Tidal relay. Which lane comes next?")}</p>
      <details><summary>${t("积木、函数与传感器","Blocks, functions and sensors")}</summary>
        <p>${t("每块重复 1 到 6 次，每次先检查条件。调用函数时先跑完它，再回来接着执行。各段共用变量。← 赋值，+= 加，−= 减，×= 乘，%= 取余。结果限制在 0 到 99。","Each block repeats 1–6 times and checks its condition each time. A function shares variables and returns to its caller. ← sets a value, += adds, −= subtracts, ×= multiplies and %= takes the remainder. Results are clipped to 0–99.")}</p>
        <p>${t("默认快艇找敌方弱路，不建塔，瞄准最前。后写的指令覆盖前面的。用变量选择航道或塔位时，按写入当时的值从 1 循环编号，0 也选 1。","Start with skiffs in a weak lane, no build and aim at the leader. Later orders override earlier ones. Lane and pad numbers wrap from 1 using the value at the time of the command. Zero selects 1.")}</p>
        <p>${t("上波敌船 1 快艇、2 蜂群、3 装甲舰。首波敌路和敌船都是 0。代价是快艇沿当前路线的航时加风险值，未计交火。","Last fleet is 1 for skiffs, 2 for swarm and 3 for armor. Enemy lane and fleet start at 0. Lane cost is skiff travel time plus route risk before combat.")}</p>
      </details>
      <p id="hbError" role="alert"></p>
      <div class="hb-grid">${inspector(rows,active,n,t)}<div>${editor(rows,size,n,t)}</div></div>
    </div>`;
  }
  function bind(doc,source,update,en=false){
    const root=doc.getElementById("harborBlocks");
    if(!root?.addEventListener)return;
    const frames=root.querySelectorAll?.("[data-hb-frame]")||[],lines=root.querySelectorAll?.("[data-hb-line]")||[];
    let step=0;
    function walk(action){
      if(!frames.length)return;
      frames[step].hidden=true;
      step=action==="first"?0:action==="last"?frames.length-1:
        Math.max(0,Math.min(frames.length-1,step+(action==="next"?1:-1)));
      frames[step].hidden=false;
      for(const line of lines)line.setAttribute("aria-current",line.dataset.hbLine===frames[step].dataset.hbFrame?"step":"false");
      for(const b of root.querySelectorAll("[data-walk]"))
        b.disabled=["first","prev"].includes(b.dataset.walk)?step===0:step===frames.length-1;
    }
    walk("first");
    function commit(control){
      const key=control.dataset.hb;
      let rows;
      try{rows=edit(source,key,control.value);}
      catch(err){
        if(control.dataset.was!==undefined)control.value=control.dataset.was;
        doc.getElementById("hbError").textContent=error(err,en);
        return;
      }
      update(rows);
      const fresh=doc.getElementById("harborBlocks");
      for(const el of fresh?.querySelectorAll?.("[data-hb]")||[]){
        if(el.dataset.hb===key&&el.tagName===control.tagName){el.focus({preventScroll:true});break;}
      }
    }
    root.addEventListener("click",e=>{
      const b=e.target.closest("button");
      if(!b||b.disabled)return;
      if(b.dataset.walk)walk(b.dataset.walk);
      else if(b.dataset.hb)commit(b);
    });
    root.addEventListener("change",e=>{if(e.target.dataset.hb)commit(e.target);});
  }
  return {format,limit,budget,is,block,compile,program,preset,decide,edit,error,view,bind};
})();

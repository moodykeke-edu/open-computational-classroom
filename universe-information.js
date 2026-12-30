"use strict";

const UniverseInformation=(()=>{
  const A=UniverseArena,S=UniverseSession;
  const version="occ-universe-information-1";
  const depths=[1,2,4,8],repetitions=[1,3,5];
  const maxTrials=8;

  function settings({bits,copies,noise,seed}){
    if(!depths.includes(bits)||!repetitions.includes(copies)||
      !Number.isInteger(noise)||noise<0||noise>100||
      !Number.isInteger(seed)||seed<0||seed>999999)throw new RangeError("Signal settings");
    return {bits,copies,noise,seed};
  }

  function source(session,state){
    const channel=session.view.channel,model=session.model;
    if(!Number.isInteger(channel)||channel<0||channel>3||state.tick!==session.steps)
      throw new RangeError("Signal channel or clock");
    return {session:{...session,view:{channel}},channel,model,size:state.size,topology:state.topology,
      tick:state.tick,values:state.channels[channel].slice()};
  }

  function transmit(values,{min,max},config){
    const {bits,copies,noise,seed}=settings(config),span=max-min,n=values.length;
    if(!Number.isInteger(n)||n<1||n>65536||!Number.isFinite(span)||span<=0)throw new RangeError("Signal range");
    const top=(1<<bits)-1,perByte=8/bits,bytes=Math.ceil(n/perByte);
    const packet=new Uint8Array(bytes),symbols=new Uint32Array(top+1);
    for(let i=0;i<n;i++){
      const value=values[i];
      if(!Number.isFinite(value))throw new RangeError("Signal sample");
      const code=Math.max(0,Math.min(top,Math.round((value-min)/span*top)));
      packet[Math.floor(i/perByte)]|=code<<(8-bits*(1+i%perByte));
      symbols[code]++;
    }
    let entropy=0;
    for(const count of symbols)if(count)entropy-=count/n*Math.log2(count/n);

    // Draw noise copy by copy so every retry with the same seed shares the first reception.
    const random=A.prng(seed),delivered=[];
    for(let k=0;k<copies;k++){
      const copy=packet.slice();
      for(let j=0;j<n*bits;j++)if(random()*100<noise)copy[j>>3]^=128>>(j%8);
      delivered.push(copy);
    }
    const voted=new Uint8Array(bytes);
    for(let j=0;j<n*bits;j++){
      const mask=128>>(j%8);
      let votes=0;
      for(const packet of delivered)if(packet[j>>3]&mask)votes++;
      if(votes>copies/2)voted[j>>3]|=mask;
    }
    const read=(array,i)=>(array[Math.floor(i/perByte)]>>(8-bits*(1+i%perByte)))&top;
    function decode(data,times){
      const field=new Float64Array(n);
      let errors=0,sum=0,first=-1;
      for(let i=0;i<n;i++){
        const code=read(data,i);
        let delta=code^read(packet,i);
        if(delta!==0&&first<0)first=i;
        while(delta){delta&=delta-1;errors++;}
        field[i]=min+span*code/top;
        sum+=Math.abs(values[i]-field[i]);
      }
      return {field,errors,first,length:n*bits*times,mae:sum/n};
    }
    const clean=decode(packet,1),single=decode(delivered[0],1),recovered=decode(voted,copies);
    const index=Math.max(0,single.first);
    const binary=data=>read(data,index).toString(2).padStart(bits,"0");
    return {entropy,packet,delivered,voted,clean,single,recovered,
      trace:{index,sent:binary(packet),received:delivered.map(binary),voted:binary(voted)}};
  }

  function trial(sample,options,previous=null){
    const parameters=settings(options);
    const spec=A.models[sample.model].channels[sample.channel];
    const result=transmit(sample.values,spec,parameters);
    let history=[];
    if(previous?.sample===sample){
      history=previous.history;
      // Consecutive repeats with identical settings reconstruct exactly the same bytes.
      if(JSON.stringify(parameters)!==JSON.stringify(previous.parameters))
        history=[...history,evidence(previous)].slice(1-maxTrials);
    }
    return {sample,parameters,result,history};
  }

  function evidence({sample,parameters,result}){
    const hex=array=>Array.from(array,n=>n.toString(16).padStart(2,"0")).join("");
    const measure=row=>[row.length,row.errors,Number(row.mae.toFixed(10))];
    return {channel:sample.channel,parameters:{...parameters},code:hex(result.packet),
      received:result.delivered.map(hex),voted:hex(result.voted),
      rows:[result.clean,result.single,result.recovered].map(measure),entropy:Number(result.entropy.toFixed(10))};
  }
  function writing({prediction,tiles,explanation}){
    if(!Number.isInteger(tiles)||tiles<0||tiles>15||
      ![prediction,explanation].every(line=>typeof line==="string"&&line.length<=600))
      throw new RangeError("Signal notes");
    return {prediction,tiles,explanation};
  }
  function pack(study,notes){
    const data={version,session:study.sample.session,settings:study.parameters,
      notes:writing(notes),expected:evidence(study)};
    if(study.history.length){
      data.history=study.history.map(row=>({...row.parameters}));
      data.expected.history=study.history;
    }
    return data;
  }
  function* replay(data){
    if(data?.version!==version||data.session?.version!==S.version)throw new Error("Signal version");
    const notes=writing(data.notes),config=settings(data.settings);
    if(data.history!==undefined&&(!Array.isArray(data.history)||!data.history.length||data.history.length>=maxTrials||
      !Array.isArray(data.expected?.history)||data.expected.history.length!==data.history.length))
      throw new RangeError("Signal history");
    const previous=(data.history||[]).map(settings);
    const restored=yield* S.restore(data.session);
    const sample=source(data.session,restored.stateB);
    let study=null;
    for(const params of previous){
      study=trial(sample,params,study);
      yield sample.tick;
    }
    study=trial(sample,config,study);
    if(JSON.stringify(pack(study,notes).expected)!==JSON.stringify(data.expected))throw new Error("Signal mismatch");
    return {study,notes};
  }

  function paint(canvas,sample,field){
    const {topology,size}=sample;
    const {min,max}=A.models[sample.model].channels[sample.channel];
    const tiles=Math.ceil(Math.sqrt(size));
    const width=topology==="icosphere"?Math.ceil(Math.sqrt(field.length)):topology==="voxel"?size*tiles:size;
    const height=topology==="voxel"?size*Math.ceil(size/tiles):Math.ceil(field.length/width);
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext("2d"),img=ctx.createImageData(width,height);
    for(let i=0;i<field.length;i++){
      const z=Math.floor(i/(size*size));
      const id=topology==="voxel"?(Math.floor(z/tiles)*size+Math.floor(i/size)%size)*width+z%tiles*size+i%size:i;
      const v=(field[i]-min)/(max-min);
      img.data[4*id]=9+239*v;img.data[4*id+1]=23+212*v;
      img.data[4*id+2]=54+124*v;img.data[4*id+3]=255;
    }
    ctx.putImageData(img,0,0);
  }

  function create(host){
    const {$,text,t,opts,notify,isEn}=host;
    let active=null,tiles=0,generation=0;
    const bitLabel=bits=>bits+" bit";
    const format=n=>n.toFixed(5);
    function controls(){
      return settings({bits:Number($("info-bits").value),copies:Number($("info-copies").value),
        seed:$("info-seed").valueAsNumber,noise:$("info-noise").valueAsNumber});
    }
    function settingsChanged(){
      if(!active)return false;
      try{return JSON.stringify(controls())!==JSON.stringify(active.parameters);}
      catch{return true;}
    }
    function markDraft(){
      const changed=settingsChanged();
      $("info-save").disabled=!active||changed;
      text("info-status",changed?t("设置已改，下方仍是上次读数。请重试后保存。","Settings changed. Retry to update readings before saving."):"");
    }
    function feedback(){
      const count=[8,4,2,1].filter(bit=>tiles&bit).length;
      const claim=tiles===12?t("排列也相同。再换一种。","Same arrangement. Try another."):
        count===2?t("均值相同，位置不同。哪一格能区分两图？","Equal means, different positions. Which cell tells them apart?"):
        t("再试一次，让两图的均值相等。","Try matching the means.");
      text("info-feedback","μ = 0.50 / "+(count/4).toFixed(2)+" · "+claim);
      const buttons=$("info-answer").children;
      for(let i=0;i<4;i++){
        const on=Boolean(tiles&(8>>i));
        buttons[i].textContent=on?"1":"0";
        buttons[i].setAttribute("aria-pressed",String(on));
        buttons[i].setAttribute("aria-label",t("格 ","Cell ")+(i+1)+" · "+buttons[i].textContent);
      }
    }
    const cells=[8,4,2,1].map(bit=>{
      const b=document.createElement("button");b.type="button";
      b.onclick=()=>{generation++;tiles^=bit;feedback();};
      return b;
    });
    $("info-answer").replaceChildren(...cells);
    function renderHistory(){
      const {history,result,parameters}=active;
      const box=$("info-history");
      box.replaceChildren();
      if(!history.length)return;
      const table=document.createElement("table"),caption=document.createElement("caption");
      caption.textContent=t("同一输入 · 最近 "+(history.length+1)+" 组，末行为本次。","Same input · Latest "+(history.length+1)+" trials, current last.");
      table.append(caption);
      function add(values,tag){
        const tr=document.createElement("tr");
        for(const value of values){
          const cell=document.createElement(tag);
          cell.textContent=value;tr.append(cell);
        }
        table.append(tr);
      }
      add([t("噪声 / 种子","Flip / Seed"),t("位 × 份","Bits × copies"),t("错位数","Errors"),"MAE"],"th");
      function row(p,errors,mae){
        add([p.noise+"% / "+p.seed,p.bits+" × "+p.copies,errors.join(" / "),mae.map(format).join(" / ")],"td");
      }
      for(const old of history){
        const [,first,vote]=old.rows;
        row(old.parameters,[first[1],vote[1]],[first[2],vote[2]]);
      }
      const {single,recovered}=result;
      row(parameters,[single.errors,recovered.errors],[single.mae,recovered.mae]);
      const key=document.createElement("p");
      key.textContent=t("错位数和 MAE 均按首份 / 表决排列。","Errors and MAE are first copy / vote.");
      box.append(table,key);
    }
    function render(){
      $("info-results").hidden=!active;
      $("info-retry").disabled=!active;
      markDraft();
      if(!active)return;
      const {sample,parameters,result}=active;
      const {bits,copies,noise,seed}=parameters;
      const {clean,single,recovered,trace,entropy}=result;
      const count=sample.values.length,spec=A.models[sample.model].channels[sample.channel];
      const labels=[t("原场","Input"),t("仅量化","Quantized"),t("首份","First"),t("表决","Vote")];
      text("info-source","B · "+t(...A.models[sample.model].name)+" · "+t(...spec.label)+" · t "+sample.tick+
        " · "+count+t(" 格 · 场种子 "," cells · field seed ")+sample.session.recipeB.seed+
        "\n"+bits+" bit ("+(1<<bits)+t(" 级"," levels")+") × "+copies+" · "+noise+"% · "+t("噪声种子 ","Noise seed ")+seed);
      const images=[sample.values,clean.field,single.field,recovered.field].map((values,i)=>{
        const fig=document.createElement("figure"),canvas=document.createElement("canvas"),cap=document.createElement("figcaption");
        cap.textContent=labels[i];canvas.setAttribute("aria-label",labels[i]);
        paint(canvas,sample,values);fig.append(canvas,cap);return fig;
      });
      $("info-pictures").replaceChildren(...images);
      text("info-layout",({grid:t("平面逐格排列。","Grid order."),
        icosphere:t("球面按格号排成方阵，图上相邻未必在球面相邻。","Sphere in cell ID order. Adjacency is not preserved."),
        voxel:t("按深度依次平铺各层。","Slices tiled in depth order.")})[sample.topology]+
        t(" 四图共用明暗范围 "," All views share the range ")+spec.min+"…"+spec.max);
      $("info-table").replaceChildren(...[clean,single,recovered].map((row,i)=>{
        const tr=document.createElement("tr");
        for(const value of [labels[i+1],row.length,row.errors,format(row.mae)]){
          const td=document.createElement("td");td.textContent=String(value);tr.append(td);
        }
        return tr;
      }));
      text("info-meaning",t("首份和表决结果都与发送前的单份量化码比较。计算误码率时，分母均为 "+clean.length+" 位。MAE 是重构值与原场的逐格平均绝对差。零误码时，量化损失还在吗？",
        "Compare both decoded messages with one clean code. Divide either error count by "+clean.length+" bits. MAE measures mean absolute error from the original field. What can be lost even with no bit errors?"));
      text("info-example",t("格 #","Cell #")+trace.index+t(" · 发送 → 接收 → 表决"," · Sent → received → vote")+"\n"+
        trace.sent+" → "+trace.received.join(" / ")+" → "+trace.voted);
      text("info-entropy",t("原始 Float32 共 ","Raw Float32 uses ")+32*count+t(" 位。定长编码占原始的 "," bits. Fixed codes use ")+
        (bits/32*100).toFixed(2)+"%"+t("，表决前的传输量为原始的 "," of that. Repetition sends ")+(bits*copies/32*100).toFixed(2)+
        t("%。不计文件和元数据。量化符号的经验熵为 ","%. File overhead excluded. Empirical symbol entropy is ")+entropy.toFixed(3)+
        t(" 位/格，只看频率，忽略位置。"," bits/cell. It counts frequencies and ignores positions."));
      renderHistory();
    }
    function refresh(){
      text("info-intro",t("取 B 时暂停，固定当前通道为新输入，并重新开始记录。每格按最近等级编码，各位独立翻转，多份逐位表决。固定输入重试可保留最近 "+maxTrials+" 组，连续相同的设置合并为一组。",
        "Send B pauses the lab, freezes the selected channel and starts a new record. Round to the nearest level, flip bits independently and vote bit by bit. Retry keeps up to "+maxTrials+" trials. Identical consecutive settings count once."));
    }
    function applyLabels(){
      const fields={
        "title":["01 · 传一幅图，需要多少位？","01 · How many bits to send a field?"],
        "predict-label":["先预测，多发两份，共三份，总能减少误差吗？","Predict. Will three copies always help more than one?"],
        "bits-label":["每格编码位数","Bits per cell"],"copies-label":["发送份数","Copies"],
        "noise-label":["单个位翻转概率 %","Bit flip chance %"],"seed-label":["噪声种子","Noise seed"],
        "run":["取 B 发送","Send B"],"retry":["固定输入重试","Retry same input"],
        "compare-title":["02 · 固定同一输入，比较三种结果","02 · Compare three outcomes"],
        "row-label":["方式","Mode"],"total-label":["发送位数","Bits sent"],"errors-label":["译后误码数","Bit errors"],
        "invert":["保持位数和种子，依次试 0%、8%、100%。哪种错误会让所有副本都指向同一个错误的答案？",
          "Keep depth and seed fixed. Try 0%, 8%, then 100%. What could make every copy agree on the wrong answer?"],
        "challenge-title":["03 · 给出反例","03 · Make a counterexample"],
        "challenge":["左图逐行读作 1100。点右侧四格，构造均值和熵都相同、位置却不同的图。","The left grid reads 1100 by rows. Toggle the right grid to match its mean and entropy with a different arrangement."],
        "explain-label":["04 · 向同伴解释。引用一项读数修订预测。若只能多传一位，能让同伴分清这两图吗？能复原所有可能的图吗？",
          "04 · Explain. Use a reading to revise your prediction. Can one extra bit distinguish your two grids? Can it identify every possible grid?"],
        "save":["保存复验包","Save study"],"open":["打开复验包","Open study"],
        "share":["文件含两案现场、读数和填写内容。分享前检查隐私。打开时重算输入和传输，主舞台保留。","Includes both lab states, results and notes. Check privacy before sharing. Loading replays the source and transmission without replacing the stage."],
        "transfer":["迁移练习 · 纹理的方向 ↗","Transfer · Texture direction ↗"]
      };
      for(const [key,labels] of Object.entries(fields))text("info-"+key,t(...labels));
      opts("info-bits",depths,bitLabel,$("info-bits").value||"4");
      opts("info-copies",repetitions,String,$("info-copies").value||"3");
      $("info-transfer").href="index.html"+(isEn()?"?lang=en":"")+"#transfer/materials";
      feedback();refresh();render();
    }
    function run(retry){
      generation++;
      try{
        const config=controls();
        let sample=active?.sample;
        if(!retry){
          if(!host.stop())return;
          sample=source(host.sessionData(),host.getCtx().stateB);
        }
        active=trial(sample,config,active);
        refresh();render();
        text("info-status",t("已完成，以下为本次输入与读数。","Done. Input and readings below."));
      }catch(e){
        text("info-status",t("请检查位数、份数、噪声、种子和当前公式。","Check depth, copies, noise, seed and the active rules."));
      }
    }
    $("info-run").onclick=()=>run(false);
    $("info-retry").onclick=()=>run(true);
    for(const key of ["bits","copies","noise","seed"]){
      $("info-"+key).oninput=()=>{generation++;markDraft();};
    }
    for(const key of ["explain","predict"])$("info-"+key).oninput=()=>{generation++;};
    $("info-save").onclick=()=>{
      try{
        if(!active||settingsChanged())throw new Error("Settings changed");
        const data=pack(active,{tiles,prediction:$("info-predict").value,explanation:$("info-explain").value});
        const file=new Blob([JSON.stringify(data)],{type:"application/json"});
        if(file.size>S.maxBytes)throw new RangeError("File too large");
        experimentLog.download(file,"occ-signal-"+active.sample.model+"-t"+active.sample.tick+".json");
      }catch(e){notify(t("保存失败，请核对设置或文件大小。","Save failed. Check settings or file size."),true);}
    };
    $("info-open").onclick=()=>$("file-in").click();
    async function restore(data,current=()=>true){
      const id=++generation,gen=replay(data);
      let result=gen.next(),start=performance.now();
      while(!result.done){
        if(performance.now()-start>12){
          await new Promise(resolve=>requestAnimationFrame(resolve));
          if(!current()||id!==generation)return false;
          start=performance.now();
        }
        result=gen.next();
      }
      if(!current()||id!==generation)return false;
      const {study,notes}=result.value;
      active=study;tiles=notes.tiles;
      for(const [key,v] of Object.entries(study.parameters))$("info-"+key).value=String(v);
      $("info-predict").value=notes.prediction;$("info-explain").value=notes.explanation;
      feedback();refresh();render();
      text("info-status",t("已复算场与码流。重试沿用文件中的 B。","Field and bits verified. Retry uses B from the file."));
      return true;
    }
    return {applyLabels,refresh,restore,revision:()=>generation};
  }

  return {version,transmit,source,trial,pack,replay,create};
})();
if(typeof window!=="undefined")Object.assign(window,{UniverseInformation});

"use strict";
const occPalette=(()=>{
  const themes=[
    {name:["青玉","Jade"],colors:["#0d141d","#62dfc1","#86b7ff","#ffb673","#2b4056"],shape:"square",opacity:.7},
    {name:["青瓷","Porcelain"],colors:["#e5e7db","#15625f","#354e86","#b5482c","#698d89"],shape:"circle",opacity:.35},
    {name:["星河","Starlight"],colors:["#121129","#99cdff","#d9a5ff","#ffd292","#7478b9"],shape:"diamond",opacity:.3},
    {name:["琥珀","Amber"],colors:["#251921","#f4c47a","#ea8899","#89ddcc","#c78c72"],shape:"circle",opacity:.3},
    {name:["莫奈","Monet"],colors:["#263f4c","#a7d6b6","#e7afd0","#fff1af","#94c2bc"],shape:"brush",opacity:.2,
      tones:["#97ccc2","#afbbf0","#e6b3d7","#efeab6","#99d5a4","#8fc0e0"]},
    {name:["梵高","Van Gogh"],colors:["#102653","#73c9e6","#ffe079","#f7983f","#6084c6"],shape:"dash",opacity:.25,
      tones:["#509be4","#7cd9ea","#e4eace","#ffdf6b","#ffa945","#98a7ff"]},
    {name:["水墨","Ink wash"],colors:["#e9e5d7","#172932","#627471","#ad402b","#666e66"],shape:"ink",opacity:.2,
      tones:["#203031","#526062","#7a847c","#942f1d","#657978","#414c51"]},
    {name:["浮世绘","Ukiyo-e"],colors:["#e0d6b9","#162f50","#226c87","#b84029","#526270"],shape:"round",opacity:.2,
      tones:["#172a45","#245581","#287889","#974030","#895626","#2a625c"]}
  ];
  const colors=["background","primary","secondary","accent","color"];
  function preset(i){
    const {shape,opacity,colors:values}=themes[i];
    const [background,primary,secondary,accent]=values;
    return {visible:i<4,shape,width:1,opacity,gradient:i>=2,scale:i>=2&&i<=3 ? .86 : 1,
      edge:i===7?"rim":"plain",edgeColor:background,temporal:false,birth:false,regions:[],
      colors:themes[i].tones?.slice()??[primary,secondary,accent,"#ea8696","#aa98ec","#79b2ba"],...Object.fromEntries(colors.map((k,n)=>[k,values[n]]))};
  }
  const hex=c=>typeof c==="string"&&/^#[a-f0-9]{6}$/i.test(c);
  function paint(regions){
    if(!regions.length)return;
    const rules=regions.map(({formula,color})=>({match:window.occCoordinates.compile(formula),color}));
    return (x,y,t)=>rules.find(rule=>rule.match(x,y,t))?.color;
  }
  function validateShader(data){
    if(!data||Object.keys(data).length!==5||typeof data.visible!=="boolean"||
       !hex(data.low)||!hex(data.high)||!Number.isFinite(data.opacity)||data.opacity<0||data.opacity>1||
       typeof data.source!=="string"||!data.source.trim()||data.source.length>512)throw new Error("Invalid shader");
    if(typeof window!=="undefined")window.occCoordinates?.numeric(data.source);
    return {...data};
  }
  function validate(value){
    if(value?.shader!==undefined)validateShader(value.shader);
    if(!value||Object.keys(value).length!==colors.length+(value.shader===undefined?12:13)||
       typeof value.temporal!=="boolean"||typeof value.birth!=="boolean"||
       !Array.isArray(value.colors)||value.colors.length!==6||!value.colors.every(hex)||
       !Array.isArray(value.regions)||value.regions.length>4||value.regions.some(r=>
         !r||Object.keys(r).length!==2||!hex(r.color)||typeof r.formula!=="string"||!r.formula.trim())||
       !["plain","rim","soft"].includes(value.edge)||!hex(value.edgeColor)||typeof value.gradient!=="boolean"||
       !Number.isFinite(value.scale)||value.scale<.5||value.scale>1||typeof value.visible!=="boolean"||
       !["square","circle","diamond","round","brush","ink","dash"].includes(value.shape)||
       !Number.isFinite(value.width)||value.width<.5||value.width>3||
       !Number.isFinite(value.opacity)||value.opacity<.1||value.opacity>1||
       colors.some(k=>!hex(value[k])))
      throw new Error("Invalid appearance");
    if(value.regions.length&&typeof window!=="undefined"&&window.occCoordinates)paint(value.regions);
    return {...value};
  }
  return {themes,colors,preset,validate,paint,validateShader};
})();

const experimentLog = (() => {
  const limit = 12;
  const version = "occ-observations-1";
  function decode(raw, lab, validate) {
    const data = JSON.parse(raw);
    if (!data || data.version !== version || data.lab !== lab ||
        !Array.isArray(data.trials) || data.trials.length > limit ||
        typeof data.conclusion !== "string" || data.conclusion.length > 480)
      throw new Error("Invalid notebook");
    const check = input => {
      if (input?.version !== "occ-" + lab + "-1") throw new Error("Wrong experiment");
      return validate(input);
    };
    return {current:check(data.current), trials:data.trials.map(check), conclusion:data.conclusion};
  }
  function encode(lab, current, trials, conclusion) {
    return JSON.stringify({version, lab, current, trials, conclusion},null,2);
  }
  function setup(raw, lab) {
    const data=typeof raw==="string"?JSON.parse(raw):raw;
    if (data?.version===version && data.lab===lab) return data.current;
    if (lab==="rules" && data?.version==="occ-rules-live-1") return data;
    if ((lab==="maze"||lab==="mission") && data?.version==="occ-maze-2") return data;
    if (lab==="world" && ["occ-world-2","occ-world-rain-1","occ-world-eco-1","occ-world-route-1","occ-world-network-1","occ-bridge-1"].includes(data?.version)) return data;
    if (data?.version==="occ-"+lab+"-1") return data;
    throw new Error("Wrong experiment");
  }
  function download(blob,name){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download=name;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function csvCell(value){
    if(value===null||value===undefined)return "";
    if(typeof value==="number"||typeof value==="bigint")return String(value);
    const text=String(value);
    const safe=/^[\s\uFEFF]*[=+@\-＝＋＠－]/.test(text)&&!/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(text.trim())?"'"+text:text;
    return /[",\r\n]/.test(safe)?'"'+safe.replaceAll('"','""')+'"':safe;
  }
  function session(lab,state,note,speed,steps,grid){
    return readSession({version:"occ-session-1",lab,state,note,speed,steps,grid},lab);
  }
  function readSession(data,lab){
    if(data?.version!=="occ-session-1"||data.lab!==lab||Object.keys(data).length!==7||
      !data.state||typeof data.state!=="object"||Array.isArray(data.state)||typeof data.note!=="string"||
      data.note.length>1000||typeof data.speed!=="string"||typeof data.steps!=="string"||
      !/^(0|[1-9]\d{0,99})$/.test(data.steps))throw new Error("Invalid session");
    return {...data,grid:occPalette.validate(data.grid)};
  }
  function pattern(read){
    return Array.from({length:529},(_,i)=>Number(!!read(i%23,Math.floor(i/23))));
  }
  function terrain(bits,field){
    if(bits.length!==529||!bits.every(v=>v===0||v===1)||!["grass","height","water"].includes(field))throw new Error("Pattern");
    const bed=bits.map(v=>field==="height"?20+60*v:42);
    const pool=field==="water"?bits.map(v=>v*7):[];
    const grass=field==="grass"?bits.map(v=>v*4):[];
    return "square:23:39:"+bed.join(",")+":"+pool.join(",")+":"+grass.join(",");
  }
  return {decode, encode, limit, setup, download,csvCell,session,readSession,pattern,terrain};
})();

(() => {
  const lab = document.currentScript.dataset.lab;
  if(!lab)return;
  const root = document.documentElement;
  const head = document.querySelector("header");
  const t = (zh,en) => root.lang.startsWith("en") ? en : zh;
  const controls = document.createElement("div");
  controls.id="occ-stage";
  const related=["ant","life","sierpinski","rules","world"];
  const canSwitch=related.includes(lab);
  const canSimplify=["world","life","ant","rules"].includes(lab);
  controls.innerHTML=`<style>
    @media screen {
      header{flex-wrap:wrap;gap:8px}
      header #occ-stage{display:flex;align-items:center;flex-wrap:wrap;max-width:100%;gap:6px;justify-content:flex-end;margin-left:auto;letter-spacing:normal}
      #occ-stage .occ-files{display:contents}
      #occ-stage :is(button,a),#occ-dock :is(button,select),#occ-help button{
        display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;width:auto;
        font:600 13.5px/1.25 system-ui,"Microsoft YaHei",sans-serif;letter-spacing:normal;white-space:nowrap;
        color:inherit;cursor:pointer;text-decoration:none;min-height:36px;padding:6px 10px;
        margin:0;background:#fffdf7;border:1px solid #c4c8be;border-radius:6px}
      #occ-stage #occ-mode{background:#0c6260;color:#ffffff;border-color:#0c6260}
      #occ-stage #occ-mode:hover{background:#094e4c}
      #occ-stage a{border-color:transparent;background:transparent}
      #occ-status:empty,#occ-stage [hidden],#occ-dock [hidden],#occ-dock:empty{display:none}
      html:not(.occ-demo) [data-demo-only],html.occ-demo [data-explain],html.occ-demo #record,html.occ-demo footer{display:none!important}
      html.occ-demo{
        --desk-bg:#0d141d;--desk-panel:#151f2c;--desk-line:#2a394a;--desk-text:#eaf1f8;
        --desk-dim:#a2b4c6;--desk-accent:#62dfc1;--desk-warm:#ffb673;
        --desk-top:56px;--desk-bottom:64px;--time-h:0px;--desk-h:calc(100dvh - var(--desk-top) - var(--desk-bottom) - var(--time-h));
        color-scheme:dark;background:var(--desk-bg);overflow:hidden}
      html.occ-demo body{
        box-sizing:border-box;max-width:none;width:100%;height:100dvh;overflow:hidden;
        padding:var(--desk-top) 0 calc(var(--desk-bottom) + var(--time-h));margin:0;
        font:15px/1.5 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;
        background:var(--desk-bg);color:var(--desk-text)}
      html.occ-demo body main{
        box-sizing:border-box;margin:0;width:100%;max-width:none;height:var(--desk-h);padding:0;
        overflow:auto;overscroll-behavior:contain;scrollbar-color:#405168 transparent}
      .occ-demo :where(main) :is(button,input:not([type=checkbox],[type=radio],[type=range]),select,textarea){
        color:var(--desk-text);background:#1c2938;border:1px solid #354659;border-radius:6px;box-shadow:none}
      .occ-demo :where(main) :is(input,select,textarea){accent-color:var(--desk-accent)}
      .occ-demo :where(main) button:hover:not(:disabled){background:#2b4052;border-color:#556b80}
      .occ-demo :where(main) button[aria-pressed=true]{color:#97f9df;background:#163c40;border-color:#3c8c80}
      .occ-demo :where(main) a{color:var(--desk-accent)}
      html.occ-demo :focus-visible{outline:2px solid var(--desk-accent);outline-offset:3px}
      html.occ-demo body header,#occ-dock{
        box-sizing:border-box;position:fixed;inset:0 0 auto;z-index:45;display:flex;
        height:var(--desk-top);width:100%;max-width:none;min-height:0;margin:0;padding:0 clamp(12px,1.45vw,26px);
        letter-spacing:normal;font:500 14px/1.4 system-ui;align-items:center;gap:12px;flex-wrap:nowrap;
        background:#111b27;border:0;border-bottom:1px solid var(--desk-line);color:var(--desk-text)}
      html.occ-demo header>:not(#occ-stage,#occ-status){display:none!important}
      html.occ-demo header #occ-stage{display:flex;justify-content:flex-start;flex-wrap:nowrap;width:100%;min-width:0;gap:6px}
      #occ-stage svg,#occ-dock svg,#occ-help svg{display:block;flex:none;width:18px;height:18px;background:none}
      .occ-demo #occ-stage :is(button,a),#occ-dock :is(button,select),#occ-help button{
        color:#c4d1de;border-color:transparent;font-size:14px;padding:7px 10px;background:transparent}
      .occ-demo #occ-stage #occ-mode{background:#202f40;color:#eaf1f8;border-color:#334557}
      .occ-demo #occ-stage #occ-library{padding:0 10px 0 0;gap:8px;color:var(--desk-accent)}
      .occ-demo #occ-stage #occ-library svg{width:22px;height:22px}
      .occ-demo #occ-library span{font:750 20px/1 system-ui;letter-spacing:-.03em}
      #occ-stage #occ-name{height:24px;padding-left:19px;border-left:1px solid #35465a;margin-right:auto;
        color:#f3f7fc;font:630 17px/24px system-ui;letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #occ-stage button#occ-name{display:block;flex:0 1 auto;text-align:left;padding-block:0;min-width:0;padding-right:15px;position:relative;min-height:32px;border-radius:0}
      #occ-stage button#occ-name::after{position:absolute;right:2px;color:var(--desk-dim);content:"▾"}
      #occ-stage #occ-related:not([hidden]){position:absolute;left:12px;top:calc(100% + 4px);width:min(265px,92vw);
        display:grid;padding:6px;gap:3px;background:#162230;border:1px solid #37485b;border-radius:8px;box-shadow:0 12px 26px #0006}
      #occ-stage #occ-related a{justify-content:space-between;border-radius:5px}
      #occ-stage #occ-related a:hover{background:#263648;color:white}
      #occ-stage #occ-fold[aria-pressed=true],#occ-dock #occ-zen[aria-pressed=true]{color:var(--desk-accent);background:#16383d}
      .occ-demo #occ-stage button:hover,#occ-dock button:hover:not(:disabled),#occ-help button:hover{background:#263648;color:white}
      #occ-stage #occ-library:hover{color:white}
      #occ-stage #occ-more{display:none}
      #occ-status{position:fixed;top:calc(var(--desk-top) + 6px);left:50%;transform:translateX(-50%);
        padding:10px 18px;background:#39261e;border:1px solid #935b37;border-radius:6px;z-index:60;
        font:500 14px/1.55 system-ui;color:#ffc698;width:max-content;max-width:88vw;white-space:normal}
      #occ-dock{inset:auto 0 0;height:var(--desk-bottom);border-top:1px solid var(--desk-line);border-bottom:0;gap:8px}
      html.occ-demo.occ-history{--time-h:48px}
      #occ-dock #occ-history:not([hidden]){
        display:flex;position:absolute;bottom:100%;left:0;width:100%;box-sizing:border-box;
        background:#111b27;align-items:center;gap:10px;border-top:1px solid var(--desk-line);
        height:var(--time-h);padding:5px clamp(12px,1.45vw,26px);font-size:13px;color:var(--desk-dim)}
      #occ-history #occ-track{flex:1;width:0;min-width:28px;height:32px;min-height:0;padding:0;margin:0;
        border:0;accent-color:var(--desk-accent);cursor:pointer}
      #occ-history #occ-position{width:clamp(80px,16vw,200px);min-width:0;height:32px;min-height:0;
        padding:4px 7px;box-sizing:border-box;background:#0b141f;border:1px solid #354659;border-radius:5px;
        text-align:right;color:var(--desk-text);font:550 14px/1.25 ui-monospace,monospace}
      #occ-dock #occ-history button{min-width:34px;min-height:32px;padding:5px 8px;color:var(--desk-text);font-size:13px}
      #occ-history #occ-position[data-long=true]{
        width:clamp(132px,44vw,192px);padding-inline:3px;font-size:clamp(10px,3.2vw,14px)}
      #occ-history #occ-when{font-variant-numeric:tabular-nums;white-space:nowrap}
      #occ-dock #occ-history #occ-latest:enabled{background:#16413f;color:var(--desk-accent)}
      @media(max-width:900px){
        #occ-history #occ-when{display:none}
        #occ-dock #occ-history:not([hidden]){gap:5px;padding-inline:9px}
      }
      @media(max-width:580px){
        #occ-history #occ-unit-label{display:none}
        #occ-dock #occ-history button{padding:4px 6px;font-size:12px}
        #occ-history #occ-position{width:65px}
      }
      #occ-stream,#occ-native,#occ-nav{display:flex;align-items:center;gap:6px;min-width:0}
      #occ-stream,#occ-native{flex:1;gap:8px}
      #occ-native:empty{display:none}
      #occ-nav{margin-left:auto;flex:none}
      #occ-dock :is(button,select){min-height:38px;font-size:14px;letter-spacing:normal;text-transform:none}
      #occ-dock button:disabled{cursor:default;opacity:.45}
      #occ-dock :is(select,button[data-step]){background:#1c2938;border-color:#34465a}
      #occ-dock [data-action="run"]{font-weight:700;color:#0b2827;border-color:var(--desk-accent);background:var(--desk-accent);min-width:98px;padding:8px 17px}
      #occ-dock [data-action="run"]:hover:not(:disabled){background:#8af2d9;color:#09221f}
      #occ-dock [data-action="run"][aria-pressed=true]{color:#301d09;background:var(--desk-warm);border-color:var(--desk-warm)}
      #occ-dock [data-action=run]::before,#occ-dock [data-step]::before{
        content:"";display:block;width:14px;height:14px;flex:none;background:currentColor;
        clip-path:polygon(18% 0,98% 50%,18% 100%)}
      #occ-dock [data-action=run][aria-pressed=true]::before{clip-path:polygon(10% 0,39% 0,39% 100%,62% 100%,62% 0,91% 0,91% 100%,10% 100%)}
      #occ-dock [data-step]::before{clip-path:polygon(4% 5%,76% 50%,76% 0,91% 0,91% 100%,76% 100%,76% 50%,4% 95%)}
      #occ-dock [data-step=prev]::before{transform:scaleX(-1)}
      #occ-dock output{color:var(--desk-text);font:600 15px/1.3 system-ui;font-variant-numeric:tabular-nums;white-space:nowrap}
      #occ-dock .occ-stat{display:flex;align-items:baseline;gap:8px;padding-left:17px;margin-left:8px;
        color:var(--desk-dim);font-size:13px;border-left:1px solid #35465a;white-space:nowrap}
      #occ-dock #ant-counter .hint{color:inherit}
      #occ-dock .occ-stat output{color:var(--desk-accent);font-size:21px}
      #occ-dock #occ-resume{background:var(--desk-accent);color:#0d2628}
      #occ-dock [data-dock-speed]{display:flex;gap:10px;align-items:center;color:var(--desk-dim);margin-left:12px}
      #occ-dock [data-dock-speed] input{margin:0;min-height:36px;padding:0;accent-color:var(--desk-accent);width:clamp(80px,11vw,184px)}
      #occ-dock #occ-help-open{min-width:38px}
      .occ-demo:has(#live[hidden]) #occ-native,.occ-demo:has(#live:not([hidden])) #occ-resume{display:none}
      #grid-editor{
        box-sizing:border-box;width:min(97vw,1500px);height:94dvh;max-width:100vw;max-height:100dvh;
        border:1px solid #405369;padding:0;border-radius:12px;overflow:auto;margin:auto;
        color:var(--desk-text);background:#121e2a;box-shadow:0 18px 68px #01050d80;
        font:500 14px/1.4 system-ui,"Microsoft YaHei",sans-serif;scrollbar-color:#405168 transparent}
      #grid-editor[open]{display:grid;grid-template-rows:auto auto minmax(144px,1fr) auto}
      #grid-editor::backdrop{background:#040a13c7}
      #grid-editor .grid-line{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:10px 16px}
      #grid-editor .grid-line strong{font-size:17px;margin-right:12px}
      #grid-editor .grid-space{flex:1}
      #grid-editor .grid-palette{padding-block:6px 12px;border-bottom:1px solid #2a394a}
      #grid-editor .grid-paper{position:relative;background:#0d141d;min-width:0}
      #grid-editor canvas{display:block;position:absolute;inset:0;width:100%;height:100%;min-height:0;touch-action:none}
      #grid-editor button{box-sizing:border-box;min-width:34px;min-height:36px;padding:6px 12px;letter-spacing:normal;
        font:550 14px/1.3 system-ui;white-space:nowrap;background:#1c2938;color:#dee9f4;
        border:1px solid #36485b;border-radius:6px;cursor:pointer;width:auto}
      #grid-editor button:hover:not(:disabled){border-color:#8aa8bc}
      #grid-editor button[aria-pressed=true],#occ-stage #occ-edit{color:#7ceace;background:#153738;border-color:#2b6360}
      #grid-editor #grid-apply{background:#62dfc1;color:#0b2827;border-color:transparent}
      #grid-editor button:disabled{cursor:default;opacity:.43}
      #grid-editor .grid-info{border-top:1px solid #2a394a}
      #grid-editor .grid-info output{color:#62dfc1;font:600 14px/1.5 system-ui;font-variant-numeric:tabular-nums}
      #grid-editor [role=status]{flex:auto;text-align:center;color:#adbfd3}
      #grid-editor [role=status].warn{color:#ffba74}
      @media(max-width:860px),(max-height:550px){
        #grid-editor{width:100vw;height:100dvh;border:0;border-radius:0}
        #grid-editor .grid-line{padding:6px 8px;gap:4px}
        #grid-editor button{min-width:30px;min-height:32px;padding:5px 7px;font-size:13px}
        #grid-editor .grid-line strong{font-size:14px;margin-right:4px}
        #grid-editor .grid-palette .grid-space{display:none}
      }
      @media(max-width:620px){
        #grid-editor .grid-line strong{position:absolute;clip-path:inset(50%)}
        #grid-editor .grid-info output{flex:1}
        #grid-editor [role=status]{order:1;width:100%;font-size:12px}
      }
      #occ-art{position:fixed;z-index:49;right:10px;top:calc(var(--desk-top) + 8px);box-sizing:border-box;
        width:min(282px,96vw);max-height:calc(100dvh - var(--desk-top) - 18px);overflow:auto;
        background:#131f2d;color:#e5edf6;padding:14px;border:1px solid #394b60;border-radius:12px;
        box-shadow:0 16px 42px #0006;font:500 13px/1.5 system-ui;scrollbar-width:thin}
      #occ-art:not([hidden]){display:grid;gap:12px}
      #occ-art :is(button,select){font:inherit;color:inherit;margin:0;border:1px solid #35495d;background:#1d2c3d;
        border-radius:6px;min-height:34px;padding:5px 10px;cursor:pointer}
      #occ-art button:hover{border-color:#78cdbb}
      #occ-art .art-row{display:flex;align-items:center;justify-content:space-between;gap:6px}
      #occ-art strong{font-size:16px}
      #occ-art :is(label,output){font:inherit;color:inherit;margin:0;padding:0}
      #occ-art .art-line{display:grid;grid-template-columns:64px minmax(0,1fr) 52px;gap:5px;align-items:center}
      #occ-art output{text-align:right;color:#bed2e5;font-variant-numeric:tabular-nums}
      #occ-art input{min-height:0;accent-color:#66dfc1;cursor:pointer;margin:0;padding:0}
      #occ-art input[type=range]{width:100%;min-width:0;height:24px;background:transparent;border:0}
      #occ-art input[type=checkbox]{width:17px;height:17px}
      #occ-art input[type=color]{width:44px;height:32px;display:block;border:1px solid #536478;border-radius:5px;padding:1px;background:#152233}
      #occ-art-tones input[type=color]{min-width:0;flex:1}
      #occ-art-tones label,#occ-regions .art-row{margin:6px 0}
      #occ-regions summary{cursor:pointer;color:#99e6d9}
      #occ-regions input[type=text]{flex:1;min-width:0;background:#0d1622;color:inherit;font:14px/1.5 monospace;
        padding:6px;border:1px solid #45546a;border-radius:5px}
      #occ-regions p{color:#b9c7d9;margin:6px 0}
      #occ-art .swatches{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;text-align:center}
      #occ-art .swatches label{display:grid;justify-items:center;gap:4px;color:#cbdae7;font-size:12px}
      #occ-art .swatches button{padding:4px;font-size:12px}
      #occ-art .swatches i{display:flex;height:32px;align-items:center;justify-content:center;gap:2px;margin-bottom:4px;border-radius:4px}
      #occ-art .swatches b{height:10px;width:10px}
      #occ-art :is(button[aria-pressed=true],#occ-art-png){border-color:#5fcdb7;color:#90f5de;background:#15393e}
      #occ-art #occ-art-png{flex:1}
      #occ-art .art-row:last-child button{padding:5px 7px;white-space:nowrap}
      #occ-art #occ-art-close{min-height:30px;padding:0 8px;font-size:18px}
      #occ-art .art-row+.art-line{border-top:1px solid #304456;padding-top:8px}
      #occ-stage #occ-style[aria-expanded=true]{color:#70ebce;background:#16383d}
      @media(max-width:520px){#occ-art{top:auto;bottom:6px;max-height:60dvh;right:2vw;width:96vw;gap:8px}}
      @media(max-width:1190px){#occ-stage .occ-files .file-text{display:none}}
      #occ-session-box{width:min(430px,94vw);box-sizing:border-box;padding:20px;border-radius:12px;
        border:1px solid #405368;background:#151f2c;color:#eaf1f8;font:14px/1.5 system-ui}
      #occ-session-box::backdrop{background:#030a13b8}
      #occ-session-box strong{display:block;font-size:17px;margin:0 0 15px}
      #occ-session-note{display:block;width:100%;box-sizing:border-box;margin:6px 0;padding:10px 12px;color:inherit;
        resize:vertical;font:inherit;background:#0d141d;border:1px solid #405368;border-radius:6px}
      #occ-session-info{margin:8px 0 16px;color:#b1c4d7;font:13px/1.55 system-ui}
      #occ-session-box div{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
      #occ-session-box #occ-seed{margin:0 0 16px;padding:12px 0;border-block:1px solid #375061;display:grid;grid-template-columns:92px 1fr;align-items:center}
      #occ-session-box #occ-seed[hidden],#occ-session-box #occ-seed [hidden]{display:none}
      #occ-session-box #occ-seed div{justify-content:flex-start;min-width:0}
      #occ-session-box #occ-seed-info{width:100%;font-size:12px;overflow-wrap:anywhere}
      #occ-session-box #occ-seed-img{width:92px;height:92px;margin:0}
      #occ-session-box #occ-seed select{max-width:100%;font-size:13px;background:#142534;border:1px solid #426170;color:#e3f0f1;padding:5px;border-radius:6px}
      #occ-session-box #occ-seed a{width:100%;color:#91e7d3;font-weight:600}
      #occ-session-box button{font:600 14px system-ui;color:inherit;background:#1c2938;padding:8px 14px;
        width:auto;border:1px solid #354659;border-radius:6px;cursor:pointer}
      #occ-session-box #occ-session-save{background:#62dfc1;color:#0b2827}
      #occ-help{box-sizing:border-box;width:min(410px,94vw);max-height:88dvh;padding:18px 22px;color:var(--desk-text);
        background:var(--desk-panel);border:1px solid #36485b;border-radius:12px;box-shadow:0 18px 60px #0006}
      #occ-help::backdrop{background:#050b14a6}
      #occ-help div{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0}
      #occ-help strong{font:650 19px/1.4 system-ui}
      #occ-help kbd{padding:4px 9px;color:#daf7ef;background:#202f40;border:1px solid #405368;border-radius:5px;font:600 14px/1.2 system-ui}
      #occ-help div+div{border-top:1px solid var(--desk-line)}
      #occ-drop{position:fixed;z-index:99;inset:14px;display:grid;place-items:center;pointer-events:none;
        color:#defbf4;background:#113133ec;border:2px dashed var(--desk-accent);font:600 22px/1.5 system-ui;border-radius:10px}
      #occ-drop[hidden]{display:none}
      html.occ-demo.occ-focus{--desk-top:0px}
      html.occ-demo.occ-focus header{display:none}
      /* Unified bright-projector light theme for Demo mode */
      html.occ-demo[data-theme="light"]{
        --desk-bg:#f8f5ec;--desk-panel:#fffdf7;--desk-line:#c4c8be;--desk-text:#152c37;
        --desk-dim:#4c5f68;--desk-accent:#0c6260;--desk-warm:#b23b24;color-scheme:light}
      html.occ-demo[data-theme="light"] body header,html.occ-demo[data-theme="light"] #occ-dock,
      html.occ-demo[data-theme="light"] #occ-dock #occ-history:not([hidden]){
        background:#efeae0;color:var(--desk-text);border-color:var(--desk-line)}
      html.occ-demo[data-theme="light"] #occ-stage :is(button,a),
      html.occ-demo[data-theme="light"] #occ-dock :is(button,select),
      html.occ-demo[data-theme="light"] #occ-help button{color:var(--desk-text)}
      html.occ-demo[data-theme="light"] #occ-stage #occ-name{color:var(--desk-text);border-left-color:var(--desk-line)}
      html.occ-demo[data-theme="light"] #occ-stage #occ-mode,
      html.occ-demo[data-theme="light"] #occ-dock :is(select,button[data-step]),
      html.occ-demo[data-theme="light"] :where(main) :is(button,input:not([type=checkbox],[type=radio],[type=range]),select,textarea){
        background:#fffdf7;color:var(--desk-text);border-color:#98a8a3}
      html.occ-demo[data-theme="light"] #occ-stage button:hover,
      html.occ-demo[data-theme="light"] #occ-dock button:hover:not(:disabled),
      html.occ-demo[data-theme="light"] :where(main) button:hover:not(:disabled){
        background:#e5e9df;color:var(--desk-text);border-color:#45686b}
      html.occ-demo[data-theme="light"] :where(main) button[aria-pressed=true],
      html.occ-demo[data-theme="light"] #occ-stage #occ-fold[aria-pressed=true],
      html.occ-demo[data-theme="light"] #occ-dock #occ-zen[aria-pressed=true],
      html.occ-demo[data-theme="light"] #occ-stage #occ-projector[aria-pressed=true]{
        color:#ffffff;background:#0c6260;border-color:#0c6260}
      html.occ-demo[data-theme="light"] #occ-dock [data-action="run"]{
        background:#0c6260;border-color:#0c6260;color:#ffffff}
      html.occ-demo[data-theme="light"] #occ-dock [data-action="run"][aria-pressed=true]{
        background:#b43b24;border-color:#b43b24;color:#ffffff}
      html.occ-demo[data-theme="light"] #occ-stage #occ-related:not([hidden]),
      html.occ-demo[data-theme="light"] #occ-help,
      html.occ-demo[data-theme="light"] #occ-session-box,
      html.occ-demo[data-theme="light"] #occ-art{
        background:#fffdf7;color:var(--desk-text);border-color:#a5b2ad}
      html.occ-demo[data-theme="light"] #occ-help kbd{
        background:#ece8dc;color:var(--desk-text);border-color:#a5b2ad}
      html.occ-demo[data-theme="light"] #occ-history #occ-position{
        background:#ffffff;color:var(--desk-text);border-color:#98a8a3}
      html.occ-demo[data-theme="light"] #occ-dock #occ-history #occ-latest:enabled{
        background:#0c6260;color:#ffffff;border-color:#0c6260}
      html.occ-demo[data-theme="light"] #occ-dock #occ-history #occ-latest:disabled{
        background:#e5e9df;color:#5a6d75;border-color:#bfc6bc;opacity:.75}
      html.occ-demo[data-theme="light"] #occ-status{
        background:#fdf0e4;border-color:#c26a3b;color:#7a2b14}
      html.occ-demo[data-theme="light"] #occ-dock .occ-stat{border-left-color:var(--desk-line)}
      /* Unified dark-lab theme for Explain mode */
      html:not(.occ-demo)[data-theme="dark"]{
        --ink:#eaf1f8;--soft:#a8bacb;--edge:#2f4356;--line:#2f4356;--paper:#151f2c;--red:#ffb673;--teal:#62dfc1;--green:#62dfc1;
        color-scheme:dark;background:#0d141d}
      html:not(.occ-demo)[data-theme="dark"] body{
        --ink:#eaf1f8;--soft:#a8bacb;--edge:#2f4356;--line:#2f4356;--paper:#151f2c;--red:#ffb673;--teal:#62dfc1;--green:#62dfc1;
        background:#0d141d;color:#eaf1f8}
      html:not(.occ-demo)[data-theme="dark"] figure,
      html:not(.occ-demo)[data-theme="dark"] .work,
      html:not(.occ-demo)[data-theme="dark"] .example,
      html:not(.occ-demo)[data-theme="dark"] #record,
      html:not(.occ-demo)[data-theme="dark"] #identify{
        background:#151f2c;color:#eaf1f8;border-color:#2f4356}
      html:not(.occ-demo)[data-theme="dark"] .prompt,
      html:not(.occ-demo)[data-theme="dark"] .measure,
      html:not(.occ-demo)[data-theme="dark"] .value{
        background:#162836;color:#eaf1f8;border-color:#3a6a73}
      html:not(.occ-demo)[data-theme="dark"] .value.b{
        background:#2b211e;border-color:#ffb673}
      html:not(.occ-demo)[data-theme="dark"] :is(button,select,input:not([type=checkbox],[type=radio],[type=range]),textarea),
      html:not(.occ-demo)[data-theme="dark"] #occ-stage button{
        background:#1a2838;color:#eaf1f8;border-color:#3a5066}
      html:not(.occ-demo)[data-theme="dark"] button:hover:not(:disabled):not([aria-pressed=true]),
      html:not(.occ-demo)[data-theme="dark"] #occ-stage button:hover:not(:disabled):not([aria-pressed=true]){
        background:#253a50;border-color:#62dfc1}
      html:not(.occ-demo)[data-theme="dark"] button[aria-pressed=true],
      html:not(.occ-demo)[data-theme="dark"] button.primary,
      html:not(.occ-demo)[data-theme="dark"] #occ-stage button[aria-pressed=true],
      html:not(.occ-demo)[data-theme="dark"] #occ-stage #occ-mode,
      html:not(.occ-demo)[data-theme="dark"] #record #occ-add{
        background:#62dfc1;color:#082226;border-color:#62dfc1}
      html:not(.occ-demo)[data-theme="dark"] a{color:#7fe9d0}
      html:not(.occ-demo)[data-theme="dark"] :focus-visible{outline-color:#ffd187}
      /* Back-row classroom projector typography & readout hierarchy */
      html.occ-projector{--desk-top:64px;--desk-bottom:76px}
      html.occ-projector body{font-size:20px;line-height:1.58}
      html.occ-projector #occ-stage :is(button,a),
      html.occ-projector #occ-dock :is(button,select){font-size:17px;min-height:44px;padding:8px 14px}
      html.occ-projector #occ-stage #occ-name{font-size:21px}
      html.occ-projector #occ-dock output,
      html.occ-projector #occ-dock .occ-stat{font-size:17px}
      html.occ-projector #occ-dock .occ-stat output{font-size:28px;font-weight:750}
      html.occ-projector :where(main) :is(button,select,input:not([type=checkbox],[type=radio],[type=range])){
        font-size:18px;min-height:44px}
      html.occ-projector :where(main) :is(figcaption,.legend,.trace,.readout,.prompt,.measure,.hint,label,summary,th,td){
        font-size:18px;line-height:1.5}
      html.occ-projector :where(main) :is(.value strong,.step,.meters output,.measure strong,.pairTitle b,#verdict,#wallStream,#count,#pair-metrics){
        font-size:clamp(26px,2.8vw,42px);line-height:1.25}
      html.occ-projector #occ-projector[aria-pressed=true]{
        background:var(--desk-accent,#0c6260);color:#ffffff;border-color:var(--desk-accent,#0c6260)}
      html.occ-demo:not([data-theme="light"]).occ-projector #occ-projector[aria-pressed=true]{color:#082226}
      /* Classroom Simple Mode: collapse research/file tools from top bar while keeping #lang */
      html.occ-simple #occ-edit,html.occ-simple #occ-style,html.occ-simple #occ-load,
      html.occ-simple #occ-export,html.occ-simple #occ-session{display:none!important}
      @media(max-width:1000px){
        #occ-stage .occ-files .file-text,#occ-dock #occ-zen span,#occ-nav #occ-screen span{display:none}
        #occ-dock .occ-stat span{display:none}
        #occ-dock .occ-stat output{font-size:16px}
        #occ-dock #speed{max-width:130px}
        #occ-stage #occ-name{padding-left:12px;font-size:16px}
        #occ-dock [data-dock-speed]{margin-left:3px}
        #occ-dock [data-dock-speed] label{display:none}
      }
      @media(max-width:790px){
        html:not(.occ-demo) header #occ-stage{order:1;flex-basis:100%;justify-content:flex-start}
        html.occ-demo{--desk-top:50px;--desk-bottom:60px}
        #occ-stage #occ-more{display:inline-flex}
        .occ-demo #occ-stage .occ-files{position:absolute;right:10px;top:calc(100% + 6px);width:206px;padding:6px;
          display:none;background:#162230;border:1px solid #37485b;border-radius:8px;box-shadow:0 12px 26px #0006}
        .occ-demo #occ-stage .occ-files.open{display:grid;gap:4px;max-height:calc(100dvh - var(--desk-top) - 24px);overflow:auto}
        #occ-stage .occ-files button{justify-content:flex-start}
        #occ-stage .occ-files .file-text{display:inline}
        .occ-demo #occ-stage :is(a,button){padding:6px 8px}
        .occ-demo #occ-stage #occ-library{padding-right:4px}
        #occ-stage #occ-library span,#occ-stage #occ-fold span{display:none}
        #occ-dock,#occ-stream,#occ-native,#occ-nav{gap:4px}
        #occ-dock :is(button,select){padding:6px 8px;font-size:13px;min-width:34px}
        #occ-dock [data-action=run]{min-width:44px;padding:7px 11px}
        #occ-dock .occ-stat{padding-left:8px;margin-left:2px}
        #occ-native [data-dock-speed] input{width:75px}
      }
      @media(min-width:621px) and (max-width:740px){
        #occ-native [data-step],#occ-native #ant-reset{font-size:0;gap:0;min-width:38px}
      }
      @media(max-width:620px){
        html.occ-demo{--desk-bottom:98px}
        #occ-dock{padding:5px 10px;align-items:flex-end;justify-content:space-between}
        #occ-stream,#occ-native{flex-wrap:wrap;align-content:center;gap:4px;flex:1;height:100%;justify-content:flex-start}
        #occ-dock #occ-nav{position:absolute;right:10px;bottom:7px}
        #occ-dock #occ-nav button{min-width:34px;padding:5px}
        #occ-dock .occ-stat{position:absolute;left:10px;bottom:14px;border:0;padding:0}
        #occ-dock .occ-stat span{display:block}
        #occ-dock #ant-counter{margin:0;gap:4px}
        #occ-dock #occ-speed,#occ-dock #speed,#occ-native [data-dock-speed]{position:absolute;right:10px;top:7px}
        #occ-dock #occ-speed{max-width:64px}
        #occ-dock #speed{width:99px}
        #occ-dock [data-dock-speed]{flex-wrap:nowrap;gap:8px}
        #occ-dock [data-dock-speed] output{font-size:12px}
        #occ-dock #occ-stream,#occ-dock #occ-native{height:40px;align-self:flex-start}
        #occ-dock [data-action=run]{min-width:36px;padding:6px 9px}
        #occ-dock #occ-reset,#occ-dock [data-step],#occ-dock #live-reset,#occ-dock #play,#occ-dock #live-run,
        #occ-dock #ant-reset{font-size:0;gap:0;min-width:39px}
        #occ-dock #occ-run{font-size:13px}
        #occ-stage #occ-name{padding-left:8px;font-size:15px}
        header #occ-stage{gap:3px}
      }
      @media(max-width:390px){#occ-dock #occ-run{font-size:12px;gap:4px;padding:5px 7px;min-width:38px}}
    }
    @media print{#occ-stage,#occ-dock,#occ-status,[data-demo-only],#occ-help,#occ-drop{display:none!important}}
  </style>
  <a id="occ-library" data-demo-only></a>${canSwitch?'<button id="occ-name" type="button" aria-expanded="false" aria-controls="occ-related" data-demo-only></button><div id="occ-related" data-demo-only hidden></div>':'<b id="occ-name" data-demo-only></b>'}
  ${window.occEdit?'<button type="button" id="occ-edit" data-demo-only aria-haspopup="dialog"></button>':""}
  <div class="occ-files" id="occ-files">
    ${window.occAppearance?'<button type="button" id="occ-style" data-demo-only aria-expanded="false" aria-controls="occ-art"></button>':""}
    <button type="button" id="occ-load" data-demo-only></button>
    <input id="occ-data" type="file" accept=".json,application/json" hidden>
    <button type="button" id="occ-export" data-demo-only></button>
    ${window.occSession?'<button type="button" id="occ-session" data-demo-only aria-haspopup="dialog"></button>':""}
  </div>
  <button type="button" id="occ-fold" data-demo-only></button>
  ${canSimplify?'<button type="button" id="occ-simple" aria-pressed="true"></button>':""}
  <button type="button" id="occ-projector" aria-pressed="false"></button>
  <button type="button" id="occ-theme"></button>
  <a id="occ-read" target="_blank" rel="noopener" data-explain></a>
  <button type="button" id="occ-mode"></button>
  <button type="button" id="occ-more" data-demo-only aria-controls="occ-files" aria-expanded="false"></button>`;
  const icons={
    grid:"M3 3h7v7H3zM14 3l7 7V3zM3 21l7-7v7zM14 14h7v7h-7z",
    load:"M3 8V5h7l2 3h9v4M3 8v11h16l3-7H6l-3 7",
    edit:"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 17h6m-3-3v6",
    style:"M3 6h6m4 0h8M3 12h11m4 0h3M3 18h2m4 0h12M9 4h4v4H9zM14 10h4v4h-4zM5 16h4v4H5z",
    session:"M4 4h12l4 4v12H4zM8 4v6h8V4M8 20v-6h8v6",
    save:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    fold:"M3 4h18v16H3zM14 4v16M7 9l3 3-3 3",
    stage:"M3 5h18v11H3zM8 20h8M12 16v4",
    theme:"M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z",
    screen:"M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
    zen:"M8 3v5H3m13-5v5h5M3 16h5v5m13-5h-5v5",
    keys:"M2 5h20v14H2zM6 9h.3m3.7 0h.3m3.7 0h.3m3.7 0h.3M6 12h.3m3.7 0h.3m3.7 0h.3m3.7 0h.3M8 15h8",
    more:"M5 12h.5m6.5 0h.5m6.5 0h.5",
    close:"M6 6l12 12M6 18 18 6",
    reset:"M4 10a8 8 0 1 1 2 8M4 4v6h6"
  };
  const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${name==="grid"?"currentColor":"none"}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name==="more"?4:1.8}"><path d="${icons[name]}"/></svg>`;
  const dock=document.createElement("div");
  dock.id="occ-dock";
  dock.setAttribute("data-demo-only","");
  dock.innerHTML=`<div id="occ-native"></div>
    <div id="occ-nav"><button id="occ-help-open" type="button"></button>
    <button type="button" id="occ-zen"></button><button type="button" id="occ-screen"></button></div>`;
  const help=document.createElement("dialog");
  help.id="occ-help";
  help.setAttribute("aria-labelledby","occ-key-title");
  const drop=document.createElement("div");
  drop.id="occ-drop";drop.hidden=true;
  document.body.append(dock,help,drop);
  const status = document.createElement("span");
  status.id="occ-status";
  status.setAttribute("role","status");
  head.insertBefore(controls,head.querySelector("#lang").closest("header > *"));
  document.body.append(status);
  document.addEventListener("pointerdown",()=>{status.textContent="";},true);
  const get = id => document.getElementById("occ-"+id);
  const demo = () => root.classList.contains("occ-demo");
  const focused=()=>root.classList.contains("occ-focus");
  const readPref=key=>{try{return window.localStorage?.getItem(key)??null;}catch{return null;}};
  const writePref=(key,val)=>{try{if(val===null)window.localStorage?.removeItem(key);else window.localStorage?.setItem(key,val);}catch{}};
  const urlPrefs=new URLSearchParams(location.search);
  const validTheme=v=>v==="auto"||v==="light"||v==="dark";
  let themePref=validTheme(urlPrefs.get("theme"))?urlPrefs.get("theme"):(validTheme(readPref("occ-theme"))?readPref("occ-theme"):"auto");
  let projectorOn=urlPrefs.get("stage")==="large"?true:urlPrefs.get("stage")==="normal"?false:readPref("occ-projector")==="on";
  let simpleOn=canSimplify&&urlPrefs.get("research")!=="1"&&!urlPrefs.has("graph")&&readPref("occ-simple-"+lab)!=="off";
  const colorQuery=typeof window.matchMedia==="function"?window.matchMedia("(prefers-color-scheme: dark)"):null;
  function resolvedTheme(){
    if(themePref==="light"||themePref==="dark")return themePref;
    return colorQuery?.matches?"dark":"light";
  }
  function applyDisplayPrefs(){
    const theme=resolvedTheme();
    if(root.dataset)root.dataset.theme=theme;
    root.setAttribute?.("data-theme",theme);
    root.classList.toggle("occ-projector",projectorOn);
    if(canSimplify)root.classList.toggle("occ-simple",simpleOn);
  }
  colorQuery?.addEventListener?.("change",()=>{if(themePref==="auto"){applyDisplayPrefs();labels();}});
  function focusView(active){
    root.classList.toggle("occ-focus",active);
    labels();
    window.dispatchEvent(new Event("resize"));
  }
  const stream=window.occStream;
  const lang=document.getElementById("lang");
  const titles={
    world:["世界生成","World growth"],
    life:["生命游戏","Conway’s Life"],maze:["距离与搜索","Distance & search"],mission:["地图任务","Map mission"],ant:["兰顿蚂蚁","Langton’s ant"],
    rules:["一维元胞自动机","Cellular automata"],proof:["证明实验","Proof lab"],
    sierpinski:["谢尔宾斯基三角形","Sierpiński triangle"],golden:["杆长与黄金比","Strut lengths"],
    polyhedra:["多面体与对偶","Polyhedra & duals"],texture:["贴图与采样","Texture sampling"],
    timber:["木材切面","Wood sections"],noise:["密铺与噪声","Tiles & noise"]
  };
  const hasPanel=!["maze","mission","sierpinski","proof"].includes(lab);
  get("fold").hidden=!hasPanel;
  const native=get("native");
  const byId=id=>document.getElementById(id);
  const transport=lab==="ant"?["play","prev","next","ant-reset","speed","ant-counter"]:
    lab==="rules"?["live-run","live-back","live-step","live-reset","live-rate"]:[];
  const mounts=[];
  function moveInto(node,host){
    const marker=document.createComment("occ");
    node.before(marker);
    host.append(node);
    mounts.push([node,marker]);
  }
  function arrange(active){
    if(active&&!mounts.length){
      moveInto(lang,get("files"));
      for(const slot of document.querySelectorAll("[data-desk-items]")){
        for(const id of slot.dataset.deskItems.split(" "))moveInto(byId(id),slot);
      }
      for(const key of transport){
        const node=byId(key);
        moveInto(key==="live-rate"?node.closest("[data-dock-speed]"):node,native);
      }
    }else if(!active){
      for(const [node,marker] of mounts.splice(0))marker.replaceWith(node);
    }
  }
  if(lab==="rules"){
    const open=document.createElement("button");
    open.id="occ-resume";
    open.onclick=()=>byId("live-toggle").click();
    native.after(open);
  }
  function menu(active){
    get("files").classList.toggle("open",active);
    get("more").setAttribute("aria-expanded",String(active));
  }
  function relatedMenu(active){
    if(!canSwitch)return;
    get("related").hidden=!active;
    get("name").setAttribute("aria-expanded",String(active));
  }
  if(canSwitch)get("name").onclick=()=>relatedMenu(get("related").hidden);
  get("more").onclick=()=>menu(!get("files").classList.contains("open"));
  document.addEventListener("click",event=>{
    if(!get("more").contains(event.target))menu(false);
    if(!get("name").contains(event.target))relatedMenu(false);
  });
  get("fold").onclick=()=>{
    if(focused()){
      root.classList.remove("occ-fold");
      return focusView(false);
    }
    root.classList.toggle("occ-fold");
    labels();
    window.dispatchEvent(new Event("resize"));
  };
  get("zen").onclick=()=>focusView(!focused());
  get("help-open").onclick=()=>{
    stream?.pause();window.occPause?.();
    labels();
    help.showModal();
  };
  help.onclick=event=>{if(event.target===help||event.target.closest("button"))help.close();};
  const panel=document.createElement("div");
  const art=window.occAppearance;
  const squareField=["life","ant"].includes(lab);
  const timed=squareField||["sierpinski","rules"].includes(lab);
  let scheme=occPalette.preset(art?.theme??0);
  if(art?.theme===2)scheme.visible=false;
  if(lab==="life"&&art)art.setShader=shader=>applyScheme({...scheme,shader:occPalette.validateShader(shader)});
  function applyScheme(value){
    scheme=value;
    window.occGrid=demo()?{...value,paint:squareField?occPalette.paint(value.regions):undefined}:undefined;
    art.redraw();
    if(!get("art").hidden)syncArt();
  }
  function syncArt(){
    const line=t("网格线","Grid lines");
    const pane=get("art");
    pane.setAttribute("aria-label",t("画布外观","Canvas style"));
    get("art-title").textContent=pane.getAttribute("aria-label");
    get("art-close").title=t("关闭","Close");
    get("art-close").setAttribute("aria-label",get("art-close").title);
    for(const [i,theme] of occPalette.themes.entries()){
      const key="theme-"+i;
      get(key+"-name").textContent=t(...theme.name);
      get(key).setAttribute("aria-pressed",String(occPalette.colors.every((k,j)=>scheme[k]===theme.colors[j])));
    }
    const labels={temporal:["分代着色","By generation"],birth:["按连续存活起点（回看内）","First live step in history"],edge:["格子边缘","Edges"],gradient:[lab==="life"?"单图渐变":"渐变","Gradient"],scale:["格子大小","Cell size"],visible:[line,line],width:["线宽","Width"],opacity:["不透明度","Opacity"],shape:["格子形状","Cell shape"],
      background:["底色","Paper"],primary:["主色","Main"],secondary:["辅色","Second"],accent:["强调色","Accent"]};
    for(const [key,title] of Object.entries(labels)){
      const el=get("art-"+key);
      if(!el)continue;
      get("art-"+key+"-label").textContent=t(...title);
      if(el.type==="checkbox")el.checked=scheme[key];
      else if(el.value!==String(scheme[key]))el.value=scheme[key];
    }
    get("art-color").value=scheme.color;
    get("art-color").setAttribute("aria-label",t("网格线颜色","Grid line color"));
    if(get("art-scale"))get("art-scale-out").textContent=Math.round(scheme.scale*100)+"%";
    get("art-width-out").textContent=scheme.width+" px";
    get("art-opacity-out").textContent=Math.round(scheme.opacity*100)+"%";
    if(get("art-shape")){
      const names=[["方格","Squares"],["圆点","Dots"],["菱形","Diamonds"],["圆角","Rounded"],
        ["短笔触","Dabs"],["墨点","Ink"],["弧笔触","Strokes"]];
      names.forEach((name,i)=>get("art-shape").options[i].textContent=t(...name));
    }
    if(timed){
      get("art-tones").hidden=!scheme.temporal;
      scheme.colors.forEach((c,i)=>{
        const el=get("tone-"+i);
        el.value=c;
        el.title=t("第 "+i+" 代起，每六代","Every 6th generation from "+i);
        el.setAttribute("aria-label",el.title);
      });
    }
    if(squareField){
      [["无描边","Plain"],["描边","Outline"],["柔边","Soft"]].forEach((name,i)=>get("art-edge").options[i].textContent=t(...name));
      get("art-edgeColor").value=scheme.edgeColor;
      get("art-edgeColor").setAttribute("aria-label",t("边缘颜色","Edge color"));
      get("regions-label").textContent=t("分区着色","Color regions");
      get("regions-help").textContent=t("按顺序匹配 x、y、t。留空可移除。","First match wins. Use x, y, t. Clear to remove.");
      get("regions-apply").textContent=t("应用分区","Apply regions");
      for(let i=0;i<4;i++){
        const el=get("zone-"+i),ink=get("pigment-"+i);
        el.setAttribute("aria-label",t("分区条件 ","Region ")+(i+1));
        ink.setAttribute("aria-label",t("分区颜色 ","Region color ")+(i+1));
        if(!get("regions").open){
          el.value=scheme.regions[i]?.formula??"";
          ink.value=scheme.regions[i]?.color??scheme.colors[(i+2)%6];
        }
      }
    }
    get("art-file").textContent=t("下载外观","Style file");
    get("art-reset").textContent=t("恢复默认","Reset");
    get("art-png").textContent=t("导出 PNG","Save PNG");
  }
  function openArt(open){
    get("art").hidden=!open;
    get("style").setAttribute("aria-expanded",String(open));
    if(open)syncArt();
  }
  if(art){
    const pane=document.createElement("section");
    pane.id="occ-art";
    pane.hidden=true;
    pane.setAttribute("data-live-view","");
    pane.setAttribute("data-demo-only","");
    const color=k=>`<label><input type="color" id="occ-art-${k}"><span id="occ-art-${k}-label"></span></label>`;
    const slider=(key,min,max,step)=>`<label class="art-line"><span id="occ-art-${key}-label"></span>
      <input id="occ-art-${key}" type="range" min="${min}" max="${max}" step="${step}"><output id="occ-art-${key}-out"></output></label>`;
    pane.innerHTML=`<div class="art-row"><strong id="occ-art-title"></strong><button id="occ-art-close" type="button">×</button></div>
      <div class="swatches">${occPalette.themes.map(({colors,shape},i)=>`<button type="button" id="occ-theme-${i}">
        <i style="background:${colors[0]}">${colors.slice(1,4).map(c=>`<b style="background:${c};${shape==="circle"?"border-radius:50%":shape==="diamond"?"transform:rotate(45deg)":""}"></b>`).join("")}</i>
        <span id="occ-theme-${i}-name"></span></button>`).join("")}</div>
      <div class="swatches">${occPalette.colors.slice(0,4).map(color).join("")}</div>
      ${["life","ant","sierpinski"].includes(lab)?`<label class="art-row"><span id="occ-art-shape-label"></span>
        <select id="occ-art-shape"><option value="square"></option><option value="circle"></option><option value="diamond"></option>
        <option value="round"></option><option value="brush"></option><option value="ink"></option><option value="dash"></option></select></label>`:""}
      ${squareField?`<div class="art-row"><label for="occ-art-edge" id="occ-art-edge-label"></label>
        <select id="occ-art-edge"><option value="plain"></option><option value="rim"></option><option value="soft"></option></select>
        <input type="color" id="occ-art-edgeColor"></div>${slider("scale",.5,1,.01)}
      <label class="art-row"><span id="occ-art-gradient-label"></span><input id="occ-art-gradient" type="checkbox"></label>`:""}
      ${timed?`<label class="art-row"><span id="occ-art-temporal-label"></span><input id="occ-art-temporal" type="checkbox"></label>
        <div id="occ-art-tones" hidden><div class="art-row">${Array.from({length:6},(_,i)=>`<input type="color" id="occ-tone-${i}">`).join("")}</div>
        ${lab==="life"?'<label class="art-row"><span id="occ-art-birth-label"></span><input id="occ-art-birth" type="checkbox"></label>':""}</div>`:""}
      ${squareField?`<details id="occ-regions"><summary id="occ-regions-label"></summary><p id="occ-regions-help"></p>
        ${["x < 0","y >= 0","x^2+y^2 < 100","(x+y+t)%2 = 0"].map((p,i)=>`<div class="art-row">
        <input type="text" maxlength="512" spellcheck="false" id="occ-zone-${i}" placeholder="${p}">
        <input type="color" id="occ-pigment-${i}"></div>`).join("")}
        <button type="button" id="occ-regions-apply"></button><output role="status" id="occ-zone-info"></output></details>`:""}
      <div class="art-row"><label class="art-row"><input id="occ-art-visible" type="checkbox"><span id="occ-art-visible-label"></span></label>
        <input type="color" id="occ-art-color"></div>
      ${slider("width",.5,3,.25)}${slider("opacity",.1,1,.05)}
      <div class="art-row"><button id="occ-art-reset" type="button"></button><button type="button" id="occ-art-file"></button><button type="button" id="occ-art-png"></button></div>`;
    document.body.append(pane);
    get("style").onclick=()=>openArt(pane.hidden);
    get("art-close").onclick=()=>{openArt(false);get("style").focus();};
    get("art-reset").onclick=()=>{
      if(squareField)get("regions").open=false;
      applyScheme(occPalette.preset(0));
    };
    if(squareField)get("regions-apply").onclick=()=>{
      const regions=[];
      for(let i=0;i<4;i++){
        const formula=get("zone-"+i).value;
        if(!formula.trim())continue;
        try{window.occCoordinates.compile(formula);}
        catch(error){
          get("zone-info").textContent=t(" 第 "+(i+1)+" 行，第 "+(error.position+1)+" 字符"," Row "+(i+1)+", column "+(error.position+1));
          get("zone-"+i).focus();return;
        }
        regions.push({formula,color:get("pigment-"+i).value});
      }
      get("zone-info").textContent=" ✓ "+regions.length;
      applyScheme({...scheme,regions});
    };
    occPalette.themes.forEach((_,i)=>get("theme-"+i).onclick=()=>applyScheme({...occPalette.preset(i),
      temporal:scheme.temporal,birth:scheme.birth,regions:scheme.regions,...(scheme.shader?{shader:scheme.shader}:{})}));
    pane.oninput=({target})=>{
      if(target.id.startsWith("occ-tone-")){
        const colors=scheme.colors.slice();
        colors[Number(target.id.at(-1))]=target.value;
        applyScheme({...scheme,colors});return;
      }
      if(!target.id.startsWith("occ-art-"))return;
      const key=target.id.slice("occ-art-".length);
      const value=target.type==="checkbox"?target.checked:target.type==="range"?target.valueAsNumber:target.value;
      applyScheme({...scheme,[key]:value});
    };
    document.addEventListener("pointerdown",e=>{
      if(!pane.hidden&&!pane.contains(e.target)&&!get("style").contains(e.target))openArt(false);
    },true);
    get("art-file").onclick=()=>{
      const data=JSON.stringify({version:"occ-style-1",grid:scheme},null,2);
      experimentLog.download(new Blob([data],{type:"application/json"}),"occ-style.json");
    };
    get("art-png").onclick=()=>{
      const boards=art.canvases().filter(c=>c.width&&c.height&&c.clientWidth&&c.clientHeight)
        .map(c=>art.exportPlot?art.exportPlot(c):c);
      const fail=()=>{status.textContent=t("请先显示实验画布。","Show a canvas before exporting.");};
      if(!boards.length)return fail();
      const image=document.createElement("canvas");
      const gap=16;
      image.width=boards.reduce((sum,c)=>sum+c.width,0)+gap*(boards.length-1);
      image.height=Math.max(...boards.map(c=>c.height));
      const ctx=image.getContext("2d");
      ctx.fillStyle=scheme.background;ctx.fillRect(0,0,image.width,image.height);
      let x=0;
      for(const c of boards){ctx.drawImage(c,x,Math.floor((image.height-c.height)/2));x+=c.width+gap;}
      image.toBlob(blob=>blob?experimentLog.download(blob,"occ-"+lab+".png"):fail());
    };
  }
  let timer=null,steps=0n,maxSpeed,fileRequest=0;
  const part=id=>panel.querySelector("#occ-"+id);
  const canReview=Boolean(stream?.history&&stream.seek);
  const presenterBack=canReview||["ant","rules","maze","mission","proof"].includes(lab);
  let trackOrigin=0n;
  function historyView(){
    if(!canReview)return;
    const range=stream.history();
    root.classList.toggle("occ-history",!!range);
    get("history").hidden=!range;
    if(!range)return;
    const {min,current,max,unit=["代","Generation"]}=range;
    const track=get("track"),input=get("position");
    if(current<trackOrigin||trackOrigin<min||current>trackOrigin+512n||trackOrigin>max||max-min<=512n){
      trackOrigin=max-min<=512n?min:current+256n>max?max-512n:current-min>256n?current-256n:min;
    }
    const upper=trackOrigin+512n<max?trackOrigin+512n:max;
    track.max=String(upper-trackOrigin);
    track.value=String(current-trackOrigin);
    track.disabled=min===max;
    const noun=t(({代:"代数",行:"行号",批:"批次"})[unit[0]]||unit[0],unit[1]);
    const interval=min+" – "+max;
    const extent=t("可回看 ","History ")+interval;
    track.title=noun+" "+trackOrigin+" – "+upper;
    track.setAttribute("aria-valuetext",noun+" "+current);
    get("when").textContent=extent;
    input.title=extent;
    input.setAttribute("data-long",String(String(max).length>6));
    get("unit-label").textContent=noun;
    input.setAttribute("aria-label",noun+" · "+extent);
    if(document.activeElement!==input)input.value=String(current);
    get("back").disabled=current===min;
    get("latest").disabled=current===max;
    part("reset").disabled=!steps&&min===max;
  }
  function installHistory(){
    const timeline=document.createElement("div");
    timeline.id="occ-history";
    timeline.hidden=true;
    timeline.innerHTML=`<button id="occ-back" type="button" data-step="prev"></button>
      <span id="occ-when"></span><input id="occ-track" type="range" min="0" step="1">
      <label id="occ-unit-label" for="occ-position"></label><input id="occ-position" inputmode="numeric" autocomplete="off">
      <button id="occ-jump" type="button"></button><button id="occ-latest" type="button"></button>`;
    dock.prepend(timeline);
    function seek(n){
      const range=stream.history();
      if(!range)return;
      stream.pause();
      if(n<range.min||n>range.max){
        status.textContent=t("请输入范围内的整数。","Use a whole number in range. ")+range.min+" – "+range.max;
        return;
      }
      stream.seek(n);
      status.textContent="";
      historyView();
    }
    const input=get("position"),track=get("track");
    get("back").onclick=()=>seek(stream.history().current-1n);
    get("latest").onclick=()=>seek(stream.history().max);
    track.onpointerdown=()=>stream.pause();
    track.oninput=()=>seek(trackOrigin+BigInt(track.value));
    input.onfocus=()=>{stream.pause();input.select();};
    input.onkeydown=e=>{
      if(e.key==="Enter"){e.preventDefault();get("jump").click();}
      if(e.key==="Escape"){input.blur();historyView();}
    };
    get("jump").onclick=()=>{
      const text=input.value.trim();
      input.blur();
      seek(/^\d+$/.test(text)&&text.length<=100?BigInt(text):-1n);
    };
    stream.refresh=historyView;
  }
  function streamLabels(){
    if(!stream)return;
    const title=t(...stream.label);
    part("run").textContent=timer===null?title:t("暂停","Pause");
    part("run").setAttribute("aria-pressed",String(timer!==null));
    part("once").textContent=t("单步","Step");
    part("reset").innerHTML=icon("reset")+t("复位","Reset");
    part("reset").title=t("复位","Reset");
    part("once").title=t("单步","Step");
    part("unit").textContent=lab==="world"?t("已播放步数","Steps played"):canReview?t("累计推演","Steps run"):t("次数","Trials");
    part("reset").disabled=!steps;
    if(maxSpeed)maxSpeed.textContent=t("全速","Max");
    part("speed").setAttribute("aria-label",t("演示速度","Speed"));
    part("total").textContent=steps.toLocaleString("en-US");
    part("total").setAttribute("aria-label",t("累计次数","Iterations"));
    historyView();
  }
  if(stream){
    panel.id="occ-stream";
    panel.setAttribute("data-demo-only","");
    panel.innerHTML=`<button id="occ-run" data-action="run" type="button"></button>
      <button id="occ-once" data-step="next" type="button"></button><button id="occ-reset" type="button"></button>
      <select id="occ-speed"><option value="0.25">¼×</option><option value="0.5">½×</option>
        <option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>
      <div class="occ-stat"><span id="occ-unit"></span><output id="occ-total" aria-live="off"></output></div>`;
    dock.prepend(panel);
    function pause(){
      if(typeof timer==="function")timer();
      else if(timer!==null)clearTimeout(timer);
      timer=null;
      streamLabels();
    }
    function countSteps(n){
      steps+=BigInt(n);
      part("reset").disabled=false;
      part("total").textContent=steps.toLocaleString("en-US");
      historyView();
    }
    if(stream.batch){
      const speed=part("speed");
      maxSpeed=new Option("Max","max");
      speed.add(maxSpeed);
      stream.fast=count=>{
        pause();
        timer=stream.batch(count,(n,done)=>{
          countSteps(n);
          if(done)pause();
        });
        streamLabels();
      };
      speed.onchange=()=>{
        if(timer!==null){pause();part("run").click();}
      };
    }
    function advance(){
      if(!steps&&stream.start?.()===false)return false;
      if(stream.step()===false)return false;
      countSteps(1);
    }
    function schedule(){
      timer=setTimeout(()=>{
        if(advance()===false)return pause();
        if(timer!==null)schedule();
      },Math.max(16,stream.delay/Number(part("speed").value)));
    }
    stream.pause=pause;
    stream.readCount=()=>String(steps);
    stream.restoreCount=count=>{steps=BigInt(count);streamLabels();};
    stream.invalidate=()=>{
      steps=0n;
      pause();
    };
    if(canReview)installHistory();
    part("run").onclick=()=>{
      fileRequest++;
      if(timer!==null)return pause();
      if(stream.batch&&(part("speed").value==="max"||stream.custom?.()))return stream.fast(null);
      schedule();
      if(advance()===false)return pause();
      streamLabels();
    };
    part("once").onclick=()=>{fileRequest++;pause();if(stream.custom?.())stream.fast(1n);else advance();};
    part("reset").onclick=()=>{
      fileRequest++;
      if(steps||canReview)stream.reset();
      stream.invalidate();
    };
    document.addEventListener("pointerdown",e=>{
      if(timer!==null&&!head.contains(e.target)&&!dock.contains(e.target)&&!e.target.closest("[data-live-view]"))pause();
    },true);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
    window.addEventListener("pagehide",pause);
    window.addEventListener("hashchange",stream.invalidate);
  }
  function label(id,graphic,caption,short=caption){
    const button=get(id);
    button.innerHTML=icon(graphic)+(short?`<span class="file-text">${short}</span>`:"");
    button.setAttribute("aria-label",caption);
    button.title=caption;
  }
  function labels(){
    streamLabels();
    const home="index.html"+t("","?lang=en");
    get("library").href=home+"#demo";
    label("library","grid",t("全部实验","All experiments"),"OCC");
    get("name").textContent=t(...titles[lab]);
    if(canSwitch){
      get("name").title=t("另开实验对照","Compare in another tab");
      const langParam=t("","&lang=en");
      get("related").innerHTML=related.filter(id=>id!==lab).map(id=>
        `<a target="_blank" rel="noopener" href="${id}-lab.html?mode=demo${langParam}${id==="rules"?"#live":""}">${t(...titles[id])} <span>↗</span></a>`).join("")+
        `<a target="_blank" rel="noopener" href="${home}#demo/patterns">${t("构型库","Pattern library")} <span>↗</span></a>`;
    }
    get("read").href=lab==="world"?"world-lab.html"+t("","?lang=en")+"#guide":
      home+(lab==="mission"?"#investigation/maze":lab==="proof"?"#teach/proof":"#note/"+(lab==="life"?"rules":lab));
    get("read").textContent=t("阅读 ↗","Read ↗");
    get("mode").textContent=demo()?t("讲解","Explain"):t("演示","Present");
    if(art){
      label("style","style",t("外观","Style"));
      if(!get("art").hidden)syncArt();
    }
    if(window.occEdit)label("edit","edit",t("构型编辑","Edit pattern"));
    label("load","load",session||art?t("载入文件","Load file"):t("载入条件","Load setup"));
    if(session)label("session","session",t("保存现场","Save session"));
    label("export","save",t("保存条件","Save setup"));
    label("more","more",t("文件与语言","Files & language"),"");
    label("fold","fold",t("参数","Parameters"));
    get("fold").setAttribute("aria-pressed",String(!root.classList.contains("occ-fold")));
    if(canSimplify){
      const sb=get("simple");
      sb.textContent=simpleOn?t("完整研究","Full lab"):t("回精简课堂","Simple view");
      sb.title=simpleOn?t("当前为课堂精简视图，点击展开全部研究控件","Classroom simple view — click for full lab controls"):t("当前为完整研究视图，点击切回课堂精简","Full lab view — click for classroom simple view");
      sb.setAttribute("aria-pressed",String(!simpleOn));
    }
    label("projector","stage",projectorOn?t("退出大屏字号","Exit large text"):t("投影大屏字号","Large screen text"),t("大屏","Large"));
    get("projector").setAttribute("aria-pressed",String(projectorOn));
    const themeText=themePref==="light"?t("亮屏","Light"):themePref==="dark"?t("暗光","Dark"):t("自动","Auto");
    const themeHint=themePref==="light"?t("外观：亮屏投影（点击切暗光）","Theme: Bright projector (switch to dark)"):
      themePref==="dark"?t("外观：暗光机房（点击切自动）","Theme: Dark room (switch to auto)"):
      t("外观：跟随系统（点击切亮屏）","Theme: System auto (switch to bright)");
    label("theme","theme",themeHint,themeText);
    get("theme").setAttribute("aria-pressed",String(themePref!=="auto"));
    label("help-open","keys",t("快捷键","Keyboard shortcuts"),"");
    label("zen","zen",focused()?t("退出专注","Exit focus"):t("专注","Focus"));
    get("zen").setAttribute("aria-pressed",String(focused()));
    label("screen","screen",document.fullscreenElement?t("退出全屏","Exit full screen"):t("全屏","Full screen"));
    get("screen").hidden=!document.fullscreenEnabled;
    if(lab==="rules")get("resume").textContent=t("进入连续推演","Open continuous run");
    if(transport.length){
      byId(transport[0]).dataset.action="run";
      const reset=byId(lab==="ant"?"ant-reset":"live-reset");
      if(demo())reset.innerHTML=icon("reset")+t("重置","Reset");
      else reset.textContent=lab==="ant"?t("重置","Reset"):t("重置到第 0 行","Reset to row 0");
      reset.title=reset.textContent;
      byId(lab==="ant"?"next":"live-step").dataset.step="next";
      byId(lab==="ant"?"prev":"live-back").dataset.step="prev";
    }
    if(canReview){
      const back=get("back");
      back.title=t("退一步","Back one step");
      back.setAttribute("aria-label",back.title);
      get("track").setAttribute("aria-label",t("回看进度","Timeline"));
      get("jump").textContent=t("定位","Go");
      get("latest").textContent=t("回到最新","Latest");
    }
    const liveKeys=lab!=="rules"||!byId("live").hidden;
    const keys=[...(liveKeys?[["Space",t("运行或暂停","Run or pause")],["→",t("单步","Step")],["R",t("复位","Reset")]]:[]),
      ...(lab==="ant"?[["←",t("退一步","Back one step")],["＋ / −",t("缩放","Zoom")]]:[]),
      ...(canReview?[["←",t("回看上一步","Review previous step")],["End",t("回到最新","Latest")]]:[]),
      ...(["ant","life"].includes(lab)?[["Shift + ↗",t("拖动框选放大","Drag to zoom into a box")],
        ["↔",t("双指缩放","Pinch to zoom")]]:[]),
      ...(lab==="proof"?[["A / B / C",t("选择答案","Choose an answer")]]:[]),
      ...(art?[["G",t("显示或隐藏网格线","Toggle grid")]]:[]),
      ...(hasPanel?[["P",t("参数区","Parameters")]]:[]),
      ...(liveKeys?[presenterBack
        ?["PageDown / PageUp",t("翻页笔：下一步 / 上一步","Presenter: next / previous")]
        :["PageDown",t("翻页笔：下一步","Presenter: next")]]:[]),
      ["F",t("专注视图","Focus view")],["Esc",t("退出专注","Exit focus")],["?",t("快捷键","Shortcuts")]];
    help.innerHTML=`<div><strong id="occ-key-title">${t("快捷键","Keyboard shortcuts")}</strong><button type="button" aria-label="${t("关闭","Close")}">${icon("close")}</button></div>`+
      keys.map(([key,text])=>`<div>${text}<kbd>${key}</kbd></div>`).join("");
    drop.textContent=art?t("松开载入实验文件","Drop a lab file"):t("松开载入实验条件","Drop to load setup");
    status.textContent="";
  }
  function present(value){
    if(!value){
      root.classList.remove("occ-focus");
      stream?.pause();
      window.occPause?.();
    }
    arrange(value);
    root.classList.toggle("occ-demo",value);
    applyDisplayPrefs();
    if(art){openArt(false);applyScheme(scheme);}
    menu(false);
    labels();
    window.dispatchEvent(new Event("resize"));
  }
  if(canSimplify)get("simple").onclick=()=>{
    simpleOn=!simpleOn;
    writePref("occ-simple-"+lab,simpleOn?"on":"off");
    applyDisplayPrefs();
    labels();
    window.dispatchEvent(new Event("resize"));
  };
  get("projector").onclick=()=>{
    projectorOn=!projectorOn;
    writePref("occ-projector",projectorOn?"on":"off");
    applyDisplayPrefs();
    labels();
    window.dispatchEvent(new Event("resize"));
  };
  get("theme").onclick=()=>{
    themePref=themePref==="auto"?"light":themePref==="light"?"dark":"auto";
    writePref("occ-theme",themePref);
    applyDisplayPrefs();
    labels();
  };
  function stepGroup(containerId,attr,val,dir){
    const host=byId(containerId);
    const items=host?.querySelectorAll?Array.from(host.querySelectorAll("button")):[];
    if(!items.length)return false;
    const idx=items.findIndex(el=>el.getAttribute?.(attr)===val||el[attr]===val);
    const next=idx<0?(dir>0?0:items.length-1):idx+dir;
    if(next<0||next>=items.length)return true;
    items[next].click();
    return true;
  }
  function presenterStep(dir){
    if(lab==="maze"||lab==="mission"){
      if(window.occMissionStep?.(dir))return;
      const cmp=byId("comparison");
      if(cmp&&!cmp.hidden){
        const btn=byId(dir>0?"next":"prev");
        if(btn&&!btn.disabled)btn.click();
        return;
      }
      if(steps>0n){if(dir>0)byId("occ-once")?.click();return;}
      if(stepGroup("maps","aria-pressed","true",dir))return;
    }
    if(lab==="proof"){
      const inst=byId("instances");
      if(!inst||inst.hidden){
        if(stepGroup("levels","aria-current","step",dir))return;
      }
    }
    if(lab==="ant"){
      const btn=byId(dir>0?"next":"prev");
      if(btn&&!btn.disabled)btn.click();
      return;
    }
    if(lab==="rules"){
      byId(dir>0?"live-step":"live-back")?.click();
      return;
    }
    if(dir>0){
      const once=byId("occ-once");
      if(once&&!once.disabled)once.click();
    }else if(canReview&&!get("history").hidden){
      const back=byId("occ-back");
      if(back&&!back.disabled)back.click();
    }
  }
  get("mode").onclick=()=>{
    present(!demo());
    if(!demo() && document.fullscreenElement)document.exitFullscreen();
    const url=new URL(location.href);
    if(demo())url.searchParams.set("mode","demo");
    else url.searchParams.delete("mode");
    try{history.replaceState(null,"",url);}
    catch{ /* Some file origins allow only fragment changes. */ }
  };
  get("screen").onclick=async()=>{
    if(!document.fullscreenEnabled)return focusView(!focused());
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await root.requestFullscreen();
    }catch{
      if(!document.fullscreenElement)focusView(!focused());
    }
  };
  document.addEventListener("keydown",event=>{
    if(!demo()||event.isComposing||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||help.open||document.querySelector?.("dialog[open]")||event.target.closest("#grid-editor,#occ-session-box,#formula-box,#rules-panel,#comparisons,#net-code"))return;
    if(event.key==="Escape"){
      status.textContent="";
      if(art&&!get("art").hidden)get("art-close").click();
      else if(canSwitch&&!get("related").hidden){relatedMenu(false);get("name").focus();}
      else if(get("files").classList.contains("open")){menu(false);get("more").focus();}
      else if(focused())focusView(false);
      return;
    }
    if(event.target.closest("input,select,textarea,summary,[contenteditable=true],[role=slider],.cm-editor"))return;
    const key=event.key.toLowerCase();
    if(key==="pagedown"||key==="pageup"){
      if(lab==="rules"&&byId("live").hidden)return;
      if(key==="pageup"&&!presenterBack)return;
      event.preventDefault();
      if(event.repeat)return;
      presenterStep(key==="pagedown"?1:-1);
      return;
    }
    if(key===" "&&event.target.closest("button,a")&&event.target.matches(":focus-visible"))return;
    if(key.startsWith("arrow")&&event.target!==document.body&&!dock.contains(event.target))return;
    const actions={f:"occ-zen","?":"occ-help-open"};
    if(art)actions.g="occ-art-visible";
    if(hasPanel)actions.p="occ-fold";
    if(lab==="ant")Object.assign(actions,{" ":"play",arrowright:"next",arrowleft:"prev",r:"ant-reset","+":"plus","=":"plus","-":"minus"});
    else if(lab==="rules"){
      if(!byId("live").hidden)Object.assign(actions,{" ":"live-run",arrowleft:"live-back",arrowright:"live-step",r:"live-reset"});
    }else Object.assign(actions,{" ":"occ-run",arrowright:"occ-once",r:"occ-reset"});
    if(canReview&&!get("history").hidden)Object.assign(actions,{arrowleft:"occ-back",end:"occ-latest"});
    if(!Object.hasOwn(actions,key))return;
    event.preventDefault();
    if(!event.repeat||key.startsWith("arrow"))byId(actions[key]).click();
  },true);
  if(stream)document.addEventListener("keydown",e=>{
    if(timer!==null&&!head.contains(e.target)&&!dock.contains(e.target)&&!e.defaultPrevented&&e.key!=="Tab"&&!e.target.closest("[data-live-view]"))stream.pause();
  },true);
  document.addEventListener("fullscreenchange",labels);
  document.getElementById("lang").addEventListener("click",()=>{
    try{
      if(typeof history!=="undefined"&&typeof location!=="undefined"){
        const url=new URL(location.href);
        if(root.lang.startsWith("en"))url.searchParams.set("lang","en");
        else url.searchParams.delete("lang");
        history.replaceState(null,"",url);
      }
    }catch{ /* File origins can restrict query updates. */ }
    labels();
  });
  const session=window.occSession;
  const sessionSpeed=()=>stream?part("speed"):byId("speed");
  if(session){
    const dialog=document.createElement("dialog");
    dialog.id="occ-session-box";
    dialog.setAttribute("aria-labelledby","occ-session-title");
    dialog.innerHTML=`<strong id="occ-session-title"></strong>
      <label id="occ-note-label" for="occ-session-note"></label>
      <textarea id="occ-session-note" maxlength="1000" rows="4"></textarea>
      <label id="occ-single-label" hidden><input id="occ-single" type="checkbox"> <span id="occ-single-text"></span></label>
      <p id="occ-session-info"></p>
      <div id="occ-seed" hidden><canvas id="occ-seed-img" width="92" height="92"></canvas>
      <div><span id="occ-seed-info"></span><select id="occ-seed-side"></select><select id="occ-seed-layer"></select>
      <a id="occ-seed-link" target="_blank" rel="noopener"></a></div></div>
      <div><button id="occ-session-close" type="button"></button>
      <button type="button" id="occ-session-save"></button></div>`;
    document.body.append(dialog);
    function patterns(){
      if(!session.patterns)return;
      const box=get("seed"),list=session.patterns();
      box.hidden=false;
      const choose=get("seed-side"),layer=get("seed-layer");
      choose.hidden=list.length<2;
      choose.replaceChildren(...list.map((v,i)=>new Option(v.name,i)));
      choose.setAttribute("aria-label",t("取样来源","Sample source"));
      layer.setAttribute("aria-label",t("带入图层","Destination field"));
      layer.replaceChildren(...[["grass","植被","Plants"],["height","地形","Relief"],["water","含水量","Water"]]
        .map(([key,zh,en])=>new Option(t(zh,en),key)));
      const paint=()=>{
        const sample=list[choose.selectedIndex];
        const live=sample.bits.reduce((a,b)=>a+b,0);
        const canvas=get("seed-img"),ctx=canvas.getContext("2d");
        ctx.fillStyle="#0a1927";ctx.fillRect(0,0,92,92);
        ctx.fillStyle="#8fe1c4";
        for(let i=0;i<529;i++)if(sample.bits[i])ctx.fillRect(i%23*4,Math.floor(i/23)*4,3,3);
        get("seed-info").textContent=sample.name+" · "+live+" / 529";
        const link=get("seed-link");
        link.textContent=t("带入生态演化 ↗","Open in Living worlds ↗");
        link.href="biosphere.html?from="+lab+"&field="+layer.value+t("","&lang=en")+"#terrain="+experimentLog.terrain(sample.bits,layer.value);
      };
      choose.onchange=layer.onchange=paint;paint();
    }
    get("session").onclick=()=>{
      stream?.pause();window.occPause?.();
      get("session-title").textContent=t("保存实验现场","Save session")+" · "+t(...titles[lab]);
      get("note-label").textContent=t("实验备注（可选）","Experiment notes (optional)");
      get("session-note").placeholder=t("改动了什么？下一步想验证什么？","What changed? What will you check next?");
      const branched=session.hasBranches?.();
      get("single-label").hidden=!branched;
      get("single").checked=false;
      get("single-text").textContent=t("仅保存当前分支","Save only this branch");
      get("session-info").textContent=branched?t("默认保存全部分支和备注。分享前请检查其余分支。","All branches and notes are included by default. Review them before sharing."):t("JSON 文件包含当前进度、参数、外观和备注。拖入同一实验即可继续。","The JSON includes progress, settings, style and notes. Drop it into this lab to resume.");
      get("session-close").textContent=t("关闭","Close");
      get("session-save").textContent=t("下载现场","Download session");
      patterns();
      dialog.showModal();
    };
    get("session-close").onclick=()=>dialog.close();
    get("session-save").onclick=()=>{
      try{
        const data=experimentLog.session(lab,get("single").checked?session.capture(true):session.capture(),get("session-note").value,sessionSpeed().value,String(steps),scheme);
        const blob=new Blob([JSON.stringify(data)],{type:"application/json"});
        if(blob.size>8388608)throw new RangeError("Oversized");
        experimentLog.download(blob,"occ-"+lab+"-session.json");
        dialog.close();
      }catch{
        get("session-info").textContent=session.hasBranches?.()&&!get("single").checked?
          t("完整现场可能超过 8 MiB。请尝试仅保存当前分支。","The session may exceed 8 MiB. Try saving just this branch."):t("现场超过 8 MiB 或当前状态无法保存。请减少初始数据或保存条件。","Unable to save this state. Use fewer cells or save setup. Sessions have an 8 MiB limit.");
      }
    };
  }
  const fileInput=get("data");
  if(window.occEdit)get("edit").onclick=()=>{
    stream?.pause();window.occPause?.();
    window.occEdit();
  };
  get("load").onclick=()=>fileInput.click();
  fileInput.onchange=()=>{
    const file=fileInput.files[0];
    fileInput.value="";
    if(file)loadSetup(file);
  };
  const acceptsDrop=e=>(demo()||lab==="world")&&e.dataTransfer.types.includes("Files");
  document.addEventListener("dragover",e=>{
    if(!acceptsDrop(e))return;
    e.preventDefault();
    if(demo()&&!document.querySelector("dialog[open]"))drop.hidden=false;
  });
  document.addEventListener("dragleave",e=>{if(!e.relatedTarget)drop.hidden=true;});
  document.addEventListener("drop",e=>{
    if(!acceptsDrop(e))return;
    e.preventDefault();
    drop.hidden=true;
    if(document.querySelector("dialog[open]"))return;
    if(e.dataTransfer.files.length===1)loadSetup(e.dataTransfer.files[0],!demo());
    else status.textContent=t("请一次载入一个条件文件。","Drop one setup file at a time.");
  });
  async function loadSetup(file,bridgeOnly=false){
    const request=++fileRequest;
    try{
      if(file.size>(session?8388608:1048576))throw new Error("Oversized");
      const raw=await file.text();
      if(request!==fileRequest)return;
      const input=JSON.parse(raw);
      if(bridgeOnly&&input?.version!=="occ-bridge-1")return;
      if(input?.version!=="occ-session-1"&&file.size>1048576)throw new Error("Oversized");
      if(art&&input?.version==="occ-style-1"){
        const style=occPalette.validate(input.grid);
        if(squareField)get("regions").open=false;
        applyScheme(style);
        status.textContent=t("已应用外观。","Style applied.");
        return;
      }
      if(window.occReadRule&&input?.version==="occ-life-rule-1"){
        window.occReadRule(input.rule);
        return;
      }
      if(session&&input?.version==="occ-session-1"){
        const data=experimentLog.readSession(input,lab);
        const speed=sessionSpeed();
        if(!Array.from(speed.options).some(option=>option.value===data.speed))throw new Error("Unknown speed");
        session.restore(data.state);
        stream?.pause();window.occPause?.();
        if(squareField)get("regions").open=false;
        applyScheme(data.grid);
        speed.value=data.speed;
        get("session-note").value=data.note;
        steps=BigInt(data.steps);
        streamLabels();
        status.textContent=data.note?t("已恢复现场。点“保存现场”可查看备注。","Session restored. Open Save session to read notes."):
          t("已恢复实验现场，当前暂停。","Session restored and paused.");
        return;
      }
      if(file.size>1048576)throw new Error("Oversized");
      restoreSetup(experimentLog.setup(input,lab));
      stream?.invalidate();
      if(session)get("session-note").value="";
      status.textContent="";
    }catch{
      if(request!==fileRequest)return;
      status.textContent=session?t("请检查文件与实验是否匹配。现场最大 8 MiB，条件或记录最大 1 MiB。","Check the lab and file. Sessions up to 8 MiB, setups and notebooks up to 1 MiB."):
        t("请载入本实验的条件或记录文件（JSON，最大 1 MiB）。","Choose a setup or notebook from this lab (JSON, up to 1 MiB).");
    }
  }
  get("export").onclick=()=>{
    let data;
    try{data=readSetup();}
    catch{status.textContent=t("请检查实验条件。","Check the setup before saving.");return;}
    status.textContent="";
    const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
    if(blob.size>1048576){
      status.textContent=t("条件文件超过 1 MiB，请减少初始数据。","Setup exceeds 1 MiB. Reduce the initial data.");
      return;
    }
    experimentLog.download(blob,"occ-"+lab+"-setup.json");
  };
  const params=new URLSearchParams(location.search);
  present(params.get("mode")==="demo");
  const challenge=window.occChallenge;
  const preset=params.get("preset");
  if(demo()&&challenge&&params.get("challenge")===challenge.id)challenge.start(()=>part("once").click());
  else if(demo()&&preset){
    if(window.occPresets&&Object.hasOwn(window.occPresets,preset)){
      window.occPresets[preset]();
      if(params.has("graph"))window.occOpenGraph?.(params.get("graph"));
    }
    else status.textContent=t("未找到此构型。请从构型库重新选择。","Unknown pattern. Choose another in the library.");
  }
})();

(() => {
  const lab = document.currentScript.dataset.lab;
  if(!window.occNotebook)return;
  const {readExperiment,restoreExperiment,experimentEvidence,validateExperiment,captureEvidence}=window.occNotebook;
  const path = ["ant","life","sierpinski","rules"].includes(lab) ? "proof" :
    ["polyhedra","golden"].includes(lab) ? "zome" : "materials";
  const student = document.currentScript.hasAttribute("data-student");
  const host = document.getElementById("record");
  const el = name => document.createElement(name);
  const get = id => host.querySelector("#occ-" + id);
  host.innerHTML = `<style>
    #record{margin:20px 0 12px;padding:18px;border:1px solid #bcc4bf;border-radius:5px;background:#fffdf7;color:#152c37;text-align:left;min-width:0}
    #record .log-head,#record .log-tools,#record li{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    #record .log-head{justify-content:space-between}#record a{color:#18525b;text-decoration:underline;text-underline-offset:3px}
    #record strong{font:600 19px/1.4 Georgia,SimSun,serif}
    #record ol{padding:0;margin:0}#record li{padding:7px 0;border-top:1px solid #d9d9cc}
    #record li span{flex:1 1 210px;font-size:14px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
    #record textarea{width:100%;display:block;box-sizing:border-box;resize:vertical;color:inherit;border:1px solid #a7b4af;border-radius:3px;background:#fffef9;padding:8px;font:inherit;margin:6px 0 10px}
    #record button{font:inherit;font-size:14px;line-height:1.3;min-height:40px;margin:0;width:auto;cursor:pointer;border-radius:3px;border:1px solid #9ca9a5;padding:7px 12px;color:#152c37;background:#fffdf7}
    #record button:hover{background:#e5ece4}#record #occ-add{color:#fff;background:#163a45}
    #record p,#record label{font-size:14px;margin:9px 0;line-height:1.6;display:block}
    #record #occ-msg{color:#91412c;font-weight:550}#record #occ-msg:empty,#record #occ-printtext{display:none}
    @media print{
      body #record{display:block!important;break-inside:auto;padding:6px;border:0}
      #record button,#record a,#record textarea,#record .log-tools,#record #occ-msg,#record #occ-hint{display:none}
      #record #occ-printtext{display:block;white-space:pre-wrap;overflow-wrap:anywhere}
      #record li{break-inside:avoid}
    }
  </style>
  <div class="log-head"><strong id="occ-title"></strong><a id="occ-route"></a></div>
  <p id="occ-hint"></p>
  <ol id="occ-rows"></ol>
  <label for="occ-conclusion" id="occ-prompt"></label>
  <textarea rows="2" maxlength="480" id="occ-conclusion"></textarea>
  <p id="occ-printtext"></p>
  <div class="log-tools"><button id="occ-add" type="button"></button>
    <button id="occ-save" type="button"></button><button id="occ-open" type="button"></button>
    <input id="occ-file" type="file" accept=".json,application/json" hidden></div>
  <p role="status" id="occ-msg"></p>`;
  const t = (zh,en) => document.documentElement.lang.startsWith("en") ? en : zh;
  const msg = (zh,en) => { get("msg").textContent = t(zh,en); };
  const note = get("conclusion");
  const printNote = () => { get("printtext").textContent = note.value; };
  note.oninput = printNote;
  let trials = [];
  function button(label, action) {
    const b = el("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = action;
    return b;
  }
  function list() {
    get("title").textContent = t("实验记录","Lab notebook") + `  ${trials.length} / ${experimentLog.limit}`;
    get("rows").replaceChildren();
    trials.forEach(({evidence,values},i) => {
      const row=el("li"), text=el("span");
      text.textContent = `${i+1}. ${evidence()}`;
      const redo=button(t("回放","Replay"),async()=>{
        if(await restoreExperiment(values)===false)return;
        msg("已恢复第 "+(i+1)+" 次。请对照上方实测结果。","Run "+(i+1)+" restored. Check the result above.");
      });
      const remove=button(t("移除","Remove"),()=>{
        trials.splice(i,1);list();msg("已移除此记录。","Run removed.");
      });
      for (const b of [redo,remove]) b.setAttribute("aria-label",b.textContent+" "+(i+1));
      row.append(text,redo,remove);
      get("rows").append(row);
    });
  }
  function language() {
    get("route").textContent = path==="proof" ? t("从猜想到证明 · 学习路线","From conjecture to proof · Learning path") :
      path==="zome" ? t("空间搭建 · 学习路线","Building in space · Learning path") :
      t("程序生成的世界 · 学习路线","Procedural worlds · Learning path");
    get("route").href = "index.html"+t("","?lang=en")+"#path/"+path;
    get("hint").textContent=t("只改一个条件，记录前后两次结果。保存时会带上当前设置、记录和解释，关闭前请保存。","Change one condition and record both runs. Save before closing to keep the setup, runs and explanation. ")+
      (student ? t("交换记录后，选择“打开记录”复核同伴的实验。","Choose Open JSON to replay a partner’s experiment.") :
        t("选择“打开记录”可试用随包样例 ","Choose Open JSON to try ")+"examples/"+lab+".json");
    get("prompt").textContent=t("先写猜想。保留原话，追加两次结果和修订后的条件。请勿填写个人信息。","Keep your first conjecture. Add two results and the conditions your claim now needs. Omit personal details.");
    get("add").textContent=t("记下本次","Record run");
    get("save").textContent=t("保存记录","Save JSON");
    get("open").textContent=t("打开记录","Open JSON");
    msg("","");
    list();
  }
  const snapshot=captureEvidence??(()=>{
    const zh=experimentEvidence(a=>a),en=experimentEvidence((a,b)=>b);
    return ()=>t(zh,en);
  });
  async function replayAll(values,current) {
    const runs=[];
    for(const v of values){
      if(await restoreExperiment(v)===false)return null;
      runs.push({values:v,evidence:snapshot()});
    }
    if(await restoreExperiment(current)===false)return null;
    return runs;
  }
  get("add").onclick = () => {
    if (trials.length>=experimentLog.limit) return msg("已满，请先保存，再移除旧记录。","Notebook full. Save, then remove older runs.");
    trials.push({values:readExperiment(),evidence:snapshot()});
    list();
    msg("已记下第 "+trials.length+" 次，可再改变一个条件。","Recorded run "+trials.length+". Change one condition to compare.");
  };
  get("save").onclick = () => {
    const raw=experimentLog.encode(lab,readExperiment(),trials.map(r=>r.values),note.value);
    const blob=new Blob([raw],{type:"application/json"});
    if(blob.size>1048576)return msg("记录超过 1 MiB，请减少条目。","Notebook exceeds 1 MiB. Remove some runs.");
    experimentLog.download(blob,"occ-"+lab+".json");
    msg("已请求下载。文件含手写解释，分享前请检查。","Download requested. Review your explanation before sharing.");
  };
  const input = get("file");
  let fileRequest=0;
  get("open").onclick = () => input.click();
  input.onchange = async () => {
    const file=input.files[0];
    if (!file||host.inert) return;
    const request=++fileRequest;
    input.value="";
    try {
      if (file.size>1048576) throw new Error("Oversized");
      const raw=await file.text();
      if(request!==fileRequest)return;
      const data=experimentLog.decode(raw,lab,validateExperiment);
      if ((trials.length||note.value) && !window.confirm(t("载入会替换当前记录和解释。确认替换？","Replace current runs and explanation?"))) return;
      const before=readExperiment();
      host.inert=true;
      try {
        const restored=await replayAll(data.trials,data.current);
        if(!restored)return msg("已中止回放，保留原记录。棋盘当前步数为 "+readExperiment().step+"。","Replay stopped at step "+readExperiment().step+". Previous notebook retained.");
        trials=restored;
      }
      catch (err) {await restoreExperiment(before);throw err;}
      finally {host.inert=false;}
      note.value=data.conclusion;
      printNote();list();
      msg("已用本机模型重算，恢复 "+trials.length+" 条记录。","Recomputed locally. Restored "+trials.length+" runs.");
    } catch {
      if(request!==fileRequest)return;
      msg("未载入。请选择本实验保存的有效 JSON 文件（最多 1 MiB）。","Not loaded. Select a valid JSON file from this lab (up to 1 MiB).");
    }
  };
  document.getElementById("lang").addEventListener("click",language);
  language();
})();

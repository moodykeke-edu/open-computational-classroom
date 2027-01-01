"use strict";

// 山水与路网共用同一组节点，切换图层时保留学生的选择。
const LycheeMap = (() => {
  const {places} = Lychee;
  const xy = k => places[k].slice(2);
  const at = k => xy(k).join(" ");
  const curves = {
    dian:"Q166 556 137 537 Q121 527 130 506",
    liang:"C150 490 179 492 194 449",
    xin:"C171 421 233 413 217 385",
    tong:"Q181 363 172 348 L158 322",
    wan:"C196 549 254 595 271 525 S355 505 362 449",
    kai:"C348 425 376 389 332 369",
    xi:"C117 280 204 292 180 255 S245 231 222 194",
    zi:"C263 188 255 160 292 162 S282 134 338 119",
    jiang:"C404 451 411 388 468 411 S530 363 578 408 S625 389 662 442 S755 470 809 513",
    xiang:"C829 474 769 452 808 395 S746 340 775 275",
    wu:"C740 252 707 263 706 218 S641 182 602 136",
    capital:"C477 117 512 67 391 51"
  };
  function line(e, flat=false) {
    const {from,to} = e;
    let part = curves[to];
    if (to==="tong" && from==="kai") part="C303 306 247 361 219 330 Q190 312 158 322";
    if (to==="capital" && from==="zi") part="C332 87 399 94 391 51";
    return "M"+at(from)+(flat ? "L"+at(to) : part);
  }
  const path = (d,fill,stroke="none",w=1,attrs="") =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${attrs}/>`;
  const stroke = (d,color,w=1,attrs="") => path(d,"none",color,w,attrs);
  const use = (id,x,y,s=1,a=0) => `<use href="#${id}" transform="translate(${x} ${y}) rotate(${a}) scale(${s})"/>`;
  const dot = (x,y,r,color,edge="none",w=1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${edge}" stroke-width="${w}"/>`;
  const label = (x,y,text,size=19,color="#1e3e36",anchor="middle",halo="#fff5d7") =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${color}" font-weight="bold" stroke="${halo}" stroke-width="4.4" paint-order="stroke" stroke-linejoin="round">${text}</text>`;

  function defs() {
    const gradients = [
      ["silk","#efdbab","#f7edc9","#e4c587"],["far","#749f95","#93b19a","#e8d4a2"],
      ["peak","#216567","#4a8b79","#c9c993"],["ridge","#204d50","#387269","#9daa71"],
      ["grove","#214f43","#528260","#a9a259"],["berry","#f39356","#c4402c","#7a1b1b"]
    ].map(([id,a,b,c])=>`<linearGradient id="${id}" x2=".14" y2="1"><stop stop-color="${a}"/><stop offset=".48" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join("");
    let fruit="";
    for (let j=-3;j<=3;j++) for(let i=-3;i<=3;i++) if (i*i+j*j<12) {
      const x=i*4.1+(j%2),y=j*4.2;
      fruit+=stroke("M"+(x-1.6)+" "+y+"l1.4 -1.5 1.7 1.1","#ffbc72",.95,'opacity=".76"');
      fruit+=stroke("M"+(x-1.6)+" "+(y+.7)+"l1.7 1.2 1.3 -1.1","#821b1b",.88,'opacity=".7"');
    }
    return `<defs>${gradients}
    <pattern id="grain" width="89" height="71" patternUnits="userSpaceOnUse">${Array.from({length:112},(_,i)=>dot(i*73%89,i*i*17%71,i%3*.35+.22,i%2?"#a57a44":"#fffdec")).join("")}</pattern>
    <g id="lyFruit">${dot(0,0,15,"url(#berry)","#9d3827",1.3)}${fruit}</g>
    <g id="leaf">${path("M0 0Q17 -19 54 -4 Q30 16 0 0","url(#grove)","#39563f")}${stroke("M1 0Q22 -4 48 -4M16 -2l9 -7M25 -3l13 5","#c0b976",.85)}</g>
    <g id="twig">
      ${stroke("M92 10Q37 -17 -32 33M25 4L19 45M47 0L72 37M16 8L-4 -14","#63432a",4)}
      ${[[28,4,1.5,204],[17,8,1.5,163],[62,5,1.35,50],[68,0,1.5,-46],[-10,17,.92,128],[40,1,1.1,-100],[31,7,1.2,34]].map(v=>use("leaf",...v)).join("")}
      ${[[-16,27,.95],[8,23,1.03],[32,20,.91],[45,37,.86],[10,49,.93],[-6,39,.75],[26,39,1.04]].map(v=>use("lyFruit",...v)).join("")}
    </g>
    <g id="pine">${stroke("M-1 1L2 -9L0 -25M2 -9L-8 -14M2 -12L10 -19","#57452f",2.1)}
      ${[[-8,-15],[9,-19],[-4,-22],[2,-27],[4,-11]].map(([x,y])=>path("M"+(x-8)+" "+y+"q-1 -4 4 -4q4 -6 8 0q6 -1 6 4q-10 4 -18 0","#26564a","#284d3e",.7)+stroke("M"+(x-6)+" "+(y-2)+"l8 -2 4 2","#92a568",1.3)).join("")}
    </g>
    <g id="cloud">${path("M0 0Q4 -5 29 -5Q33 -15 46 -11Q65 -32 80 -12Q99 -18 106 -5Q145 -5 158 0Q98 6 42 3Z","#fff4d1","#d7bd7f",1.1)}
      ${stroke("M16 -1H67Q88 -1 79 -10Q71 -18 63 -11Q59 -5 69 -6 M92 -2H135M49 7H112","#c69b59",1.3)}</g>
    <g id="villa">${path("M-15 0v-13h30V0","#f9e4ac","#723b20",1.4)}
      ${stroke("M-12 0V-12M-5 0V-12M5 0V-12M12 0V-12M-16 0H16","#a03822",2.8)}
      ${path("M-22 -17Q-14 -13 -6 -23H6Q12 -13 22 -17L16 -11H-16Z","#193f41","#443c29",1.2)}
      ${stroke("M-19 -16Q-4 -13 19 -16 M-9 -23H9","#e6bf75",1.4)}</g>
    <g id="gate">${path("M-33 0L-30 -14H30L33 0Z","#b69663","#705333",1.6)}
      ${path("M-5 0V-6A5 5 0 0 1 5 -6V0","#422d22")}
      ${use("villa",0,-14,1.15)}${use("villa",0,-30,.83)}
      ${stroke("M-33 -14H33M-32 -17H-17M17 -17H32","#aa4726",2)}</g>
    <g id="junk">${path("M-17 -3L18 -4L10 3H-10Z","#874222","#473832",1.3)}
      ${path("M-3 -5V-29Q14 -21 12 -7Z","#ffe9b0","#915431",1.3)}
      ${stroke("M-3 -5V-33M-3 -11L12 -12M-3 -16H10M-3 -22H6","#75452e",1.2)}
      ${stroke("M-18 5H16M-4 8H24","#fff4c8",1.2)}</g>
    </defs>`;
  }
  function landscape(t) {
    let seed=341;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    let ink='<rect width="920" height="650" fill="url(#silk)"/>';
    for(let i=0;i<320;i++){
      const x=rand()*920,y=rand()*650;
      ink+=path("M"+x+" "+y+"l35 -8 20 6 -25 11Z",i%2?"#c09953":"#9baf76","none",0,'opacity=".13"');
    }
    function peak(x,y,w,h,depth) {
      const hue=["far","peak","ridge"][depth];
      const tip=37+Math.round(rand()*22);
      const top="M0 99L9 87L15 67L23 59L27 36L"+(tip-7)+" 21L"+tip+" 3L"+(tip+6)+" 6L"+(tip+12)+" 25L72 35L74 47L84 55L89 80L100 100";
      let d=path(top+"Z","url(#"+hue+")")+stroke(top,"#28574d",1.35);
      d+=path("M"+tip+" 4L"+(tip+6)+" 6L"+(tip+12)+" 25L72 35L74 47L84 55L89 80L100 100L58 98L60 76L52 67L57 51L51 41Z","#173e43","none",0,'opacity=".31"');
      d+=path("M3 97L19 67L26 62L30 40L43 25L"+tip+" 5L44 43L38 53L31 76L18 84Z","#e3c371","none",0,'opacity=".4"');
      for(let j=0;j<17;j++){
        const sx=tip+(rand()-.5)*26,sy=16+rand()*44,dx=(sx-tip)*.8;
        d+=stroke("M"+sx+" "+sy+"l"+dx+" 15 -2 5 "+dx+" "+(rand()*15+6),j%4?"#234d47":"#f4dda4",rand()*1.05+.4,'opacity=".54"');
      }
      for(let j=0;j<9;j++)d+=dot(27+rand()*49,68+rand()*26,rand()*1.8+.45,"#315846");
      const flip=(Math.round(x*19)%2===0);
      return `<g transform="translate(${flip?x+w:x} ${y-h}) scale(${flip?-w/100:w/100} ${h/100})">${d}</g>`;
    }
    const belt=(x1,x2,y,h,w,depth,slope=0)=>{
      for(let x=x1;x<x2;x+=w*(.36+rand()*.21)){
        const foot=y+rand()*16+(x-x1)*slope;
        ink+=peak(x,foot,w*(.86+.42*rand()),h*(.48+.65*rand()),depth);
        if(depth && rand()>.15) ink+=use("pine",x+w*.48,foot,.36+rand()*.46);
      }
    };
    belt(-65,535,130,96,126,0);belt(426,760,124,65,98,0,.23);
    belt(-78,390,158,109,114,1);belt(326,654,152,77,92,1,.22);
    belt(-54,224,166,74,102,2);belt(420,530,185,55,71,2);
    belt(-95,413,274,87,100,0,.04);belt(359,667,297,68,94,0,.14);
    belt(-70,444,294,111,103,1,.02);belt(158,468,302,80,82,2,.11);
    belt(-66,108,314,94,100,2);belt(451,647,338,77,90,1,.08);
    belt(388,613,407,64,79,0);belt(450,665,423,69,77,2,.12);
    belt(619,710,421,55,66,1,.4);belt(-36,59,470,55,73,0);
    belt(368,616,501,55,80,1,.11);belt(424,620,531,60,88,2,.13);
    belt(-60,57,638,62,80,1);belt(232,370,642,44,80,0);
    for(let i=0;i<57;i++){
      const x=rand()*920,y=rand()*595+35;
      for(let j=0;j<4;j++)ink+=use("pine",x+j*9,y+rand()*9,.23+rand()*.32);
    }
    const water=(d,w)=>stroke(d,"#a58d5e",w+5)+stroke(d,"#fff0bd",w+3)+stroke(d,"#447e82",w)+stroke(d,"#78b0a3",w*.68)+stroke(d,"#d8ebc9",1.4,'stroke-dasharray="13 10 3 9"');
    const yang="M-5 550C42 557 75 624 151 584"+curves.wan+curves.jiang+"S883 555 930 524";
    ink+=water(yang,15);
    ink+=water("M-5 184C63 163 88 206 157 186S217 185 280 198S374 190 413 217S509 232 548 262S693 278 720 260Q744 247 775 275C822 330 857 277 935 357",8);
    ink+=water("M-5 35Q52 60 149 33T279 32Q347 18 393 20T559 9",6);
    ink+=use("junk",297,490,.88,-6)+use("junk",561,394,1)+use("junk",739,489,.72,-8);
    for (const a of [[-26,141,1.2],[216,87,.75],[488,143,.75],[682,93,1.18],[-33,282,.95],[271,260,.9],[434,312,.7],[595,384,1],[314,550,1.05],[-30,395,.92]])
      ink+=use("cloud",...a);
    for(const [x,y,v] of [[58,400,1],[834,231,.85],[544,608,.75],[48,193,.65],[843,412,.78],[515,47,.63],[136,530,.61]]) {
      ink+=use("villa",x-17*v,y+4*v,v*.7)+use("villa",x,y,v)+use("pine",x+22*v,y+3*v,v*.9);
    }
    ink+=use("gate",446,58,.86)+use("villa",484,55,.65)+use("villa",409,56,.5);
    ink+=use("gate",636,147,.53)+use("gate",838,524,.62)+use("gate",112,588,.59);
    for (const [x,y] of [[47,549],[82,557],[60,568],[194,547],[216,539],[202,555]]) {
      ink+=stroke("M"+x+" "+y+"v-19m0 12l-6 -8m6 8l8 -7","#6a4826",2);
      for(const [dx,dy] of [[-7,-16],[0,-21],[7,-14],[0,-12]]) {
        ink+=dot(x+dx,y+dy,7,"url(#grove)","#375838",.6);
        ink+=dot(x+dx+2,y+dy+2,2,"#c64c2a","#e19952",.55);
      }
    }
    for(const [x,y,s] of [[671,60,1],[692,48,.73],[710,53,.5],[131,214,.62],[102,220,.48]])
      ink+=stroke("M-10 -4Q-2 -5 0 1Q3 -4 11 -3","#454530",1.6,`transform="translate(${x} ${y}) scale(${s})"`);
    ink+='<rect width="920" height="650" fill="url(#grain)" opacity=".25"/>';
    ink+=label(102,81,t("秦　岭","Qinling"),24,"#164441")+label(374,288,t("大 巴 山","Daba Mountains"),22,"#164441");
    ink+=label(470,224,t("汉 水","Han River"),18,"#245961")+label(523,452,t("三　峡","Three Gorges"),19,"#21585d");
    ink+=label(235,598,t("长 江","Yangtze"),19,"#245961")+label(211,27,t("渭 水","Wei"),15,"#26595c");
    ink+='<g id="fruitArt">'+use("twig",675,558,1.16,4)+'</g>';
    ink+=stroke("M855 88V27M842 55L855 27L868 55L855 49Z","#533e2b",1.9);
    ink+=path("M855 27L868 55L855 49Z","#a83423")+label(855,108,t("北","N"),18);
    return ink;
  }
  function relief(t) {
    let p=path("M12 147Q202 202 361 148T734 215M12 276Q208 258 380 305T697 351","none","#965029",48,'opacity=".14"');
    p+='<rect x="295" y="547" width="608" height="90" rx="7" fill="#fff4d8" stroke="#947949"/>';
    p+=label(311,570,t("南 → 北　地势剖面示意","South to north · schematic profile"),16,"#744127","start");
    p+=path("M316 607L360 601 391 605 448 579 458 587 477 570 494 598 537 606 566 604 623 592 666 568 688 578 702 560 728 581 753 601 799 604 882 603V612H316Z","#639383","#325650",1.2);
    for(const [x,zh,en] of [[358,"四川盆地","Sichuan"],[463,"大巴山","Daba"],[561,"汉江谷地","Han valley"],[689,"秦岭","Qinling"],[828,"关中平原","Guanzhong"]])
      p+=label(x,630,t(zh,en),16);
    return p;
  }
  function climate(t) {
    const north="M0 0H620L585 108Q375 152 265 116T0 129Z";
    const south="M0 129Q145 80 265 116T585 108L586 331Q281 328 0 346Z";
    let p=path(north,"#f2b04e","#97651c",1.7,'opacity=".51"')+path(south,"#427faf","#295d85",2,'opacity=".39"');
    p+=label(110,54,t("关中平原 · 午后","Guanzhong · PM"),19,"#773c1f");
    p+=label(422,183,t("汉江谷地 · 清晨","Han valley · AM"),19,"#143f65");
    for(const [x,y] of [[70,183],[270,225],[353,210],[512,250]]) {
      p+=use("cloud",x-40,y,.5);
      for(let j=0;j<6;j++)p+=stroke("M"+(x-20+j*9)+" "+(y+6)+"l-4 10","#224f67",2.5);
    }
    p+='<rect x="292" y="548" width="610" height="88" fill="#fbf3d9" stroke="#907450" rx="6"/>';
    p+=label(310,574,t("1961—2015　现代暖季降水分区示意","1961–2015 · Modern warm-season rainfall"),19,"#244c58","start");
    p+=label(310,601,t("秦岭以南较湿润。地名旁标夏季峰段日降水高峰时段。","Wetter south of Qinling. Labels mark summer peak hours."),17,"#244c58","start");
    p+=label(310,624,t("仅概绘研究区内的两地特征，唐代当日天气未知。","Two modern regions only. Tang weather is unknown."),16,"#76502c","start");
    return p;
  }
  const offsets = {
    fu:[0,40],dian:[-19,6],liang:[-20,6],xin:[22,6],tong:[-22,6],wan:[23,34],
    kai:[22,5],xi:[-22,5],zi:[24,5],capital:[-24,7],jiang:[-21,25],xiang:[24,5],wu:[0,-21]
  };
  let base, lastT;
  function mount(svg,t) {
    if (t!==lastT) { base=landscape(t); lastT=t; }
    svg.innerHTML=defs()+`<g id="silkLand">${base}</g><g id="physical">${relief(t)}</g>
      <g id="rainfall">${climate(t)}</g><g id="tracks"></g><g id="stops"></g><g id="messenger"></g>
      <rect x="5" y="5" width="910" height="640" fill="none" stroke="#695636" stroke-width="2" opacity=".66"/>
      <rect x="10" y="10" width="900" height="630" fill="none" stroke="#87653d" opacity=".56"/>`;
  }
  function draw(svg,t,net,{layer,route,next=[],frame,selected,showHours}) {
    const flat=layer==="graph";
    const land=svg.querySelector("#silkLand");
    land.style.opacity=flat ? ".09" : layer==="terrain" ? ".91" : "1";
    svg.querySelector("#fruitArt").style.display=layer==="art"?"":"none";
    svg.querySelector("#physical").style.display=layer==="terrain" ? "" : "none";
    svg.querySelector("#rainfall").style.display=layer==="climate" ? "" : "none";
    let roads="",times="",towns="";
    const badges=[];
    const painted=new Set(route.slice(1).map((id,i)=>route[i]+"-"+id));
    for(const e of net.edges) {
      const d=line(e,flat), active=painted.has(e.from+"-"+e.to);
      const water=e.kind==="boat";
      const color=e.closed ? "#6f7164" : active ? "#b52f1e" : water ? "#0b526e" : "#6d4620";
      roads+=stroke(d,"#fff4ce",active ? 11 : 7);
      roads+=stroke(d,color,active ? 6.5 : 3.8,`id="leg-${e.from}-${e.to}" `+(e.closed?'stroke-dasharray="3 9"':!active && water?'stroke-dasharray="12 6"':""));
      if(flat && !e.closed) {
        const [x,y]=xy(e.from),[u,v]=xy(e.to);
        const angle=Math.atan2(v-y,u-x)*180/Math.PI;
        roads+=path("M-6 -6L5 0L-6 6Z",color,"#fff8db",1,`transform="translate(${x+(u-x)*.746} ${y+(v-y)*.746}) rotate(${angle})"`);
      }
      if(e.closed || showHours || e.base!==e.hours) badges.push([e,color]);
    }
    const tracks=svg.querySelector("#tracks");
    tracks.innerHTML=roads;
    for (const [e,color] of badges) {
        const track=svg.querySelector("#leg-"+e.from+"-"+e.to);
        const {x:cx,y:cy}=track.getPointAtLength(track.getTotalLength()/2);
        const value=e.closed?"×":e.hours;
        const changed=e.closed||e.hours!==e.base;
        const w=String(value).length===1?26:34;
        times+=`<rect x="${cx-w/2}" y="${cy-13}" width="${w}" height="26" rx="7" fill="${changed?"#a52d1f":"#fffbed"}" stroke="${color}" stroke-width="1.6"/>`;
        times+=`<text x="${cx}" y="${cy+6}" font-size="18" font-weight="bold" fill="${changed?"white":color}" text-anchor="middle">${value}</text>`;
    }
    for (const [id,[zh,en,x,y]] of Object.entries(places)) {
      const [dx,dy]=offsets[id], option=next.includes(id), inPath=route.includes(id), landmark=id==="fu"||id==="capital";
      const color=inPath?"#af2c20":frame?.closed.has(id)?"#185451":frame?.open.includes(id)?"#b36b0c":frame?"#c4baa3":"#374632";
      const anchor=dx===0?"middle":dx<0?"end":"start";
      const marker=landmark?13:8.5;
      towns+=`<g data-stop="${id}" class="place ${option?"choice":""}"><title>${t(zh,en)}</title>`;
      if(option||id===selected) towns+=dot(x,y,17,"#fff5ca",option?"#c64021":"#164e46",3);
      towns+=dot(x,y,marker,color,"#fffce6",2.5);
      if(landmark||option) towns+=dot(x,y,landmark?5:3,"#fff6d6");
      towns+=label(x+dx,y+dy,t(zh,en),landmark?24:19,landmark?"#8f2e1f":"#152f2b",anchor);
      towns+=dot(x,y,21,"transparent")+"</g>";
    }
    tracks.insertAdjacentHTML("beforeend",times);
    svg.querySelector("#stops").innerHTML=towns;
    svg.querySelector("#messenger").replaceChildren();
  }
  function move(svg,trip,hours) {
    let x=places.fu[2],y=places.fu[3];
    for(const e of trip) {
      const leg=svg.querySelector("#leg-"+e.from+"-"+e.to);
      const p=leg.getPointAtLength(leg.getTotalLength()*Math.min(1,hours/e.hours));
      x=p.x; y=p.y;
      if(hours<=e.hours)break;
      hours-=e.hours;
    }
    svg.querySelector("#messenger").innerHTML=dot(x,y,17,"#fff9de","#b62a1e",2.5)+use("lyFruit",x,y,.79)+use("leaf",x-4,y-9,.3,-34);
  }
  return {mount,draw,move};
})();

"use strict";

const HarborView=(()=>{
  const team=["#51e7c9","#ff8967"],shade=["#167269","#ab4135"];
  const ink="#072839",gold="#ffd36d",white="#fff6d9";
  const x=id=>100+76*(id%Territory.width),y=id=>56+74*Math.floor(id/Territory.width);
  const route=i=>130+i*148;
  const cap=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(max,n)):0;
  const place=(a,b,scale=1)=>`transform="translate(${a} ${b}) scale(${scale})"`;
  const series=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join("");
  const use=(id,a=0,b=0,size=1)=>`<use href="#hav-${id}" ${place(a,b,size)}/>`;
  const label=(a,b,value,size,color=white)=>`<text x="${a}" y="${b}" text-anchor="middle" font-size="${size}" fill="${color}">${value}</text>`;

  const defs=`<defs>
    <linearGradient id="hav-water" x2="0" y2="1">
      <stop stop-color="#0c4050"/><stop offset=".32" stop-color="#105067"/><stop offset=".7" stop-color="#0a425a"/><stop offset="1" stop-color="#093446"/>
    </linearGradient>
    <linearGradient id="hav-channel" x2="0" y2="1">
      <stop stop-color="#062e44" stop-opacity=".1"/><stop offset=".38" stop-color="#092f49" stop-opacity=".85"/><stop offset="1" stop-color="#08354d" stop-opacity=".15"/>
    </linearGradient>
    <radialGradient id="hav-light"><stop stop-color="#fff9a6" stop-opacity=".95"/><stop offset="1" stop-color="#ffe88c" stop-opacity="0"/></radialGradient>
    <pattern id="hav-waves" width="159" height="67" patternUnits="userSpaceOnUse">
      <path d="M3 15q5 4 11 0t12 0M34 11h9m35 23h12m-76 12h5m73-42h6m28 44q7 5 13 0t11 0M49 59h20m4 0h4" stroke="#77d8dc" stroke-width="1.8" opacity=".25" fill="none"/>
      <path d="M110 27q3 3 6 0t7 0M44 32h9" stroke="#a0eff1" opacity=".31" stroke-width="1.3" fill="none"/>
      <circle cx="94" cy="54" r="1.6" fill="#b6f9f3" opacity=".45"/>
    </pattern>
    <g id="hav-pine">
      <path d="M-2-6h4V3h-4Z" fill="#694a38"/>
      <path d="M0-39 -11-17h4L-15-4H15L7-17h4Z" fill="#134a4d" stroke="#0e4443" stroke-width="1.5"/>
      <path d="M0-39 -11-17h4L-15-4H0Z" fill="#32926a"/>
      <path d="M0-39 -8-23 0-27 8-23Z" fill="#98ce72"/>
      <path d="M-7-17 0-20 7-17 0-14Z" fill="#197b5c"/>
    </g>
    <g id="hav-hut">
      <path d="M-15 0v-21l11-12 11 11 11 1v16L5 2Z" fill="#e4be81"/>
      <path d="M5 2v-22l13-4v19Z" fill="#a77354"/>
      <path d="M-20-20 -6-36l13 16Z" fill="currentColor"/>
      <path d="M-6-36 11-38 23-24 7-20Z" fill="#d36847"/>
      <path d="M-13-16h5v6h-5zM-4-11h6V1h-6Z" fill="#55443c"/>
      <path d="M10-17h5v6h-5Z" fill="#ffec98"/>
    </g>
    <g id="hav-rock">
      <path d="M-14 5 15 5 9-7-3-14-12-7Z" fill="#678684"/>
      <path d="M-14 5 -3-14 3-1 15 5Z" fill="#365d64"/>
      <path d="M-12-7 -3-14 9-7 0-8Z" fill="#b9c5a6"/>
    </g>
    <path id="hav-land" d="M-56 0 -46-13 -27-17 -18-25 13-26 21-20 43-16 56-3 52 12 29 20 15 27-14 26-22 21-42 19-56 10Z"/>
    <g id="hav-bank">
      <use href="#hav-land" stroke="#236e77" stroke-width="20" fill="#236e77"/>
      <use href="#hav-land" stroke="#349797" stroke-width="11" fill="#349797"/>
      <use href="#hav-land" stroke="#82cbb7" stroke-width="4" fill="#edd299"/>
      <path d="M-50-2 -35-13 -13-21 11-20 41-13 51 1 40 11 9 22-10 20-20 16-39 14Z" fill="#be8b5e"/>
      <path d="M-50-4 -35-14 -13-21 11-21 41-13 51-2 40 5 9 15-10 14-20 10-39 8Z" fill="#6ba963"/>
      <path d="M-50-4 -35-14 -13-21 11-21 41-13 30-13 -12-15-31-8Z" fill="#a5ca6a"/>
      <path d="M-37 23l20 4m35 4 16-7m13-4 7-5" stroke="#c7efda" fill="none" stroke-width="2"/>
    </g>
    <g id="hav-tide">
      <ellipse rx="32" ry="22" fill="#443c36" opacity=".68"/>
      <ellipse rx="30" ry="20" stroke="#c9944f" stroke-width="2.5" fill="#af703e" fill-opacity=".4" stroke-dasharray="5 7"/>
      <path d="M-25 8C-38-13 8-26 20-5Q27 12 4 14C-18 17-22-6-2-6Q11-6 6 2L0 3" fill="none" stroke="#ffce70" stroke-width="4"/>
    </g>
    <g id="hav-burst">
      <path d="M-2-26 5-9 21-16 12-1 28 6 10 8 13 22 0 11-13 20-10 6-26-3-10-6-14-18-5-10Z" fill="currentColor" opacity=".85"/>
      <path d="M0-13 4-3 14 0 4 3 0 13-4 3-14 0-4-3Z" fill="#fffbe5"/>
    </g>
    <g id="hav-gull" stroke="#dff0df" stroke-width="2.7" fill="none"><path d="M-11 0Q-5-4 0 3 5-4 11 0"/></g>
  </defs>`;

  function beacon(side){
    const c=team[side],dark=shade[side];
    return `<g transform="translate(37 294)">
      <path d="M-23 8 -17-4 15-5 27 7 12 17-15 16Z" fill="#755940"/>
      <path d="M-22 5 -12-54 12-54 22 6 6 11-14 9Z" fill="${white}"/>
      <path d="M6 10 3-55H12L22 6Z" fill="#bda686"/>
      <path d="M-19-10 17-27 20-14-21 3ZM-15-35 12-47 15-36-17-22Z" fill="${dark}"/>
      <path d="M-19-10 5-21 6-9-21 3ZM-15-35 3-43 4-31-17-22Z" fill="${c}"/>
      <path d="M-21-52H21V-60H-21Z" fill="#1f3742"/>
      <path d="M-15-61V-80H15V-61Z" fill="#ffdb76" stroke="#383b3d" stroke-width="4"/>
      <circle cy="-69" r="32" fill="url(#hav-light)"/>
      <path d="M-21-81 0-97 21-81Z" fill="${c}" stroke="#153345" stroke-width="2"/>
      <path d="M0-97V-119" stroke="#fff4d6" stroke-width="3"/>
      <path d="M0-119 29-113 0-106Z" fill="${c}"/>
      <path d="M14-72 118-97 116-56 14-66Z" fill="#ffe786" opacity=".14"/>
    </g>`;
  }
  function shore(side){
    const c=team[side];
    const coast="M-30-20H146L131 9 99 17 92 39 55 74 46 99 57 122 41 158 54 180 55 222 73 252 69 289 53 308 60 328 55 370 43 396 48 427 42 450 57 475 96 490 101 520 160 555 142 590H-30Z";
    return `<g transform="${side?"translate(960 0) scale(-1 1)":"translate(0)"}" color="${c}">
      <path d="${coast}" fill="#226b76" stroke="#236c74" stroke-width="46"/>
      <path d="${coast}" fill="#309595" stroke="#3a9a98" stroke-width="25"/>
      <path d="${coast}" fill="#c49769" stroke="#9cdbc7" stroke-width="8"/>
      <path d="${coast}" fill="#eac884" transform="translate(-3 -2)"/>
      <path d="${coast}" fill="#638f57" transform="translate(-11 -7)"/>
      <path d="${coast}" fill="#337663" transform="translate(-20 -9)"/>
      ${use("pine",14,21,1.3)}${use("pine",39,23)}${use("pine",74,16,.85)}
      ${use("hut",51,52)}${use("hut",23,68,.84)}${use("pine",11,86,.9)}
      ${use("rock",45,86,.7)}${use("pine",11,181,.89)}${use("pine",29,186,.57)}
      ${use("pine",9,345)}${use("hut",27,367,.83)}${use("pine",8,388,.8)}
      ${use("pine",17,463,.78)}${use("pine",41,504,1.18)}${use("hut",16,523,1.15)}
      ${use("hut",56,537)}${use("pine",82,545,.85)}${use("rock",115,550)}
      ${series(3,i=>`<g transform="translate(42 ${route(i)})">
        <rect x="-10" y="-12" width="68" height="29" rx="3" fill="#3f3433"/>
        ${series(8,j=>`<rect x="${-10+j*8.6}" y="-12" width="7.6" height="24" fill="${j%2?"#c79161":"#dbab74"}"/>`)}
        <path d="M0-9H56M0 9H56" stroke="#68422c" stroke-width="3"/>
        ${series(4,j=>`<circle cx="${j<2?14:52}" cy="${j%2?10:-10}" r="4" fill="${gold}" stroke="#564332" stroke-width="2"/>`)}
      </g>`)}
      ${beacon(side)}
    </g>`;
  }
  function scenery(){
    return `<rect width="960" height="556" fill="url(#hav-water)"/>
      ${series(3,i=>`<rect x="0" y="${route(i)-48}" width="960" height="96" fill="url(#hav-channel)"/>`)}
      <rect width="960" height="556" fill="url(#hav-waves)"/>
      <g opacity=".17" stroke="#92d9de" fill="none" stroke-width="1.3" stroke-dasharray="2 7">
        ${series(10,i=>`<path d="M${138+i*76} 0V556"/>`)}
      </g>
      ${use("bank",480,-7,1.4)}
      ${use("bank",475,554,1.55)}${use("rock",430,548,1.4)}${use("pine",458,549,.92)}
      ${use("pine",483,561,1.47)}${use("pine",539,558,.8)}
      ${use("gull",364,44,.9)}${use("gull",387,60,.65)}${use("gull",617,50,.8)}
      ${use("gull",313,503)}${use("gull",289,517,.7)}${use("gull",646,515,.8)}
      ${shore(0)}${shore(1)}
      ${series(2,i=>`<g transform="translate(${i?798:162} 495)" color="${team[i]}">
         ${use("bank",0,0,.56)}${use("pine",-11,-2,.67)}${use("hut",7,0,.78)}
      </g>`)}`;
  }

  const backdrop=scenery();
  function durability(hp,side,en,life){
    const n=cap(hp,life),w=134*n/life;
    const a=side?650:116,c=team[side];
    return `<g ${place(a,15)}>
      <title>${en?(side?"Coral port":"Teal port"):(side?"赤港耐久":"青港耐久")} ${n} / ${life}</title>
      <rect width="194" height="44" rx="22" fill="${ink}" stroke="${c}" stroke-width="1.8"/>
      <rect x="${side?10:50}" y="14" width="134" height="16" rx="8" fill="#38515c"/>
      <rect x="${side?144-w:50}" y="14" width="${w}" height="16" rx="8" fill="${n<=7?gold:c}"/>
      ${series(3,j=>`<path d="M${(side?10:50)+(j+1)*33.5} 14v16" stroke="${ink}" stroke-width="3"/>`)}
      ${label(side?166:27,30,n,24,c)}
    </g>`;
  }
  function lanes(s,order,side,en){
    return series(3,i=>{
      const v=route(i),selected=order?.lane===i;
      const c=selected?team[side]:"#8fc2cf";
      const text=en?"Lane "+(i+1):"航道 "+(i+1);
      const left=s.slow.filter(id=>y(id)===v);
      return `<g class="hav-target" role="button" aria-label="${text}" tabindex="0" data-lane="${i}" aria-pressed="${selected}">
       <title>${text}</title>
       <rect class="hav-focus" x="68" y="${v-38}" width="824" height="76" rx="38" fill="${c}" fill-opacity="${selected?.10:0}" stroke="${c}" stroke-opacity="${selected?.56:0}" stroke-width="2.4" stroke-dasharray="9 8"/>
       <path d="M106 ${v}H854" stroke="${c}" stroke-width="${selected?4:2.8}" stroke-dasharray="${selected?"11 11":"4 13"}" opacity="${selected?.87:.38}"/>
       ${selected?series(3,j=>`<path transform="translate(${214+j*266} ${v}) scale(${side?-1:1} 1)" d="M-9-11 6 0-9 11" fill="none" stroke="${c}" stroke-width="5"/>`):""}
       ${left.map(id=>`<g> <title>${en?"Slow current":"慢行漩涡"}</title>${use("tide",x(id),v)}</g>`).join("")}
       <circle cx="97" cy="${v-56}" r="17" fill="${selected?c:ink}" stroke="${c}" stroke-width="2.5"/>
       ${label(97,v-48,i+1,23,selected?ink:white)}
      </g>`;
    });
  }
  function platform(side,tower,preview){
    const c=team[side],strong=tower?.level===2;
    const frame=preview?gold:strong?"#ffe588":c;
    const ring=`<path d="M-36-7V8L-24 23H24L36 8V-7Z" fill="#103844" stroke="#0c3539" stroke-width="3"/>
      <path d="M-36-7 -24-22H24L36-7V1L24 16H-24L-36 1Z" fill="#284755" stroke="${frame}" stroke-width="3.8" ${tower?"":'stroke-dasharray="7 5"'}/>
      <path d="M-24 16V22M24 16V22" stroke="#7bb1ae" stroke-width="3"/>`;
    if(!tower)return ring+`<path d="M-11-3H11M0-14V8" fill="none" stroke="${c}" stroke-width="5.5"/>`;
    const weapon=tower.kind==="bolt"?
      `<path d="M0-49 21-60 28-49 1-35Z" fill="#d4e3d5"/>
       <path d="M18-58 22-61 28-49 24-47Z" fill="${gold}"/>
       <path d="M-18-34V-46L-9-53H5L15-44V-34Z" fill="${c}"/>
       <path d="M0-48 -8-39H-2L-4-33 5-43H-1L2-48Z" stroke="none" fill="#11354a"/>`:
      tower.kind==="frost"?
      `<path d="M0-70 15-51 7-34H-7L-15-51Z" fill="#b5f9ff"/>
       <path d="M0-70 0-35 15-51Z" fill="#65a8ff" stroke="none"/>
       <path d="M-15-51H15L0-40Z" fill="#f6feff" stroke="none"/>
       <path d="M-20-48 -15-33H15L20-48 10-40H-10Z" fill="${c}"/>`:
      `<path d="M-14-33 -7-59 19-51 13-32Z" fill="#c87748"/>
       <ellipse cx="6" cy="-56" rx="15" ry="7" transform="rotate(15 6 -56)" fill="#442f3a" stroke="${gold}" stroke-width="5"/>
       <path d="M-18-31 -16-44H14L18-31Z" fill="${c}"/>`;
    return ring+`<g stroke="${ink}" stroke-width="3" transform="translate(0 7) scale(${side?-.84:.84} .72)">
       <path d="M-25 0 -17-31H17L25 0 14 6H-14Z" fill="#f6e5b8"/>
       <path d="M-16-31 -25 0-13 5-7-31Z" stroke="none" fill="#bd9475"/>
       <path d="M-22-28V-36H22V-28Z" fill="${shade[side]}"/>
       <path d="M-20-19H20L22-10H-22Z" fill="${c}" stroke-width="2"/>
       <path d="M-5 5V-7Q0-13 5-7V5" fill="#13364b"/>
       ${weapon}
     </g>${strong?`<g fill="${gold}" stroke="${ink}" stroke-width="1.8"><path d="M-14 12 0 5 14 12V18L0 12-14 18ZM-14 21 0 14 14 21V27L0 21-14 27Z"/></g>`:""}`;
  }
  function towers(s,order,side,en,editing){
    const names={bolt:en?"Bolt":"速射塔",frost:en?"Frost":"冰霜塔",splash:en?"Mortar":"溅射塔"};
    return Harbor.slots.map((row,owner)=>row.map((id,i)=>{
      const selected=owner===side&&order?.slot===i&&order.build!=="none"&&Harbor.valid(s,side,order);
      let base=s.towers[owner][i],preview=false;
      if(selected){
        if(order.build==="up"&&base?.level===1){base={kind:base.kind,level:2};preview=true;}
        if(!base&&["bolt","frost","splash"].includes(order.build)){base={kind:order.build,level:1};preview=true;}
      }
      const text=(en?(owner?"Coral slot ":"Teal slot "):(owner?"赤方塔位 ":"青方塔位 "))+(i+1)+" · "+
        (base?names[base.kind]+(en?" level ":" 等级 ")+(base.level===2?2:1):(en?"Empty":"空位"))+
        (preview?(en?" · preview":" · 预览"):"");
      const mark=owner?44:-44;
      const attrs=editing?'pointer-events="none"':`class="hav-target" tabindex="0" role="button" aria-label="${text}" aria-pressed="${selected}" data-side="${owner}" data-slot="${i}"`;
      return `<g ${attrs} ${place(x(id),y(id),s.config?.grid ? .61 : 1)}>
        <title>${text}</title>
        ${use("bank")}
        ${use("pine",-39,-2,.69)}${use("pine",37,-4,.82)}${use("rock",43,8,.61)}
        <rect class="hav-focus" x="-62" y="-39" width="124" height="77" rx="30" fill="${gold}" fill-opacity="${preview?.12:0}" stroke="${gold}" stroke-width="3.5" stroke-opacity="${selected?1:0}" stroke-dasharray="7 6"/>
        <g opacity="${preview?.83:1}">${platform(owner,base,preview)}</g>
        <circle cx="${mark}" cy="14" r="15" fill="${selected?gold:ink}" stroke="${team[owner]}" stroke-width="2.5"/>
        ${label(mark,21,i+1,20,selected?ink:white)}
      </g>`;
    }).join("")).join("");
  }

  function craft(side,kind){
    const c=team[side],dark=shade[side];
    const hull=kind==="armor"?
      `<path d="M-31-8 -20-15H16L33-3 24 10 11 16H-24L-31 6Z" fill="#b5c9c3"/>
       <path d="M-31 0H18L33-3 24 10 11 16H-24Z" fill="${dark}"/>
       <path d="M-19-9H20L24-7 21 5H-19Z" fill="${c}"/>
       <path d="M-17-9V-22L-10-26H3L12-17V-9Z" fill="#d3ddd7"/>
       <path d="M-2-19 19-22V-16L-1-12Z" fill="${c}"/>
       <path d="M-9 0H-4M5 0H10" stroke="${ink}" stroke-width="4"/>`:
      kind==="swarm"?
      `<path d="M-24-5H29L18 10-17 14Z" fill="${c}"/>
       <path d="M-22-5 -16-20H4L13-5Z" fill="${dark}"/>
       <path d="M-9-5 -5-17H5L15-5Z" fill="${white}"/>
       <path d="M-13 4 10 3" stroke="${ink}" stroke-width="3"/>`:
      `<path d="M-31 0H16L32-7 19 10-18 15Z" fill="${c}"/>
       <path d="M-2-35 -25-3H-2Z" fill="${white}"/>
       <path d="M3-29V-3H24Z" fill="${c}"/>
       <path d="M-2-34 18-31 -2-25Z" stroke-width="1.5" fill="${gold}"/>`;
    return `<g transform="scale(${side?-1:1} 1)" stroke-width="3.2" stroke="${ink}">
      <ellipse cy="11" rx="30" ry="7" fill="#061f35" opacity=".65"/>
      <path d="M-12 14 -36 16-46 13M-29 6 -48 6M16 14 25 10" fill="none" stroke="#a8e1dc" stroke-width="2.3"/>
      ${hull}
    </g>`;
  }
  function battle(frame,en){
    const packs=new Map();
    for(const ship of frame.ships){
      const id=ship.cell+":"+ship.side;
      if(!packs.has(id))packs.set(id,[]);
      packs.get(id).push(ship);
    }
    const at=(cell,side)=>y(cell)+(packs.has(cell+":"+(1-side))?(side?22:-22):0);
    let boats="",rays="",bursts="";
    for(const list of packs.values()){
      const {side,cell,kind}=list[0],frozen=list.filter(boat=>boat.frozen).length;
      const hp=list.reduce((sum,b)=>sum+cap(b.hp,b.max),0),max=list.reduce((sum,b)=>sum+cap(b.max,100),0);
      const text=(en?(side?"Coral":"Teal"):(side?"赤方":"青方"))+" × "+list.length+" · "+
        (en?"HP ":"耐久 ")+hp+"/"+max+(frozen?(en?" · Frozen ":" · 冻结 ")+frozen+"/"+list.length:"");
      const stacked=at(cell,side)!==y(cell);
      const h=stacked?-28:-36;
      boats+=`<g ${place(x(cell),at(cell,side))}><title>${text}</title>
        <g transform="translate(0 6) scale(${stacked?.73:.93})">
          ${frozen?'<path d="M-36-9 -18-31 15-30 35-10 28 16 0 24-33 17Z" fill="#aaf5ff" fill-opacity=".6" stroke="#ebffff" stroke-width="3"/>':""}
          ${craft(side,kind)}
        </g>
        <rect x="-27" y="${h}" width="54" height="11" rx="4" fill="#441f22" stroke="${ink}" stroke-width="2"/>
        <rect x="-26" y="${h+1}" width="${52*hp/Math.max(1,max)}" height="9" rx="3" fill="${frozen?"#a0e6ff":team[side]}"/>
        ${list.length>1?`<circle cx="23" cy="10" r="13" fill="${ink}" stroke="${team[side]}" stroke-width="2"/>${label(23,17,list.length,19)}`:""}
      </g>`;
    }
    for(const {from,to,kind} of frame.shots){
      const tx=x(from),ty=y(from)-19,dx=x(to),dy=at(to,tx<480?1:0);
      const hue=kind==="frost"?"#9ee8ff":kind==="splash"?"#ff9b45":gold;
      const path=kind==="splash"?`M${tx} ${ty}Q${(tx+dx)/2+32} ${Math.min(ty,dy)-44} ${dx} ${dy}`:`M${tx} ${ty}L${dx} ${dy}`;
      rays+=`<path d="${path}" fill="none" stroke="${hue}" stroke-width="11" opacity=".42"/>
        <path d="${path}" fill="none" stroke="${hue}" stroke-width="5"/>
        <path d="${path}" fill="none" stroke="white" stroke-width="2.2" stroke-dasharray="7 4"/>`;
      bursts+=`<g color="${hue}">${use("burst",dx,dy,kind==="splash"?1.3:.86)}${use("burst",tx,ty,.5)}</g>`;
    }
    return rays+boats+bursts;
  }
  function terrain(s,editing,en){
    const names=en?["Reef","Water","","Slow current"]:["礁石","开阔水面","","缓流"];
    const grid=s.config.grid;
    const blocks=grid.map((cost,id)=>{
      if(!HarborMap.editable(id))return "";
      const text=Territory.name(id)+" · "+names[cost];
      const attrs=editing?`class="hav-target" tabindex="0" role="button" data-cell="${id}" aria-label="${text}"`:"";
      const shape=cost===3?use("tide",0,0,.83):cost===0?
        `<path d="M-29 9Q-26-16-5-18T28 13Q1 31-29 9Z" fill="#4b807a" stroke="#8ac8b6" stroke-width="2"/>
        ${use("rock",-9,-1,1.06)}${use("rock",10,5,.78)}`:
        '<path d="M-13 1q7 6 13 0t13 0" fill="none" stroke="#93dcde" stroke-opacity=".35" stroke-width="2.6"/>';
      return `<g ${place(x(id),y(id))} ${attrs}><title>${text}</title>
        <rect class="hav-focus" x="-36" y="-35" width="72" height="70" rx="10"
          fill="${cost===0?"#124051":cost===3?"#32525b":"#135469"}" stroke="${cost===3?"#d7aa59":"#42919c"}" stroke-opacity="${editing?.9:.48}" stroke-width="1.7"/>
        ${shape}</g>`;
    }).join("");
    return `<rect x="137" y="18" width="686" height="520" rx="16" fill="#0c3748"/>${blocks}`;
  }
  function paths(routes){
    return routes.map((path,i)=>{
      if(!path?.length)return "";
      const hue=routes.length>2?[team[0],gold,team[1]][i%3]:path[0]%Territory.width?team[1]:team[0];
      const shift=routes.length>1?(i-(routes.length-1)/2)*9:0;
      const points=path.map(id=>x(id)+","+y(id)).join(" ");
      const arrows=path.slice(1).map((id,j)=>{
        const before=path[j],dx=x(id)-x(before),dy=y(id)-y(before);
        return `<path d="M-7-7 3 0-7 7" transform="translate(${x(before)+dx*.52} ${y(before)+dy*.52}) rotate(${Math.atan2(dy,dx)*180/Math.PI})"
          stroke="${hue}" stroke-width="4.5"/>`;
      }).join("");
      return `<g transform="translate(${shift} ${shift})" fill="none" data-route="${i}">
        <polyline points="${points}" stroke="${ink}" stroke-width="8" opacity=".8"/>
        <polyline points="${points}" stroke="${hue}" stroke-width="4" stroke-dasharray="10 7"/>
        ${arrows}</g>`;
    }).join("");
  }
  function berths(order,side,en,editing){
    return series(3,i=>{
      const v=route(i),selected=order?.lane===i;
      const text=en?"Lane "+(i+1):"航道 "+(i+1);
      const attrs=editing?'pointer-events="none"':`class="hav-target" data-lane="${i}" tabindex="0" role="button" aria-label="${text}" aria-pressed="${selected}"`;
      return `<g ${attrs}><title>${text}</title>${series(2,j=>{
        const c=team[j],fill=selected&&side===j?c:ink;
        return `<circle class="hav-focus" cx="${j?860:100}" cy="${v}" r="25" fill="${fill}" stroke="${c}" stroke-width="${selected?4:2}"/>
          ${label(j?860:100,v+9,i+1,25,fill===ink?c:ink)}`;
      })}</g>`;
    });
  }
  function draw(state,frame=null,options={}){
    const side=options.side===1?1:0,en=options.en===true;
    const free=Boolean(state.config?.grid),editing=free&&options.edit===true;
    const order=frame||editing?null:options.order??null;
    const hp=frame?.hp??state.hp;
    const preview=order&&[0,1,2].includes(order.lane);
    const caption=editing?(en?"Twin Harbors · Edit terrain":"双港塔防 · 编辑地形"):
      frame?(en?"Twin Harbors · Replay":"双港塔防 · 航行回放"):
      (en?"Twin Harbors · Choose a tower slot or lane":"双港塔防 · 选择塔位或航道");
    const life=state.config?.life??Harbor.life;
    const bars=options.hidePortBars?"":durability(hp[0],0,en,life)+durability(hp[1],1,en,life);
    const raised=free&&Boolean(bars);
    const lines=free?(options.routes??frame?.routes??(preview?
      [HarborMap.route(state,side,order.lane,order.fleet).path]:[])):[];
    let plan="";
    if(preview&&!free){
      const v=route(order.lane);
      plan=`<g ${place(side?849:111,v+3)}>${craft(side,order.fleet)}</g>`;
    }
    return `<svg width="100%" viewBox="${raised?"0 -57 960 613":"0 0 960 556"}" style="display:block;width:100%;height:auto;background:#093446" role="group" aria-label="${caption}" stroke-linecap="round" stroke-linejoin="round" font-family="Segoe UI,Microsoft YaHei,sans-serif" font-weight="750">
      <style>
        .hav-target{cursor:pointer;outline:none}
        .hav-target:focus-visible .hav-focus,.hav-target:hover .hav-focus{stroke:#fff;stroke-width:4;stroke-opacity:.96;fill-opacity:.09}
      </style>
      ${defs}${backdrop}
      ${free?terrain(state,editing,en):lanes(state,order,side,en)}
      ${free?`<g pointer-events="none">${paths(lines)}</g>${berths(order,side,en,editing||options.static)}`:""}
      ${towers(state,order,side,en,editing||options.static)}
      ${options.fog?Harbor.slots[1].map(id=>`<g ${place(x(id),y(id))}><circle r="35" fill="#102b47" stroke="#b3d7ef" stroke-dasharray="4 6" stroke-width="3"/>${label(0,10,"?",32,"#cbf6ff")}</g>`).join(""):""}
      <g pointer-events="none">${frame?battle(frame,en):plan}${raised?`<g transform="translate(0 -63)">${bars}</g>`:bars}</g>
    </svg>`;
  }
  return {draw};
})();

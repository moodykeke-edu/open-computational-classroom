"use strict";

const VoyagesCoast = (en) => {
  const {path,stroke,use,dot,label} = VoyagesPen;
  const ink="#324a47", bark="#63452f", chalk="#fff3d5", slate="#425867", brick="#a64f33";
  const copies=(id,places)=>places.map(place=>use(id,...place)).join("");
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join("");
  const gradients=[
    ["ncPaper","#e4cc96","#faf0ce","#dfc48e"],["ncSea","#558996","#87b8b2","#b4d1bb"],
    ["ncSlope","#739377","#c4c895","#efdcad"],["ncLeaf","#a7ac61","#647c50","#345345"],
    ["ncSilver","#32646c","#77a099","#ffefcb"]
  ].map(([id,a,b,c])=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".53" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join("");

  function countryside(){
    const furrows=[
      ["M0 14L42 1L56 9L15 24Z","#cd9e50"],["M17 25L58 10L79 23L37 36Z","#bcb567"],
      ["M42 37L84 24L108 40L74 48Z","#a9b274"],["M49 1L102 -10L111 -1L66 12Z","#a1ae66"],
      ["M72 13L114 1L127 15L91 24Z","#d8a653"],["M96 26L131 17L156 25L117 38Z","#cfb970"]
    ].map(([d,color],i)=>path(d,color,"#9b844f",.65)+path(d,i%3?"url(#ncRake)":"url(#ncFallow)")).join("");
    let hatching="";
    for(let i=0;i<41;i++){
      const x=i*4, y=Math.round(29*(1-Math.sin(Math.PI*i/41))+(i*17%3));
      hatching+="M"+x+" "+y+"q4 4 "+(3+Math.round(x/15))+" "+(2+(i*7%11)+Math.round((28-y)*.22));
    }
    return `
    <pattern id="ncRake" width="5" height="7" patternUnits="userSpaceOnUse" patternTransform="skewX(-42)">${stroke("M1 0V7","#765835",.8)}</pattern>
    <pattern id="ncFallow" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="skewX(54)">${stroke("M2 0V6","#7b5c36",.85)}</pattern>
    <g id="ncFields">${furrows}</g>
    <g id="ncHill">
      ${path("M-45 34Q-9 29 12 18Q44 3 71 13L98 19Q155 11 197 35L140 30L12 35Z","#bead71","none",0,'opacity=".36"')}
      ${stroke("M-33 31Q-4 27 13 18Q39 7 66 13M120 21Q156 16 183 30M4 25L14 21M12 26L23 21","#857545",.9)}
      ${path("M-8 32Q22 16 49 7Q78 -3 99 2Q132 7 169 32Q115 22 95 33Q59 21 -8 32","url(#ncSlope)")}
      ${stroke("M-8 32Q22 16 49 7Q78 -3 99 2Q132 7 169 32M29 21Q95 -11 138 21M75 23Q101 15 131 24M50 31L63 29M92 33L110 31","#4e7056",.9)}
      ${stroke(hatching,"#3d604e",.8,'opacity=".74"')}
    </g>
    <g id="ncTree">
      ${path("M-8 -7Q-14 -9 -10 -16Q-13 -21 -6 -22Q-3 -31 3 -25Q12 -26 10 -19Q17 -14 10 -10Q9 -5 3 -6Z","url(#ncLeaf)",ink)}
      ${stroke("M0 1V-15M0 -7L-7 -15M1 -9L7 -16M-4 -13L-5 -18M-10 1Q0 -1 15 2",bark,1.35)}
      ${stroke("M-10 -15L-7 -18M-6 -21L-4 -20L0 -23M2 -16L5 -18",chalk,.9)}
    </g>
    <g id="ncGrove">${copies("ncTree",[[3,-4,.84],[21,-2,1.07],[38,0,.79],[12,4,.75],[27,6,.64],[49,5,.53]])}</g>
    <g id="ncCottage">
      ${path("M-12 0V-11L-5 -20L1 -11H13V0Z",chalk,bark,1.1)}
      ${path("M-6 -21H9L16 -10H0Z",brick,bark)}
      ${stroke("M-6 -9V0M4 -6V-4M10 -6V-4M6 -19V-24",bark,2.3)}
      ${stroke("M-14 -10L-6 -21M-11 -10L-1 -1V-10L-11 -1M0 -11V0",bark,1.15)}
    </g>
    <g id="ncSpire">
      ${path("M-7 0V-27H7V-13H25V0Z",chalk,ink)}
      ${path("M-9 -26L-4 -32L0 -56L5 -32L9 -26ZM7 -23H19L28 -13H7Z",slate,ink)}
      ${stroke("M0 -51V-61M-3 -58H3M-3 -21V-17M2 -21V-17M-3 0V-8Q0 -14 3 -8V0M11 -8V-4M17 -8V-4M22 -8V-4",ink,1.5)}
    </g>
    <g id="ncHamlet">
      ${use("ncGrove",-44,-3,.85)}${use("ncSpire",-6,-1,.87)}${use("ncTree",29,-3)}
      ${copies("ncCottage",[[-27,1,.86],[5,5,.96],[25,4,.69]])}
      ${stroke("M-54 2H-16M-31 6H39M-9 9H24",ink,1.2)}
    </g>
    <g id="ncMill">
      ${path("M-12 0L-8 -31H8L13 0Z",chalk,bark)}
      ${path("M-11 -31L0 -44L11 -31Z",brick,bark)}
      ${stroke("M1 0V-8M6 -16V-19",ink,3.4)}
      ${repeat(4,i=>path("M0 -28V-58H6V-38H0Z","#f7db9f",bark,1.2,`transform="rotate(${i*90+38} 0 -28)"`))}
      ${dot(0,-28,2.6,bark)}
    </g>`;
  }

  function seaMarks(){
    return `
    <pattern id="ncSwell" width="85" height="22" patternUnits="userSpaceOnUse">
      ${stroke("M4 6Q12 2 27 5T69 4M25 15Q41 10 54 14T85 13M0 13H8","#255d68",.85)}
      ${stroke("M9 8L18 7M41 19L64 18M74 7H80",chalk,1.2)}
    </pattern>
    <g id="ncLugger">
      ${path("M-31 -4Q-8 1 34 -6L25 4Q3 10 -25 5Z","#86422b",ink,1.5)}
      ${path("M-6 -46L21 -34Q15 -26 19 -11L-5 -7Q-12 -25 -6 -46Z",chalk,bark,1.2)}
      ${path("M-11 -37L-29 -9L-12 -7Q-17 -24 -11 -37M24 -27L38 -10H24Z","#e0a666",bark,1)}
      ${stroke("M-8 -53V0M-13 -49L23 -34M-37 -6L-11 -2M22 -37V-3M-8 -48L-34 -5M-8 -49L35 -5M-28 2H23",ink,1.2)}
      ${stroke("M-5 -40Q-8 -22 -3 -10M3 -37Q0 -24 5 -12M12 -35Q8 -24 12 -14","#b49466",.75)}
      ${path("M-8 -54L8 -51L-8 -48Z",brick)}
      ${stroke("M-42 7H-16M-24 11H29M-17 15H4M20 8H45",chalk,1.7)}
    </g>
    <g id="ncFish">
      ${path("M-24 -9L-6 -23L-1 -13M23 -8L39 -14L37 -6M-19 9L-6 20L-4 11M24 7L39 12L37 5","#63827a",ink)}
      ${path("M-72 1Q-53 -15 -21 -15C12 -16 31 -7 50 -4L74 -16L65 0L72 14L49 3Q-38 32 -72 1Z","url(#ncSilver)",ink,1.6)}
      ${stroke("M-67 0Q-44 -6 -16 -4T45 0M-45 9Q-21 16 14 7M-9 -17L-8 -13",chalk,1.2)}
      ${stroke("M-72 1L-56 3M-46 -10Q-36 0 -45 11M-50 -6Q-44 2 -50 7M-36 1L-16 6L-27 0ZM51 -3L65 0L55 4",ink,1.2)}
      ${stroke("M-36 8Q-21 13 18 6M-12 5Q10 6 39 1M-29 -1Q-11 2 14 1M49 -2L66 -10M48 2L65 8",ink,.7)}
      ${repeat(18,i=>stroke("M"+(4*i-34)+" 0q3 2 0 4","#f7e7c7",.65))}
      ${repeat(13,i=>stroke("M"+(i*6-36)+" "+(Math.round(i*i*.06)-12)+"q4 3 2 "+(i<9?8:4),ink,1.8))}
      ${dot(-54,-3,4.2,"#dec280",ink)}${dot(-54,-3,2.6,ink)}${dot(-55,-4,1,chalk)}
    </g>`;
  }

  function harbour(){
    const coast="M-8 167L40 147L56 136L81 129L92 119L112 124L139 102L160 99L177 86L212 78L225 89L222 78L248 64L280 60L315 48L331 36L352 35L361 23L400 9L422 -9";
    const water=coast+"H-8Z";
    const cliff=(x,y,w)=>{
      let ledge="M0 1",shade="";
      for(let i=1;i<=w;i+=3){
        const h=Math.round(i*.4)+i%5;
        ledge+="L"+i+" -"+h;
        shade+="M"+i+" "+(2-h)+"l2 "+(7+(i*3%10));
      }
      return `<g transform="translate(${x} ${y})">`+
        path(ledge+"l4 15Q"+(w/2)+" "+(20-w*.2)+" -5 16Z",chalk,ink)+
        stroke(shade,"#957752",.9)+stroke(ledge,"#526d53",2.3)+
        stroke(ledge,"#846c4d",.9,'transform="translate(1 11)" stroke-dasharray="8 3"')+
        stroke(ledge,chalk,1.6,'transform="translate(-1 -4)" stroke-dasharray="12 3 3 4"')+"</g>";
    };
    return path(water,"url(#ncSea)") + path(water,"url(#ncSwell)","none",0,'opacity=".56"')+
      stroke(coast,"#e9f7d9",1.8,'transform="translate(-3 -8)"')+stroke(coast,"#366e78",1.2,'transform="translate(-4 -13)"')+
      cliff(-6,155,92)+cliff(105,113,60)+cliff(261,56,64)+cliff(321,35,85)+
      path("M193 69L212 87L206 95L224 109L236 102L222 82L215 65","#76a7a4",ink,1.2)+
      stroke("M175 67L197 72L207 85M214 55L220 70L238 83","#645c47",4.7)+
      stroke("M175 66L197 71L207 84M214 54L220 69L238 82",chalk,2.2)+
      copies("ncCottage",[[126,122,.9],[145,116,.73],[158,111,.93],[174,107,.8],[191,115,.86],[244,93,.95],[263,88,.65]])+
      use("ncSpire",154,110,.62)+use("ncLugger",87,97,1.11,-7)+use("ncLugger",34,124,.52,5)+
      use("ncLugger",290,39,.42,1)+use("ncLugger",194,37,.35,-2)+
      stroke("M120 47Q127 45 132 51Q137 44 144 45M103 54Q108 52 111 56Q115 50 119 51M143 35Q148 34 151 38Q156 33 160 34",ink,1.8);
  }

  function cartMarks(){
    return `
    <g id="ncHorse">
      ${path("M-29 -12C-38 -16 -40 -3 -43 1Q-47 8 -53 6Q-40 19 -36 1L-28 -2Z",slate,ink)}
      ${path("M-17 3L-8 19L-22 39L-15 39L-2 20L-6 3M10 6L22 23L37 34L42 34L39 30L26 19L23 3","#ae9c81",ink,1.7)}
      ${path("M-31 1Q-36 -19 -13 -14L4 -13Q13 -15 18 -27Q22 -36 28 -35L31 -42L34 -34L40 -37L38 -31L46 -15Q40 -10 36 -13L28 -21Q28 -5 23 4L15 10L12 22L6 37L-1 37L6 20L4 10Q-11 12 -18 7L-23 18L-34 22L-42 34L-49 34L-39 18L-30 12Z","currentColor",ink,1.7)}
      ${path("M6 -13Q13 -17 16 -31L19 -30Q23 -38 30 -35Q23 -33 21 -25L15 -18L13 -20Z",slate,ink)}
      ${stroke("M-31 -3Q-25 -15 -13 -8M-28 0Q-27 6 -21 6M-13 6Q-6 8 3 6M11 5Q5 1 13 -9M21 -12L26 -20M10 12L10 17","#987956",1.2)}
      ${stroke("M-6 -13L-8 10M-30 -3L15 -1M13 -14Q13 -7 24 3M32 -33L28 -23L39 -14M35 -16L43 -21",bark,2.2)}
      ${stroke("M10 -13Q13 -5 22 6",brick,2.4)}
      ${stroke("M-46 33H-42M2 37H6M-20 39H-16M39 34H42",ink,3.5)}
      ${dot(35,-26,1.7,ink)}${dot(42,-16,1,ink)}${dot(16,-2,3,"#d6a054",bark)}
    </g>
    <g id="ncWheel">
      ${dot(0,0,25,"none",ink,5.4)}${dot(0,0,25,"none","#b3733c",2)}
      ${repeat(7,i=>stroke("M0 -23V23",bark,2,`transform="rotate(${i*180/7})"`))}
      ${dot(0,0,5.1,"#d6a054",ink,2.2)}${dot(0,0,2,bark)}
    </g>`;
  }

  function chase(){
    const bed="M23 542Q76 556 141 542L130 566Q87 576 37 566Z";
    return stroke("M17 608Q170 600 340 607M39 614H134M118 619H201M248 614H313M222 611H256","#815e42",1.6)+
      stroke("M9 594L14 589M12 596L20 592M27 600L43 599M43 607L65 609M87 600L145 603M187 609L213 608M292 602L312 600M322 600L332 596M327 601L338 598",bark,1.3)+
      use("ncWheel",93,571,.94)+'<g color="#c89a6a">'+use("ncHorse",206,555,.98,-4)+use("ncHorse",296,555,.98,-4)+'</g>'+
      '<g color="'+chalk+'">'+use("ncHorse",190,565)+use("ncHorse",281,565)+'</g>'+
      stroke("M36 572L204 565L297 562",bark,3.3)+stroke("M36 571L204 564","#d99444",1.2)+
      path("M116 547L112 526L121 518L120 506L133 505L135 514L129 516L127 520L135 533L146 529L149 533L131 540L127 533L129 546Z","#dcaa6b",bark,1.4)+
      path("M112 507L119 502L118 497H131L133 503L141 505Z",slate,ink)+
      path("M108 548L112 522L124 516L138 532L144 530L146 536L131 541L126 534L129 550Z","#405e67",ink,1.7)+
      path("M118 514L130 518L110 519L103 516Z",brick,bark)+dot(130,509,1.2,ink)+
      stroke("M117 524L129 537M113 535L123 539M111 541H123M113 504H132","#cfa763",1.1)+
      stroke("M146 532Q195 575 227 551Q271 562 319 551M146 534Q247 580 318 551",bark,1.5)+
      copies("ncFish",[[65,536,.36,-11],[96,542,.37,9],[63,546,.39,2]])+
      path(bed,"#d19a57",bark,2.4)+path(bed,"url(#ncRake)")+
      stroke("M32 549Q75 561 136 549M36 557Q76 568 132 557M45 548L52 568M119 548L115 568",bark,1.8)+
      use("ncWheel",79,579);
  }

  function townMarks(){
    return `
    <g id="ncBridge">
      ${path("M-26 7V-5Q0 -15 26 -5V7H21Q19 -10 12 5H8Q0 -14 -8 5H-12Q-19 -10 -21 7Z","#e4c288",bark,1.35)}
      ${stroke("M-26 -2Q0 -12 26 -2M-9 6H-13M13 6H9M-23 -7V-11M23 -7V-11",bark,1.5)}
    </g>
    <g id="ncHouse">
      ${path("M-10 0V-22H10V0Z","#f5dbab",ink)}
      ${path("M-12 -21L-6 -30H7L11 -21Z",slate,ink)}
      ${stroke("M-6 -23V-32M-6 -17V-14M0 -17V-14M6 -17V-14M-6 -9V-6M0 -9V-6M6 -9V-6",ink,2.5)}
    </g>
    <g id="ncCathedral">
      ${path("M-20 0V-52H-9V-38L0 -44L10 -38V-52H21V0Z","#e8d5aa",ink,1.8)}
      ${stroke("M-15 -48V-38M15 -48V-38M-19 -34H20M-19 -16H20M-8 -34V-17M8 -34V-17M-16 -30V-21M16 -30V-21M-22 -52H-8M8 -52H22",ink,2.2)}
      ${dot(0,-25,5.2,slate,ink)}${dot(0,-25,2.1,chalk)}
      ${repeat(3,i=>path("M-4 0V-7L0 -12L4 -7V0Z",slate,ink,1,`transform="translate(${i*13-13} 0)"`))}
    </g>
    <g id="ncDome">
      ${path("M-19 0V-14H-13V-25H13V-14H19V0Z",chalk,ink,1.6)}
      ${path("M-15 -25Q-14 -42 -3 -44V-51H3V-44Q14 -42 15 -25Z",slate,ink)}
      ${stroke("M-9 -28Q-7 -38 -3 -41M-3 -27L-2 -39","#dcbd7c",1.2)}
      ${stroke("M0 -56V-51M-3 -54H3M-18 -14H18M-8 -22V-17M0 -22V-17M8 -22V-17M-12 -10V-3M-4 -10V-3M4 -10V-3M12 -10V-3",ink,2)}
    </g>`;
  }

  function riverValley(){
    const seine="M-14 313C45 290 7 391 63 366S104 295 131 323S91 410 149 414S199 341 235 361C269 374 201 429 256 439S271 397 302 422S318 499 359 484S385 445 418 471S355 538 418 538S492 531 498 557S554 610 565 564S631 535 642 571S697 618 720 596S815 573 849 601S893 629 935 640";
    const oise="M930 145C841 155 854 208 781 246S816 326 724 344S696 415 652 430S650 482 627 492Q600 508 607 541";
    const epte="M471 267Q480 269 487 291T465 341Q433 361 459 394T462 467Q497 510 470 539";
    const arques="M226 96Q233 128 284 124Q317 120 346 148T421 157M282 124Q298 99 328 103T380 85M283 125Q278 136 301 153T322 169";
    const stream=(d,w)=>stroke(d,"#867957",w+3.8)+stroke(d,chalk,w+2.6)+stroke(d,"#397480",w)+
      stroke(d,"#78afad",w*.66)+stroke(d,"#e1ebcf",1,'stroke-dasharray="24 8 5 9"');
    return stream(seine,15)+stream(oise,7.5)+stream(epte,4.2)+stream(arques,3.6)+
      stroke("M469 539L473 535M607 541L607 536","#78afad",4.8)+
      copies("ncGrove",[[457,267,.56],[311,169,.42],[408,159,.61],[370,86,.47],[667,314,.51],[262,500,.78]])+
      copies("ncBridge",[[241,382,.85,16],[627,492,.77,14],[684,597,1.13,10],[859,610,1.04,-13]])+
      use("ncLugger",137,410,.49)+use("ncLugger",525,581,.46)+use("ncLugger",779,586,.52)+
      use("ncHamlet",199,348,1.15)+use("ncHouse",220,352,.9)+use("ncHouse",235,354,.84)+
      copies("ncHouse",[[674,576,.73],[690,577,.81],[710,577,.91],[726,577,.8],[742,579,.57],[766,574,.52],
        [778,573,.68],[792,573,.84],[811,574,.83],[845,585,1.04],[865,588,.85],[877,591,.72]])+
      use("ncSpire",877,587,.67)+use("ncDome",704,576,.79)+use("ncCathedral",836,579,1.04)+
      stroke("M663 578L748 580M763 575Q831 572 888 595",ink,2);
  }

  function plateau(){
    const plots=[[65,193,.85],[-44,251,1.28],[131,249,.99],[158,294,.71],[246,262,.75],
      [373,22,1.31],[408,79,.99],[537,111,.79],[447,140,.87],[678,152,1.21],[835,188,1],
      [361,274,.89],[390,318,1.41],[269,401,.7],[548,319,.68],[665,370,1],[808,327,.97],
      [714,437,.89],[833,462,1.04],[843,514,.64],[368,569,.83],[454,610,.92],[569,594,.78],
      [299,106,.55],[688,193,.85],[4,413,.91],[158,439,.81],[326,513,.65],[475,388,.61],[375,613,.76]];
    const hills=[[-49,168,1.16],[53,155,.8],[129,183,.9],[-57,275,1.36],[115,267,.77],
      [327,82,.88],[392,36,1.21],[498,87,.75],[406,163,1.12],[611,145,.82],[749,114,1.28],
      [795,223,.92],[631,265,1.19],[770,290,1.17],[357,269,1.09],[422,342,.77],[233,305,.56],
      [682,377,1.02],[773,414,.89],[666,471,.87],[832,479,.75],[6,432,1.1],[142,452,1.23],
      [319,533,.85],[388,562,.69],[486,599,1.31],[809,609,.94]];
    const copses=[[27,226,1.12],[92,230,.72],[165,194,.99],[178,220,.49],[57,306,.62],[153,293,.94],
      [359,88,.81],[391,69,.91],[424,83,.71],[517,54,.77],[590,105,.9],[630,118,.83],[478,179,1],
      [538,178,.61],[689,166,1.07],[721,188,.92],[856,134,1.22],[881,277,1.07],[675,301,.84],
      [708,294,.79],[368,294,.69],[416,281,.48],[485,363,.94],[352,338,.52],[520,410,.86],
      [809,405,1.07],[844,387,.87],[722,476,.6],[879,508,.93],[10,475,1.17],[210,469,.73],
      [371,590,.96],[442,578,.55],[619,608,.72],[763,621,.83]];
    let seed=341;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const grass=repeat(465,()=>{
      const x=Math.round(rand()*920),y=Math.round(rand()*650);
      return "M"+x+" "+y+(rand()>.5?"l-2 -3m3 3l1 -4m0 4l4 -2":"l7 -1m5 1l6 -2");
    });
    return '<rect width="920" height="650" fill="url(#ncPaper)"/>'+stroke(grass,"#8e8141",1.1,'opacity=".42"')+
      '<g opacity=".47">'+plots.map(([x,y,s],i)=>use("ncFields",x,y,s,i*31%37-18)).join("")+'</g>'+
      '<g opacity=".83">'+hills.map(([x,y,s],i)=>use("ncHill",x,y,s,i*5%21-10)).join("")+'</g>'+
      '<g opacity=".82">'+copies("ncGrove",copses)+'</g>'+
      copies("ncHamlet",[[69,260,.78],[414,97,.85],[603,168,.68],[858,321,1],[408,393,.66],[712,422,.77],[388,564,.62]])+
      copies("ncMill",[[210,283,.86],[523,99,.85],[763,405,.91],[75,458,.77]]);
  }

  const defs=`<defs>${gradients}${countryside()}${seaMarks()}${cartMarks()}${townMarks()}
    <pattern id="ncGrain" width="79" height="67" patternUnits="userSpaceOnUse">
      ${repeat(92,i=>dot(i*41%79,i*i*17%67,i%3*.35+.28,i%2?"#9a6637":chalk))}
    </pattern>
  </defs>`;
  return defs+plateau()+riverValley()+harbour()+chase()+
    stroke("M658 86H724M679 91H704M749 116H838M780 120H820M831 65H860","#9c743f",1.1)+
    use("ncFish",751,52,1.18,-6)+use("ncFish",797,90,.91,4)+
    '<rect width="920" height="650" fill="url(#ncGrain)" opacity=".26"/>'+
    label(89,33,en?"English Channel":"英吉利海峡",16,"#234c59","middle","#d4e6ca")+
    label(157,245,en?"Normandy":"诺曼底",21,"#496243")+
    label(437,515,en?"Seine":"塞纳河",17,"#245965");
};

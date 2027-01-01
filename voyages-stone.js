"use strict";

const StoneRoads = [
  "M133 157C189 173 211 123 272 143S357 169 410 151",
  "M133 157C152 199 213 210 233 257S313 297 360 346",
  "M410 151C474 179 524 147 571 205S639 250 666 288L685 333C691 353 651 359 653 385L684 412L786 423",
  "M410 151C426 188 383 199 394 249S375 300 360 346",
  "M360 346C405 415 480 384 558 419S686 466 786 423"
];

const VoyagesStone = (en) => {
  const {path,stroke,use,dot,label} = VoyagesPen;
  const ink="#263e43",wood="#634733",snow="#fff8dc",rust="#a4472b",gold="#da9d39",pine="#396456";
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join("");
  const copies=(id,places)=>places.map(p=>use(id,...p)).join("");
  const gradients=[
    ["tsSand","#babc87","#f6e9bf","#d3bd84"],["tsWater","#d5e6d8","#a0cbcc","#659fae"],
    ["tsFir","#b4bc8c","#65876d","#2f574e"],["tsStone","#f2daaa","#988779","#5a5557"],
    ["tsSnow","#e0eddb","#fff5cf","#c2b089"]
  ].map(([id,a,b,c])=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".48" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join("");

  function landscape(){
    return `
    <pattern id="tsEtch" width="5" height="5" patternUnits="userSpaceOnUse">
      ${stroke("M-1 1L1 -1M0 5L5 0M4 6L6 4",ink,.72,'opacity=".66"')}
    </pattern>
    <pattern id="tsRipple" width="119" height="39" patternUnits="userSpaceOnUse">
      ${stroke("M4 5q7 -2 16 0t20 0M53 14h11m7 0q9 -3 19 0M18 26h8m5 0h24M77 35h29","#487987",.9)}
      ${stroke("M2 15h21M49 3h13M65 24q9 -3 20 0t26 0M27 33h17",snow,1.4)}
    </pattern>
    <pattern id="tsGrass" width="87" height="56" patternUnits="userSpaceOnUse">
      ${stroke("M8 16l11 -2m5 1l8 -2M49 8l4 -1M47 39l-4 -5m5 4l1 -6m2 6l4 -4M72 20l6 -2M15 48h11M68 47h13","#84754b",.9)}
    </pattern>
    <g id="tsTree">
      ${stroke("M-10 0h19M1 -12V0",ink,1.6)}
      ${path("M0 -38L-6 -26L-3 -27L-10 -17L-5 -19L-13 -9L-7 -11L-15 -4Q0 -7 14 -4L7 -12L12 -10L5 -20L9 -18L3 -28L5 -27Z","url(#tsFir)",ink,.94)}
      ${stroke("M0 -32L1 -5M1 -27L5 -21M0 -20L7 -13M0 -14L7 -8M-7 -9L0 -15M-6 -16L-1 -22",ink,.94)}
      ${stroke("M-3 -26L-1 -28M-6 -20L-3 -22M-9 -12L-4 -15M-10 -7L-5 -9",snow,1.3)}
    </g>
    <g id="tsWood">
      ${path("M-58 0Q-37 -9 -26 -22Q-14 -7 3 -28L36 -21L58 -6Q13 13 -58 0Z","#829872")}
      ${copies("tsTree",[[-42,-7,.67],[-28,-10,1],[-14,-4,.78],[5,-12,.83],[29,-9,1.14],[44,-5,.86],[-30,2,.82],[3,4,1.3],[19,2,.67]])}
    </g>
    <g id="tsMarsh">
      ${path("M-51 -5Q-30 -14 16 -8T38 0L44 6Q28 12 -25 6L-16 2Z","#a1b592")}
      ${stroke("M-61 -9H-37M-42 0H-22M-7 -6H30M-19 9H16M35 4H53",pine,.75)}
      ${stroke("M-49 -3H8M-26 4H19M20 -4H39M6 8H44","#e7e6be",2)}
      ${stroke("M-29 -4l-6 -8m7 8l-1 -14m2 14l4 -12M9 1l-6 -11M10 1V-16M12 0l5 -11M27 5l-4 -7m6 7l4 -9",pine,1.25)}
      ${stroke("M-30 -18v-4M-22 -17l1 -3M10 -16v-5",wood,2.6)}
    </g>`;
  }

  function buildings(){
    return `
    <g id="tsHut">
      ${path("M-13 0V-11L-7 -19L13 -12V0Z","#d3a36c",wood)}
      ${path("M-13 0V-11L-7 -19L-1 -12V0Z",snow,wood)}
      ${path("M-15 -11L-7 -21H10L16 -11H0L-7 -19Z",rust,wood)}
      ${stroke("M-9 -3v-5M3 -4v-4M9 -4v-4M7 -22v6",ink,2.5)}
      ${stroke("M-2 -17h11M0 -14h12M-16 1h33",wood,.9)}
    </g>
    <g id="tsVillage">
      ${copies("tsHut",[[-26,-5,.85],[-7,-10,.92],[18,-8,.86],[29,0,.66],[7,0,.94],[-14,2,.75]])}
    </g>
    <g id="tsSteeple">
      ${path("M-13 0V-20L-7 -28V-41L0 -54L7 -41V-28L13 -20V0Z","#f7d68d",wood,1.15)}
      ${path("M-10 -40L-4 -51L0 -91L4 -51L10 -40Z",gold,wood)}
      ${path("M-16 -19L-8 -29H8L16 -19ZM-9 -4V-12Q-5 -19 -2 -12V-4ZM3 -4V-12Q7 -19 10 -12V-4Z",pine,ink)}
      ${stroke("M-6 -32H6M0 -90v-8M-3 -95h6M-13 -2H13",wood,1.6)}
      ${dot(0,-35,3.5,ink)}${dot(0,-35,2,snow)}${dot(0,-85,2.5,gold,wood)}
    </g>
    <g id="tsHall">
      ${path("M-45 0V-20H45V0Z","#f1c781",wood,1.3)}
      ${path("M-48 -20L-40 -30H40L48 -20Z","#527873",ink,1.3)}
      ${stroke(repeat(15,i=>"M"+(i*6-42)+" -15v4m0 4v4"),ink,2.7)}
      ${stroke("M-46 -18H46M-45 -9H45M-45 -1H45",snow,2)}
      ${stroke("M-49 1H49M-40 -25H40",ink,1.2)}
    </g>
    <g id="tsSloop">
      ${path("M-24 -7Q-5 -2 25 -6L17 2H-16Z",wood,ink,1.2)}
      ${path("M-3 -42Q-20 -23 -17 -12L-3 -9ZM1 -36L25 -11L1 -9Q9 -24 1 -36Z",snow,wood)}
      ${stroke("M-1 -49V-5M-1 -42L-24 -7M-1 -42L26 -5M-17 -2H17",ink,1.25)}
      ${path("M-1 -49L-19 -44H-1Z",rust)}
      ${stroke("M-32 4H19M-9 8H33",snow,1.8)}
    </g>`;
  }

  function gulf(){
    const north="M-10 292Q30 286 63 311L121 315Q144 307 179 321T242 320L273 334L315 328L351 341Q405 333 451 310L473 305Q494 279 473 271C408 251 478 192 503 208S558 233 505 276L490 300L552 296Q608 309 626 284C653 266 685 307 710 290S742 305 777 281Q848 254 930 272";
    const south="M930 358C876 344 834 394 801 403L770 435L767 471L737 493L728 519Q694 524 700 568L677 578L664 616L635 660";
    const banks=[
      north+"V-10H-10Z",south+"H930Z",
      "M560 326Q579 313 606 313T664 304L680 321Q664 336 606 335L572 339Z",
      "M596 366Q627 349 677 339L700 326Q740 305 784 339L761 361L726 383L680 396L626 388Z",
      "M727 311Q757 292 810 289L875 299L855 322L805 332L793 316Z"
    ].join("");
    const creeks="M517 -4Q492 18 508 41T500 88Q477 111 490 141T483 217M826 -12Q785 16 804 56T761 136Q737 169 772 207T740 293M830 404Q876 425 839 464T868 530T870 657";
    const clearings=repeat(12,i=>stroke("M"+(25+i*4)+" "+(229+i*4)+"l48 -23M"+(605+i*6)+" "+(120-i*2)+"l38 26M"+(823+i*4)+" "+(200+i*2)+"l42 -22","#ba9a55",3.4));
    return '<rect width="920" height="650" fill="url(#tsWater)"/><rect width="920" height="650" fill="url(#tsRipple)" opacity=".58"/>'+
      stroke(banks,"#d4e5d0",17)+stroke(banks,"#5b8a8b",11)+stroke(banks,snow,9)+
      path(banks,"url(#tsSand)",pine,1.9)+path(banks,"url(#tsGrass)","none",0,'opacity=".55"')+
      stroke(creeks,"#51776c",9)+stroke(creeks,"#9fc5bb",6)+'<g opacity=".56">'+clearings+'</g>'+
      copies("tsMarsh",[[115,189,.72],[175,279,1.2],[314,223,1.16],[535,277,.9],[521,305,.54],[564,126,1.14],[716,194,.78],[720,53,1.03],[852,138,1.15],[292,98,1.1]])+
      copies("tsWood",[[18,72,1.36],[119,65,1.55],[208,79,.91],[331,46,1.2],[418,55,1.18],[578,63,1.49],[700,104,1.12],[874,58,1.15],
        [46,140,.58],[35,198,1.1],[63,281,1.01],[161,303,.74],[270,203,.66],[331,290,.78],[449,201,.51],[572,289,.67],[684,174,.97],[719,255,.83],[866,238,.89],[904,113,.83],[762,599,.85]])+
      copies("tsTree",[[83,94,1.18],[235,95,.84],[290,68,1.04],[440,70,1],[548,74,.82],[642,84,.79],[788,84,.94],[802,91,.78],[42,311,1.14],[220,190,.67],[299,198,.57],[106,226,.77],[84,231,.94],[660,243,.87],[689,250,.54]])+
      copies("tsVillage",[[74,108,.58],[192,95,.79],[89,303,.84],[427,90,.77],[585,100,.84],[676,202,.77],[889,259,.8],[584,324,.5],[726,352,.64],[893,589,.87]])+
      use("tsSteeple",674,201,.62)+use("tsSteeple",188,95,.55)+use("tsSloop",492,369,.85)+use("tsSloop",536,357,.48)+
      stroke("M52 358q8 -2 13 5q4 -8 14 -9M80 339q5 0 10 6q5 -8 13 -7M31 346q5 -1 9 3q4 -6 9 -6M374 423q8 0 12 6q2 -7 13 -8M336 439q8 -3 13 4q3 -7 12 -6",ink,1.65);
  }

  function port(){
    const deck=(x,y,w,a)=>`<g transform="translate(${x} ${y}) rotate(${a})">`+
      path("M0 -9h"+w+"v18H0Z","#ce9958",wood,1.6)+
      stroke(repeat(Math.floor(w/5),i=>"M"+(5*i+2)+" -8V8"),wood,.82)+
      stroke("M0 -7h"+w+"M0 7h"+w,snow,1.25)+"</g>";
    return deck(478,161,28,8)+deck(663,282,58,67)+deck(650,382,48,41)+deck(683,412,104,6)+deck(330,336,62,18)+deck(317,330,29,90)+
      path("M250 332V282L210 287L229 277L253 279L257 332Z","#b57f46",wood,1.4)+
      stroke("M214 285L250 307M213 285V318M246 326L267 326M238 333H275",wood,1.65)+
      path("M201 307H226V320H201Z","#dfaa67",wood)+stroke("M201 307L226 320M201 320L226 307",wood,1.16)+
      path("M733 316L758 305L785 313L826 295L872 304L852 322L808 329L783 322L752 328Z","#b88459",wood,1.4)+
      use("tsHall",814,314,.87)+use("tsSteeple",823,315,1.22)+use("tsHall",844,492,1.23)+
      use("tsSteeple",839,493,.89)+use("tsHall",791,535,.84)+use("tsHall",879,541,.88)+
      copies("tsVillage",[[819,565,.91],[764,551,.76],[889,452,.66],[870,620,1.24],[733,628,.72]])+
      stroke("M764 489L776 452L808 421M736 519L721 560L710 567M761 507L893 510M749 541L895 548",wood,1.25);
  }

  function transport(){
    const granite="M-88 -33L-85 -62L-66 -84L-34 -98L-21 -96L-7 -105L25 -105L48 -92L62 -69L85 -56L92 -24L74 -3L-60 0Z";
    return `
    <g id="tsRock">
      ${path(granite,"url(#tsStone)",ink,2)}
      ${path("M-85 -62L-66 -84L-34 -98L-22 -91L-8 -104L25 -104L12 -93L-6 -84L-24 -60L-57 -64L-66 -38L-86 -33Z","#dfc996")}
      ${path("M-61 -2L-46 -27L-14 -36L-6 -65L17 -80L36 -62L23 -37L51 -44L61 -68L85 -56L91 -24L74 -4Z","#635957")}
      ${path("M-88 -33L-66 -39L-54 -59L-28 -52L3 -88L27 -104L48 -92L61 -69L85 -56L92 -24L74 -3L-60 0Z","url(#tsEtch)")}
      ${stroke("M-81 -59L-63 -79L-32 -94L-26 -93M-62 -63L-49 -73M-9 -98L2 -102H17M-33 -53L-24 -58L-9 -77M6 -80L20 -88M-53 -27L-33 -34L-26 -43M25 -35L36 -36M50 -78L57 -68",snow,1.7)}
      ${stroke("M-88 -32L-70 -29L-58 -11L-34 -8M-63 -53L-58 -65L-43 -68M-31 -96L-22 -86L-29 -74L-23 -68L-38 -46L-34 -35M52 -82L46 -59L63 -27L76 -21M-3 -14L5 -30L17 -33L9 -37L23 -66M55 -10L74 -13L89 -30",ink,1.5)}
      ${stroke(repeat(30,i=>"M"+(i*5-71)+" "+(-22-i*i*7%23)+"l-3 7"),ink,.8)}
    </g>
    <g id="tsMan">
      ${stroke("M-3 -17L-8 -9L-13 -1H-10M-1 -17L5 -10L3 -1H6",ink,3.6)}
      ${path("M-8 -15L-4 -24Q-1 -32 5 -29L5 -23L3 -21L2 -13Z","currentColor",ink,1.15)}
      ${stroke("M-4 -22L3 -21",wood,2)}
      ${dot(6,-32,3.7,"#ddaa72",wood,1)}
      ${path("M1 -33L2 -37L8 -38L11 -34Z",ink,ink)}
      ${stroke("M1 -26L6 -21L15 -22",ink,4.6)}${stroke("M1 -26L6 -21L15 -22","currentColor",2.7)}
      ${dot(16,-22,1.7,"#efbe7c",wood,.7)}
    </g>
    <g id="tsEscort">
      ${path("M0 -133Q-9 -139 -20 -133L-36 -138L-26 -131L-35 -127Q-12 -124 0 -128Z",rust,wood)}
      ${stroke("M0 -136V-28M-18 -109H18M-31 -87H31M-40 -57H40",wood,2.5)}
      ${stroke("M0 -128L-21 -29M0 -128L21 -29M-31 -86L-17 -31M31 -86L17 -31M-40 -57L-14 -27M40 -57L17 -27M-18 -109L0 -120L18 -109M-31 -87L0 -104L31 -87M-40 -57L0 -83L40 -57",ink,1)}
      ${path("M-16 -108Q0 -103 16 -108L21 -91Q0 -97 -21 -91ZM-27 -86Q0 -81 27 -86L32 -63Q0 -70 -32 -63Z",snow,wood)}
      ${stroke("M-10 -104L-12 -96M9 -105L11 -97M-18 -82L-21 -68M-8 -81L-9 -69M14 -81L17 -69M5 -81L6 -70","#ae885d",1.1)}
      ${path("M-25 -33Q0 -22 25 -33L21 -10L12 0H-12L-21 -10Z",wood,ink,1.5)}
      ${stroke("M-22 -28Q0 -17 22 -28M-21 -17Q0 -9 21 -17M-16 -8Q0 -4 16 -8",gold,2)}
      ${stroke("M-13 -36H13M0 -43V-4M-19 -23L-6 -18M6 -18L19 -23",ink,3)}
      ${dot(0,-33,4,gold,ink)}
    </g>`;
  }

  function winter(){
    const worker=(x,y,s,color)=>`<g color="${color}">${use("tsMan",x,y,s)}</g>`;
    return path("M-5 507Q44 489 106 514T244 502Q278 500 320 519T399 541L366 545L432 557L395 563L438 570L401 581L463 593L420 600L441 608L389 616L456 623L472 660H-5Z","url(#tsSnow)")+
      copies("tsWood",[[43,511,1.41],[287,521,.89],[338,530,.67]])+use("tsTree",35,521,2.7)+
      stroke("M15 536H72M260 522H321M298 527H363M18 604H92M53 611H137M99 617H248M151 602H341M286 612H418M353 621H387","#948462",1.55)+
      path("M34 579L274 579L306 589H59ZM42 553H259L279 558H48Z","#ba7945",wood,1.6)+
      stroke("M64 584H277M84 588H209M53 555H256",wood,1.3)+
      repeat(15,i=>dot(71+i*13.5,574,5.2,"#b57735",ink,1.6)+dot(70+i*13.5,572,2,snow))+
      path("M55 552H260L277 544L265 565L248 569H67Z","#a7512b",ink,1.6)+
      stroke("M61 556H261L270 551M67 563H248",gold,2.1)+use("tsRock",162,553)+
      stroke("M94 550L130 456M224 549L186 449M111 551L154 450",wood,3.3)+
      stroke("M95 550L131 456M225 549L187 449M112 551L155 450",snow,1.1)+
      stroke("M54 566L96 485M68 566L110 485M56 558H72M60 549H77M65 540H82M69 531H86M74 522H91M78 513H96M83 504H101M88 495H106",wood,2.5)+
      worker(135,454,.71,rust)+worker(173,448,.66,pine)+stroke("M145 442L154 422M150 421L159 425M184 434L178 419M173 421L183 418",ink,1.9)+
      stroke("M261 553L366 567M263 561L366 573M270 551L366 555",wood,2)+
      worker(296,566,.93,pine)+worker(342,577,1.01,rust)+
      path("M346 579V550H365V579L371 585H340Z","#b46734",ink,1.8)+
      stroke("M301 542L411 570M309 569L397 540",wood,4.6)+stroke("M301 541L411 569M309 568L397 539",gold,1.3)+
      stroke("M345 560H366M345 564H366M345 568H366M345 572H366",snow,1.8)+
      worker(292,595,1.18,rust)+worker(316,588,1.05,pine)+worker(385,594,1.18,rust)+
      '<g transform="translate(792 0) scale(-1 1)">'+worker(391,566,.94,pine)+'</g>';
  }

  function crossing(){
    return use("tsEscort",475,591,.96)+use("tsEscort",622,591,.96)+
      path("M488 564H609L595 590H501Z","#854427",ink,2)+use("tsRock",548,567,.49)+
      stroke("M492 571H605M497 579H600M505 585H592",gold,2.1)+
      stroke("M506 565L522 536M591 565L571 525M502 574H592",wood,2.1)+
      stroke("M422 590H477M481 592H575M558 594H648M621 588H663M445 600H516M535 602H629M461 607H490M589 609H617",snow,2.4)+
      stroke("M444 595H474M493 597H575M607 600H654M515 606H562M598 615H621M462 611H482",ink,1.3);
  }

  return `<defs>${gradients}${landscape()}${buildings()}${transport()}</defs>`+
    gulf()+port()+winter()+crossing()+
    label(166,391,en?"Gulf of Finland":"芬兰湾",20,"#245565","middle","#d5e8d9");
};

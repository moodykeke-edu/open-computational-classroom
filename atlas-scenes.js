"use strict";

const AtlasScenes = (() => {
  const point = (x,y,zh,en) => ({x,y,name:[zh,en]});
  const road = (from,to,cost,d) => ({from,to,cost,d});
  const cape = () => point(440,557,"好望角外海","Off the Cape");

  function transfer(paths,times) {
    const nodes = "STAB";
    return VoyagesCapacity.edges.map(([a,b],i) =>
      road(nodes.indexOf(a),nodes.indexOf(b),times[i],paths[i]));
  }

  const scenes = {
    lychee() {
      const {places,start,end,network} = Lychee;
      const keys = [start,end,...Object.keys(places).filter(k => k!==start && k!==end)];
      return {
        title:["长安的荔枝","Lychees for Chang’an"],
        brief:["从涪州送荔枝到长安。假设各路畅通，模拟用时已含换马和转运。",
          "Carry lychees from Fuzhou to Chang’an. All roads are open. Times include relays and transfers."],
        unit:["小时","hours"],
        points:keys.map(k => {
          const [zh,en,x,y] = places[k];
          return point(x,y,zh,en);
        }),
        roads:network().edges.map(e => road(keys.indexOf(e.from),keys.indexOf(e.to),e.hours,LycheeMap.line(e)))
      };
    },
    fish() {
      const [west,east] = Voyages.plans.fish;
      const [first,w1,w2,last] = west.legs.map(m => m/15);
      const [,e1,e2] = east.legs.map(m => m/15);
      return {
        title:["法国追潮车","Fish to Paris"],
        brief:["从迪耶普送鲜鱼到巴黎。只算行车时间，不等马。每刻钟为 15 分钟。",
          "Drive fish from Dieppe to Paris. Count driving time only. Each quarter-hour is 15 minutes."],
        unit:["刻钟","quarter-hours"],
        points:[
          point(205,91,"迪耶普","Dieppe"), point(753,558,"巴黎","Paris"),
          point(327,217,"岔口","Fork"), point(328,385,...west.name),
          point(571,268,...east.name), point(580,471,"会合点","Junction")
        ],
        roads:[
          road(0,2,first,"M205 91C225 111 218 147 258 160S286 194 327 217"),
          road(2,3,w1,"M327 217Q290 246 312 289T328 385"),
          road(3,5,w2,"M328 385C385 371 372 446 469 425Q530 428 580 471"),
          road(2,4,e1,"M327 217C433 262 480 207 571 268"),
          road(4,5,e2,"M571 268C592 313 537 335 573 387Q599 414 580 471"),
          road(5,1,last,"M580 471L627 492Q650 518 688 515T753 558")
        ]
      };
    },
    canal() {
      return {
        title:["通州漕粮","Canal grain"],
        brief:["从通州运一批粮到朝阳门。全程不分批，只比模拟用时，暂不考虑运力。",
          "Keep the grain together from Tongzhou to the city gate. Compare travel times and ignore capacity."],
        unit:["小时","hours"],
        points:[
          point(800,428,"通州","Tongzhou"), point(126,231,"朝阳门","City gate"),
          point(506,206,"陆站","Road"), point(392,430,"河埠","Wharf")
        ],
        roads:transfer(CanalRoads,[3,7,8,2,3])
      };
    },
    stone() {
      return {
        title:["俄国雷石","Thunder Stone"],
        brief:["从拉赫塔运整石到圣彼得堡。假设每段都能承重，只比模拟用时。",
          "Move the stone from Lakhta to St Petersburg. Assume every leg can carry it and compare travel times."],
        unit:["天","days"],
        points:[
          point(133,157,"拉赫塔","Lakhta"), point(786,423,"圣彼得堡","St Petersburg"),
          point(410,151,"陆站","Road"), point(360,346,"码头","Pier")
        ],
        roads:transfer(StoneRoads,[5,9,11,6,7])
      };
    },
    ice() {
      return {
        title:["跨洋运冰","Boston ice"],
        brief:["从波士顿运冰到加尔各答，途中两次越过赤道。只算模拟航行天数，暂不计融冰。",
          "Ship ice from Boston to Calcutta, crossing the equator twice. Count sailing days and ignore melting."],
        unit:["天","days"],
        points:[
          point(76,123,"波士顿","Boston"), point(713,229,"加尔各答","Calcutta"),
          point(238,351,"初越赤道","Equator I"), cape(), point(668,351,"再越赤道","Equator II")
        ],
        roads:[
          road(0,2,28,"M76 123C116 159 212 216 238 351"),
          road(2,3,35,"M238 351C252 433 294 562 440 557"),
          road(3,4,39,"M440 557C527 556 621 471 668 351"),
          road(4,1,18,"M668 351Q720 298 713 229")
        ]
      };
    },
    tea() {
      return {
        title:["福州大茶赛","Fuzhou tea"],
        brief:["茶船从福州经巽他海峡驶往伦敦。只算模拟航行天数，不计等候入闸的时间。",
          "Sail from Fuzhou to London via the Sunda Strait. Count sailing days only and leave out lock delays."],
        unit:["天","days"],
        points:[
          point(838,211,"福州","Fuzhou"), point(360,73,"伦敦","London"),
          point(782,391,"巽他海峡","Sunda Strait"), cape(),
          point(285,351,"再越赤道","Equator II"), point(215,156,"北大西洋","N. Atlantic")
        ],
        roads:[
          road(0,2,15,"M838 211C826 257 803 269 794 306Q785 332 788 356L790 378L783 383L780 386L782 391"),
          road(2,3,35,"M782 391C728 418 667 447 611 473Q494 574 440 557"),
          road(3,4,21,"M440 557C365 545 319 434 285 351"),
          road(4,5,16,"M285 351Q238 238 215 156"),
          road(5,1,12,"M215 156Q226 99 336 84L364 78L360 73")
        ]
      };
    }
  };
  const ids = Object.freeze(Object.keys(scenes));
  function check(id) {
    if (!ids.includes(id)) throw new RangeError("Invalid atlas scene");
  }
  function get(id) {
    check(id);
    return {id,...scenes[id]()};
  }
  function paint(svg,id,en) {
    check(id);
    if (id==="lychee") {
      LycheeMap.mount(svg,(zh,english) => en ? english : zh);
      svg.querySelector("#physical").style.display="none";
      svg.querySelector("#rainfall").style.display="none";
      return;
    }
    svg.innerHTML = id==="fish" ? VoyagesCoast(en) :
      id==="canal" ? VoyagesCanal(en) : id==="stone" ? VoyagesStone(en) : VoyagesSea(en,id==="ice");
  }
  return {ids,get,paint};
})();

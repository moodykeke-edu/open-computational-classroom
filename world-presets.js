"use strict";
const rainPresets={
  knots:{base:"primer",options:{source:-1,rain:2,duration:0,route:"split",wear:false},view:"head",steps:0,
    network:{sites:[2,13,24,35,41],preferred:[],blocked:[],slope:0,water:0,plants:0,bridge:0},mode:"graph",index:4},
  strait:{base:"terraces",map:{seed:32,density:42,sea:44},options:{source:-1,rain:2,duration:0,route:"split",wear:false},view:"delta",steps:10,
    plants:{source:-1,spread:85,shade:12,competition:false},display:"forest",season:"summer",
    network:{sites:[25,65,117,120,189],preferred:[],blocked:[],slope:1,water:1,plants:1,bridge:0},mode:"plan"},
  beacons:{base:"harbor",map:{seed:66,density:42,sea:40},options:{source:-1,rain:2,duration:0,route:"split",wear:false},view:"delta",steps:10,
    plants:{source:-1,spread:85,shade:12,competition:false},display:"forest",season:"autumn",
    network:{sites:[36,103,112,136,203],preferred:[],blocked:[],slope:1,water:1,plants:1,bridge:12},mode:"atlas"},
  slate:{base:"primer",map:{size:11,pins:Array.from({length:121},(_,id)=>({id,level:1,tile:1}))},
    options:{source:-1,rain:1,duration:0,route:"split",wear:false},view:"head",steps:0,
    network:{sites:[],preferred:[],blocked:[],slope:0,water:0,plants:0,bridge:0},mode:"plan",brush:"sites",
    rules:{sites:"x % 4 = 1 && y % 4 = 1",preferred:"x = y",blocked:""}},
  hops:{base:"primer",options:{source:-1,rain:2,duration:0,route:"split",wear:false},view:"head",steps:0,
    route:{start:21,goal:34,roads:false,slope:true,water:false,plants:false},method:"bfs"},
  ford:{base:"terraces",options:{source:-1,rain:2,duration:18,route:"split",wear:false},view:"stream",steps:18,
    route:{start:33,goal:192,roads:false,slope:false,water:true,plants:false},method:"dijkstra"},
  trail:{base:"harbor",map:{seed:94,density:15,sea:30},options:{source:-1,rain:2,duration:0,route:"split",wear:false},view:"delta",steps:12,
    plants:{source:-1,spread:90,shade:8,competition:false},display:"forest",season:"autumn",
    route:{start:120,goal:119,roads:false,slope:true,water:true,plants:true},method:"astar",atlas:true},
  seedling:{base:"primer",options:{source:-1,rain:2,duration:0,route:"split",wear:true},view:"head",steps:0,
    plants:{source:38,spread:85,shade:12,competition:true},display:"growth",pick:37},
  meadow:{base:"terraces",options:{source:-1,rain:2,duration:18,route:"split",wear:false},view:"stream",steps:24,
    plants:{source:-1,spread:85,shade:12,competition:true},display:"fitness"},
  woodland:{base:"harbor",map:{seed:94,density:15,sea:30},options:{source:-1,rain:2,duration:0,route:"split",wear:false},view:"delta",steps:12,
    plants:{source:-1,spread:90,shade:8,competition:false},display:"forest",season:"autumn"},
  river:{base:"primer",options:{source:24,rain:12,duration:16,route:"split",wear:true},view:"head",steps:0},
  basin:{base:"terraces",options:{source:-1,rain:3,duration:12,route:"split",wear:true},view:"stream",steps:16},
  estuary:{base:"harbor",options:{source:112,rain:15,duration:64,route:"split",wear:true},view:"delta",steps:48}
};
rainPresets.courtyard={...rainPresets.slate,brush:"look",network:{...rainPresets.slate.network,sites:[60]},
  town:{depth:4,floors:3,water:6,trees:true}};
rainPresets.hilltown={...rainPresets.strait,map:{seed:39,density:30,sea:28},mode:"atlas",
  network:{...rainPresets.strait.network,sites:[32,41,111,179,214],bridge:12},
  town:{depth:3,floors:3,water:6,trees:true}};
rainPresets.tideway={...rainPresets.beacons,map:{seed:41,density:30,sea:28},
  network:{...rainPresets.beacons.network,sites:[6,45,102,136,220]},
  town:{depth:3,floors:3,water:6,trees:true}};
rainPresets.doorstep={...rainPresets.courtyard,residents:{budget:10,capacity:16,policy:"near",other:"compact",round:5}};
rainPresets.switchback={...rainPresets.hilltown,residents:{budget:8,capacity:7,policy:"compact",other:"random",round:6}};
rainPresets.inlet={...rainPresets.tideway,residents:{budget:12,capacity:6,policy:"near",other:"formula",formula:"2*n - y - x",round:7}};
rainPresets.artery={...rainPresets.courtyard,pick:71,
  residents:{budget:10,capacity:16,policy:"near",other:"near",adaptive:{rain:false,rule:"0"},roadB:"(n>=2)*x",round:5}};
rainPresets.recede={...rainPresets.courtyard,pick:38,options:{source:60,rain:8,duration:2,route:"split",wear:false},
  town:{depth:2,floors:3,water:5,trees:true},
  residents:{demand:[12],budget:50,capacity:3,policy:"near",other:"near",adaptive:{rain:true,rule:"0"},roadB:"(n>=2)*x",round:3}};
rainPresets.cascade={...rainPresets.hilltown,pick:110,
  residents:{budget:10,capacity:3,policy:"near",other:"near",adaptive:{rain:true,rule:"0"},roadB:"(n>=2)*x",round:6}};
rainPresets.causeway={...rainPresets.tideway,pick:187,
  residents:{budget:10,capacity:1,policy:"near",other:"near",adaptive:{rain:true,rule:"(n>=2)*x"},roadB:"x - y/2",round:7}};
const grading=(edits=[],lift=0,detour=false)=>({edits,lift,detour});
const fieldTrial=(base,worksB,round,rule="0",engineering=grading())=>({
  ...base,adaptive:{rain:true,rule,engineering},roadB:rule,worksB,round
});
rainPresets.levee={...rainPresets.recede,pick:60,
  residents:fieldTrial(rainPresets.recede.residents,grading([[60,6]]),3)};
rainPresets.ditch={...rainPresets.recede,pick:49,
  residents:fieldTrial(rainPresets.recede.residents,grading([[49,-8]]),3)};
rainPresets.embank={...rainPresets.recede,pick:49,mode:"atlas",
  options:{...rainPresets.recede.options,source:49,duration:4},town:{...rainPresets.recede.town,water:8},
  residents:fieldTrial(rainPresets.recede.residents,grading([],8,true),5,"x",grading([],0,true))};
rainPresets.ridge={...rainPresets.hilltown,pick:69,
  residents:fieldTrial({demand:[30],budget:14,capacity:5,policy:"near",other:"near"},grading([],12),6,"x")};
rainPresets.refuge={...rainPresets.tideway,pick:109,
  residents:fieldTrial({budget:10,capacity:3,policy:"near",other:"near"},grading([],0,true),6)};
const spareTrial=(capacity,budget,round,demand,rule="0")=>fieldTrial(
  {capacity,budget,...demand&&{demand},policy:"near",other:"near"},{...grading([],0,true),spare:true},round,rule,grading([],0,true));
rainPresets.crossing={...rainPresets.courtyard,pick:4,
  map:{size:7,pins:rainPresets.slate.map.pins.slice(0,49)},network:{...rainPresets.slate.network,sites:[10,38]},
  options:{source:12,rain:16,duration:1,route:"split",wear:false},town:{depth:3,floors:3,water:5,trees:true},
  residents:spareTrial(1,50,1,[30])};
rainPresets.junction={...rainPresets.courtyard,pick:70,residents:spareTrial(3,10,6,[30],"x")};
rainPresets.terrace={...rainPresets.hilltown,pick:69,residents:spareTrial(2,50,4,[30])};
rainPresets.lagoon={...rainPresets.tideway,pick:171,residents:spareTrial(2,10,7,[30])};
rainPresets.queue={...rainPresets.courtyard,pick:50,residents:spareTrial(6,10,5,null,"x")};
const inks={
  traffic:["#447da5","#54d5bd","#ffde87"],pressure:["#57ccb4","#f5d989","#fa775d"],migration:["#ff926f","#a9b9cc","#57e8cd"]
};
for(const [id,base,mode,priority] of [["portfolio","terrace","pressure","-x"],["lights","lagoon","traffic","2*n - x"],["drift","queue","migration","x - n"]]){
  const p=rainPresets[base],r=p.residents;
  const strategy=WorldTrial.defaultRule(base==="queue"?121:225,"3*x + y",priority);
  rainPresets[id]={...p,mode:"atlas",art:{mode,colors:inks[mode],curve:"x"},
    residents:{...r,adaptive:{...r.adaptive,engineering:r.worksB},worksB:{...r.worksB,strategy}}};
}
rainPresets.portfolio.pick=169;
rainPresets.drift.options={...rainPresets.drift.options,duration:1};
const presetMap=p=>({...World.preset(p.base),...p.map});
const waterLegend={
  head:["数字为水头 · 黄箭头为本步流向","Water head · Gold arrows show this step"],
  stream:["青色表示水深 · 白箭头为本步流向","Teal shows depth · White arrows show this step"],
  change:["− 赭色冲刷　+ 金色淤积　灰蓝未变","− Ochre erosion　+ Gold deposition　Blue-gray unchanged"],
  delta:["主河道宽度随累计过水量变化 · 沙色表示悬沙","Channel width shows cumulative flow · Sand tones show sediment"]
};
const netWeights=["slope","water","plants","bridge"];
const policies={
  near:["就近","Nearest"],compact:["利用现房","Reuse"],random:["随机次序","Shuffle"],formula:["自定义","Custom"]
};

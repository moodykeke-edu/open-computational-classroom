"use strict";

function createUniverseArena(){
  /** @typedef {"coral"|"atmosphere"|"nebula"|"planet"|"swarm"|"gravity"|"custom"} ModelId */
  /** @typedef {"grid"|"icosphere"|"voxel"} Topology */
  /** @typedef {"torus"|"clamp"} Boundary */
  /** @typedef {{name:string,label:[string,string],min:number,max:number,clamped:boolean}} ChannelSpec */
  /** @typedef {{x:Float32Array,y:Float32Array,vx:Float32Array,vy:Float32Array,heading:Float32Array,energy:Float32Array}} Agents */
  /** @typedef {{tick:number,topology:Topology,size:number,count:number,channels:Float32Array[],agents:Agents|null,agentCounts:Uint16Array|null}} State */
  /** @typedef {{model:ModelId,topology:Topology,size:number,seed:number,boundary:Boundary,agentCount:number,params:Record<string,number>,rules:Record<string,string>}} Recipe */
  /** @typedef {{code:string,label:[string,string],amount:number}} Term */

  const variables=["x","y","t","u","v","w","s","nu","nv","nw","lapU","lapV","wx","wy","feed","kill","rate","env","n"];
  const waveReferenceRate=.42;
  const models={
    coral:{
      name:["反应扩散 · 珊瑚斑纹","Reaction-diffusion · Coral"],
      question:["两点浓度差如何自己长出斑纹？","How do two local concentrations grow patterns?"],
      prompt:["A 用常规补给（feed 0.037），B 提高补给或改写消耗率。可切换到均匀二十面体球面观察无极点畸变的球面斑纹。","A uses feed 0.037; raise feed or kill in B. Switch to geodesic icosphere to grow pole-free patterns on a 3D sphere."],
      channels:[
        {name:"u",label:["基质 U","Substrate U"],min:0,max:1,clamped:true},
        {name:"v",label:["形态 V","Morphogen V"],min:0,max:1,clamped:true},
        {name:"w",label:["催化 W","Catalyst W"],min:0,max:1,clamped:true},
        {name:"s",label:["障碍 S","Barrier S"],min:0,max:1,clamped:true}
      ],
      params:{feed:.037,kill:.060,rate:1.0},
      altParams:{feed:.055,kill:.062,rate:1.0},
      paramMeta:{
        feed:["补给率 F","Feed rate F",.01,.09,.001],
        kill:["衰减率 K","Kill rate K",.03,.075,.001],
        rate:["步长倍率","Step scale",.2,1.2,.05]
      },
      defaultView:1,
      allowSphere:true
    },
    planet:{
      name:["球面行星 · 测地气候与生境","Geodesic planet · Climate & biome"],
      question:["在无极点畸变的均匀球面上，海陆与日照如何塑造气候与生态带？","How do land, ocean, and insolation shape climate bands on a uniform geodesic sphere?"],
      prompt:["采用细分正二十面体（仅 12 个五边形与全六边形胞腔，严格守恒扩散）。拖拽旋转星球，用画笔抬升山脉（通道 S）观察雨影与植被迁移。","Runs on a geodesic icosphere (12 pentagons + hexagons, flux-conserving diffusion). Drag to rotate, or paint elevation (S) to reshape rain shadows and biomes."],
      channels:[
        {name:"u",label:["云量与降水 U","Clouds & rain U"],min:0,max:1,clamped:true},
        {name:"v",label:["地表温度 V","Temperature V"],min:0,max:1,clamped:true},
        {name:"w",label:["植被生境 W","Vegetation W"],min:0,max:1,clamped:true},
        {name:"s",label:["地形海拔 S","Elevation S"],min:0,max:1,clamped:true}
      ],
      params:{feed:.86,kill:.09,rate:.85},
      altParams:{feed:1.02,kill:.06,rate:.85},
      paramMeta:{
        feed:["太阳辐射","Insolation",.45,1.25,.02],
        kill:["降水耗散","Rainfall loss",.02,.25,.01],
        rate:["大气环流","Circulation",.1,1.4,.05]
      },
      defaultView:2,
      defaultTopology:"icosphere",
      allowSphere:true
    },
    swarm:{
      name:["生命集群 · 信息素脉络涌现","Emergent swarm · Trail network"],
      question:["上千只仅靠局部嗅觉的个体，怎样共同织出全局交通网？","How do hundreds of local-sensing agents weave a global transport web?"],
      prompt:["512–2048 只个体沿左/中/右三向采样信息素与营养场，吸取养分并回写轨迹（空间分桶 O(M) 双向耦合）。试着画障碍墙 S 观察集群自动绕路。","512–2048 agents sense pheromones and food ahead, feed, and deposit trails back into the field (O(M) spatial binning). Paint barriers (S) to watch routes self-heal."],
      channels:[
        {name:"u",label:["信息素脉络 U","Pheromone U"],min:0,max:1,clamped:true},
        {name:"v",label:["营养斑块 V","Nutrients V"],min:0,max:1,clamped:true},
        {name:"w",label:["个体密度 W","Agent density W"],min:0,max:1,clamped:true},
        {name:"s",label:["地形障碍 S","Obstacle S"],min:0,max:1,clamped:true}
      ],
      params:{feed:.28,kill:.055,rate:.95},
      altParams:{feed:.46,kill:.032,rate:1.15},
      paramMeta:{
        feed:["分泌强度","Deposit",.05,.7,.01],
        kill:["挥发速率","Evaporation",.01,.18,.005],
        rate:["游走步速","Agent speed",.3,1.8,.05]
      },
      defaultView:0,
      allowSphere:true,
      allowVoxel:true
    },
    atmosphere:{
      name:["二维风场 · 涡旋与浮标","Vector winds · Vortices & agents"],
      question:["矢量风场怎样卷起热团并带动个体？","How does a vector wind field advect plumes and agents?"],
      prompt:["u 为水汽云团，v 为地表热源，(wx, wy) 是随热力梯度演化的局部风场；自主浮标沿风漂移并释放示踪剂（支持二维网格、测地闭球面与三维体素）。","u is moisture, v is heat, and (wx, wy) is a local wind field; autonomous buoys ride the flow and deposit tracers (coupled on 2D grid, geodesic sphere & 3D voxel)."],
      channels:[
        {name:"u",label:["水汽云团 U","Moisture U"],min:0,max:1,clamped:true},
        {name:"v",label:["热力场 V","Thermal V"],min:0,max:1,clamped:true},
        {name:"w",label:["东西风 Wx","Wind Wx"],min:-1,max:1,clamped:true},
        {name:"s",label:["南北风 Wy","Wind Wy"],min:-1,max:1,clamped:true}
      ],
      params:{feed:.35,kill:.04,rate:.65},
      altParams:{feed:.75,kill:.04,rate:.65},
      paramMeta:{
        feed:["旋度驱动","Vorticity drive",0,1,.02],
        kill:["黏性阻尼","Viscosity",.005,.2,.005],
        rate:["平流速率","Advection",.1,1,.05]
      },
      defaultView:0,
      allowSphere:true,
      allowVoxel:true
    },
    nebula:{
      name:["波动干涉 · 有符号波场","Wave interference · Signed field"],
      question:["波幅允许取负值时，两列波相遇会发生什么？","What happens when two waves with signed amplitudes meet?"],
      prompt:["U 为有符号波幅，V 为波幅变化量，W 为介质阻滞，S 以 U²+V² 衡量波动强弱。耦合增益取 "+waveReferenceRate+" 时使用基准波速。切到球面，只调增益，比较波峰到达对跖点的时刻。","U is signed amplitude, V its change, W medium resistance, and S a measure of activity based on U²+V². A gain of "+waveReferenceRate+" uses the reference speed. On the sphere, vary only the gain and compare when the crest reaches the antipode."],
      channels:[
        {name:"u",label:["波幅 U","Amplitude U"],min:-1,max:1,clamped:true},
        {name:"v",label:["波幅变化量 V","Amplitude change V"],min:-1,max:1,clamped:true},
        {name:"w",label:["介质阻滞 W","Medium W"],min:0,max:1,clamped:true},
        {name:"s",label:["波动强度 S","Wave intensity S"],min:0,max:1,clamped:true}
      ],
      params:{feed:.22,kill:.008,rate:waveReferenceRate},
      altParams:{feed:.22,kill:.045,rate:waveReferenceRate},
      paramMeta:{
        feed:["基准波速平方 c²","Reference speed c²",.05,.45,.01],
        kill:["耗散阻尼","Damping",0,.1,.002],
        rate:["耦合增益","Coupling",.1,1,.01]
      },
      defaultView:0,
      allowSphere:true
    },
    gravity:{
      name:["星系引力 · 势场与轨道星尘","Galactic gravity · Potential & stars"],
      question:["网格引力势怎样把散落星尘卷成旋臂与双星潮汐桥？","How does a Particle-Mesh potential sculpt orbital dust into spiral arms and tidal bridges?"],
      prompt:["采用 Particle-Mesh 泊松松弛（O(M+N²)）求解引力势 U，512–2,048 颗星尘沿势梯度公转并反写质量密度 V 与星云尾迹 S。A 为单星盘，B 提高引力耦合（≥0.65）即激活双星引力井。","Solves gravitational potential U via O(M+N²) Particle-Mesh relaxation as 512–2,048 stars orbit and deposit mass V and nebula trails S. A is a single core; B raises coupling (≥0.65) to form a binary star tidal bridge."],
      channels:[
        {name:"u",label:["引力势深 U","Gravity well U"],min:0,max:1,clamped:true},
        {name:"v",label:["质量密度 V","Mass density V"],min:0,max:1,clamped:true},
        {name:"w",label:["潮汐梯度 W","Tidal field W"],min:0,max:1,clamped:true},
        {name:"s",label:["星云辉光 S","Nebula trail S"],min:0,max:1,clamped:true}
      ],
      params:{feed:.48,kill:.048,rate:.9},
      altParams:{feed:.84,kill:.032,rate:1.08},
      paramMeta:{
        feed:["引力耦合 G","Gravity G",.15,1.2,.02],
        kill:["辉光衰减","Trail fade",.01,.15,.004],
        rate:["轨道速率","Orbit rate",.3,1.6,.05]
      },
      defaultView:3,
      allowSphere:true,
      allowVoxel:true
    },
    custom:{
      name:["自由公式 · 双后端实验","Custom formula · Dual backend"],
      question:["同一条公式，在 CPU 精确核验与 GPU 实时着色器中表现一致吗？","Does one formula agree across exact CPU verification and real-time GPU shaders?"],
      prompt:["编辑 U 或 V 的演化表达式，可在平面走 GPU 着色器全速推演，也可切到均匀二十面体球面检验测地扩散与单胞收支。","Edit update formulas for U or V. Run full speed on GPU shaders on grids, or switch to geodesic icosphere for curved-space evolution."],
      channels:[
        {name:"u",label:["场 U","Field U"],min:0,max:1,clamped:true},
        {name:"v",label:["场 V","Field V"],min:0,max:1,clamped:true},
        {name:"w",label:["环境 W","Env W"],min:0,max:1,clamped:true},
        {name:"s",label:["掩膜 S","Mask S"],min:0,max:1,clamped:true}
      ],
      params:{feed:.18,kill:.05,rate:.5},
      altParams:{feed:.32,kill:.05,rate:.5},
      paramMeta:{
        feed:["参数 feed","Param feed",0,1,.01],
        kill:["参数 kill","Param kill",0,1,.01],
        rate:["参数 rate","Param rate",0,1,.01]
      },
      defaultView:0,
      allowSphere:true
    }
  };

  /** @param {number} v @param {number} lo @param {number} hi */
  const clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v;
  /** @param {number} seed */
  function prng(seed){
    let s=seed>>>0;
    return ()=>{
      s=(s+0x6D2B79F5)>>>0;
      let t=Math.imul(s^(s>>>15),s|1);
      t^=t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Keep compiled expressions only for the lifetime of their rule pair.
  const compiledRules=new WeakMap();
  function rulePair(rules){
    let pair=compiledRules.get(rules);
    if(!pair||pair.u!==rules.u||pair.v!==rules.v){
      const {u,v}=rules;
      pair={u,v,fnU:u?occCoordinates.field(u,variables):null,fnV:v?occCoordinates.field(v,variables):null};
      compiledRules.set(rules,pair);
    }
    return pair;
  }
  /** @param {unknown} value @returns {Recipe} */
  function validateRecipe(value){
    if(!value||typeof value!=="object"||Array.isArray(value))throw new TypeError("Recipe");
    const r=/** @type {Record<string,unknown>} */(value);
    const model=/** @type {ModelId} */(r.model);
    if(!Object.hasOwn(models,model))throw new RangeError("Model");
    const spec=models[model];
    const topology=/** @type {Topology} */(r.topology===undefined?(spec.defaultTopology||"grid"):r.topology);
    if(topology!=="grid"&&topology!=="icosphere"&&topology!=="voxel")throw new RangeError("Topology");
    if(topology==="icosphere"&&!spec.allowSphere)throw new RangeError(topology+" unsupported for "+model);
    if(topology==="voxel"&&(!spec.allowSphere||spec.allowVoxel===false))throw new RangeError(topology+" unsupported for "+model);
    const size=Number(r.size),seed=Number(r.seed);
    if(!Number.isInteger(seed)||seed<0||seed>999999)throw new RangeError("Seed");
    if(topology==="grid"){
      if(!Number.isInteger(size)||size<16||size>256)throw new RangeError("Grid");
    }else if(topology==="voxel"){
      if(!Number.isInteger(size)||size<8||size>24)throw new RangeError("Voxel dim 8..24");
    }else{
      if(!Number.isInteger(size)||size<1||size>4)throw new RangeError("Icosphere level");
    }
    const boundary=r.boundary==="clamp"?"clamp":"torus";
    if(r.boundary!=="torus"&&r.boundary!=="clamp")throw new RangeError("Boundary");
    const defaultAgents=(model==="swarm"||model==="gravity")?512:model==="atmosphere"?64:0;
    const agentCount=r.agentCount===undefined?defaultAgents:Number(r.agentCount);
    if(!Number.isInteger(agentCount)||agentCount<(defaultAgents?1:0)||agentCount>2048)throw new RangeError("AgentCount");
    const params={};
    const rawParams=/** @type {Record<string,unknown>} */(r.params);
    if(!rawParams||typeof rawParams!=="object")throw new TypeError("Params");
    for(const [k,[,,lo,hi]] of Object.entries(spec.paramMeta)){
      const num=Number(rawParams[k]);
      if(!Number.isFinite(num)||num<lo||num>hi)throw new RangeError("Param "+k);
      params[k]=num;
    }
    /** @type {Record<string,string>} */
    const rules={};
    const rawRules=/** @type {Record<string,unknown>} */(r.rules||{});
    if(typeof rawRules!=="object"||Array.isArray(rawRules))throw new TypeError("Rules");
    for(const [k,src] of Object.entries(rawRules)){
      if(!["u","v"].includes(k)||typeof src!=="string"||!src.trim())throw new TypeError("Rule "+k);
      rules[k]=src;
    }
    rulePair(rules);
    return {model,topology,size,seed,boundary:topology==="icosphere"?"torus":boundary,agentCount,params,rules};
  }
  /** @param {ModelId} model @param {number} [size] @param {number} [seed] @param {boolean} [alt] @param {Topology} [topology] @param {number} [agentCount] @returns {Recipe} */
  function defaultRecipe(model,size,seed=42,alt=false,topology,agentCount){
    const spec=models[model];
    const topo=topology||(spec.defaultTopology||"grid");
    const resolvedSize=topo==="icosphere"
      ?(Number.isInteger(size)&&size>=1&&size<=4?size:3)
      :topo==="voxel"
      ?(Number.isInteger(size)&&size>=8&&size<=24?size:16)
      :(Number.isInteger(size)&&size>=16&&size<=256?size:64);
    const rules=model==="custom"?{
      u:"u + feed * (nu - u) + 0.04 * (w - v) - kill * u * s",
      v:"v + 0.14 * (nv - v) + rate * 0.06 * u * (1 - v)"
    }:{};
    const agents=agentCount!==undefined?agentCount:((model==="swarm"||model==="gravity")?512:model==="atmosphere"?64:0);
    return validateRecipe({
      model,topology:topo,size:resolvedSize,seed,boundary:"torus",agentCount:agents,
      params:{...(alt?spec.altParams:spec.params)},
      rules
    });
  }

  /** @param {Recipe} recipe @returns {State} */
  function start(recipe){
    const valid=validateRecipe(recipe);
    const {model,topology,size,seed,agentCount:count}=valid;
    const rand=prng(seed);
    if(topology==="icosphere"){
      const mesh=UniverseSpace.icosphere(size);
      const n=mesh.count;
      const u=new Float32Array(n),v=new Float32Array(n),w=new Float32Array(n),s=new Float32Array(n);
      let agents=null,agentCounts=null;
      if(model==="planet"){
        const p1=rand()*6.28,p2=rand()*6.28,p3=rand()*6.28;
        for(let i=0;i<n;i++){
          const px=mesh.x[i],py=mesh.y[i],pz=mesh.z[i],la=mesh.lat[i];
          const cont=.48+.24*Math.sin(px*2.6+p1)*Math.cos(pz*2.4+p2)
            +.16*Math.sin((py*3.1-px*1.9)+p3)+.11*Math.cos((px+py+pz)*4.2+p1);
          const elev=clamp(cont,0,1);
          const temp=clamp(.82*Math.pow(Math.max(0,Math.cos(la)),1.15)-.18*Math.max(0,elev-.45),0,1);
          const cloud=clamp(.22+.38*(elev<.45?1:.35)*Math.cos(la*1.3)+.12*Math.sin(mesh.lon[i]*3+p2),0,1);
          const veg=elev>=.45?clamp((1-2.8*(temp-.52)**2)*cloud*1.2,0,1):0;
          u[i]=cloud;v[i]=temp;w[i]=veg;s[i]=elev;
        }
      }else if(model==="coral"){
        u.fill(1);
        const seeds=[0,Math.floor(n*.16),Math.floor(n*.33),Math.floor(n*.5),Math.floor(n*.67),Math.floor(n*.83)];
        for(let i=0;i<n;i++)w[i]=.45+.35*mesh.x[i]*mesh.z[i];
        for(const sid of seeds){
          for(const id of UniverseSpace.neighborhood(mesh,sid%n,size>=3?2:1)){
            u[id]=.42+.04*(rand()-.5);v[id]=.46+.04*(rand()-.5);
          }
        }
      }else if(model==="nebula"){
        for(let i=0;i<n;i++){
          const d1=Math.hypot(mesh.x[i]-.7,mesh.y[i]-.5,mesh.z[i]-.5);
          const d2=Math.hypot(mesh.x[i]+.7,mesh.y[i]+.4,mesh.z[i]-.5);
          u[i]=clamp(.95*Math.exp(-10*d1*d1)-.85*Math.exp(-10*d2*d2),-1,1);
          v[i]=0;
          w[i]=clamp(.25+.55*Math.exp(-4*(mesh.y[i]*mesh.y[i])),0,1);
          s[i]=clamp(u[i]*u[i],0,1);
        }
      }else if(model==="swarm"){
        const foodCenters=[[1,0,0],[-1,0,0],[0,.85,.52],[0,-.85,-.52],[.55,.55,-.63]];
        for(let i=0;i<n;i++){
          const px=mesh.x[i],py=mesh.y[i],pz=mesh.z[i];
          let food=0;
          for(const [fx,fy,fz] of foodCenters){
            const d2=(px-fx)**2+(py-fy)**2+(pz-fz)**2;
            food+=Math.exp(-9*d2);
          }
          v[i]=clamp(.08+.82*food,0,1);
          // Subtle continental barrier band near equator to spark detours
          s[i]=(Math.abs(py)<.14&&Math.abs(px)<.45&&pz>.5)?.92:0;
          u[i]=.06*rand();
        }
        agents={
          x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),
          vx:new Float32Array(count),vy:new Float32Array(count),vz:new Float32Array(count),
          heading:new Float32Array(count),energy:new Float32Array(count),
          cellId:new Int32Array(count)
        };
        agentCounts=new Uint16Array(n);
        for(let k=0;k<count;k++){
          const z0=2*rand()-1,phi=rand()*Math.PI*2,rad=Math.sqrt(Math.max(0,1-z0*z0));
          const px=rad*Math.cos(phi),py=z0,pz=rad*Math.sin(phi);
          const [tx,ty,tz]=UniverseSpace.projectTangent(px,py,pz,rand()-.5,rand()-.5,rand()-.5);
          const tm=Math.hypot(tx,ty,tz)||1;
          agents.x[k]=px;agents.y[k]=py;agents.z[k]=pz;
          agents.vx[k]=tx/tm;agents.vy[k]=ty/tm;agents.vz[k]=tz/tm;
          agents.heading[k]=Math.atan2(tz,tx);agents.energy[k]=.55+.45*rand();
          const ci=UniverseSpace.nearestCell(mesh,-1,px,py,pz);
          agents.cellId[k]=ci;agentCounts[ci]++;
        }
        for(let i=0;i<n;i++)w[i]=clamp(agentCounts[i]/4,0,1);
      }else if(model==="gravity"){
        const binary=valid.params.feed>=.65;
        for(let i=0;i<n;i++){
          const px=mesh.x[i],py=mesh.y[i],pz=mesh.z[i];
          const d1=(px-(binary?.42:0))**2+py*py+(pz-(binary?.907:1))**2;
          const d2=binary?(px+.42)**2+py*py+(pz-.907)**2:9;
          v[i]=clamp(binary?.72*Math.exp(-10*d1)+.72*Math.exp(-10*d2):.95*Math.exp(-8*d1),0,1);
          u[i]=v[i]*.7;w[i]=.2*Math.exp(-4*py*py);s[i]=0;
        }
        agents={
          x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),
          vx:new Float32Array(count),vy:new Float32Array(count),vz:new Float32Array(count),
          heading:new Float32Array(count),energy:new Float32Array(count),
          cellId:new Int32Array(count)
        };
        agentCounts=new Uint16Array(n);
        for(let k=0;k<count;k++){
          const phi=rand()*Math.PI*2;
          const lat=(rand()-.5)*.9;
          const cp=Math.cos(lat);
          const px=cp*Math.cos(phi),py=Math.sin(lat),pz=cp*Math.sin(phi);
          // Tangential orbital velocity along equatorial ring (p x northPole)
          const [tx,ty,tz]=UniverseSpace.projectTangent(px,py,pz,-pz,0,px);
          const tm=Math.hypot(tx,ty,tz)||1;
          const spd=.65+.35*rand();
          agents.x[k]=px;agents.y[k]=py;agents.z[k]=pz;
          agents.vx[k]=tx/tm*spd;agents.vy[k]=ty/tm*spd;agents.vz[k]=tz/tm*spd;
          agents.heading[k]=phi;agents.energy[k]=.45+.55*rand();
          const ci=UniverseSpace.nearestCell(mesh,-1,px,py,pz);
          agents.cellId[k]=ci;agentCounts[ci]++;
          s[ci]=clamp(s[ci]+.06,0,1);
        }
      }else if(model==="atmosphere"){
        for(let i=0;i<n;i++){
          const px=mesh.x[i],py=mesh.y[i],pz=mesh.z[i],la=mesh.lat[i];
          const p1=Math.exp(-8*((px-.72)**2+(py-.22)**2+(pz-.65)**2));
          const p2=Math.exp(-8*((px+.62)**2+(py+.35)**2+(pz-.70)**2));
          u[i]=clamp(.12+.8*p1+.62*p2,0,1);
          v[i]=clamp(.5+.45*Math.cos(la*2),0,1);
          w[i]=clamp(-Math.sin(la*3)*.8,-1,1);
          s[i]=clamp(.35*Math.sin(mesh.lon[i]*2),-1,1);
        }
        agents={
          x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),
          vx:new Float32Array(count),vy:new Float32Array(count),vz:new Float32Array(count),
          heading:new Float32Array(count),energy:new Float32Array(count),
          cellId:new Int32Array(count)
        };
        agentCounts=new Uint16Array(n);
        for(let k=0;k<count;k++){
          const z0=2*rand()-1,phi=rand()*Math.PI*2,rad=Math.sqrt(Math.max(0,1-z0*z0));
          const px=rad*Math.cos(phi),py=z0,pz=rad*Math.sin(phi);
          const [tx,ty,tz]=UniverseSpace.projectTangent(px,py,pz,-pz,0,px);
          const tm=Math.hypot(tx,ty,tz)||1;
          agents.x[k]=px;agents.y[k]=py;agents.z[k]=pz;
          agents.vx[k]=tx/tm*.5;agents.vy[k]=ty/tm*.5;agents.vz[k]=tz/tm*.5;
          agents.heading[k]=phi;agents.energy[k]=.6+.4*rand();
          const ci=UniverseSpace.nearestCell(mesh,-1,px,py,pz);
          agents.cellId[k]=ci;agentCounts[ci]++;
        }
      }else{
        for(let i=0;i<n;i++){
          u[i]=clamp(.38+.32*Math.sin(mesh.lon[i]*2+seed)+.2*Math.cos(mesh.lat[i]*3),0,1);
          v[i]=clamp(.25+.45*Math.exp(-3*(mesh.y[i]*mesh.y[i])),0,1);
          w[i]=clamp(.5+.35*mesh.x[i],0,1);
          s[i]=clamp(.2+.2*rand(),0,1);
        }
      }
      return {tick:0,topology:"icosphere",size,count:n,channels:[u,v,w,s],agents,agentCounts};
    }

    if(topology==="voxel"){
      const D=size,n=D*D*D;
      const u=new Float32Array(n),v=new Float32Array(n),w=new Float32Array(n),s=new Float32Array(n);
      let agents=null,agentCounts=null;
      if(model==="coral"){
        u.fill(1);
        const centers=[[.5,.5,.5],[.3,.35,.45],[.7,.65,.55],[.38,.68,.35],[.64,.34,.66]];
        const rad=Math.max(1.8,D*.14);
        for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
          const i=(z*D+y)*D+x;
          w[i]=.5+.35*Math.sin(x/D*Math.PI*2)*Math.cos(z/D*Math.PI*2);
          for(const [cx,cy,cz] of centers){
            if(Math.hypot(x-cx*D,y-cy*D,z-cz*D)<=rad){
              u[i]=.42+.04*(rand()-.5);
              v[i]=.48+.04*(rand()-.5);
            }
          }
        }
      }else if(model==="nebula"){
        for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
          const i=(z*D+y)*D+x,nx=x/D,ny=y/D,nz=z/D;
          const d1=(nx-.35)**2+(ny-.5)**2+(nz-.5)**2;
          const d2=(nx-.65)**2+(ny-.5)**2+(nz-.5)**2;
          u[i]=clamp(.95*Math.exp(-52*d1)-.85*Math.exp(-52*d2),-1,1);
          v[i]=0;
          w[i]=clamp(.25+.45*Math.exp(-18*((nx-.5)**2+(ny-.32)**2+(nz-.5)**2)),0,1);
          s[i]=clamp(u[i]*u[i],0,1);
        }
      }else if(model==="planet"){
        const p1=rand()*6.28,p2=rand()*6.28;
        for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
          const i=(z*D+y)*D+x,nx=x/D,ny=y/D,nz=z/D,la=(.5-ny)*Math.PI;
          const elev=clamp(.48+.26*Math.sin(nx*6.28+p1)*Math.cos(nz*6.28+p2)+.16*Math.cos(ny*6.28),0,1);
          const temp=clamp(.82*Math.pow(Math.max(0,Math.cos(la)),1.15)-.18*Math.max(0,elev-.45),0,1);
          const cloud=clamp(.22+.36*(elev<.45?1:.35)*Math.cos(la),0,1);
          u[i]=cloud;v[i]=temp;w[i]=elev>=.45?clamp((1-2.8*(temp-.52)**2)*cloud*1.2,0,1):0;s[i]=elev;
        }
      }else if(model==="swarm"){
        const foodCenters=[[D*.25,D*.25,D*.25],[D*.75,D*.75,D*.25],[D*.25,D*.75,D*.75],[D*.75,D*.25,D*.75],[D*.5,D*.5,D*.5]];
        for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
          const i=(z*D+y)*D+x;
          let food=0;
          for(const [fx,fy,fz] of foodCenters){
            const d2=(x-fx)**2+(y-fy)**2+(z-fz)**2;
            food+=Math.exp(-d2/(D*D*.028));
          }
          v[i]=clamp(.08+.82*food,0,1);
          // Central horizontal barrier slab with gap so 3D agents detour vertically
          s[i]=(Math.abs(y-D*.5)<.9&&Math.hypot(x-D*.5,z-D*.5)<D*.22)?.92:0;
          u[i]=.04*rand();
        }
        agents={
          x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),
          vx:new Float32Array(count),vy:new Float32Array(count),vz:new Float32Array(count),
          heading:new Float32Array(count),energy:new Float32Array(count),
          cellId:new Int32Array(count)
        };
        agentCounts=new Uint16Array(n);
        for(let k=0;k<count;k++){
          const px=rand()*D,py=rand()*D,pz=rand()*D;
          let vx=rand()-.5,vy=rand()-.5,vz=rand()-.5;
          const vm=Math.hypot(vx,vy,vz)||1;vx/=vm;vy/=vm;vz/=vm;
          const ci=((Math.floor(pz)%D)*D+(Math.floor(py)%D))*D+(Math.floor(px)%D);
          agents.x[k]=px;agents.y[k]=py;agents.z[k]=pz;
          agents.vx[k]=vx;agents.vy[k]=vy;agents.vz[k]=vz;
          agents.heading[k]=Math.atan2(vz,vx);agents.energy[k]=.55+.45*rand();
          agents.cellId[k]=ci;agentCounts[ci]++;
        }
        for(let i=0;i<n;i++)w[i]=clamp(agentCounts[i]/3,0,1);
      }else if(model==="gravity"){
        const binary=valid.params.feed>=.65;
        const c1=binary?[D*.36,D*.5,D*.5]:[D*.5,D*.5,D*.5];
        const c2=[D*.64,D*.5,D*.5];
        for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
          const i=(z*D+y)*D+x;
          const d1=(x-c1[0])**2+(y-c1[1])**2+(z-c1[2])**2;
          const d2=binary?(x-c2[0])**2+(y-c2[1])**2+(z-c2[2])**2:1e9;
          const sig=D*D*.022;
          v[i]=clamp(binary?.75*Math.exp(-d1/sig)+.75*Math.exp(-d2/sig):.95*Math.exp(-d1/sig),0,1);
          u[i]=v[i]*.7;w[i]=.2*Math.exp(-((y-D*.5)**2)/(D*D*.08));s[i]=0;
        }
        agents={
          x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),
          vx:new Float32Array(count),vy:new Float32Array(count),vz:new Float32Array(count),
          heading:new Float32Array(count),energy:new Float32Array(count),
          cellId:new Int32Array(count)
        };
        agentCounts=new Uint16Array(n);
        for(let k=0;k<count;k++){
          const ang=rand()*Math.PI*2,rad=D*(.14+.26*rand()),hy=(rand()-.5)*D*.28;
          const px=clamp(D*.5+Math.cos(ang)*rad,0,D-1e-3);
          const py=clamp(D*.5+hy,0,D-1e-3);
          const pz=clamp(D*.5+Math.sin(ang)*rad,0,D-1e-3);
          const spd=.42+.28*rand();
          const ci=((Math.floor(pz)%D)*D+(Math.floor(py)%D))*D+(Math.floor(px)%D);
          agents.x[k]=px;agents.y[k]=py;agents.z[k]=pz;
          agents.vx[k]=-Math.sin(ang)*spd;agents.vy[k]=(rand()-.5)*.08;agents.vz[k]=Math.cos(ang)*spd;
          agents.heading[k]=ang;agents.energy[k]=.45+.55*rand();
          agents.cellId[k]=ci;agentCounts[ci]++;
          s[ci]=clamp(s[ci]+.06,0,1);
        }
      }else if(model==="atmosphere"){
        for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
          const i=(z*D+y)*D+x,nx=x/D,ny=y/D,nz=z/D;
          const p1=Math.exp(-26*((nx-.32)**2+(ny-.42)**2+(nz-.5)**2));
          const p2=Math.exp(-26*((nx-.68)**2+(ny-.58)**2+(nz-.5)**2));
          u[i]=clamp(.12+.8*p1+.6*p2,0,1);
          v[i]=clamp(.5+.45*Math.cos((ny-.5)*Math.PI*2),0,1);
          w[i]=clamp(-Math.sin((ny-.5)*Math.PI*3)*.8,-1,1);
          s[i]=clamp(.35*Math.sin(nx*Math.PI*2+nz*Math.PI),-1,1);
        }
        agents={
          x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),
          vx:new Float32Array(count),vy:new Float32Array(count),vz:new Float32Array(count),
          heading:new Float32Array(count),energy:new Float32Array(count),
          cellId:new Int32Array(count)
        };
        agentCounts=new Uint16Array(n);
        for(let k=0;k<count;k++){
          const px=rand()*D,py=rand()*D,pz=rand()*D;
          const ci=((Math.floor(pz)%D)*D+(Math.floor(py)%D))*D+(Math.floor(px)%D);
          agents.x[k]=px;agents.y[k]=py;agents.z[k]=pz;
          agents.vx[k]=w[ci]*.4;agents.vy[k]=s[ci]*.2;agents.vz[k]=.12;
          agents.heading[k]=Math.atan2(.12,w[ci]*.4);agents.energy[k]=.6+.4*rand();
          agents.cellId[k]=ci;agentCounts[ci]++;
        }
      }else{
        for(let z=0;z<D;z++)for(let y=0;y<D;y++)for(let x=0;x<D;x++){
          const i=(z*D+y)*D+x,nx=x/D,ny=y/D,nz=z/D;
          u[i]=clamp(.35+.3*Math.sin((nx+nz)*Math.PI*3+seed)+.2*Math.cos(ny*Math.PI*3),0,1);
          v[i]=clamp(.25+.55*Math.exp(-24*((nx-.5)**2+(ny-.5)**2+(nz-.5)**2)),0,1);
          w[i]=clamp(.5+.35*Math.cos((nx-ny)*Math.PI*2),0,1);
          s[i]=clamp(.2+.2*rand(),0,1);
        }
      }
      return {tick:0,topology:"voxel",size:D,count:n,channels:[u,v,w,s],agents,agentCounts};
    }

    const N=size,n=N*N;
    const u=new Float32Array(n),v=new Float32Array(n),w=new Float32Array(n),s=new Float32Array(n);
    /** @type {Agents|null} */
    let agents=null;
    /** @type {Uint16Array|null} */
    let agentCounts=null;

    if(model==="coral"){
      u.fill(1);
      const spots=Array.from({length:5},()=>[Math.floor((.2+.6*rand())*N),Math.floor((.2+.6*rand())*N)]);
      const rad=Math.max(2,Math.round(N*.055));
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const i=y*N+x;
        w[i]=.45+.35*Math.sin(x/N*Math.PI*2)*Math.cos(y/N*Math.PI*2);
        for(const [sx,sy] of spots){
          if(Math.hypot(x-sx,y-sy)<=rad){
            u[i]=.5+.04*(rand()-.5);
            v[i]=.25+.04*(rand()-.5);
          }
        }
      }
    }else if(model==="planet"){
      const p1=rand()*6.28,p2=rand()*6.28;
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const i=y*N+x,nx=x/N,ny=y/N,la=(.5-ny)*Math.PI;
        const elev=clamp(.48+.26*Math.sin(nx*6.28+p1)*Math.cos(ny*6.28+p2)+.16*Math.sin((nx+ny)*12.56+p1),0,1);
        const temp=clamp(.82*Math.pow(Math.max(0,Math.cos(la)),1.15)-.18*Math.max(0,elev-.45),0,1);
        const cloud=clamp(.24+.34*(elev<.45?1:.35)*Math.cos(la),0,1);
        const veg=elev>=.45?clamp((1-2.8*(temp-.52)**2)*cloud*1.2,0,1):0;
        u[i]=cloud;v[i]=temp;w[i]=veg;s[i]=elev;
      }
    }else if(model==="swarm"){
      const foods=Array.from({length:5},(_,k)=>{
        const ang=k/5*Math.PI*2+rand()*.4,rad=.28+.09*rand();
        return [.5+rad*Math.cos(ang),.5+rad*Math.sin(ang)];
      });
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const i=y*N+x,nx=x/N,ny=y/N;
        let food=.06;
        for(const [fx,fy] of foods)food+=.88*Math.exp(-68*((nx-fx)**2+(ny-fy)**2));
        v[i]=clamp(food,0,1);
        // Subtle ring-gap obstacle near center for route-finding drama
        const dCenter=Math.hypot(nx-.5,ny-.5);
        s[i]=dCenter>.14&&dCenter<.185&&Math.abs(nx-.5)>.055?1:0;
      }
      agents={
        x:new Float32Array(count),y:new Float32Array(count),
        vx:new Float32Array(count),vy:new Float32Array(count),
        heading:new Float32Array(count),energy:new Float32Array(count)
      };
      agentCounts=new Uint16Array(n);
      for(let k=0;k<count;k++){
        const ang=rand()*Math.PI*2,rad=(.03+.09*Math.sqrt(rand()))*N;
        const ax=(.5*N+Math.cos(ang)*rad+N)%N,ay=(.5*N+Math.sin(ang)*rad+N)%N;
        agents.x[k]=ax;agents.y[k]=ay;
        agents.heading[k]=ang;
        agents.energy[k]=.55+.45*rand();
        const ci=Math.floor(ay)*N+Math.floor(ax);
        agentCounts[ci]++;
        u[ci]=clamp(u[ci]+.08,0,1);
      }
      for(let i=0;i<n;i++)w[i]=clamp(agentCounts[i]/4,0,1);
    }else if(model==="gravity"){
      const binary=valid.params.feed>=.65;
      const cores=binary?[[.37,.5],[.63,.5]]:[[.5,.5]];
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const i=y*N+x,nx=x/N,ny=y/N;
        let pot=0,mass=0;
        for(const [cx,cy] of cores){
          const d2=(nx-cx)**2+(ny-cy)**2;
          pot+=(binary?.52:.92)*Math.exp(-16*d2);
          mass+=(binary?.65:.95)*Math.exp(-120*d2);
        }
        u[i]=clamp(pot,0,1);
        v[i]=clamp(mass,0,1);
        s[i]=clamp(mass*.45,0,1);
      }
      agents={
        x:new Float32Array(count),y:new Float32Array(count),
        vx:new Float32Array(count),vy:new Float32Array(count),
        heading:new Float32Array(count),energy:new Float32Array(count)
      };
      agentCounts=new Uint16Array(n);
      for(let k=0;k<count;k++){
        const [cx,cy]=cores[k%cores.length];
        const ang=rand()*Math.PI*2;
        const rad=(.08+(binary?.2:.31)*Math.pow(rand(),.68))*N;
        const ax=((cx*N+Math.cos(ang)*rad)%N+N)%N;
        const ay=((cy*N+Math.sin(ang)*rad)%N+N)%N;
        const speed=Math.min(1.05,.38+1.65/Math.sqrt(rad+2.5));
        const vx=-Math.sin(ang)*speed,vy=Math.cos(ang)*speed;
        agents.x[k]=ax;agents.y[k]=ay;agents.vx[k]=vx;agents.vy[k]=vy;
        agents.heading[k]=Math.atan2(vy,vx);
        agents.energy[k]=.45+.55*rand();
        const ci=Math.floor(ay)*N+Math.floor(ax);
        agentCounts[ci]++;
        s[ci]=clamp(s[ci]+.12,0,1);
      }
    }else if(model==="atmosphere"){
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const i=y*N+x,nx=x/N,ny=y/N;
        const plume1=Math.exp(-38*((nx-.35)**2+(ny-.45)**2));
        const plume2=Math.exp(-42*((nx-.68)**2+(ny-.58)**2));
        u[i]=clamp(.12+.82*plume1+.55*plume2,0,1);
        v[i]=clamp(.5+.45*Math.sin(ny*Math.PI*2+seed*.1)+.25*Math.cos(nx*Math.PI*2),0,1);
        const dx=nx-.5,dy=ny-.5;
        w[i]=clamp(-.9*dy+.25*Math.sin(ny*Math.PI*2),-1,1);
        s[i]=clamp(.9*dx+.25*Math.cos(nx*Math.PI*2),-1,1);
      }
      agents={
        x:new Float32Array(count),y:new Float32Array(count),
        vx:new Float32Array(count),vy:new Float32Array(count),
        heading:new Float32Array(count),energy:new Float32Array(count)
      };
      for(let k=0;k<count;k++){
        agents.x[k]=rand()*N;agents.y[k]=rand()*N;agents.energy[k]=.6+.4*rand();
      }
    }else if(model==="nebula"){
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const i=y*N+x,nx=x/N,ny=y/N;
        const p1=Math.exp(-160*((nx-.34)**2+(ny-.5)**2));
        const p2=Math.exp(-160*((nx-.66)**2+(ny-.5)**2));
        u[i]=clamp(.95*p1-.85*p2,-1,1);
        v[i]=0;
        w[i]=clamp(.25+.55*Math.exp(-22*((nx-.5)**2+(ny-.28)**2)),0,1);
        s[i]=clamp(u[i]*u[i],0,1);
      }
    }else{
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        const i=y*N+x,nx=x/N,ny=y/N;
        u[i]=clamp(.35+.35*Math.sin(nx*Math.PI*4+seed)+.2*Math.cos(ny*Math.PI*3),0,1);
        v[i]=clamp(.25+.45*Math.exp(-30*((nx-.5)**2+(ny-.5)**2)),0,1);
        w[i]=clamp(.5+.35*Math.cos(nx*Math.PI*2-ny*Math.PI*2),0,1);
        s[i]=clamp(.2+.2*rand(),0,1);
      }
    }
    return {tick:0,topology:"grid",size:N,count:n,channels:[u,v,w,s],agents,agentCounts};
  }
  /** @param {State} state @returns {State} */
  function clone(state){
    return {
      tick:state.tick,topology:state.topology,size:state.size,count:state.count,
      channels:state.channels.map(c=>c.slice()),
      agents:state.agents?{
        x:state.agents.x.slice(),y:state.agents.y.slice(),
        ...(state.agents.z?{z:state.agents.z.slice()}:{}),
        vx:state.agents.vx.slice(),vy:state.agents.vy.slice(),
        ...(state.agents.vz?{vz:state.agents.vz.slice()}:{}),
        heading:state.agents.heading.slice(),energy:state.agents.energy.slice(),
        ...(state.agents.cellId?{cellId:state.agents.cellId.slice()}:{})
      }:null,
      agentCounts:state.agentCounts?state.agentCounts.slice():null
    };
  }
  /** @param {number} c @param {number} N @param {Boundary} boundary */
  function wrapIdx(c,N,boundary){
    if(boundary==="torus")return ((c%N)+N)%N;
    return c<0?0:c>=N?N-1:c;
  }
  // Scale the odds 2c²/(1−2c²) so even the fastest undamped grid mode stays below c²=1/2.
  function waveSpeedSq(feed,rate){
    const reference=waveReferenceRate;
    return rate===reference?feed:feed*rate/(reference+2*feed*(rate-reference));
  }
  function waveVelocity(v,w,wave,kill,lap,scale,terms){
    const speedSq=wave*(1-.55*w);
    const accel=scale*speedSq*lap;
    if(terms){
      terms.push(
        {code:"vel",label:["阻尼后保留的原变化量","Previous change after damping"],amount:v*(1-kill)},
        {code:"accel",label:["邻域耦合的贡献","Neighbor coupling after damping"],amount:accel*(1-kill)}
      );
    }
    return (v+accel)*(1-kill);
  }

  /** Shared per-agent deposit & energy coupling helper across curved/3D topologies.
   * Topology-specific gains preserve exact numerical compatibility. */
  function depositAgent(model,ni,prevEng,speed,feed,nuArr,nvArr,nsArr,nextAgents,k,cfg){
    let delta=0;
    if(model==="swarm"){
      const eat=Math.min(nvArr[ni],.028);nvArr[ni]-=eat;
      const eng=clamp(prevEng*.965+eat*cfg.eatGain,cfg.minEng,1);
      nextAgents.energy[k]=eng;
      const beforeU=nuArr[ni];nuArr[ni]=clamp(beforeU+feed*cfg.depU*eng,0,1);
      delta=nuArr[ni]-beforeU;
    }else if(model==="gravity"){
      const eng=clamp(cfg.gravKeep*prevEng+cfg.gravNew*speed,cfg.minGravEng,1);
      nextAgents.energy[k]=eng;
      nvArr[ni]=clamp(nvArr[ni]+cfg.massDep,0,1);
      const beforeS=nsArr[ni];nsArr[ni]=clamp(beforeS+cfg.depS*eng,0,1);
      delta=nsArr[ni]-beforeS;
    }else{
      nextAgents.energy[k]=.7+.3*nvArr[ni];
      const beforeU=nuArr[ni];nuArr[ni]=clamp(beforeU+.035*nextAgents.energy[k],0,1);
      delta=nuArr[ni]-beforeU;
    }
    return delta;
  }

  /** Shared agent-density normalization and exact explain() probe closure across curved/3D topologies. */
  function finalizeAgentProbe(model,n,probeId,probeDeposit,probeVisitors,probeTerms,nuArr,nwArr,nsArr,nextCounts,normDiv,tagZh,tagEn){
    if(model==="swarm"){
      for(let i=0;i<n;i++)nwArr[i]=clamp(nextCounts[i]/normDiv,0,1);
      if(probeId>=0&&models[model].defaultView===0&&Math.abs(probeDeposit)>1e-9){
        probeTerms.push({code:"agent",label:[tagZh+"集群沉积 ("+probeVisitors+"只)",tagEn+" swarm ("+probeVisitors+")"],amount:probeDeposit});
        return nuArr[probeId];
      }
    }else if(model==="gravity"){
      if(probeId>=0&&models[model].defaultView===3&&Math.abs(probeDeposit)>1e-9){
        probeTerms.push({code:"star",label:[tagZh+"星尘尾迹 ("+probeVisitors+"颗)",tagEn+" stars ("+probeVisitors+")"],amount:probeDeposit});
        return nsArr[probeId];
      }
    }else if(probeId>=0&&models[model].defaultView===0&&Math.abs(probeDeposit)>1e-9){
      probeTerms.push({code:"agent",label:[tagZh+"浮标示踪 ("+probeVisitors+"只)",tagEn+" buoys ("+probeVisitors+")"],amount:probeDeposit});
      return nuArr[probeId];
    }
    return null;
  }

  const newFields=n=>[new Float32Array(n),new Float32Array(n),new Float32Array(n),new Float32Array(n)];
  function probeReport(id,tick,model,before,after,terms){
    const total=terms.reduce((acc,item)=>acc+item.amount,0);
    return {id,tick,channel:models[model].defaultView,before,after,delta:after-before,total,terms};
  }
  /** Step a geodesic icosphere state using symmetric flux-conserving 5/6-neighbor operators.
   * @param {State} state @param {Recipe} recipe @param {number} probeId @param {boolean} local @param {boolean} inputsOnly */
  function stepIcosphere(state,recipe,probeId,local,inputsOnly){
    const {model,size,params,rules}=recipe;
    const mesh=UniverseSpace.icosphere(size);
    const n=mesh.count,[u,v,w,s]=state.channels;
    const [nuArr,nvArr,nwArr,nsArr]=local?[]:newFields(n);
    const {fnU,fnV}=rulePair(rules);
    const spec=models[model].channels;
    const {feed,kill,rate}=params;
    const wave=model==="nebula"?waveSpeedSq(feed,rate):0;
    /** @type {Term[]} */
    const probeTerms=[];
    let probeBefore=0,probeAfter=0;
    const cellCtx={x:0,y:0,t:state.tick,u:0,v:0,w:0,s:0,nu:0,nv:0,nw:0,lapU:0,lapV:0,wx:0,wy:0,feed,kill,rate,env:0,n:0};

    for(let i=local?probeId:0;i<n;i++){
      const d=mesh.deg[i],base=i*6;
      let sumU=0,sumV=0,sumW=0;
      for(let k=0;k<d;k++){
        const nb=mesh.adj[base+k];
        sumU+=u[nb];sumV+=v[nb];sumW+=w[nb];
      }
      const ui=u[i],vi=v[i],wi=w[i],si=s[i];
      const avgU=sumU/d,avgV=sumV/d,avgW=sumW/d;
      // Symmetric edge-flux Laplacian (div by 6) preserves exact global sum across deg-5 & deg-6 cells
      const fluxU=(sumU-d*ui)/6,fluxV=(sumV-d*vi)/6,fluxW=(sumW-d*wi)/6;
      let outU=ui,outV=vi,outW=wi,outS=si;
      const isProbe=i===probeId;

      if(model==="planet"){
        const land=si>=.45?1:0,ocean=1-land,highland=Math.max(0,si-.45);
        const insol=feed*Math.pow(Math.max(0,Math.cos(mesh.lat[i])),1.15);
        const eqTemp=clamp(insol-.24*highland-.14*ui,0,1);
        const heatDiff=rate*.24*fluxV;
        const radRelax=.09*(eqTemp-vi);
        outV=vi+heatDiff+radRelax;
        const cloudDiff=rate*.28*fluxU;
        const evap=.08*ocean*vi*(1-ui);
        const rain=kill*ui*(1+1.5*highland);
        outU=ui+cloudDiff+evap-rain;
        const suit=Math.max(0,1-3.0*(vi-.52)**2)*ui;
        const seedDiff=.06*land*fluxW;
        const grow=.12*land*suit*(1-wi);
        const stress=land?.05*wi*(1-suit):0;
        outW=land?(wi+seedDiff+grow-stress):0;
        outS=si;
        if(isProbe){
          if(land){
            probeTerms.push(
              {code:"seed",label:["测地种子扩散","Geodesic seed diffusion"],amount:seedDiff},
              {code:"grow",label:["温湿生境生长","Biome growth"],amount:grow},
              {code:"stress",label:["旱寒退化损耗","Climate stress"],amount:-stress}
            );
          }else{
            probeTerms.push({code:"ocean",label:["海洋区域无陆生植被","Ocean cell (no land biome)"],amount:-wi});
          }
        }
      }else if(model==="coral"){
        const open=1-si;
        const dU=rate*open*.52*fluxU,dV=rate*open*.24*fluxV;
        const react=rate*ui*vi*vi,supply=rate*feed*(1-ui),decay=rate*(feed+kill)*vi;
        outU=ui+dU-react+supply;
        outV=vi+dV+react-decay;
        outW=wi+.02*fluxW;
        outS=si;
        if(isProbe){
          probeTerms.push(
            {code:"diffV",label:["测地形态扩散 0.24·∇²V","Geodesic diffusion"],amount:dV},
            {code:"react",label:["自催化反应 +U·V²","Autocatalysis +U·V²"],amount:react},
            {code:"decay",label:["衰减消耗 −(F+K)·V","Decay −(F+K)·V"],amount:-decay}
          );
        }
      }else if(model==="nebula"){
        const nextV=waveVelocity(vi,wi,wave,kill,fluxU,4,isProbe?probeTerms:null);
        outU=ui+nextV;outV=nextV;outW=wi;
        outS=clamp(outU*outU+outV*outV,0,1);
      }else if(model==="swarm"){
        const dDiff=.24*fluxU,dEvap=-kill*1.45*ui;
        outU=(1-si)*(ui+dDiff+dEvap);
        const regrow=.005*(1-si)*Math.max(0,.35-vi);
        outV=vi+.04*fluxV+regrow;
        outW=0;outS=si;
        if(isProbe){
          probeTerms.push(
            {code:"diff",label:["测地信息素扩散","Geodesic trail diff"],amount:(1-si)*dDiff},
            {code:"evap",label:["自然挥发 −1.45K·U","Evaporation −1.45K·U"],amount:(1-si)*dEvap}
          );
          if(si>0)probeTerms.push({code:"wall",label:["障碍阻断","Barrier block"],amount:-si*ui});
        }
      }else if(model==="gravity"){
        const px=mesh.x[i],py=mesh.y[i],pz=mesh.z[i];
        const binary=feed>=.65;
        const d1=(px-(binary?.42:0))**2+py*py+(pz-(binary?.907:1))**2;
        const d2=binary?(px+.42)**2+py*py+(pz-.907)**2:9;
        const coreMass=binary?.72*Math.exp(-10*d1)+.72*Math.exp(-10*d2):.95*Math.exp(-8*d1);
        outU=ui+.72*fluxU+feed*.24*vi-.018*ui;
        outV=clamp(coreMass,0,1);
        outW=clamp(Math.abs(fluxU)*4,0,1);
        outS=clamp(si*(1-kill),0,1);
        if(isProbe){
          probeTerms.push({code:"fade",label:["星云余晖衰减 −K·S","Trail fade −K·S"],amount:outS-si});
        }
      }else if(model==="atmosphere"){
        const dDiff=.22*rate*fluxU;
        outU=ui+dDiff;
        outV=vi+.10*fluxV+.02*(.5+.45*Math.cos(mesh.lat[i]*2)-vi);
        outW=clamp(wi*.96-.04*Math.sin(mesh.lat[i]*3)*feed,-1,1);
        outS=clamp(si*(1-kill)+.05*fluxV,-1,1);
        if(isProbe){
          probeTerms.push({code:"diff",label:["球面水汽扩散","Spherical moisture diff"],amount:dDiff});
        }
      }else{
        outU=ui+feed*fluxU;
        outV=vi+.14*fluxV;
        outW=wi;outS=si;
      }

      if(fnU||fnV||inputsOnly){
        cellCtx.x=mesh.uCoord[i];cellCtx.y=mesh.vCoord[i];
        cellCtx.u=ui;cellCtx.v=vi;cellCtx.w=wi;cellCtx.s=si;
        cellCtx.nu=avgU;cellCtx.nv=avgV;cellCtx.nw=avgW;
        cellCtx.lapU=fluxU;cellCtx.lapV=fluxV;cellCtx.wx=wi;cellCtx.wy=si;
        if(inputsOnly)return cellCtx;
        if(fnU){
          cellCtx.env=ui;cellCtx.n=avgU;
          const raw=fnU(cellCtx);
          if(!Number.isFinite(raw))throw Object.assign(new RangeError("Invalid U at #"+i),{field:"u",id:i});
          outU=raw;
          if(isProbe&&models[model].defaultView===0){
            probeTerms.length=0;
            probeTerms.push({code:"rule",label:["自定公式 U","Custom rule U"],amount:raw-ui});
          }
        }
        if(fnV){
          cellCtx.env=vi;cellCtx.n=avgV;
          const raw=fnV(cellCtx);
          if(!Number.isFinite(raw))throw Object.assign(new RangeError("Invalid V at #"+i),{field:"v",id:i});
          outV=raw;
          if(isProbe&&models[model].defaultView===1){
            probeTerms.length=0;
            probeTerms.push({code:"rule",label:["自定公式 V","Custom rule V"],amount:raw-vi});
          }
        }
      }

      const cU=spec[0].clamped?clamp(outU,spec[0].min,spec[0].max):outU;
      const cV=spec[1].clamped?clamp(outV,spec[1].min,spec[1].max):outV;
      const cW=spec[2].clamped?clamp(outW,spec[2].min,spec[2].max):outW;
      const cS=spec[3].clamped?clamp(outS,spec[3].min,spec[3].max):outS;
      if(isProbe){
        const idx=models[model].defaultView;
        const vals=[ui,vi,wi,si],raws=[outU,outV,outW,outS],clamps=[cU,cV,cW,cS];
        probeBefore=vals[idx];probeAfter=clamps[idx];
        if(Math.abs(clamps[idx]-raws[idx])>1e-9){
          probeTerms.push({code:"clip",label:["边界范围修正","Range clamp"],amount:clamps[idx]-raws[idx]});
        }
        if(local)return {explanation:probeReport(probeId,state.tick,model,probeBefore,probeAfter,probeTerms)};
      }
      nuArr[i]=cU;nvArr[i]=cV;nwArr[i]=cW;nsArr[i]=cS;
    }

    let nextAgents=null,nextCounts=null;
    if(state.agents&&state.agents.z&&state.agents.cellId){
      const count=state.agents.x.length;
      nextAgents={
        x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),
        vx:new Float32Array(count),vy:new Float32Array(count),vz:new Float32Array(count),
        heading:new Float32Array(count),energy:new Float32Array(count),
        cellId:new Int32Array(count)
      };
      nextCounts=new Uint16Array(n);
      const dt=model==="swarm"?.075*rate:model==="gravity"?.065*rate:.055*rate;
      let probeDeposit=0,probeVisitors=0;
      for(let k=0;k<count;k++){
        const px=state.agents.x[k],py=state.agents.y[k],pz=state.agents.z[k];
        let vx=state.agents.vx[k],vy=state.agents.vy[k],vz=state.agents.vz[k];
        let ci=state.agents.cellId[k];
        const d=mesh.deg[ci],base=ci*6;
        if(model==="swarm"){
          // Steer toward highest-scoring neighbor (pheromone + food - obstacle)
          let gx=0,gy=0,gz=0;
          for(let m=0;m<d;m++){
            const nb=mesh.adj[base+m];
            const score=nuArr[nb]+.9*nvArr[nb]-2.4*nsArr[nb];
            gx+=(mesh.x[nb]-mesh.x[ci])*score;
            gy+=(mesh.y[nb]-mesh.y[ci])*score;
            gz+=(mesh.z[nb]-mesh.z[ci])*score;
          }
          const [tx,ty,tz]=UniverseSpace.projectTangent(px,py,pz,gx,gy,gz);
          const jitter=(((k+state.tick)%3)-1)*.08;
          // Gentle swirl using p x v
          const wx=py*vz-pz*vy,wy=pz*vx-px*vz,wz=px*vy-py*vx;
          vx=vx*.78+tx*1.6+wx*jitter;vy=vy*.78+ty*1.6+wy*jitter;vz=vz*.78+tz*1.6+wz*jitter;
          const vm=Math.hypot(vx,vy,vz)||1;
          vx/=vm;vy/=vm;vz/=vm;
        }else if(model==="gravity"){
          // Tangent potential gradient + gentle orbital swirl
          let gx=0,gy=0,gz=0;
          for(let m=0;m<d;m++){
            const nb=mesh.adj[base+m],dv=nuArr[nb]-nuArr[ci];
            gx+=(mesh.x[nb]-mesh.x[ci])*dv;
            gy+=(mesh.y[nb]-mesh.y[ci])*dv;
            gz+=(mesh.z[nb]-mesh.z[ci])*dv;
          }
          const [tx,ty,tz]=UniverseSpace.projectTangent(px,py,pz,gx,gy,gz);
          vx=(vx+tx*feed*2.6)*.994;vy=(vy+ty*feed*2.6)*.994;vz=(vz+tz*feed*2.6)*.994;
          const vm=Math.hypot(vx,vy,vz);
          if(vm>1.4){vx*=1.4/vm;vy*=1.4/vm;vz*=1.4/vm;}
        }else{
          // Global trade winds: zonal + meridional components projected to tangent plane
          const wx=-pz*nwArr[ci],wy=nsArr[ci]*.4,wz=px*nwArr[ci];
          const [tx,ty,tz]=UniverseSpace.projectTangent(px,py,pz,wx,wy,wz);
          vx=vx*.65+tx*.6;vy=vy*.65+ty*.6;vz=vz*.65+tz*.6;
        }
        const stepped=UniverseSpace.stepGeodesic(px,py,pz,vx,vy,vz,dt);
        let ni=UniverseSpace.nearestCell(mesh,ci,stepped.x,stepped.y,stepped.z);
        if(model==="swarm"&&nsArr[ni]>.55){
          // Reflect off continental obstacle and stay strictly tangent at (px, py, pz)
          const [rx,ry,rz]=UniverseSpace.projectTangent(px,py,pz,-vx,-vy,-vz);
          nextAgents.x[k]=px;nextAgents.y[k]=py;nextAgents.z[k]=pz;
          nextAgents.vx[k]=rx;nextAgents.vy[k]=ry;nextAgents.vz[k]=rz;
          ni=ci;
        }else{
          nextAgents.x[k]=stepped.x;nextAgents.y[k]=stepped.y;nextAgents.z[k]=stepped.z;
          nextAgents.vx[k]=stepped.vx;nextAgents.vy[k]=stepped.vy;nextAgents.vz[k]=stepped.vz;
        }
        nextAgents.cellId[k]=ni;
        nextAgents.heading[k]=Math.atan2(nextAgents.vz[k],nextAgents.vx[k]);
        nextCounts[ni]++;
        const spd=Math.min(1,Math.hypot(nextAgents.vx[k],nextAgents.vy[k],nextAgents.vz[k]));
        const dep=depositAgent(model,ni,state.agents.energy[k],spd,feed,nuArr,nvArr,nsArr,nextAgents,k,
          {eatGain:4.5,minEng:.2,depU:.11,gravKeep:.8,gravNew:.2,minGravEng:.3,massDep:.05,depS:.075});
        if(ni===probeId){probeDeposit+=dep;probeVisitors++;}
      }
      const nextAfter=finalizeAgentProbe(model,n,probeId,probeDeposit,probeVisitors,probeTerms,nuArr,nwArr,nsArr,nextCounts,4,"球面","Sphere");
      if(nextAfter!==null)probeAfter=nextAfter;
    }

    const next={tick:state.tick+1,topology:"icosphere",size,count:n,channels:[nuArr,nvArr,nwArr,nsArr],agents:nextAgents,agentCounts:nextCounts};
    if(probeId>=0){
      return {next,explanation:probeReport(probeId,state.tick,model,probeBefore,probeAfter,probeTerms)};
    }
    return next;
  }

  /** Step a 3D cubic voxel volume using 6-neighbor symmetric Laplacian operators.
   * @param {State} state @param {Recipe} recipe @param {number} probeId @param {boolean} local @param {boolean} inputsOnly */
  function stepVoxel(state,recipe,probeId,local,inputsOnly){
    const {model,size:D,boundary,params,rules}=recipe;
    const n=D*D*D,plane=D*D,[u,v,w,s]=state.channels;
    const [nuArr,nvArr,nwArr,nsArr]=local?[]:newFields(n);
    const {fnU,fnV}=rulePair(rules);
    const spec=models[model].channels;
    const {feed,kill,rate}=params;
    const wave=model==="nebula"?waveSpeedSq(feed,rate):0;
    /** @type {Term[]} */
    const probeTerms=[];
    let probeBefore=0,probeAfter=0;
    const cellCtx={x:0,y:0,t:state.tick,u:0,v:0,w:0,s:0,nu:0,nv:0,nw:0,lapU:0,lapV:0,wx:0,wy:0,feed,kill,rate,env:0,n:0};

    for(let z=local?Math.floor(probeId/plane):0;z<D;z++){
      const zm=wrapIdx(z-1,D,boundary)*plane,z0=z*plane,zp=wrapIdx(z+1,D,boundary)*plane;
      for(let y=local?Math.floor(probeId/D)%D:0;y<D;y++){
        const ym=wrapIdx(y-1,D,boundary)*D,y0=y*D,yp=wrapIdx(y+1,D,boundary)*D;
        const lat=(.5-(y+.5)/D)*Math.PI;
        for(let x=local?probeId%D:0;x<D;x++){
          const xm=wrapIdx(x-1,D,boundary),xp=wrapIdx(x+1,D,boundary);
          const i=z0+y0+x;
          const iL=z0+y0+xm,iR=z0+y0+xp,iU=z0+ym+x,iD=z0+yp+x,iB=zm+y0+x,iF=zp+y0+x;
          const ui=u[i],vi=v[i],wi=w[i],si=s[i];
          const avgU=(u[iL]+u[iR]+u[iU]+u[iD]+u[iB]+u[iF])/6;
          const avgV=(v[iL]+v[iR]+v[iU]+v[iD]+v[iB]+v[iF])/6;
          const avgW=(w[iL]+w[iR]+w[iU]+w[iD]+w[iB]+w[iF])/6;
          const lapU=avgU-ui,lapV=avgV-vi,lapW=avgW-wi;
          let outU=ui,outV=vi,outW=wi,outS=si;
          const isProbe=i===probeId;

          if(model==="coral"){
            const open=1-si;
            const dU=rate*open*.64*lapU,dV=rate*open*.30*lapV;
            const react=rate*ui*vi*vi,supply=rate*feed*(1-ui),decay=rate*(feed+kill)*vi;
            outU=ui+dU-react+supply;
            outV=vi+dV+react-decay;
            outW=wi+.02*lapW;
            outS=si;
            if(isProbe){
              probeTerms.push(
                {code:"diffV",label:["3D 六邻域扩散 0.30·∇²V","3D 6-nbr diffusion"],amount:dV},
                {code:"react",label:["自催化反应 +U·V²","Autocatalysis +U·V²"],amount:react},
                {code:"decay",label:["衰减消耗 −(F+K)·V","Decay −(F+K)·V"],amount:-decay}
              );
            }
          }else if(model==="nebula"){
            const nextV=waveVelocity(vi,wi,wave,kill,lapU,3,isProbe?probeTerms:null);
            outU=ui+nextV;outV=nextV;outW=wi;
            outS=clamp(outU*outU+outV*outV,0,1);
          }else if(model==="planet"){
            const land=si>=.45?1:0,ocean=1-land,highland=Math.max(0,si-.45);
            const insol=feed*Math.pow(Math.max(0,Math.cos(lat)),1.15);
            const eqTemp=clamp(insol-.24*highland-.14*ui,0,1);
            outV=vi+rate*.24*lapV+.09*(eqTemp-vi);
            outU=ui+rate*.28*lapU+.08*ocean*vi*(1-ui)-kill*ui*(1+1.5*highland);
            const suit=Math.max(0,1-3.0*(vi-.52)**2)*ui;
            const seedDiff=.06*land*lapW,grow=.12*land*suit*(1-wi),stress=land?.05*wi*(1-suit):0;
            outW=land?(wi+seedDiff+grow-stress):0;
            outS=si;
            if(isProbe){
              if(land){
                probeTerms.push(
                  {code:"seed",label:["3D 种子扩散","3D seed diffusion"],amount:seedDiff},
                  {code:"grow",label:["温湿生境生长","Biome growth"],amount:grow},
                  {code:"stress",label:["旱寒退化损耗","Climate stress"],amount:-stress}
                );
              }else{
                probeTerms.push({code:"ocean",label:["海洋区域无陆生植被","Ocean cell (no land biome)"],amount:-wi});
              }
            }
          }else if(model==="swarm"){
            const dDiff=.24*lapU,dEvap=-kill*1.45*ui;
            outU=(1-si)*(ui+dDiff+dEvap);
            const regrow=.005*(1-si)*Math.max(0,.35-vi);
            outV=vi+.04*lapV+regrow;
            outW=0;outS=si;
            if(isProbe){
              probeTerms.push(
                {code:"diff",label:["3D 信息素扩散","3D trail diff"],amount:(1-si)*dDiff},
                {code:"evap",label:["自然挥发 −1.45K·U","Evaporation −1.45K·U"],amount:(1-si)*dEvap}
              );
              if(si>0)probeTerms.push({code:"wall",label:["障碍阻断","Barrier block"],amount:-si*ui});
            }
          }else if(model==="gravity"){
            const binary=feed>=.65;
            const c1=binary?[D*.36,D*.5,D*.5]:[D*.5,D*.5,D*.5];
            const c2=[D*.64,D*.5,D*.5];
            const sig=D*D*.022;
            const d1=(x-c1[0])**2+(y-c1[1])**2+(z-c1[2])**2;
            const d2=binary?(x-c2[0])**2+(y-c2[1])**2+(z-c2[2])**2:1e9;
            const coreMass=binary?.75*Math.exp(-d1/sig)+.75*Math.exp(-d2/sig):.95*Math.exp(-d1/sig);
            outU=ui+.72*lapU+feed*.24*vi-.018*ui;
            outV=clamp(coreMass,0,1);
            outW=clamp(Math.abs(lapU)*4,0,1);
            outS=clamp(si*(1-kill),0,1);
            if(isProbe){
              probeTerms.push({code:"fade",label:["星云余晖衰减 −K·S","Trail fade −K·S"],amount:outS-si});
            }
          }else if(model==="atmosphere"){
            const dDiff=.22*rate*lapU;
            outU=ui+dDiff;
            outV=vi+.10*lapV+.02*(.5+.45*Math.cos(lat*2)-vi);
            outW=clamp(wi*.96-.04*Math.sin(lat*3)*feed,-1,1);
            outS=clamp(si*(1-kill)+.05*lapV,-1,1);
            if(isProbe){
              probeTerms.push({code:"diff",label:["3D 水汽扩散","3D moisture diff"],amount:dDiff});
            }
          }else{
            outU=ui+feed*lapU;outV=vi+.14*lapV;outW=wi;outS=si;
          }

          if(fnU||fnV||inputsOnly){
            cellCtx.x=(x+.5)/D;cellCtx.y=(y+.5)/D;
            cellCtx.u=ui;cellCtx.v=vi;cellCtx.w=wi;cellCtx.s=si;
            cellCtx.nu=avgU;cellCtx.nv=avgV;cellCtx.nw=avgW;
            cellCtx.lapU=lapU;cellCtx.lapV=lapV;cellCtx.wx=wi;cellCtx.wy=si;
            if(inputsOnly)return cellCtx;
            if(fnU){
              cellCtx.env=ui;cellCtx.n=avgU;
              const raw=fnU(cellCtx);
              if(!Number.isFinite(raw))throw Object.assign(new RangeError("Invalid U at #"+i),{field:"u",id:i});
              outU=raw;
              if(isProbe&&models[model].defaultView===0){
                probeTerms.length=0;
                probeTerms.push({code:"rule",label:["自定公式 U","Custom rule U"],amount:raw-ui});
              }
            }
            if(fnV){
              cellCtx.env=vi;cellCtx.n=avgV;
              const raw=fnV(cellCtx);
              if(!Number.isFinite(raw))throw Object.assign(new RangeError("Invalid V at #"+i),{field:"v",id:i});
              outV=raw;
              if(isProbe&&models[model].defaultView===1){
                probeTerms.length=0;
                probeTerms.push({code:"rule",label:["自定公式 V","Custom rule V"],amount:raw-vi});
              }
            }
          }

          const cU=spec[0].clamped?clamp(outU,spec[0].min,spec[0].max):outU;
          const cV=spec[1].clamped?clamp(outV,spec[1].min,spec[1].max):outV;
          const cW=spec[2].clamped?clamp(outW,spec[2].min,spec[2].max):outW;
          const cS=spec[3].clamped?clamp(outS,spec[3].min,spec[3].max):outS;
          if(isProbe){
            const idx=models[model].defaultView;
            const vals=[ui,vi,wi,si],raws=[outU,outV,outW,outS],clamps=[cU,cV,cW,cS];
            probeBefore=vals[idx];probeAfter=clamps[idx];
            if(Math.abs(clamps[idx]-raws[idx])>1e-9){
              probeTerms.push({code:"clip",label:["边界范围修正","Range clamp"],amount:clamps[idx]-raws[idx]});
            }
            if(local)return {explanation:probeReport(probeId,state.tick,model,probeBefore,probeAfter,probeTerms)};
          }
          nuArr[i]=cU;nvArr[i]=cV;nwArr[i]=cW;nsArr[i]=cS;
        }
      }
    }

    let nextAgents=null,nextCounts=null;
    if(state.agents&&state.agents.z&&state.agents.cellId){
      const count=state.agents.x.length;
      nextAgents={
        x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),
        vx:new Float32Array(count),vy:new Float32Array(count),vz:new Float32Array(count),
        heading:new Float32Array(count),energy:new Float32Array(count),
        cellId:new Int32Array(count)
      };
      nextCounts=new Uint16Array(n);
      const dt=model==="swarm"?.75*rate:model==="gravity"?.55*rate:.50*rate;
      const voxIdx=(ix,iy,iz)=>(((iz+D)%D)*D+((iy+D)%D))*D+((ix+D)%D);
      let probeDeposit=0,probeVisitors=0;
      for(let k=0;k<count;k++){
        let px=state.agents.x[k],py=state.agents.y[k],pz=state.agents.z[k];
        let vx=state.agents.vx[k],vy=state.agents.vy[k],vz=state.agents.vz[k];
        const ix=Math.floor(px)%D,iy=Math.floor(py)%D,iz=Math.floor(pz)%D;
        if(model==="swarm"){
          const sc=id=>nuArr[id]+.9*nvArr[id]-2.4*nsArr[id];
          const gx=sc(voxIdx(ix+1,iy,iz))-sc(voxIdx(ix-1,iy,iz));
          const gy=sc(voxIdx(ix,iy+1,iz))-sc(voxIdx(ix,iy-1,iz));
          const gz=sc(voxIdx(ix,iy,iz+1))-sc(voxIdx(ix,iy,iz-1));
          const jit=(((k+state.tick)%3)-1)*.08;
          vx=vx*.78+gx*1.2+jit;vy=vy*.78+gy*1.2-jit*.5;vz=vz*.78+gz*1.2;
          const vm=Math.hypot(vx,vy,vz)||1;vx/=vm;vy/=vm;vz/=vm;
        }else if(model==="gravity"){
          const gx=nuArr[voxIdx(ix+1,iy,iz)]-nuArr[voxIdx(ix-1,iy,iz)];
          const gy=nuArr[voxIdx(ix,iy+1,iz)]-nuArr[voxIdx(ix,iy-1,iz)];
          const gz=nuArr[voxIdx(ix,iy,iz+1)]-nuArr[voxIdx(ix,iy,iz-1)];
          vx=(vx+gx*feed*1.8)*.994;vy=(vy+gy*feed*1.8)*.994;vz=(vz+gz*feed*1.8)*.994;
          const vm=Math.hypot(vx,vy,vz);
          if(vm>1.35){vx*=1.35/vm;vy*=1.35/vm;vz*=1.35/vm;}
        }else{
          const ci=voxIdx(ix,iy,iz);
          vx=vx*.72+nwArr[ci]*.5;vy=vy*.72+nsArr[ci]*.28;vz=vz*.72+Math.sin((ix/D+iy/D)*Math.PI*2)*.18;
        }
        let nx=(px+vx*dt)%D;if(nx<0)nx+=D;
        let ny=(py+vy*dt)%D;if(ny<0)ny+=D;
        let nz=(pz+vz*dt)%D;if(nz<0)nz+=D;
        let ni=voxIdx(Math.floor(nx),Math.floor(ny),Math.floor(nz));
        if(model==="swarm"&&nsArr[ni]>.55){
          vx=-vx;vy=-vy;vz=-vz;
          nx=px;ny=py;nz=pz;ni=voxIdx(ix,iy,iz);
        }
        nextAgents.x[k]=nx;nextAgents.y[k]=ny;nextAgents.z[k]=nz;
        nextAgents.vx[k]=vx;nextAgents.vy[k]=vy;nextAgents.vz[k]=vz;
        nextAgents.cellId[k]=ni;
        nextAgents.heading[k]=Math.atan2(vz,vx);
        nextCounts[ni]++;
        const spd=Math.min(1,Math.hypot(vx,vy,vz));
        const dep=depositAgent(model,ni,state.agents.energy[k],spd,feed,nuArr,nvArr,nsArr,nextAgents,k,
          {eatGain:4.5,minEng:.2,depU:.14,gravKeep:.8,gravNew:.2,minGravEng:.3,massDep:.04,depS:.09});
        if(ni===probeId){probeDeposit+=dep;probeVisitors++;}
      }
      const nextAfter=finalizeAgentProbe(model,n,probeId,probeDeposit,probeVisitors,probeTerms,nuArr,nwArr,nsArr,nextCounts,3,"3D ","3D");
      if(nextAfter!==null)probeAfter=nextAfter;
    }

    const next={tick:state.tick+1,topology:"voxel",size:D,count:n,channels:[nuArr,nvArr,nwArr,nsArr],agents:nextAgents,agentCounts:nextCounts};
    if(probeId>=0){
      return {next,explanation:probeReport(probeId,state.tick,model,probeBefore,probeAfter,probeTerms)};
    }
    return next;
  }

  /** @param {State} state @param {Recipe} recipe @param {number} [probeId] */
  function step(state,recipe,probeId=-1){
    return evolve(state,recipe,probeId,false);
  }
  // Both planar kernels read the current cell and four neighbours. A changed
  // row also invalidates the row on either side, including a wrapped edge.
  function stepPair(a,b,ra,rb){
    const stateA=step(a,ra);
    const full=()=>({stateA,stateB:step(b,rb),reusedRows:0});
    const N=a.size;
    if((ra.model!=="coral"&&ra.model!=="custom")||ra.model!==rb.model||
       a.topology!=="grid"||b.topology!=="grid"||ra.topology!=="grid"||rb.topology!=="grid"||
       a.agents||b.agents||N!==b.size||N!==ra.size||N!==rb.size||a.tick!==b.tick||
       ra.boundary!==rb.boundary||ra.rules.u!==rb.rules.u||ra.rules.v!==rb.rules.v||
       !Object.keys(models[ra.model].paramMeta).every(k=>Object.is(ra.params[k],rb.params[k])))return full();

    const rows=new Uint8Array(N);
    const bits=c=>new Uint32Array(c.buffer,c.byteOffset,c.length);
    for(let ch=0;ch<4;ch++){
      const left=bits(a.channels[ch]),right=bits(b.channels[ch]);
      for(let y=0;y<N;y++){
        for(let i=y*N,end=i+N;i<end;i++){
          if(left[i]===right[i])continue;
          rows[y]=rows[wrapIdx(y-1,N,ra.boundary)]=rows[wrapIdx(y+1,N,ra.boundary)]=1;
          break;
        }
      }
    }
    const reusedRows=N-rows.reduce((n,v)=>n+v,0);
    if(!reusedRows)return full();
    const stateB=reusedRows===N?clone(stateA):evolve(b,rb,-1,false,false,{base:stateA,rows});
    return {stateA,stateB,reusedRows};
  }
  function evolve(state,recipe,probeId,local,inputsOnly=false,reuse=null){
    if(state.topology==="icosphere")return stepIcosphere(state,recipe,probeId,local,inputsOnly);
    if(state.topology==="voxel")return stepVoxel(state,recipe,probeId,local,inputsOnly);
    const {model,size:N,boundary,params,rules}=recipe;
    const [u,v,w,s]=state.channels,n=N*N;
    const [nuArr,nvArr,nwArr,nsArr]=local?[]:reuse?reuse.base.channels.map(c=>c.slice()):newFields(n);
    const {fnU,fnV}=rulePair(rules);
    const spec=models[model].channels;
    const {feed,kill,rate}=params;
    const wave=model==="nebula"?waveSpeedSq(feed,rate):0;
    /** @type {Term[]} */
    const probeTerms=[];
    let probeBefore=0,probeAfter=0;
    const cellCtx={x:0,y:0,t:state.tick,u:0,v:0,w:0,s:0,nu:0,nv:0,nw:0,lapU:0,lapV:0,wx:0,wy:0,feed,kill,rate,env:0,n:0};

    for(let y=local?Math.floor(probeId/N):0;y<N;y++){
      if(reuse&&!reuse.rows[y])continue;
      const ym=wrapIdx(y-1,N,boundary)*N,y0=y*N,yp=wrapIdx(y+1,N,boundary)*N;
      const lat=(.5-(y+.5)/N)*Math.PI;
      for(let x=local?probeId%N:0;x<N;x++){
        const xm=wrapIdx(x-1,N,boundary),xp=wrapIdx(x+1,N,boundary);
        const i=y0+x;
        const iL=y0+xm,iR=y0+xp,iU=ym+x,iD=yp+x;
        const ui=u[i],vi=v[i],wi=w[i],si=s[i];
        const avgU=.25*(u[iL]+u[iR]+u[iU]+u[iD]);
        const avgV=.25*(v[iL]+v[iR]+v[iU]+v[iD]);
        const avgW=.25*(w[iL]+w[iR]+w[iU]+w[iD]);
        const lapU=avgU-ui,lapV=avgV-vi,lapW=avgW-wi;
        let outU=ui,outV=vi,outW=wi,outS=si;
        const isProbe=i===probeId;

        if(model==="coral"){
          const open=1-si;
          const dU=rate*open*.8*lapU,dV=rate*open*.4*lapV;
          const react=rate*ui*vi*vi,supply=rate*feed*(1-ui),decay=rate*(feed+kill)*vi;
          outU=ui+dU-react+supply;
          outV=vi+dV+react-decay;
          outW=wi+.02*lapW;
          outS=si;
          if(isProbe){
            probeTerms.push(
              {code:"diffV",label:["形态扩散 0.4·∇²V","Morphogen diffusion"],amount:dV},
              {code:"react",label:["自催化反应 +U·V²","Autocatalysis +U·V²"],amount:react},
              {code:"decay",label:["衰减消耗 −(F+K)·V","Decay −(F+K)·V"],amount:-decay}
            );
          }
        }else if(model==="planet"){
          const land=si>=.45?1:0,ocean=1-land,highland=Math.max(0,si-.45);
          const insol=feed*Math.pow(Math.max(0,Math.cos(lat)),1.15);
          const eqTemp=clamp(insol-.24*highland-.14*ui,0,1);
          outV=vi+rate*.24*lapV+.09*(eqTemp-vi);
          outU=ui+rate*.28*lapU+.08*ocean*vi*(1-ui)-kill*ui*(1+1.5*highland);
          const suit=Math.max(0,1-3.0*(vi-.52)**2)*ui;
          const seedDiff=.06*land*lapW,grow=.12*land*suit*(1-wi),stress=land?.05*wi*(1-suit):0;
          outW=land?(wi+seedDiff+grow-stress):0;
          outS=si;
          if(isProbe){
            if(land){
              probeTerms.push(
                {code:"seed",label:["种子扩散","Seed diffusion"],amount:seedDiff},
                {code:"grow",label:["温湿生境生长","Biome growth"],amount:grow},
                {code:"stress",label:["旱寒退化损耗","Climate stress"],amount:-stress}
              );
            }else{
              probeTerms.push({code:"ocean",label:["海洋区域无陆生植被","Ocean cell (no land biome)"],amount:-wi});
            }
          }
        }else if(model==="swarm"){
          const dDiff=.22*lapU,dEvap=-kill*ui;
          outU=(1-si)*(ui+dDiff+dEvap);
          const regrow=.005*(1-si)*Math.max(0,.35-vi);
          outV=vi+.03*lapV+regrow;
          outW=0;
          outS=si;
          if(isProbe){
            probeTerms.push(
              {code:"diff",label:["信息素扩散 0.22·∇²U","Trail diffusion"],amount:(1-si)*dDiff},
              {code:"evap",label:["自然挥发 −K·U","Evaporation −K·U"],amount:(1-si)*dEvap}
            );
            if(si>0)probeTerms.push({code:"wall",label:["障碍阻断","Barrier block"],amount:-si*ui});
          }
        }else if(model==="gravity"){
          const nx=(x+.5)/N,ny=(y+.5)/N;
          const binary=feed>=.65;
          const coreMass=binary
            ?.62*Math.exp(-140*((nx-.37)**2+(ny-.5)**2))+.62*Math.exp(-140*((nx-.63)**2+(ny-.5)**2))
            :.92*Math.exp(-120*((nx-.5)**2+(ny-.5)**2));
          outU=ui+.88*lapU+feed*.28*vi-.015*ui;
          outV=clamp(coreMass,0,1);
          const gx=.5*(u[iR]-u[iL]),gy=.5*(u[iD]-u[iU]);
          outW=clamp(Math.hypot(gx,gy)*9.5,0,1);
          const avgS=.25*(s[iL]+s[iR]+s[iU]+s[iD]);
          const dDiff=.14*(avgS-si),dFade=-kill*si;
          outS=si+dDiff+dFade;
          if(isProbe){
            probeTerms.push(
              {code:"diff",label:["星云扩散 0.14·∇²S","Nebula diffusion"],amount:dDiff},
              {code:"fade",label:["辉光衰减 −K·S","Trail fade −K·S"],amount:dFade}
            );
          }
        }else if(model==="atmosphere"){
          const gx=x-wi*rate*1.6,gy=y-si*rate*1.6;
          const x0=Math.floor(gx),y1=Math.floor(gy),fx=gx-x0,fy=gy-y1;
          const ax=wrapIdx(x0,N,boundary),bx=wrapIdx(x0+1,N,boundary);
          const ay=wrapIdx(y1,N,boundary)*N,by=wrapIdx(y1+1,N,boundary)*N;
          const advU=(1-fx)*(1-fy)*u[ay+ax]+fx*(1-fy)*u[ay+bx]+(1-fx)*fy*u[by+ax]+fx*fy*u[by+bx];
          const advV=(1-fx)*(1-fy)*v[ay+ax]+fx*(1-fy)*v[ay+bx]+(1-fx)*fy*v[by+ax]+fx*fy*v[by+bx];
          const dAdv=advU-ui,dDiff=.12*lapU;
          outU=advU+dDiff;
          outV=advV+.08*lapV;
          const gradVx=.5*(v[iR]-v[iL]),gradVy=.5*(v[iD]-v[iU]);
          const avgS=.25*(s[iL]+s[iR]+s[iU]+s[iD]);
          outW=(1-kill)*(wi+.18*(avgW-wi))+feed*.14*(-gradVy);
          outS=(1-kill)*(si+.18*(avgS-si))+feed*.14*(gradVx);
          if(isProbe){
            probeTerms.push(
              {code:"adv",label:["矢量风平流搬运","Vector advection"],amount:dAdv},
              {code:"diff",label:["湍流扩散 0.12·∇²U","Turbulent diffusion"],amount:dDiff}
            );
          }
        }else if(model==="nebula"){
          const nextV=waveVelocity(vi,wi,wave,kill,lapU,4,isProbe?probeTerms:null);
          outU=ui+nextV;outV=nextV;outW=wi;
          outS=clamp(outU*outU+outV*outV,0,1);
        }else{
          outU=ui+feed*lapU;outV=vi+.14*lapV;outW=wi;outS=si;
        }

        if(fnU||fnV||inputsOnly){
          cellCtx.x=(x+.5)/N;cellCtx.y=(y+.5)/N;
          cellCtx.u=ui;cellCtx.v=vi;cellCtx.w=wi;cellCtx.s=si;
          cellCtx.nu=avgU;cellCtx.nv=avgV;cellCtx.nw=avgW;
          cellCtx.lapU=lapU;cellCtx.lapV=lapV;cellCtx.wx=wi;cellCtx.wy=si;
          if(inputsOnly)return cellCtx;
          if(fnU){
            cellCtx.env=ui;cellCtx.n=avgU;
            const raw=fnU(cellCtx);
            if(!Number.isFinite(raw))throw Object.assign(new RangeError("Invalid U at #"+i),{field:"u",id:i});
            outU=raw;
            if(isProbe&&models[model].defaultView===0){
              probeTerms.length=0;
              probeTerms.push({code:"rule",label:["自定公式 U","Custom rule U"],amount:raw-ui});
            }
          }
          if(fnV){
            cellCtx.env=vi;cellCtx.n=avgV;
            const raw=fnV(cellCtx);
            if(!Number.isFinite(raw))throw Object.assign(new RangeError("Invalid V at #"+i),{field:"v",id:i});
            outV=raw;
            if(isProbe&&models[model].defaultView===1){
              probeTerms.length=0;
              probeTerms.push({code:"rule",label:["自定公式 V","Custom rule V"],amount:raw-vi});
            }
          }
        }

        const cU=spec[0].clamped?clamp(outU,spec[0].min,spec[0].max):outU;
        const cV=spec[1].clamped?clamp(outV,spec[1].min,spec[1].max):outV;
        const cW=spec[2].clamped?clamp(outW,spec[2].min,spec[2].max):outW;
        const cS=spec[3].clamped?clamp(outS,spec[3].min,spec[3].max):outS;
        if(isProbe){
          const idx=models[model].defaultView;
          const vals=[ui,vi,wi,si],raws=[outU,outV,outW,outS],clamps=[cU,cV,cW,cS];
          probeBefore=vals[idx];probeAfter=clamps[idx];
          if(Math.abs(clamps[idx]-raws[idx])>1e-9){
            probeTerms.push({code:"clip",label:["边界范围修正","Range clamp"],amount:clamps[idx]-raws[idx]});
          }
          if(local)return {explanation:probeReport(probeId,state.tick,model,probeBefore,probeAfter,probeTerms)};
        }
        nuArr[i]=cU;nvArr[i]=cV;nwArr[i]=cW;nsArr[i]=cS;
      }
    }

    // Bidirectional Eulerian-Lagrangian coupling for autonomous agents (O(M) spatial binning)
    /** @type {Agents|null} */
    let nextAgents=null;
    /** @type {Uint16Array|null} */
    let nextCounts=null;
    if(state.agents){
      const count=state.agents.x.length;
      nextAgents={
        x:new Float32Array(count),y:new Float32Array(count),
        vx:new Float32Array(count),vy:new Float32Array(count),
        heading:new Float32Array(count),energy:new Float32Array(count)
      };
      if(model==="swarm"){
        nextCounts=new Uint16Array(n);
        const sensorAngle=.52,turnAngle=.44,sensorDist=2.6,stepDist=rate*.85;
        let probeDeposit=0,probeVisitors=0;
        /** @param {number} px @param {number} py */
        const sampleSignal=(px,py)=>{
          const sx=wrapIdx(Math.floor(px),N,boundary),sy=wrapIdx(Math.floor(py),N,boundary);
          const idx=sy*N+sx;
          return nuArr[idx]+.85*nvArr[idx]-2.2*nsArr[idx];
        };
        for(let k=0;k<count;k++){
          const ax=state.agents.x[k],ay=state.agents.y[k];
          let h=state.agents.heading[k];
          const sF=sampleSignal(ax+Math.cos(h)*sensorDist,ay+Math.sin(h)*sensorDist);
          const sL=sampleSignal(ax+Math.cos(h-sensorAngle)*sensorDist,ay+Math.sin(h-sensorAngle)*sensorDist);
          const sR=sampleSignal(ax+Math.cos(h+sensorAngle)*sensorDist,ay+Math.sin(h+sensorAngle)*sensorDist);
          if(sF>=sL&&sF>=sR){
            // slight deterministic weave
            h+=(((k+state.tick)%3)-1)*.03;
          }else if(sL>sR){
            h-=turnAngle;
          }else if(sR>sL){
            h+=turnAngle;
          }else{
            h+=((k+state.tick)&1?1:-1)*turnAngle;
          }
          let vx=Math.cos(h)*stepDist,vy=Math.sin(h)*stepDist;
          let nx=ax+vx,ny=ay+vy;
          if(boundary==="torus"){nx=((nx%N)+N)%N;ny=((ny%N)+N)%N;}
          else{
            if(nx<0||nx>=N){h=Math.PI-h;vx=-vx;nx=clamp(nx,0,N-.001);}
            if(ny<0||ny>=N){h=-h;vy=-vy;ny=clamp(ny,0,N-.001);}
          }
          const ni=wrapIdx(Math.floor(ny),N,boundary)*N+wrapIdx(Math.floor(nx),N,boundary);
          if(nsArr[ni]>.5){
            // Bounce off painted obstacle wall
            h+=Math.PI*.75+((k&1)?1:-1)*.3;
            nx=ax;ny=ay;vx=0;vy=0;
          }
          const fi=wrapIdx(Math.floor(ny),N,boundary)*N+wrapIdx(Math.floor(nx),N,boundary);
          nextAgents.x[k]=nx;nextAgents.y[k]=ny;nextAgents.vx[k]=vx;nextAgents.vy[k]=vy;
          nextAgents.heading[k]=h;
          const eat=Math.min(nvArr[fi],.032);
          nvArr[fi]-=eat;
          const eng=clamp(state.agents.energy[k]*.965+eat*4.8,.15,1);
          nextAgents.energy[k]=eng;
          nextCounts[fi]++;
          const beforeU=nuArr[fi];
          nuArr[fi]=clamp(beforeU+feed*.34*eng,0,1);
          if(fi===probeId){
            probeDeposit+=nuArr[fi]-beforeU;
            probeVisitors++;
          }
        }
        for(let i=0;i<n;i++)nwArr[i]=clamp(nextCounts[i]/4,0,1);
        if(probeId>=0&&models[model].defaultView===0&&Math.abs(probeDeposit)>1e-9){
          probeTerms.push({
            code:"agent",
            label:["集群个体沉积 ("+probeVisitors+"只)","Swarm deposit ("+probeVisitors+")"],
            amount:probeDeposit
          });
          probeAfter=nuArr[probeId];
        }
      }else if(model==="gravity"){
        nextCounts=new Uint16Array(n);
        let probeTrail=0,probeStars=0;
        for(let k=0;k<count;k++){
          const ax=state.agents.x[k],ay=state.agents.y[k];
          const cx=wrapIdx(Math.floor(ax),N,boundary),cy=wrapIdx(Math.floor(ay),N,boundary);
          const iL=cy*N+wrapIdx(cx-1,N,boundary),iR=cy*N+wrapIdx(cx+1,N,boundary);
          const iU=wrapIdx(cy-1,N,boundary)*N+cx,iD=wrapIdx(cy+1,N,boundary)*N+cx;
          const gx=.5*(nuArr[iR]-nuArr[iL]),gy=.5*(nuArr[iD]-nuArr[iU]);
          let vx=(state.agents.vx[k]+gx*feed*rate*4.2)*.996;
          let vy=(state.agents.vy[k]+gy*feed*rate*4.2)*.996;
          const spd=Math.hypot(vx,vy);
          if(spd>1.8){vx*=1.8/spd;vy*=1.8/spd;}
          let nx=ax+vx*rate*.65,ny=ay+vy*rate*.65;
          if(boundary==="torus"){nx=((nx%N)+N)%N;ny=((ny%N)+N)%N;}
          else{
            if(nx<0||nx>=N){vx*=-.7;nx=clamp(nx,0,N-.001);}
            if(ny<0||ny>=N){vy*=-.7;ny=clamp(ny,0,N-.001);}
          }
          const fi=wrapIdx(Math.floor(ny),N,boundary)*N+wrapIdx(Math.floor(nx),N,boundary);
          nextAgents.x[k]=nx;nextAgents.y[k]=ny;nextAgents.vx[k]=vx;nextAgents.vy[k]=vy;
          nextAgents.heading[k]=Math.atan2(vy,vx);
          const eng=clamp(.78*state.agents.energy[k]+.22*Math.min(1,spd*.9+nwArr[fi]*.5),.25,1);
          nextAgents.energy[k]=eng;
          nextCounts[fi]++;
          nvArr[fi]=clamp(nvArr[fi]+.06,0,1);
          const beforeS=nsArr[fi];
          nsArr[fi]=clamp(beforeS+.15*eng,0,1);
          if(fi===probeId){
            probeTrail+=nsArr[fi]-beforeS;
            probeStars++;
          }
        }
        if(probeId>=0&&models[model].defaultView===3&&Math.abs(probeTrail)>1e-9){
          probeTerms.push({
            code:"star",
            label:["轨道星尘点亮 ("+probeStars+"颗)","Orbital stars ("+probeStars+")"],
            amount:probeTrail
          });
          probeAfter=nsArr[probeId];
        }
      }else{
        for(let k=0;k<count;k++){
          const ax=state.agents.x[k],ay=state.agents.y[k];
          const cx=wrapIdx(Math.floor(ax),N,boundary),cy=wrapIdx(Math.floor(ay),N,boundary);
          const ci=cy*N+cx;
          const vx=nwArr[ci]*rate*1.2,vy=nsArr[ci]*rate*1.2;
          let nx=ax+vx,ny=ay+vy;
          if(boundary==="torus"){nx=((nx%N)+N)%N;ny=((ny%N)+N)%N;}
          else{nx=clamp(nx,0,N-.001);ny=clamp(ny,0,N-.001);}
          nextAgents.x[k]=nx;nextAgents.y[k]=ny;nextAgents.vx[k]=vx;nextAgents.vy[k]=vy;
          nextAgents.heading[k]=Math.atan2(vy,vx);
          nextAgents.energy[k]=clamp(.85*state.agents.energy[k]+.15*nvArr[ci],.1,1);
          const ni=wrapIdx(Math.floor(ny),N,boundary)*N+wrapIdx(Math.floor(nx),N,boundary);
          nuArr[ni]=clamp(nuArr[ni]+.04*nextAgents.energy[k],0,1);
          if(ni===probeId&&models[model].defaultView===0){
            const delta=nuArr[ni]-probeAfter;
            if(Math.abs(delta)>1e-9){
              probeTerms.push({code:"agent",label:["浮标个体反馈","Agent deposit"],amount:delta});
              probeAfter=nuArr[ni];
            }
          }
        }
      }
    }

    const next={tick:state.tick+1,topology:"grid",size:N,count:n,channels:[nuArr,nvArr,nwArr,nsArr],agents:nextAgents,agentCounts:nextCounts};
    if(probeId>=0){
      return {next,explanation:probeReport(probeId,state.tick,model,probeBefore,probeAfter,probeTerms)};
    }
    return next;
  }
  function ruleInputs(state,recipe,cellId,which){
    if(!Number.isInteger(cellId)||cellId<0||cellId>=state.count)throw new RangeError("Cell");
    if(which!=="u"&&which!=="v")throw new RangeError("Rule");
    const cell=evolve(state,recipe,cellId,true,true);
    cell.env=cell[which];cell.n=cell["n"+which];
    return cell;
  }
  /** @param {State} state @param {Recipe} recipe @param {number} cellId */
  function explain(state,recipe,cellId){
    if(!Number.isInteger(cellId)||cellId<0||cellId>=state.count)throw new RangeError("Cell");
    // Particle deposits require the complete field. Other probes depend only on one cell and its neighbors.
    return evolve(state,recipe,cellId,!state.agents).explanation;
  }
  /** @param {State} state @param {number} channel */
  function stats(state,channel){
    const row=state.channels[channel];
    let sum=0,lo=Infinity,hi=-Infinity;
    for(let i=0;i<row.length;i++){
      const x=row[i];sum+=x;if(x<lo)lo=x;if(x>hi)hi=x;
    }
    return {mean:sum/row.length,min:lo,max:hi,sum};
  }
  /** @param {State} state @param {number} channel @param {number} cx @param {number} cy @param {number} radius @param {number} value @param {Boundary} boundary */
  function paint(state,channel,cx,cy,radius,value,boundary){
    if(state.topology==="icosphere")return paintCell(state,channel,cx,radius,value,boundary);
    const N=state.size,row=state.channels[channel];
    const r=Math.max(0,Math.min(Math.floor(N/3),Math.round(radius)));
    for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      if(dx*dx+dy*dy>r*r+.25)continue;
      const x=wrapIdx(cx+dx,N,boundary),y=wrapIdx(cy+dy,N,boundary);
      row[y*N+x]=value;
    }
    return null;
  }
  /** @param {State} state @param {number} channel @param {number} cellId @param {number} hops @param {number} value @param {Boundary} boundary */
  function paintCell(state,channel,cellId,hops,value,boundary){
    if(state.topology==="icosphere"){
      const mesh=UniverseSpace.icosphere(state.size);
      const row=state.channels[channel];
      for(const id of UniverseSpace.neighborhood(mesh,cellId,Math.max(0,Math.min(3,Math.round(hops))))){
        row[id]=value;
      }
      return null;
    }
    if(state.topology==="voxel"){
      const D=state.size,plane=D*D,row=state.channels[channel];
      const cz=Math.floor(cellId/plane),rem=cellId%plane,cy=Math.floor(rem/D),cx=rem%D;
      const r=Math.max(0,Math.min(Math.floor(D/3),Math.round(hops)));
      for(let dz=-r;dz<=r;dz++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
        if(dx*dx+dy*dy+dz*dz>r*r+.25)continue;
        const x=wrapIdx(cx+dx,D,boundary),y=wrapIdx(cy+dy,D,boundary),z=wrapIdx(cz+dz,D,boundary);
        row[(z*D+y)*D+x]=value;
      }
      return null;
    }
    const N=state.size;
    return paint(state,channel,cellId%N,Math.floor(cellId/N),hops,value,boundary);
  }
  /** @param {State} state @returns {Float32Array} */
  function packRGBA(state){
    const [u,v,w,s]=state.channels,n=u.length,out=new Float32Array(n*4);
    for(let i=0;i<n;i++){out[i*4]=u[i];out[i*4+1]=v[i];out[i*4+2]=w[i];out[i*4+3]=s[i];}
    return out;
  }
  /** @param {State} state @param {Float32Array|null} rgba */
  function checkedRGBA(state,rgba){
    if(!(rgba instanceof Float32Array)||rgba.length!==state.count*4)throw new RangeError("RGBA size");
    for(let i=0;i<rgba.length;i++){
      if(!(rgba[i]>=-1&&rgba[i]<=1))throw new RangeError("Invalid GPU state");
    }
    return rgba;
  }
  /** @param {State} state @param {Float32Array} rgba */
  function writeRGBA(state,rgba){
    const [u,v,w,s]=state.channels,n=u.length;
    for(let i=0;i<n;i++){u[i]=rgba[i*4];v[i]=rgba[i*4+1];w[i]=rgba[i*4+2];s[i]=rgba[i*4+3];}
  }
  /** @param {State} state @param {Float32Array} rgba */
  function unpackRGBA(state,rgba){
    writeRGBA(state,checkedRGBA(state,rgba));
  }
  /** @param {State} a @param {State} b @param {Float32Array|null} rawA @param {Float32Array|null} rawB */
  function unpackPairRGBA(a,b,rawA,rawB){
    const left=checkedRGBA(a,rawA),right=checkedRGBA(b,rawB);
    writeRGBA(a,left);writeRGBA(b,right);
  }
  /** @param {State} cpu @param {Float32Array} gpuRgba @param {number} channel */
  function compareBackends(cpu,gpuRgba,channel){
    const row=cpu.channels[channel];
    let maxDiff=0,sumDiff=0,index=0;
    for(let i=0;i<row.length;i++){
      const d=Math.abs(row[i]-gpuRgba[i*4+channel]);
      if(!Number.isFinite(d))throw new RangeError("Invalid GPU comparison");
      if(d>maxDiff){maxDiff=d;index=i;}
      sumDiff+=d;
    }
    return {maxDiff,meanDiff:sumDiff/row.length,index};
  }
  /** @param {State} a @param {State} b @param {Recipe} recipeA @param {Recipe} recipeB */
  function csv(a,b,recipeA,recipeB){
    const names=models[recipeA.model].channels.map(c=>c.name);
    const header=["tick","side","topology","cells","agents",...names.map(k=>k+"_mean"),...names.map(k=>k+"_min"),...names.map(k=>k+"_max"),"feed","kill","rate"];
    const row=(st,side,r)=>[
      st.tick,side,st.topology,st.count,st.agents?st.agents.x.length:0,
      ...names.map((_,i)=>stats(st,i).mean),
      ...names.map((_,i)=>stats(st,i).min),
      ...names.map((_,i)=>stats(st,i).max),
      r.params.feed,r.params.kill,r.params.rate
    ].join(",");
    return [header.join(","),row(a,"A",recipeA),row(b,"B",recipeB)].join("\r\n")+"\r\n";
  }

  /** Escape HTML text safely. @param {string} str */
  function escHtml(str){
    return String(str).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      .replaceAll('"',"&quot;").replaceAll("'","&#39;");
  }
  /** Validate inline raster data URL. @param {string} url */
  function checkRaster(url){
    if(typeof url!=="string"||!/^data:image\/(?:png|webp|jpeg);base64,[a-zA-Z0-9+/]+={0,2}$/.test(url))
      throw new Error("Invalid raster image");
    return url;
  }
  /** Build a self-contained offline HTML exhibit with interactive multi-frame timeline playback,
   * A/B trend chart, single-cell budget proof, and reproducible JSON.
   * @param {{stateA:State,stateB:State,recipeA:Recipe,recipeB:Recipe,view:Record<string,unknown>,
   *   shotA:string,shotB:string,english:boolean,theme?:string,session?:object,
   *   frames?:{tick:number,shotA:string,shotB:string,meanA:number,meanB:number}[]}} input */
  function exhibit({stateA,stateB,recipeA,recipeB,view,shotA,shotB,english,theme,frames,session}){
    const chIdx=Number.isInteger(view.channel)?view.channel:models[recipeB.model].defaultView;
    const rawFrames=Array.isArray(frames)&&frames.length
      ?frames.map(f=>({tick:f.tick,shotA:checkRaster(f.shotA),shotB:checkRaster(f.shotB),meanA:Number(f.meanA),meanB:Number(f.meanB)}))
      :[{tick:stateB.tick,shotA:checkRaster(shotA),shotB:checkRaster(shotB),meanA:stats(stateA,chIdx).mean,meanB:stats(stateB,chIdx).mean}];
    const last=rawFrames[rawFrames.length-1];
    const t=(zh,en)=>english?en:zh;
    const spec=models[recipeB.model];
    const title=t(...spec.name);
    const isPaper=theme==="paper"||view.lens==="ink"||view.lens==="engraving";
    const topoLabel=recipeB.topology==="icosphere"
      ?t("均匀二十面体球面 L"+recipeB.size+" ("+stateB.count+"胞)","Geodesic icosphere L"+recipeB.size+" ("+stateB.count+" cells)")
      :recipeB.topology==="voxel"
      ?t("3D 体素立方 "+recipeB.size+"³ ("+stateB.count+"体素)","3D Voxel volume "+recipeB.size+"³ ("+stateB.count+" voxels)")
      :recipeB.size+"×"+recipeB.size+" ("+(recipeB.boundary==="torus"?t("环面","Torus"):t("反射边界","Clamp"))+")";
    const agentTag=stateB.agents?" · "+stateB.agents.x.length+t("个体"," agents"):"";
    const chRows=spec.channels.map((c,i)=>{
      const mA=stats(stateA,i).mean,mB=stats(stateB,i).mean,d=mB-mA;
      return `<tr><th>${escHtml(t(...c.label))}</th><td>${mA.toFixed(4)}</td><td>${mB.toFixed(4)}</td><td>${(d>=0?"+":"")+d.toFixed(4)}</td></tr>`;
    }).join("");
    const paramRows=Object.entries(spec.paramMeta).map(([k,[zh,en]])=>
      `<tr><th>${escHtml(t(zh,en))}</th><td>${recipeA.params[k]}</td><td>${recipeB.params[k]}</td></tr>`
    ).join("");
    const probe=Number.isInteger(view.probe)&&view.probe>=0&&view.probe<stateB.count?view.probe:0;
    const info=explain(stateB,recipeB,probe);
    const termRows=info.terms.map(item=>
      `<tr><th>${escHtml(t(...item.label))}</th><td>${(item.amount>=0?"+":"")+item.amount.toFixed(6)}</td></tr>`
    ).join("")+`<tr><th>${escHtml(t("单步净变化","Net Δ"))}</th><td><strong>${(info.delta>=0?"+":"")+info.delta.toFixed(6)}</strong></td></tr>`;
    const ruleLines=[recipeB.rules.u?`U = ${recipeB.rules.u}`:"",recipeB.rules.v?`V = ${recipeB.rules.v}`:""].filter(Boolean);
    session??={version:"occ-universe-1",model:recipeB.model,recipeA,recipeB,steps:stateB.tick,view};
    const safeJson=JSON.stringify(session).replaceAll("<","\\u003c");
    const safeFrames=JSON.stringify(rawFrames).replaceAll("<","\\u003c");
    const fileName=`occ-universe-${recipeB.model}-t${stateB.tick}.json`;
    const endScript="</scr"+"ipt>";
    const multi=rawFrames.length>1;
    const colA=isPaper?"#2e6e68":"#6ef0d2",colB=isPaper?"#b8422b":"#ffd187";
    let trendSvg="";
    if(multi){
      const vals=rawFrames.flatMap(f=>[f.meanA,f.meanB]);
      let lo=Math.min(...vals),hi=Math.max(...vals);
      if(hi-lo<1e-4){lo-=.05;hi+=.05;}
      const xOf=i=>16+528*i/(rawFrames.length-1);
      const yOf=v=>82-68*(v-lo)/(hi-lo);
      const poly=key=>rawFrames.map((f,i)=>xOf(i).toFixed(1)+","+yOf(f[key]).toFixed(1)).join(" ");
      const dots=rawFrames.map((f,i)=>`<g data-i="${i}" style="cursor:pointer"><circle cx="${xOf(i).toFixed(1)}" cy="${yOf(f.meanA).toFixed(1)}" r="4.5" fill="${colA}"/><circle cx="${xOf(i).toFixed(1)}" cy="${yOf(f.meanB).toFixed(1)}" r="4.5" fill="${colB}"/></g>`).join("");
      trendSvg=`<div class="tl-bar"><button id="ex-play" type="button">▶ ${escHtml(t("播放演化","Play"))}</button><input id="ex-tl" type="range" min="0" max="${rawFrames.length-1}" value="${rawFrames.length-1}"><output id="ex-tick">t ${last.tick}</output></div>
<svg id="ex-svg" viewBox="0 0 560 96" role="img" aria-label="Trend"><path d="M16 14H544M16 48H544M16 82H544" stroke="${isPaper?"#cfc4ab":"#243b48"}"/><polyline fill="none" stroke="${colA}" stroke-width="2.2" points="${poly("meanA")}"/><polyline fill="none" stroke="${colB}" stroke-width="2.2" points="${poly("meanB")}"/><line id="ex-cur" x1="${xOf(rawFrames.length-1).toFixed(1)}" y1="8" x2="${xOf(rawFrames.length-1).toFixed(1)}" y2="88" stroke="${isPaper?"#1b2c34":"#e5f1f5"}" stroke-dasharray="3 3"/>${dots}</svg>`;
    }
    return `<!doctype html>
<html lang="${english?"en":"zh-CN"}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>OCC · ${escHtml(title)} · t ${stateB.tick}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:${isPaper?"#f3ede0":"#060e18"};color:${isPaper?"#1b2c34":"#e0edf0"};font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;padding:22px}
main{max-width:980px;margin:0 auto}h1{margin:0 0 4px;font-size:22px}h2{font-size:15px;margin:22px 0 8px;color:${colB}}
.meta{color:${isPaper?"#56666d":"#9eb6c3"};font-size:13px;margin-bottom:16px}.shots{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px}
figure{margin:0;background:${isPaper?"#ebe3d0":"#0e1d2c"};border:1px solid ${isPaper?"#cfc4ab":"#243b48"};border-radius:12px;padding:10px}figure img{width:100%;display:block;border-radius:8px}
figcaption{margin-top:8px;font:12px Consolas,system-ui,monospace;color:${isPaper?"#2a3d46":"#c2d7e2"}}
.tl-bar{display:flex;align-items:center;gap:10px;margin:14px 0 8px;flex-wrap:wrap}.tl-bar input{flex:1;min-width:140px;accent-color:${colA}}.tl-bar output{font:600 13px Consolas,monospace;min-width:56px}
#ex-svg{width:100%;height:96px;display:block;background:${isPaper?"#ebe3d0":"#0b1826"};border:1px solid ${isPaper?"#cfc4ab":"#243b48"};border-radius:10px;margin-bottom:10px}
table{width:100%;border-collapse:collapse;background:${isPaper?"#ebe3d0":"#0e1d2c"};border:1px solid ${isPaper?"#cfc4ab":"#243b48"};border-radius:8px;overflow:hidden;font-variant-numeric:tabular-nums}
th,td{padding:7px 10px;border-bottom:1px solid ${isPaper?"#d8ceb8":"#203848"};text-align:right;font-size:13px}th:first-child,td:first-child{text-align:left}
pre{background:${isPaper?"#e5dcc6":"#0b1a25"};border:1px solid ${isPaper?"#cfc4ab":"#243b48"};border-radius:8px;padding:10px;overflow:auto;font:12px/1.5 Consolas,monospace}
button{padding:7px 14px;border:0;border-radius:8px;background:${colA};color:${isPaper?"#fdf9f0":"#072026"};font-weight:650;cursor:pointer}
</style>
</head>
<body><main>
<h1>${escHtml(title)}</h1>
<div class="meta">OCC · ${escHtml(topoLabel)}${escHtml(agentTag)} · ${escHtml(t("种子 ","Seed "))}${recipeB.seed} · t ${stateB.tick}</div>
<div class="shots">
  <figure><img id="ex-a" src="${last.shotA}" alt="A"><figcaption id="ex-ca">${escHtml(t("A 案（基准）","Plan A (Control)"))} · μ ${last.meanA.toFixed(4)}</figcaption></figure>
  <figure><img id="ex-b" src="${last.shotB}" alt="B"><figcaption id="ex-cb">${escHtml(t("B 案（实验）","Plan B (Experiment)"))} · μ ${last.meanB.toFixed(4)}</figcaption></figure>
</div>
${trendSvg}
<h2>${escHtml(t("多维场均值对照","Multi-field Means"))}</h2>
<table><thead><tr><th>${escHtml(t("通道","Channel"))}</th><th>A</th><th>B</th><th>B − A</th></tr></thead><tbody>${chRows}</tbody></table>
<h2>${escHtml(t("单胞收支拆账 · B #","Single-cell Budget · B #"))}${probe}</h2>
<table><thead><tr><th>${escHtml(t("作用项","Term"))}</th><th>${escHtml(t("增量 Δ","Delta"))}</th></tr></thead><tbody>${termRows}</tbody></table>
<h2>${escHtml(t("参数与自定义规则","Parameters & Rules"))}</h2>
<table><thead><tr><th>${escHtml(t("参数","Parameter"))}</th><th>A</th><th>B</th></tr></thead><tbody>${paramRows}</tbody></table>
${ruleLines.length?`<pre>${escHtml(ruleLines.join("\n"))}</pre>`:""}
<p class="meta">${escHtml(t("色标曲线：","Color curve: "))}<code>${escHtml(String(view.curve||"x"))}</code></p>
<button id="dl" type="button">${escHtml(t("下载可复验现场 JSON","Download reproducible JSON"))}</button>
<script id="occ-session" type="application/json">${safeJson}${endScript}
<script id="occ-frames" type="application/json">${safeFrames}${endScript}
<script>(()=>{const frames=JSON.parse(document.getElementById("occ-frames").textContent),tl=document.getElementById("ex-tl"),play=document.getElementById("ex-play"),cur=document.getElementById("ex-cur"),lblA=${JSON.stringify(t("A 案（基准）","Plan A (Control)"))},lblB=${JSON.stringify(t("B 案（实验）","Plan B (Experiment)"))};let idx=frames.length-1,timer=0;function show(i){idx=Math.max(0,Math.min(frames.length-1,i));const f=frames[idx];document.getElementById("ex-a").src=f.shotA;document.getElementById("ex-b").src=f.shotB;document.getElementById("ex-ca").textContent=lblA+" · μ "+f.meanA.toFixed(4);document.getElementById("ex-cb").textContent=lblB+" · μ "+f.meanB.toFixed(4);if(tl){tl.value=String(idx);document.getElementById("ex-tick").textContent="t "+f.tick;}if(cur&&frames.length>1){const x=(16+528*idx/(frames.length-1)).toFixed(1);cur.setAttribute("x1",x);cur.setAttribute("x2",x);}}if(tl){tl.oninput=()=>show(Number(tl.value));document.querySelectorAll("#ex-svg g[data-i]").forEach(g=>g.onclick=()=>show(Number(g.dataset.i)));}if(play){play.onclick=()=>{if(timer){clearInterval(timer);timer=0;play.textContent=${JSON.stringify("▶ "+t("播放演化","Play"))};return;}play.textContent=${JSON.stringify("Ⅱ "+t("暂停","Pause"))};timer=setInterval(()=>show((idx+1)%frames.length),700);};}document.getElementById("dl").onclick=()=>{const b=new Blob([document.getElementById("occ-session").textContent],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=${JSON.stringify(fileName)};a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3);};})();${endScript}
</main></body></html>`;
  }

  // Frozen frame handles expose copies only. Typed arrays stay private across timelines and undo stacks.
  const historyStates=new WeakMap();
  /** @param {State} a @param {State} b @param {unknown} [meta] */
  function historyFrame(a,b,meta){
    const states={a:clone(a),b:clone(b)};
    const meansOf=st=>Object.freeze(st.channels.map((_,i)=>stats(st,i).mean));
    const frame=Object.freeze({
      tick:b.tick,meta,meansA:meansOf(a),meansB:meansOf(b),
      get a(){return clone(states.a);},
      get b(){return clone(states.b);}
    });
    historyStates.set(frame,states);
    return frame;
  }
  /** @param {number} level @param {number} bins */
  function equatorBins(level,bins){
    const mesh=UniverseSpace.icosphere(level);
    const latCut=Math.max(.26,1.6/Math.sqrt(mesh.count));
    const cells=Array.from({length:bins},()=>[]);
    for(let i=0;i<mesh.count;i++){
      if(Math.abs(mesh.lat[i])>latCut)continue;
      const bin=clamp(Math.floor((mesh.lon[i]/(Math.PI*2)+.5)*bins),0,bins-1);
      cells[bin].push(i);
    }
    // Longitude is periodic. Empty bins borrow the nearest sampled band on either side.
    return cells.map((ids,i)=>{
      if(ids.length)return ids;
      for(let d=1;d<bins;d++){
        const left=cells[(i-d+bins)%bins],right=cells[(i+d)%bins];
        if(left.length)return left;
        if(right.length)return right;
      }
      return ids;
    });
  }

  /** Bounded timeline. The caller owns immutable metadata for each checkpoint.
   * @param {State} stateA @param {State} stateB @param {number} [limit] @param {unknown} [meta] */
  function createTimeline(stateA,stateB,limit=64,meta){
    const maxFrames=Math.max(2,Math.min(256,Math.floor(limit)));
    const frames=[historyFrame(stateA,stateB,meta)];
    let cursor=0;
    let equator=null,level=0;
    function frameAt(idx){
      if(!Number.isInteger(idx)||idx<0||idx>=frames.length)throw new RangeError("Timeline index");
      return frames[idx];
    }
    return {
      get length(){return frames.length;},
      get cursor(){return cursor;},
      get forked(){return cursor<frames.length-1;},
      /** @param {State} a @param {State} b @param {unknown} [meta] */
      record(a,b,meta){
        if(cursor<frames.length-1)frames.length=cursor+1;
        frames.push(historyFrame(a,b,meta));
        if(frames.length>maxFrames)frames.shift();
        cursor=frames.length-1;
        return cursor;
      },
      /** @param {number} idx */
      seek(idx){
        const f=frameAt(idx);
        cursor=idx;
        return {stateA:f.a,stateB:f.b,tick:f.tick,meta:f.meta};
      },
      frameAt,
      sliceAt(idx,side,channel,bins,slice){
        if(side!=="a"&&side!=="b")throw new RangeError("Timeline side");
        const st=historyStates.get(frameAt(idx))[side];
        const row=st.channels[channel],size=st.size;
        if(st.topology==="icosphere"){
          if(!Number.isInteger(bins)||bins<1)throw new RangeError("Timeline bins");
          if(!equator||level!==size||equator.length!==bins){
            equator=equatorBins(size,bins);
            level=size;
          }
          const out=new Float32Array(bins);
          for(let b=0;b<bins;b++){
            const ids=equator[b];
            let sum=0;
            for(let k=0;k<ids.length;k++)sum+=row[ids[k]];
            out[b]=sum/ids.length;
          }
          return out;
        }
        const mid=Math.floor(size/2);
        const z=st.topology==="voxel"?clamp(slice??mid,0,size-1):0;
        const offset=(z*size+mid)*size;
        return row.slice(offset,offset+size);
      },
      /** @param {number} channel */
      series(channel){
        return {
          ticks:frames.map(f=>f.tick),
          a:frames.map(f=>f.meansA[channel]),
          b:frames.map(f=>f.meansB[channel]),
          cursor
        };
      },
      snapshot(){
        return {limit:maxFrames,cursor,frames:frames.slice()};
      },
      /** @param {{limit:number,cursor:number,frames:{tick:number,a:State,b:State,meta?:unknown}[]}} snap */
      restore(snap){
        const restored=snap.frames.map(f=>historyStates.has(f)?f:historyFrame(f.a,f.b,f.meta));
        frames.splice(0,frames.length,...restored);
        cursor=Math.max(0,Math.min(frames.length-1,snap.cursor));
      }
    };
  }

  return {variables,models,prng,validateRecipe,defaultRecipe,start,clone,waveSpeedSq,step,stepPair,ruleInputs,explain,stats,paint,paintCell,packRGBA,unpackRGBA,unpackPairRGBA,compareBackends,csv,exhibit,createTimeline};
}
const UniverseArena=createUniverseArena();
if(typeof window!=="undefined")Object.assign(window,{UniverseArena});

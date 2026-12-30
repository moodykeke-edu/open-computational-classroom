"use strict";
const WorldView=(()=>{
  const palette=["#61c4dc","#bed781","#71af89","#f3ce8b","#fa976a","#e46461","#ab94ed"];
  const studyPalette=["","#b7c979","","#50b5a9","#f29055","#7763ca"];
  /** @typedef {[number,number]} XY */
  /** @typedef {[number,number,number]} Route */
  /** @typedef {{options:{source:number},tick:number,bed:number[],water:number[],load:number[],traffic:number[],flows:Route[],routes?:Route[]}} FlowFrame */
  /** @typedef {{stage:number[],age:number[],moisture:number[],fitness:number[],options:{source:number}}} Ecology */
  /** @typedef {{frame:FlowFrame,view:"head"|"stream"|"change"|"delta"|"growth"|"fitness"|"forest",eco?:Ecology,season?:"spring"|"summer"|"autumn"|"winter"}} FlowView */
  /** @typedef {{view:"search"|"atlas",start:number,goal:number,passable:boolean[],closed:boolean[],open:boolean[],path:number[],current:number,done:boolean}} Journey */
  /** @typedef {{from:number,to:number,cost:number,accepted:boolean,path:number[]}} Link */
  /** @typedef {{kind:string,parent:number,root:number,distance:number}} Plot */
  /** @typedef {{offset:number[],paths:number[][],rerouted:number[]}} Engineering */
  /** @typedef {{roads:number[],opened:number,closed:number[],engineering?:Engineering}} Adaptive */
  /** @typedef {{from:number[],to:number[],blocked:number,cursor:number,
   * steps:{id:number,parent:number,depth:number,free:number,state:string}[]}} Probe */
  /** @typedef {{mode:"traffic"|"pressure"|"migration",colors:[string,string,string],previous:number[],map?:(value:number)=>number}} Art */
  /** @typedef {{occupied:number[],load:number[],capacity:number,adaptive?:Adaptive,probe?:Probe,art?:Art}} Residents */
  /** @typedef {{plots:Plot[],heights:number[],lanes:XY[],changed:number[],round:number,focus:number,residents?:Residents}} Village */
  /** @typedef {{view:"graph"|"plan"|"atlas",sites:number[],blocked:number[],preferred:number[],owner:number[],segments:XY[],candidates:Link[],index:number,village?:Village}} Network */
  /** @typedef {ReturnType<typeof World.generate>} Run */
  /** @typedef {{roof:"auto"|"gable"|"terrace"|"spire",tree:"mixed"|"pine"|"round"|"blossom",road:"plain"|"stone"|"wood",boats:boolean}} Materials */
  /** @typedef {{yaw:number,tilt:number,zoom:number,dx:number,dy:number,layer:string,finish?:string,materials?:Materials}} Camera */
  /** @typedef {{background:string,primary:string,secondary:string,accent:string,visible:boolean,color:string,width:number,opacity:number}} Style */
  /** @param {unknown} [value] @returns {Materials} */
  function materials(value){
    if(value===undefined)return {roof:"auto",tree:"mixed",road:"plain",boats:true};
    if(!value||typeof value!=="object"||Array.isArray(value)||Reflect.ownKeys(value).length!==4||
      !["roof","tree","road","boats"].every(key=>Object.hasOwn(value,key)))throw new Error("Invalid materials");
    const {roof,tree,road,boats}=/** @type {Record<string,unknown>} */(value);
    if((roof!=="auto"&&roof!=="gable"&&roof!=="terrace"&&roof!=="spire")||
       (tree!=="mixed"&&tree!=="pine"&&tree!=="round"&&tree!=="blossom")||
       (road!=="plain"&&road!=="stone"&&road!=="wood")||typeof boats!=="boolean")throw new Error("Invalid materials");
    return {roof,tree,road,boats};
  }
  /** @param {string} a @param {string} b @param {number} f */
  function mix(a,b,f){
    let value="#";
    for(const i of [1,3,5]){
      const x=parseInt(a.slice(i,i+2),16),y=parseInt(b.slice(i,i+2),16);
      value+=Math.round(x+(y-x)*f).toString(16).padStart(2,"0");
    }
    return value;
  }
  /** @param {HTMLCanvasElement} canvas */
  function create(canvas){
    const context=canvas.getContext("2d");
    if(!context)throw new Error("Canvas unavailable");
    const ctx=context;
    /** @type {{id:number,points:XY[]}[]} */
    const hits=[];
    /** @type {XY[]} */
    let centers=[];
    /** @param {number} x @param {number} y */
    function pick(x,y){
      for(let i=hits.length-1;i>=0;i--){
        const {id,points}=hits[i];
        let inside=false;
        for(let k=0,j=points.length-1;k<points.length;j=k++){
          const [a,b]=points[k],[u,v]=points[j];
          if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside;
        }
        if(inside)return id;
      }
      return -1;
    }
    /** @param {XY[]} pts @param {string} fill @param {string} [stroke] @param {number} [width] @param {number} [id] */
    function poly(pts,fill,stroke="",width=1,id=-1){
      ctx.beginPath();
      for(const [x,y] of pts)ctx.lineTo(x,y);
      ctx.closePath();
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
      if(id>=0)hits.push({id,points:pts});
    }
    /** @param {XY} a @param {XY} b @param {string} stroke @param {number} width */
    function line(a,b,stroke,width){
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
      ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
    }
    /** @param {XY[]} points @param {string} color @param {number} width */
    function brush(points,color,width){
      ctx.beginPath();
      for(const p of points)ctx.lineTo(...p);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} color */
    function oval(x,y,w,h,color){
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
    }
    /** @param {Run} run @param {number[]} masks @param {Camera} camera @param {Style} style
     * @param {number} selected @param {number} hover @param {number} eventIndex
     * @param {number} [quality] @param {FlowView|null} [flow] @param {Journey|null} [route] @param {Network|null} [net] */
    function paint(run,masks,camera,style,selected,hover,eventIndex,quality=0,flow=null,route=null,net=null){
      const material=materials(camera.materials);
      const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height;
      const dpr=quality||Math.min(2,window.devicePixelRatio||1);
      if(!w||!h)return;
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      }
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.lineJoin="round";ctx.lineCap="round";
      hits.length=0;
      const {grid,levels,weights,setup,solution}=run;
      const {finish="coast"}=camera;
      const search=route?.view==="search"||net?.view==="graph"||net?.view==="plan";
      const village=net?.view==="graph"?undefined:net?.village;
      const residents=village?.residents,probe=residents?.probe;
      const art=probe?undefined:residents?.art;
      const adaptive=residents?.adaptive,exits=new Set(adaptive?.roads);
      const engineering=adaptive?.engineering;
      const frame=flow&&engineering?{...flow.frame,bed:flow.frame.bed.map((n,id)=>n+engineering.offset[id])}:flow?.frame;
      /** @param {number} id */
      const atCapacity=id=>residents&&!probe&&!art&&residents.load[id]>=residents.capacity;
      const fullRing="#ff7058";
      const alleys=new Set(village?.lanes.map(pair=>pair[1]));
      const changes=new Set(village?.changed);
      const sites=new Set(net?.sites),blocked=new Set(net?.blocked),preferred=new Set(net?.preferred);
      const paved=new Set(net?.segments.flat());
      const districts=["#357876","#87536a","#476897","#937141","#706296","#4f764f","#8c5749","#476d7c"];
      const territory=new Map(net?.sites.map((id,i)=>[id,districts[i%districts.length]]));
      const census=flow?.view==="growth"||flow?.view==="fitness",forest=!search&&flow?.view==="forest";
      const eco=census||forest?flow?.eco:undefined;
      const season=forest?flow?.season??"summer":undefined;
      const spring=season==="spring",autumn=season==="autumn",winter=season==="winter";
      const delta=!search&&(flow?.view==="delta"||forest),stream=flow?.view==="stream";
      const layer=search?"search":delta?"town":flow?.view??camera.layer;
      const town=layer==="town",graph=layer==="graph",entropy=layer==="entropy",landscape=layer==="landscape";
      const scenic=(town||landscape)&&!setup.study,algorithm=layer==="algorithm"&&!setup.study,tiles=layer==="tiles"&&!setup.study;
      const night=scenic&&finish==="indigo",ink=scenic&&finish==="ink";
      /** @param {string} day @param {string} dusk @param {string} brush */
      const hue=(day,dusk,brush)=>ink?brush:night?dusk:day;
      const tilt=(scenic||stream||layer==="height"?camera.tilt:0)*Math.PI/180;
      const ct=Math.cos(tilt),st=Math.sin(tilt),a=camera.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
      const spanX=Math.abs(c)*grid.width+Math.abs(s)*grid.height;
      const spanY=Math.abs(s)*grid.width+Math.abs(c)*grid.height;
      let scale=Math.min(w/(spanX+1),h/(spanY*ct+2.7*st+1))*camera.zoom;
      let ox=w*(.5+camera.dx),oy=h*(.5+camera.dy)+scale*st*.14;
      const horizon=h*(delta?.255:.56);
      if(delta){
        let left=Infinity,right=-Infinity,near=-Infinity,far=Infinity;
        for(const cell of grid.cells)if(levels[cell.id])for(const [x,y] of cell.points){
          const u=x-grid.width/2,v=y-grid.height/2;
          const X=c*u-s*v,Y=(s*u+c*v)*ct;
          left=Math.min(left,X);right=Math.max(right,X);
          near=Math.max(near,Y);far=Math.min(far,Y);
        }
        if(right>left){
          scale=Math.min(scale*1.55,camera.zoom*w*.93/(right-left+.6),camera.zoom*h*.748/(near-far+.5));
          ox-=scale*(left+right)*.5;
          oy=h*(.5+camera.dy+.092*camera.zoom)-scale*(near+far)*.5;
        }
      }
      /** @param {number} x @param {number} y @param {number} z @returns {XY} */
      function project(x,y,z){
        const u=x-grid.width/2,v=y-grid.height/2;
        return [ox+scale*(c*u-s*v),oy+scale*((s*u+c*v)*ct-z*st)];
      }
      const types=masks.map(World.tile);
      if(village)for(const {id} of grid.cells)if(types[id]>=4)types[id]=1;
      /** @param {number} id */
      const habitat=id=>types[id]===1||types[id]===2;
      const stages=["#c69c79","#dfed93","#89c565","#277b59","#14443f"];
      const snow=hue("#fffdf6","#b8d3ee","#fbfaf1");
      const light=spring?hue("#ffa7b9","#ce90c9","#e1bfb4"):autumn?hue("#ff9f45","#e48563","#d18366"):
        winter?hue("#d9e9f7","#90b8de","#f8f9ed"):hue("#69d8ad","#7ad7c4","#c1c8a2");
      const water=night?"#1c435d":ink?"#a0b9b4":mix("#287690",style.secondary,.29);
      const shore=night?"#34888b":ink?"#d6dcd1":mix("#89e3d2",style.primary,.31);
      const backing=ctx.createRadialGradient(w*.48,h*.44,0,w*.5,h*.48,Math.max(w,h)*.73);
      const paper=ink?"#f1edde":night?"#142942":mix(style.background,water,.39);
      backing.addColorStop(0,algorithm?"#20384b":paper);
      backing.addColorStop(1,algorithm?"#0e1d2b":ink?"#d1d2bc":night?"#09152a":style.background);
      ctx.fillStyle=backing;ctx.fillRect(0,0,w,h);
      if(town&&!setup.study){
        const brush=WorldGrid.random(7204);
        const disc=Math.min(w,h)*(delta?.048:.058),px=w*.867,py=h*(delta?.109:.203);
        const air=ctx.createRadialGradient(px,py,0,px,py,Math.max(w,h)*.88);
        air.addColorStop(0,night?"#8270a5":ink?"#fff4dd":autumn?"#ffdf8f":winter?"#ecf5fb":"#fff2be");
        const haze=hue("#e4e8dc","#2a416a","#e7e4d5");
        air.addColorStop(.27,forest?mix(haze,light,night?.22:ink?.24:autumn?.63:.44):haze);
        air.addColorStop(1,night?"#101d38":ink?"#d8ddd1":mix("#89bdc8",style.secondary,.17));
        ctx.fillStyle=air;ctx.fillRect(0,0,w,h);
        if(!ink)for(let i=6;i>0;i--)oval(px,py,i*disc*.48,i*disc*.48,"#ffe6b708");
        oval(px,py,disc,disc,ink?"#c7523b":night?"#fff2cb":"#fffbe3");
        if(!night)for(let i=0;i<5;i++){
          const x=brush()*w,y=(.1+brush()*.26)*h*(delta?.51:1),r=disc*(.44+brush());
          for(let j=0;j<5;j++)oval(x+(brush()-.5)*r*4,y+brush()*r*.25,r*(.4+brush()),r*brush()*.36,"#fffff746");
        }
        const peaks=ink?["#a1b1a9","#809995","#556e70"]:night?["#474970","#303e64","#192e4d"]:["#b5ccc4","#89aeb2","#618e98"];
        peaks.forEach((fill,i)=>{
          if(forest)fill=mix(fill,light,night?.14:winter?.39:.23);
          /** @type {XY[]} */
          const outline=[[0,horizon]];
          const phase=brush()*5;
          for(let j=0;j<=220;j++){
            const u=j/220,f=phase+u*(14+2*i);
            const ridge=.22+.51*Math.abs(Math.sin(f))+.13*Math.sin(f*4.2)+.05*Math.sin(f*10)+(brush()-.5)*.055;
            const y=horizon-h*(delta?.135-.032*i:.27-.064*i)*ridge;
            outline.push([w*u,y]);
            if(ink&&j%2===0)for(let k=0;k<5;k++){
              const v=y+brush()*8;
              line([w*u,v],[w*u+brush()*8-5,v+brush()*19],fill+"56",brush()*1.5+.5);
            }
          }
          outline.push([w,horizon]);poly(outline,fill);
          for(let k=0;k<34;k++){
            const x=brush()*w,y=horizon-h*brush()*.085;
            oval(x,y,brush()*w*.17,h*brush()*.012,night?"#c9cbfa0a":"#fffff91a");
          }
        });
        const lake=winter?hue("#90b4c9","#1c3456","#c7d1d1"):hue("#9fc8c9","#172a49","#d9ded2");
        if(forest){
          const reflection=ctx.createRadialGradient(px,horizon,0,px,horizon,Math.max(w,h)*.89);
          reflection.addColorStop(0,mix(lake,winter?snow:autumn?"#ffdc8e":"#fffadc",night?.31:.72));
          reflection.addColorStop(.43,mix(lake,light,winter?.24:.1));
          reflection.addColorStop(1,mix(lake,water,ink?.25:.49));
          ctx.fillStyle=reflection;
        }else ctx.fillStyle=lake;
        ctx.fillRect(0,horizon,w,h-horizon);
        for(let i=0;i<410;i++){
          const u=brush(),y=horizon+(h-horizon)*u,x=i%3?brush()*w:px+(brush()-.5)*disc*(2+u*3),r=brush()*disc*.9+.5;
          line([x-r,y],[x+r,y],i%3?(night?"#92beed18":"#fffdf728"):ink?"#fff5e477":"#fff3c284",.45+brush()*1.25);
        }
        if(!night)for(const [x,y,r] of [[.115,.275,.4],[.137,.237,.34],[.158,.288,.22],[.928,.319,.26],[.951,.301,.15]]){
          const u=w*x,v=h*y*(delta?.49:1),s=disc*r;
          poly([[u-s,v-s*.43],[u-s*.39,v-s*.39],[u,v],[u+s*.48,v-s*.54],[u+s,v-s*.47],[u+s*.54,v-s*.33],[u,v+s*.24],[u-s*.54,v-s*.19]],ink?"#324548":"#406173");
        }
        if(!delta)for(let i=1;i<=7;i++)oval(ox,oy+scale*spanY*ct*.32,scale*spanX*(.36+i*.017),scale*spanY*ct*(.2+i*.017),night?"#000e2218":"#203a4b0b");
      }
      if(scenic){
        const grain=WorldGrid.random(1798);
        for(let i=0;i<Math.min(6800,w*h/95);i++){
          const x=grain()*w,y=grain()*h,r=grain();
          if(night&&r>.972&&y<h*(delta?.21:.45)){
            oval(x,y,r*1.06,r*1.06,"#fff2c495");
            if(r>.996)line([x,y-2.8],[x,y+2.8],"#f6eece88",.7);
          }else line([x,y],[x+r*4,y-r],ink?"#503b220e":"#ffffff0b",.8);
        }
      }
      const order=grid.cells.map(cell=>({cell,depth:cell.x*s+cell.y*c})).sort((i,j)=>i.depth-j.depth);
      const dz=.205,base=-.34;
      const heights=frame?frame.bed.map(n=>n*dz/16):levels.map(n=>n*dz);
      const head=frame?.bed.map((bed,id)=>bed+frame.water[id])??[];
      const change=flow?.frame.bed.map((bed,id)=>bed-16*levels[id])??[];
      const high=Math.max(1,...head),erosion=Math.max(1,...change.map(Math.abs));
      const runoff=frame?Math.max(1,...frame.traffic):1;
      const river=night?"#36c5ea":ink?"#527b80":"#098db1";
      const froth=night?"#cbffff":ink?"#fff9df":"#ecfff6";
      const silt=night?"#c6a582":ink?"#b6a580":"#f1be79";
      const surfaces=grid.cells.map(({points,id})=>points.map(([x,y])=>project(x,y,heights[id])));
      centers=grid.cells.map(({x,y,id})=>project(x,y,heights[id]));
      const rim=Math.max(.5,Math.min(1.4,scale/45));
      if(delta)for(const {id,edges,points} of grid.cells){
        if(!levels[id])continue;
        const rand=WorldGrid.random(7134+id);
        edges.forEach((j,k)=>{
          if(j>=0&&levels[j])return;
          const p=points[k],q=points[(k+1)%points.length];
          const dx=q[0]-p[0],dy=q[1]-p[1],length=Math.hypot(dx,dy);
          const A=project(...p,0),B=project(...q,0);
          line(A,B,night?"#229ba515":ink?"#5d878916":"#42adac27",scale*.64);
          line(A,B,night?"#65d4d22a":ink?"#718f8d25":"#8ce6d677",scale*.34);
          line(A,B,froth+"91",rim*1.85);
          /** @param {number} t @param {number} d */
          const crest=(t,d)=>project(p[0]+t*dx+dy*d/length,p[1]+t*dy-dx*d/length,0);
          for(let n=0;n<3&&length*scale>8;n++){
            const d=.08+.115*n+rand()*.044,t=rand()*.45;
            line(crest(t,d),crest(t+.25+rand()*.32,d+.025),froth+(n?"47":"b3"),rim*.84);
          }
        });
      }
      for(const {cell:{id,points,edges,neighbors}} of order){
        const z=heights[id],top=surfaces[id],t=types[id];
        if(delta&&!z){
          hits.push({id,points:top});
          continue;
        }
        const random=WorldGrid.random((id+1)*329+setup.seed);
        const beach=neighbors.some(j=>!levels[j]);
        const tone=levels[id]===0?mix(water,shore,neighbors.some(j=>levels[j]>0)?.58:random()*.21):
          night?mix(beach?"#ac8b70":"#32675b","#182f4c",.26+random()*.23):
          ink?mix(beach?"#ebe1c8":"#adc1a3","#f8efd6",random()*.54):
          mix(beach?"#e3ce8e":"#93b972",style.primary,.16+random()*.17);
        if(st>0)edges.forEach((j,k)=>{
          const next=(k+1)%top.length,low=j<0?(delta?0:base):heights[j];
          if(low>=z||top[k][0]<=top[next][0])return;
          const p=points[k],q=points[next];
          const face=[top[k],top[next],project(...q,low),project(...p,low)];
          const lit=top[k][1]>top[next][1];
          const side=z===0?mix(water,"#082b40",lit?.32:.61):night?(lit?"#465064":"#233348"):ink?(lit?"#998f75":"#64706c"):lit?"#bd9269":"#846451";
          poly(face,side,side,.65,id);
          for(let k=z-dz;k>low+.03;k-=dz)line(project(...p,k),project(...q,k),"#412f282b",rim);
          line(top[k],top[next],z===0?"#9bdddc":"#ecd39c",rim*1.9);
        });
        let fill=tone;
        if(search&&village){
          const plot=village.plots[id],floors=village.heights[id];
          fill=!z?"#132f47":plot.kind==="blocked"?"#462f40":plot.kind==="tree"?"#285748":
            plot.kind==="water"?"#22536d":plot.kind==="road"?(plot.root<0?"#475365":"#735946"):
            exits.has(id)?"#735946":alleys.has(id)?"#52616c":["#324252","#5ecbb1","#efc76a","#f58c6c"][floors];
          if(floors&&residents){
            const count=residents.occupied[id];
            fill=count===0?"#a1b2c7":count<floors?"#ffd28a":"#69d3b9";
          }
        }else if(search&&net){
          fill=!z?"#132f47":blocked.has(id)?"#402e3b":net.view==="graph"?"#203548":territory.get(net.owner[id])??"#364152";
        }else if(search&&route){
          fill=!z?"#132f47":!route.passable[id]?"#292e3b":route.closed[id]?"#237269":
            route.open[id]?"#f2c675":t===3?"#627386":"#46596a";
        }else if(census&&eco){
          const value=eco.fitness[id]/100;
          fill=!z?"#16354b":!habitat(id)?"#516578":layer==="growth"?stages[eco.stage[id]]:
            value<.5?mix("#462f50","#1c8079",value*2):mix("#1c8079","#ffed96",value*2-1);
        }else if(layer==="head")fill=mix("#133454","#8deada",head[id]/high);
        else if(layer==="change"){
          const diff=change[id],factor=Math.sqrt(Math.abs(diff)/erosion);
          fill=diff<0?mix("#b26046","#733529",factor):diff>0?mix("#fbde88","#eda82c",factor):z?"#405867":"#213b50";
        }else if(frame&&z){
          const wet=frame.water[id],dirt=frame.load[id],diff=change[id];
          const wash=mix(river,silt,Math.min(.72,dirt/Math.max(1,wet+dirt)));
          let earth=stream?mix("#bdc48a","#436b51",frame.bed[id]/96):tone;
          if(forest&&eco){
            const stage=eco.stage[id],wetness=eco.moisture[id]/100;
            const clay=mix(hue("#e8c796","#846851","#dacbae"),hue("#926a52","#453c47","#908578"),wetness);
            const grass=mix(autumn?hue("#f7cc6f","#946b59","#d8c092"):hue(spring?"#d1dc81":"#93c262","#5d795e","#c1c4a0"),
              autumn?hue("#ab6231","#653f4e","#a2836b"):hue(spring?"#489874":"#187261","#1d5052","#7d9988"),wetness);
            const soil=habitat(id)?mix(clay,grass,[0,.37,1,.96,.89][stage]):mix(tone,grass,.29);
            earth=winter?mix(soil,snow,.91-.19*wetness):mix(soil,tone,.05+random()*.11);
          }
          const bank=mix(earth,diff<0?"#a15538":silt,Math.min(.42,Math.abs(diff)*.065));
          fill=mix(bank,wash,forest?Math.min(.33,Math.sqrt(wet)*.035+.09*Math.sqrt(frame.traffic[id]/runoff)):
            stream?Math.min(.94,Math.sqrt(wet)*.22):
            Math.min(.48,Math.sqrt(wet)*.056+.25*Math.sqrt(frame.traffic[id]/runoff)));
        }else if(frame)fill=stream?"#1c536b":tone;
        else if(!masks[id])fill="#e04551";
        else if(setup.study&&run.loop.includes(id))fill=t<0?"#806c92":studyPalette[t];
        else if(entropy)fill=mix("#19525a","#ffd184",Math.min(1,WorldWFC.entropy(masks[id],weights)/2.5));
        else if(algorithm)fill=t<0?"#263e51":mix("#142938",palette[t],.26);
        else if(graph||tiles)fill=t>=0?palette[t]:"#61788a";
        else if(!scenic)fill=z?mix("#e3cb88","#477551",levels[id]/6):tone;
        else if(t<0)fill=mix(tone,"#889bab",.65);
        poly(top,fill,net?.view==="graph"?fill:algorithm||search?"#12222f":tiles?"#365462":fill,algorithm||search?1.6:.82,id);
        if(style.visible||graph||setup.study||layer==="head"||layer==="change"||census){
          ctx.globalAlpha=style.visible?style.opacity*.58:.36;
          poly(top,"",style.visible?style.color:"#122938",style.width);
          ctx.globalAlpha=1;
        }
        if(engineering?.offset[id])earthworks(id,engineering.offset[id]);
        if(!scenic)continue;
        const [x,y]=centers[id];
        if(!levels[id]){
          for(let j=0;j<3;j++){
            const X=x+(random()-.5)*scale*.54,Y=y+(random()-.5)*scale*.44*ct;
            line([X,Y],[X+scale*(.04+random()*.12),Y],"#e4fffd73",rim*.95);
          }
          edges.forEach((j,k)=>{
            if(j<0||!levels[j])return;
            const p=top[k],q=top[(k+1)%top.length];
            line(p,q,"#d3f3db",rim*1.9);
          });
        }else if(t===1&&!forest){
          for(let i=0;i<4;i++)oval(x+(random()-.5)*scale*.48,y+(random()-.5)*scale*.36*ct,rim*.95,rim*.72,i===1?"#f9df8a":"#eff99b98");
        }
      }
      const wood=hue("#895235","#59445b","#504b43"),timber=hue("#d79457","#b67959","#aba394");
      const ivory=hue("#fff2c9","#ffd985","#ece6d6"),vermilion=hue("#e74f37","#e88455","#b43c30");
      const shadow=hue("#5141383c","#10132d72","#373c383d");
      const fine=scale>=28,detail=scale>=49;
      /** @param {Run["grid"]["cells"][number]} cell */
      function clearance({x,y,points}){
        let radius=.5;
        for(let i=0;i<points.length;i++){
          const [a,b]=points[i],[u,v]=points[(i+1)%points.length];
          radius=Math.min(radius,Math.abs((u-a)*(y-b)-(v-b)*(x-a))/Math.hypot(u-a,v-b));
        }
        return radius;
      }
      /** @param {FlowFrame} data */
      function readings(data){
        const origin=eco?.options.source??data.options.source;
        if(!delta&&!census&&layer!=="change"){
          const maximum=data.flows.reduce((max,r)=>Math.max(max,r[2]),1);
          for(const [from,to,volume] of data.flows){
            if(volume<=0)continue;
            const [x,y]=centers[from],p=centers[to],dx=p[0]-x,dy=p[1]-y;
            const length=Math.hypot(dx,dy);
            if(length<4)continue;
            const weight=Math.sqrt(volume/maximum);
            const tip=Math.min(9,length*.19)*(weight*.45+.55);
            const width=Math.max(.85,tip*.38),tone=stream?"#efffff":"#ffe188";
            /** @param {number} t @param {number} offset @returns {XY} */
            const pos=(t,offset)=>[x+dx*t-dy*offset/length,y+dy*t+dx*offset/length];
            const start=pos(.29,0),end=pos(.7-tip/length*.68,0),base=.7-tip/length;
            line(start,end,"#152d44",width+rim*1.45);
            line(start,end,tone,width);
            poly([pos(.7,0),pos(base,tip*.65),pos(base,-tip*.65)],tone,"#152d44",rim*.68);
          }
        }
        if(!delta&&!stream){
          ctx.textAlign="center";ctx.textBaseline="middle";
          for(const cell of grid.cells){
            const {id}=cell,[x,y]=centers[id];
            if(x<0||x>w||y<0||y>h)continue;
            if(census&&!habitat(id))continue;
            const diff=change[id],value=census&&eco?(layer==="growth"?eco.stage[id]:eco.fitness[id]):layer==="head"?head[id]:diff;
            if(!value&&layer==="change")continue;
            const text=value>0&&layer==="change"?"+"+value:String(value);
            const span=scale*clearance(cell)*1.42;
            const font=Math.min(20,span*.55,span/(.65*text.length));
            const active=id===selected||id===hover||id===origin;
            if(font<8&&!active&&!(value&&scale>=16)&&!(layer==="change"&&span>=8))continue;
            const bright=layer==="growth"?value<=2:layer==="fitness"?value>=56:layer==="head"?value/high>.43:value>0;
            ctx.fillStyle=bright?"#0b2334":"#fffdf0";
            ctx.font="700 "+Math.max(9,Math.floor(font))+"px ui-monospace, monospace";
            ctx.fillText(text,x,y,Math.max(active?20:10,span));
            if((layer==="head"||census)&&span>=38){
              const corner=surfaces[id].reduce((p,q)=>q[0]+q[1]<p[0]+p[1]?q:p);
              const left=x+(corner[0]-x)*.64,top=y+(corner[1]-y)*.68;
              ctx.font="500 "+Math.min(13,Math.round(span*.23))+"px ui-monospace, monospace";
              ctx.fillStyle=bright?"#113c47af":"#defffaab";
              ctx.fillText("#"+id,left,top,span*.43);
            }
          }
        }
        const source=centers[origin];
        if(source&&!quality){
          const r=Math.min(21,Math.max(4,scale*(delta?.33:.245)));
          const edge=delta?vermilion:"#ffce6b";
          const [x,y]=source;
          /** @type {XY[]} */
          const ring=Array.from({length:32},(_,i)=>[x+r*Math.cos(i*Math.PI/16),y+r*Math.sin(i*Math.PI/16)]);
          poly(ring,"","#172235b8",rim*3.5);
          poly(ring,"",edge,rim*1.75);
          if(r>13)poly(ring.map(([a,b])=>[x+(a-x)*1.17,y+(b-y)*1.17]),"",edge+"a6",rim*.78);
          oval(x,y-r,rim*2.25,rim*2.25,ivory);
        }
      }
      /** @type {Map<number,XY>} */
      const banks=new Map();
      /** @param {FlowFrame} data */
      function channels(data){
        // Complete each course before taking a new tributary. A past exchange
        // may have climbed terrain that is now dry after erosion downstream.
        const ranked=(data.routes??data.flows).slice().sort((p,q)=>q[2]-p[2]);
        const peak=ranked[0]?.[2]||1;
        const limit=Math.max(forest?5:8,Math.round(data.bed.filter(Boolean).length*(forest?.126:.47)));
        const outgoing=new Set(),pairs=new Set(),source=data.options.source;
        /** @type {Route[][]} */
        const byCell=grid.cells.map(()=>[]);
        for(const route of ranked){
          const [i,j,q]=route;
          if(q>0&&data.bed[j]<=data.bed[i]+data.water[i]+4)byCell[i].push(route);
        }
        /** @type {Route[]} */
        const network=[];
        /** @param {Route} start */
        function trace(start){
          const chain=[],seen=new Set([start[0]]);
          let edge=start;
          for(;;){
            const [i,j]=edge;
            if(seen.has(j)||pairs.has(i*grid.cells.length+j)||pairs.has(j*grid.cells.length+i))return;
            chain.push(edge);
            if(!data.bed[j]||outgoing.has(j))break;
            seen.add(j);
            const next=byCell[j].find(r=>!seen.has(r[1]));
            if(!next){
              if(data.water[j])break;
              return;
            }
            edge=next;
          }
          for(const route of chain){
            network.push(route);outgoing.add(route[0]);
            pairs.add(route[0]*grid.cells.length+route[1]);
          }
        }
        if(source>=0){
          const active=new Set([source]);
          for(const id of active){
            const choices=byCell[id];
            for(const route of choices){
              if(route[2]<choices[0][2]*(forest?.89:.7)||network.length>=limit)break;
              const start=network.length;
              trace(route);
              for(let n=start;n<network.length;n++)active.add(network[n][1]);
            }
          }
        }else if(forest){
          // Follow the largest tributary back from each outlet. This keeps
          // a few connected valleys visible among the tree crowns after rain.
          /** @type {Map<number,Route>} */
          const upstream=new Map();
          const main=ranked.filter(route=>route===byCell[route[0]][0]);
          for(const route of main)if(!upstream.has(route[1]))upstream.set(route[1],route);
          for(const route of main){
            if(network.length>=limit)break;
            if(byCell[route[1]].length||!upstream.has(route[0]))continue;
            let start=route;
            const seen=new Set([route[1]]);
            while(!seen.has(start[0])){
              seen.add(start[0]);
              const next=upstream.get(start[0]);
              if(!next)break;
              start=next;
            }
            trace(start);
          }
          if(!network.length&&main.length)trace(main[0]);
        }else for(const route of ranked){
          if(network.length>=limit)break;
          if(route===byCell[route[0]][0]&&!outgoing.has(route[0]))trace(route);
        }
        const bank=forest?hue("#487f80","#275077","#647872"):hue("#165761","#18345c","#364b50");
        const mouth=hue("#44cecb","#5ecee4","#7d9b9a");
        const drop=hue("#ffe6b4","#8e85c9","#efe9cf");
        /** @param {number} id @param {number} to @returns {XY} */
        function anchor(id,to){
          const {x,y}=grid.cells[id],target=grid.cells[to];
          if(delta&&(village?village.heights[id]>0:types[id]>=4)&&!banks.has(id)){
            const dx=target.x-x,dy=target.y-y;
            const lean=clearance(grid.cells[id])*.41/Math.hypot(dx,dy);
            banks.set(id,[-dy*lean,dx*lean]);
          }
          const offset=banks.get(id);
          return offset?project(x-offset[0],y-offset[1],heights[id]):centers[id];
        }
        const reaches=[];
        for(const [i,j,q] of network){
          const k=grid.cells[i].edges.indexOf(j),surface=surfaces[i];
          const A=surface[k],B=surface[(k+1)%surface.length];
          const drop=(heights[i]-heights[j])*scale*st;
          const mx=(A[0]+B[0])*.5,my=(A[1]+B[1]+drop)*.5;
          const p=anchor(i,j),b=anchor(j,i),sea=!data.bed[j];
          const dx=(sea?mx*.7+b[0]*.3:b[0])-p[0];
          const dy=(sea?(my+drop*.5)*.7+b[1]*.3:b[1])-p[1];
          const length=Math.hypot(dx,dy);
          if(length<1)continue;
          const strength=Math.sqrt(q/peak);
          const width=Math.max(1.25,scale*(.038+.158*strength)*Math.min(1,.5+Math.log2(q+1)*.1)*(forest?.79:1));
          const bend=Math.sin(i*17+j*59)*Math.min(length*.09,scale*.055);
          /** @param {number} t @param {number} [offset] @returns {XY} */
          function at(t,offset=0){
            const b=4*t*(1-t),side=offset*width+bend*Math.sin(Math.PI*2*t);
            const fall=Math.min(1,Math.max(0,(t-.4)*5));
            return [p[0]+t*dx+(mx-p[0]-dx*.5)*b-dy/length*side,
              p[1]+t*dy+(my-p[1]-dy*.5)*b+(fall-t)*drop+dx/length*side];
          }
          const path=Array.from({length:sea?9:11},(_,k)=>at(k/10));
          const turbidity=Math.min(.7,data.load[i]/Math.max(1,data.water[i]+data.load[i]));
          const pigment=mix(mix(river,mouth,strength*.63),silt,turbidity);
          reaches.push({i,j,path,at,width,pigment,strength});
        }
        for(const {id} of grid.cells){
          if(!data.bed[id]||!data.water[id]||outgoing.has(id)||forest&&data.water[id]<3)continue;
          const [x,y]=centers[id],r=scale*clearance(grid.cells[id])*Math.min(.85,.135*Math.sqrt(data.water[id]));
          if(r<1.2)continue;
          oval(x,y,r,r*.79*ct,river+"82");
          if(r>4)line([x-r*.62,y],[x+r*.28,y],froth+"b9",rim);
        }
        for(const {path,width,j} of reaches){
          const core=data.bed[j]?path:path.slice(0,7);
          if(delta)brush(core,night?"#4ab7f527":ink?"#182d3032":winter?"#fffaffad":forest?"#ffeba46a":"#e3d1a584",width*1.72);
          brush(core,bank,width+rim*(forest?.7:1.28));
        }
        for(const {path,width,pigment} of reaches)brush(path,pigment,width);
        if(!delta)return;
        for(const {i,j,at,width,strength} of reaches){
          if(forest)for(const id of [i,j]){
            if(!habitat(id)||banks.has(id))continue;
            const dx=grid.cells[j].x-grid.cells[i].x,dy=grid.cells[j].y-grid.cells[i].y;
            const d=clearance(grid.cells[id])*.55/Math.hypot(dx,dy);
            banks.set(id,[-dy*d,dx*d]);
          }
          if(width<2.1)continue;
          const phase=((data.tick+i*7+j*5)%17)/17;
          const u=.06+phase*.54;
          brush([at(u,-.21),at(u+.13,-.22),at(u+.27,-.14)],froth+"cb",rim*.92);
          if(width>4){
            brush([at(.16,.22),at(.41,.24),at(.56,.18)],bank+"7a",rim*.72);
            if(data.bed[i]-data.bed[j]>7||!data.bed[j]){
              for(let k=0;k<6;k++){
                const r=width*(k%3===1?.122:.073);
                oval(...at(.73+.2*Math.sin(i+k),.36*Math.cos(k*4)),r,r*.76,froth+"dd");
              }
            }
          }
          if(!data.bed[j]&&strength>.25){
            for(let k=0;k<3;k++){
              const t=.66+k*.12,span=.4+k*.32;
              brush([at(t,-span),at(t+.055,-span*.55),at(t+.08),at(t+.055,span*.55),at(t,span)],
                k===1?drop+"a3":froth+(k?"62":"c4"),rim*.81);
            }
          }
        }
      }
      function roads(){
        const plain=material.road==="plain",stone=material.road==="stone";
        const paving=hue("#bab6a7","#7f8aa7","#acada0"),joint=hue("#736f65","#444d69","#696d67");
        const path=plain?hue("#f0cf94","#a0847c","#d2c7b0"):stone?paving:timber;
        const light=plain?hue("#fff0bf","#f5bc7c","#f0ebdb"):mix(path,ivory,.52);
        /** @param {XY} from @param {XY} to @param {number} width */
        function pave(from,to,width){
          // Find the transverse direction on the ground plane before foreshortening it.
          const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy/ct);
          if(length<.5)return;
          const rx=-dy/ct/length*width*.58,ry=dx/length*width*.58*ct;
          /** @param {number} t @param {number} side @returns {XY} */
          const at=(t,side)=>[from[0]+dx*t+rx*side,from[1]+dy*t+ry*side];
          const edge=stone?joint:wood;
          poly([at(0,-1),at(1,-1),at(1,1),at(0,1)],path,edge,rim*.86);
          if(width<3)return;
          const count=Math.min(12,Math.max(1,Math.round(length/width*(stone?1.1:1.94))));
          for(let i=0;i<count;i++){
            const a=i/count,b=(i+1)/count;
            if(i)line(at(a,-1),at(a,1),edge,rim*.66);
            if(stone){
              const side=i%2?.28:-.28;
              poly([at(a,side),at(a,1),at(b,1),at(b,side)],i%2?shadow:ivory+"66");
              line(at(a,side),at(b,side),joint,rim*.55);
            }else{
              line(at(a+.17/count,-.93),at(a+.17/count,.93),light,rim*.68);
              if(width>12)for(const sign of [-1,1])oval(...at((a+b)/2,sign*.68),rim*.56,rim*.48,wood);
            }
          }
          if(!stone)for(const sign of [-1,1])line(at(0,sign*.91),at(1,sign*.91),wood,rim);
        }
        for(const {cell:{id,edges}} of order){
          if(types[id]!==3||village&&blocked.has(id))continue;
          const top=surfaces[id],center=centers[id],width=scale*(village?.103:.16);
          const pier=edges.findIndex(j=>j>=0&&types[j]===0);
          edges.forEach((j,k)=>{
            if(j<0||village&&blocked.has(j))return;
            if(village&&types[j]!==3&&village.plots[j].distance===0){
              const entrance=crossing([id,j]);
              brush(entrance,shadow,width+rim*2);
              brush(entrance,path,width);
              if(fine)brush(entrance,light,rim*.87);
              return;
            }
            if(types[j]<3&&k!==pier)return;
            const u=top[k],v=top[(k+1)%top.length];
            /** @type {XY} */
            const mid=[(u[0]+v[0])/2,(u[1]+v[1])/2];
            if(plain){
              line(center,mid,shadow,width+rim*2);
              line(center,mid,path,width);
              if(fine)line(center,mid,light,rim*.87);
            }else pave(center,mid,width);
            const rise=(heights[id]-heights[j])*scale*st;
            if(types[j]===0){
              const [px,py]=centers[j],dx=(px-mid[0])*.58,dy=(py-rise-mid[1])*.58;
              const span=Math.hypot(dx,dy)||1;
              const rx=-dy/span*width*.4,ry=dx/span*width*.4;
              /** @param {number} t @param {number} offset @param {number} [z] @returns {XY} */
              const deck=(t,offset,z=0)=>[mid[0]+t*dx+rx*offset,mid[1]+t*dy+ry*offset+z];
              line(deck(0,0,rise),deck(1,0,rise),shadow,width*1.25);
              for(const f of [.27,.91])for(const side of [-1,1]){
                line(deck(f,side,rise),deck(f,side),wood,width*.24);
              }
              poly([deck(0,-1),deck(1,-1),deck(1,1),deck(0,1)],timber,wood,rim*.76,id);
              if(fine)for(let i=1;i<6;i++)line(deck(i/6,-1),deck(i/6,1),wood,rim*.58);
              for(const sign of [-1,1]){
                const p=deck(.91,sign,-width*.16);
                oval(...p,width*.14,width*.12,ivory);
              }
            }else if(types[j]>=4){
              const [u,v]=centers[j];
              /** @type {XY} */
              const end=[(u+mid[0])*.5,(v+mid[1])*.5];
              if(plain)line(mid,end,path,width*.77);
              else pave(mid,end,width*.77);
            }else if(types[j]===3&&rise<0){
              line(mid,[mid[0],mid[1]+rise],stone?joint:timber,width);
              const steps=Math.ceil(-rise/Math.max(2,rim*2.2));
              for(let i=0;i<steps;i++){
                const y=mid[1]+rise*i/steps;
                line([mid[0]-width*.46,y],[mid[0]+width*.46,y],light,rim*.75);
              }
            }
          });
          oval(...center,width*.68,width*.68*ct,path);
          if(fine)oval(...center,width*.34,width*.34*ct,light);
        }
      }
      /** @param {XY} pos @param {number} r @param {number} id @param {number} tint */
      function tree([x,y],r,id,tint){
        const cool=tint<.52;
        const dark=hue(cool?"#215753":"#366744","#1b3650","#394542");
        const sun=hue(cool?"#599b78":"#91b44e",cool?"#327589":"#609699",cool?"#6e827c":"#919784");
        const glint=hue("#e3da7d","#8bc3c2","#c0c6b5");
        oval(x+r*.22,y+r*.07,r*.68,r*.26,shadow);
        line([x,y],[x,y-r*.58],wood,r*.14);
        if(material.tree==="blossom"){
          const petal=hue("#f4a099","#c591b5","#c4aba2"),bloom=hue("#ffe1cf","#f6ced5","#f0e6d8");
          const under=hue("#af6066","#75456a","#865852"),lean=(tint-.5)*.36;
          /** @param {number} a @param {number} b @returns {XY} */
          const bud=(a,b)=>[x+a*r,y-b*r];
          const top=.49+.74*st;
          line(bud(0,.35),bud(lean,top),wood,r*.093);
          line(bud(lean*.5,.52),bud(-.4,top-.22),wood,r*.082);
          line(bud(0,.43),bud(.45,top-.34),wood,r*.08);
          const buds=[[-.39,top-.24,.34],[.4,top-.31,.33],[lean,top,.42]];
          for(const [dx,dy,rad] of buds){
            const [X,Y]=bud(dx,dy),q=r*rad;
            oval(X,Y,q,q*.89,under);
            oval(X-q*.11,Y-q*.18,q*.92,q*.77,petal);
            hits.push({id,points:[[X-q,Y],[X-q*.56,Y-q*.78],[X+q*.47,Y-q*.82],
              [X+q,Y],[X+q*.42,Y+q*.76],[X-q*.42,Y+q*.76]]});
            if(r>8){
              oval(X-q*.36,Y-q*.56,q*.52,q*.39,bloom);
              oval(X+q*.37,Y-q*.35,q*.3,q*.25,bloom);
              if(r>17){
                oval(X-q*.19,Y+q*.19,q*.16,q*.14,ivory);
                oval(X+q*.08,Y+q*.28,q*.16,q*.13,ink?vermilion:bloom);
              }
            }
          }
        }else if(material.tree==="round"||material.tree==="mixed"&&tint>.68){
          const tip=y-r*(.46+.58*st);
          oval(x,tip,r*.58,r*.58,dark);
          hits.push({id,points:[[x-.55*r,tip-.25*r],[x,tip-.6*r],[x+.5*r,tip-.32*r],
            [x+.55*r,tip+.22*r],[x,tip+.58*r],[x-.55*r,tip+.22*r]]});
          oval(x-r*.11,tip-r*.13,r*.48,r*.48,sun);
          if(r>10){
            oval(x+r*.29,tip-r*.22,r*.26,r*.27,sun);
            oval(x-r*.27,tip-r*.34,r*.21,r*.18,mix(sun,glint,.56));
            oval(x+.1*r,tip-r*.47,r*.09,r*.1,glint);
          }
        }else{
          for(const tier of r>8?[0,1,2]:[0]){
            const half=r*(.5-tier*.09),foot=y-r*(.15+tier*.32*st);
            /** @type {XY} */
            const tip=[x,foot-r*(.36+(tier===0&&r<=8?1.1:.63)*st)];
            const low=foot+r*.13*ct;
            poly([tip,[x+half,foot],[x,low],[x-half,foot]],dark,"",1,id);
            poly([tip,[x,low],[x-half,foot]],tier===2?mix(sun,glint,.28):sun);
          }
        }
      }
      /** @param {Run["grid"]["cells"][number]} cell @param {Ecology} plants */
      function vegetation(cell,plants){
        const {id,x,y}=cell,stage=plants.stage[id],age=plants.age[id];
        const radius=clearance(cell),r=(radius*.8+.1)*scale;
        const moist=plants.moisture[id]/100,maturity=1-1/(1+age/8);
        const random=WorldGrid.random(setup.seed+id*1741+12479);
        const [u,v]=banks.get(id)??[0,0],beside=u!==0||v!==0;
        const [cx,cy]=project(x+u,y+v,heights[id]);
        const soil=hue("#976746","#493947","#8c7f68"),bark=hue("#60412c","#2c2640","#494439");
        const pine=hue("#145246","#143349","#304b48");
        const leaf=autumn?hue("#a83922","#b44250","#97412f"):hue(spring?"#438852":"#197047","#296668","#637c69");
        const shoot=autumn?hue("#ffc342","#ffaf5b","#d69c5a"):hue(spring?"#bad660":"#9aca53","#86c28d","#b6bc8f");
        const moss=winter?mix(bark,snow,.28):mix(shoot,leaf,.32+moist*.52);
        const bloom=spring?hue("#fff1e1","#ffe5ee","#fff3e1"):autumn?light:hue("#ffdf72","#ffe596","#cc603b");
        const size=r*(stage===4?.94+.4*maturity:.84+.31*maturity)*(paved.has(id)?.54:beside?.74:1);
        const grain=Math.max(.42,Math.min(size*.05,rim*1.35));
        if(stage===0){
          for(let k=0;k<(fine?4:1);k++){
            const X=cx+(random()-.5)*size*1.2,Y=cy+(random()-.5)*size*ct;
            const d=(.05+random()*.08)*size;
            oval(X,Y,d*1.2,d*.58,soil+"5a");
            oval(X-d*.23,Y-d*.21,d,d*.49,winter?snow:ivory+"9b");
          }
          return;
        }
        const shade=winter?hue("#516a874c","#243c614d","#42535737"):hue("#15382a46","#0a162665","#28363236");
        const wash=ctx.createRadialGradient(cx,cy,0,cx,cy,size*1.14);
        wash.addColorStop(0,stage>=3?shade:moss+"87");
        wash.addColorStop(1,moss+"00");
        ctx.fillStyle=wash;ctx.fillRect(cx-size*1.14,cy-size*1.14,size*2.28,size*2.28);
        if(stage===1){
          const L=size*.72,top=cy-L*(.21+.6*st);
          line([cx,cy],[cx,top],pine,grain*1.35);
          for(const sign of [-1,1]){
            const Y=top+(sign<0?.16:0)*L;
            const end=cx+sign*.59*L;
            const fill=sign<0?moss:winter?snow:shoot;
            poly([[cx,Y],[cx+sign*.08*L,Y-L*.23],[end,Y-L*.32],[cx+sign*.4*L,Y+.035*L],[cx,Y+L*.08]],fill,leaf,grain*.68,id);
            if(fine)line([cx,Y],[end,Y-L*.32],pine+"83",grain*.63);
          }
          return;
        }
        const cover=stage===2;
        for(let k=0;k<(cover?(detail?19:11):fine?9:3);k++){
          const a=k*2.4,dist=size*(.27+random()*.66);
          const X=cx+Math.cos(a)*dist,Y=cy+Math.sin(a)*dist*ct;
          const d=size*(.09+random()*.22),high=Y-d*(.38+.77*st);
          const color=winter?snow:k%2?moss:leaf;
          line([X,Y],[X-d*.32,high],color,grain*1.26);
          if(fine)line([X,Y],[X+d*.59,high+d*.26],winter?soil:shoot,grain);
          if((cover||spring||autumn)&&k%3===0&&!winter){
            oval(X-d*.32,high,d*.36,d*.33,spring?light:autumn?leaf:bloom);
            if(detail)oval(X-d*.4,high-d*.1,d*.19,d*.17,autumn?shoot:ivory);
          }
        }
        if(cover)return;
        const shrub=stage===3;
        const branches=WorldGrid.random(setup.seed*3+id*2389+602);
        const n=shrub?4:beside||r<7?1:3;
        const phase=branches()*Math.PI*2;
        const stems=Array.from({length:n},(_,k)=>{
          const angle=phase+k*Math.PI*2/n,spread=n===1?0:radius*(beside?.2:k?.67:.4);
          const dx=spread*Math.cos(angle),dy=spread*Math.sin(angle);
          const position=project(x+u+dx,y+v+dy,heights[id]);
          return {position,tint:branches(),height:size*(k?.62+branches()*.34:1.1),seed:id*271+setup.seed+k*101};
        }).sort((a,b)=>a.position[1]-b.position[1]);
        for(const {position:[X,Y],tint,height,seed} of stems){
          const rng=WorldGrid.random(seed);
          const conifer=!shrub&&(material.tree==="pine"||material.tree==="mixed"&&tint<.38);
          const floral=material.tree==="blossom"||spring&&material.tree==="mixed"&&tint>.57;
          const color=rng();
          const sun=conifer?mix(leaf,pine,autumn?.93:.49):floral&&!autumn&&!winter?
            mix(light,hue("#ef7c94","#db7ca7","#c4938f"),color):mix(leaf,shoot,color*(autumn?.94:.67));
          const under=mix(conifer?pine:floral&&spring?light:leaf,bark,conifer?.24:floral&&spring?.27:.41);
          const highlight=winter?snow:floral&&!autumn?bloom:conifer?mix(shoot,sun,.54):mix(shoot,sun,autumn?.37:.25);
          const H=height*(shrub?.38:conifer?1.43:1.14)*(.35+.65*st),W=height*(shrub?.48:conifer?.64:.7);
          const lean=(tint-.5)*W*.43;
          const apex=Y-H;
          const shadowX=X-H*.53,shadowY=Y+H*.16;
          line([X,Y],[shadowX,shadowY],shade,Math.max(.8,W*ct*.95));
          oval(shadowX,shadowY,W*1.04,W*.72*ct,shade);
          line([X,Y],[X+lean,apex],bark,Math.max(grain,W*.22));
          if(fine&&!shrub)line([X+W*.053,Y],[X+lean+W*.05,apex],timber,grain*.68);
          if(conifer){
            for(let row=0;row<4;row++){
              const p=1-row*.18,A=X+lean*(.3+row*.24),B=Y-H*(.22+row*.23);
              const R=W*p,tip=B-W*(.9+.48*st);
              /** @type {XY[]} */
              const tier=[[A,tip],[A+R*.57,B-W*.31],[A+R,B],[A+R*.48,B-W*.05],
                [A+R*.2,B+R*.14],[A-R*.36,B+R*.08],[A-R*.22,B-W*.08],[A-R,B]];
              poly(tier,under,"",1,id);
              poly([[A,tip],[A+R*.57,B-W*.31],[A+R,B],[A+R*.35,B-W*.14],[A,B]],sun);
              poly([[A,tip],[A+R*.76,B-W*.18],[A+R*.26,B-W*.3],[A-R*.21,B-W*.14],[A-R*.67,B-W*.31]],
                winter?snow:row===3?highlight:highlight+"79");
            }
            continue;
          }
          const count=shrub?3:floral?7:6;
          for(let k=0;k<count;k++){
            const a=(k*.71+tint)*Math.PI,spread=k===count-1?0:.58+rng()*.19;
            const R=W*(k===count-1?.72:.43+rng()*.27);
            const U=X+lean+Math.cos(a)*W*spread,V=apex+Math.sin(a)*W*spread*.89;
            const fork=Y-H*.42;
            line([X+lean*.43,fork],[U,V],bark,Math.max(grain*.68,W*.09));
            if(winter&&!shrub){
              line([U,V],[U+R*.27,V-R*.73],bark,grain*.94);
              line([U,V],[U-R*.41,V-R*.49],bark,grain*.79);
            }
            const q=winter&&!shrub?R*.74:R;
            oval(U,V,q,q*.88,winter?mix(under,snow,.38):under);
            oval(U+q*.12,V-q*.18,q*.88,q*.76,winter?snow:sun);
            hits.push({id,points:[[U-q,V],[U-q*.56,V-q*.76],[U+q*.61,V-q*.71],
              [U+q,V],[U+q*.48,V+q*.71],[U-q*.58,V+q*.7]]});
            if(q>2.4){
              oval(U+q*.33,V-q*.6,q*.61,q*.39,winter?snow:highlight+"a7");
              if(!winter&&q>4)for(let j=0;j<(detail?4:2);j++){
                const d=q*(.12+rng()*.12);
                oval(U+(rng()-.36)*q,V+(rng()-.75)*q,d,d*.81,
                  j===0&&(shrub||floral)?(ink?vermilion:bloom):j===1?highlight:sun);
              }
            }
          }
        }
      }
      /** @param {Run["grid"]["cells"][number]} cell @param {number} floors @param {number} radius */
      function house(cell,floors,radius){
        const {id}=cell,z=heights[id],rnd=WorldGrid.random(setup.seed+id*177);
        const occupied=residents?.occupied[id],empty=occupied===0;
        const penthouseLit=night&&(occupied===undefined||occupied===floors);
        const neighbor=village?cell.neighbors.find(i=>sites.has(i)):undefined;
        let offset=banks.get(id);
        if(neighbor!==undefined){
          const station=grid.cells[neighbor],dx=cell.x-station.x,dy=cell.y-station.y;
          const step=radius*.36/Math.hypot(dx,dy);
          offset=[dx*step,dy*step];
        }
        const x=cell.x+(offset?.[0]??0),y=cell.y+(offset?.[1]??0);
        const [px,py]=offset?project(x,y,z):centers[id],tower=floors===3;
        const d=radius*(tower?.55:.67)*(paved.has(id)?.49:offset?.61:1),size=scale*d;
        let angle=(setup.kind==="square"?0:setup.kind==="hex"?Math.PI/6:(rnd()-.5)*.84)+(rnd()<.5?0:Math.PI/2);
        if(village){
          const edge=cell.edges.indexOf(village.plots[id].parent);
          if(edge>=0){
            const p=cell.points[edge],q=cell.points[(edge+1)%cell.points.length];
            angle=Math.atan2((p[1]+q[1])*.5-y,(p[0]+q[0])*.5-x)+Math.PI/2;
          }
        }
        const co=Math.cos(angle),si=Math.sin(angle);
        const story=Math.min(.34,d*(neighbor===undefined?1.45:1.08)),wall=landscape?.055:story*floors+.035;
        const gable=material.roof==="gable",spire=material.roof==="spire",terrace=material.roof==="terrace";
        const rise=d*(spire?1.74:gable?1.38:tower?1.25:.88);
        /** @param {number} u @param {number} v @param {number} height @returns {XY} */
        const pt=(u,v,height)=>project(x+d*(u*co-v*si),y+d*(u*si+v*co),z+height);
        const muted=rnd(),baseColor=hue(muted<.3?"#f6bf8c":"#ffedc9",muted<.3?"#926b75":"#7081a0","#ede7d4");
        const white=mix(baseColor,hue("#fffacc","#9da4c4","#fcfaf1"),rnd()*.52);
        const pigment=rnd();
        const terra=tower?"#2b627a":pigment<.18?"#327e80":pigment<.49?"#bd4233":pigment<.81?"#d96138":"#dd9040";
        const tile=hue(mix(terra,style.accent,.1),pigment<.46?"#354775":"#533f71",pigment<.56?"#373d42":"#515354");
        const glaze=empty?hue("#788b92","#293650","#817f77"):tile;
        const roof=winter?mix(glaze,snow,empty?.41:.66):glaze;
        const frameColor=hue("#704636","#3c334c","#55544b"),panes=hue("#25475a","#282849","#474c49");
        const plaster=empty?mix(white,glaze,.46):white;
        const lightPane=residents?hue("#bf4c24","#ffec9c","#a54435"):ivory;
        const sunroof=winter?mix(roof,snow,.86):mix(roof,hue("#ffbd72","#978fcc","#c7c8bf"),.34);
        const shade=mix(roof,hue("#49212d","#151931","#0c1316"),.36);
        const cap=landscape?wall:wall+rise;
        if(village&&size>=6){
          const stone=hue("#d4b790","#77687c","#c7bba0"),garden=ink?"#547367":night?"#27544b":"#478355";
          poly([pt(-1.22,-1.02,0),pt(1.22,-1.02,0),pt(1.22,1,0),pt(-1.22,1,0)],winter?snow:stone,wood+"88",rim*.69);
          const steps=frame&&frame.water[id]>2?3:2;
          for(let k=steps;k>0;k--){
            const u=-.81,v=-.11,b=-.87-k*.16,h=d*.072*(steps-k);
            poly([pt(u,b,h),pt(v,b,h),pt(v,b+.18,h),pt(u,b+.18,h)],cream,stone,rim*.53);
          }
          for(const side of [-1,1]){
            const u=side*1.13;
            line(pt(u,-.77,d*.29),pt(u,.81,d*.29),wood,rim*.97);
            for(const v of [-.76,0,.76])line(pt(u,v,0),pt(u,v,d*.37),timber,rim);
          }
          for(const u of [.22,.51,.78]){
            const [cx,cy]=pt(u,-1.06,.11*d),r=size*(.17+.08*Math.cos(id+u*5));
            oval(cx,cy,r,r*.88,garden);
            oval(cx+.12*r,cy-r*.34,r*.87,r*.59,winter?snow:mix(garden,light,.46));
            if(!winter&&size>10)oval(cx+r*.25,cy-r*.52,r*.37,r*.31,spring?light:ivory);
          }
        }
        oval(px+size*.34,py+size*.11,size*1.42,size*.86*ct,shadow);
        const corners=[[-1,-.8],[1,-.8],[1,.8],[-1,.8]];
        for(let i=0;i<4;i++){
          const [x1,y1]=corners[i],[x2,y2]=corners[(i+1)%4];
          /** @param {number} t @param {number} h */
          const side=(t,h)=>pt(x1+t*(x2-x1),y1+t*(y2-y1),h);
          const L=side(0,0),R=side(1,0);
          if(L[0]<=R[0])continue;
          const face=L[1]>R[1]?plaster:mix(plaster,hue("#705164","#272548","#494d47"),.4);
          poly([L,R,side(1,wall),side(0,wall)],landscape?frameColor:face,shadow,rim*.58,id);
          if(landscape)continue;
          if(i%2&&!spire&&!terrace){
            poly([side(0,wall),side(1,wall),side(.5,cap)],face,"",1,id);
            if(gable&&size>6){
              line(side(0,wall),side(1,wall),wood,rim*.93);
              line(side(.5,wall),side(.5,cap),wood,rim*.87);
              poly([side(.32,wall+rise*.34),side(.5,wall+rise*.56),side(.68,wall+rise*.34),
                side(.5,wall+rise*.12)],penthouseLit?ivory:panes,frameColor,rim*.61);
            }
          }
          const wide=L[0]-R[0];
          if(wide<4||st<.18)continue;
          if(size>8){
            line(side(.02,wall-.02),side(.98,wall-.02),shadow,rim*1.5);
            line(side(.01,.03),side(.99,.03),frameColor,rim*.84);
          }
          for(let j=0;j<floors;j++){
            const mid=(j+.52)*story;
            if(j>0&&size>7)line(side(0,j*story),side(1,j*story),frameColor,rim*.78);
            for(const f of wide<8?[.5]:[.26,.74]){
              const door=j===0&&f<=.5&&i%2===0&&(!residents||wide>=8),b=door?0:mid-story*.22,top=mid+story*.25;
              const glowing=occupied!==undefined?j<occupied:
                night?((id*5+i*3+j+(f>.5?1:0))%6!==0):!ink&&(id+i+j)%9===0;
              const color=door?wood:glowing?lightPane:panes;
              if(night&&!door&&glowing){
                const [cx,cy]=side(f,mid);
                const halo=ctx.createRadialGradient(cx,cy,0,cx,cy,size*.66);
                halo.addColorStop(0,"#ffc16b88");halo.addColorStop(1,"#f09b3300");
                ctx.fillStyle=halo;ctx.fillRect(cx-size,cy-size,size*2,size*2);
              }
              poly([side(f-.092,b),side(f+.092,b),side(f+.092,top),side(f-.092,top)],color);
              if(wide>13){
                line(side(f-.115,top),side(f+.115,top),frameColor,rim*.78);
                if(!door)line(side(f-.115,b),side(f+.115,b),ivory,rim*.82);
                if(wide>25)line(side(f,b),side(f,top),door?timber:frameColor,rim*.6);
              }
            }
          }
          if(village&&i%2===0&&wide>10&&size>6){
            const sign=i===0?-1:1,canvas=ink?vermilion:id%2?vermilion:"#327e80";
            /** @param {number} u @param {number} v @param {number} z */
            const out=(u,v,z)=>pt(u*sign,v*sign,z*story);
            if(i===0&&!empty){
              for(let k=0;k<5;k++){
                const u=.18*k,v=u+.18;
                const cloth=winter?snow:k%2?cream:canvas;
                poly([out(u,.81,.84),out(v,.81,.84),out(v,1.19,.66),out(u,1.19,.66)],cloth);
                line(out(u,1.19,.66),out(v,1.19,.66),mix(cloth,wood,.32),rim*1.33);
              }
            }
            if(floors>1){
              const deck=floors-1;
              poly([out(-.81,.8,deck),out(.81,.8,deck),out(.81,1.09,deck),out(-.81,1.09,deck)],timber,wood,rim*.76);
              for(let k=-2;k<=2;k++)line(out(k*.4,1.09,deck),out(k*.4,1.09,deck+.32),wood,rim*.79);
              line(out(-.83,1.09,deck+.32),out(.83,1.09,deck+.32),winter?snow:ivory,rim*1.2);
              if(!winter&&size>10&&(occupied===undefined||occupied>deck)){
                for(const u of [-.63,-.48,-.33])oval(...out(u,1.09,deck+.4),size*.12,size*.09,u===-.48?vermilion:light);
              }
            }
          }
        }
        if(landscape){
          poly(corners.map(([u,v])=>pt(u,v,wall)),hue("#eed3a3","#9488a3","#d1cbbd"),wood,rim,id);
          if(size>6)line(pt(-.96,0,wall),pt(.96,0,wall),wood,rim*.7);
          return;
        }
        const chimney=!tower&&rnd()<.44;
        /** @param {number} size @param {number} h */
        const ring=(size,h)=>corners.map(([u,v])=>pt(u*size,v*size,h));
        if(terrace){
          const coping=wall+d*.31;
          const deck=ring(1,wall),outer=ring(1,coping),inner=ring(.8,coping),well=ring(.8,wall);
          poly(deck,mix(white,frameColor,.34),frameColor,rim*.67,id);
          if(size>8){
            for(const u of [-.4,0,.4])line(pt(u,-.62,wall),pt(u,.62,wall),shadow,rim*.7);
            poly(ring(.27,wall+.09*d),penthouseLit?ivory:panes,white,rim*.94,id);
          }
          for(const front of [false,true])for(let i=0;i<4;i++){
            const j=(i+1)%4;
            if((outer[i][0]>outer[j][0])!==front)continue;
            const low=front?deck:well,high=front?outer:inner;
            poly([low[i],low[j],high[j],high[i]],front?white:mix(white,frameColor,.55),shadow,rim*.68,id);
            poly([outer[i],outer[j],inner[j],inner[i]],sunroof,shadow,rim*.53,id);
            line(outer[i],outer[j],mix(sunroof,ivory,.54),rim*.92);
          }
          return;
        }
        if(spire){
          const eaves=ring(1.11,wall),tip=pt(0,0,cap);
          for(let i=0;i<4;i++){
            const p=eaves[i],q=eaves[(i+1)%4];
            if((q[0]-p[0])*(tip[1]-p[1])<=(q[1]-p[1])*(tip[0]-p[0]))continue;
            poly([p,q,tip],p[1]>q[1]?sunroof:shade,frameColor,rim*.71,id);
            line(p,q,wood,rim*1.24);
            if(size>8){
              for(const t of [.27,.53,.74]){
                line([p[0]+t*(tip[0]-p[0]),p[1]+t*(tip[1]-p[1])],
                  [q[0]+t*(tip[0]-q[0]),q[1]+t*(tip[1]-q[1])],shadow,rim*.71);
              }
              line(p,tip,mix(sunroof,ivory,.4),rim*.72);
            }
          }
          const top=pt(0,0,cap+d*.34);
          line(tip,top,wood,rim);
          oval(...top,size*.1,size*.11,ink?vermilion:ivory);
          return;
        }
        const slope=Math.cos(a+angle),far=slope>0?-1:1;
        for(const sign of [far,-far]){
          if(.97*d*ct+sign*slope*rise*st<=0)continue;
          /** @param {number} u @param {number} t */
          const roofPoint=(u,t)=>pt(u,sign*.97*t,cap-rise*t);
          const color=sign*Math.sin(a+angle)>.1?shade:sunroof;
          poly([roofPoint(-1.1,1),roofPoint(1.1,1),roofPoint(1.1,0),roofPoint(-1.1,0)],color,shadow,rim*.65,id);
          line(roofPoint(-1.1,1),roofPoint(1.1,1),frameColor,rim*.98);
          if(gable)for(const u of [-1.1,1.1])line(roofPoint(u,1),roofPoint(u,0),ivory,rim*1.22);
          if(size>8&&!winter){
            for(const f of [.32,.65])line(roofPoint(-1.09,f),roofPoint(1.09,f),shadow,rim*.73);
            if(size>16)for(let k=-4;k<=4;k++)line(roofPoint(k/4,.04),roofPoint(k/4,.96),ivory+"48",rim*.58);
          }
        }
        line(pt(-1.1,0,cap),pt(1.1,0,cap),mix(sunroof,ivory,.38),rim*1.28);
        if(tower&&(!village||id%5===0)){
          const pole=pt(0,0,cap+d*1.34),[X,Y]=pole;
          line(pt(0,0,cap),pole,wood,rim);
          if(st>.22)poly([pole,[X+size*.84,Y+size*.14],[X+size*.58,Y+size*.29],[X+size*.76,Y+size*.46],[X,Y+size*.39]],vermilion,"",1,id);
        }else if(chimney&&size>5){
          const top=pt(.56,0,cap+d*.51);
          line(pt(.56,0,cap-.02),top,frameColor,size*.21);
          line([top[0]-.14*size,top[1]],[top[0]+.14*size,top[1]],timber,rim*1.28);
        }
      }
      /** @param {XY} pos @param {number} r @param {number} id */
      function sailboat([x,y],r,id){
        /** @param {number} a @param {number} b @returns {XY} */
        const at=(a,b)=>[x+a*r,y+b*r];
        oval(x,y+r*.32,r*1.23,r*.26,shadow);
        if(detail)for(let n=0;n<3;n++){
          const width=.94-n*.23;
          line(at(-width,.61+.22*n),at(width,.61+.22*n),ivory+"7c",rim*.86);
        }
        poly([at(-1,0),at(1,-.1),at(.54,.35),at(-.59,.35)],wood,"",1,id);
        line(at(-1,0),at(1,-.1),timber,rim);
        line(at(-.08,0),at(-.08,-1.72),wood,rim*.86);
        poly([at(-.94,-.17),at(-.64,-.91),at(-.14,-1.59),at(-.14,-.18)],ivory,"",1,id);
        poly([at(.02,-.18),at(.02,-1.36),at(.56,-.9),at(.8,-.23)],ink?"#9a998c":night?"#ce955a":"#f39b45","",1,id);
        if(fine)poly([at(-.07,-1.74),at(.47,-1.62),at(-.07,-1.47)],vermilion);
      }
      const dark=hue("#183345","#12243c","#384641"),cream=hue("#fff8dd","#ffe9c1","#fffaf0");
      /** @param {number} id */
      const deckHeight=id=>levels[id]?heights[id]:.18;
      /** @param {number[]} path @param {boolean} [bridge] */
      function crossing(path,bridge=false){
        /** @type {XY[]} */
        const trail=[];
        /** @param {number} id */
        const deck=id=>bridge?deckHeight(id):heights[id];
        if(path.length){
          const start=grid.cells[path[0]];
          trail.push(bridge?project(start.x,start.y,deck(start.id)):centers[start.id]);
        }
        for(let i=1;i<path.length;i++){
          const from=path[i-1],to=path[i],cell=grid.cells[from],k=cell.edges.indexOf(to);
          // A line joining two Voronoi sites can leave their cells. Cross the actual common edge.
          const p=cell.points[k],q=cell.points[(k+1)%cell.points.length];
          const mid=search?.5:.5+.125*Math.sin(from*59+to*31);
          const x=p[0]+mid*(q[0]-p[0]),y=p[1]+mid*(q[1]-p[1]);
          if(search)trail.push(project(x,y,0));
          else{
            const z=(deck(from)+deck(to))*.5+(bridge?.13:0);
            // Two arcs climb the bank. Their control points stay inside the respective polygons.
            for(const id of [from,to]){
              const base=grid.cells[id],offset=bridge?0:(id===from?1:-1)*clearance(base)*.23;
              const u=base.x+offset*Math.cos(id),v=base.y+offset*Math.sin(id);
              for(let j=1;j<=5;j++){
                const t=id===from?j/5:1-j/5,b=(1-t)**2,m=2*(1-t)*t;
                const high=t*t*(3-2*t);
                trail.push(project(b*base.x+m*u+t*t*x,b*base.y+m*v+t*t*y,deck(id)*(1-high)+z*high));
              }
            }
          }
          if(search)trail.push(centers[to]);
        }
        return trail;
      }
      /** @param {Journey} walk */
      function itinerary(walk){
        const {path,start,goal,current}=walk;
        const scarlet=search?"#ff8a72":hue("#c33528","#ffac59","#ac3829");
        const width=search?Math.min(9,Math.max(2,scale*.13)):Math.min(13,Math.max(1.8,scale*.069));
        const trail=crossing(path);
        if(trail.length>1){
          brush(trail,dark+"ad",width*1.93+1.4);
          brush(trail,cream,width*1.75);
          brush(trail,scarlet,width);
          if(!search)for(let i=10;i<trail.length-1;i+=10){
            oval(...trail[i],width*.92,width*.92,dark);
            oval(...trail[i],width*.68,width*.68,cream);
            oval(...trail[i],width*.36,width*.36,scarlet);
          }
        }
        ctx.textAlign="center";ctx.textBaseline="middle";
        if(search){
          const onPath=new Set(path);
          for(const cell of grid.cells){
            const {id}=cell,[x,y]=centers[id],span=clearance(cell)*scale;
            if(x<-scale||y<-scale||x>w+scale||y>h+scale)continue;
            const mark=id===start?(id===goal?"A·B":"A"):id===goal?"B":"";
            const title=mark||String(id),visited=onPath.has(id);
            const r=Math.min(22,Math.max(mark?6:2,span*.65));
            if(!walk.passable[id]){
              const d=Math.min(9,span*.28);
              if(!levels[id])for(const dy of [-.38,.38])line([x-d,y+dy*d],[x+d,y+dy*d],"#679ab1",rim);
              else line([x-d,y+d],[x+d,y-d],"#9698a4",rim*1.4);
              continue;
            }
            if(id===current){
              oval(x,y,r+2.7,r+2.7,"#fffefa");
              oval(x,y,r,r,dark);
            }
            if(mark||visited){
              oval(x,y,r,r,mark?cream:dark);
              oval(x,y,r*.86,r*.86,mark?id===start?"#115969":"#af3727":scarlet);
            }
            const radius=mark||visited||id===current?r:span;
            const font=Math.min(21,radius*1.15,radius*2.18/title.length,span*.86);
            if(font<8&&!mark&&id!==current)continue;
            ctx.font="700 "+Math.max(9,Math.floor(font))+"px ui-monospace, monospace";
            ctx.fillStyle=mark?"#ffffff":visited||walk.open[id]?"#102734":"#e8f2eb";
            ctx.fillText(title,x,y+.5,Math.max(mark?10:6,radius*1.55));
            if(mark&&span>=29){
              const label=Math.min(12,span*.32),top=y-span*.81;
              line([x-label,top],[x+label,top],dark,label*1.24);
              ctx.fillStyle="#ffffff";
              ctx.font="500 "+label+"px ui-monospace, monospace";
              ctx.fillText("#"+id,x,top+.5,span*1.12);
            }
          }
          return;
        }
        const size=Math.min(39,Math.max(14,scale*.43));
        /** @param {number} id @param {string} label @param {number} side */
        function pennant(id,label,side){
          const [x,y]=centers[id],r=size;
          if(x+r*1.55*side<0||x+r*1.55*side>w)side=-side;
          const top=y<r*2.24?.67:2.12;
          /** @param {number} u @param {number} v @returns {XY} */
          const at=(u,v)=>[x+r*u*side,y+r*(v-top)];
          const cloth=id===start?"#115969":"#b03625";
          oval(x+r*.17,y+r*.04,r*.55,r*.19,shadow);
          oval(x,y,r*.31,r*.17,dark);
          oval(x,y,r*.25,r*.12,cream);
          line([x,y],at(0,0),dark,r*.155);
          line([x,y],at(0,0),cream,r*.054);
          poly([at(0,.09),at(.96,.02),at(1.53,.18),at(1.23,.56),at(1.45,1.04),at(.84,.92),at(0,1.02)],cloth,cream,r*.06);
          poly([at(.96,.05),at(.86,.91),at(1.39,1),at(1.19,.55),at(1.49,.2)],"#160e2e34");
          oval(...at(0,0),r*.107,r*.107,dark);
          oval(...at(0,0),r*.071,r*.071,ivory);
          ctx.fillStyle="#fffced";ctx.font="bold "+Math.round(r*.69)+"px Georgia, serif";
          ctx.fillText(label,...at(label.length>1?.66:.47,.57),r*(label.length>1?1.07:.7));
        }
        if(!walk.done&&current>=0&&current!==start&&current!==goal){
          const [x,y]=centers[current],r=size*.76;
          /** @param {number} a @param {number} b @returns {XY} */
          const at=(a,b)=>[x+r*a,y+r*b];
          oval(x,y,r*.58,r*.16,shadow);
          for(const sign of [-1,1])line(at(0,-.41),at(.18*sign,0),dark,r*.17);
          line(at(.46,-.88),at(.34,.05),wood,r*.095);
          poly([at(0,-1.06),at(.43,-.43),at(-.48,-.29)],vermilion,dark,r*.05);
          line(at(.11,-.81),at(.41,-.65),ivory,r*.107);
          oval(...at(0,-1.03),r*.25,r*.23,dark);
          poly([at(-.54,-1.05),at(0,-1.45),at(.54,-1.05)],ivory,wood,r*.06);
        }
        const side=centers[start][0]<=centers[goal][0]?-1:1;
        pennant(start,start===goal?"A·B":"A",side);
        if(start!==goal)pennant(goal,"B",-side);
        compass();
      }
      function compass(){
        const r=Math.min(43,Math.min(w,h)*.055),x=1.77*r,y=h-1.79*r-(quality?0:52);
        if(r<12)return;
        const north=Math.atan2(-c*ct,s);
        /** @param {number} i @param {number} d @returns {XY} */
        const point=(i,d)=>[x+r*d*Math.cos(north+i*Math.PI/24),y+r*d*Math.sin(north+i*Math.PI/24)];
        const needle=night?"#fff1be":dark;
        oval(x,y,r*.81,r*.81,night?"#18334588":"#fffaf24a");
        for(let i=0;i<48;i++)line(point(i,i%6?.74:.68),point(i,.81),needle+"bc",i%6?.7:1.4);
        for(let i=0;i<48;i+=6){
          const p=point(i,i%12?.55:.97);
          poly([[x,y],point(i+6,.17),p],i?needle:"#b43724");
          poly([[x,y],point(i-6,.17),p],night?wood:cream,needle,.62);
        }
        oval(x,y,r*.122,r*.122,dark);oval(x,y,r*.07,r*.07,ivory);
        ctx.font="bold "+Math.max(9,Math.round(r*.42))+"px Georgia, serif";
        ctx.fillStyle=needle;ctx.fillText("N",...point(0,1.26));
      }
      /** @param {XY[]} points @param {string} color @param {number} width */
      function dash(points,color,width){
        const d=Math.max(4,width*2.9);
        for(let i=1;i<points.length;i++){
          const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y;
          const count=Math.min(48,Math.max(1,Math.round(Math.hypot(dx,dy)/d)));
          /** @param {number} j @returns {XY} */
          const at=j=>[x+dx*j/count,y+dy*j/count];
          for(let k=0;k<count;k++)line(at(k+.16),at(k+.64),color,width);
        }
      }
      /** @param {number} id @param {number} k @returns {XY[]} */
      function inset(id,k){
        const [x,y]=centers[id];
        return surfaces[id].map(([u,v])=>[x+k*(u-x),y+k*(v-y)]);
      }
      /** @param {number} id @param {number} offset */
      function earthworks(id,offset){
        const r=clearance(grid.cells[id])*scale;
        const width=Math.max(.75,Math.min(2.5,r*.08));
        const crest=inset(id,.9),base=inset(id,.75),color=offset>0?"#ffc26d":"#5be0f4";
        poly(crest,"",offset>0?"#673c22":"#103f5d",width*2.1);
        poly(crest,"",color,width);
        if(offset>0)dash([...base,base[0]],color,width);
        else poly(base,"",color,width*.8);
      }
      /** @param {Village} town @param {number} home */
      function passage({plots},home){
        if(engineering)return engineering.paths[home].slice();
        const path=[home];
        for(let id=home;id!==plots[home].root&&!exits.has(id);){
          const parent=plots[id].parent;
          if(!grid.cells[id].neighbors.includes(parent)||plots[parent].distance>=plots[id].distance)return [];
          path.push(parent);id=parent;
        }
        return path;
      }
      /** @param {Art} mapping @param {number} value */
      function ramp({colors:[low,mid,high],map},value){
        const t=map?map(value):value;
        return t<.5?mix(low,mid,t*2):mix(mid,high,t*2-1);
      }
      /** @param {Village} town @param {Residents} frame @param {Art} mapping */
      function traffic(town,{occupied},mapping){
        // A shared lane carries the sum in both directions. Trace it once, in the same direction as the paving.
        /** @type {Map<number,{path:XY[],count:number}>} */
        const edges=new Map();
        let peak=0;
        for(const [home,n] of occupied.entries()){
          if(!n)continue;
          const chain=passage(town,home);
          for(let i=1;i<chain.length;i++){
            const u=chain[i-1],v=chain[i],key=Math.min(u,v)*occupied.length+Math.max(u,v);
            let edge=edges.get(key);
            if(!edge){
              const path=crossing(town.plots[v].parent===u?[u,v]:[v,u]);
              if(search&&i===1){
                const [x,y]=centers[home],[a,b]=path[1];
                path[2]=[x+(a-x)*.65,y+(b-y)*.65];
              }
              edge={path,count:0};
              edges.set(key,edge);
            }
            edge.count+=n;
            peak=Math.max(peak,edge.count);
          }
        }
        const threads=Array.from(edges.values(),({path,count})=>{
          const t=count/peak,width=planWidth*(.36+Math.sqrt(t)*1.12);
          return {path,color:ramp(mapping,t),width};
        });
        for(const {path,width,color} of threads){
          brush(path,color+(night?"50":"32"),width*2.75);
          brush(path,dark+"bf",width*1.42);
        }
        for(const {path,width,color} of threads){
          brush(path,color,width);
          brush(path,cream+(ink?"68":"ac"),width*.2);
          const mid=path[(path.length-1)/2];
          oval(...mid,width*.79,width*.79,color+"aa");
          oval(...mid,width*.34,width*.34,cream);
        }
      }
      /** @param {Village} town @param {Residents} frame @param {Art} mapping */
      function pressure(town,{load,capacity},mapping){
        for(const [id,p] of town.plots.entries()){
          if(p.distance!==0&&p.kind!=="lane")continue;
          const t=load[id]/capacity,color=ramp(mapping,t),r=clearance(grid.cells[id])*scale;
          const width=Math.max(.75,Math.min(4,r*.12));
          const contour=inset(id,sites.has(id)?.96:.46+t*.39);
          poly(contour,color+(night?"56":"39"),dark+"cc",width*1.65);
          poly(contour,"",color,width);
          if(t>0&&r>6)poly(inset(id,.3+t*.26),"",mix(color,cream,.45),width*.57);
          if(t===1)poly(inset(id,.71),"",color,width*.71);
        }
      }
      /** @param {Residents} frame @param {Art} mapping */
      function migration({occupied},mapping){
        for(const [id,n] of occupied.entries()){
          const change=n-(mapping.previous[id]??0);
          if(!n&&!change)continue;
          const color=ramp(mapping,(Math.sign(change)+1)/2);
          const [x,y]=centers[id],r=clearance(grid.cells[id])*scale;
          const d=Math.min(8,r*.24),cy=y+(search?-.74:.74*ct)*r;
          if(!change){
            oval(x,cy,d*.58,d*.58,dark);
            oval(x,cy,d*.41,d*.41,color);
            continue;
          }
          const count=Math.abs(change);
          const direction=Math.sign(change)*(search?1:-1);
          // Each plume is one net arrival or departure, independent of the previous street geometry.
          for(let k=0;k<count;k++){
            const cx=x+(k-(count-1)*.5)*d*1.44;
            /** @param {number} u @param {number} v @returns {XY} */
            const at=(u,v)=>[cx+u*d,cy+v*d*direction];
            oval(cx,cy,d*.91,d*1.31,color+"53");
            poly([at(0,1),at(-.68,-.28),at(-.19,-.16),at(0,-1),at(.19,-.16),at(.68,-.28)],
              color,dark,d*.19);
            line(at(0,-.23),at(0,.38),cream,d*.16);
          }
        }
      }
      /** @param {Village} town */
      function access(town){
        if(probe)return;
        if(art&&residents){
          if(art.mode==="traffic")traffic(town,residents,art);
          else if(art.mode==="pressure")pressure(town,residents,art);
          else migration(residents,art);
          return;
        }
        const {focus,plots}=town,start=plots[focus];
        if(!start||start.root<0||!town.heights[focus]&&!alleys.has(focus)&&!(engineering&&start.kind==="house"))return;
        const path=passage(town,focus);
        if(!path.length)return;
        const route=crossing(path.reverse()),width=Math.max(2,Math.min(7,scale*.081));
        brush(route,dark,width*1.84);
        brush(route,engineering?.rerouted.includes(focus)?"#d7ff7f":search?"#90fbff":hue("#35e6ec","#77fbed","#cf392e"),width);
        for(const id of path){
          oval(...centers[id],width,width,dark);
          oval(...centers[id],width*.64,width*.64,cream);
        }
      }
      /** @param {Probe} trial */
      function searchTree({from,to,blocked,steps,cursor}){
        const width=Math.max(1.6,Math.min(6,scale*.077)),teal="#66e4db",lime="#d7ff7f";
        const shown=steps.slice(0,cursor),current=shown.at(-1)?.id;
        const result=cursor===steps.length?to:[];
        // Keep the shared edge in each crossing, even where an atlas arc is shorter than a dash.
        const base=crossing(from).filter((_,i)=>search||i%5===0);
        brush(base,dark+"e6",width*1.96);
        for(const {id,parent,state} of shown){
          if(parent<0)continue;
          const branch=crossing([parent,id]);
          brush(branch,dark+"cc",width*1.58);
          brush(branch,state==="full"||state==="water"?teal+"89":teal,width*.76);
        }
        dash(base,"#ffe8aa",width*.86);
        if(result.length){
          const trail=crossing(result);
          brush(trail,dark,width*2.18);
          brush(trail,lime,width*1.2);
        }
        const chosen=new Set(result);
        /** @param {number} id @param {string} state */
        function mark(id,state){
          const [x,y]=centers[id],r=Math.max(2.7,Math.min(12,clearance(grid.cells[id])*scale*.4));
          if(id===current){
            oval(x,y,r*1.63,r*1.63,dark);
            oval(x,y,r*1.47,r*1.47,"#ffc553");
            oval(x,y,r*1.14,r*1.14,dark);
          }
          if(state==="full"){
            oval(x,y,r*1.12,r*1.12,dark);
            oval(x,y,r*.9,r*.9,"#d73d31");
            line([x-r*.5,y],[x+r*.5,y],"#fff9e8",r*.34);
          }else if(state==="water"){
            oval(x,y,r*1.12,r*1.12,"#103f5d");
            brush([[x-r*.7,y],[x-r*.3,y-r*.23],[x+r*.3,y+r*.23],[x+r*.7,y]],"#71e1ff",r*.33);
          }else if(state==="home"||state==="exit"){
            poly([[x,y-r],[x+r,y],[x,y+r],[x-r,y]],state==="home"?cream:lime,dark,r*.27);
          }else{
            oval(x,y,r*.74,r*.74,dark);
            oval(x,y,r*.48,r*.48,chosen.has(id)?lime:teal);
          }
        }
        const nodes=new Map([[from[0],"home"]]);
        if(blocked>=0)nodes.set(blocked,"full");
        for(const {id,state} of shown)nodes.set(id,state);
        for(const [id,state] of nodes)mark(id,state);
      }
      const mainRoad=search?"#ffcd71":hue("#d58139","#fa9f52","#b68e64");
      const planWidth=Math.max(1.5,Math.min(5,scale*.072));
      /** @param {number} r */
      const ringRadius=r=>Math.min(planWidth*2.3,r*.79);
      /** @param {Village} town */
      function lanePaths(town){
        return town.lanes.map(([from,to])=>({from,to,path:crossing([from,to]),main:exits.has(to)}));
      }
      function streetSigns(){
        if(!adaptive)return;
        const {opened,closed}=adaptive;
        if(exits.has(opened)){
          const [x,y]=centers[opened],r=clearance(grid.cells[opened])*scale;
          const d=search&&atCapacity(opened)?ringRadius(r)*.39:Math.min(9,r*.57,Math.max(3,scale*.123));
          poly([[x,y-d],[x+d,y],[x,y+d],[x-d,y]],"#ffda65",dark,d*.29);
        }
        for(const id of closed){
          const [x,cy]=centers[id],r=clearance(grid.cells[id])*scale;
          const y=cy+r*ct*(search?.84:.64),d=Math.min(11,r*.36);
          /** @type {XY[]} */
          const wave=[[x-d,y],[x-d*.5,y-d*.23],[x+d*.5,y+d*.23],[x+d,y]];
          brush(wave,"#123c53",Math.max(2,d*.46));
          brush(wave,"#6cedff",Math.max(1,d*.23));
        }
      }
      /** @param {Village} town @param {number} width */
      function streetPlan(town,width){
        const lanes=lanePaths(town);
        for(const {path,main} of lanes)brush(path,dark,width*(main?2.3:1.67));
        for(const {path,main} of lanes)brush(path,main?mainRoad:"#f3ebd2",width*(main?1.35:.87));
        access(town);
        for(const cell of grid.cells){
          const {id}=cell,{kind}=town.plots[id],n=town.heights[id];
          if(changes.has(id))poly(surfaces[id],"","#fffde5",width*.65);
          if((alleys.has(id)||kind==="road")&&atCapacity(id)){
            const radius=ringRadius(clearance(cell)*scale);
            oval(...centers[id],radius,radius,dark);
            oval(...centers[id],radius*.81,radius*.81,fullRing);
            oval(...centers[id],radius*.46,radius*.46,dark);
          }
          if(!levels[id]||sites.has(id)||blocked.has(id)||alleys.has(id)||kind==="road")continue;
          const [x,y]=centers[id],r=clearance(cell)*scale;
          if(kind==="tree"){
            const d=r*.48;
            poly([[x,y-d],[x+d,y+d*.64],[x-d,y+d*.64]],"#91d5a1");
            line([x,y+d*.56],[x,y+d],"#91d5a1",width*.59);
          }else if(kind==="water"){
            for(const dy of [-.16,.16])line([x-r*.5,y+r*dy],[x+r*.5,y+r*dy],"#86deef",width*.58);
          }else{
            const label="#"+id,size=Math.min(19,Math.floor(r*(residents?.91:1.08)));
            const font=Math.min(11,Math.floor(r*1.78/label.length));
            const secondary=font>=9&&(!n||r>=(art?.mode==="migration"?32:21));
            if(n&&size>=8){
              ctx.font="bold "+size+"px ui-monospace, monospace";
              const value=residents?residents.occupied[id]+"/"+n:String(n);
              ctx.fillStyle="#172538";ctx.fillText(value,x,y-(secondary?font*.56:0));
            }
            if(secondary){
              ctx.font=font+"px ui-monospace, monospace";
              ctx.fillStyle=n?"#203145":"#9cb7c7";ctx.fillText(label,x,y+(n?size*.6:0));
            }
          }
        }
      }
      /** @param {Network} map */
      function networkMap(map){
        const plan=map.view==="plan",current=village?undefined:map.candidates[map.index-1];
        const width=planWidth,radius=Math.min(23,scale*(plan?.32:.4));
        const accepted="#63dfc1",pass="#ff8068",future="#859ab2";
        const focus=current?.accepted?accepted:pass;
        ctx.textAlign="center";ctx.textBaseline="middle";
        /** @param {number} id */
        const active=id=>id===current?.from||id===current?.to;
        const markerSizes=new Map(map.sites.map(id=>{
          const [x,y]=centers[id];
          const nearest=map.sites.length<=48?Math.min(...map.sites.filter(j=>j!==id)
            .map(j=>Math.hypot(x-centers[j][0],y-centers[j][1]))):scale*clearance(grid.cells[id])*2;
          return [id,Math.min(nearest*.42,village?scale*clearance(grid.cells[id])*.91:Infinity,Math.max(map.sites.length<=48?17:0,radius))];
        }));
        /** @param {number} id */
        const nodeSize=id=>markerSizes.get(id)??0;
        for(const {id,points,edges} of grid.cells){
          const [x,y]=centers[id],r=scale*clearance(grid.cells[id]);
          if(blocked.has(id)){
            const d=Math.min(10,r*.48);
            for(const sign of [-1,1])line([x-d,y+d*sign],[x+d,y-d*sign],pass,width*.78);
          }else if(preferred.has(id)&&!village){
            const d=Math.min(10,r*.48);
            for(const sign of [-1,1])line([x-d,y+d*sign*.35],[x+d,y+d*sign*.35],"#b6ffcb",width*.72);
          }else if(!plan&&levels[id]){
            oval(x,y,1.4,1.4,"#61859b77");
          }
          if(!plan||!levels[id]||village)continue;
          for(let k=0;k<points.length;k++){
            const j=edges[k];
            if(j>=0&&levels[j]&&map.owner[j]===map.owner[id])continue;
            const surface=surfaces[id];
            line(surface[k],surface[(k+1)%points.length],"#d3e8e1a8",width*.46);
          }
        }
        if(plan){
          if(village)for(const {id,neighbors} of grid.cells){
            if(types[id]!==3||blocked.has(id))continue;
            const tone=village.plots[id].root<0?"#8493a3":"#e0bc7a";
            for(const j of neighbors)if(types[j]===3?j>id&&!blocked.has(j):village.plots[j].distance===0)
              brush(crossing([id,j]),tone,width*.9);
            oval(...centers[id],width*.67,width*.67,tone);
          }
          const paths=map.segments.map(pair=>crossing(pair));
          for(const path of paths)brush(path,dark,width*2.3);
          for(const path of paths)brush(path,mainRoad,width*1.35);
          if(current){
            const path=crossing(current.path);
            if(current.accepted){
              brush(path,cream,width*2);
              brush(path,"#ed7d3a",width*1.36);
            }else dash(path,pass,width);
          }
          if(village){streetPlan(village,width);streetSigns();}
          else for(const cell of grid.cells){
            const {id}=cell;
            if(!levels[id]||sites.has(id)||blocked.has(id)||preferred.has(id))continue;
            const r=clearance(cell)*scale,[x,y]=centers[id];
            const font=Math.floor(Math.min(14,r*.69,r*1.82/String(id).length));
            if(font<9)continue;
            ctx.font="600 "+font+"px ui-monospace, monospace";
            const d=font*Math.max(.55,.39*String(id).length);
            const crossed=paved.has(id)||current?.path.includes(id);
            if(crossed)line([x-d+font*.5,y],[x+d-font*.5,y],dark+"ea",font*1.22);
            ctx.fillStyle=crossed?cream:"#ffffffde";ctx.fillText(String(id),x,y+.5);
          }
        }else{
          const cells=map.sites.map(id=>({point:centers[id],radius:nodeSize(id)}));
          const size=Math.min(16,Math.max(11,scale*.29));
          /** @type {{point:XY,radius:number}[]} */
          const labels=[];
          const edges=map.candidates.map((link,i)=>{
            const {from,to}=link,[x,y]=centers[from],[u,v]=centers[to],dx=u-x,dy=v-y;
            const len=Math.hypot(dx,dy)||1;
            const color=i<map.index?link.accepted?accepted:pass:future;
            let curve=0;
            if(map.sites.length<=64){
              for(const {point:[px,py],radius:r} of cells){
                const distance=((px-x)*dy-(py-y)*dx)/len;
                const along=((px-x)*dx+(py-y)*dy)/len;
                if(along>1e-6&&along<len-1e-6&&Math.abs(distance)<r+width){
                  curve=(distance<0?-1:1)*Math.min(len*.36,r*2.2+width);break;
                }
              }
            }
            /** @param {number} t @returns {XY} */
            const point=t=>[x+dx*t-dy/len*curve*4*t*(1-t),y+dy*t+dx/len*curve*4*t*(1-t)];
            const path=curve?Array.from({length:17},(_,n)=>point(n/16)):[centers[from],centers[to]];
            return {link,color,path,point,len};
          });
          const last=edges[map.index-1];
          for(const {link,color,path} of [...edges.slice(map.index),...edges.slice(0,map.index)]){
            if(link===current)brush(path,cream,width*2.35);
            if(color===pass)dash(path,pass,width*1.3);
            else brush(path,color,color===future?width*.52:width*1.26);
          }
          for(const {link,color,point,len} of last?[last,...edges.filter(e=>e!==last)]:edges){
            if(link!==current&&(len<2.4*radius+size*1.6||map.sites.length>64))continue;
            const label=String(link.cost),d=size*(.4+.31*label.length);
            const spot=[.5,.37,.63,.25,.75].map(point).find(([x,y])=>
              [cells,labels].every(group=>group.every(({point:[u,v],radius:r})=>Math.hypot(x-u,y-v)>r+d+1)));
            if(!spot)continue;
            labels.push({point:spot,radius:d});
            const [x,y]=spot,cap=d-size*.52;
            line([x-cap,y],[x+cap,y],color,size*1.51);
            line([x-cap,y],[x+cap,y],link===current?color:"#152636",size*1.28);
            ctx.font="700 "+size+"px ui-monospace, monospace";
            ctx.fillStyle=link===current?"#132634":color===future?"#d1dce2":color;
            ctx.fillText(label,x,y+.5);
          }
        }
        for(const id of map.sites){
          const [x,y]=centers[id],r=nodeSize(id),text=String(id);
          if(active(id))oval(x,y,r+width,r+width,focus);
          if(atCapacity(id))oval(x,y,r*1.1,r*1.1,fullRing);
          else oval(x,y,r,r,cream);
          oval(x,y,r*.86,r*.86,stationColor(id));
          const size=Math.floor(Math.min(19,r,r*2.15/text.length));
          if(size<8)continue;
          ctx.font="bold "+size+"px ui-monospace, monospace";
          ctx.fillStyle="#ffffff";ctx.fillText(text,x,y+.5,r*1.5);
        }
      }
      /** @param {number} id */
      function stationColor(id){
        return mix(territory.get(id)??"#33706a","#132234",.36);
      }
      /** @param {XY[]} path @param {XY} ends @param {number} width */
      function archSpan(path,ends,width){
        const [x,y]=path[0],[u,v]=path.at(-1)??path[0];
        const crown=(deckHeight(ends[0])+deckHeight(ends[1]))*.5+.13;
        const length=Math.hypot(u-x,(v-y)/ct)||1;
        const nx=-(v-y)/ct/length*width*.52,ny=(u-x)/length*width*.52*ct;
        /** @param {number} k @param {number} side @param {number} [z] @returns {XY} */
        const at=(k,side,z=0)=>[path[k][0]+side*nx,path[k][1]+side*ny-width*z*st];
        const rail=hue("#aa3727","#dc7741","#7e3832"),lantern=night?"#ffdc7b":cream;
        for(const sign of [-1,1]){
          brush(path.map((p,k)=>at(k,sign,-.26)),wood,width*.38);
          for(const [side,id] of ends.entries()){
            if(levels[id])continue;
            const k=side?8:2,t=.4,smooth=t*t*(3-2*t);
            const foot=at(k,sign,-scale*(deckHeight(id)*(1-smooth)+crown*smooth)/width);
            line(foot,at(k,sign),wood,width*.32);
            oval(...foot,width*.35,width*.12,shadow);
          }
        }
        brush(path,timber,width*1.2);
        for(let k=1;k<10;k++)line(at(k,-1),at(k,1),wood,rim*.72);
        for(const sign of [-1,1]){
          const side=path.map((p,k)=>at(k,sign,.54));
          for(const k of [0,2,5,8,10]){
            line(at(k,sign),at(k,sign,.71),rail,width*.17);
            oval(...at(k,sign,.71),width*.12,width*.11,lantern);
          }
          brush(side,rail,width*.175);
          brush(side,lantern,rim*.74);
        }
      }
      /** @type {{x:number,y:number,w:number,h:number}[]} */
      const flags=[];
      /** @param {Run["grid"]["cells"][number]} cell */
      function beacon(cell){
        const {id}=cell,[x,y]=centers[id],r=scale*clearance(cell)*.67;
        const color=stationColor(id),coast=cell.neighbors.some(j=>!levels[j]);
        const wall=night?"#919aaa":winter?"#e0e9f3":cream;
        const tile=winter?mix(snow,color,.34):coast?vermilion:color;
        oval(x+r*.28,y+r*.12,r*1.6,r*.88*ct,shadow);
        oval(x,y,r*1.1,r*ct,dark);oval(x,y,r,r*.92*ct,ivory);
        if(r<4){oval(x,y,r*.65,r*.65*ct,color);return;}
        const height=st*(coast?2.45:1.52);
        /** @param {number} i @param {number} d @param {number} z @returns {XY} */
        const pt=(i,d,z)=>[x+r*d*Math.cos(i*Math.PI/4+a),y+r*(d*Math.sin(i*Math.PI/4+a)*ct-z)];
        /** @param {number} bottom @param {number} lo @param {number} top @param {number} hi @param {string} tone */
        function tier(bottom,lo,top,hi,tone){
          for(let i=0;i<8;i++){
            const L=pt(i,lo,bottom),R=pt(i+1,lo,bottom),U=pt(i,hi,top),V=pt(i+1,hi,top);
            if((L[0]-R[0])*(U[1]-R[1])-(L[1]-R[1])*(U[0]-R[0])>0)continue;
            const shade=.21+.19*Math.cos((i+.5)*Math.PI/4+a);
            poly([L,R,V,U],mix(tone,dark,shade),dark+"85",rim*.52);
          }
        }
        const d=coast?.45:.68;
        tier(0,.82,height,d,wall);
        if(coast)tier(height*.33,.7,height*.59,.61,vermilion);
        else{
          for(let i=0;i<8;i++)if(pt(i,.84,0)[1]>y){
            line(pt(i,.84,0),pt(i,.68,height),wood,r*.095);
            line(pt(i+.5,.78,height*.21),pt(i+.5,.74,height*.68),night?ivory:dark,r*.24);
          }
        }
        tier(height,d*1.29,height+.13*st,d*1.29,color);
        const top=height+.79*st,roof=top+.85*st;
        tier(height+.13*st,d*.9,top,d*.9,night?"#ffbe44":"#ffe5a5");
        for(let i=0;i<8;i++)line(pt(i,d*.92,height+.13*st),pt(i,d*.92,top),wood,r*.086);
        if(night){
          const cy=y-r*(height+top)*.5,lamp=ctx.createRadialGradient(x,cy,0,x,cy,r*2.4);
          lamp.addColorStop(0,"#fff5aade");lamp.addColorStop(.27,"#ffc3477a");lamp.addColorStop(1,"#ff974000");
          ctx.fillStyle=lamp;ctx.fillRect(x-r*2.4,cy-r*2.4,r*4.8,r*4.8);
        }
        tier(top,d*1.62,top+.19*st,d*.91,tile);
        tier(top+.19*st,d*.91,roof,0,tile);
        const [cx,cy]=pt(0,0,roof);
        const unit=Math.min(21,Math.max(sites.size<=24?14:6,r*1.11));
        const label=String(id),wide=unit*(.72+label.length*.54);
        const first=x>w*.72?-1:1;
        const side=[first,-first].find(sign=>{
          const fx=cx+sign*wide*.5;
          return fx>wide*.5&&fx<w-wide*.5&&cy>1.55*unit&&
            !flags.some(f=>Math.abs(fx-f.x)<(wide+f.w)*.53&&Math.abs(cy-f.y)<Math.max(unit,f.h)*1.22);
        });
        if(!side||unit<8)return;
        flags.push({x:cx+side*wide*.5,y:cy,w:wide,h:unit});
        line([cx,cy],[cx,cy-unit*1.5],dark,rim*1.65);
        oval(cx,cy-unit*1.5,rim*1.8,rim*1.8,ivory);
        const end=cx+wide*side;
        poly([[cx,cy-unit*1.4],[end,cy-unit*1.4],[end-side*unit*.24,cy-unit*.89],
          [end,cy-unit*.32],[cx,cy-unit*.32]],color,cream,rim*.96);
        ctx.fillStyle="#fffdeb";ctx.font="bold "+Math.round(unit*.78)+"px ui-monospace, monospace";
        ctx.fillText(label,(cx+end)/2-side*unit*.08,cy-unit*.82,wide-unit*.47);
      }
      /** @param {Village} town */
      function streets(town){
        const width=Math.max(1.45,scale*.092),stone=material.road==="stone",wooden=material.road==="wood";
        const paving=stone?hue("#d2ccc2","#949fb9","#d2d0cb"):wooden?timber:hue("#f3d59b","#d69c72","#e7dcca");
        const edge=stone?dark:wood;
        for(const {id} of grid.cells){
          const parent=probe?.from[0]===id?probe.from[1]:engineering?.paths[id][1]??town.plots[id].parent;
          if(!town.heights[id]||parent<0)continue;
          const spur=crossing([parent,id]);
          brush(spur,shadow,width*.86);
          brush(spur,paving,width*.53);
        }
        const paths=lanePaths(town);
        for(const {path,main} of paths)brush(path,shadow,width*(main?2.85:1.78));
        for(const {path,main} of paths)brush(path,main?dark:edge,width*(main?2.21:1.25));
        for(const {path,main} of paths)brush(path,main?mainRoad:paving,width*(main?1.5:1));
        for(const {from,to,path,main} of paths){
          const rise=heights[from]!==heights[to];
          if(main)brush(path,night?"#fff6a8":ivory,width*.26);
          if(width>2&&(stone||wooden||rise))for(let j=2;j<=8;j+=stone&&!rise?2:1){
            const [x,y]=path[j],dx=path[j+1][0]-path[j-1][0],dy=path[j+1][1]-path[j-1][1];
            const size=width*(main?.68:.42)/(Math.hypot(dx,dy)||1);
            line([x-dy*size,y+dx*size],[x+dy*size,y-dx*size],edge+"94",rim*.69);
          }
          if(!fine)continue;
          const [x,y]=centers[to],post=x+(to%2?-1:1)*width*(main?1.18:.79),h=width*2.21*st;
          oval(post,y+width*.17,width*.68,width*.29,shadow);
          line([post,y],[post,y-h],wood,width*.22);
          const lit=night&&(!residents||!probe&&residents.load[to]>0);
          if(lit){
            const lamp=ctx.createRadialGradient(post,y-h,0,post,y-h,width*2.4);
            lamp.addColorStop(0,"#ffcd67ed");lamp.addColorStop(1,"#ff961100");
            ctx.fillStyle=lamp;ctx.fillRect(post-width*2.4,y-h-width*2.4,width*4.8,width*4.8);
          }
          if(atCapacity(to)){
            oval(post,y-h,width*.57,width*.53,hue("#d9412c","#ff6638","#a93727"));
            oval(post,y-h,width*.22,width*.46,lit?cream:ivory);
            line([post,y-h+width*.52],[post,y-h+width*.94],vermilion,rim*1.37);
          }else oval(post,y-h,width*.38,width*.45,lit?"#fffaba":night?timber:ivory);
          line([post-width*.35,y-h-width*.46],[post+width*.35,y-h-width*.46],winter?snow:dark,rim);
        }
      }
      /** @param {Network} map */
      function buildLinks(map){
        // Place buildings in the widest unoccupied wedge, so turning the camera does not move them.
        /** @type {number[][]} */
        const bends=grid.cells.map(()=>[]);
        for(const [u,v] of map.segments){
          const a=grid.cells[u],b=grid.cells[v],angle=Math.atan2(b.y-a.y,b.x-a.x);
          bends[u].push(angle);
          bends[v].push(angle>0?angle-Math.PI:angle+Math.PI);
        }
        for(const id of paved){
          if(!levels[id]||sites.has(id))continue;
          const rays=bends[id].sort((a,b)=>a-b),radius=clearance(grid.cells[id])*.64;
          let gap=-1,theta=0;
          rays.push(rays[0]+Math.PI*2);
          for(let i=1;i<rays.length;i++)if(rays[i]-rays[i-1]>gap){
            gap=rays[i]-rays[i-1];theta=(rays[i]+rays[i-1])/2;
          }
          banks.set(id,[radius*Math.cos(theta),radius*Math.sin(theta)]);
        }
        const width=Math.max(2,scale*.12);
        const paths=map.segments.map(pair=>{
          const bridge=!levels[pair[0]]||!levels[pair[1]];
          return {bridge,pair,path:crossing(pair,bridge)};
        });
        const cap=night?"#fff6a8":ivory;
        for(const {path} of paths)brush(path,shadow,width*2.25);
        for(const {path} of paths)brush(path,dark+"c6",width*1.74);
        for(const {path} of paths)brush(path,cream,width*1.28);
        for(const {path} of paths)brush(path,mainRoad,width);
        for(const {path,pair,bridge} of paths){
          if(bridge)archSpan(path,pair,width*1.37);
          else{
            brush(path,cap,width*.19);
            if(night&&fine)oval(...path[5],width*.29,width*.26,cream);
          }
        }
      }
      if(frame&&(stream||delta))channels(frame);
      if(scenic){
        roads();
        if(village)streets(village);
        if(net)buildLinks(net);
        for(const {cell} of order){
          const {id}=cell,t=types[id],[x,y]=centers[id],rnd=WorldGrid.random(8388+id*13+setup.seed);
          if(sites.has(id)||!levels[id]&&paved.has(id))continue;
          if(x<-scale||x>w+scale||y<-scale||y>h+2*scale)continue;
          if(village){
            if(paved.has(id)||alleys.has(id))continue;
            const n=village.heights[id];
            if(n>0){
              if(changes.has(id))poly(surfaces[id],ivory+"43",ivory,rim*1.28);
              house(cell,n,clearance(cell));continue;
            }
          }else if(t>=4)house(cell,t-3,clearance(cell));
          if(forest&&eco&&habitat(id))vegetation(cell,eco);
          else if(t===2&&!forest){
            const r=clearance(cell)*scale;
            const offset=banks.get(id);
            if(offset&&paved.has(id))tree(project(cell.x+offset[0],cell.y+offset[1],heights[id]),r*.58,id,rnd());
            else{
              tree([x-r*.35,y-r*.19*ct],r*(.6+rnd()*.28),id,rnd());
              tree([x+r*.32,y+r*.23*ct],r*(.68+rnd()*.3),id,rnd());
            }
          }
          if(town&&t===0&&rnd()<.056&&material.boats&&(!delta||y>horizon+scale*.15)&&cell.neighbors.every(j=>!levels[j])){
            sailboat([x,y],clearance(cell)*scale*.5,id);
          }
        }
      }
      if(forest&&(spring||winter||autumn)){
        const fleck=WorldGrid.random(48153+setup.seed);
        const color=winter?snow:spring?light:hue("#bd5221","#ffbd64","#ae462f");
        for(let k=0;k<(winter?320:72);k++){
          const x=fleck()*w,y=(winter?fleck():.22+.72*fleck())*h;
          const r=(.42+fleck()**2*1.65)*Math.min(1.4,h/540);
          if(winter)oval(x,y,r,r,color+(k%3?"8a":"dd"));
          else line([x-r,y+r*.68],[x+r,y-r*.68],color+(k%4?"8a":"ca"),r*1.24);
        }
      }
      if(net?.view==="atlas"){
        ctx.textAlign="center";ctx.textBaseline="middle";
        if(village){access(village);streetSigns();}
        for(const {cell} of order)if(sites.has(cell.id))beacon(cell);
        compass();
      }
      else if(net)networkMap(net);
      else if(route)itinerary(route);
      else if(frame)readings(frame);
      if(algorithm||tiles||layer==="height"&&!setup.study){
        for(const {id,points} of grid.cells){
          const [x,y]=centers[id],t=types[id],mask=masks[id];
          if(!mask)continue;
          const s=scale*(setup.kind==="voronoi"?.64:1);
          ctx.textAlign="center";ctx.textBaseline="middle";
          if(algorithm){
            if(s>=45){
              ctx.font="500 "+Math.min(12,s*.18)+"px monospace";
              ctx.fillStyle="#b1cbd9";ctx.fillText("#"+id,x,y-.325*s);
            }
            const options=palette.map((_,i)=>i).filter(i=>mask&(1<<i));
            const only=t>=0,step=only?s*.39:s*.23;
            const rows=Math.ceil(options.length/3);
            options.forEach((i,j)=>{
              const row=Math.floor(j/3),cols=Math.min(3,options.length-row*3);
              const u=x+(j%3-(cols-1)/2)*step,v=y+(s>=45?s*.078:0)+(row-(rows-1)/2)*step;
              const r=step*.43;
              oval(u,v,r,r,palette[i]);
              if(r>=5.7){
                ctx.font="700 "+Math.min(28,r*1.42)+"px system-ui";
                ctx.fillStyle="#09202f";ctx.fillText(String(i+1),u,v);
              }
            });
          }else if(tiles&&t>=0){
            const a=s*.22,stroke="#183746",width=Math.max(1,a*.21);
            if(t===0){
              for(const h of [-.24,.24])line([x-a*.86,y+h*a],[x+a*.86,y+h*a],stroke,width);
            }else if(t===1){
              for(const v of [-1,0,1])line([x+v*a*.25,y+a*.32],[x+v*a*.62,y-(v?.15:.55)*a],stroke,width);
            }else if(t===2){
              poly([[x,y-a],[x+a*.87,y+a*.46],[x-a*.87,y+a*.46]],stroke);
              line([x,y],[x,y+a],stroke,width);
            }else if(t===3){
              const {edges}=grid.cells[id];
              oval(x,y,a*.53,a*.53,stroke);
              for(let k=0;k<points.length;k++)if(edges[k]>=0&&types[edges[k]]===3){
                const q=surfaces[id][k],p=surfaces[id][(k+1)%points.length];
                line([x,y],[(p[0]+q[0])/2,(p[1]+q[1])/2],stroke,width*1.8);
              }
            }else{
              for(let j=0;j<t-3;j++){
                const v=y+(j-(t-4)*.5)*a*.59;
                line([x-a*.69,v],[x+a*.69,v],stroke,width*1.55);
              }
            }
          }else if(layer==="height"&&s>=30&&!run.fixed.has(id)&&t>=0){
            ctx.font="600 "+Math.min(17,s*.27)+"px monospace";
            ctx.fillStyle=levels[id]>=4||!levels[id]?"#fff9df":"#203f34";
            ctx.fillText(String(levels[id]),x,y);
          }
        }
      }
      if(!flow&&(graph||setup.study)){
        for(const {id,neighbors} of grid.cells)for(const j of neighbors)if(j>id){
          const marked=setup.study&&run.loop.includes(id)&&run.loop.includes(j);
          line(centers[id],centers[j],marked?"#ffffff":"#1a334262",marked?3:1);
        }
      }
      const event=flow?undefined:solution.events[eventIndex-1];
      if(!flow)for(const {id} of grid.cells){
        const [x,y]=centers[id],chosen=run.fixed.has(id);
        const marker=chosen&&!algorithm||graph||setup.study||types[id]<0&&!algorithm;
        if(!marker)continue;
        const prominent=chosen||types[id]<0||setup.study&&run.loop.includes(id);
        const r=prominent?Math.max(3,Math.min(13,scale*.17)):2.3;
        oval(x,y,r,r,chosen?"#ffe5a0":!masks[id]?"#bf243a":"#122b3b");
        if(prominent&&r>5){
          ctx.textAlign="center";ctx.textBaseline="middle";
          ctx.font="bold "+Math.max(9,r*1.12)+"px system-ui";
          ctx.fillStyle=chosen?"#533921":"#fff";
          const label=setup.study?String(id):chosen?"◆":!masks[id]?"×":types[id]===-1?String(masks[id].toString(2).split("1").length-1):String(id);
          ctx.fillText(label,x,y);
        }
      }
      if(!flow&&run.region)for(const id of run.region){
        const {edges}=grid.cells[id],points=surfaces[id];
        for(let i=0;i<edges.length;i++)if(!run.region.has(edges[i]))line(points[i],points[(i+1)%points.length],"#ffdfa5",2);
      }
      if(event&&eventIndex<solution.events.length&&event.from>=0){
        const from=centers[event.from],to=centers[event.cell];
        const length=Math.hypot(to[0]-from[0],to[1]-from[1])||1;
        const dx=(to[0]-from[0])/length,dy=(to[1]-from[1])/length,r=Math.min(8,length*.115);
        /** @param {number} k @param {number} shift @returns {XY} */
        const along=(k,shift)=>[from[0]+dx*length*k-shift*dy,from[1]+dy*length*k+shift*dx];
        line(along(.3,0),along(.63,0),"#ffcf72",Math.max(2,r*.42));
        poly([along(.67,0),along(.52,r*.7),along(.52,-r*.7)],"#ffcf72");
        poly(surfaces[event.from],"#efb73326","#fad487",1.8);
      }
      if(probe)searchTree(probe);
      else if(selected>=0&&!(flow&&quality)){
        for(const id of grid.cells[selected].neighbors)poly(surfaces[id],"#fcf4ab1c","#fffbd2aa",1.15);
        poly(surfaces[selected],"#ffd98a26","#fff5c8",2.5);
      }
      if(event&&(!masks[event.cell]||eventIndex<solution.events.length))poly(surfaces[event.cell],"",!masks[event.cell]?"#ff5050":"#ffc350",3);
      if(hover>=0&&!(flow&&quality))poly(surfaces[hover],"#ffffff26","#ffffff",2);
    }
    return {paint,pick};
  }
  return {create,studyPalette,palette,materials};
})();

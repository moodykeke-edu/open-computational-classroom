"use strict";
const WorldPaint=(()=>{
  /** @typedef {[number,number]} XY */
  /** @typedef {ReturnType<typeof WorldSpace.make>} Space */
  /** @typedef {"height"|"water"|"light"|"heat"|"food"|"toxin"|"grass"|"grazer"|"wolf"} Field */
  /** @typedef {{tick:number}&Record<Field,number[]>} State */
  /** @typedef {{yaw:number,pitch:number,relief:number,slice:number,zoom:number,panX:number,panY:number,
   * selected:number,gridWidth:number,gridColor:string,theme:string,colors:string[],mode:"art"|"graph"|"delta"|Field,
   * delta:number[],curve:(value:number,id:number)=>number}} View */
  /** @typedef {{id:number,x:number,y:number,points:XY[],sides?:XY[][]}} Hit */
  const lagoon=["#246788","#58c9c0","#9dc476","#236f64","#ffd08a"];
  const colors=new Map([
    ["ink",["#234456","#82a2a4","#ddd7b6","#435e57","#df7b53"]],
    ["dusk",["#394575","#7399c8","#d89683","#584c7c","#ffce85"]]
  ]);
  /** @param {string} theme */
  function palette(theme){
    return (colors.get(theme)??lagoon).slice();
  }
  /** @param {number} value */
  const unit=value=>Math.min(1,Math.max(0,value));
  /** @param {string} a @param {string} b @param {number} f */
  function mix(a,b,f){
    const l=parseInt(a.slice(1),16),r=parseInt(b.slice(1),16),t=unit(f);
    /** @param {number} shift */
    const blend=shift=>Math.round((l>>shift&255)*(1-t)+(r>>shift&255)*t);
    return "#"+((blend(16)<<16)+(blend(8)<<8)+blend(0)).toString(16).padStart(6,"0");
  }
  /** @param {string[]} colors @param {number} value */
  function ramp(colors,value){
    const pos=unit(value)*4,i=Math.min(3,Math.floor(pos));
    return mix(colors[i],colors[i+1],pos-i);
  }
  /** @param {Hit[]} hits @param {number} x @param {number} y */
  function pick(hits,x,y){
    /** @param {XY[]} points */
    function inside(points){
      let found=false;
      for(let k=0,j=points.length-1;k<points.length;j=k++){
        const [a,b]=points[k],[u,v]=points[j];
        if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)found=!found;
      }
      return found;
    }
    for(let i=hits.length-1;i>=0;i--){
      const hit=hits[i];
      if(inside(hit.points)||hit.sides?.some(inside))return hit.id;
    }
    return -1;
  }
  /** @param {CanvasRenderingContext2D} ctx @param {number} w @param {number} h @param {Space} space
   * @param {State} state @param {View} view @returns {Hit[]} */
  function draw(ctx,w,h,space,state,view){
    if(w<=0||h<=0)return [];
    const raw=WorldSpace.project(space,view.yaw,view.pitch,state.height,view.relief,view.slice);
    if(!raw.length)return [];
    const scenic=view.mode==="art",graph=view.mode==="graph",sphere=space.kind==="sphere";
    const stack=space.kind==="volume"&&view.slice<0,ink=view.theme==="ink",dusk=view.theme==="dusk";
    const stops=view.theme==="custom"?view.colors:palette(view.theme);
    const [deep,shallows,meadow,canopy,amber]=stops;
    const shadow=dusk?"#161431":ink?"#1c3031":"#0d3544",cream=ink?"#fbf5da":"#fff3d8";
    /** @param {number} value */
    function scale(value){
      return ramp(stops,value);
    }
    /** @param {string|CanvasGradient} fill @param {XY[]} points @param {string} [stroke] @param {number} [width] */
    function polygon(fill,points,stroke="",width=1){
      ctx.beginPath();
      for(const p of points)ctx.lineTo(...p);
      ctx.closePath();
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      if(stroke&&width>0){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
    }
    /** @param {string} color @param {number} width @param {XY[]} pts */
    function line(color,width,pts){
      ctx.beginPath();
      for(const p of pts)ctx.lineTo(...p);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    /** @param {string} color @param {number} x @param {number} y @param {number} a @param {number} b @param {number} [angle] */
    function oval(color,x,y,a,b,angle=0){
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,a,b,angle,0,2*Math.PI);ctx.fill();
    }
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const face of raw){
      for(const [x,y] of face.points){
        left=Math.min(left,x);right=Math.max(right,x);
        top=Math.min(top,y);bottom=Math.max(bottom,y+face.drop);
      }
    }
    const margin=scenic?1.55:.56;
    const u=Math.min(w/(right-left+margin),h/(bottom-top+margin))*view.zoom*.96;
    const cx=w*(.5+view.panX),cy=h*(.5+view.panY);
    const dx=cx-u*(left+right)/2,dy=cy-u*((top+bottom)/2-(scenic&&!sphere?.19:0));
    /** @param {XY} p @returns {XY} */
    const project=([x,y])=>[x*u+dx,y*u+dy];
    const tiles=raw.map(({id,x,y,points,depth,drop})=>{
      const a=view.mode==="delta"?view.delta[id]:
        view.mode==="art"||view.mode==="graph"?state.grass[id]:state[view.mode][id];
      const mapped=view.curve(a,id);
      return {id,x:x*u+dx,y:y*u+dy,depth,drop:drop*u,points:points.map(project),
        sides:/** @type {XY[][]} */([]),value:unit(Number.isFinite(mapped)?mapped:a)};
    });
    /** @typedef {typeof tiles[number]} Tile */
    const selected=tiles.find(tile=>tile.id===view.selected);
    const time=state.tick%100000;
    ctx.save();
    ctx.lineCap="round";ctx.lineJoin="round";
    const bg=ctx.createRadialGradient(w*.46,h*.42,0,w*.5,h*.46,Math.max(w,h)*.72);
    bg.addColorStop(0,scenic?mix(deep,"#153c53",.41):"#173748");
    bg.addColorStop(1,dusk?"#0e1326":"#071621");
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    const random=WorldGrid.random(space.seed);
    if(scenic){
      if(sphere){
        const radius=Math.max(right-left,bottom-top)*u/2;
        const halo=ctx.createRadialGradient(cx,cy,radius*.94,cx,cy,radius*1.35);
        halo.addColorStop(0,shallows+"f0");halo.addColorStop(.29,shallows+"3d");halo.addColorStop(1,shallows+"00");
        ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);
        for(let i=0;i<195;i++)oval(i%5?"#f4f1d980":"#c7f8f990",random()*w,random()*h,.3+random(),.4+random());
      }else{
        for(let i=0;i<165;i++){
          const x=random()*w,y=random()*h,r=w*(.002+random()*.014);
          oval(i%3?shallows+"1b":cream+"15",x,y,r,.26+r*.03);
        }
        const r=(bottom-top)*u,rx=(right-left)*u;
        for(let i=1;i<=6;i++)oval("#04182624",cx,cy+r*.26,rx*(.33+i*.028),r*(.14+i*.013));
      }
    }
    /** @param {Tile} tile @param {string} topColor */
    function land(tile,topColor){
      const {points,drop,sides}=tile;
      if(drop>.15){
        for(let i=0;i<points.length;i++){
          const [ax,ay]=points[i],[bx,by]=points[(i+1)%points.length];
          if(bx>=ax)continue;
          const light=(ay-by)/Math.max(.001,Math.hypot(ax-bx,ay-by));
          const face=mix(topColor,shadow,.55-light*.18);
          /** @type {XY[]} */
          const edge=[[ax,ay],[bx,by],[bx,by+drop],[ax,ay+drop]];
          sides.push(edge);
          polygon(face,edge,face,.6);
          if(scenic&&drop>4){
            const rim=Math.min(drop*.32,u*.1);
            polygon(mix(topColor,shadow,.22-light*.14),[[ax,ay],[bx,by],[bx,by+rim],[ax,ay+rim]]);
            if(drop>9)line("#05162926",Math.min(2,u*.045),[[ax,ay+drop*.69],[bx,by+drop*.69]]);
          }
        }
      }
      polygon(topColor,points,topColor,.7);
    }
    /** @param {Tile} tile @param {number} r @param {number} phase @param {boolean} hunter */
    function animal({x,y,id},r,phase,hunter){
      const s=(id%2?1:-1)*r;
      const fur=hunter?shadow:cream;
      x+=Math.sin(phase)*s*.43;
      y+=Math.cos(phase)*r*.14;
      oval("#0a242f4a",x+r*.12,y,r*.66,r*.19);
      for(const sign of [-1,1]){
        const foot=x+sign*s*.28;
        line(fur,r*.115,[[foot,y-r*.34],[foot+s*.13*Math.cos(phase)*sign,y]]);
      }
      const ear=x+s*.52;
      if(hunter)polygon(fur,[[x-s*.32,y-r*.42],[x-s*.91,y-r*.65],[x-s*.71,y-r*.29],[x-s*.36,y-r*.23]]);
      oval(fur,x,y-r*.41,r*.52,r*.26);
      line(fur,r*.25,[[x+s*.33,y-r*.4],[ear,y-r*.67]]);
      polygon(fur,[[ear-s*.14,y-r*.61],[ear-s*.1,y-r*.99],[ear+s*.08,y-r*.78],[ear+s*.38,y-r*.61],[ear,y-r*.52]]);
      oval(hunter?amber:shadow,ear+s*.06,y-r*.7,r*.053,r*.053);
      if(!hunter)line(amber,r*.11,[[x-r*.25,y-r*.53],[x+r*.01,y-r*.48]]);
    }
    /** @param {Tile} tile @param {number} x @param {number} y @param {number} r @param {number} phase */
    function tree(tile,x,y,r,phase){
      const tx=x+r*.1*Math.sin(phase),ty=y-r*.69;
      const sun=mix(canopy,meadow,.29+tile.value*.18);
      const blossom=(tile.id+space.seed)%7===0;
      const outer=blossom?mix(amber,dusk?"#ec6e86":"#dc713f",.62):mix(canopy,shadow,.46);
      const bright=blossom?amber:mix(sun,cream,.28);
      oval("#0b2e3e49",x+r*.32,y+r*.065,r*.62,r*.17,.23);
      line(mix(shadow,amber,.22),r*.095,[[x,y],[tx,ty]]);
      if(tile.id%3===0&&!blossom){
        for(let j=0;j<3;j++){
          const a=r*(.49-j*.09),b=y-r*(.25+j*.24);
          polygon(outer,[[tx-a,b],[tx,b-r*.59],[tx+a,b],[tx,b+r*.11]]);
          polygon(sun,[[tx-a,b],[tx,b-r*.59],[tx,b+r*.11]]);
          line(bright,r*.033,[[tx-a,b],[tx-a*.68,b-r*.19]]);
        }
      }else{
        for(const [a,b] of [[.16,.09],[-.17,.06],[.02,-.19]]){
          oval(outer,tx+r*a,ty+r*b,r*.35,r*.41);
          oval(blossom?mix(outer,amber,.57):sun,tx+r*(a-.075),ty+r*(b-.075),r*.285,r*.338);
        }
        oval(bright,tx-r*.175,ty-r*.305,r*.222,r*.157,-.47);
        if(r>10){
          oval(bright,tx+r*.09,ty-r*.21,r*.069,r*.07);
          line(shadow+"a1",r*.056,[[x,y-r*.33],[tx-r*.17,ty+r*.14]]);
        }
      }
      tile.sides.push([[tx-r*.48,ty],[tx,ty-r*.56],[tx+r*.48,ty],[x,y]]);
    }
    /** @param {Tile} tile @param {number} r */
    function hut(tile,r){
      const {x,y,sides}=tile;
      const roof=dusk?"#d37e5c":ink?"#7b5144":"#c75f42";
      /** @param {number} a @param {number} b @returns {XY} */
      const p=(a,b)=>[x+r*a,y+r*b];
      oval("#0a293854",x+r*.11,y,r*.66,r*.21,.12);
      polygon(cream,[p(-.48,-.52),p(.11,-.39),p(.11,.15),p(-.48,0)]);
      polygon(mix(cream,shadow,.43),[p(.11,-.39),p(.11,.15),p(.48,-.05),p(.48,-.62),p(.24,-.96)]);
      polygon(roof,[p(-.58,-.53),p(-.3,-1),p(.29,-.9),p(.09,-.37)]);
      polygon(mix(roof,shadow,.44),[p(.09,-.37),p(.29,-.9),p(.56,-.57),p(.49,-.51),p(.29,-.74)]);
      line(amber,r*.055,[p(-.3,-1),p(.29,-.9)]);
      for(let i=0;i<3;i++)line(shadow+"40",.025*r,[p(-.48+.16*i,-.55+.04*i),p(-.25+.16*i,-.96+.04*i)]);
      line(shadow+"aa",.105*r,[p(.14,-.85),p(.14,-1.1)]);
      line(cream,.055*r,[p(.08,-1.11),p(.18,-1.11)]);
      line(shadow,r*.14,[p(-.28,-.3),p(-.28,-.17)]);
      line(shadow,r*.18,[p(.3,-.34),p(.3,0)]);
      if(dusk){
        for(let i=1;i<6;i++)oval(amber+"1c",x-.28*r,y-.23*r,i*r*.11,i*r*.11);
        oval(amber,x-.28*r,y-.23*r,r*.085,r*.084);
      }
      sides.push([p(-.58,-.53),p(-.3,-1),p(.29,-.9),p(.56,-.57),p(.48,-.05),p(.11,.15),p(-.48,0)]);
    }
    /** @param {Tile} tile */
    function landscape(tile){
      const {id,x,y,value,points,depth}=tile;
      const terrain=state.height[id],wet=state.water[id],toxin=state.toxin[id],grass=state.grass[id];
      const grazing=state.grazer[id],hunting=state.wolf[id];
      const sea=wet>.62;
      const elevation=mix(meadow,cream,Math.max(0,terrain-.6)*1.39);
      const ground=mix(amber,elevation,.4+.58*state.food[id]);
      let tint=sea?mix(shallows,deep,(wet-.62)/.38):mix(ground,canopy,value*value*1.4);
      if(!sea)tint=mix(tint,shallows,Math.max(0,wet-.51)*2);
      const shade=(x-cx)/(u*(right-left))*.28+(y-cy)/(u*(bottom-top))*.16;
      tint=mix(tint,ink?"#b04532":"#c35d87",toxin*.87);
      tint=mix(tint,shadow,.26*(1-state.light[id])+.16*(1-depth)+shade+(dusk?.19:0));
      tint=mix(tint,cream,.09*state.heat[id]+(ink?.18:0)-shade*.75);
      land(tile,tint);
      const seed=WorldGrid.random(space.seed+id*379);
      const detail=WorldGrid.random(space.seed+id*103+4153);
      const small=stack&&space.cells[id].layer<space.layers-1;
      const r=u*(sphere?Math.min(1,Math.max(.2,depth*2-1)*1.6):small?.75:1);
      if(r<7)return;
      const phase=time*.19+id*1.646;
      if(r>13){
        const index=space.kind==="sphere"?id:id%space.grid.cells.length;
        const edges=space.kind==="sphere"?space.cells[id].neighbors:space.grid.cells[index].edges;
        for(const [i,a] of points.entries()){
          const b=points[(i+1)%points.length],j=edges[i];
          if(sea&&j>=0&&state.water[id-index+j]<=.62){
            line(cream+"c4",r*.04,[a,b]);
            line(cream+"7d",r*.02,[[a[0]*.86+x*.14,a[1]*.86+y*.14],[b[0]*.86+x*.14,b[1]*.86+y*.14]]);
          }else if(i%2===0){
            polygon(a[0]>b[0]?shadow+"0c":cream+"10",[a,b,[x,y]]);
          }
        }
      }
      const count=r>25?(ink?8:6):2;
      for(let i=0;i<count;i++){
        const j=Math.floor(detail()*points.length),a=points[j],b=points[(j+1)%points.length];
        const v=detail(),k=.22+detail()*.52;
        const px=x+k*((1-v)*a[0]+v*b[0]-x);
        const py=y+k*((1-v)*a[1]+v*b[1]-y);
        if(sea){
          const len=(.07+.05*Math.sin(phase+i)+.04*detail())*r;
          oval(i%3?cream+"7b":deep+"68",px,py,len,.018*r);
        }else{
          const offset=r*(.02+.022*Math.sin(phase));
          line(i%2?cream+"64":shadow+"52",r*(ink?.016:.031),[[px,py],[px+offset,py-r*(.02+.09*grass)]]);
          if(i===0&&grass>.37&&state.food[id]>.53)oval(amber,px+offset,py-.1*r,r*.04,r*.031);
        }
      }
      if(sea||small||r<10)return;
      const cluster=seed(),species=seed(),size=seed(),herd=seed(),pack=seed();
      if(species<.061&&state.food[id]>.43&&toxin<.1){
        hut(tile,r*.56);
      }else if(cluster<Math.min(.76,grass*.94)){
        const crown=r*(.28+size*.33)*(.64+grass*.78);
        tree(tile,x-.1*r,y,crown,phase);
        if(grass>.51&&species>.55)tree(tile,x+.15*r,y+.07*r,crown*.64,phase+.7);
      }
      if(grazing>.04&&herd<grazing*1.65)
        animal({...tile,x:x-.11*r,y:y+.18*r},r*(.135+.16*grazing),phase,false);
      if(hunting>.02&&pack<hunting*2.8)
        animal({...tile,x:x+.16*r,y:y+.13*r},r*(.185+.17*hunting),phase+.8,true);
    }
    // A solid upper slice covers the part of the layer underneath its base.
    // Keep every pick record, but skip painting columns wholly inside that base.
    const stride=space.size*space.size;
    const covers=stack&&!graph?Array.from({length:space.layers-1},(_,layer)=>{
      const top=(layer+1)*stride;
      const corners=[0,space.size-1,stride-1,stride-space.size].map((offset,i)=>{
        const cell=tiles.find(q=>q.id===top+offset);
        if(!cell)throw new Error("Missing volume corner");
        const [x,y]=cell.points[i];
        return [x,y+cell.drop];
      });
      return corners.map(([ax,ay],i)=>{
        const [bx,by]=corners[(i+1)%4],a=ay-by,b=bx-ax;
        return {a,b,c:a*ax+b*ay+Math.hypot(a,b)*(1+view.gridWidth)};
      });
    }):[];
    for(const tile of tiles){
      const {x,y,points,value}=tile;
      if(x< -2*u||x>w+2*u||y< -3*u||y>h+2*u)continue;
      const cover=covers[space.cells[tile.id].layer];
      if(cover&&cover.every(({a,b,c})=>points.every(([px,py])=>
        a*px+b*py+Math.min(0,b*tile.drop)>c)))continue;
      if(scenic)landscape(tile);
      else if(graph)polygon("#14334775",points);
      else land(tile,scale(value));
      if(view.gridWidth>0)polygon("",points,view.gridColor,view.gridWidth);
    }
    if(graph){
      const net=new Map(tiles.map(tile=>[tile.id,tile]));
      for(const tile of tiles){
        for(const id of space.cells[tile.id].neighbors){
          const q=net.get(id);
          if(!q||id<=tile.id)continue;
          const focus=id===view.selected||tile===selected;
          const layer=space.cells[id].layer!==space.cells[tile.id].layer;
          line(focus?amber:layer?"#c08ada99":"#a3e6ec77",focus?2.7:1.35,[[tile.x,tile.y],[q.x,q.y]]);
        }
      }
      for(const {x,y,value,depth} of tiles){
        const radius=Math.min(18,u*.165)*(.68+depth*.32);
        oval("#0c1e29",x,y,radius+1,radius+1);
        oval(scale(value),x,y,radius,radius);
      }
    }
    if(sphere&&scenic){
      const r=Math.max(right-left,bottom-top)*u/2;
      const night=ctx.createRadialGradient(cx-r*.36,cy-r*.39,r*.35,cx-r*.21,cy-r*.21,r*1.32);
      night.addColorStop(0,cream+"0c");night.addColorStop(.47,shadow+"05");night.addColorStop(1,"#03152998");
      ctx.fillStyle=night;
      ctx.beginPath();ctx.ellipse(cx,cy,r*.97,r*.97,0,0,Math.PI*2);ctx.fill();
    }
    if(selected){
      const {points,x,y}=selected;
      polygon("",points,"#0a1a28b5",4.6);
      polygon("",points,"#fff2ae",2.1);
      if(graph)oval(cream,x,y,2.2,2.2);
    }
    ctx.restore();
    return tiles;
  }
  return {draw,pick,palette,ramp};
})();

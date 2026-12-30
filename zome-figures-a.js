"use strict";

/** @param {number} unit @param {number} part @param {boolean} en */
function zomeFigureA(unit,part,en){
  /** @typedef {number[]} Point */
  const ink="#153541",red="#b24026",teal="#16756b",gold="#efbd77",paper="#fffdf7";
  /** @param {string} zh @param {string} english */
  const t=(zh,english)=>en?english:zh;
  /** @template T @param {number} n @param {(i:number)=>T} fn */
  const count=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  /** @param {number} a */
  const rad=a=>Math.PI*a/180;
  /** @param {Point} o @param {number} r @param {number} a */
  const polar=([x,y],r,a)=>[x+r*Math.cos(rad(a)),y+r*Math.sin(rad(a))];
  /** @param {Point} o @param {number} r @param {number} n */
  const ring=(o,r,n,a=-90)=>count(n,i=>polar(o,r,a+i*360/n));
  /** @param {Point} a @param {Point} b */
  const mix=(a,b,s=.5)=>a.map((v,i)=>v+(b[i]-v)*s);
  /** @param {Point[]} points */
  const mean=points=>points[0].map((_,i)=>points.reduce((s,p)=>s+p[i],0)/points.length);
  /** @param {number} x */
  const f=x=>Math.round(x*100)/100;
  /** @param {Point} p */
  const xy=([x,y])=>f(x)+","+f(y);
  /** @type {string[]} */
  const out=[];
  /** @param {Point[]} points */
  function shape(points,stroke=ink,fill="none",width=1.6,dash=false,close=true){
    out.push('<path d="M'+points.map(xy).join("L")+(close?"Z":"")+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"'+(dash?' stroke-dasharray="4 3"':'')+'/>');
  }
  /** @param {Point} a @param {Point} b */
  const line=(a,b,color=ink,width=1.6,dash=false)=>shape([a,b],color,"none",width,dash,false);
  /** @param {number} x @param {number} y @param {number} w @param {number} h */
  const box=(x,y,w,h,fill="none",stroke=ink,width=1.5)=>shape([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],stroke,fill,width);
  /** @param {Point} p */
  function dot([x,y],r=3.4,color=red,stroke=paper){
    out.push('<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'" fill="'+color+'" stroke="'+stroke+'" stroke-width="1.1"/>');
  }
  /** @param {Point} p @param {string|number} value */
  function label([x,y],value,color=ink,size=13){
    out.push('<text x="'+f(x)+'" y="'+f(y+size*.34)+'" fill="'+color+'" font-size="'+size+'" font-weight="600" text-anchor="middle">'+value+'</text>');
  }
  /** @param {Point} a @param {Point} b */
  function tip(a,b,color=red){
    const angle=Math.atan2(a[1]-b[1],a[0]-b[0])*180/Math.PI;
    shape([b,polar(b,7,angle-23),polar(b,7,angle+23)],color,color,1);
  }
  /** @param {Point} a @param {Point} b */
  function arrow(a,b,color=red){
    line(a,b,color,1.8);
    tip(a,b,color);
  }
  /** @param {Point} o @param {number} r @param {number} a @param {number} b */
  function arc(o,r,a,b,color=red,directed=false){
    const start=polar(o,r,a),end=polar(o,r,b);
    out.push('<path d="M'+xy(start)+'A'+r+' '+r+' 0 '+(b-a>180?1:0)+' 1 '+xy(end)+'" stroke="'+color+'" stroke-width="2" fill="none"/>');
    if(directed)tip(polar(o,r,b-4),end,color);
  }
  /** @param {number} x1 @param {number} x2 @param {number} y @param {string|number} text */
  function measure(x1,x2,y,text,color=ink){
    line([x1,y],[x2,y],color,1);
    for(const x of [x1,x2])line([x,y-4],[x,y+4],color,1.3);
    label([(x1+x2)/2,y+12],text,color,12);
  }
  /** @param {Point} o @param {number} r @param {number} n @param {number} a */
  function triangleFan(o,r,n,a){
    const v=count(n+1,i=>polar(o,r,a+i*60));
    for(let i=0;i<n;i++)shape([o,v[i],v[i+1]],ink,i%2?paper:gold);
    dot(o);
    return v;
  }
  // Orthographic image coordinates with the third coordinate increasing toward the eye.
  /** @param {number} cx @param {number} cy @param {number} s @returns {(p:Point)=>Point} */
  function camera(cx,cy,s,az=31,el=24){
    const c=Math.cos(rad(az)),d=Math.sin(rad(az)),h=Math.cos(rad(el)),v=Math.sin(rad(el));
    return ([x,y,z])=>[cx+s*(c*x-d*y),cy+s*(v*(d*x+c*y)-h*z),s*(h*(d*x+c*y)+v*z)];
  }
  // The plane through a face separates the eye from the interior for hidden faces.
  /** @param {Point[]} p @param {number[][]} faces */
  function cage(p,faces,color=ink,w=1.7,joints=true){
    const center=mean(p);
    /** @type {Map<string,{i:number,j:number,front:boolean}>} */
    const edges=new Map();
    for(const face of faces){
      const [a,b,c]=face.map(i=>p[i]);
      const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
      const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const front=normal[2]*normal.reduce((s,x,i)=>s+x*(a[i]-center[i]),0)>1e-6;
      face.forEach((i,k)=>{
        const j=face[(k+1)%face.length],key=Math.min(i,j)+"/"+Math.max(i,j);
        if(front||!edges.has(key))edges.set(key,{i,j,front});
      });
    }
    for(const visible of [false,true])for(const {i,j,front} of edges.values()){
      if(front===visible)line(p[i],p[j],color,front?w:w*.74,!front);
    }
    if(joints)p.forEach(pt=>dot(pt,3.2,color));
  }
  const squares=[[0,1,2,3],[4,5,6,7],...count(4,i=>[i,(i+1)%4,4+(i+1)%4,4+i])];
  /** @param {(p:Point)=>Point} project */
  const cube=project=>[-1,1].flatMap(z=>ring([0,0],Math.sqrt(2),4,45).map(p=>project([...p,z])));
  /** @param {number} x @param {string} zh @param {string} english */
  const caption=(x,zh,english)=>label([x,174],t(zh,english),ink,12);
  switch(unit+"."+part){
    case "1.1":{
      const p=ring([88,92],72,8,247.5),o=p[1];
      shape(p,ink,paper,2);
      p.forEach((a,i)=>{
        const b=p[(i+1)%8];
        tip(a,mix(a,b,.63),ink);
      });
      line(o,[203,o[1]],red,1.5,true);
      arc(o,21,45,180,teal);
      arc(o,37,0,45,red,true);
      dot(o);
      label(polar(o,37,113),"α",teal,16);
      label(polar(o,54,23),"β",red,16);
      label([222,74],t("α  内角","α  Interior"),teal);
      label([222,103],t("β  转角","β  Turn"),red);
      label([222,136],"8 × β = ?",ink,16);
      break;
    }
    case "1.2":{
      for(const [x,twist] of [[76,0],[224,45]]){
        const view=camera(x,85,56,18,26);
        const p=[-1,1].flatMap(z=>ring([0,0],1,4,45+(z>0?twist:0)).map(v=>view([...v,.68*z])));
        const sides=count(4,i=>[[i,(i+1)%4,i+4],[i+4,4+(i+1)%4,(i+1)%4]]).flat();
        cage(p,twist?[...squares.slice(0,2),...sides]:squares);
        shape(p.slice(4),teal,"none",2.6);
        line(p[4],p[0],red,2.5);
        if(twist)line(p[4],p[1],red,2.5);
        dot(p[4],4);
        label([x,171],twist+"°",teal,15);
      }
      break;
    }
    case "1.3":{
      const scale=3.25;
      for(const [y,...parts] of [[45,21,21,34],[121,21,34,21]]){
        let position=0;
        for(const length of parts){
          const x=26+position*scale,color=length===21?teal:red;
          line([x,y],[x+length*scale,y],color,6);
          label([x+length*scale/2,y-19],length===21?"S · 21":"L · 34",color);
          position+=length;
        }
        position=0;
        for(const length of [0,...parts]){
          position+=length;
          const x=26+position*scale;
          dot([x,y],5,ink);
          label([x,y+18],position);
        }
      }
      caption(150,"比较接头的位置","Compare the joint positions");
      break;
    }
    case "2.1":{
      for(let i=0;i<20;i++){
        const p=ring([23+26*(i%5),31+31*Math.floor(i/5)],13,3);
        shape(p,ink,i<5?gold:paper,1.1);
        p.forEach(a=>dot(a,2.2,teal));
      }
      arrow([149,80],[171,80]);
      const o=[230,80];
      triangleFan(o,52,5,-150);
      for(let i=0;i<5;i++)dot(polar(o,12,i*60-120),2.5,red);
      caption(75,"20 张面卡","20 face cards");
      caption(231,"一组五角","5 corners per group");
      break;
    }
    case "2.2":{
      for(const [x,s] of [[63,2],[214,3]]){
        const o=[x,81],p=ring(o,s*23/(2*Math.sin(rad(36))),5);
        shape(p,ink,paper,2);
        shape([o,p[2],p[3]],teal,gold);
        p.forEach(a=>line(o,a,teal,1.2));
        const h=mix(p[2],p[3]);
        line(o,h,red,1.6,true);
        line(h,[h[0]+6,h[1]],red);
        line([h[0]+6,h[1]],[h[0]+6,h[1]-6],red);
        line([h[0]+6,h[1]-6],[h[0],h[1]-6],red);
        measure(p[3][0],p[2][0],h[1]+13,s,red);
      }
      arrow([121,81],[141,81]);
      caption(150,"相似五边形 · 同一比例尺","Similar pentagons · same scale");
      break;
    }
    case "3.1":{
      for(const [x,angle] of [[69,90],[216,60]]){
        const dx=82*Math.cos(rad(angle)),dy=82*Math.sin(rad(angle)),a=[x-(82+dx)/2,86+dy/2];
        const p=[a,[a[0]+82,a[1]],[a[0]+82+dx,a[1]-dy],[a[0]+dx,a[1]-dy]];
        shape(p,teal,"none",3);
        line(p[0],p[2],red,2);
        line(p[1],p[3],ink,1.9,true);
        arc(a,14,-angle,0,ink);
        p.forEach(a=>dot(a,3.5,teal));
        label([x,151],angle+"°");
      }
      break;
    }
    case "3.2":{
      for(const x of [76,224]){
        const view=camera(x,84,43,29,21),p=cube(view);
        cage(p,squares,teal,1.1,false);
        if(x===76){
          cage([0,2,5,7].map(i=>p[i]),[[0,1,2],[0,1,3],[0,2,3],[1,2,3]],red,2.2);
        }else{
          const q=squares.map(face=>mean(face.map(i=>p[i])));
          cage(q,[0,1].flatMap(k=>count(4,i=>[k,i+2,2+(i+1)%4])),red,2.2);
        }
      }
      caption(76,"四个隔角点","Alternate vertices");
      caption(224,"六个面心","Six face centres");
      break;
    }
    case "3.3":{
      const o=[97,94],r=44;
      for(let i=0;i<3;i++){
        const a=18+i*108,center=polar(o,r,a+54);
        const p=ring(center,r,5,a+54+180);
        shape(p,ink,i===1?gold:paper);
        arc(o,17,a+4,a+104,teal);
        label(polar(o,31,a+54),"α",teal,16);
      }
      arc(o,41,-18,18,red);
      dot(o);
      label([237,52],"n = 5");
      label([237,79],"m = 3");
      label([237,117],"360° − mα",red,15);
      break;
    }
    case "3.4":{
      const p=ring([105,102],94,3);
      shape(p,teal,gold,1.8);
      /** @type {Point[]} */
      const hex=[];
      p.forEach((a,i)=>{
        const b=p[(i+1)%3],c=p[(i+2)%3];
        const u=mix(a,b,1/3),v=mix(a,c,1/3);
        shape([a,u,v],teal,paper);
        line(u,v,red,2.6);
        hex.push(v,u);
      });
      hex.forEach(a=>dot(a));
      shape(ring([236,84],94/3,3),red,gold,2);
      label([236,126],t("新切面","New face"),red);
      caption(105,"三等分原棱","Trisect each edge");
      break;
    }
    case "4.1":{
      const o=[76,84],p=ring(o,61,4);
      shape([p[3],p[0],p[1]],ink,gold);
      shape([p[3],p[2],p[1]],ink,paper);
      line(p[3],p[1],red,3);
      label([76,60],"a",ink,15);
      label([76,108],"b",ink,15);
      for(let i=0;i<17;i++){
        const x=167+21*(i%6),y=39+33*Math.floor(i/6);
        for(let j=0;j<3;j++)dot([x,y+6*j],2.8,(3*i+j)%2?teal:red);
      }
      label([219,142],"17 × 3 = 2E ?",ink,15);
      caption(76,"两面共一棱","One shared edge");
      caption(223,"每面三个记号","3 marks per face");
      break;
    }
    case "5.1":{
      for(const x of [76,224]){
        const o=[x,86],p=ring(o,55,5);
        shape(p,ink,x===224?gold:paper,2);
        if(x===76)p.forEach(a=>line(o,a,ink));
        else for(const a of p)line(o,a,teal,1.3,true);
        arc(o,26,-90,-18,red,true);
        dot(o,4,x===76?ink:paper,ink);
        p.forEach(a=>dot(a,3.6,red));
      }
      caption(76,"正二十面体 · 顶点","Icosahedron · vertex");
      caption(224,"正十二面体 · 面心","Dodecahedron · face");
      break;
    }
    case "5.2":{
      for(const [x,angle] of [[76,120],[224,180]]){
        const o=[x,85],p=ring(o,50,3),q=ring(o,50,3,-90+angle);
        shape(p,ink,gold,3.4);
        shape(q,teal,"none",2,true);
        arc(o,61,-90,-90+angle,red,true);
        dot(o,2.8,ink);
        dot(p[0],4.5,ink);
        dot(q[0],4.5,red);
        label([x,171],angle+"°",red,15);
      }
      break;
    }
    case "5.3":{
      // Along the body diagonal the two axis endpoints coincide in projection.
      const o=[98,94],p=ring(o,71,6,-90);
      shape(p,ink,paper,2);
      p.forEach((v,i)=>{
        line(o,v,i%2?ink:teal,i%2?1.2:2.4,Boolean(i%2));
        dot(v,3.4,i%2?ink:teal);
        if(i%2===0)label(polar(o,84,-90+60*i),String(i/2+1),teal,14);
      });
      arc(o,26,-90,30,red,true);
      dot(o,4.5);
      label([230,65],t("沿体对角线","Axial view"));
      label([230,95],"1 → 2 → 3",teal,15);
      label([230,127],"360° ÷ 3",red,14);
      break;
    }
    case "6.1":{
      const view=camera(87,95,51,32,23);
      const p=ring([0,0],Math.sqrt(2),4,45).map(a=>view([...a,-.64]));
      p.push(view([0,0,1.38]));
      cage(p,[[0,1,2,3],...count(4,i=>[i,(i+1)%4,4])]);
      for(let i=0;i<4;i++){
        const a=mix(p[i],p[(i+1)%4]),b=mix(p[4],p[i],i===0?.77:i===1?.55:.65);
        for(const {at,index,color} of [{at:a,index:i+1,color:ink},{at:b,index:i+5,color:red}]){
          dot(at,8,paper,color);
          label(at,index,color,11);
        }
      }
      label([227,42],t("按端点","Edge ends"),teal);
      label([227,67],"4 + 4 × 3",ink,15);
      label([227,105],t("按面边","Face sides"),teal);
      label([227,130],"4 × 3 + 4",ink,15);
      break;
    }
    case "6.2":{
      /** @param {number} i @param {number} j */
      const p=(i,j)=>[34+40*i,34+40*j];
      for(let i=0;i<=3;i++){
        line(p(0,i),p(3,i),i%3?ink:teal,i%3?1.2:2.7);
        line(p(i,0),p(i,3),i%3?ink:red,i%3?1.2:2.7);
        for(let j=0;j<=3;j++)dot(p(i,j),3.5,i%3===0&&j%3===0?gold:ink);
      }
      for(const y of [21,177])arrow([67,y],[120,y],teal);
      for(const x of [21,167])arrow([x,121],[x,68],red);
      for(let i=0;i<=3;i++)for(let j=0;j<=3;j++){
        label([p(i,j)[0]+8,p(i,j)[1]+9],String.fromCharCode(65+i%3+3*(j%3)),ink,10);
      }
      label([233,59],t("同字母合并","Match labels"));
      label([233,94],"A ≡ A",teal,17);
      label([233,128],"V − E + F",red,15);
      break;
    }
    case "7.1":{
      const s=24,x=54,y=32;
      box(x,y,3*s,2*s,paper);
      box(x,y+2*s,3*s,3*s,gold);
      box(x+3*s,y,5*s,5*s,paper);
      for(let i=1;i<8;i++)line([x+s*i,y],[x+s*i,y+5*s],teal,.45,true);
      for(let j=1;j<5;j++)line([x,y+s*j],[x+8*s,y+s*j],teal,.45,true);
      for(const [dx,dy,w,h] of [[1.5,1,3,2],[1.5,3.5,3,3],[5.5,2.5,5,5]]){
        label([x+s*dx,y+s*dy],w+" × "+h,ink,15);
      }
      label([x-18,y+s],"2",red);
      label([x-18,y+s*3.5],"3",red);
      label([x+8*s+18,y+s*2.5],"5",red);
      measure(x,x+3*s,163,"3",teal);
      measure(x+3*s,x+8*s,163,"5",teal);
      break;
    }
    case "7.2":{
      for(const [y,v] of [[44,34],[117,55]]){
        const color=v===34?teal:red;
        label([43,y],v+" mm",color);
        line([88,y],[276,y],ink,1);
        line([108,y],[256,y],color,4);
        for(let i=0;i<=10;i++){
          const x=108+14.8*i,h=i%5===0?9:4;
          line([x,y-h],[x,y+h],ink,1.2);
          if(i%5===0)label([x,y+22],v-.5+i/10,color,12);
        }
        dot([182,y],4.5,ink);
      }
      caption(150,"读数区间 · 每格 0.1 mm","Reading intervals · 0.1 mm per tick");
      break;
    }
    case "7.3":{
      const h=82,w=h*(1+Math.sqrt(5))/2,x=21,y=44;
      box(x,y,w,h,gold);
      box(x,y,h,h,paper);
      line([x+h,y],[x+h,y+h],red,2.1,true);
      label([x+h/2,y+h/2],"1 × 1",ink,15);
      label([x+w/2,22],"x",teal,15);
      measure(x,x+h,y+h+10,"1");
      measure(x+h,x+w,y+h+10,"x − 1",red);
      arrow([167,84],[188,84]);
      box(201,60,h,w-h,gold,ink);
      measure(201,201+h,123,"1");
      label([242,39],"90°",red,15);
      break;
    }
    case "8.1":{
      const o=[109,94],r=56;
      for(const a of [30,120]){
        const p=polar(o,r,a),q=polar(o,r,a+90);
        shape([o,p,polar(p,r,a+90),q],ink,gold);
        label(polar(o,r*.74,a+45),"90°",ink,12);
      }
      for(const a of [210,270]){
        shape([o,polar(o,r,a),polar(o,r,a+60)],teal,paper);
        label(polar(o,r*.6,a+30),"60°",teal,12);
      }
      arc(o,30,-30,30,red);
      dot(o);
      label([158,94],"?",red,17);
      label([229,66],"2 × 90°",ink,15);
      label([229,94],"+ 2 × 60°",teal,15);
      label([229,122],t("缺口 ?","Gap ?"),red,15);
      break;
    }
    case "8.2":{
      for(const x of [14,162]){
        for(let i=0;i<7;i++)for(let j=0;j<5;j++){
          box(x+i*18,54+j*18,18,18,(i+j)%2?teal:paper,ink,.7);
        }
        const a=x+2.5*18,b=a+36;
        arrow([a,33],[b,33]);
        for(const u of [a,b])line([u,36],[u,52],red,1.2,true);
        if(x===162){
          dot([a,99],6,red);
          dot([a,99],3.2,paper,red);
        }
        caption(x+63,x===14?"右移两格":"唯一标记",x===14?"Shift two cells":"One marked cell");
      }
      break;
    }
    case "9.1":{
      const o=[102,95],p=ring(o,83,6,0);
      shape(p,ink);
      p.forEach(v=>line(v,o,ink,1.4));
      const q=p.map((v,i)=>mean([o,v,p[(i+1)%6]]));
      shape(q,teal,"none",3);
      q.forEach((v,i)=>{
        dot(v,4,red);
        label(polar(o,61,i*60+30),i+1,ink,12);
      });
      dot(o,4,ink);
      label([237,58],t("旧边","Old edge"));
      line([211,73],[263,73],ink,1.4);
      label([237,104],t("面心连线","Dual edge"),teal);
      line([211,120],[263,120],teal,3);
      for(const x of [211,263])dot([x,120]);
      break;
    }
    case "9.2":{
      const o=[76,86],p=ring(o,64,4,0);
      shape(p,ink,paper);
      p.forEach(v=>line(o,v));
      const q=p.map((v,i)=>mean([o,v,p[(i+1)%4]]));
      shape(q,red,"none",2.5);
      q.forEach((v,i)=>{
        dot(v);
        label(polar(o,40,45+i*90),i+1,teal,11);
      });
      dot(o,3.4,ink);
      const c=cube(camera(222,87,41));
      cage(c,squares);
      shape(c.slice(4),red,gold,2);
      c.slice(4).forEach(v=>dot(v));
      caption(76,"沿顶点俯视","View from above");
      caption(222,"对偶体的一面","One dual face");
      break;
    }
    case "9.3":{
      const view=camera(72,89,53,24,28);
      const p=[-.74,.74].flatMap(z=>ring([0,0],1,3,0).map(v=>view([...v,z])));
      const faces=[[0,1,2],[3,4,5],...count(3,i=>[i,(i+1)%3,3+(i+1)%3,3+i])];
      cage(p,faces);
      const names=["B","A","1","2","3"];
      faces.forEach((face,i)=>{
        const at=mean(face.map(k=>p[k]));
        dot(at,9,i<2?red:teal);
        label(at,names[i],paper,11);
      });
      const q=[[222,22],[222,118],[159,146],[285,146],[222,69]];
      shape(q.slice(2),teal,"none",2);
      q.slice(2).forEach(a=>{line(a,q[0]);line(a,q[1])});
      q.forEach((a,i)=>{
        dot(a,10,i<2?red:teal);
        label(a,names[i],paper,12);
      });
      caption(72,"两底与三侧面","Five faces");
      caption(222,"共棱才相连","Shared edges");
      break;
    }
    case "10.1":{
      for(const [x,n,a] of [[76,3,-180],[224,5,-240]]){
        const o=[x,87],r=57;
        triangleFan(o,r,n,a);
        arc(o,32,a+60*n,a+360,red);
        label(polar(o,46,a+30*n+180),"δ",red,16);
        label([x,171],n+" × 60° + δ",ink,14);
      }
      break;
    }
    case "10.2":{
      const view=camera(94,95,49,43,34);
      const panels=[];
      // Keep only the exterior squares facing the viewer, then draw far to near.
      /** @param {Point} v */
      const occupied=v=>v.every(n=>n===0||n===1)&&v.some(n=>n===0);
      for(let i=0;i<7;i++){
        const cell=[i%2,(i>>1)%2,i>>2];
        for(let axis=0;axis<3;axis++){
          const next=[...cell];
          next[axis]++;
          if(occupied(next))continue;
          const face=[[0,0],[0,1],[1,1],[1,0]].map(([s,t])=>{
            const vertex=next.map(x=>x-1);
            vertex[(axis+1)%3]+=s;
            vertex[(axis+2)%3]+=t;
            return view(vertex);
          });
          const color=axis===2&&cell[2]===1?gold:axis!==2&&cell[axis]===0?teal:paper;
          panels.push({face,color,depth:mean(face)[2]});
        }
      }
      panels.sort((a,b)=>a.depth-b.depth).forEach(({face,color})=>shape(face,ink,color,1.4));
      const center=view([0,0,1]);
      dot(center,5);
      line(center,[171,26],red,1.3);
      label([224,26],t("原顶面中心","Top centre"),red,13);
      box(178,66,14,14,gold);
      box(178,103,14,14,teal);
      label([239,73],t("水平面","Horizontal"),ink,12);
      label([239,110],t("竖直面","Vertical"),ink,12);
      label([230,153],"δ = ?",red,16);
      break;
    }
    default:throw new RangeError("Unknown Zome activity");
  }
  return '<g stroke-linejoin="round" stroke-linecap="round">'+out.join("")+'</g>';
}

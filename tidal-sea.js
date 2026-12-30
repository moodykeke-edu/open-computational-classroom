"use strict";

const Strait=(()=>{
  const colors=["#4de1c3","#ff8568"],gold="#ffda82",navy="#081b2b",foam="#effff9";
  const landscape=new WeakMap();
  const cap=n=>Math.max(0,Math.min(1,n));
  const point=(c,x,y,r,fill)=>{
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  };
  function line(c,points,stroke,width=1,fill=""){
    c.beginPath();
    for(let i=0;i<points.length;i+=2){
      if(i)c.lineTo(points[i],points[i+1]);else c.moveTo(points[i],points[i+1]);
    }
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,"transparent");
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function panel(c,x,y,w,h,r,bg,border){
    c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,r);
    c.fillStyle=bg;c.fill();
    if(border){c.strokeStyle=border;c.lineWidth=1.8;c.stroke();}
  }
  function label(c,x,y,value,size,color=foam,weight=700){
    c.fillStyle=color;c.textAlign="center";c.textBaseline="middle";
    c.font=weight+" "+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
    c.fillText(value,x,y+1);
  }
  function pine(c,x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    line(c,[-9,2,0,-24,9,2],null,0,"#102e38");
    line(c,[-9,2,0,-24,-1,-3],null,0,"#357b6d");
    line(c,[-7,-6,0,-31,0,-9],null,0,"#61ab83");
    c.restore();
  }
  function village(c,x,y,s,color){
    c.save();c.translate(x,y);c.scale(s,s);
    c.fillStyle="#36586a";c.fillRect(-12,-14,24,16);
    c.fillStyle="#284153";c.fillRect(1,-15,11,17);
    line(c,[-16,-14,-7,-24,5,-24,15,-14],null,0,color);
    line(c,[-16,-14,-7,-24,2,-14],null,0,"#b26143");
    c.fillStyle=gold;c.fillRect(-9,-10,4,6);c.fillRect(5,-10,4,4);
    glow(c,-6,-8,14,"#ffc35a75");c.restore();
  }
  function island(c,x,y,size,variant){
    c.save();c.translate(x,y);c.scale(size,size);
    const shape=[-56,1,-40,-11,-22,-10,3,-20,38,-9,58,4,36,13,12,13,-16,20,-46,13];
    line(c,shape,"#38bcb529",28,"#1d6e77");
    line(c,shape,"#52c3b7a8",8,"#154857");
    line(c,shape,"#b6dfc49c",2,"#314f57");
    line(c,[-51,1,-26,-6,3,-16,38,-4,49,3,17,5,-11,13,-37,9],null,0,"#337466");
    pine(c,-18,0,.96);pine(c,-3,-4,1.14);pine(c,31,1,.57);
    if(variant)village(c,12,7,.8,"#ec8f5c");else pine(c,10,5,.92);
    c.restore();
  }
  function shore(c,index,random){
    const color=colors[index];
    c.save();
    if(index){c.translate(1000,0);c.scale(-1,1);}
    const edge=[-40,-45,76,-40];
    for(let y=-5;y<=620;y+=15){
      const swell=1-Math.cos(Math.PI*y/100);
      edge.push(87-26*swell+random()*21,y);
    }
    edge.push(-40,640);
    line(c,edge,"#40c5ac15",68,"#1d5c66");
    line(c,edge,"#4fead431",31,"#164c5e");
    line(c,edge,"#7defdb64",12,"#406567");
    line(c,edge,"#d1efce99",3,"#183b49");
    c.translate(-10,0);
    line(c,edge,"#4b7974",3,"#21554f");
    c.translate(10,0);
    for(let band=0;band<=3;band++){
      const y=band*200;
      for(let i=0;i<12;i++){
        const x=7+random()*61;
        pine(c,x,y+random()*45-14,.5+random()*.8);
      }
      village(c,55,y+15,1,color);village(c,28,y+27,.86,"#bf765d");
      point(c,73,y+18,2.9,gold);glow(c,73,y+18,14,"#ffc86e77");
    }
    for(let k=0;k<3;k++){
      const y=100+200*k;
      for(const dy of [-46,46]){
        const far=dy===(index?46:-46)?109:82;
        c.fillStyle="#132737";c.fillRect(13,y+dy-11,far-9,24);
        for(let x=31;x<far;x+=8){
          c.fillStyle=x%3?"#946f53":"#ad8360";c.fillRect(x,y+dy-8,6,16);
        }
        for(const h of [-9,9]){
          line(c,[26,y+dy+h,far,y+dy+h],"#513e38",3);
          point(c,far,y+dy+h,3,gold);
          glow(c,far,y+dy+h,14,"#ffb45986");
        }
      }
      line(c,[15,y-19,15,y+16,39,y+16],"#386773",5);
      c.fillStyle="#54645d";c.fillRect(27,y-7,183,13);
      line(c,[27,y-4,210,y-4],"#b1865d",3);
      for(let i=0;i<4;i++){
        const x=67+45*i;
        point(c,x,y+3,16,"#0b2f41");point(c,x,y,14,"#3e6874");point(c,x,y,10,"#1b404f");
        point(c,x,y,3,"#5c9393");
      }
      point(c,21,y-12,4,color);glow(c,21,y-12,16,color+"91");
    }
    c.restore();
  }
  function sea(c,hidden){
    let seed=97464;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const g=c.createLinearGradient(0,0,930,510);
    g.addColorStop(0,"#0b4453");g.addColorStop(.48,"#0a2843");g.addColorStop(1,"#1d344b");
    c.fillStyle=g;c.fillRect(0,0,1000,600);
    for(let y=100;y<600;y+=200){
      c.save();c.translate(490,y);c.scale(1,.21);
      glow(c,0,0,660,"#11778988");c.restore();
    }
    for(let x=20;x<1000;x+=60)line(c,[x,0,x,600],"#85c8e612");
    for(let y=0;y<=600;y+=50)line(c,[0,y,1000,y],"#85c8e612");
    for(let i=0;i<510;i++){
      const x=random()*1000,y=random()*600,w=random()*12+3;
      line(c,[x,y,x+w*.42,y+1,x+w,y-.7],i%4?"#87e8ef34":"#5fc2df30",1.4);
      if(i%13===0){
        point(c,x,y,1.4,"#d4ffff9b");glow(c,x,y,7,"#9deeff56");
      }
    }
    for(const y of [200,400]){
      c.setLineDash([3,10]);line(c,[35,y,965,y],"#6dabc562",1.8);c.setLineDash([]);
      const x=y===200?301:356;
      island(c,x,y+5,.84,true);island(c,x-78,y+1,.36,false);
      island(c,1000-x,y,.64,false);island(c,1058-x,y+12,.30,true);
      for(const dx of [-22,0,22])line(c,[500+dx-6,y+4,500+dx,y-2,500+dx+6,y+3],"#9fb9bc60",2);
    }
    island(c,606,1,.75,false);island(c,443,602,.73,true);
    shore(c,0,random);shore(c,1,random);
    for(let y=100;y<600;y+=200){
      for(const side of [0,1]){
        const ty=y+(side?46:-46);
        c.setLineDash([4,13]);
        line(c,[97,ty,903,ty],colors[side]+(hidden&(1<<side)?"45":"8a"),2.4);
        c.setLineDash([]);
        for(const x of [413,588]){
          const dx=side?-8:8;
          line(c,[x-dx,ty-6,x,ty,x-dx,ty+6],colors[side]+"b5",3.2);
        }
      }
      for(const x of [388,612]){
        point(c,x,y+7,7,"#06283e");line(c,[x,y+6,x,y-5],"#cda86e",4);
        point(c,x,y-5,3,gold);glow(c,x,y-5,14,"#eec25995");
      }
    }
    for(const side of [0,1])if(hidden&(1<<side)){
      c.save();
      if(!side){c.translate(1000,0);c.scale(-1,1);}
      const mist=c.createLinearGradient(687,0,1000,0);
      mist.addColorStop(0,"#21395100");mist.addColorStop(.48,"#334662c7");mist.addColorStop(1,"#22374cb8");
      c.fillStyle=mist;c.fillRect(687,0,313,600);
      for(let i=0;i<45;i++){
        c.save();c.translate(766+235*random(),random()*655);c.scale(1,.44);
        glow(c,0,0,60+random()*100,"#92bedb3b");c.restore();
      }
      c.restore();
      for(let y=100;y<600;y+=200){
        const x=side?844:156;
        point(c,x,y,32,"#102e44ee");
        c.beginPath();c.arc(x,y,31,0,2*Math.PI);c.strokeStyle="#93b5c4";c.lineWidth=2;c.setLineDash([5,6]);c.stroke();c.setLineDash([]);
        label(c,x,y,"?",38,"#d7ecef");
      }
    }
  }
  function tower(c,x,y,side,charged,active){
    const color=colors[side],lamp=charged?gold:color;
    c.save();c.translate(x,y);
    if(active){
      const dx=224-x,dy=(side?-46:46)+20;
      line(c,[0,-20,dx-8,dy-30,dx+18,dy-18],null,0,"#ffdf7985");
      line(c,[0,-20,dx,dy-20],"#ffeba699",3);
    }
    point(c,0,0,17,"#0b2035");point(c,0,-1,15,charged?gold:"#8faab5");
    point(c,0,-1,12,"#465264");
    line(c,[-11,5,-7,-15,7,-15,11,5],navy,1.8,"#d9f0e6");
    line(c,[-9,-1,-8,-8,8,-8,9,-1],null,0,color);
    panel(c,0,-18,19,11,2,"#14354a",navy);
    c.fillStyle=active?"#fff":lamp;c.fillRect(-6,-21,12,6);
    line(c,[-13,-24,0,-34,13,-24],navy,1.5,charged?gold:color);
    glow(c,0,-19,active?40:22,active?"#ffe07ec0":lamp+"7e");
    point(c,0,-18,3.5,active?"#ffffff":"#fef0bb");
    if(charged)line(c,[-4,4,0,-3,0,0,5,0,-1,8,0,4],navy,1,"#ffdd6c");
    c.restore();
  }
  function ship(c,x,y,side,extra,moving,arrived){
    const color=colors[side],shade=side?"#953d36":"#0c716e";
    c.save();c.translate(x,y);
    if(moving){
      line(c,[-12,-8,-31,-13,-64,-16],"#bffaff46",3);
      line(c,[-12,8,-31,13,-62,17],"#bffaff41",3);
      line(c,[-12,0,-42,0],"#e1fff14d",5);
    }
    glow(c,-1,0,31,color+"74");
    line(c,[-18,-10,6,-11,23,2,6,16,-18,14],null,0,"#051d2d8f");
    line(c,[-18,-12,4,-12,21,0,4,12,-18,12,-14,0],navy,2.5,color);
    line(c,[-12,-8,3,-8,14,0,3,8,-12,8],null,0,shade);
    line(c,[-6,-8,4,-8,4,8,-6,8],null,0,extra?gold:foam);
    line(c,[-6,-7,0,-1,4,-7],shade,1.7);
    line(c,[-11,-9,-11,9],"#f7e4b2",2);
    point(c,15,0,2.2,"#fff9c8");
    if(extra){
      line(c,[-9,-16,-1,-21,6,-16],gold,3.8);
      glow(c,-1,-17,14,"#ffdd6d75");
    }
    c.restore();
    if(arrived){
      c.save();c.translate(x,y);if(side)c.scale(-1,1);
      point(c,0,0,12,navy);
      line(c,[-6,0,-1,5,7,-5],gold,3.5);c.restore();
    }
  }
  function burst(c,x,y,phase){
    c.save();c.globalAlpha=1-phase;
    glow(c,x,y,54,gold);
    c.lineWidth=2.5;c.strokeStyle=gold;
    c.beginPath();c.arc(x,y,13+phase*25,0,Math.PI*2);c.stroke();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,r=18+phase*20;
      point(c,x+r*Math.cos(a),y+r*Math.sin(a),2.8,foam);
    }
    line(c,[x-7,y-7,x+7,y+7],"#663d23",4);
    line(c,[x-7,y+7,x+7,y-7],"#663d23",4);
    c.restore();
  }
  function convoy(action,lane,arrived,progress){
    const count=action.ships[lane]+(action.t===lane+1?2:0);
    const lamps=action.lights[lane]+(action.t===lane+4?2:0);
    const blocked=count-(arrived??count);
    const start=136+(count-1)*47;
    const front=start+(933+blocked*47-start)*progress;
    return {count,lamps,front,blocked,arrived,base:action.ships[lane],towers:action.lights[lane]};
  }
  function readout(c,x,y,side,row,done,en,small){
    const {count,lamps,base,towers,arrived}=row;
    const color=colors[side],w=small?169:143;
    panel(c,x,y,w,42,20,"#051d30eb",color+"88");
    if(done){
      label(c,x,y,(en?"In ":"达 ")+arrived+"/"+count,small?31:26,color);
      return;
    }
    const gap=small?9:0;
    const sx=x-46-gap;
    line(c,[sx-14,y-8,sx+2,y-8,sx+14,y,sx+2,y+8,sx-14,y+8,sx-10,y],null,0,color);
    line(c,[sx-4,y-5,sx-4,y+5],navy,4);
    label(c,x-20-gap,y,count,small?32:27,count>base?gold:foam);
    line(c,[x,y-11,x,y+11],"#83a4af66",2);
    const tx=x+20+gap;
    line(c,[tx-9,y+11,tx-5,y-5,tx+5,y-5,tx+9,y+11],null,0,color);
    line(c,[tx-11,y-6,tx,y-14,tx+11,y-6],null,0,color);
    line(c,[tx-6,y+2,tx+6,y+2],navy,3);
    label(c,x+46+gap,y,lamps,small?32:27,lamps>towers?gold:foam);
  }
  function draw(canvas,{values,a,b,through,progress=0,en=false}){
    const width=canvas.clientWidth||1000;
    const ratio=Math.max(1,Math.min(3,globalThis.devicePixelRatio||1));
    const resolution=Math.min(2600,Math.max(1000,Math.round(width*ratio)));
    const height=Math.round(resolution*.6);
    if(canvas.width!==resolution)canvas.width=resolution;
    if(canvas.height!==height)canvas.height=height;
    const c=canvas.getContext("2d");
    const hidden=(a?0:1)|(b?0:2),small=width<580;
    let cache=landscape.get(canvas);
    if(!cache||cache.width!==resolution||cache.hidden!==hidden){
      const layer=canvas.ownerDocument.createElement("canvas");
      layer.width=resolution;layer.height=height;
      const paint=layer.getContext("2d");
      paint.setTransform(resolution/1000,0,0,height/600,0,0);
      paint.lineCap="round";paint.lineJoin="round";
      sea(paint,hidden);
      cache={layer,width:resolution,hidden};
      landscape.set(canvas,cache);
    }
    c.save();
    c.setTransform(1,0,0,1,0,0);c.drawImage(cache.layer,0,0);
    c.setTransform(resolution/1000,0,0,height/600,0,0);
    c.lineJoin="round";c.lineCap="round";
    const p=hidden?0:cap(progress),done=p===1&&!!through;
    const t=p*p*(3-2*p);
    const names=en?(small?["N","M","S"]:["North","Mid","South"]):["北线","中线","南线"];
    for(let lane=0;lane<3;lane++){
      const y=100+lane*200;
      const sides=[a,b].map((action,i)=>action?convoy(action,lane,through?.[i]?.[lane],t):null);
      for(let i=0;i<2;i++){
        const row=sides[i],enemy=sides[1-i];
        if(!row)continue;
        c.save();if(i){c.translate(1000,0);c.scale(-1,1);}
        for(let j=0;j<row.lamps;j++){
          const target=enemy?enemy.front-47*j:0;
          const lit=enemy&&j<enemy.blocked&&target>=734&&target<853;
          tower(c,67+45*j,y,i,j>=row.towers,lit);
        }
        const yy=y+(i?46:-46);
        for(let j=0;j<row.count;j++){
          const x=row.front-j*47;
          if(j<row.blocked&&x>=776){
            if(x<855)burst(c,776,yy,(x-776)/79);
            continue;
          }
          ship(c,x,yy,i,j>=row.base,p>0&&p<1,done);
        }
        c.restore();
        readout(c,i?701:299,y,i,row,done,en,small);
      }
      panel(c,500,y,small?193:184,51,23,"#092237fa","#eac271");
      label(c,small&&en?459:466,y,names[lane],small?31:26,foam);
      label(c,small&&en?536:546,y,"×"+values[lane],small?36:30,gold,800);
    }
    c.restore();
  }
  return {draw};
})();

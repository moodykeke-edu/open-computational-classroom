"use strict";

function zomeFigureB(unit,part,en) {
  const ink="#153541",red="#b24026",teal="#16756b",gold="#efbd77",paper="#fffdf7";
  const parts=[];
  const put=markup=>parts.push(markup);
  const text=(zh,english)=>en?english:zh;
  const round=x=>Math.round(x*100)/100;
  const xy=p=>p.map(round).join(",");
  const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
  const seq=n=>Array.from({length:n},(_,i)=>i);
  const eachPair=(points,draw)=>{
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)draw(points[i],points[j]);
  };
  function line(a,b,color=ink,width=2,dash=""){
    put('<path d="M'+xy(a)+' L'+xy(b)+'" fill="none" stroke="'+color+'" stroke-width="'+width+'"'+
      (dash?' stroke-dasharray="'+dash.replaceAll(" ",",")+'"':'')+'/>');
  }
  function polygon(points,stroke=ink,fill="none",opacity=1,width=1.8){
    put('<path d="M'+points.map(xy).join("L")+'Z" fill="'+fill+'" fill-opacity="'+opacity+
      '" stroke="'+stroke+'" stroke-width="'+width+'"/>');
  }
  function circle(p,r=3.4,fill=ink,stroke=paper,width=1){
    put('<circle cx="'+round(p[0])+'" cy="'+round(p[1])+'" r="'+round(r)+'" fill="'+fill+
      '" stroke="'+stroke+'" stroke-width="'+width+'"/>');
  }
  function label(x,y,s,color=ink,size=13,anchor="middle"){
    put('<text x="'+round(x)+'" y="'+round(y)+'" fill="'+color+'" font-size="'+size+
      '" text-anchor="'+anchor+'">'+s+'</text>');
  }
  function arrow(a,b,color=red,width=2.3){
    const dx=b[0]-a[0],dy=b[1]-a[1],scale=7/Math.hypot(dx,dy);
    const x=dx*scale,y=dy*scale;
    line(a,[b[0]-.72*x,b[1]-.72*y],color,width);
    polygon([b,[b[0]-x-.48*y,b[1]-y+.48*x],[b[0]-x+.48*y,b[1]-y-.48*x]],color,color,1,1);
  }
  const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const at=(x,y,r,a)=>[x+r*Math.cos(a),y+r*Math.sin(a)];
  const ring=(n,x,y,r,a=-Math.PI/2)=>seq(n).map(i=>at(x,y,r,a+2*i*Math.PI/n));
  function grid(x,y,w,h,d){
    for(let i=0;i<=w;i++)line([x+i*d,y],[x+i*d,y+h*d],teal,.52);
    for(let i=0;i<=h;i++)line([x,y+i*d],[x+w*d,y+i*d],teal,.52);
  }
  function measure(a,b,y,s,color=ink){
    line([a,y],[b,y],color,1.2);
    for(const x of [a,b])line([x,y-4],[x,y+4],color,1.3);
    label((a+b)/2,y-6,s,color);
  }
  // Orthographic camera with z vertical. Objects that share a diagram share its scale.
  function camera(cx,cy,s,az=32,elev=25){
    const a=az*Math.PI/180,b=elev*Math.PI/180;
    const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    return ([x,y,z])=>[cx+s*(ca*x+sa*y),cy+s*(sb*(sa*x-ca*y)-cb*z)];
  }
  const corners=(a,b,c)=>seq(8).map(i=>[i&1?a:0,i&2?b:0,i&4?c:0]);
  function cube(project,a=1,b=1,c=1){
    return corners(a,b,c).map(([x,y,z])=>project([x-a/2,y-b/2,z-c/2]));
  }
  function frame(points,color=ink){
    for(let i=0;i<8;i++)for(const bit of [1,2,4]){
      if(i&bit)continue;
      const j=i+bit,hidden=i===2||j===2;
      line(points[i],points[j],color,hidden?1.15:1.8,hidden?"4 4":"");
    }
  }
  function block(cx,cy,s,a,b,c,tiled=false){
    const view=camera(cx,cy,s);
    const p=(x,y,z)=>view([x-a/2,y-b/2,z-c/2]);
    const pts=cube(view,a,b,c);
    for(const [face,color] of [[[0,1,5,4],gold],[[1,3,7,5],teal],[[4,5,7,6],teal]])
      polygon(face.map(i=>pts[i]),ink,color,face[0]===4?.08:.22,1);
    if(tiled){
      for(let i=1;i<a;i++){
        line(p(i,0,0),p(i,0,c),ink,1);
        line(p(i,0,c),p(i,b,c),ink,1);
      }
      for(let i=1;i<b;i++){
        line(p(a,i,0),p(a,i,c),ink,1);
        line(p(0,i,c),p(a,i,c),ink,1);
      }
      for(let i=1;i<c;i++){
        line(p(0,0,i),p(a,0,i),ink,1);
        line(p(a,0,i),p(a,b,i),ink,1);
      }
    }
    frame(pts);
    return p;
  }
  function pyramid(cx,cy,s,a,h,dx,dy){
    const view=camera(cx,cy,s);
    const base=rect(-a/2,-a/2,a,a).map(([x,y])=>view([x,y,-h/2]));
    const apex=view([dx,dy,h/2]),foot=view([dx,dy,-h/2]);
    polygon(base,teal,teal,.14);
    polygon([base[0],base[1],apex],"none",gold,.28);
    base.forEach((p,i)=>line(p,apex,ink,1.9,i===3?"4 4":""));
    line(foot,apex,red,2.2,"4 3");
    circle(foot,3,red);circle(apex,4,red);
    return {apex,foot,base};
  }
  const axisPoints=[[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]];
  function octa(view){
    const pts=axisPoints.map(view);
    polygon(pts.slice(0,3),teal,teal,.14);
    for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
      if(j-i===3)continue;
      const rear=[1,3,5].includes(i)&&[1,3,5].includes(j);
      line(pts[i],pts[j],ink,1.65,rear?"3 4":"");
    }
    pts.forEach(p=>circle(p));
    return pts;
  }
  function cycle(x,order){
    let start=-Math.PI/3;
    for(const n of order){
      const end=start+(n-2)*Math.PI/n;
      const a=at(x,83,57,start),b=at(x,83,57,end);
      put('<path d="M'+x+',83 L'+xy(a)+' A57,57 0 0 1 '+xy(b)+' Z" fill="'+(n===3?gold:teal)+
        '" fill-opacity=".34" stroke="'+ink+'" stroke-width="1.5"/>');
      const [u,v]=at(x,83,38,(start+end)/2);
      label(u,v+4,n);
      start=end;
    }
    circle([x,83]);
    label(x,168,order.join(" · "));
  }
  function prism(view,height,braced){
    const base=ring(6,0,0,1,.12);
    const layer=z=>base.map(([x,y])=>view([x,y,z]));
    const low=layer(0),high=layer(height);
    polygon(low,ink);polygon(high,teal,teal,.12);
    for(let i=0;i<6;i++){
      line(low[i],high[i],ink,1.8);
      if(braced)line(low[i],high[(i+1)%6],red,2.3);
    }
    for(const p of [...low,...high])circle(p,3);
    return high;
  }
  const phi=(1+Math.sqrt(5))/2;
  const question=unit*10+part;
  switch(question){
    case 111:{
      const pts=cube(camera(91,94,53),2,2,2);
      frame(pts);
      for(const [j,col] of [[4,red],[7,teal],[1,ink]])line(pts[5],pts[j],col,3.7);
      pts.forEach(p=>circle(p));
      circle(pts[5],5.5,red);
      label(pts[5][0]+14,pts[5][1]+15,"P",red);
      label(232,46,"P (1, −1, 1)");
      for(const [i,[s,col]] of [["(−2, 0, 0)",red],["(0, 2, 0)",teal],["(0, 0, −2)",ink]].entries()){
        line([185,73+31*i],[200,73+31*i],col,3.5);
        label(240,78+31*i,s,col);
      }
      break;
    }
    case 112:{
      // Each cube contributes four opposite pairs of dodecahedron vertices.
      // Choose the axes whose representatives have absolute inner product one.
      const axes=[[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1]];
      for(const t of [-1,1])axes.push([0,1/phi,t*phi],[1/phi,t*phi,0],[phi,0,t/phi]);
      const groups=[];
      function choose(group,start){
        if(group.length===4){groups.push(group);return}
        for(let i=start;i<axes.length;i++){
          const fits=group.every(j=>Math.abs(Math.abs(axes[i].reduce((sum,x,k)=>sum+x*axes[j][k],0))-1)<1e-7);
          if(fits)choose([...group,i],i+1);
        }
      }
      choose([],0);
      const project=camera(77,91,40,18,29);
      const vertices=axes.flatMap(a=>[a,a.map(x=>-x)]);
      const points=vertices.map(project);
      eachPair(vertices,(a,b)=>{
        if(Math.abs(Math.hypot(...a.map((x,k)=>x-b[k]))-2/phi)<1e-6)
          line(project(a),project(b),teal,1.3);
      });
      points.forEach(p=>circle(p,3,teal));
      circle(points[0],5,red);label(points[0][0]+10,points[0][1]-6,"P",red);
      groups.forEach((g,i)=>{
        const y=42+i*26;
        label(157,y+4,"ABCDE"[i]);
        g.flatMap(j=>[2*j,2*j+1]).forEach((k,j)=>circle([177+j*14.5,y],4.6,k===0?red:paper,k===0?red:teal,1.4));
      });
      label(218,21,text("各立方体的角","Cube corners"));
      break;
    }
    case 113:{
      for(const odd of [0,1]){
        const cx=76+148*odd,pts=cube(camera(cx,79,86));
        frame(pts,teal);
        const group=pts.filter((_,i)=>[0,3,5,6].includes(i)===Boolean(odd));
        eachPair(group,(a,b)=>line(a,b,odd?teal:red,2.8));
        group.forEach(p=>circle(p,5,odd?teal:red));
        label(cx,168,odd?text("奇数个负号","Odd parity"):text("偶数个负号","Even parity"));
      }
      break;
    }
    case 121:{
      // Look straight at the midpoint of the edge between (±1,0,φ).
      const view=camera(150,95,75,0,90);
      const A=[-1,0,phi],B=[1,0,phi],M=view(mid(A,B));
      for(const [a,s,name] of [[A,-1,"A"],[B,1,"B"]]){
        const around=[[0,phi,1],[s*phi,1,0],[s*phi,-1,0],[0,-phi,1]];
        polygon([M,...around.map(p=>view(mid(a,p)))],teal,teal,.16);
        const [x,y]=view(a);
        label(x,y-9,name,red,15);
        circle([x,y],3.5,red);
      }
      for(const side of [1,-1]){
        const c=[0,side*phi,1];
        polygon([M,view(mid(A,c)),view(mid(B,c))],ink,gold,.58);
        label(150,100-side*40,"3");
      }
      line(view(A),view(B),red,1.7,"5 4");
      circle(M,4);label(163,94,"M");
      break;
    }
    case 122:{
      cycle(75,[3,4,3,4]);cycle(225,[3,3,4,4]);
      break;
    }
    case 123:{
      const view=camera(96,94,55);
      const points=corners(2,2,2).map(p=>p.map(x=>x-1));
      const vertices=[];
      for(const v of points){
        const face=seq(3).map(k=>v.map((x,i)=>i===k?0:x));
        vertices.push(...face);
        const front=.48*v[0]-.77*v[1]+.42*v[2]>0;
        if(front)polygon(face.map(view),ink,gold,.64);
        else for(const [i,p] of face.entries())line(view(p),view(face[(i+1)%3]),teal,1,"4 4");
      }
      for(const [axis,s] of [[0,1],[1,-1],[2,1]]){
        const face=[];
        for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]]){
          const p=[a,b];p.splice(axis,0,s);face.push(view(p));
        }
        polygon(face,ink,teal,.17);
      }
      vertices.forEach(v=>circle(view(v),2.8));
      polygon(ring(3,210,57,18),ink,gold,.7);
      polygon(rect(195,108,30,30),ink,teal,.2);
      label(254,62,"× 8",ink,16);label(254,128,"× 6",ink,16);
      break;
    }
    case 131:{
      const centers=[26.5,121.5,273.5];
      for(const [i,x] of centers.entries()){
        if(i)line([centers[i-1],95],[x,95],teal,8);
      }
      for(const [i,x] of centers.entries()){
        circle([x,95],19,paper,ink,1.8);circle([x,95],3,red);
        label(x,67,[0,5,13][i]);
      }
      measure(centers[0],centers[1],37,"5");measure(centers[1],centers[2],37,"8");
      measure(45.5,102.5,142,"?",teal);measure(140.5,254.5,142,"?",teal);
      label(150,170,text("球半径 r = 1","Radius r = 1"));
      break;
    }
    case 132:{
      grid(63,25,4,3,43);
      const O=[63,154];
      arrow(O,[106,154],ink,3);arrow(O,[192,25],teal);
      arrow(O,[106,111],red,3);
      put('<path d="M90,154 A27,27 0 0 0 82.1,134.9" stroke="'+red+'" fill="none" stroke-width="1.8"/>');
      label(99,142,"θ",red);label(63,173,"O");label(116,173,"(1,0)");
      label(83,102,"(1,1)",red);label(224,20,"(3,3)",teal);
      break;
    }
    case 133:{
      const view=camera(77,107,37,35,32),U=[-1.35,0,.85],V=[1.35,0,.85];
      for(const [u,color] of [[U,gold],[V,teal]]){
        const [x,,z]=u;
        polygon([[0,-1.35,0],[x,-1.35,z],[x,1.35,z],[0,1.35,0]].map(view),ink,color,.32);
        line(view([0,0,0]),view(u),red,2.7);
      }
      circle(view([0,0,0]),3.5);
      const angle=Math.atan2(.85,1.35),o=[225,125];
      for(const s of [-1,1])line(o,at(...o,69,s===1?-angle:Math.PI+angle),red,3);
      put('<path d="M'+xy(at(...o,33,Math.PI+angle))+' A33 33 0 0 1 '+xy(at(...o,33,-angle))+
        '" stroke="'+ink+'" stroke-width="1.8" fill="none"/>');
      circle(o);label(225,79,"θ",ink,17);
      label(77,170,text("折页","Fold"));label(225,170,text("垂直截面","Normal section"));
      break;
    }
    case 141:{
      const p=[[0,0],[3,1],[4,4],[1,3]].map(([x,y])=>[86+32*x,158-32*y]);
      grid(86,30,4,4,32);polygon(p,ink,gold,.16);
      arrow(p[0],p[1],red);arrow(p[3],p[2],red);
      arrow(p[0],p[3],teal);arrow(p[1],p[2],teal);
      p.forEach(a=>circle(a));
      label(76,177,"(0,0)");label(210,145,"(3,1)");
      label(230,22,"(4,4)");label(88,59,"(1,3)");
      break;
    }
    case 142:{
      for(const [i,route] of [[0,[0,2,6,4]],[1,[0,1,5,4]],[2,[0,1,3,2]]]){
        const x=52+98*i,pts=cube(camera(x,86,63));
        frame(pts);
        const belt=route.map(n=>mid(pts[n],pts[n+(1<<i)]));
        polygon(belt,[red,teal,red][i],gold,.17,2.5);
        belt.forEach(p=>circle(p,3,red));
        label(x,155,["x","y","z"][i],ink,16);
      }
      break;
    }
    case 143:{
      const points=[[0,0],[2,0],[4,2],[4,4],[2,4],[0,2]].map(([x,y])=>[129+34*x,162-34*y]);
      grid(129,26,4,4,34);polygon(points,ink,teal,.09);
      points.forEach(p=>circle(p));
      circle([197,94],8,paper,red,2.2);circle([197,94],3,red);
      label(221,82,"2×",red);
      const origin=[22,134];
      arrow(origin,[91,134],teal);arrow(origin,[22,65],teal);arrow(origin,[91,65],red);
      label(57,153,"(2,0)");label(24,55,"(0,2)");label(85,55,"(2,2)",red);
      label(127,180,"0");label(265,180,"4");
      break;
    }
    case 151:{
      polygon(rect(58,26,184,138),ink,gold,.12);
      const q=[[58,95],[150,26],[242,95],[150,164]];
      polygon(q,teal,teal,.16,2.5);
      line(q[0],q[2],red,1.8,"5 3");line(q[1],q[3],red,1.8,"5 3");
      polygon(rect(150,84,11,11),red,"none",1,1.3);
      label(180,88,"8",red,16);label(139,69,"6",red,16);
      q.forEach(p=>circle(p));
      break;
    }
    case 152:{
      for(const [x,w,h] of [[16,6,4],[150,9,6]]){
        const y=143,d=15;
        grid(x,y-h*d,w,h,d);
        polygon([[x,y],[x+w*d,y],[x+d*w/3,y-h*d]],ink,w===6?gold:teal,.34);
        line([x+d*w/3,y-h*d],[x+d*w/3,y],red,1.6,"4 3");
        label(x+w*d/2,165,w);label(x+d*w/3-10,y-13,h,red);
      }
      arrow([111,93],[141,93]);label(124,78,"×1.5",red);
      break;
    }
    case 161:{
      for(const [x,a,b,c] of [[76,3,2,2],[224,4,3,1]]){
        const p=block(x,89,a===3?32:26,a,b,c,true);
        polygon([[1,0,0],[1,1,0],[1,1,1],[1,0,1]].map(v=>p(...v)),red,gold,.55,2.2);
        label(x,168,a+" × "+b+" × "+c);
      }
      break;
    }
    case 162:{
      const r=43,h=r*Math.sqrt(3),top=51;
      const centers=[[150,top],[150-r,top+h],[150+r,top+h]];
      for(const [i,p] of centers.entries()){
        circle(p,r,paper,teal,2.4);
        circle(p,3.8);
        label(p[0],p[1]+(i?23:-12),"ABC"[i]);
      }
      polygon(centers,ink,"none",1,1.6);
      circle([150,top+2*h/3],r*(2/Math.sqrt(3)-1),gold,red,1.4);
      label(122,71,"2",ink,15);label(178,71,"2",ink,15);label(150,162,"2",ink,15);
      label(253,36,"r = 1",teal);
      break;
    }
    case 163:{
      const view=camera(80,90,44);
      const p=([x,y,z])=>view([x-1,y-1,z-1]);
      frame(corners(2,2,2).map(p));
      const origin=p([0,0,0]);
      for(const [i,v] of [[0,[0,1,1]],[1,[1,0,1]],[2,[1,1,0]]]){
        const point=p(v);
        line(origin,point,teal,2);circle(point,4.6,red);
        label(point[0]+[13,16,4][i],point[1]+[4,15,15][i],"ABC"[i],red);
      }
      circle(origin,4.3);label(origin[0]-10,origin[1]+13,"O");
      const second=camera(223,94,22);
      for(const side of [-1,1])frame(corners(2,2,2).map(([x,y,z])=>second([x-1,y+side-1,z-1])));
      const face=rect(-1,-1,2,2).map(([x,z])=>second([x,0,z]));
      polygon(face,red,gold,.52,2.1);circle(second([0,0,0]),4.8,red);
      label(225,163,text("共用面心","Shared center"));
      break;
    }
    case 171:{
      for(const [x,a,b,c] of [[42,2,3,4],[126,2,3,8],[234,4,6,8]]){
        block(x,86,14.6,a,b,c);
        label(x,177,[a,b,c].join(" × "),ink,12);
      }
      break;
    }
    case 172:{
      for(const [x,dx,dy] of [[77,0,0],[223,2,-2]]){
        const {apex,foot}=pyramid(x,84,19,4,6,dx,dy);
        label(apex[0]+11,(apex[1]+foot[1])/2,"6",red,15);
        label(x,173,"4 × 4");
      }
      break;
    }
    case 181:{
      const view=camera(88,129,65,30,20),rim=prism(view,.7,false),apex=view([0,0,1.73]);
      rim.forEach(p=>line(p,apex,ink,1.8));circle(apex,4.4,red);
      arrow([175,127],[175,85]);label(184,111,"1",red);
      for(let i=0;i<6;i++)polygon(rect(194+i*16,91,16,24),teal,i%2?teal:gold,.25,1.3);
      label(241,75,text("侧带展开","Unfolded"),teal,12);
      break;
    }
    case 182:{
      const center=[150,94],rim=ring(8,...center,78,-Math.PI/8);
      polygon(rim,teal,teal,.07,3);
      for(const [i,p] of rim.entries()){
        line(p,center,red,2);circle(p);
        const [x,y]=at(...mid(center,p),10,-Math.PI/8+i*Math.PI/4+Math.PI/2);
        label(x,y+4,i+1);
      }
      circle(center,4.2);
      line([32,29],[71,29],teal,3);label(51,49,text("外沿","Rim"),teal);
      line([229,153],[268,153],red,2);label(249,173,text("接缝","Seam"),red);
      break;
    }
    case 183:{
      for(const [x,braced] of [[75,false],[225,true]]){
        prism(camera(x,126,58,15,22),1.32,braced);
        label(x,171,braced?text("加斜撑","Braced"):text("原框架","Frame"));
      }
      break;
    }
    case 191:{
      const view=camera(110,95,75,31,30),pts=octa(view);
      line(pts[0],pts[3],red,2.1,"5 3");
      line(pts[0],pts[2],teal,3.1);circle(view([0,0,0]),3.5);
      for(const [i,s] of ["x","y","z","−x","−y","−z"].entries()){
        const [x,y]=pts[i];
        label(x+(i===2||i===5?0:x>110?14:-15),y+(i===2?-9:i===5?18:4),s);
      }
      label(246,66,"r = 3");
      line([213,92],[239,92],red,2,"5 3");label(264,97,"x, −x",red);
      line([213,121],[239,121],teal,3);label(264,126,"x, z",teal);
      break;
    }
    case 192:{
      const view=camera(47,147,25,-20,-10);
      const a=[1,2,0],b=[3,0,4],v=[2,-1,1],m=mid(a,b);
      const moved=p=>p.map((x,i)=>x+v[i]);
      line(view(a),view(b),ink,2.2);line(view(moved(a)),view(moved(b)),teal,2.2);
      for(const [i,p] of [a,m,b].entries()){
        const from=view(p),to=view(moved(p)),s="AMB"[i];
        arrow(from,to,red);circle(from);circle(to,3.6,teal);
        label(from[0]-11,from[1]-6,s);
        label(to[0]+12,to[1]+13,s+"′",teal);
      }
      label(248,24,"v = (2, −1, 1)",red);
      break;
    }
    case 201:{
      const pts=ring(6,150,95,70);
      for(const [i,col] of [[0,teal],[1,red]]){
        const points=[i,i+2,i+4].map(k=>pts[k]);
        polygon(points,col,col,.1,2.2);
        for(const [j,p] of points.entries()){
          const next=points[(j+1)%3];
          arrow(p,mid(mid(p,next),p),col);circle(p,4,col);
        }
      }
      for(const [i,p] of ring(6,150,95,85).entries())label(p[0],p[1]+5,i,i%2?red:teal,14);
      break;
    }
    case 202:{
      const pts=ring(5,85,92,70);
      polygon([0,2,4,1,3].map(k=>pts[k]),teal,"none",1,2.6);
      pts.forEach(p=>circle(p,4));
      line(pts[0],pts[2],red,3.1);
      line([186,52],[271,137],teal,3.1);
      line([186,137],[271,52],paper,10);
      line([186,137],[271,52],red,3.1);
      for(const p of [[186,52],[186,137],[271,52],[271,137]])circle(p,3.8);
      label(83,177,"× 12");label(229,163,text("交叉不设点","No joint"));
      break;
    }
    case 203:{
      const {apex,base}=pyramid(102,90,64,2,Math.sqrt(2),0,0);
      label(apex[0],apex[1]-10,"P",red,16);
      const q=base[1];circle(q,4.8,teal);label(q[0]+11,q[1]+10,"Q",teal,16);
      label(242,48,"P",red);label(242,117,"Q",teal);
      for(let i=0;i<4;i++)polygon(ring(3,200+27*i,68,12),ink,gold,.52);
      for(let i=0;i<2;i++)polygon(ring(3,213+27*i,138,12),ink,gold,.52);
      polygon(rect(258,129,18,18),teal,teal,.3);
      break;
    }
    case 211:{
      const rows=[["0000","1000","____","____","1111"],["0000","0001","____","____","1111"]];
      for(const [i,words] of rows.entries()){
        const y=52+i*86,color=i?teal:red;
        words.forEach((w,j)=>{
          const x=30+60*j;
          if(j<4)arrow([x+22,y],[x+38,y],color,1.7);
          if(j===1){
            const u=x+(i?15:-15);
            polygon(rect(u-5,y-12,10,24),"none",gold,.68);
          }
          put('<text x="'+x+'" y="'+(y+6)+'" fill="'+ink+'" font-size="17" font-family="monospace" text-anchor="middle">'+w+'</text>');
        });
      }
      break;
    }
    case 212:{
      const pts=ring(5,111,99,69);
      eachPair(pts,(a,b)=>line(a,b,teal,1.6));
      polygon(pts.slice(0,3),red,gold,.35,2.3);
      line(pts[0],pts[1],red,3);
      for(const [i,a] of pts.entries()){
        circle(a,4.2);
        const [x,y]=ring(5,111,99,84)[i];
        label(x,y+5,"ABCDE"[i]);
      }
      for(const [i,s] of ["ABC","ABD","ABE"].entries())label(245,62+i*34,s,i===0?red:ink,15);
      break;
    }
    case 213:{
      // A linear 4D projection: image directions of the four basis vectors.
      for(const i of seq(4)){
        const angle=i*Math.PI/4,a=at(150,94,68,angle),b=at(150,94,68,angle+Math.PI);
        const color=i===0?red:teal;
        line(a,b,color,1.8,i===0?"":"4 3");
        circle(a,4.5,color);circle(b,4.5,color);
        const p=at(150,94,85,angle),q=at(150,94,85,angle+Math.PI);
        label(p[0],p[1]+5,"e"+"₁₂₃₄"[i],color,14);
        label(q[0],q[1]+5,"−e"+"₁₂₃₄"[i],color,14);
      }
      circle([150,94],2.7,paper,ink);
      break;
    }
    case 214:{
      const face=ring(5,150,88,38);
      for(const [i,x] of [[0,54],[1,246]]){
        polygon(rect(x-38,55,76,66),teal,teal,.1,1.6);
        label(x,81,text("胞 ","Cell ")+"AB"[i],teal,14);
        label(x-9,105,"12 ×",ink,14);
        polygon(ring(5,x+16,100,8),ink,gold,.6,1.2);
        arrow([x+(i?-38:38),88],[x+(i?-56:56),88],red);
      }
      polygon(face,red,gold,.5,2.4);
      label(150,94,"1",ink,18);
      label(150,154,text("120 个胞 · 每面两次","120 cells · each face twice"));
      break;
    }
    case 221:{
      const view=camera(123,95,54),pts=cube(view,1.55,1.55,1.55);
      const k=.775;
      const plane=rect(-1.11,-1.11,2.22,2.22);
      for(const [i,v,col] of [[0,k,teal],[1,-k,gold],[2,k,red]]){
        const corners=plane.map(([a,b])=>{const row=[a,b];row.splice(i,0,v);return view(row)});
        polygon(corners,col,col,.11,1.25);
      }
      frame(pts);
      circle(pts[5],5,red);
      line(pts[5],[225,55],red,1.3);
      label(252,59,text("交点 P","Point P"),red);
      break;
    }
    case 222:{
      const view=camera(111,100,66,22,27);
      const points=octa(view),P=view([1,1,1]);
      for(let i=0;i<3;i++)polygon([points[i],points[(i+1)%3],P],red,gold,.17,1.5);
      circle(P,4.8,red);
      label(242,33,"(1, 1, 1)",red);
      label(209,162,"±x ± y ± z = 1");
      break;
    }
    case 231:{
      let intervals=[[45,279]];
      for(let row=0;row<3;row++){
        const y=38+row*55;
        label(18,y+5,row);
        for(const [a,b] of intervals){
          line([a,y],[b,y],teal,5);
          for(const x of [a,b])circle([x,y],3.2,ink);
          if(row!==2){
            const d=(b-a)/3;
            for(const x of [a+d,b-d])line([x,y+7],[x,y+48],red,1,"3 3");
          }
        }
        intervals=intervals.flatMap(([a,b])=>[[a,(2*a+b)/3],[(a+2*b)/3,b]]);
      }
      break;
    }
    case 232:{
      const view=camera(75,84,48,19,25);
      const pts=[[1,1,1],[-1,-1,1],[1,-1,-1],[-1,1,-1]].map(view);
      eachPair(pts,(a,b)=>line(a,b,ink,1.8));
      for(const a of pts){
        const base=pts.filter(b=>b!==a).map(b=>mid(a,b));
        polygon(base,teal,teal,.12,1.5);
        base.forEach(p=>circle(p,3.2,red));
      }
      octa(camera(224,86,64,19,25));
      label(74,176,text("棱中点","Midpoints"));label(224,176,text("中央空隙","Central void"));
      break;
    }
    case 233:{
      for(const k of seq(3)){
        for(const i of seq(3))for(const j of seq(3)){
          const removed=[i,j,k].filter(n=>n===1).length>=2;
          const x=10+97*k+i*29,y=41+j*29;
          polygon(rect(x,y,28,28),removed?gold:ink,removed?paper:teal,removed?1:.27,1.3);
          if(removed)line([x+9,y+19],[x+19,y+9],red,1.3);
        }
        label(53+97*k,156,"z = "+(k+1));
      }
      break;
    }
    case 241:{
      for(const [i,x] of [[0,74],[1,226]]){
        const outer=rect(x-54,35,108,108),inner=rect(x-25,64,50,50);
        polygon(outer,ink,teal,.07);
        for(const j of seq(4)){
          line(outer[j],inner[j],ink);
          if(!i||j===3)line(inner[j],inner[(j+1)%4],j===3?ink:red,2.4);
          if(!i&&j!==3){
            const [u,v]=mid(inner[j],inner[(j+1)%4]);
            label(u+[0,13,0][j],v+[-7,5,17][j],j+1,red);
          }
        }
        for(const p of [...outer,...inner])circle(p);
      }
      arrow([135,89],[165,89]);
      label(74,169,text("依次删棱","Delete in order"));
      label(226,169,text("仍连通","Connected"));
      break;
    }
    case 242:{
      const a=[143,48],b=[143,128],u=[63,48],v=[63,128],w=[143+40*Math.sqrt(3),88];
      polygon([a,b,v,u],teal,teal,.15);
      polygon([a,b,w],ink,gold,.37);
      line(a,b,red,4);circle(a);circle(b);
      arrow([100,88],[136,88],red);
      arrow([186,88],[150,88],red);
      label(100,34,"n = 4");label(193,48,"n = 3");
      label(150,163,"Σ n = 2E",ink,16);
      break;
    }
    case 251:{
      for(const [x,dx] of [[76,0],[224,2]]){
        const {apex,base,foot}=pyramid(x,90,22,4,4,dx,0);
        const center=mid(base[0],base[2]);
        if(dx){
          line(center,foot,red,2.6);
          circle(center,3.2);
          label(center[0]+4,center[1]-10,"2",red);
        }
        label(apex[0],apex[1]-12,dx?"T (4, 2, 4)":"S (2, 2, 4)",red);
        label(x,168,"4 × 4");
      }
      break;
    }
    default:return "";
  }
  return '<g font-family="system-ui, sans-serif" font-weight="550" stroke-linecap="round" stroke-linejoin="round">'+parts.join("")+'</g>';
}

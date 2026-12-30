"use strict";

/** @typedef {{cx:number,cy:number,u:number,w:number,h:number}} GridFrame */
/** @typedef {{x:number,y:number,unit:number}} GridCamera */
const occViewport=(()=>{
  /** @param {GridFrame} f @param {number} px @param {number} py */
  function cell(f,px,py){
    return [Math.round(f.cx+(px-f.w/2)/f.u),Math.round(f.cy+(f.h/2-py)/f.u)];
  }
  /** @param {GridFrame} f @param {number} factor */
  function zoom(f,factor,min=.01,max=200,px=f.w/2,py=f.h/2){
    const unit=Math.min(max,Math.max(min,f.u*factor));
    const delta=1/f.u-1/unit;
    return {x:f.cx+(px-f.w/2)*delta,y:f.cy+(f.h/2-py)*delta,unit};
  }
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{frame:()=>GridFrame,change:(c:GridCamera)=>void,
   * tap?:(x:number,y:number,event:MouseEvent)=>void,
   * preview?:(a:number[],b:number[])=>boolean,
   * selecting?:()=>boolean,region?:(a:number[],b:number[])=>void,
   * hover?:(x:number,y:number,event:PointerEvent)=>void,
   * leave?:()=>void,min?:number,max?:number}} view
   */
  function bind(canvas,view){
    /** @type {Map<number,{x:number,y:number}>} */
    const points=new Map();
    /** @type {{x:number,y:number,span:number,frame:GridFrame}|null} */
    let start=null;
    /** @type {HTMLDivElement|null} */
    let box=null;
    let moved=false,selecting=false;
    function gesture(){
      const [a,b]=points.values();
      if(!b)return {...a,span:0};
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
    }
    /** @param {number} x @param {number} y */
    function selection(x,y){
      const r=canvas.getBoundingClientRect();
      return {x:Math.max(r.left,Math.min(r.right,x)),y:Math.max(r.top,Math.min(r.bottom,y))};
    }
    canvas.onpointerdown=e=>{
      if(e.button!==0||points.size>=2)return;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      canvas.setPointerCapture(e.pointerId);
      moved=points.size>1;
      box?.remove();
      box=null;
      selecting=!moved&&!e.shiftKey&&!!view.selecting?.();
      if(selecting||e.shiftKey&&!moved){
        box=document.createElement("div");
        box.style.cssText="position:fixed;pointer-events:none;z-index:40;background:#62dfc128;outline:2px solid #62dfc1";
        canvas.after(box);
      }
      start={...gesture(),frame:view.frame()};
      if(moved)view.leave?.();
    };
    canvas.onpointermove=e=>{
      if(!start){
        if(view.hover){
          const [x,y]=cell(view.frame(),e.offsetX,e.offsetY);
          view.hover(x,y,e);
        }
        return;
      }
      if(!points.has(e.pointerId))return;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const {x,y,span}=gesture(),dx=x-start.x,dy=y-start.y;
      if(!moved&&Math.hypot(dx,dy)<4)return;
      if(!moved)view.leave?.();
      moved=true;
      if(box){
        const p=selection(x,y);
        if(selecting&&view.preview){
          const f=start.frame,r=canvas.getBoundingClientRect();
          if(view.preview(cell(f,start.x-r.left,start.y-r.top),cell(f,p.x-r.left,p.y-r.top)))return;
        }
        Object.assign(box.style,{left:Math.min(p.x,start.x)+"px",top:Math.min(p.y,start.y)+"px",
          width:Math.abs(p.x-start.x)+"px",height:Math.abs(p.y-start.y)+"px"});
        return;
      }
      const f=start.frame;
      if(!start.span){
        view.change({x:f.cx-dx/f.u,y:f.cy+dy/f.u,unit:f.u});
        return;
      }
      const r=canvas.getBoundingClientRect();
      const cam=zoom(f,span/start.span,view.min,view.max,start.x-r.left,start.y-r.top);
      view.change({x:cam.x-dx/cam.unit,y:cam.y+dy/cam.unit,unit:cam.unit});
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if(!start||!points.delete(e.pointerId))return;
      if(box){
        box.remove();
        box=null;
        moved=true;
        if(e.type!=="pointerup")view.leave?.();
        if(e.type==="pointerup"){
          const p=selection(e.clientX,e.clientY),r=canvas.getBoundingClientRect();
          const w=Math.abs(p.x-start.x),h=Math.abs(p.y-start.y),f=start.frame;
          if(selecting){
            view.region?.(cell(f,start.x-r.left,start.y-r.top),cell(f,p.x-r.left,p.y-r.top));
          }else if(w>=5&&h>=5){
            const {unit}=zoom(f,Math.min(f.w/w,f.h/h),view.min,view.max);
            view.change({x:f.cx+((p.x+start.x-f.w)/2-r.left)/f.u,
              y:f.cy-((p.y+start.y-f.h)/2-r.top)/f.u,unit});
          }
        }
      }
      start=points.size?{...gesture(),frame:view.frame()}:null;
    };
    canvas.onpointerleave=()=>view.leave?.();
    canvas.onwheel=e=>{
      if(e.ctrlKey||!e.deltaY||start)return;
      e.preventDefault();
      const camera=zoom(view.frame(),e.deltaY<0?1.4:1/1.4,view.min,view.max,e.offsetX,e.offsetY);
      view.leave?.();
      view.change(camera);
    };
    canvas.onclick=e=>{
      if(moved||!view.tap)return;
      const [x,y]=cell(view.frame(),e.offsetX,e.offsetY);
      view.tap(x,y,e);
    };
  }
  /** @typedef {{visible:boolean,color:string,width:number,opacity:number,background:string,
   * primary:string,secondary:string,accent:string,shape:string,gradient?:boolean,scale?:number,
   * edge?:"plain"|"rim"|"soft",edgeColor?:string}} GridStyle */
  /** @param {CanvasRenderingContext2D} ctx @param {GridFrame} f @param {GridStyle} [style]
   * @param {()=>void} [underlay] */
  function grid(ctx,{cx,cy,u,w,h},style,underlay){
    const d=Math.min(3,window.devicePixelRatio||1),fw=Math.round(w*d),fh=Math.round(h*d);
    if(ctx.canvas.width!==fw||ctx.canvas.height!==fh){ctx.canvas.width=fw;ctx.canvas.height=fh;}
    ctx.setTransform(fw/w,0,0,fh/h,0,0);
    ctx.fillStyle=style?.background??"#0d141d";ctx.fillRect(0,0,w,h);
    underlay?.();
    const lines=u>=6&&style?.visible!==false;
    const width=style?.width??1;
    if(lines){
      ctx.beginPath();ctx.strokeStyle=style?.color??"#213041";ctx.lineWidth=width;
      ctx.globalAlpha=style?.opacity??1;
      /** @param {number} x */
      const align=x=>(Math.round((x-width/2)*d)+width*d/2)/d;
      for(let x=(w/2+(.5-cx%1)*u)%u;x<w;x+=u){ctx.moveTo(align(x),0);ctx.lineTo(align(x),h);}
      for(let y=(h/2+(.5+cy%1)*u)%u;y<h;y+=u){ctx.moveTo(0,align(y));ctx.lineTo(w,align(y));}
      ctx.stroke();ctx.globalAlpha=1;
    }
    return {X:(/** @type {number} */ x)=>w/2+(x-cx)*u,Y:(/** @type {number} */ y)=>h/2+(cy-y)*u,
      side:Math.max(1,(u-(lines?width+1:0))*(u>=6?style?.scale??1:1))};
  }
  /** @type {string[]} */
  let ramp=[];
  /** @param {string} low @param {string} high */
  function colors(low,high){
    if(ramp[0]===low.toLowerCase()&&ramp[256]===high.toLowerCase())return ramp;
    const a=Number.parseInt(low.slice(1),16),b=Number.parseInt(high.slice(1),16);
    ramp=Array.from({length:257},(_,i)=>{
      /** @param {number} shift */
      const channel=shift=>Math.round((((a>>shift)&255)*(256-i)+((b>>shift)&255)*i)/256);
      return "#"+((channel(16)<<16)|(channel(8)<<8)|channel(0)).toString(16).padStart(6,"0");
    });
    return ramp;
  }
  /** @param {GridFrame} f @param {number} radius */
  function shadeBounds({cx,cy},radius){
    const r=Math.min(96,Math.floor(radius));
    const x=radius===Infinity?Math.round(cx):0,y=radius===Infinity?Math.round(cy):0;
    const limit=Number.MAX_SAFE_INTEGER;
    return {left:Math.max(-limit,x-r),right:Math.min(limit,x+r),
      top:Math.min(limit,y+r),bottom:Math.max(-limit,y-r)};
  }
  /** @type {{canvas:HTMLCanvasElement,gl:WebGL2RenderingContext,cache:Map<string,WebGLProgram>}|null|false} */
  let gpuShade=null;
  function ensureGpuShade(){
    if(gpuShade!==null)return gpuShade||null;
    if(typeof document==="undefined"){gpuShade=false;return null;}
    const canvas=document.createElement("canvas");
    const gl=canvas.getContext("webgl2",{antialias:false,premultipliedAlpha:false,alpha:true});
    if(!gl){gpuShade=false;return null;}
    gpuShade={canvas,gl,cache:new Map()};
    return gpuShade;
  }
  /** @param {string} hex */
  function parseRgb(hex){
    const n=Number.parseInt(hex.slice(1),16);
    return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];
  }
  /** Optional WebGL2 fragment-shader underlay for pure (x,y,t) coordinate expressions.
   * Returns true if rendered via GPU; false falls back transparently to CPU shade().
   * @param {CanvasRenderingContext2D} ctx @param {GridFrame} f
   * @param {{radius:number,low:string,high:string,opacity:number,source?:string,time?:number}} layer */
  function shadeGPU(ctx,f,{radius,low,high,opacity,source,time=0}){
    if(!source||typeof ctx.drawImage!=="function"||typeof occCoordinates==="undefined"||typeof occCoordinates.glsl!=="function")return false;
    const {cx,cy,u,w,h}=f;
    if(!(opacity>0&&u>0&&w>0&&h>0))return false;
    const gpu=ensureGpuShade();
    if(!gpu)return false;
    let expr;
    try{expr=occCoordinates.glsl(source,["x","y","t"]);}catch{return false;}
    const {canvas,gl,cache}=gpu;
    const pw=Math.max(1,ctx.canvas.width||Math.round(w)),ph=Math.max(1,ctx.canvas.height||Math.round(h));
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
    let prog=cache.get(expr);
    if(!prog){
      const vsSrc="#version 300 es\nconst vec2 P[3]=vec2[3](vec2(-1.0,-1.0),vec2(3.0,-1.0),vec2(-1.0,3.0));void main(){gl_Position=vec4(P[gl_VertexID],0.0,1.0);}";
      const fsSrc=`#version 300 es
precision highp float;
uniform vec2 uRes,uCenter,uSize;
uniform vec4 uBounds;
uniform float uUnit,uTime,uAlpha;
uniform vec3 uLow,uHigh;
out vec4 oColor;
${occCoordinates.glslHelpers}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  vec2 logical=px*(uSize/uRes);
  float v_x=floor(uCenter.x+(logical.x-uSize.x*0.5)/uUnit+0.5);
  float v_y=floor(uCenter.y+(uSize.y*0.5-logical.y)/uUnit+0.5);
  if(v_x<uBounds.x||v_x>uBounds.y||v_y<uBounds.z||v_y>uBounds.w){oColor=vec4(0.0);return;}
  float v_t=uTime;
  float val=${expr};
  if(isnan(val)||isinf(val)){oColor=vec4(0.0);return;}
  float t=clamp(val,0.0,1.0);
  oColor=vec4(mix(uLow,uHigh,t),uAlpha);
}`;
      const make=(type,src)=>{
        const sh=gl.createShader(type);
        gl.shaderSource(sh,src);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){gl.deleteShader(sh);return null;}
        return sh;
      };
      const vs=make(gl.VERTEX_SHADER,vsSrc),fs=make(gl.FRAGMENT_SHADER,fsSrc);
      if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return false;}
      prog=gl.createProgram();
      gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
      gl.deleteShader(vs);gl.deleteShader(fs);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){gl.deleteProgram(prog);return false;}
      if(cache.size>16){const first=cache.keys().next().value;gl.deleteProgram(cache.get(first));cache.delete(first);}
      cache.set(expr,prog);
    }
    const {left,right,top,bottom}=shadeBounds(f,radius);
    const lo=parseRgb(low),hi=parseRgb(high);
    gl.viewport(0,0,pw,ph);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform2f(gl.getUniformLocation(prog,"uRes"),pw,ph);
    gl.uniform2f(gl.getUniformLocation(prog,"uCenter"),cx,cy);
    gl.uniform2f(gl.getUniformLocation(prog,"uSize"),w,h);
    gl.uniform4f(gl.getUniformLocation(prog,"uBounds"),left,right,bottom,top);
    gl.uniform1f(gl.getUniformLocation(prog,"uUnit"),u);
    gl.uniform1f(gl.getUniformLocation(prog,"uTime"),time);
    gl.uniform1f(gl.getUniformLocation(prog,"uAlpha"),Math.min(1,opacity));
    gl.uniform3f(gl.getUniformLocation(prog,"uLow"),lo[0],lo[1],lo[2]);
    gl.uniform3f(gl.getUniformLocation(prog,"uHigh"),hi[0],hi[1],hi[2]);
    gl.drawArrays(gl.TRIANGLES,0,3);
    ctx.drawImage(canvas,0,0,w,h);
    return true;
  }
  /** @param {CanvasRenderingContext2D} ctx @param {GridFrame} f
   * @param {{radius:number,low:string,high:string,opacity:number,sample:(x:number,y:number)=>number,source?:string,time?:number}} layer */
  function shade(ctx,f,{radius,low,high,opacity,sample,source,time}){
    const {cx,cy,u,w,h}=f;
    if(!(opacity>0&&u>0&&w>0&&h>0))return;
    const {left,right,top,bottom}=shadeBounds(f,radius);
    // Adjacent cells share a snapped physical edge. Subpixel cells with no coverage need no sample.
    /** @param {number} center @param {number} length @param {number} pixels
     * @param {number} first @param {number} last */
    function spans(center,length,pixels,first,last){
      const scale=pixels/length,visible=[];
      /** @param {number} offset */
      const snap=offset=>Math.max(0,Math.min(pixels,Math.round((length/2+offset*u)*scale)));
      let start=snap(first-center-.5);
      for(let i=first;i<=last&&start<pixels;i++){
        const end=snap(i-center+.5);
        if(end>start)visible.push({index:i,start:start/scale,size:(end-start)/scale});
        start=end;
      }
      return visible;
    }
    const columns=spans(cx,w,ctx.canvas.width,left,right),rows=spans(-cy,h,ctx.canvas.height,-top,-bottom);
    if(!columns.length||!rows.length)return;
    if(source&&columns.length*rows.length>=1024&&shadeGPU(ctx,f,{radius,low,high,opacity,source,time}))return;
    const palette=colors(low,high),{globalAlpha,fillStyle}=ctx;
    ctx.globalAlpha=Math.min(1,opacity);
    try{
      for(const row of rows)for(const col of columns){
        const value=sample(col.index,0-row.index);
        if(!Number.isFinite(value))continue;
        ctx.fillStyle=palette[Math.max(0,Math.min(256,Math.round(value*256)))];
        ctx.fillRect(col.start,row.start,col.size,row.size);
      }
    }finally{
      ctx.fillStyle=fillStyle;
      ctx.globalAlpha=globalAlpha;
    }
  }
  /** @param {CanvasRenderingContext2D} ctx @param {GridStyle|undefined} style
   * @param {GridFrame} f */
  function ink(ctx,style,{w,h},second=false){
    const main=style?.primary??"#62dfc1",other=style?.secondary??"#86b7ff";
    if(!style?.gradient)return second?other:main;
    const fade=ctx.createLinearGradient(w*.25,0,w*.75,h);
    fade.addColorStop(0,second?other:main);
    fade.addColorStop(1,second?main:other);
    return fade;
  }
  // Normalized outlines stay fixed to world coordinates. No per-cell transforms
  // or offscreen blurs, so a shared gradient spans the complete painting.
  const marks=Array.from({length:32},(_,i)=>{
    let state=31+i;
    const jitter=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>8)/16777216;
    const angle=-.82+i*.026;
    const c=Math.cos(angle),s=Math.sin(angle);
    /** @type {number[]} */
    const brush=[];
    /** @type {number[]} */
    const blot=[];
    /** @type {number[]} */
    const grain=[];
    /** @param {number[]} points @param {number} a @param {number} b */
    const add=(points,a,b)=>points.push(c*a-s*b,s*a+c*b);
    for(const sign of [-1,1]){
      add(brush,-sign*.24,-sign*.56);
      for(let j=0;j<=12;j++)add(brush,sign*(.71+.16*jitter()-(j%2)*.13),sign*(j/12-.5));
    }
    for(let j=0;j<4;j++){
      const t=-.41+j*.23+jitter()*.07;
      add(grain,-.76+jitter()*.36,t);add(grain,.56+jitter()*.23,t-.02);
      add(grain,-.11+jitter()*.15,t+.026+jitter()*.035);
    }
    for(let j=0;j<32;j++){
      const phi=j*Math.PI/16;
      const rho=.85+.085*Math.sin(3*phi+i)+.14*(jitter()-.5);
      blot.push(rho*Math.cos(phi),rho*Math.sin(phi));
    }
    const coarse=blot.filter((_,n)=>n%8<2);
    return {brush,grain,blot,coarse,dx:Math.cos(i*Math.PI/16),dy:Math.sin(i*Math.PI/16)};
  });
  /** @param {CanvasRenderingContext2D} ctx @param {number[]} points
   * @param {number} x @param {number} y @param {number} r */
  function polygon(ctx,points,x,y,r,start=0,end=points.length){
    ctx.moveTo(x+r*points[start],y+r*points[start+1]);
    for(let i=start+2;i<end;i+=2)ctx.lineTo(x+r*points[i],y+r*points[i+1]);
    ctx.closePath();
  }
  /** @param {CanvasRenderingContext2D} ctx @param {GridStyle|undefined} style
   * @param {number} x @param {number} y @param {number} side */
  function tile(ctx,style,x,y,side,gx=0,gy=0){
    const shape=style?.shape??"square";
    const rim=style?.edge==="rim"&&side>=6,soft=style?.edge==="soft"&&side>=8;
    const width=rim?Math.min(2.5,Math.max(.8,side*.045)):soft?side*.12:0;
    const r=side/2-width;
    if(side<4||shape==="square"&&!width){
      if(style&&!style.visible){
        const d=Math.min(3,window.devicePixelRatio||1);
        const left=Math.round((x-r)*d),top=Math.round((y-r)*d);
        ctx.fillRect(left/d,top/d,(Math.round((x+r)*d)-left)/d,(Math.round((y+r)*d)-top)/d);
      }else ctx.fillRect(x-r,y-r,side,side);
      return;
    }
    const seed=Math.imul(gx,73856093)^Math.imul(gy,19349663);
    const index=Math.imul(seed^(seed>>>16),73244475)>>>27;
    const variant=marks[index];
    ctx.beginPath();
    if(shape==="square")ctx.rect(x-r,y-r,r*2,r*2);
    else if(shape==="round")ctx.roundRect(x-r,y-r,r*2,r*2,r*.53);
    else if(shape==="circle"||(shape==="ink"&&side<9))ctx.arc(x,y,r,0,Math.PI*2);
    else if(shape==="ink"){
      const alpha=ctx.globalAlpha;
      ctx.globalAlpha=alpha*.25;
      if(side<16){
        ctx.arc(x,y,r*.95,0,Math.PI*2);
        ctx.fill();ctx.beginPath();
        ctx.globalAlpha=alpha;
        polygon(ctx,variant.coarse,x,y,r*.83);
      }else{
        polygon(ctx,variant.blot,x,y,r);
        ctx.fill();ctx.beginPath();
        ctx.globalAlpha=alpha*.53;
        polygon(ctx,marks[(index+7)&31].blot,x,y,r*.88);
        ctx.fill();ctx.beginPath();
        ctx.globalAlpha=alpha;
        polygon(ctx,variant.blot,x,y,r*.74);
        const a=x+variant.dx*r*.9,b=y+variant.dy*r*.9;
        ctx.moveTo(a+r*.064,b);ctx.arc(a,b,r*.064,0,Math.PI*2);
        if(side>=30&&!width){
          const p=x-variant.dy*r*.8,q=y+variant.dx*r*.8;
          ctx.moveTo(p+r*.047,q);ctx.arc(p,q,r*.047,0,Math.PI*2);
          ctx.moveTo(p+r*.12,q+r*.09);ctx.arc(p+r*.09,q+r*.09,r*.03,0,Math.PI*2);
        }
      }
    }else if(shape==="brush"){
      if(side>=13)polygon(ctx,variant.brush,x,y,r);
      else{
        const skew=r*(.2+index*.012);
        ctx.moveTo(x-r,y+skew-r*.48);ctx.lineTo(x+r,y-skew-r*.48);
        ctx.lineTo(x+r,y-skew+r*.48);ctx.lineTo(x-r,y+skew+r*.48);ctx.closePath();
      }
    }else if(shape==="dash"){
      const dir=marks[(gx+2*gy+(index&3))&31],a=dir.dx*r,b=dir.dy*r;
      ctx.moveTo(x-.86*a-.38*b,y-.86*b+.38*a);
      ctx.bezierCurveTo(x-.57*a+.64*b,y-.57*b-.64*a,x+.37*a+.96*b,y+.37*b-.96*a,x+.81*a+.31*b,y+.81*b-.31*a);
      ctx.bezierCurveTo(x+1.03*a,y+1.03*b,x+.73*a-.35*b,y+.73*b+.35*a,x+.43*a-.12*b,y+.43*b+.12*a);
      ctx.quadraticCurveTo(x-.18*a+.31*b,y-.18*b-.31*a,x-.86*a-.38*b,y-.86*b+.38*a);
      ctx.closePath();
    }else{
      ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();
    }
    if(width){
      ctx.save();
      ctx.lineJoin="round";
      ctx.strokeStyle=style?.edgeColor??ctx.fillStyle;
      if(soft){
        const alpha=ctx.globalAlpha,layers=Math.min(10,Math.max(2,Math.ceil(width)));
        for(let i=layers;i>0;i--){
          ctx.lineWidth=2*width*i/layers;
          ctx.globalAlpha=alpha/(i+1);
          ctx.stroke();
        }
      }else{
        ctx.lineWidth=2*width;ctx.stroke();
      }
      ctx.restore();
    }
    if(shape==="brush"&&side>=16){
      for(let i=0;i<variant.grain.length;i+=6)polygon(ctx,variant.grain,x,y,r,i,i+6);
      ctx.fill("evenodd");
    }else ctx.fill();
  }
  /** @param {number[][]} cells */
  function extent(cells){
    let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
    for(const [x,y] of cells){
      left=Math.min(left,x);right=Math.max(right,x);
      bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    return cells.length?{left,right,top,bottom}:{left:0,right:0,top:0,bottom:0};
  }
  /** @param {number[][][]} original @param {number} limit @param {boolean} locked */
  function draft(original,limit,locked=false){
    let index=locked?1:0;
    /** @type {number[][]} */
    let picked=[];
    /** @type {number[][]} */
    let stamp=[];
    let boards=original;
    const cells=()=>boards[index];
    const snapshot=()=>({boards,index,picked});
    /** @type {ReturnType<typeof snapshot>[]} */
    const undo=[];
    /** @type {ReturnType<typeof snapshot>[]} */
    const redo=[];
    /** @param {boolean} forward */
    function restore(forward){
      const next=(forward?redo:undo).pop();
      if(!next)return;
      (forward?undo:redo).push(snapshot());
      ({boards,index,picked}=next);
    }
    /** @param {number} n */
    function choose(n){
      if(!boards[n]||locked&&n===0||index===n)return;
      index=n;picked=[];
    }
    /** @param {number[]} a @param {number[]} b */
    function select([x,y],[u,v]){
      picked=cells().filter(([i,j])=>i>=Math.min(x,u)&&i<=Math.max(x,u)&&j>=Math.min(y,v)&&j<=Math.max(y,v));
    }
    /** @param {number[][]} remove @param {number[][]} add @param {boolean} mark */
    function commit(remove,add,mark=true){
      const old=new Set(remove),other=cells().filter(p=>!old.has(p));
      const occupied=new Set(other.map(String));
      for(const p of add){
        if(!p.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=limit))return "range";
        if(occupied.has(String(p)))return "overlap";
        occupied.add(String(p));
      }
      if(!remove.length&&!add.length)return "";
      undo.push(snapshot());
      let size=0;
      for(let j=undo.length-1;j>=0;j--){
        size+=undo[j].boards[undo[j].index].length;
        if(j<undo.length-1&&(size>262144||undo.length-j>64)){undo.splice(0,j+1);break;}
      }
      redo.length=0;
      boards=boards.slice();
      boards[index]=other.concat(add);
      picked=mark?add:[];
      return "";
    }
    /** @param {number} x @param {number} y */
    function toggle(x,y){
      const p=cells().find(([a,b])=>x===a&&y===b);
      return p?commit([p],[],false):commit([],[[x,y]],false);
    }
    /** @param {string} op @param {number} dx @param {number} dy */
    const place=(op,dx,dy)=>(op==="paste"?stamp:picked).map(([x,y])=>[x+dx,y+dy]);
    /** @param {string} op */
    function transform(op,dx=0,dy=0){
      const {left,right,top,bottom}=extent(picked);
      if(["copy","turn","flip"].includes(op)&&(!Number.isSafeInteger(right-left)||!Number.isSafeInteger(top-bottom)))return "range";
      if(op==="copy"){
        if(picked.length)stamp=picked.map(([x,y])=>[x-left,y-top]);
        return "";
      }
      if(op==="paste")return commit([],place(op,dx,dy));
      if(op==="delete")return commit(picked,[]);
      if(op==="move")return !dx&&!dy?"":commit(picked,place(op,dx,dy));
      return commit(picked,picked.map(([x,y])=>{
        if(op==="turn")return [left+(y-bottom),top-(x-left)];
        return [left+(right-x),y];
      }));
    }
    return {cells,choose,select,restore,toggle,transform,place,
      all(){picked=cells();},clear(){picked=[];},
      get boards(){return boards;},get index(){return index;},get picked(){return picked;},
      get copied(){return stamp.length;},get changed(){return boards!==original;},
      get canUndo(){return !!undo.length;},get canRedo(){return !!redo.length;}};
  }
  /**
   * @param {{boards:number[][][],locked?:boolean,marker?:boolean,limit:number,
   * apply:(boards:number[][][])=>boolean}} source
   * @param {(zh:string,en:string)=>string} t
   */
  function compose(source,t){
    const {boards,limit,locked=false}=source,paired=boards.length===2;
    const edit=draft(boards,limit,locked);
    const dialog=document.createElement("dialog");
    dialog.id="grid-editor";
    dialog.setAttribute("aria-labelledby","grid-title");
    /** @param {string} id @param {string} zh @param {string} en */
    const tool=(id,zh,en)=>`<button type="button" id="grid-${id}">${t(zh,en)}</button>`;
    dialog.innerHTML=`<div class="grid-line">
      <strong id="grid-title">${t("构型编辑","Pattern editor")}</strong>
      ${paired?tool("a","A 盘","A")+tool("b","B 盘","B"):""}
      <span class="grid-space"></span>
      ${tool("cancel","取消","Cancel")}${tool("apply","应用为初态","Apply as start")}</div>
      <div class="grid-line grid-palette">
        ${tool("pen","点格","Draw")}${tool("select","框选","Select")}${tool("all","全选","All")}
        ${tool("move","移动","Move")}${tool("turn","旋转 90°","Rotate 90°")}${tool("flip","镜像","Mirror")}
        ${tool("copy","复制","Copy")}${tool("paste","粘贴","Paste")}${tool("delete","删除","Delete")}
        <span class="grid-space"></span>${tool("undo","撤销","Undo")}${tool("redo","重做","Redo")}</div>
      <div class="grid-paper"><canvas tabindex="0" aria-label="${t("构型草稿","Draft grid")}"></canvas></div>
      <div class="grid-line grid-info"><output></output><span role="status"></span>
        ${tool("out","−","−")}${tool("fit","全景","Fit")}${tool("in","+","+")}</div>`;
    document.body.append(dialog);
    /** @param {string} id */
    const btn=id=>/** @type {HTMLButtonElement} */(dialog.querySelector("#grid-"+id));
    const canvas=/** @type {HTMLCanvasElement} */(dialog.querySelector("canvas"));
    const ctx=/** @type {CanvasRenderingContext2D} */(canvas.getContext("2d"));
    const info=/** @type {HTMLElement} */(dialog.querySelector("output"));
    const hint=/** @type {HTMLElement} */(dialog.querySelector("[role=status]"));
    const modes=["pen","select","move","paste"];
    let mode="pen",cx=0,cy=0,u=32;
    const frame=()=>({cx,cy,u,w:canvas.clientWidth,h:canvas.clientHeight});
    const messages=new Map([
      ["pen",t("点格切换，拖动画布","Click to toggle · Drag to pan")],
      ["select",t("拖动选择一组格子","Drag around a pattern")],
      ["move",t("拖动或按方向键移动选区","Drag or use arrow keys to move")],
      ["paste",t("点选粘贴位置的左上角","Click the top left of the copy")],
      ["overlap",t("与已有格子重叠，请另选位置","Occupied cells overlap. Choose another spot.")],
      ["range",t("超出坐标范围","Outside the coordinate range")]
    ]);
    /** @type {number[][]} */
    let preview=[];
    function draw(){
      if(!canvas.clientWidth||!canvas.clientHeight)return;
      const style=/** @type {Window & {occGrid?:GridStyle}} */(window).occGrid;
      const {X,Y,side}=grid(ctx,frame(),style);
      if(paired){
        ctx.strokeStyle="#66788c";
        for(const [x,y] of edit.boards[1-edit.index])ctx.strokeRect(X(x)-side/2,Y(y)-side/2,side,side);
      }
      const selected=new Set(edit.picked);
      const color=ink(ctx,style,frame(),!!edit.index);
      for(const p of edit.cells()){
        ctx.fillStyle=selected.has(p)?style?.accent??"#ffba74":color;
        tile(ctx,style,X(p[0]),Y(p[1]),side,p[0],p[1]);
      }
      if(selected.size){
        const {left,right,top,bottom}=extent(edit.picked);
        ctx.strokeStyle="#ffba74";ctx.lineWidth=2;
        ctx.strokeRect(X(left)-u/2,Y(top)-u/2,(right-left+1)*u,(top-bottom+1)*u);
      }
      if(preview.length){
        ctx.lineWidth=2;ctx.strokeStyle="#ffffff";
        for(const [x,y] of preview)ctx.strokeRect(X(x)-side/2,Y(y)-side/2,side,side);
      }
      if(source.marker&&u>=7){
        ctx.fillStyle="#ff774b";ctx.beginPath();
        ctx.moveTo(X(0),Y(0)-.37*u);ctx.lineTo(X(0)+.3*u,Y(0)+.3*u);ctx.lineTo(X(0)-.3*u,Y(0)+.3*u);ctx.fill();
      }
    }
    function update(message=""){
      preview=[];
      if(!edit.picked.length&&mode==="move")mode="select";
      for(const id of modes)btn(id).setAttribute("aria-pressed",String(id===mode));
      for(const id of ["turn","flip","move","copy","delete"])btn(id).disabled=!edit.picked.length;
      if(paired){
        btn("a").setAttribute("aria-pressed",String(!edit.index));
        btn("b").setAttribute("aria-pressed",String(!!edit.index));
      }
      btn("paste").disabled=!edit.copied;
      btn("all").disabled=!edit.cells().length;
      btn("undo").disabled=!edit.canUndo;
      btn("redo").disabled=!edit.canRedo;
      btn("apply").disabled=!edit.changed;
      info.textContent=edit.cells().length+t(" 格 · 已选 "," cells · Selected ")+edit.picked.length;
      hint.textContent=messages.get(message||mode)||"";
      hint.classList.toggle("warn",!!message);
      canvas.style.cursor=mode==="move"?"move":"crosshair";
      draw();
    }
    function fit(){
      const {w,h}=frame();
      const points=paired?edit.boards.flat():edit.cells();
      const {left,right,bottom,top}=extent(source.marker?points.concat([[0,0]]):points);
      cx=left+(right-left)/2;cy=bottom+(top-bottom)/2;
      u=Math.min(42,w/(right-left+9),h/(top-bottom+9));
      draw();
    }
    /** @param {GridCamera} c */
    function change(c){
      cx=Math.max(-limit,Math.min(limit,c.x));cy=Math.max(-limit,Math.min(limit,c.y));u=c.unit;draw();
    }
    /** @param {string} action */
    function act(action){
      if(btn(action).disabled)return;
      let result="";
      if(action==="cancel"){dialog.close();return;}
      if(action==="apply"){
        if(source.apply(edit.boards))dialog.close();
        else update("range");
        return;
      }
      if(action==="a"||action==="b"){edit.choose(action==="a"?0:1);mode="pen";}
      else if(action==="undo"||action==="redo")edit.restore(action==="redo");
      else if(action==="all"){edit.all();mode="move";}
      else if(modes.includes(action)){
        mode=action;
        if(mode==="pen"||mode==="select")edit.clear();
      }
      else if(action==="fit")fit();
      else if(action==="in"||action==="out")change(zoom(frame(),action==="in"?1.5:1/1.5));
      else{
        result=edit.transform(action);
        if(action==="copy"&&!result)mode="paste";
      }
      update(result);
    }
    if(paired)btn("a").disabled=locked;
    btn("in").setAttribute("aria-label",t("放大","Zoom in"));
    btn("out").setAttribute("aria-label",t("缩小","Zoom out"));
    dialog.querySelectorAll("button").forEach(button=>button.onclick=()=>act(button.id.slice(5)));
    bind(canvas,{frame,change,selecting:()=>mode==="select"||mode==="move",
      preview(a,b){
        if(mode!=="move")return false;
        preview=edit.place(mode,b[0]-a[0],b[1]-a[1]);draw();return true;
      },
      hover(x,y){
        if(mode==="paste"){preview=edit.place(mode,x,y);draw();}
      },
      leave(){if(preview.length){preview=[];draw();}},
      region(a,b){
        if(mode==="move")update(edit.transform("move",b[0]-a[0],b[1]-a[1]));
        else{edit.select(a,b);if(edit.picked.length)mode="move";update();}
      },
      tap(x,y){
        const result=mode==="paste"?edit.transform("paste",x,y):edit.toggle(x,y);
        if(!result&&mode==="paste")mode="move";
        update(result);
      }
    });
    const arrows=new Map([["ArrowLeft",[-1,0]],["ArrowRight",[1,0]],["ArrowUp",[0,1]],["ArrowDown",[0,-1]]]);
    dialog.onkeydown=e=>{
      if(e.altKey||e.isComposing)return;
      const key=e.key.toLowerCase(),dir=arrows.get(e.key);
      if(e.ctrlKey||e.metaKey){
        const op=new Map([["a","all"],["c","copy"],["v","paste"],["z",e.shiftKey?"redo":"undo"],["y","redo"]]).get(key);
        if(op){e.preventDefault();act(op);}
      }else if(dir&&edit.picked.length){
        e.preventDefault();update(edit.transform("move",dir[0],dir[1]));
      }else if(e.key==="Delete"){e.preventDefault();act("delete");}
    };
    dialog.showModal();
    fit();update();
    const observer=new ResizeObserver(draw);
    observer.observe(canvas);
    dialog.onclose=()=>{observer.disconnect();dialog.remove();};
  }
  return {bind,cell,zoom,grid,shade,shadeGPU,shadeBounds,ink,tile,extent,draft,compose};
})();

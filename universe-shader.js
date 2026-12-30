"use strict";

const UniverseShader=(()=>{
  const palettes={
    lagoon:["#0c2233","#246788","#58c9c0","#a7d47c","#ffda8e"],
    dusk:["#0f1229","#394575","#7c6ba8","#d9857e","#ffd58f"],
    ink:["#f4efe1","#d3d6c9","#7c908c","#31494b","#142126"],
    nebula:["#080c1f","#1b336b","#38a8b8","#f3b868","#fff6db"],
    aurora:["#050a18","#0d335c","#16b59f","#7b5ce6","#ffcf86"],
    vermilion:["#f5eedc","#d7b98e","#c85a3a","#2d4c5c","#f0c766"]
  };
  /** @param {string} hex */
  function rgb(hex){
    const n=parseInt(hex.slice(1),16);
    return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
  }
  /** @param {string[]} stops @param {number} t */
  function sampleRamp(stops,t){
    const u=Math.max(0,Math.min(1,t))*4,i=Math.min(3,Math.floor(u)),f=u-i;
    const a=rgb(stops[i]),b=rgb(stops[i+1]);
    return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
  }
  const vsSrc=`#version 300 es
const vec2 P[3]=vec2[3](vec2(-1.0,-1.0),vec2(3.0,-1.0),vec2(-1.0,3.0));
void main(){gl_Position=vec4(P[gl_VertexID],0.0,1.0);}`;

  /** @param {ReturnType<typeof UniverseArena.validateRecipe>} recipe */
  function buildSimShader(recipe){
    const spec=UniverseArena.models[recipe.model].channels;
    const wrap=recipe.boundary==="torus"
      ?"ivec2 wrap(ivec2 c,ivec2 sz){return ivec2((c.x+sz.x)%sz.x,(c.y+sz.y)%sz.y);}"
      :"ivec2 wrap(ivec2 c,ivec2 sz){return clamp(c,ivec2(0),sz-ivec2(1));}";
    const fmt=n=>{const s=String(n);return /[.eE]/.test(s)?s:s+".0";};
    let core="";
    if(recipe.model==="coral"){
      core=`
  float open=1.0-v_s;
  outU=v_u+v_rate*open*0.8*v_lapU-v_rate*v_u*v_v*v_v+v_rate*v_feed*(1.0-v_u);
  outV=v_v+v_rate*open*0.4*v_lapV+v_rate*v_u*v_v*v_v-v_rate*(v_feed+v_kill)*v_v;
  outW=v_w+0.02*(v_nw-v_w);
  outS=v_s;`;
    }else if(recipe.model==="planet"){
      core=`
  float lat=(0.5-v_y)*3.14159265;
  float land=v_s>=0.45?1.0:0.0;
  float ocean=1.0-land;
  float highland=max(0.0,v_s-0.45);
  float insol=v_feed*pow(max(0.0,cos(lat)),1.15);
  float eqTemp=clamp(insol-0.24*highland-0.14*v_u,0.0,1.0);
  outV=v_v+v_rate*0.24*v_lapV+0.09*(eqTemp-v_v);
  outU=v_u+v_rate*0.28*v_lapU+0.08*ocean*v_v*(1.0-v_u)-v_kill*v_u*(1.0+1.5*highland);
  float suit=max(0.0,1.0-3.0*(v_v-0.52)*(v_v-0.52))*v_u;
  float lapW=v_nw-v_w;
  outW=land>0.5?(v_w+0.06*lapW+0.12*suit*(1.0-v_w)-0.05*v_w*(1.0-suit)):0.0;
  outS=v_s;`;
    }else if(recipe.model==="atmosphere"){
      core=`
  vec2 g=vec2(c)-vec2(v_w,v_s)*v_rate*1.6;
  ivec2 i0=ivec2(floor(g));
  vec2 f=g-vec2(i0);
  vec4 a00=texelFetch(uState,wrap(i0,sz),0);
  vec4 a10=texelFetch(uState,wrap(i0+ivec2(1,0),sz),0);
  vec4 a01=texelFetch(uState,wrap(i0+ivec2(0,1),sz),0);
  vec4 a11=texelFetch(uState,wrap(i0+ivec2(1,1),sz),0);
  vec4 adv=mix(mix(a00,a10,f.x),mix(a01,a11,f.x),f.y);
  outU=adv.r+0.12*v_lapU;
  outV=adv.g+0.08*v_lapV;
  float gradVx=0.5*(sR.g-sL.g);
  float gradVy=0.5*(sD.g-sU.g);
  float avgS=0.25*(sL.a+sR.a+sU.a+sD.a);
  outW=(1.0-v_kill)*(v_w+0.18*(v_nw-v_w))+v_feed*0.14*(-gradVy);
  outS=(1.0-v_kill)*(v_s+0.18*(avgS-v_s))+v_feed*0.14*(gradVx);`;
    }else if(recipe.model==="nebula"){
      core=`
  float speedSq=uWaveSpeedSq*(1.0-0.55*v_w);
  float nextV=(v_v+4.0*speedSq*v_lapU)*(1.0-v_kill);
  outU=v_u+nextV;
  outV=nextV;
  outW=v_w;
  outS=clamp(outU*outU+outV*outV,0.0,1.0);`;
    }else{
      core=`
  outU=v_u+v_feed*v_lapU;
  outV=v_v+0.14*v_lapV;
  outW=v_w;
  outS=v_s;`;
    }
    let custom="";
    if(recipe.rules.u){
      const expr=occCoordinates.glsl(recipe.rules.u,UniverseArena.variables);
      custom+=`\n  {float v_env=v_u;float v_n=v_nu;outU=${expr};}`;
    }
    if(recipe.rules.v){
      const expr=occCoordinates.glsl(recipe.rules.v,UniverseArena.variables);
      custom+=`\n  {float v_env=v_v;float v_n=v_nv;outV=${expr};}`;
    }
    // A failed cell stays outside the channel range until the end of a GPU batch.
    const check=custom?`
  vec2 result=vec2(outU,outV);
  if(occInvalid||cur.r>1.0||any(isnan(result))||any(isinf(result))){oState=vec4(2.0);return;}`:"";
    return `#version 300 es
precision highp float;
uniform highp sampler2D uState;
uniform float uTime,uFeed,uKill,uRate,uWaveSpeedSq;
out vec4 oState;
${occCoordinates.glslHelpers}
${wrap}
void main(){
  ivec2 sz=textureSize(uState,0);
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec4 cur=texelFetch(uState,c,0);
  vec4 sL=texelFetch(uState,wrap(c+ivec2(-1,0),sz),0);
  vec4 sR=texelFetch(uState,wrap(c+ivec2(1,0),sz),0);
  vec4 sU=texelFetch(uState,wrap(c+ivec2(0,-1),sz),0);
  vec4 sD=texelFetch(uState,wrap(c+ivec2(0,1),sz),0);
  float v_x=(float(c.x)+0.5)/float(sz.x);
  float v_y=(float(c.y)+0.5)/float(sz.y);
  float v_t=uTime;
  float v_u=cur.r,v_v=cur.g,v_w=cur.b,v_s=cur.a;
  float v_wx=v_w,v_wy=v_s;
  float v_nu=0.25*(sL.r+sR.r+sU.r+sD.r);
  float v_nv=0.25*(sL.g+sR.g+sU.g+sD.g);
  float v_nw=0.25*(sL.b+sR.b+sU.b+sD.b);
  float v_lapU=v_nu-v_u,v_lapV=v_nv-v_v;
  float v_feed=uFeed,v_kill=uKill,v_rate=uRate;
  float outU=v_u,outV=v_v,outW=v_w,outS=v_s;${core}${custom}${check}
  oState=vec4(
    clamp(outU,${fmt(spec[0].min)},${fmt(spec[0].max)}),
    clamp(outV,${fmt(spec[1].min)},${fmt(spec[1].max)}),
    clamp(outW,${fmt(spec[2].min)},${fmt(spec[2].max)}),
    clamp(outS,${fmt(spec[3].min)},${fmt(spec[3].max)})
  );
}`;
  }

  /** @param {string} curveSource */
  function buildLensShader(curveSource){
    const curveExpr=occCoordinates.glsl(curveSource||"x",["x"],()=>"x");
    return `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform sampler2D uOther;
uniform vec2 uRes;
uniform float uMin,uMax,uTime;
uniform int uChannel,uLens,uDiff,uGrid;
uniform vec3 uC0,uC1,uC2,uC3,uC4;
out vec4 oColor;
${occCoordinates.glslHelpers}
float pick(vec4 s,int ch){return ch==0?s.r:ch==1?s.g:ch==2?s.b:s.a;}
float norm(float val){return clamp((val-uMin)/max(1e-6,uMax-uMin),0.0,1.0);}
float mapCurve(float x){float r=${curveExpr};return clamp(isnan(r)||isinf(r)?x:r,0.0,1.0);}
vec3 ramp(float t){
  float p=clamp(t,0.0,1.0)*4.0;
  if(p<1.0)return mix(uC0,uC1,p);
  if(p<2.0)return mix(uC1,uC2,p-1.0);
  if(p<3.0)return mix(uC2,uC3,p-2.0);
  return mix(uC3,uC4,p-3.0);
}
float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float sampleField(ivec2 c,ivec2 sz){
  ivec2 q=clamp(c,ivec2(0),sz-ivec2(1));
  float a=pick(texelFetch(uState,q,0),uChannel);
  if(uDiff==1){
    float b=pick(texelFetch(uOther,q,0),uChannel);
    return clamp(abs(a-b)/max(1e-6,uMax-uMin)*2.5,0.0,1.0);
  }
  return norm(a);
}
float sampleSmooth(vec2 uv,ivec2 sz){
  vec2 g=uv*vec2(sz)-0.5;
  ivec2 i0=ivec2(floor(g));
  vec2 f=fract(g);
  float v00=sampleField(i0,sz);
  float v10=sampleField(i0+ivec2(1,0),sz);
  float v01=sampleField(i0+ivec2(0,1),sz);
  float v11=sampleField(i0+ivec2(1,1),sz);
  return mix(mix(v00,v10,f.x),mix(v01,v11,f.x),f.y);
}
void main(){
  ivec2 sz=textureSize(uState,0);
  vec2 uv=vec2(gl_FragCoord.x/uRes.x,1.0-gl_FragCoord.y/uRes.y);
  ivec2 cell=clamp(ivec2(floor(uv*vec2(sz))),ivec2(0),sz-ivec2(1));
  float raw=uLens==0?sampleField(cell,sz):sampleSmooth(uv,sz);
  float val=mapCurve(raw);
  vec3 col=ramp(val);
  if(uLens==0){
    // Discrete teaching grid lens
    if(uGrid==1){
      vec2 f=fract(uv*vec2(sz));
      float line=min(min(f.x,1.0-f.x),min(f.y,1.0-f.y));
      float px=float(sz.x)/max(1.0,uRes.x);
      if(line<px*0.9)col=mix(col,vec3(0.12,0.22,0.3),0.55);
    }
  }else if(uLens==2){
    // Eastern ink wash & rice-paper shader lens
    vec2 stepUv=1.0/vec2(sz);
    float gx=sampleSmooth(uv+vec2(stepUv.x,0.0),sz)-sampleSmooth(uv-vec2(stepUv.x,0.0),sz);
    float gy=sampleSmooth(uv+vec2(0.0,stepUv.y),sz)-sampleSmooth(uv-vec2(0.0,stepUv.y),sz);
    float edge=clamp(length(vec2(gx,gy))*4.5,0.0,1.0);
    float grain=(hash2(floor(gl_FragCoord.xy*0.75))-0.5)*0.055+sin(gl_FragCoord.y*0.22)*0.015;
    vec3 paper=vec3(0.955,0.935,0.885)+vec3(grain);
    vec3 ink=vec3(0.09,0.145,0.175);
    vec3 wash=mix(vec3(0.56,0.67,0.65),vec3(0.24,0.36,0.38),val);
    float contour=smoothstep(0.18,0.75,edge);
    col=mix(paper,wash,smoothstep(0.08,0.88,val)*0.78);
    col=mix(col,ink,contour*0.72+smoothstep(0.76,0.98,val)*0.45);
    if(uDiff==1)col=mix(paper,vec3(0.76,0.28,0.18),smoothstep(0.05,0.9,val));
  }else if(uLens==3){
    // Illuminated 3D relief & nebula glow shader lens
    vec2 stepUv=1.0/vec2(sz);
    float gx=sampleSmooth(uv+vec2(stepUv.x,0.0),sz)-sampleSmooth(uv-vec2(stepUv.x,0.0),sz);
    float gy=sampleSmooth(uv+vec2(0.0,stepUv.y),sz)-sampleSmooth(uv-vec2(0.0,stepUv.y),sz);
    vec3 N=normalize(vec3(-gx*9.5,-gy*9.5,1.0));
    vec3 L=normalize(vec3(-0.55,-0.45,0.72));
    vec3 V=vec3(0.0,0.0,1.0);
    float diffLight=max(0.0,dot(N,L));
    float spec=pow(max(0.0,dot(N,normalize(L+V))),24.0);
    float bands=abs(fract(val*10.0)-0.5);
    float iso=1.0-smoothstep(0.0,0.06,bands);
    col=col*(0.42+0.78*diffLight)+vec3(0.98,0.93,0.82)*spec*0.42;
    col=mix(col,vec3(0.95,0.98,1.0),iso*0.18);
    col+=col*pow(val,3.0)*0.32;
  }else if(uLens==4){
    // Nebula Aurora: domain-warped ribbons, dual-layer bloom, and deep-space starfield
    vec2 stepUv=1.0/vec2(sz);
    float gx=sampleSmooth(uv+vec2(stepUv.x,0.0),sz)-sampleSmooth(uv-vec2(stepUv.x,0.0),sz);
    float gy=sampleSmooth(uv+vec2(0.0,stepUv.y),sz)-sampleSmooth(uv-vec2(0.0,stepUv.y),sz);
    vec2 tang=vec2(-gy,gx);
    float vWarp=sampleSmooth(clamp(uv+tang*0.85,0.0,1.0),sz);
    float bloom=(sampleSmooth(uv+vec2(stepUv.x*2.0,0.0),sz)+sampleSmooth(uv-vec2(stepUv.x*2.0,0.0),sz)
      +sampleSmooth(uv+vec2(0.0,stepUv.y*2.0),sz)+sampleSmooth(uv-vec2(0.0,stepUv.y*2.0),sz))*0.25;
    float gradMag=clamp(length(vec2(gx,gy))*6.5,0.0,1.0);
    float ribbon=pow(abs(sin((val*6.28318+vWarp*4.2)*1.5)),6.0);
    vec3 voidBg=vec3(0.018,0.032,0.072);
    vec3 glowA=mix(vec3(0.06,0.72,0.68),vec3(0.54,0.34,0.96),clamp(vWarp*1.2,0.0,1.0));
    vec3 glowB=mix(col,vec3(1.0,0.84,0.52),pow(val,2.2));
    col=mix(voidBg,glowB,smoothstep(0.04,0.92,val));
    col+=glowA*(ribbon*0.42+gradMag*0.48+bloom*0.28);
    col+=vec3(0.95,0.98,1.0)*pow(val,4.2)*0.55;
    float star=step(0.9965,hash2(floor(gl_FragCoord.xy*0.5)));
    col+=vec3(0.85,0.92,1.0)*star*(1.0-smoothstep(0.2,0.7,val))*0.7;
  }else if(uLens==5){
    // Copperplate Engraving & Ukiyo-e Woodblock: gradient-aligned cross-hatching on warm parchment
    vec2 stepUv=1.0/vec2(sz);
    float gx=sampleSmooth(uv+vec2(stepUv.x,0.0),sz)-sampleSmooth(uv-vec2(stepUv.x,0.0),sz);
    float gy=sampleSmooth(uv+vec2(0.0,stepUv.y),sz)-sampleSmooth(uv-vec2(0.0,stepUv.y),sz);
    float ang=atan(gy,gx);
    float ca=cos(ang),sa=sin(ang);
    vec2 p=gl_FragCoord.xy*0.58;
    vec2 rot=vec2(ca*p.x-sa*p.y,sa*p.x+ca*p.y);
    float h1=smoothstep(0.18,0.46,abs(fract(rot.y*0.26)-0.5));
    float h2=smoothstep(0.18,0.46,abs(fract((rot.x+rot.y)*0.22)-0.5));
    float paperNoise=(hash2(floor(gl_FragCoord.xy*0.8))-0.5)*0.045;
    vec3 parchment=vec3(0.952,0.926,0.862)+vec3(paperNoise);
    vec3 indigo=vec3(0.11,0.18,0.24);
    vec3 vermilion=vec3(0.76,0.28,0.19);
    float tone=1.0-val;
    float hatch=1.0;
    if(tone<0.78)hatch=min(hatch,mix(0.35,1.0,h1));
    if(tone<0.46)hatch=min(hatch,mix(0.2,1.0,h2));
    float contour=smoothstep(0.14,0.6,length(vec2(gx,gy))*5.0);
    vec3 tint=mix(parchment,mix(vec3(0.83,0.74,0.58),vermilion,smoothstep(0.55,0.95,val)),smoothstep(0.12,0.9,val)*0.55);
    col=mix(indigo,tint,hatch);
    col=mix(col,indigo,contour*0.78);
    if(uDiff==1)col=mix(parchment,vermilion,smoothstep(0.05,0.85,val)*(1.2-0.5*hatch));
  }
  oColor=vec4(clamp(col,0.0,1.0),1.0);
}`;
  }

  /** WebGL2 sampler3D volumetric raymarching fragment shader supporting all 6 orthogonal lenses.
   * @param {string} curveSource */
  function buildVoxelShader(curveSource){
    const curveExpr=occCoordinates.glsl(curveSource||"x",["x"],()=>"x");
    return `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D uVol;
uniform vec2 uRes;
uniform float uYaw,uPitch,uSlice,uDim;
uniform int uLens,uGrid;
uniform vec3 uC0,uC1,uC2,uC3,uC4;
out vec4 oColor;
${occCoordinates.glslHelpers}
float mapCurve(float x){float r=${curveExpr};return clamp(isnan(r)||isinf(r)?x:r,0.0,1.0);}
vec3 ramp(float t){
  float p=clamp(t,0.0,1.0)*4.0;
  if(p<1.0)return mix(uC0,uC1,p);
  if(p<2.0)return mix(uC1,uC2,p-1.0);
  if(p<3.0)return mix(uC2,uC3,p-2.0);
  return mix(uC3,uC4,p-3.0);
}
float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 intersectBox(vec3 ro,vec3 rd,vec3 bmin,vec3 bmax){
  vec3 inv=1.0/rd;
  vec3 t0=(bmin-ro)*inv,t1=(bmax-ro)*inv;
  vec3 lo=min(t0,t1),hi=max(t0,t1);
  return vec2(max(max(lo.x,lo.y),lo.z),min(min(hi.x,hi.y),hi.z));
}
float sampleV(vec3 uvw){return mapCurve(texture(uVol,uvw).r);}
void main(){
  vec2 uv=vec2(gl_FragCoord.x/uRes.x,1.0-gl_FragCoord.y/uRes.y);
  if(uLens==0){
    // Exact Z-slice teaching grid lens
    vec3 uvw=vec3(uv.x,uv.y,clamp((uSlice+0.5)/uDim,0.0,1.0));
    float val=sampleV(uvw);
    vec3 col=ramp(val);
    if(uGrid==1){
      vec2 f=fract(uv*uDim);
      float line=min(min(f.x,1.0-f.x),min(f.y,1.0-f.y));
      float px=uDim/max(1.0,uRes.x);
      if(line<px*0.95)col=mix(col,vec3(0.12,0.22,0.3),0.55);
    }
    oColor=vec4(clamp(col,0.0,1.0),1.0);
    return;
  }
  bool isPaper=uLens==2||uLens==5;
  vec3 bg=isPaper?vec3(0.953,0.928,0.872):uLens==4?vec3(0.018,0.032,0.072):vec3(0.028,0.068,0.112);
  if(uLens==4){
    float star=step(0.9965,hash2(floor(gl_FragCoord.xy*0.5)));
    bg+=vec3(0.82,0.9,1.0)*star*0.65;
  }
  vec2 ndc=(gl_FragCoord.xy/uRes)*2.0-1.0;
  float cy=cos(uYaw),sy=sin(uYaw),cp=cos(uPitch),sp=sin(uPitch);
  vec3 camPos=vec3(sy*cp,sp,cy*cp)*2.25;
  vec3 fwd=normalize(-camPos);
  vec3 right=normalize(cross(fwd,vec3(0.0,1.0,0.0)));
  vec3 up=cross(right,fwd);
  vec3 rd=normalize(fwd*1.55+right*ndc.x+up*ndc.y);
  float zCut=-0.5+(uSlice+1.0)/uDim;
  vec2 hit=intersectBox(camPos,rd,vec3(-0.5),vec3(0.5,0.5,min(0.5,zCut)));
  if(hit.x>hit.y||hit.y<0.0){oColor=vec4(bg,1.0);return;}
  float tStart=max(0.0,hit.x),tEnd=hit.y;
  const int STEPS=64;
  float dt=(tEnd-tStart)/float(STEPS);
  vec3 accum=vec3(0.0);
  float alpha=0.0;
  float eps=1.0/uDim;
  vec3 L=normalize(vec3(-0.55,0.65,0.72));
  for(int i=0;i<STEPS;i++){
    if(alpha>0.97)break;
    float t=tStart+(float(i)+0.5)*dt;
    vec3 p=camPos+rd*t;
    vec3 uvw=p+0.5;
    float d=sampleV(uvw);
    if(d<0.04)continue;
    float dens=pow(d,uLens==3?1.5:1.25)*dt*(uLens==3?5.2:3.6);
    vec3 c=ramp(d);
    if(uLens==3){
      vec3 g=vec3(
        sampleV(uvw+vec3(eps,0.0,0.0))-sampleV(uvw-vec3(eps,0.0,0.0)),
        sampleV(uvw+vec3(0.0,eps,0.0))-sampleV(uvw-vec3(0.0,eps,0.0)),
        sampleV(uvw+vec3(0.0,0.0,eps))-sampleV(uvw-vec3(0.0,0.0,eps))
      );
      vec3 N=length(g)>1e-4?normalize(-g):vec3(0.0,0.0,1.0);
      float diff=max(0.0,dot(N,L));
      float spec=pow(max(0.0,dot(N,normalize(L-rd))),22.0);
      c=c*(0.35+0.82*diff)+vec3(0.98,0.93,0.82)*spec*0.42;
    }else if(uLens==4){
      c=mix(vec3(0.08,0.78,0.74),vec3(0.58,0.36,0.98),d)+vec3(1.0,0.84,0.52)*pow(d,2.4);
      dens*=1.15;
    }else if(uLens==2){
      c=mix(vec3(0.45,0.56,0.55),vec3(0.09,0.145,0.175),d);
    }else if(uLens==5){
      float hatch=smoothstep(0.2,0.5,abs(fract((gl_FragCoord.x+gl_FragCoord.y)*0.16)-0.5));
      vec3 ink=d>0.58?vec3(0.74,0.27,0.18):vec3(0.14,0.22,0.28);
      c=mix(ink,vec3(0.88,0.82,0.71),hatch*0.45);
    }
    float a=clamp(dens,0.0,0.85);
    accum+=(1.0-alpha)*c*a;
    alpha+=(1.0-alpha)*a;
  }
  vec3 outCol=accum+(1.0-alpha)*bg;
  oColor=vec4(clamp(outCol,0.0,1.0),1.0);
}`;
  }

  /** Build a read-only WebGL2 Post-FX shader pass (Bloom glow, paper fibers, vignette).
   * Strictly isolated from simulation Float32 textures (zero state mutation). */
  function buildPostFxShader(){
    return `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uRes;
uniform float uFx;
uniform int uLens;
out vec4 oColor;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec3 base=texture(uScene,uv).rgb;
  vec2 px=vec2(4.0)/max(vec2(1.0),uRes);
  bool isPaper=uLens==2||uLens==5;
  if(isPaper){
    float fiber=(h2(floor(gl_FragCoord.xy*0.65))-0.5)*0.042+sin(gl_FragCoord.x*0.09+gl_FragCoord.y*0.04)*0.012;
    vec2 q=uv*2.0-1.0;
    float vig=1.0-dot(q,q)*0.11;
    vec3 outCol=(base+vec3(fiber))*mix(1.0,vig,uFx);
    oColor=vec4(clamp(outCol,0.0,1.0),1.0);
    return;
  }
  // Dual-ring radial bloom on bright regions for aurora/relief/field
  vec3 bloom=vec3(0.0);
  const vec2 DIRS[8]=vec2[8](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1),vec2(0.7,0.7),vec2(-0.7,0.7),vec2(0.7,-0.7),vec2(-0.7,-0.7));
  for(int i=0;i<8;i++){
    vec3 c1=texture(uScene,clamp(uv+DIRS[i]*px,0.0,1.0)).rgb;
    vec3 c2=texture(uScene,clamp(uv+DIRS[i]*px*2.8,0.0,1.0)).rgb;
    float l1=max(0.0,dot(c1,vec3(0.299,0.587,0.114))-0.32);
    float l2=max(0.0,dot(c2,vec3(0.299,0.587,0.114))-0.36);
    bloom+=c1*l1*0.11+c2*l2*0.08;
  }
  vec2 q=uv*2.0-1.0;
  float vig=1.0-smoothstep(0.55,1.45,length(q))*0.28;
  vec3 outCol=(base+bloom*(uLens==4?1.75:0.95)*uFx)*mix(1.0,vig,uFx);
  oColor=vec4(clamp(outCol,0.0,1.0),1.0);
}`;
  }

  /** Adaptive frame-budget pacing for low-end GPUs & classroom laptops (presentation cadence only; zero math drift).
   * @param {number} frameMs @param {number} currentBatch @param {boolean} isGPU */
  function stepBudget(frameMs,currentBatch,isGPU){
    const ms=Number.isFinite(frameMs)&&frameMs>=0?frameMs:16;
    if(!isGPU){
      return {batch:1,delayMs:ms>55?Math.min(80,Math.round(ms-30)):0,bypassFx:ms>42};
    }
    let batch=Math.max(1,Math.min(4,Math.round(currentBatch||4)));
    if(ms>42)batch=batch>2?2:1;
    else if(ms<16&&batch<4)batch=batch<2?2:4;
    return {batch,delayMs:ms>85?Math.min(60,Math.round(ms-50)):0,bypassFx:ms>42};
  }

  /** @param {HTMLCanvasElement} canvas */
  function create(canvas,cpuOnly=false){
    let gl=canvas.getContext("webgl2",{antialias:false,preserveDrawingBuffer:true});
    const extFloat=gl?gl.getExtension("EXT_color_buffer_float"):null;
    const gpuAvailable=Boolean(gl&&extFloat&&!cpuOnly);
    const caps={
      webgl2:Boolean(gl),
      floatFBO:Boolean(extFloat),
      maxTex:gl?Number(gl.getParameter(gl.MAX_TEXTURE_SIZE))||0:0,
      max3D:gl?Number(gl.getParameter(gl.MAX_3D_TEXTURE_SIZE))||0:0
    };
    if(gl&&!gpuAvailable){
      // A canvas bound to WebGL cannot later acquire a 2D context. Swap before input handlers attach.
      const surface=canvas.cloneNode(false);
      canvas.replaceWith(surface);
      canvas=surface;gl=null;
    }
    let simProg=null,simKey="",lensProg=null,lensKey="",voxProg=null,voxKey="",fxProg=null;
    let size=0,src=null,dst=null,otherTex=null,volTex=null,volDim=0;
    let checkedPixels=null;
    let fxFbo=null,fxTex=null,fxW=0,fxH=0;
    function ensureFxTarget(w,h){
      if(fxFbo&&fxW===w&&fxH===h)return;
      if(fxFbo)gl.deleteFramebuffer(fxFbo);
      if(fxTex)gl.deleteTexture(fxTex);
      fxTex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,fxTex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      fxFbo=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fxFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,fxTex,0);
      fxW=w;fxH=h;
    }

    function compileShader(type,srcCode){
      const sh=gl.createShader(type);
      gl.shaderSource(sh,srcCode);
      gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){
        const err=gl.getShaderInfoLog(sh)||"Shader compile error";
        gl.deleteShader(sh);
        throw new Error(err);
      }
      return sh;
    }
    function linkProgram(vs,fs){
      const p=gl.createProgram();
      const s1=compileShader(gl.VERTEX_SHADER,vs);
      const s2=compileShader(gl.FRAGMENT_SHADER,fs);
      gl.attachShader(p,s1);gl.attachShader(p,s2);
      gl.linkProgram(p);
      gl.deleteShader(s1);gl.deleteShader(s2);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
        const err=gl.getProgramInfoLog(p)||"Program link error";
        gl.deleteProgram(p);
        throw new Error(err);
      }
      return p;
    }
    function makeFieldTexture(N){
      const tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,N,N,0,gl.RGBA,gl.FLOAT,null);
      return tex;
    }
    function makeTarget(N){
      const tex=makeFieldTexture(N);
      const fbo=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error("FBO incomplete");
      return {tex,fbo};
    }
    function ensureTargets(N){
      if(!gpuAvailable||size===N)return;
      for(const t of [src,dst])if(t){gl.deleteFramebuffer(t.fbo);gl.deleteTexture(t.tex);}
      if(otherTex)gl.deleteTexture(otherTex);
      src=makeTarget(N);dst=makeTarget(N);
      otherTex=makeFieldTexture(N);
      size=N;
    }
    function upload(state,otherState=null){
      if(!gpuAvailable)return;
      checkedPixels=null;
      ensureTargets(state.size);
      gl.bindTexture(gl.TEXTURE_2D,src.tex);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,size,size,gl.RGBA,gl.FLOAT,UniverseArena.packRGBA(state));
      if(otherState){
        gl.bindTexture(gl.TEXTURE_2D,otherTex);
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,size,size,gl.RGBA,gl.FLOAT,UniverseArena.packRGBA(otherState));
      }
    }
    function ensureSim(recipe){
      const key=JSON.stringify([recipe.model,recipe.boundary,recipe.rules]);
      if(simProg&&simKey===key)return;
      const next=linkProgram(vsSrc,buildSimShader(recipe));
      if(simProg)gl.deleteProgram(simProg);
      simProg=next;
      simKey=key;
    }
    function stepGPU(steps,recipe,startTick){
      if(!gpuAvailable)throw new Error("WebGL2 unavailable");
      checkedPixels=null;
      ensureTargets(recipe.size);
      ensureSim(recipe);
      gl.viewport(0,0,size,size);
      gl.useProgram(simProg);
      gl.uniform1i(gl.getUniformLocation(simProg,"uState"),0);
      gl.uniform1f(gl.getUniformLocation(simProg,"uFeed"),recipe.params.feed);
      gl.uniform1f(gl.getUniformLocation(simProg,"uKill"),recipe.params.kill);
      gl.uniform1f(gl.getUniformLocation(simProg,"uRate"),recipe.params.rate);
      if(recipe.model==="nebula"){
        gl.uniform1f(gl.getUniformLocation(simProg,"uWaveSpeedSq"),
          UniverseArena.waveSpeedSq(recipe.params.feed,recipe.params.rate));
      }
      const uTime=gl.getUniformLocation(simProg,"uTime");
      for(let s=0;s<steps;s++){
        gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fbo);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D,src.tex);
        gl.uniform1f(uTime,startTick+s);
        gl.drawArrays(gl.TRIANGLES,0,3);
        [src,dst]=[dst,src];
      }
      if(recipe.rules.u||recipe.rules.v){
        const pixels=readback();
        for(let i=0;i<pixels.length;i+=4){
          if(!(pixels[i]>=-1&&pixels[i]<=1))throw new RangeError("Invalid GPU formula at #"+i/4);
        }
        checkedPixels=pixels;
      }
    }
    function readback(){
      if(!gpuAvailable||!src)return null;
      if(gl.isContextLost())throw new Error("WebGL context lost");
      if(checkedPixels){
        const data=checkedPixels;
        checkedPixels=null;
        return data;
      }
      const out=new Float32Array(size*size*4);
      // A failed readPixels can leave its destination untouched. Zero is a valid field.
      out[0]=out[out.length-1]=NaN;
      gl.bindFramebuffer(gl.FRAMEBUFFER,src.fbo);
      gl.readPixels(0,0,size,size,gl.RGBA,gl.FLOAT,out);
      if(gl.isContextLost())throw new Error("WebGL context lost");
      if(!Number.isFinite(out[0])||!Number.isFinite(out[out.length-1]))throw new Error("Invalid GPU readback");
      return out;
    }
    function renderFallback(state,options,base=0){
      const ctx=canvas.getContext("2d");
      if(!ctx)return;
      const N=state.size,w=canvas.width,h=canvas.height;
      const img=ctx.createImageData(N,N);
      const row=state.channels[options.channel],otherRow=options.other?options.other.channels[options.channel]:null;
      const stops=palettes[options.palette]||palettes.lagoon;
      const curve=occCoordinates.numeric(options.curve||"x",["x"]);
      const span=Math.max(1e-6,options.max-options.min);
      for(let i=0;i<N*N;i++){
        const raw=options.diff&&otherRow?Math.min(1,Math.abs(row[base+i]-otherRow[base+i])/span*2.5):
          Math.max(0,Math.min(1,(row[base+i]-options.min)/span));
        const mapped=curve(raw,0);
        const val=Number.isFinite(mapped)?Math.max(0,Math.min(1,mapped)):raw;
        const [r,g,b]=sampleRamp(stops,val);
        img.data[i*4]=Math.round(r*255);img.data[i*4+1]=Math.round(g*255);
        img.data[i*4+2]=Math.round(b*255);img.data[i*4+3]=255;
      }
      const tmp=document.createElement("canvas");
      tmp.width=N;tmp.height=N;
      tmp.getContext("2d").putImageData(img,0,0);
      ctx.imageSmoothingEnabled=options.lens!=="grid";
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(tmp,0,0,w,h);
    }
    function render(state,options){
      const rect=canvas.getBoundingClientRect();
      const dpr=Math.min(2,window.devicePixelRatio||1);
      const w=Math.max(1,Math.round((rect.width||300)*dpr)),h=Math.max(1,Math.round((rect.height||300)*dpr));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      if(!gpuAvailable){renderFallback(state,options);return;}
      const curve=options.curve||"x";
      if(!lensProg||lensKey!==curve){
        if(lensProg)gl.deleteProgram(lensProg);
        lensProg=linkProgram(vsSrc,buildLensShader(curve));
        lensKey=curve;
      }
      if(!options.skipUpload)upload(state,options.other||null);
      else if(options.other){
        gl.bindTexture(gl.TEXTURE_2D,otherTex);
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,size,size,gl.RGBA,gl.FLOAT,UniverseArena.packRGBA(options.other));
      }
      const stops=(palettes[options.palette]||palettes.lagoon).map(rgb);
      const lensMap={grid:0,field:1,ink:2,relief:3,aurora:4,engraving:5};
      const lensId=lensMap[options.lens]??1;
      const fxAmt=Number.isFinite(options.fx)?Math.max(0,Math.min(1,options.fx)):0;
      const useFx=fxAmt>0.01&&!options.fxBypass;
      if(useFx){
        ensureFxTarget(w,h);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fxFbo);
      }else{
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
      gl.viewport(0,0,w,h);
      gl.useProgram(lensProg);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tex);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,otherTex);
      gl.uniform1i(gl.getUniformLocation(lensProg,"uState"),0);
      gl.uniform1i(gl.getUniformLocation(lensProg,"uOther"),1);
      gl.uniform2f(gl.getUniformLocation(lensProg,"uRes"),w,h);
      gl.uniform1f(gl.getUniformLocation(lensProg,"uMin"),options.min);
      gl.uniform1f(gl.getUniformLocation(lensProg,"uMax"),options.max);
      gl.uniform1f(gl.getUniformLocation(lensProg,"uTime"),state.tick);
      gl.uniform1i(gl.getUniformLocation(lensProg,"uChannel"),options.channel);
      gl.uniform1i(gl.getUniformLocation(lensProg,"uLens"),lensId);
      gl.uniform1i(gl.getUniformLocation(lensProg,"uDiff"),options.diff?1:0);
      gl.uniform1i(gl.getUniformLocation(lensProg,"uGrid"),options.grid?1:0);
      stops.forEach((c,i)=>gl.uniform3f(gl.getUniformLocation(lensProg,"uC"+i),c[0],c[1],c[2]));
      gl.drawArrays(gl.TRIANGLES,0,3);
      if(useFx){
        if(!fxProg)fxProg=linkProgram(vsSrc,buildPostFxShader());
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.viewport(0,0,w,h);
        gl.useProgram(fxProg);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,fxTex);
        gl.uniform1i(gl.getUniformLocation(fxProg,"uScene"),0);
        gl.uniform2f(gl.getUniformLocation(fxProg,"uRes"),w,h);
        gl.uniform1f(gl.getUniformLocation(fxProg,"uFx"),fxAmt);
        gl.uniform1i(gl.getUniformLocation(fxProg,"uLens"),lensId);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
    }
    function clearBg(isInk){
      const rect=canvas.getBoundingClientRect();
      const dpr=Math.min(2,window.devicePixelRatio||1);
      const w=Math.max(1,Math.round((rect.width||300)*dpr)),h=Math.max(1,Math.round((rect.height||300)*dpr));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      if(gpuAvailable){
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.viewport(0,0,w,h);
        if(isInk)gl.clearColor(.955,.935,.885,1);else gl.clearColor(.028,.075,.118,1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }else{
        const ctx=canvas.getContext("2d");
        if(ctx){ctx.fillStyle=isInk?"#f4efe1":"#07131e";ctx.fillRect(0,0,w,h);}
      }
    }
    function renderVoxel(state,options){
      const rect=canvas.getBoundingClientRect();
      const dpr=Math.min(2,window.devicePixelRatio||1);
      const w=Math.max(1,Math.round((rect.width||300)*dpr)),h=Math.max(1,Math.round((rect.height||300)*dpr));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      const D=state.size,plane=D*D,sliceZ=Math.max(0,Math.min(D-1,Math.round(options.slice??D-1)));
      if(!gpuAvailable)return renderFallback(state,options,sliceZ*plane);
      const row=state.channels[options.channel],otherRow=options.diff&&options.other?options.other.channels[options.channel]:null;
      const span=Math.max(1e-6,options.max-options.min);
      const curve=options.curve||"x";
      if(!voxProg||voxKey!==curve){
        if(voxProg)gl.deleteProgram(voxProg);
        voxProg=linkProgram(vsSrc,buildVoxelShader(curve));
        voxKey=curve;
      }
      if(!volTex||volDim!==D){
        if(volTex)gl.deleteTexture(volTex);
        volTex=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_3D,volTex);
        gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE);
        gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,D,D,D,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        volDim=D;
      }
      const bytes=new Uint8Array(D*D*D*4);
      for(let i=0;i<row.length;i++){
        const raw=otherRow?Math.min(1,Math.abs(row[i]-otherRow[i])/span*2.5):
          Math.max(0,Math.min(1,(row[i]-options.min)/span));
        const b=Math.round(raw*255);
        bytes[i*4]=b;bytes[i*4+1]=b;bytes[i*4+2]=b;bytes[i*4+3]=255;
      }
      gl.bindTexture(gl.TEXTURE_3D,volTex);
      gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,D,D,D,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      const stops=(palettes[options.palette]||palettes.lagoon).map(rgb);
      const lensMap={grid:0,field:1,ink:2,relief:3,aurora:4,engraving:5};
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,w,h);
      gl.useProgram(voxProg);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,volTex);
      gl.uniform1i(gl.getUniformLocation(voxProg,"uVol"),0);
      gl.uniform2f(gl.getUniformLocation(voxProg,"uRes"),w,h);
      gl.uniform1f(gl.getUniformLocation(voxProg,"uYaw"),options.yaw??.55);
      gl.uniform1f(gl.getUniformLocation(voxProg,"uPitch"),options.pitch??.35);
      gl.uniform1f(gl.getUniformLocation(voxProg,"uSlice"),sliceZ);
      gl.uniform1f(gl.getUniformLocation(voxProg,"uDim"),D);
      gl.uniform1i(gl.getUniformLocation(voxProg,"uLens"),lensMap[options.lens]??3);
      gl.uniform1i(gl.getUniformLocation(voxProg,"uGrid"),options.grid?1:0);
      stops.forEach((c,i)=>gl.uniform3f(gl.getUniformLocation(voxProg,"uC"+i),c[0],c[1],c[2]));
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    return {gpuAvailable,caps,upload,stepGPU,readback,render,renderVoxel,clearBg};
  }

  /** Render an icosphere state on a 2D canvas using all 4 orthogonal lenses (zero state mutation).
   * @param {CanvasRenderingContext2D} ctx @param {number} w @param {number} h
   * @param {ReturnType<typeof UniverseArena.start>} state
   * @param {{model:string,channel:number,min:number,max:number,lens:string,palette:string,curve:string,
   *   diff:boolean,other:ReturnType<typeof UniverseArena.start>|null,grid:boolean,probe:number,yaw:number,pitch:number}} opts */
  function renderSphere(ctx,w,h,state,opts){
    ctx.clearRect(0,0,w,h);
    const mesh=UniverseSpace.icosphere(state.size);
    const cx=w/2,cy=h/2,radius=Math.min(w,h)*.41;
    const isInk=opts.lens==="ink",isEng=opts.lens==="engraving",isPaper=isInk||isEng;
    const isRelief=opts.lens==="relief",isAurora=opts.lens==="aurora",isGrid=opts.lens==="grid";
    const stops=palettes[opts.palette]||palettes.lagoon;
    const curveFn=occCoordinates.numeric(opts.curve||"x",["x"]);
    const row=state.channels[opts.channel];
    const otherRow=opts.diff&&opts.other?opts.other.channels[opts.channel]:null;
    const span=Math.max(1e-6,opts.max-opts.min);
    const elev=opts.model==="planet"?state.channels[3]:row;

    // Deep-space starfield & multi-layer aurora halo, or classical parchment engraving ring
    if(isAurora){
      ctx.fillStyle="rgba(218,236,255,0.62)";
      for(let s=0;s<48;s++){
        const sx=((Math.sin(s*127.1)*43758.5453)%1+1)%1*w;
        const sy=((Math.sin(s*311.7)*43758.5453)%1+1)%1*h;
        if(Math.hypot(sx-cx,sy-cy)>radius*1.04)ctx.fillRect(sx,sy,1.5,1.5);
      }
      const g=ctx.createRadialGradient(cx,cy,radius*.8,cx,cy,radius*1.28);
      g.addColorStop(0,"rgba(46,232,208,0.28)");
      g.addColorStop(.42,"rgba(128,88,240,0.18)");
      g.addColorStop(.78,"rgba(255,196,112,0.06)");
      g.addColorStop(1,"rgba(5,10,24,0)");
      ctx.fillStyle=g;
      ctx.beginPath();ctx.arc(cx,cy,radius*1.28,0,Math.PI*2);ctx.fill();
    }else if(isRelief||opts.lens==="field"){
      const g=ctx.createRadialGradient(cx,cy,radius*.86,cx,cy,radius*1.2);
      g.addColorStop(0,"rgba(96,216,204,0.16)");
      g.addColorStop(.55,"rgba(56,148,176,0.08)");
      g.addColorStop(1,"rgba(7,19,30,0)");
      ctx.fillStyle=g;
      ctx.beginPath();ctx.arc(cx,cy,radius*1.2,0,Math.PI*2);ctx.fill();
    }else if(isPaper){
      ctx.strokeStyle=isEng?"rgba(42,58,68,0.34)":"rgba(34,54,58,0.22)";
      ctx.lineWidth=isEng?1.6:1.4;
      ctx.beginPath();ctx.arc(cx,cy,radius*1.05,0,Math.PI*2);ctx.stroke();
      if(isEng){
        ctx.strokeStyle="rgba(182,74,52,0.24)";
        ctx.lineWidth=.9;
        ctx.beginPath();ctx.arc(cx,cy,radius*1.09,0,Math.PI*2);ctx.stroke();
      }
    }

    const reliefAmt=(isRelief||isAurora)?(opts.model==="planet"?.16:.11):0;
    const projected=UniverseSpace.project(mesh,opts.yaw,opts.pitch,reliefAmt?elev:null,reliefAmt,radius,cx,cy);
    const lx=-.52,ly=.44,lz=.73;
    const toCss=(r,g,b)=>`rgb(${Math.round(Math.max(0,Math.min(1,r))*255)},${Math.round(Math.max(0,Math.min(1,g))*255)},${Math.round(Math.max(0,Math.min(1,b))*255)})`;

    for(const cell of projected){
      const id=cell.id;
      const raw=otherRow
        ?Math.min(1,Math.abs(row[id]-otherRow[id])/span*2.5)
        :Math.max(0,Math.min(1,(row[id]-opts.min)/span));
      const mapped=curveFn(raw,0);
      const val=Number.isFinite(mapped)?Math.max(0,Math.min(1,mapped)):raw;
      const ndl=Math.max(0,cell.nx*lx+cell.ny*ly+cell.nz*lz);
      let [r,g,b]=sampleRamp(stops,val);
      if(opts.model==="planet"&&!otherRow&&opts.channel===2&&!isPaper&&!isAurora){
        const hVal=state.channels[3][id];
        if(hVal<.45){
          const d=hVal/.45;
          r=.06+.12*d;g=.19+.26*d;b=.34+.32*d;
        }else{
          const arid=sampleRamp(["#c7b085","#8ea967","#4f8e59","#27694b","#d9e8dc"],val);
          r=arid[0];g=arid[1];b=arid[2];
        }
      }
      if(isInk){
        const shade=.86+.14*ndl;
        const paper=[.955*shade,.935*shade,.885*shade];
        const wash=[.54-.34*val,.65-.38*val,.63-.36*val];
        const mixT=Math.max(0,Math.min(1,(val-.06)/.84))*.82;
        if(otherRow){
          r=paper[0]+(.76-paper[0])*mixT;g=paper[1]+(.28-paper[1])*mixT;b=paper[2]+(.18-paper[2])*mixT;
        }else{
          r=paper[0]+(wash[0]-paper[0])*mixT;g=paper[1]+(wash[1]-paper[1])*mixT;b=paper[2]+(wash[2]-paper[2])*mixT;
        }
      }else if(isEng){
        const shade=.82+.2*ndl;
        const paper=[.955*shade,.928*shade,.865*shade];
        const isOcean=opts.model==="planet"&&!otherRow&&state.channels[3][id]<.45;
        const tint=isOcean?[.72,.79,.81]:val>.45?[.74,.27,.18]:[.26,.42,.38];
        const mixT=isOcean?.34:Math.max(0,Math.min(1,(val-.04)/.72))*.82;
        r=paper[0]+(tint[0]-paper[0])*mixT;g=paper[1]+(tint[1]-paper[1])*mixT;b=paper[2]+(tint[2]-paper[2])*mixT;
      }else if(isAurora){
        const rim=Math.pow(Math.max(0,1-cell.nz),2.1);
        const auroraCol=sampleRamp(palettes.aurora,val);
        const lit=.28+.76*ndl;
        r=auroraCol[0]*lit+rim*.42+Math.pow(val,3)*.32;
        g=auroraCol[1]*lit+rim*.88+Math.pow(val,3)*.24;
        b=auroraCol[2]*lit+rim*1.0+Math.pow(val,2.4)*.38;
      }else if(isRelief){
        const rim=Math.pow(Math.max(0,1-cell.nz),2.6)*.22;
        const spec=Math.pow(Math.max(0,cell.nx*(-.27)+cell.ny*(.23)+cell.nz*(.93)),20)*.28;
        const lit=.36+.78*ndl;
        r=r*lit+spec+rim*.35;g=g*lit+spec*.96+rim*.75;b=b*lit+spec*.85+rim;
      }else{
        const lit=.62+.42*ndl;
        r*=lit;g*=lit;b*=lit;
      }
      ctx.beginPath();
      const pts=cell.points;
      ctx.moveTo(pts[0][0],pts[0][1]);
      for(let k=1;k<pts.length;k++)ctx.lineTo(pts[k][0],pts[k][1]);
      ctx.closePath();
      ctx.fillStyle=toCss(r,g,b);
      ctx.fill();
      if(isGrid&&opts.grid){
        ctx.strokeStyle=cell.deg===5?"rgba(255,214,126,0.72)":"rgba(14,28,38,0.48)";
        ctx.lineWidth=cell.deg===5?1.35:.75;
        ctx.stroke();
      }else if(isEng){
        ctx.strokeStyle="rgba(26,42,52,0.52)";
        ctx.lineWidth=.85;
        ctx.stroke();
        // Diagonal copperplate hatching stroke inside shaded cells
        if(val>.34&&pts.length>=4){
          ctx.beginPath();
          ctx.moveTo(pts[0][0],pts[0][1]);ctx.lineTo(pts[Math.floor(pts.length/2)][0],pts[Math.floor(pts.length/2)][1]);
          ctx.strokeStyle="rgba(24,38,48,0.34)";ctx.lineWidth=.65;ctx.stroke();
        }
      }else if(isInk){
        ctx.strokeStyle="rgba(26,44,48,0.28)";
        ctx.lineWidth=.65;
        ctx.stroke();
      }else if(isAurora){
        ctx.strokeStyle=val>.55?"rgba(154,250,234,0.34)":ctx.fillStyle;
        ctx.lineWidth=val>.55?.75:.55;
        ctx.stroke();
      }else{
        ctx.strokeStyle=ctx.fillStyle;
        ctx.lineWidth=.6;
        ctx.stroke();
      }
    }

    // Overlay front-hemisphere spherical agents (swarm / gravity stars / weather buoys)
    if(state.agents&&state.agents.z&&opts.vectors!==false){
      const ag=state.agents,cnt=ag.x.length;
      const cyaw=Math.cos(opts.yaw),syaw=Math.sin(opts.yaw);
      const cp=Math.cos(opts.pitch),sp=Math.sin(opts.pitch);
      const isGrav=opts.model==="gravity",isSwarm=opts.model==="swarm";
      for(let k=0;k<cnt;k++){
        const ax=ag.x[k],ay=ag.y[k],az=ag.z[k];
        const rx=cyaw*ax+syaw*az;
        const rz0=-syaw*ax+cyaw*az;
        const ry=cp*ay-sp*rz0;
        const rz=sp*ay+cp*rz0;
        if(rz<-.02)continue;
        const eng=ag.energy[k];
        const lift=1.015+(isGrav?.035*eng:.012);
        const sx=cx+rx*radius*lift,sy=cy-ry*radius*lift;
        const sz=isGrav?(1.2+eng*1.8):isSwarm?(1.1+eng*1.2):2.4;
        if(isPaper){
          ctx.fillStyle=isGrav?"rgba(164,56,36,0.72)":"rgba(24,42,50,0.68)";
          ctx.beginPath();ctx.arc(sx,sy,sz*.85,0,Math.PI*2);ctx.fill();
        }else{
          ctx.fillStyle=isGrav
            ?`rgba(255,${Math.round(205+48*eng)},${Math.round(140+110*eng)},${(.55+.42*rz).toFixed(2)})`
            :isSwarm
            ?`rgba(148,255,224,${(.45+.48*rz).toFixed(2)})`
            :`rgba(255,226,156,${(.65+.35*rz).toFixed(2)})`;
          ctx.beginPath();ctx.arc(sx,sy,sz,0,Math.PI*2);ctx.fill();
        }
      }
    }

    // Read-only radial atmospheric Post-FX glow / archival vignette
    const fxAmt=Number.isFinite(opts.fx)?Math.max(0,Math.min(1,opts.fx)):0;
    if(fxAmt>0.02&&!opts.fxBypass){
      const vg=ctx.createRadialGradient(cx,cy,radius*.72,cx,cy,Math.max(w,h)*.72);
      if(isPaper){
        vg.addColorStop(0,"rgba(180,155,120,0)");
        vg.addColorStop(1,`rgba(88,68,42,${(0.18*fxAmt).toFixed(3)})`);
      }else{
        vg.addColorStop(0,"rgba(46,232,208,0)");
        vg.addColorStop(.55,isAurora?`rgba(92,168,255,${(0.08*fxAmt).toFixed(3)})`:"rgba(0,0,0,0)");
        vg.addColorStop(1,`rgba(2,6,14,${(0.36*fxAmt).toFixed(3)})`);
      }
      ctx.fillStyle=vg;ctx.fillRect(0,0,w,h);
    }

    if(opts.probe>=0){
      const hit=projected.find(c=>c.id===opts.probe);
      if(hit){
        ctx.beginPath();
        ctx.moveTo(hit.points[0][0],hit.points[0][1]);
        for(let k=1;k<hit.points.length;k++)ctx.lineTo(hit.points[k][0],hit.points[k][1]);
        ctx.closePath();
        ctx.strokeStyle=isPaper?"#ad3723":"#ffe28c";
        ctx.lineWidth=2.3;
        ctx.stroke();
      }
    }
    return projected;
  }

  /** @param {CanvasRenderingContext2D} ctx @param {number} w @param {number} h @param {ReturnType<typeof UniverseArena.start>} state
   * @param {{model:string,probe:number,vectors:boolean,lens:string}} opts */
  function drawOverlay(ctx,w,h,state,opts){
    ctx.clearRect(0,0,w,h);
    const N=state.size,cw=w/N,ch=h/N;
    if(opts.vectors&&opts.model==="atmosphere"){
      const stride=Math.max(2,Math.round(N/14));
      const wx=state.channels[2],wy=state.channels[3];
      ctx.strokeStyle=opts.lens==="ink"?"rgba(22,42,50,0.6)":"rgba(235,248,255,0.58)";
      ctx.lineWidth=1.2;
      ctx.beginPath();
      for(let y=Math.floor(stride/2);y<N;y+=stride)for(let x=Math.floor(stride/2);x<N;x+=stride){
        const i=y*N+x,vx=wx[i],vy=wy[i],mag=Math.hypot(vx,vy);
        if(mag<.04)continue;
        const px=(x+.5)*cw,py=(y+.5)*ch,scale=cw*stride*.55;
        const ex=px+vx*scale,ey=py+vy*scale;
        ctx.moveTo(px,py);ctx.lineTo(ex,ey);
        const ang=Math.atan2(ey-py,ex-px),hl=Math.min(5,mag*scale*.45);
        ctx.moveTo(ex,ey);ctx.lineTo(ex-hl*Math.cos(ang-.55),ey-hl*Math.sin(ang-.55));
        ctx.moveTo(ex,ey);ctx.lineTo(ex-hl*Math.cos(ang+.55),ey-hl*Math.sin(ang+.55));
      }
      ctx.stroke();
    }
    if(state.agents&&opts.vectors){
      const {x,y,vx,vy,energy}=state.agents;
      const isPaper=opts.lens==="ink"||opts.lens==="engraving";
      if(x.length>128){
        const sz=Math.max(1.8,Math.min(3.4,cw*.48));
        const half=sz*.5;
        ctx.fillStyle=isPaper?"rgba(173,55,35,0.76)":opts.model==="gravity"?"rgba(255,232,168,0.88)":"rgba(255,222,130,0.76)";
        for(let k=0;k<x.length;k++){
          if(energy[k]>=.58)ctx.fillRect(x[k]*cw-half,y[k]*ch-half,sz,sz);
        }
        ctx.fillStyle=isPaper?"rgba(32,58,64,0.58)":opts.model==="gravity"?"rgba(124,218,255,0.72)":"rgba(148,242,216,0.62)";
        for(let k=0;k<x.length;k++){
          if(energy[k]<.58)ctx.fillRect(x[k]*cw-half,y[k]*ch-half,sz,sz);
        }
      }else{
        for(let k=0;k<x.length;k++){
          const px=x[k]*cw,py=y[k]*ch;
          ctx.strokeStyle="rgba(255,214,122,0.55)";ctx.lineWidth=1.4;
          ctx.beginPath();ctx.moveTo(px-vx[k]*cw*2.4,py-vy[k]*ch*2.4);ctx.lineTo(px,py);ctx.stroke();
          ctx.fillStyle=isPaper?"#ad3723":"#ffdf88";
          ctx.beginPath();ctx.arc(px,py,2.4+energy[k]*1.6,0,Math.PI*2);ctx.fill();
        }
      }
    }
    if(opts.probe>=0&&opts.probe<N*N){
      const px=opts.probe%N,py=Math.floor(opts.probe/N);
      ctx.strokeStyle=(opts.lens==="ink"||opts.lens==="engraving")?"#ad3723":"#ffe28c";
      ctx.lineWidth=2;
      ctx.strokeRect(px*cw,py*ch,Math.max(4,cw),Math.max(4,ch));
    }
  }

  /** Draw wireframe bounding box & Z-slice probe indicator for 3D voxel topology.
   * @param {CanvasRenderingContext2D} ctx @param {number} w @param {number} h
   * @param {ReturnType<typeof UniverseArena.start>} state
   * @param {{lens:string,probe:number,slice:number,yaw:number,pitch:number}} opts */
  function drawVoxelOverlay(ctx,w,h,state,opts){
    ctx.clearRect(0,0,w,h);
    const D=state.size,plane=D*D;
    const isPaper=opts.lens==="ink"||opts.lens==="engraving";
    if(opts.lens==="grid"){
      const cw=w/D,ch=h/D;
      const pz=Math.floor(opts.probe/plane),rem=opts.probe%plane,py=Math.floor(rem/D),px=rem%D;
      if(pz===opts.slice){
        ctx.strokeStyle=isPaper?"#ad3723":"#ffe28c";
        ctx.lineWidth=2;
        ctx.strokeRect(px*cw,py*ch,Math.max(4,cw),Math.max(4,ch));
      }
      return;
    }
    // Project 3D bounding cube + active Z-cut plane to match raymarching camera
    const cy=Math.cos(opts.yaw),sy=Math.sin(opts.yaw),cp=Math.cos(opts.pitch),sp=Math.sin(opts.pitch);
    const cam=[sy*cp*2.25,sp*2.25,cy*cp*2.25];
    const m=Math.hypot(cam[0],cam[1],cam[2])||1;
    const fwd=[-cam[0]/m,-cam[1]/m,-cam[2]/m];
    const rx=fwd[1]*0-fwd[2]*1,ry=fwd[2]*0-fwd[0]*0,rz=fwd[0]*1-fwd[1]*0;
    const rm=Math.hypot(rx,ry,rz)||1;
    const right=[rx/rm,ry/rm,rz/rm];
    const up=[right[1]*fwd[2]-right[2]*fwd[1],right[2]*fwd[0]-right[0]*fwd[2],right[0]*fwd[1]-right[1]*fwd[0]];
    const proj=(x,y,z)=>{
      const dx=x-cam[0],dy=y-cam[1],dz=z-cam[2];
      const fz=dx*fwd[0]+dy*fwd[1]+dz*fwd[2];
      const fx=(dx*right[0]+dy*right[1]+dz*right[2])/Math.max(.2,fz)*1.55;
      const fy=(dx*up[0]+dy*up[1]+dz*up[2])/Math.max(.2,fz)*1.55;
      return [(fx*.5+.5)*w,(1-(fy*.5+.5))*h];
    };
    const zCut=-.5+Math.min(D,opts.slice+1)/D;
    const corners=[
      [-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],
      [-.5,-.5,zCut],[.5,-.5,zCut],[.5,.5,zCut],[-.5,.5,zCut]
    ].map(([x,y,z])=>proj(x,y,z));
    const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    ctx.strokeStyle=isPaper?"rgba(32,52,60,0.28)":"rgba(110,240,210,0.28)";
    ctx.lineWidth=1;
    ctx.beginPath();
    for(const [a,b] of edges){ctx.moveTo(corners[a][0],corners[a][1]);ctx.lineTo(corners[b][0],corners[b][1]);}
    ctx.stroke();
    // Overlay 3D depth-faded agents inside the rotating voxel cube
    if(state.agents&&state.agents.z&&opts.vectors!==false){
      const ag=state.agents,cnt=ag.x.length;
      const isGrav=opts.model==="gravity",isSwarm=opts.model==="swarm";
      for(let k=0;k<cnt;k++){
        const ax=ag.x[k]/D-.5,ay=ag.y[k]/D-.5,az=ag.z[k]/D-.5;
        if(ag.z[k]>opts.slice+1)continue;
        const dx=ax-cam[0],dy=ay-cam[1],dz=az-cam[2];
        const fz=dx*fwd[0]+dy*fwd[1]+dz*fwd[2];
        if(fz<.25)continue;
        const sx=((dx*right[0]+dy*right[1]+dz*right[2])/fz*1.55*.5+.5)*w;
        const sy=(1-((dx*up[0]+dy*up[1]+dz*up[2])/fz*1.55*.5+.5))*h;
        const depth=Math.max(.22,Math.min(1,1-(fz-1.2)/2.1));
        const r=(isGrav?1.4+ag.energy[k]*1.8:isSwarm?1.2+ag.energy[k]*1.2:2.0)*depth;
        ctx.fillStyle=isPaper
          ?`rgba(26,42,50,${(0.62*depth).toFixed(2)})`
          :isGrav
          ?`rgba(255,228,162,${(0.88*depth).toFixed(2)})`
          :isSwarm
          ?`rgba(136,255,224,${(0.82*depth).toFixed(2)})`
          :`rgba(255,214,132,${(0.85*depth).toFixed(2)})`;
        ctx.beginPath();ctx.arc(sx,sy,r,0,Math.PI*2);ctx.fill();
      }
    }
  }

  return {palettes,sampleRamp,stepBudget,buildSimShader,buildLensShader,buildVoxelShader,buildPostFxShader,create,renderSphere,drawOverlay,drawVoxelOverlay};
})();
if(typeof window!=="undefined")Object.assign(window,{UniverseShader});

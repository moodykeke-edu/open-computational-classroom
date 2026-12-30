import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const field=readFileSync(new URL('../field.js',import.meta.url),'utf8');
test('grid style changes lines and tile geometry without moving the selected cell',()=>{
  const {grid,tile,cell,ink}=runInNewContext(field+'\noccViewport',{window:{devicePixelRatio:2}});
  const f={cx:.125,cy:-1.5,u:11.5,w:360,h:206};
  const style={visible:true,background:'#e5e7db',color:'#465467',opacity:.4,width:2,scale:1,
    primary:'#15625f',secondary:'#354e86',shape:'square'};
  const lines=[],rects=[],shapes=[],stops=[];
  const ctx={canvas:{},setTransform(){},beginPath(){},moveTo(){},lineTo(){},fill(){},
    fillRect(...rect){rects.push(rect);},arc(){shapes.push('circle');},closePath(){shapes.push('diamond');},
    stroke(){lines.push([ctx.strokeStyle,ctx.globalAlpha,ctx.lineWidth]);},
    createLinearGradient(){return {addColorStop:(i,c)=>stops.push([i,c])};}};
  const normal=grid(ctx,f,style);
  assert.deepEqual(lines,[['#465467',.4,2]]);
  assert.equal(ctx.globalAlpha,1);
  style.visible=false;
  const hidden=grid(ctx,f,style);
  assert.equal(lines.length,1);
  assert.deepEqual(Array.from(cell(f,hidden.X(-3),hidden.Y(5))),[-3,5]);
  assert.equal(hidden.X(-3),normal.X(-3));
  assert.equal(hidden.Y(5),normal.Y(5));
  assert.equal(hidden.side,f.u);
  for(let i=0;i<2;i++)tile(ctx,style,hidden.X(i),hidden.Y(0),hidden.side);
  assert.equal(rects[2][0]+rects[2][2],rects[3][0]);
  for(const shape of ['circle','diamond'])tile(ctx,{...style,shape},50,50,16);
  assert.deepEqual(shapes,['circle','diamond']);
  assert.equal(ink(ctx,style,f),style.primary);
  ink(ctx,{...style,gradient:true},f,true);
  assert.deepEqual(stops,[[0,style.secondary],[1,style.primary]]);
  grid(ctx,{...f,u:1},{...style,visible:true});
  assert.equal(lines.length,1);
});

function shadedView(dpr=1){
  const {grid,shade,shadeBounds,cell}=runInNewContext(field+'\noccViewport',{window:{devicePixelRatio:dpr}});
  const calls=[];
  const ctx={canvas:{},globalAlpha:1,fillStyle:'#123456',
    setTransform(){},beginPath(){},moveTo(){},lineTo(){},
    fillRect(...rect){calls.push([this.fillStyle,this.globalAlpha,...rect]);},
    stroke(){calls.push([this.strokeStyle,this.globalAlpha,this.lineWidth]);}
  };
  return {grid,shade,shadeBounds,cell,ctx,calls};
}

test('the underlay sits between paper and lines and colors only visible, finite samples',()=>{
  const {grid,shade,ctx,calls}=shadedView(2);
  const frame={cx:1,cy:2.5,u:10,w:30,h:20};
  const style={background:'#081220',color:'#223344',visible:true,opacity:.7,width:1.5};
  const seen=[],values=[-1,.5,2,NaN,Infinity,-Infinity];
  const layer={radius:3,low:'#FF0000',high:'#0000ff',opacity:.4,
    sample(x,y){seen.push([x,y]);return values[seen.length-1];}};
  const over=grid(ctx,frame,style,()=>shade(ctx,frame,layer));
  assert.deepEqual(seen,[[0,3],[1,3],[2,3],[0,2],[1,2],[2,2]]);
  assert.deepEqual(calls,[
    ['#081220',1,0,0,30,20],
    ['#ff0000',.4,0,0,10,10],['#800080',.4,10,0,10,10],['#0000ff',.4,20,0,10,10],
    ['#223344',.7,1.5]
  ]);
  assert.equal(ctx.globalAlpha,1);
  assert.equal(ctx.fillStyle,style.background);
  calls.length=0;
  const bare=grid(ctx,frame,style);
  assert.deepEqual(calls,[['#081220',1,0,0,30,20],['#223344',.7,1.5]]);
  assert.equal(bare.side,over.side);
  assert.equal(bare.X(2),over.X(2));
  assert.equal(bare.Y(3),over.Y(3));
});

test('fractional pan and scale cover each in-range device pixel once, without seams or spill',()=>{
  const {grid,shade,ctx,calls,cell}=shadedView(1.5);
  const f={cx:.37,cy:-.21,u:4.125,w:35,h:23};
  const samples=[];
  grid(ctx,f,undefined,()=>shade(ctx,f,{radius:3,low:'#000000',high:'#ffffff',opacity:1,
    sample(x,y){samples.push([x,y]);return .25;}}));
  const {width,height}=ctx.canvas;
  const pixels=Array(width*height);
  const rects=calls.slice(1);
  assert.equal(rects.length,samples.length);
  for(const [i,[color,alpha,left,top,w,h]] of rects.entries()){
    assert.equal(color,'#404040');
    assert.equal(alpha,1);
    const bounds=[left*width/f.w,top*height/f.h,(left+w)*width/f.w,(top+h)*height/f.h];
    assert.ok(bounds.every(v=>Math.abs(v-Math.round(v))<1e-10));
    const [x0,y0,x1,y1]=bounds.map(Math.round);
    assert.ok(x0>=0&&y0>=0&&x1<=width&&y1<=height&&x1>x0&&y1>y0);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const at=y*width+x;
      assert.equal(pixels[at],undefined);
      pixels[at]=String(samples[i]);
    }
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const world=cell(f,(x+.5)*f.w/width,(y+.5)*f.h/height);
    const inside=world.every(n=>Math.abs(n)<=3);
    assert.equal(pixels[y*width+x],inside?String(world):undefined);
  }
});

test('the shade sampler skips invisible and collapsed cells and restores paint even on error',()=>{
  const {grid,shade,ctx}=shadedView();
  const frame={cx:0,cy:0,u:.02,w:32,h:32};
  let count=0;
  const layer={radius:96,low:'#102030',high:'#ef681a',opacity:.6,sample(){count++;return NaN;}};
  grid(ctx,frame,undefined,()=>shade(ctx,frame,layer));
  assert.equal(count,16);
  count=0;
  shade(ctx,{...frame,cx:2000},layer);
  shade(ctx,frame,{...layer,opacity:0});
  assert.equal(count,0);
  const full={...frame,u:2,w:408,h:408};
  grid(ctx,full,{visible:false},()=>shade(ctx,full,layer));
  assert.equal(count,193**2);
  ctx.globalAlpha=.75;
  const ink=ctx.fillStyle;
  assert.throws(()=>shade(ctx,full,{...layer,sample(x){if(x===-95)throw new Error('sample');return 1;}}),/sample/);
  assert.equal(ctx.globalAlpha,.75);
  assert.equal(ctx.fillStyle,ink);
});

test('moving color field follows the nearest world cell and never scans the gap to the origin',()=>{
  const {grid,shade,shadeBounds,ctx}=shadedView();
  const x=2**42,y=-(2**44);
  const frame={cx:x-.5,cy:y+.5,u:2,w:400,h:400};
  const frameBounds=shadeBounds(frame,Infinity);
  assert.deepEqual({...frameBounds},{left:x-96,right:x+96,top:y+97,bottom:y-95});
  assert.deepEqual({...shadeBounds(frame,16)},{left:-16,right:16,top:16,bottom:-16});
  const seen=[];
  const layer={radius:16,low:'#000000',high:'#ffffff',opacity:1,
    sample(a,b){seen.push([a,b]);return NaN;}};
  grid(ctx,frame,undefined,()=>shade(ctx,frame,layer));
  assert.equal(seen.length,0);
  shade(ctx,frame,{...layer,radius:Infinity});
  assert.equal(seen.length,193**2);
  assert.deepEqual(seen[0],[frameBounds.left,frameBounds.top]);
  assert.deepEqual(seen.at(-1),[frameBounds.right,frameBounds.bottom]);
});

test('distant color fields preserve snapped pixel coverage at fractional pan and subpixel zoom',()=>{
  function render(cx,cy,u){
    const {grid,shade,ctx,calls}=shadedView(1.5);
    const f={cx:cx+.375,cy:cy-.25,u,w:41,h:25};
    const samples=[];
    grid(ctx,f,undefined,()=>shade(ctx,f,{radius:Infinity,low:'#000000',high:'#ffffff',opacity:.4,
      sample(x,y){samples.push([x-cx,y-cy]);return .5;}}));
    assert.ok(samples.length>0&&samples.length<=ctx.canvas.width*ctx.canvas.height);
    return {calls,samples};
  }
  for(const unit of [.02,4.125,15]){
    const origin=render(0,0,unit);
    assert.deepEqual(render(2**43,-(2**38),unit),origin);
    assert.deepEqual(render(-(2**43),2**38,unit),origin);
  }
});

test('integer limits clip moving fields without losing half-cell edges',()=>{
  const {grid,shade,shadeBounds,ctx,calls}=shadedView();
  const m=Number.MAX_SAFE_INTEGER;
  const f={cx:m-1,cy:1-m,u:10,w:50,h:50};
  assert.deepEqual({...shadeBounds(f,Infinity)},{left:m-97,right:m,top:97-m,bottom:-m});
  const seen=[];
  grid(ctx,f,{visible:false},()=>shade(ctx,f,{radius:Infinity,low:'#000000',high:'#ffffff',opacity:1,
    sample(x,y){seen.push([x,y]);return 1;}}));
  assert.equal(seen.length,16);
  assert.deepEqual(seen[0],[m-3,3-m]);
  assert.deepEqual(seen.at(-1),[m,-m]);
  assert.deepEqual(calls.at(-1).slice(2),[30,30,10,10]);
  assert.ok(calls.slice(1).every(([, , , ,w,h])=>w===10&&h===10));
});

function traceTile(shape,edge='plain',gx=12,gy=-7,x=21,y=40,side=42){
  const {tile}=runInNewContext(field+'\noccViewport',{window:{devicePixelRatio:1}});
  const style={shape,edge,edgeColor:'#e29a3f',visible:false};
  const operations=[],stack=[];
  const initial={strokeStyle:'#343434',lineWidth:3,globalAlpha:.8,lineJoin:'miter'};
  const ctx={...initial,
    save(){stack.push({...this});},
    restore(){Object.assign(this,stack.pop());},
    beginPath(){},closePath(){},
    fill(rule){operations.push(['fill',this.globalAlpha,rule]);},
    stroke(){operations.push(['stroke',this.globalAlpha,this.strokeStyle,this.lineWidth]);}
  };
  for(const name of ['fillRect','arc','rect','roundRect','moveTo','lineTo','bezierCurveTo','quadraticCurveTo']){
    ctx[name]=(...args)=>operations.push([name,...args.map((value,i)=>{
      const point=i<2||name.endsWith('To');
      const n=Number((point?value-(i%2?y:x):value).toFixed(7));
      return n===0?0:n;
    })]);
  }
  tile(ctx,style,x,y,side,gx,gy);
  assert.equal(stack.length,0);
  for(const [key,value] of Object.entries(initial))assert.equal(ctx[key],value);
  return operations;
}

test('brush strokes, washes and curved dashes follow the cell across pans, independent of frame order',()=>{
  const styles=['brush','ink','dash'];
  for(const shape of styles){
    const first=traceTile(shape);
    const moved=traceTile(shape,'plain',18,-7);
    assert.notDeepEqual(first,moved,shape);
    assert.deepEqual(first,traceTile(shape,'plain',12,-7,180.25,7.625),shape);
  }
  assert.ok(traceTile('round').some(([op])=>op==='roundRect'));
  assert.ok(traceTile('brush').some(([op,,rule])=>op==='fill'&&rule==='evenodd'));
  assert.ok(traceTile('ink').filter(([op,alpha])=>op==='fill'&&alpha<.8).length>=2);
  assert.ok(traceTile('dash').some(([op])=>op==='bezierCurveTo'));
});

test('edges keep their paint and opacity local, and subpixel art collapses to one rectangle',()=>{
  for(const shape of ['square','circle','diamond','round','brush','dash','ink']){
    const strokes=edge=>traceTile(shape,edge).filter(([op])=>op==='stroke');
    assert.equal(strokes('plain').length,0);
    assert.equal(strokes('rim').length,1);
    assert.equal(strokes('rim')[0][2],'#e29a3f');
    const layers=strokes('soft');
    assert.ok(layers.length>=2);
    for(const [i,[,alpha,color,width]] of layers.entries()){
      assert.equal(color,'#e29a3f');
      if(i)assert.ok(layers[i-1][1]<alpha&&layers[i-1][3]>width);
    }
    const small=traceTile(shape,'soft',1,3,10,20,2);
    assert.deepEqual(small,[['fillRect',-1,-1,2,2]]);
  }
});

function surface(extra={}){
  let frame={cx:0,cy:0,u:10,w:400,h:240};
  const boxes=new Set(),taps=[];
  const document={createElement(){return {style:{},remove(){boxes.delete(this);}};}};
  const canvas={setPointerCapture(){},after:box=>boxes.add(box),
    getBoundingClientRect:()=>({left:10,top:20,right:410,bottom:260})};
  const view=runInNewContext(field+'\noccViewport',{document});
  view.bind(canvas,{...extra,frame:()=>frame,change:({x,y,unit})=>{frame={...frame,cx:x,cy:y,u:unit};},
    tap:(x,y)=>taps.push([x,y]),max:40});
  function send(type,pointerId,clientX,clientY,shiftKey=false){
    canvas['on'+type]({type,pointerId,button:0,clientX,clientY,offsetX:clientX-10,offsetY:clientY-20,shiftKey});
  }
  return {canvas,send,taps,boxes,position:()=>[frame.cx,frame.cy,frame.u]};
}

const {draft}=runInNewContext(field+'\noccViewport');
const points=cells=>Array.from(cells,String).sort();
const hook=[[5,6],[5,5],[5,4],[6,4]];
test('selection tracks world coordinates through rotation, reflection and translation',()=>{
  const start=[[...hook,[23,17]]];
  const d=draft(start,100);
  d.select([7,4],[4,7]);
  assert.equal(d.picked.length,4);
  d.transform('turn');
  assert.deepEqual(points(d.picked),points([[7,6],[6,6],[5,6],[5,5]]));
  for(let i=0;i<3;i++)d.transform('turn');
  assert.deepEqual(points(d.picked),points(hook));
  d.transform('flip');
  assert.deepEqual(points(d.picked),points([[6,6],[6,5],[6,4],[5,4]]));
  d.transform('move',-7,-7);
  assert.deepEqual(points(d.picked),points([[-1,-1],[-1,-2],[-1,-3],[-2,-3]]));
  assert.equal(d.cells().length,5);
  assert.deepEqual(start,[[...hook,[23,17]]]);
});

test('copy across boards, undo, redo and replacement use immutable snapshots',()=>{
  const d=draft([hook,[[10,12]]],100);
  d.all();d.transform('copy');d.choose(1);
  assert.equal(d.transform('paste',10,13),'overlap');
  assert.ok(!d.changed&&!d.canUndo);
  assert.equal(d.transform('paste',-8,11),'');
  assert.equal(d.picked.length,4);
  assert.deepEqual(points(d.cells()),points([[10,12],[-8,11],[-8,10],[-8,9],[-7,9]]));
  d.transform('delete');
  assert.deepEqual(points(d.cells()),['10,12']);
  d.restore(false);
  assert.equal(d.picked.length,4);
  d.restore(false);
  assert.ok(!d.changed&&d.canRedo);
  d.restore(true);
  assert.equal(d.cells().length,5);
  d.toggle(0,0);
  assert.ok(!d.canRedo);
  assert.deepEqual(d.boards[0],hook);
});

test('read-only reference, overlaps and coordinate limits reject partial writes',()=>{
  const d=draft([hook,[[1,1],[3,3]]],4,true);
  d.choose(0);
  assert.equal(d.index,1);
  d.select([1,1],[1,1]);
  assert.equal(d.transform('move',2,2),'overlap');
  assert.equal(d.transform('move',4,1),'range');
  assert.equal(d.toggle(-5,0),'range');
  assert.equal(d.toggle(NaN,0),'range');
  assert.equal(d.transform('move',1.5,0),'range');
  assert.ok(!d.changed&&!d.canUndo);
  for(let i=0;i<70;i++)d.toggle(0,0);
  let count=0;
  while(d.canUndo){d.restore(false);count++;}
  assert.equal(count,64);
  assert.deepEqual(d.boards[0],hook);
});

test('box selection and zoom share a pointer but cannot both fire',()=>{
  const selected=[];
  const {send,position,taps}=surface({selecting:()=>true,region:(a,b)=>selected.push([Array.from(a),Array.from(b)])});
  send('pointerdown',8,170,120);
  send('pointermove',8,220,170);
  send('pointerup',8,220,170);
  send('click',8,220,170);
  assert.deepEqual(selected,[[[-4,2],[1,-3]]]);
  assert.deepEqual(position(),[0,0,10]);
  send('pointerdown',9,170,120,true);
  send('pointerup',9,220,170);
  assert.equal(selected.length,1);
  assert.equal(position()[2],40);
  send('pointerdown',10,211,141);
  send('pointercancel',10,211,141);
  assert.equal(selected.length,1);
  assert.deepEqual(taps,[]);
});

test('pinch moves the midpoint with both fingers and resumes pan without a tap',()=>{
  const {send,taps,position}=surface();
  send('pointerdown',1,160,140);
  send('pointerdown',2,260,140);
  send('pointermove',1,130,160);
  send('pointermove',2,330,160);
  assert.deepEqual(position(),[-1,1,20]);
  send('pointerup',2,330,160);
  send('lostpointercapture',2,330,160);
  send('pointermove',1,150,120);
  assert.deepEqual(position(),[-2,-1,20]);
  send('pointerup',1,150,120);
  send('click',1,150,120);
  assert.deepEqual(taps,[]);
  for(const type of ['pointerdown','pointerup','click'])send(type,3,210,140);
  assert.deepEqual(taps,[[-2,-1]]);
});

test('box zoom clips a reverse drag to the canvas and discards cancelled selections',()=>{
  const {send,boxes,taps,position}=surface();
  send('pointerdown',1,210,140,true);
  send('pointermove',1,0,0);
  assert.equal([...boxes][0].style.width,'200px');
  send('pointerup',1,0,0);
  send('click',1,0,0);
  assert.equal(boxes.size,0);
  assert.deepEqual(position(),[-10,6,20]);
  send('pointerdown',2,100,100,true);
  send('pointermove',2,140,144);
  send('pointercancel',2,140,144);
  assert.deepEqual(position(),[-10,6,20]);
  assert.equal(boxes.size,0);
  assert.deepEqual(taps,[]);
});

test('an off-centre pinch preserves the cell at its midpoint up to the scale limit',()=>{
  const {send,position,canvas}=surface();
  send('pointerdown',1,300,100);
  send('pointerdown',2,320,100);
  send('pointermove',1,210,100);
  send('pointermove',2,410,100);
  const [x,y,u]=position();
  assert.equal(u,40);
  assert.equal(x+100/u,10);
  assert.equal(y+40/u,4);
  send('pointerup',1,210,100);
  send('pointerup',2,410,100);
  canvas.onwheel({ctrlKey:true,deltaY:1,preventDefault:()=>assert.fail()});
  assert.deepEqual(position(),[x,y,u]);
});

test('shadeGPU falls back cleanly when WebGL2 is absent or the expression uses non-spatial variables',()=>{
  const coords=readFileSync(new URL('../coordinates.js',import.meta.url),'utf8');
  const {shadeGPU,shade}=runInNewContext(coords+'\n'+field+'\noccViewport',{window:{devicePixelRatio:1}});
  const rects=[];
  const ctx={canvas:{width:20,height:20},globalAlpha:1,fillStyle:'#000000',
    fillRect(...r){rects.push(r);}};
  const f={cx:0,cy:0,u:10,w:20,h:20};
  assert.equal(shadeGPU(ctx,f,{radius:4,low:'#000000',high:'#ffffff',opacity:.8,source:'0.5 + 0.5 * sin(x)'}),false);
  assert.equal(shadeGPU(ctx,f,{radius:4,low:'#000000',high:'#ffffff',opacity:.8,source:'env + n'}),false);
  shade(ctx,f,{radius:1,low:'#000000',high:'#ffffff',opacity:.5,source:'0.5',sample:()=>0.5});
  assert.ok(rects.length>0);
});

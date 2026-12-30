import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const read=name=>readFileSync(new URL('../world-'+name+'.js',import.meta.url),'utf8');
const {WorldPaint:P,WorldSpace:S,WorldHabitat:H}=runInNewContext(
  ['grid','space','habitat','paint'].map(read).join('\n')+'\n({WorldPaint,WorldSpace,WorldHabitat})'
);
test('map and legend share the five palette stops, including clamped ends',()=>{
  const colors=P.palette('lagoon');
  for(let i=0;i<=4;i++)assert.equal(P.ramp(colors,i/4),colors[i]);
  assert.equal(P.ramp(colors,-1),colors[0]);
  assert.equal(P.ramp(colors,2),colors[4]);
});
function surface(){
  const marks=[],styles=[];
  function finite(...args){assert.ok(args.every(Number.isFinite),'nonfinite canvas coordinate');}
  function color(v){assert.match(v,/^#[\da-f]{6}(?:[\da-f]{2})?$/i);}
  const ctx={
    save(){styles.push([this.fillStyle,this.strokeStyle,this.lineWidth]);},
    restore(){[this.fillStyle,this.strokeStyle,this.lineWidth]=styles.pop();},
    beginPath(){},closePath(){},
    lineTo(x,y){finite(x,y);marks.push(['point',x,y]);},
    ellipse(...args){
      finite(...args);assert.ok(args[2]>=0&&args[3]>=0);marks.push(['oval',...args]);
    },
    createRadialGradient(...args){
      finite(...args);marks.push(['gradient',...args]);
      return {addColorStop(stop,tint){color(tint);marks.push(['stop',stop,tint]);}};
    },
    fill(){if(typeof this.fillStyle==='string')color(this.fillStyle);marks.push(['fill',this.fillStyle]);},
    stroke(){color(this.strokeStyle);assert.ok(this.lineWidth>0);marks.push(['line',this.strokeStyle,this.lineWidth]);},
    fillRect(...args){finite(...args);marks.push(['rect',...args]);}
  };
  return {ctx,marks,styles};
}
const four=['lagoon','ink','dusk','custom'];
const params=Object.freeze({yaw:-.43,pitch:.73,relief:.7,slice:-1,zoom:1,panX:0,panY:0,selected:-1,
  gridWidth:0,gridColor:'#193e48',theme:'lagoon',mode:'art',curve:v=>v,delta:[],
  colors:['#123456','#874212','#832674','#03acbe','#f0fafd']});
function render(space,state,patch={},w=800,h=560){
  const {ctx,marks,styles}=surface();
  const hits=P.draw(ctx,w,h,space,state,{...params,...patch});
  assert.equal(styles.length,0);
  return {marks,hits};
}

test('painter follows real projection order and supports hidden layers and narrow viewports',()=>{
  for(const kind of ['square','hex','voronoi','sphere','volume']){
    const space=S.make(kind,9,39),state=H.start(space);
    for(const slice of kind==='volume'?[-1,1]:[-1]){
      const faces=S.project(space,params.yaw,params.pitch,state.height,params.relief,slice);
      for(const mode of ['art','graph','water','delta']){
        const {hits}=render(space,state,{slice,mode,delta:state.toxin,selected:faces[0].id},312,218);
        assert.deepEqual(Array.from(hits,h=>h.id),Array.from(faces,f=>f.id));
        for(const {points,x,y} of hits){
          assert.ok(x>=0&&y>=0&&x<=312&&y<=218);
          assert.ok(points.every(([a,b])=>a>=0&&b>=0&&a<=312&&b<=218));
        }
        const last=hits.at(-1);
        assert.equal(P.pick(hits,last.x,last.y),last.id);
        assert.equal(P.pick(hits,0,0),-1);
      }
    }
  }
});

test('clicks follow the visually nearest surface, including ledges and camera translation',()=>{
  const space=S.make('square',7,5),state=H.start(space);
  const top={yaw:0,pitch:0,mode:'grass'};
  const {hits}=render(space,state,top);
  const moved=render(space,state,{...top,panX:.16,panY:-.1}).hits;
  for(const {id,x,y} of hits){
    assert.equal(P.pick(hits,x,y),id);
    assert.equal(P.pick(moved,x+128,y-56),id);
  }
  const {hits:sloped}=render(space,state,{yaw:0,mode:'height'});
  const near=sloped.at(-1),face=near.sides[0];
  const center=k=>face.reduce((sum,p)=>sum+p[k],0)/face.length;
  assert.equal(P.pick(sloped,center(0),center(1)),near.id);
  assert.equal(P.pick([...hits,{...hits[0],id:111}],hits[0].x,hits[0].y),111);
  assert.equal(P.draw(null,0,1,space,state,params).length,0);
});

test('overlapping volume slices still select the front layer, or the chosen cut',()=>{
  const space=S.make('volume',7,9),state=H.start(space),stride=space.size**2;
  const options={mode:'water',pitch:0,yaw:0};
  const combined=render(space,state,options),single=render(space,state,{...options,slice:0});
  assert.ok(combined.marks.length<single.marks.length*space.layers);
  for(const {id,x,y} of single.hits){
    assert.equal(P.pick(single.hits,x,y),id);
    assert.equal(P.pick(combined.hits,x,y),id+(space.layers-1)*stride);
  }
  const {marks}=render(space,state,{...options,mode:'graph'});
  const edges=space.cells.reduce((n,c)=>n+c.neighbors.length,0)/2;
  assert.equal(marks.filter(m=>m[0]==='line').length,edges);
});

test('each heat map reads the named field at the displayed id, with bounded custom colors and fallback',()=>{
  const space=S.make('hex',6,4),state=H.start(space),colors=params.colors;
  const delta=state.light.map(v=>1-v);
  for(const mode of [...H.fields,'delta','graph','art']){
    const values=mode==='delta'?delta:['graph','art'].includes(mode)?state.grass:state[mode],seen=[];
    render(space,state,{mode,delta,curve:(value,id)=>{seen.push(id);assert.equal(value,values[id]);return value;}});
    assert.equal(new Set(seen).size,space.cells.length);
  }
  const patch={mode:'water',theme:'custom',pitch:0,yaw:0};
  const frame=curve=>render(space,state,{...patch,curve}).marks.filter(m=>m[0]==='fill').map(m=>m[1]);
  assert.deepEqual(frame(()=>NaN),frame(v=>v));
  assert.ok(frame(()=>-1).every(v=>v===colors[0]));
  assert.ok(frame(()=>2).every(v=>v===colors[4]));
  assert.deepEqual(frame((v,id)=>id%5/4),Array.from(space.cells,c=>colors[c.id%5]));
  const grid=render(space,state,{...patch,gridColor:'#dd1100',gridWidth:2.2}).marks;
  assert.equal(grid.filter(m=>m[0]==='line'&&m[1]==='#dd1100'&&m[2]===2.2).length,space.cells.length);
});

test('style, moving vegetation and animal marks are deterministic and never write to the habitat',()=>{
  const space=S.make('voronoi',9,39),state=H.start(space),before=structuredClone({space,state});
  const standard=P.palette('lagoon');
  standard[0]='#ff0000';
  assert.notEqual(P.palette('lagoon')[0],standard[0]);
  const draw=(theme,source=state)=>JSON.stringify(render(space,source,{theme}).marks);
  const trace=four.map(theme=>draw(theme));
  assert.equal(new Set(trace).size,4);
  assert.notEqual(trace[0],draw('lagoon',{...state,tick:51}));
  for(const key of ['grass','water','wolf','grazer']){
    assert.notEqual(trace[0],draw('lagoon',{...state,[key]:state[key].map(()=>1)}));
  }
  assert.equal(trace[0],draw('lagoon'));
  assert.deepEqual(structuredClone({space,state}),before);
});

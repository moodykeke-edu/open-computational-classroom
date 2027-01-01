"use strict";

const VoyagesPen = (() => {
  const path = (d,fill,stroke="none",w=1,attrs="") =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${attrs}/>`;
  const stroke = (d,color,w=1,attrs="") => path(d,"none",color,w,attrs);
  const use = (id,x,y,s=1,a=0) => `<use href="#${id}" transform="translate(${x} ${y}) rotate(${a}) scale(${s})"/>`;
  const dot = (x,y,r,color,edge="none",w=1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${edge}" stroke-width="${w}"/>`;
  const label = (x,y,text,size=19,color="#1e3e36",anchor="middle",halo="#fff5d7") =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${color}" font-weight="bold" stroke="${halo}" stroke-width="4.4" paint-order="stroke" stroke-linejoin="round">${text}</text>`;
  return {path,stroke,use,dot,label};
})();

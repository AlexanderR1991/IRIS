import {sunPosition,auroraValue} from './space.js';
import { DEG, clamp, project } from './geo.js';

// Convert the two local equirectangular maps once. Night colour is enhanced for contrast.
export function prepareTexture(image, night) {
  const {width:w, height:h} = image;
  const buffer = document.createElement('canvas');
  buffer.width = w;
  buffer.height = h;
  const ctx = buffer.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0,0,w,h).data;
  if (night) {
    for (let i=0; i<pixels.length; i+=4) {
      const r=pixels[i], g=pixels[i+1], b=pixels[i+2];
      const light = Math.max(0, r-0.18*b);
      pixels[i] = 4 + r*1.35 + light*0.68;
      pixels[i+1] = 14 + g*1.46 + light*0.35;
      pixels[i+2] = 29 + b*1.47;
    }
  }
  buffer.width = buffer.height = 1;
  return {w,h,pixels};
}

// Inverse-project visible pixels only, including when zoom crops the sphere.
// The interactive pass samples at reduced resolution. At rest use bilinear filtering.
export function paintSurface(image, texture, lat, lon, cx, cy, radius, fast, field={}) {
  const sun=field.solar?project(sunPosition(field.time),{lat,lon}):null;
  const {w,h,pixels:src} = texture;
  const {width, height, data:out} = image;
  const a=lat*DEG, sin=Math.sin(a), cos=Math.cos(a);
  const u0 = (lon/360 + 1.5)*w, scale=w/(2*Math.PI);
  for (let j=0; j<height; j++) {
    const y = (j+0.5-cy)/radius;
    const edge = 1-y*y;
    if (edge<=0) continue;
    const dx=Math.sqrt(edge)*radius;
    const left=Math.max(0, Math.ceil(cx-dx-0.5));
    const right=Math.min(width, Math.floor(cx+dx-0.5)+1);
    for (let i=left; i<right; i++) {
      const x = (i+0.5-cx)/radius;
      const z = Math.sqrt(Math.max(0,edge-x*x));
      const u = (u0 + scale*Math.atan2(x,z*cos+y*sin)) % w;
      const v = clamp(h*0.5 - scale*Math.asin(clamp(z*sin-y*cos,-1,1)),0,h-1);
      const target = 4*(j*width+i);
      if (fast) {
        const s=4*((v|0)*w+(u|0));
        out[target]=src[s]; out[target+1]=src[s+1]; out[target+2]=src[s+2];
      } else {
        const col=Math.floor(u-0.5), row=clamp(Math.floor(v-0.5),0,h-1);
        const f=u-0.5-col, t=Math.max(0,v-0.5-row);
        const s=4*(row*w+(col+w)%w);
        const next=4*(row*w+(col+1)%w);
        const stride = row===h-1 ? 0 : 4*w;
        for (let k=0;k<3;k++) {
          const s0 = src[s+k]+f*(src[next+k]-src[s+k]);
          const s1 = src[s+stride+k]+f*(src[next+stride+k]-src[s+stride+k]);
          out[target+k]=s0+(s1-s0)*t;
        }
      }
      if(sun){
        // Dot product with the solar vector in camera space. Blend at the terminator.
        const altitude=x*sun.x+y*sun.y+z*sun.z;
        const day=clamp(.5+altitude*7,0,1);
        const dusk=Math.max(0,1-Math.abs(altitude)*32);
        const brightness=.42+.74*day;
        out[target]=out[target]*brightness+21*day+95*dusk;
        out[target+1]=out[target+1]*brightness+15*day+62*dusk;
        out[target+2]=out[target+2]*(brightness+.13)+9*dusk;
      }
      if(field.aurora){
        const level=auroraValue(field.aurora,360*u/w,180*v/h);
        // Square-root opacity lets the weaker edge of an oval remain visible.
        if(level>0){
          const alpha=Math.min(.91,Math.sqrt(level*.014))*Math.min(1,level/12);
          const hot=clamp((level-12)/46,0,1);
          out[target]=out[target]*(1-alpha)+alpha*(41+214*hot);
          out[target+1]=out[target+1]*(1-alpha)+alpha*(255-Math.max(0,level-48)*3.6);
          out[target+2]=out[target+2]*(1-alpha)+alpha*(160-107*hot);
        }
      }
      out[target+3]=255;
    }
  }
}

export function drawEarth(canvas,texture,view,box,fast,field) {
  const {cx,cy,r,w,h}=box;
  const x = Math.max(0,Math.floor(cx-r)), y=Math.max(0,Math.floor(cy-r));
  const width = Math.min(w,Math.ceil(cx+r))-x, height = Math.min(h,Math.ceil(cy+r))-y;
  const scale = Math.min(window.devicePixelRatio || 1, (fast ? 510 : 1510)/Math.max(width,height));
  canvas.style.cssText = 'left:'+x+'px;top:'+y+'px;width:'+width+'px;height:'+height+'px';
  canvas.width = Math.round(width*scale);
  canvas.height = Math.round(height*scale);
  const ctx=canvas.getContext('2d');
  const buf=ctx.createImageData(canvas.width,canvas.height);
  paintSurface(buf,texture,view.lat,view.lon,(cx-x)*scale,(cy-y)*scale,r*scale,fast,field);
  ctx.putImageData(buf,0,0);
}

export function overlay(canvas,view,box,grid) {
  const {cx,cy,r,w,h} = box, dpr = Math.min(devicePixelRatio,2);
  if (canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)) {
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.clip();
  const shade=ctx.createLinearGradient(cx-r*.6,cy-r,cx+r*.5,cy+r);
  shade.addColorStop(0,'#4e9cec40');
  shade.addColorStop(.42,'#3166a000');
  shade.addColorStop(.85,'#02091e45');
  shade.addColorStop(1,'#010517a8');
  ctx.fillStyle=shade; ctx.fillRect(0,0,w,h);
  if (grid) {
    const stroke = (meridian, value) => {
      ctx.beginPath();
      let inView=false;
      const bound=meridian ? 90 : 180;
      for(let i=-bound;i<=bound;i+=1) {
        const p=project(meridian?{lat:i,lon:value}:{lat:value,lon:i},view);
        if(p.z>0) ctx[inView?'lineTo':'moveTo'](cx+p.x*r,cy+p.y*r);
        inView=p.z>0;
      }
      ctx.strokeStyle=value===0 ? '#bce6ff69':'#bce6ff35';
      ctx.lineWidth=value===0 ? 1 : .75;
      ctx.stroke();
    };
    for(let lon=-180;lon<180;lon+=15) stroke(true,lon);
    for(let lat=-75;lat<=75;lat+=15) stroke(false,lat);
  }
  const air = ctx.createRadialGradient(cx,cy,r*.7,cx,cy,r);
  for (const [pos,color] of [[0,'#1053a100'],[.60,'#1064cf18'],[.88,'#158bf33a'],[.972,'#42b5ff8a'],[1,'#bef4ffef']]) air.addColorStop(pos,color);
  ctx.fillStyle=air; ctx.fillRect(0,0,w,h);
  ctx.restore();
}

export function sky(canvas, w, h) {
  const ctx=canvas.getContext('2d'), dpr=Math.min(devicePixelRatio,2);
  canvas.width=w*dpr; canvas.height=h*dpr; ctx.scale(dpr,dpr);
  let seed=127;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<w*h/1150;i++){
    const x=random()*w,y=random()*h,s=random()**5;
    ctx.fillStyle='rgba(186,221,255,'+(.12+random()*.42)+')';
    ctx.beginPath(); ctx.arc(x,y,.32+s*.73,0,Math.PI*2); ctx.fill();
    if(s>.95){
      const f=ctx.createRadialGradient(x,y,0,x,y,5);
      f.addColorStop(0,'#88bdff38');f.addColorStop(1,'#88bdff00');
      ctx.fillStyle=f;ctx.fillRect(x-5,y-5,10,10);
    }
  }
}

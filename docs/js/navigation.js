import { home, wrap, clamp, DEG, geographic } from './geo.js';
import { drawEarth, overlay, sky, prepareTexture } from './earth.js';

const $ = id => document.getElementById(id);
const small = matchMedia('(max-width:790px), (max-height:530px)');
const phone = matchMedia('(max-width:640px) and (min-height:531px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function mountGlobe({renderPins, coordinates, onReset, message, fields}) {
  const view = {...home}, box = {};
  const textures = {}, stage = $('stage');
  let style='night', grid=false, spinning=false, animation=0, frame=0, idle;
  const pointers = new Map();
  let dragged=false, lastPinch=0;
  function refresh(fast=false) {
    const {w,h,cx,cy,base}=box;
    const r=box.r=base*view.zoom;
    $('halo').style.cssText='left:'+(cx-r)+'px;top:'+(cy-r)+'px;width:'+2*r+'px;height:'+2*r+'px';
    if (textures[style]) drawEarth($('earth'),textures[style],view,box,fast,fields());
    overlay($('surface'),view,box,grid);
    renderPins(view,box);
    $('pos').textContent=coordinates(view);
    $('out').disabled=view.zoom<=.65;
    $('in').disabled=view.zoom>=9;
  }
  function queue() {
    if(!frame) frame=requestAnimationFrame(()=>{frame=0;refresh(true);});
    clearTimeout(idle);
    idle=setTimeout(()=>{if(!spinning)refresh();},160);
  }
  function resize() {
    const w=stage.clientWidth, h=stage.clientHeight;
    const side=small.matches ? 0 : (w<=1030? 86 : Math.min(115,w*.065));
    const cx=w/2+side, cy=phone.matches && !$('detail').hidden ? h*.345 : h/2+(phone.matches?26:0);
    const base=phone.matches ? Math.min(w*.455,(h-236)/2) :
        Math.min(h*.405, (h-123)/2, w*.457-side, small.matches ? w*.45 : (w-382)/2);
    Object.assign(box,{w,h,cx,cy,base:Math.max(62,base)});
    sky($('sky'),w,h);
    refresh();
  }
  function stop(){
    cancelAnimationFrame(animation);
    spinning=false;
    $('rotate').setAttribute('aria-pressed','false');
  }
  function fly(target){
    stop();
    const from={...view}, delta=wrap(target.lon-from.lon), start=performance.now();
    function step(now){
      const t=reduced.matches?1:clamp((now-start)/650,0,1);
      const e=t*t*(3-2*t);
      view.lon=wrap(from.lon+delta*e);
      view.lat=from.lat+(target.lat-from.lat)*e;
      view.zoom=from.zoom+(target.zoom-from.zoom)*e;
      refresh(t<1);
      if(t<1)animation=requestAnimationFrame(step);
    }
    animation=requestAnimationFrame(step);
  }
  function zoom(factor) {
    stop(); view.zoom=clamp(view.zoom*factor,.65,9); queue();
  }
  function shift(x,y){
    view.lon=wrap(view.lon-x/box.r/DEG);
    view.lat=clamp(view.lat+y/box.r/DEG,-90,90);
    queue();
  }
  function spin(){
    if(spinning){stop();refresh();return;}
    stop();
    spinning=true;
    $('rotate').setAttribute('aria-pressed','true');
    let then=performance.now();
    function step(now){
      view.lon=wrap(view.lon+Math.min(100,now-then)*.003);
      then=now;refresh(true);
      animation=requestAnimationFrame(step);
    }
    animation=requestAnimationFrame(step);
  }
  function focus(point,zoom){
    if(phone.matches)box.cy=$('detail').hidden?box.h/2+26:box.h*.345;
    fly({...point,zoom:zoom??Math.max(1.45,view.zoom)});
  }
  const reset=()=>{onReset();fly(home);};
  $('home').onclick=reset;
  $('rotate').onclick=spin;
  $('in').onclick=()=>zoom(1.38);
  $('out').onclick=()=>zoom(1/1.38);
  $('grid').onclick=()=>{
    grid=!grid;
    $('grid').setAttribute('aria-pressed',String(grid));
    overlay($('surface'),view,box,grid);
  };
  function choose(key){
    style=key;
    for(const mode of ['night','atlas']) $(mode).setAttribute('aria-pressed',String(mode===key));
    if(textures[key]){message('');refresh();return;}
    message('loading');
    const map=new Image();
    map.onload=()=>{
      textures[key]=prepareTexture(map,key==='night');
      if(style===key){message('');refresh();}
    };
    map.onerror=()=>{
      if(style!==key) return;
      const other=key==='night'?'atlas':'night';
      if(textures[other]) choose(other);
      else if(key==='night') {choose('atlas');return;}
      message('mapError');
    };
    map.src=key==='night'?'assets/earth-night.jpg':'assets/atlas.webp';
  }
  $('night').onclick=()=>choose('night');
  $('atlas').onclick=()=>choose('atlas');

  const distance=()=>{
    const [a,b]=pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  stage.onpointerdown=e=>{
    if(e.button!==0) return;
    stop();
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    dragged=pointers.size>1;
    if(!e.target.closest('.pin')) stage.setPointerCapture(e.pointerId);
    if(pointers.size===2)lastPinch=distance();
  };
  stage.onpointermove=e=>{
    const p=pointers.get(e.pointerId);
    if(!p) return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!dragged && Math.hypot(dx,dy)<4)return;
    dragged=true;
    stage.classList.add('moving');
    stage.setPointerCapture(e.pointerId);
    p.x=e.clientX;p.y=e.clientY;
    if(pointers.size===2){
      const gap=distance();
      if(lastPinch>0 && gap>0)zoom(gap/lastPinch);
      lastPinch=gap;
    }else if(pointers.size===1)shift(dx,dy);
  };
  function release(e){
    pointers.delete(e.pointerId);
    if(!pointers.size){
      stage.classList.remove('moving');
      if(dragged)queue();
    }
  }
  stage.onpointercancel=stage.onpointerup=release;
  stage.addEventListener('click',e=>{if(dragged&&e.detail)e.stopPropagation();},true);
  stage.onwheel=e=>{
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?18:1),-200,200)*.0023));
  };
  stage.ondblclick=e=>{
    if(e.target.closest('.pin'))return;
    const p=geographic((e.clientX-box.cx)/box.r,(e.clientY-box.cy)/box.r,view);
    if(p) fly({...p,zoom:Math.min(9,view.zoom*1.65)});
  };
  stage.onkeydown=e=>{
    const actions={
      ArrowLeft:()=>shift(42,0),ArrowRight:()=>shift(-42,0),
      ArrowUp:()=>shift(0,42),ArrowDown:()=>shift(0,-42),
      '+':()=>zoom(1.3),'=':()=>zoom(1.3),'-':()=>zoom(1/1.3),Home:reset
    };
    if(Object.hasOwn(actions,e.key)){stop();e.preventDefault();actions[e.key]();}
  };
  window.addEventListener('blur',()=>{pointers.clear();stage.classList.remove('moving');});
  window.addEventListener('resize',resize);
  resize();
  choose(style);
  return {stop,center:focus,
    markers:()=>renderPins(view,box),
    refresh:()=>{
      if(phone.matches)box.cy=$('detail').hidden?box.h/2+26:box.h*.345;
      refresh();
    }
  };
}

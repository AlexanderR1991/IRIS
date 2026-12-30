import { home, wrap, clamp, DEG } from './geo.js';
import { drawEarth, overlay, sky, prepareTexture } from './earth.js';
import { GLOBE_LIMIT, MAX_Z, streetView, scaleText, zoomAt, tileLayer } from './street.js';

const $ = id => document.getElementById(id);
const small = matchMedia('(max-width:790px), (max-height:530px)');
const phone = matchMedia('(max-width:640px) and (min-height:531px)');
const desktop = matchMedia('(min-width:1031px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function mountGlobe({renderPins, coordinates, onReset, message, fields}) {
  const view = {...home,streetZoom:null}, box = {};
  const textures = {}, stage = $('stage');
  const tiles=tileLayer($('tiles'),$('retryTiles'));
  let style='night', grid=false, spinning=false, animation=0, frame=0, idle;
  const pointers = new Map();
  let dragged=false;
  const onStreet=()=>view.streetZoom!=null;
  const centreY=h=>phone.matches && !$('detail').hidden ? h*.345 : h/2+(phone.matches?26:0);

  function modes() {
    const active=onStreet();
    if(active!==stage.classList.contains('street')) {
      stage.classList.toggle('street',active);
      $('tiles').hidden=$('osm').hidden=!active;
      for(const id of ['sky','earth','surface','halo']) $(id).hidden=active;
      for(const id of ['rotate','solar','grid']) $(id).disabled=active;
      if(active)message('');
      else tiles.clear();
    }
    for(const mode of ['night','atlas']) $(mode).setAttribute('aria-pressed',String(!active&&style===mode));
    $('street').setAttribute('aria-pressed',String(active));
  }
  function refresh(fast=false) {
    const {cx,cy,base}=box;
    modes();
    if(onStreet()){
      box.r=base*GLOBE_LIMIT;
      tiles.draw(view,box,fast);
      $('scale').textContent=scaleText(view,document.documentElement.lang);
    }else{
      const r=box.r=base*view.zoom;
      $('halo').style.cssText='left:'+(cx-r)+'px;top:'+(cy-r)+'px;width:'+2*r+'px;height:'+2*r+'px';
      if(textures[style])drawEarth($('earth'),textures[style],view,box,fast,fields());
      overlay($('surface'),view,box,grid);
    }
    renderPins(view,box);
    $('pos').textContent=coordinates(view);
    $('out').disabled=view.zoom<=.65;
    $('in').disabled=view.streetZoom>=MAX_Z;
  }
  function queue() {
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;refresh(true);});
    clearTimeout(idle);
    idle=setTimeout(()=>{if(!spinning)refresh();},130);
  }
  function resize() {
    const w=stage.clientWidth, h=stage.clientHeight;
    if(!w||!h)return;
    const side=small.matches ? 0 : Math.min(w*.17,desktop.matches?118:96);
    const cx=w/2+side, cy=centreY(h);
    const base=phone.matches ? Math.min(w*.455,(h-236)/2) :
        Math.min(h*.405,(h-123)/2,small.matches ? w*.45 : w/2-side-76);
    Object.assign(box,{w,h,cx,cy,base:Math.max(62,base)});
    if(onStreet())Object.assign(view,streetView(view,view.streetZoom,box));
    sky($('sky'),w,h);
    refresh();
  }
  function stop(){
    cancelAnimationFrame(animation);
    spinning=false;
    $('rotate').setAttribute('aria-pressed','false');
  }
  function backToGlobe(){
    view.streetZoom=null;
    view.zoom=GLOBE_LIMIT;
  }
  function fly(target){
    stop();
    if(onStreet())backToGlobe();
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
  function zoom(factor,from,to) {
    stop();
    Object.assign(view,zoomAt(view,box,factor,from,to));
    queue();
  }
  function stepZoom(direction) {
    // Buttons land on native raster levels, even after a fractional pinch.
    const z=view.streetZoom;
    if(z==null)return zoom(1.38**direction);
    zoom(2**((direction>0?Math.floor(z)+1:Math.ceil(z)-1)-z));
  }
  function shift(x,y){
    if(onStreet()){
      const {cx,cy}=box;
      zoom(1,{x:cx,y:cy},{x:cx+x,y:cy+y});
      return;
    }
    const r=box.base*view.zoom;
    view.lon=wrap(view.lon-x/r/DEG/Math.max(.15,Math.cos(view.lat*DEG)));
    view.lat=clamp(view.lat+y/r/DEG,-90,90);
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
  function street(point=view,z=13){
    stop();
    box.cy=centreY(box.h);
    Object.assign(view,streetView(point,z,box));
    refresh();
  }
  function focus(point,zoom){
    if(onStreet() && zoom==null)return street(point,view.streetZoom);
    box.cy=centreY(box.h);
    fly({...point,zoom:clamp(zoom??Math.max(1.45,view.zoom),.65,GLOBE_LIMIT)});
  }
  $('retryTiles').onclick=()=>{if(onStreet())tiles.retryFailed(view,box);};
  const reset=()=>{onReset();fly(home);};
  $('home').onclick=reset;
  $('rotate').onclick=spin;
  $('in').onclick=()=>stepZoom(1);
  $('out').onclick=()=>stepZoom(-1);
  $('grid').onclick=()=>{
    grid=!grid;
    $('grid').setAttribute('aria-pressed',String(grid));
    overlay($('surface'),view,box,grid);
  };
  function choose(key){
    if(onStreet())backToGlobe();
    style=key;
    if(textures[key]){message('');refresh();return;}
    refresh();
    message('loading');
    const map=new Image();
    map.onload=()=>{
      textures[key]=prepareTexture(map,key==='night');
      if(style===key && !onStreet()){message('');refresh();}
    };
    map.onerror=()=>{
      if(style!==key || onStreet()) return;
      const other=key==='night'?'atlas':'night';
      if(textures[other]) choose(other);
      else if(key==='night') {choose('atlas');return;}
      message('mapError');
    };
    map.src=key==='night'?'assets/earth-night.jpg':'assets/atlas.webp';
  }
  $('night').onclick=()=>choose('night');
  $('atlas').onclick=()=>choose('atlas');

  const position=e=>{
    const rect=stage.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  };
  const pinch=()=>{
    const [a,b]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.hypot(a.x-b.x,a.y-b.y)};
  };
  stage.onpointerdown=e=>{
    if(e.button!==0) return;
    stop();
    pointers.set(e.pointerId,position(e));
    dragged=pointers.size>1;
    if(!e.target.closest('.pin')) stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove=e=>{
    const p=pointers.get(e.pointerId);
    if(!p) return;
    const next=position(e),dx=next.x-p.x,dy=next.y-p.y;
    if(!dragged && Math.hypot(dx,dy)<4)return;
    dragged=true;
    stage.classList.add('moving');
    stage.setPointerCapture(e.pointerId);
    const before=pointers.size===2?pinch():null;
    pointers.set(e.pointerId,next);
    if(before){
      const after=pinch();
      if(before.gap>0 && after.gap>0)zoom(after.gap/before.gap,before,after);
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
    const delta=clamp(e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?box.h:1),-200,200);
    zoom(Math.exp(-delta*(e.ctrlKey ? .009 : .0035)),position(e));
  };
  stage.ondblclick=e=>{
    if(e.target.closest('.pin'))return;
    zoom(e.shiftKey ? .5 : 2,position(e));
  };
  stage.onkeydown=e=>{
    const actions={
      ArrowLeft:()=>shift(42,0),ArrowRight:()=>shift(-42,0),
      ArrowUp:()=>shift(0,42),ArrowDown:()=>shift(0,-42),
      '+':()=>stepZoom(1),'=':()=>stepZoom(1),'-':()=>stepZoom(-1),Home:reset
    };
    if(Object.hasOwn(actions,e.key)){stop();e.preventDefault();actions[e.key]();}
  };
  window.addEventListener('blur',()=>{pointers.clear();stage.classList.remove('moving');});
  window.addEventListener('resize',resize);
  new ResizeObserver(()=>{
    if(box.w!==stage.clientWidth || box.h!==stage.clientHeight)resize();
  }).observe(stage);
  resize();
  choose(style);
  return {stop,center:focus,street,resize,
    getView:()=>({view:{...view},box:{...box}}),
    markers:()=>renderPins(view,box),
    refresh:()=>{
      box.cy=centreY(box.h);
      refresh();
    }
  };
}

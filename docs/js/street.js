import {clamp, wrap, DEG, geographic, worldSize, mercatorY, latitudeAt} from './geo.js';

export const GLOBE_LIMIT=9, MAX_Z=19;
const worldMin=box=>Math.max(box.w*1.5,box.h*1.5,2048);
const minimumZ=box=>Math.log2(worldMin(box)/256);

// At the projection change match the local ground resolution at the globe centre.
// Web Mercator stretches distances by 1/cos(latitude).
export function startZ(lat,box) {
  const size=2*Math.PI*box.base*GLOBE_LIMIT*Math.cos(lat*DEG);
  return Math.log2(Math.max(size,worldMin(box))/256);
}

export function streetView(point,z,box) {
  const streetZoom=clamp(z,minimumZ(box),MAX_Z);
  // Keep the focus near the pole. Annotate unmapped caps instead of drifting
  // several degrees towards the equator just to fill the whole viewport.
  const y=mercatorY(point.lat);
  const boundary=startZ(point.lat,box);
  return {lat:latitudeAt(y),lon:wrap(point.lon),zoom:GLOBE_LIMIT+streetZoom,streetZoom,boundary};
}

export function locationAt(view,box,{x,y}) {
  const dx=x-box.cx,dy=y-box.cy;
  if(view.streetZoom==null){
    const r=box.base*view.zoom;
    return geographic(dx/r,dy/r,view);
  }
  const size=worldSize(view.streetZoom);
  return {lon:wrap(view.lon+360*dx/size),lat:latitudeAt(mercatorY(view.lat)+dy/size)};
}

// Invert the camera rotation with a known world point and screen position.
// Near a pole either of two camera latitudes may give the same projection.
function globeAnchor(target,anchor,x,y,base) {
  const r=base*target.zoom, u=x/r,v=y/r;
  if (u*u+v*v>=1) return target;
  const depth=Math.sqrt(1-u*u-v*v);
  const tilt=Math.atan2(v,depth);
  const a=Math.asin(clamp(Math.sin(anchor.lat*DEG)/Math.hypot(v,depth),-1,1));
  let best=Infinity, result=target;
  for (const angle of [tilt+a,tilt+Math.PI-a,tilt-Math.PI-a]) {
    if (Math.abs(angle)>Math.PI/2+1e-8)continue;
    const lat=clamp(angle/DEG,-90,90);
    const lon=wrap(anchor.lon-Math.atan2(u,depth*Math.cos(angle)+v*Math.sin(angle))/DEG);
    const cost=Math.abs(target.lat-lat)+Math.abs(wrap(target.lon-lon));
    if (cost<best) {best=cost; result={...target,lat,lon};}
  }
  return result;
}

// from/to are stage pixels, so the same operation handles wheel and moving pinches.
export function zoomAt(view,box,factor,from,to=from) {
  const anchor=from && locationAt(view,box,from);
  // Freeze the transition scale for a wheel gesture, even if an off-centre
  // cursor moves the camera to a different latitude. Recompute it on a pan.
  const boundary=view.streetZoom==null ? startZ(view.lat,box) : view.boundary;
  let zoom, z;
  if (view.streetZoom==null) {
    zoom=clamp(view.zoom*factor,.65,Infinity);
    if (zoom>GLOBE_LIMIT) z=boundary+Math.log2(zoom/GLOBE_LIMIT);
  } else {
    z=view.streetZoom+Math.log2(factor);
    if (factor<1 && z<=boundary) {
      // Panning a long way north or south can change the transition level.
      zoom=clamp(GLOBE_LIMIT*2**(z-Math.min(boundary,view.streetZoom)),.65,GLOBE_LIMIT);
      z=null;
    }
  }
  const dx=to?to.x-box.cx:0, dy=to?to.y-box.cy:0;
  if(z==null) {
    const next={lat:view.lat,lon:view.lon,zoom,streetZoom:null,boundary:null};
    return anchor ? globeAnchor(next,anchor,dx,dy,box.base) : next;
  }
  if(!anchor) return {...streetView(view,z,box),boundary};
  const size=worldSize(clamp(z,minimumZ(box),MAX_Z));
  const result=streetView({lon:anchor.lon-360*dx/size,lat:latitudeAt(mercatorY(anchor.lat)-dy/size)},z,box);
  if(factor!==1)result.boundary=boundary;
  return result;
}

export function scaleText(view,lang) {
  const meters=2*Math.PI*6378137*Math.cos(view.lat*DEG)/worldSize(view.streetZoom);
  const value=meters>=1000?meters/1000:meters;
  const n=new Intl.NumberFormat(lang,{maximumSignificantDigits:2});
  const zoom=new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(view.streetZoom);
  return 'z '+zoom+' · '+n.format(value)+(meters>=1000?' km/px':' m/px');
}

// Only cells intersecting the current viewport. Raw columns can be negative at 180°.
export function visibleTiles(view,box,z=Math.round(view.streetZoom)) {
  const n=2**z, size=worldSize(view.streetZoom), side=size/n;
  const x0=box.cx-(view.lon+180)/360*size;
  const y0=box.cy-mercatorY(view.lat)*size;
  const top=Math.max(0,Math.floor(-y0/side)), bottom=Math.min(n,Math.ceil((box.h-y0)/side));
  const left=Math.floor(-x0/side), right=Math.ceil((box.w-x0)/side);
  const tiles=[];
  for(let i=left;i<right;i++)for(let y=top;y<bottom;y++){
    const x=(i%n+n)%n;
    const l=Math.round(x0+i*side), t=Math.round(y0+y*side);
    const w=Math.round(x0+(i+1)*side)-l, h=Math.round(y0+(y+1)*side)-t;
    if(l>=box.w || t>=box.h || l+w<=0 || t+h<=0) continue;
    tiles.push({z,x,y,l,t,w,h,key:z+'/'+x+'/'+y});
  }
  return tiles;
}

export function tileLayer(container,retry) {
  const cells=new Map();
  let current;
  const cap=document.createElement('span');
  cap.className='polarLimit';
  function polarLimit(view,box){
    const size=worldSize(view.streetZoom);
    const top=box.cy-mercatorY(view.lat)*size;
    const bottom=box.h-size-top;
    const gap=Math.round(Math.max(top,bottom));
    if(gap<=0){cap.remove();return;}
    cap.style.cssText=(top>0?'top':'bottom')+':0;height:'+gap+'px';
    cap.textContent=gap<38?'':(document.documentElement.lang==='en'?'Street map ends at 85.05°':'Straßenkarte endet bei 85,05°');
    if(!cap.parentNode)container.append(cap);
  }
  function failed() {
    retry.hidden=![...cells.values()].some(c=>c.z===current && c.error);
  }
  function clear() {
    cells.clear();
    container.replaceChildren();
    retry.hidden=true;
  }
  // Existing images stay registered to their geographic rectangle while moving.
  // Wait for input to settle before asking the server for the new viewport.
  function draw(view,box,moving) {
    current=Math.round(view.streetZoom);
    polarLimit(view,box);
    const keep=new Set();
    const levels=new Set([current,...[...cells.values()].map(c=>c.z)]);
    for(const z of levels) {
      // Avoid both gigantic scaled images and iterating over tiny obsolete tiles.
      if(z>current+1 || z<current-4)continue;
      for(const tile of visibleTiles(view,box,z)) {
        const {key,l,t,w,h}=tile;
        let cell=cells.get(key);
        if(!cell && z===current && !moving) {
          const image=document.createElement('img');
          image.alt='';
          image.draggable=false;
          image.hidden=true;
          image.referrerPolicy='strict-origin-when-cross-origin';
          cell={image,z,error:false};
          cells.set(key,cell);
          image.onload=()=>{image.hidden=false;};
          image.onerror=()=>{cell.error=true;failed();};
          container.append(image);
          image.src='https://tile.openstreetmap.org/'+key+'.png';
        }
        if(!cell)continue;
        keep.add(key);
        cell.image.style.cssText='position:absolute;left:'+l+'px;top:'+t+'px;width:'+w+
          'px;height:'+h+'px;z-index:'+(z===current?1:0);
      }
    }
    for(const [key,cell] of cells)if(!keep.has(key)){
      cell.image.remove();
      cells.delete(key);
    }
    failed();
  }
  function retryFailed(view,box) {
    for(const [key,cell] of cells)if(cell.error){
      cell.image.remove();
      cells.delete(key);
    }
    draw(view,box,false);
  }
  container.style.isolation='isolate';
  return {draw,clear,retryFailed};
}

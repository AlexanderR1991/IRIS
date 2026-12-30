// Orthographic projection on a unit sphere. Angles in degrees, screen y positive down.
export const DEG = Math.PI / 180;
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const wrap = degrees => ((degrees + 180) % 360 + 360) % 360 - 180;
export const home = Object.freeze({lat: 31, lon: 12, zoom: 1});

export function project(point, view) {
  const phi = point.lat * DEG, d = (point.lon-view.lon) * DEG;
  const c = Math.cos(phi), a = view.lat * DEG;
  return {
    x: c * Math.sin(d),
    y: Math.sin(a)*c*Math.cos(d) - Math.cos(a)*Math.sin(phi),
    z: Math.sin(a)*Math.sin(phi) + Math.cos(a)*c*Math.cos(d)
  };
}

export function geographic(x, y, view) {
  const r2 = x*x+y*y;
  if (r2 > 1) return null;
  const z = Math.sqrt(1-r2), a = view.lat*DEG;
  return {
    lat: Math.asin(clamp(z*Math.sin(a)-y*Math.cos(a), -1, 1)) / DEG,
    lon: wrap(view.lon + Math.atan2(x, z*Math.cos(a)+y*Math.sin(a))/DEG)
  };
}

// Normalized Web Mercator. Polar caps have no street-map coordinates.
export const MERCATOR_LIMIT = Math.atan(Math.sinh(Math.PI))/DEG;
export const worldSize = zoom => 256 * 2**zoom;
export const mercatorY = lat => clamp(.5 - Math.asinh(Math.tan(clamp(lat,-MERCATOR_LIMIT,MERCATOR_LIMIT)*DEG))/(2*Math.PI),0,1);
export const latitudeAt = y => Math.atan(Math.sinh(Math.PI*(1-2*clamp(y,0,1))))/DEG;

// Feed filtering, pins and clustering all share the current map projection.
export function pixel(point,view,{cx,cy,r,w,h},padding=0) {
  let x,y;
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return {x:NaN,y:NaN,visible:false};
  if (view.streetZoom != null) {
    if (Math.abs(point.lat)>MERCATOR_LIMIT) return {x:NaN,y:NaN,visible:false};
    const size=worldSize(view.streetZoom);
    x=cx+wrap(point.lon-view.lon)*size/360;
    y=cy+(mercatorY(point.lat)-mercatorY(view.lat))*size;
  } else {
    const p=project(point,view);
    if (p.z<=0) return {x:NaN,y:NaN,visible:false};
    x=cx+p.x*r;
    y=cy+p.y*r;
  }
  return {x,y,visible:x>=-padding && x<=w+padding && y>=-padding && y<=h+padding};
}

// Group only near neighbours in screen space. A group never changes geographic coordinates.
export function groupPoints(points, view, box, gap) {
  const groups = [];
  for (const point of points) {
    const {x,y,visible} = pixel(point,view,box,gap);
    if (!visible) continue;
    const group = groups.find(g => (g.x-x)**2 + (g.y-y)**2 < gap*gap);
    if (group) group.items.push(point);
    else groups.push({x,y,items:[point]});
  }
  return groups;
}

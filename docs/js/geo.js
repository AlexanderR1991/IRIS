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

// Group only near neighbours in screen space. A group never changes geographic coordinates.
export function groupPoints(points, view, {cx, cy, r, w, h}, gap) {
  const groups = [];
  for (const point of points) {
    const p = project(point, view);
    if (p.z <= 0) continue;
    const x = cx + p.x*r, y = cy + p.y*r;
    if (x < -gap || x > w+gap || y < -gap || y > h+gap) continue;
    const group = groups.find(g => (g.x-x)**2 + (g.y-y)**2 < gap*gap);
    if (group) group.items.push(point);
    else groups.push({x,y,items:[point]});
  }
  return groups;
}

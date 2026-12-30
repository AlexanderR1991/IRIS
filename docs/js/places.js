import {coordinates} from './news.js';
import {fetchJSON} from './http.js';
import {simplify} from './layers.js';
const shortcuts=[
  ['Eilenburg',51.45984,12.63338],['Leipzig',51.3402,12.3749],['Dresden',51.0504,13.7373],
  ['Berlin',52.517,13.389],['Gizeh',29.976,31.132],['Giza',29.976,31.132],
  ['London',51.508,-.128],['New York',40.7128,-74.006],['Paris',48.857,2.351],['Tokio',35.682,139.76]
];
export function localPlaces(q,snapshot){
  const query=simplify(q);
  if(query.length<2)return [];
  const rows=shortcuts.map(([place,lat,lon])=>({place,lat,lon}));
  for(const item of snapshot?.items||[])if(item.scope==='place')rows.push(item);
  const found=new Map();
  for(const p of rows){
    const name=simplify(p.place);
    if(name.includes(query)&&!found.has(name))found.set(name,{place:p.place,lat:p.lat,lon:p.lon,z:12});
  }
  return [...found.values()].sort((a,b)=>simplify(a.place).indexOf(query)-simplify(b.place).indexOf(query)
    || a.place.length-b.place.length).slice(0,4);
}
export function addresses(data){
  const rows=[];
  for(const f of data?.features||[]){
    if(f?.geometry?.type!=='Point')continue;
    const [lon,lat]=f.geometry.coordinates||[];
    const p=f.properties;
    if(!coordinates({lat,lon})||!p)continue;
    const address=[p.street,p.housenumber].filter(Boolean).join(' ');
    const place=[...new Set([p.name,address,p.city,p.state,p.country].filter(Boolean))].join(', ');
    if(!place)continue;
    const z=address?17:({country:6,state:8,city:12,town:13,village:14,street:16})[p.type]??15;
    rows.push({lat,lon,place,z});
  }
  return rows.slice(0,5);
}
const cache=new Map();
let last=-Infinity;
export async function geocode(query,lang,signal){
  const params=new URLSearchParams({q:query.trim(),limit:'5',lang});
  if(cache.has(String(params)))return cache.get(String(params));
  if(Date.now()-last<1200)throw Error('slow down');
  last=Date.now();
  const data=await fetchJSON('https://photon.komoot.io/api/?'+params,signal,8500);
  const rows=addresses(data);
  cache.set(String(params),rows);
  return rows;
}

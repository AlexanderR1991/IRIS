import { fetchJSON } from './http.js';

// EONET v3 returns one event with a history of dated GeoJSON geometries.
const API = 'https://eonet.gsfc.nasa.gov/api/v3/events';
const categories = new Map([
  ['wildfires', 'fires'], ['volcanoes', 'volcanoes'],
  ['severeStorms', 'storms'], ['seaLakeIce', 'icebergs'],
]);
export const EONET_DAYS = Object.freeze({fires:14, volcanoes:42, storms:14, icebergs:21});
export const EONET_URL = API+'?category='+[...categories.keys()].join(',')+'&status=open&days='+Math.max(...Object.values(EONET_DAYS));
const DAY = 86_400_000;

// Only expose known first-party HTTPS destinations, never arbitrary event links.
const sourceHosts=new Map(Object.entries({
  JTWC:'www.metoc.navy.mil',IRWIN:'irwin.doi.gov',NATICE:'usicecenter.gov',
  SIVolcano:'volcano.si.edu',EO:'earthobservatory.nasa.gov',NHC:'www.nhc.noaa.gov',
  BYU_ICE:'www.scp.byu.edu',InciWeb:'inciweb.wildfire.gov'
}));
function references(sources){
  const found=new Map();
  for(const s of Array.isArray(sources)?sources:[]){
    if(!sourceHosts.has(s?.id) || typeof s.url!=='string' || s.url.length>1500)continue;
    try{
      const u=new URL(s.url);
      if(u.protocol==='https:' && u.host===sourceHosts.get(s.id) && !u.username && !u.password)
        found.set(u.href,{id:s.id,url:u.href});
    }catch{ /* Ignore invalid source links without losing the observation. */ }
  }
  return [...found.values()].slice(0,5);
}

function describe(layer, geometry, title) {
  const {magnitudeUnit:unit, magnitudeValue:value}=geometry;
  const valid=Number.isFinite(value) && value>0;
  if (layer==='storms') {
    const wind=valid && unit==='kts' ? value+' kn (≈ '+Math.round(value*1.852)+' km/h)' : '';
    return {
      de:(wind?'Gemeldeter Wind von '+wind+'. ':'')+'Letzte gemeldete Position. Der Sturm kann inzwischen weitergezogen oder abgeklungen sein.',
      en:(wind?'Reported wind speed of '+wind+'. ':'')+'Last reported position. The storm may have moved or weakened.',
    };
  }
  if (layer==='fires') {
    const ha=valid && (unit==='hectare' || unit==='acres') ? Math.round(unit==='acres'?value*0.40468564224:value) : 0;
    const planned=/\bprescribed (?:fire|burn)\b/i.test(title);
    return {
      de:(planned?'Kontrolliertes Feuer. ':'')+(ha?'Gemeldete Fläche rund '+ha+' ha. ':'')+'Der Punkt zeigt die Meldung. Die aktuelle Ausbreitung ist unbekannt.',
      en:(planned?'Prescribed burn. ':'')+(ha?'Reported area about '+ha+' ha. ':'')+'This marker locates a report. Current extent is unknown.',
    };
  }
  if (layer==='icebergs') {
    const km=valid && unit==='NM^2' ? Math.round(value*1.852**2) : 0;
    return {
      de:(km?'Gemeldete Fläche rund '+km+' km². ':'')+'Letzte gemeldete Lage. Eisberge können seitdem weit gedriftet sein.',
      en:(km?'Reported area about '+km+' km². ':'')+'Last reported location. Icebergs may have drifted considerably since then.',
    };
  }
  return {
    de:'EONET führt die Vulkanmeldung noch als offen. Ein Ausbruch kann bereits Wochen zurückliegen.',
    en:'EONET still lists this volcanic event as open. An eruption may have occurred weeks ago.',
  };
}

// A newer non-point geometry must not silently revert to an earlier point.
function lastObservation(history, now) {
  let latest=null;
  for (const g of history) {
    if (typeof g?.date!=='string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(g.date)) continue;
    const time=Date.parse(g.date);
    if (!Number.isFinite(time) || time>now || new Date(time).toISOString().slice(0,19)!==g.date.slice(0,19)) continue;
    if (!latest || time>latest.time) latest={geometry:g, time};
  }
  return latest;
}

export function parseEvents(data, now=Date.now()) {
  if (!Array.isArray(data?.events)) throw new Error('Invalid EONET response');
  const records = new Map();
  let readable=0;
  for (const event of data.events) {
    if (typeof event?.id!=='string' || !/^EONET_\d{1,16}$/.test(event.id) ||
        typeof event.title!=='string' || !event.title.trim() ||
        !Array.isArray(event.categories) || !Array.isArray(event.geometry)) continue;
    const layer=categories.get(event.categories.find(c=>categories.has(c?.id))?.id);
    if (!layer) continue;
    if (event.closed!=null) {readable++; continue;}
    if (event.closed!==null) continue;
    const latest=lastObservation(event.geometry,now);
    if (!latest) continue;
    const {geometry:g,time}=latest;
    if (g.type==='Polygon') {readable++; continue;}
    if (g.type!=='Point' || !Array.isArray(g.coordinates)) continue;
    const [lon,lat]=g.coordinates;
    if (!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>90) continue;
    readable++;
    if (now-time>EONET_DAYS[layer]*DAY) continue;
    const id='eonet-'+event.id.slice(6);
    if (records.has(id) && records.get(id).time>=time) continue;
    const title=event.title.trim().replace(/&#0*39;|&apos;/g,"'").replace(/&amp;/g,'&').slice(0,240);
    const providers=Array.isArray(event.sources) ? event.sources.map(s=>s?.id)
      .filter(s=>typeof s==='string' && /^[a-z0-9_-]{1,32}$/i.test(s)).slice(0,3) : [];
    records.set(id,{
      id,layer,lat,lon,time,title,source:['NASA EONET',...providers].join(' · '),
      references:references(event.sources),url:API+'/'+event.id,note:describe(layer,g,title),
    });
  }
  if (data.events.length && !readable) throw new Error('No readable EONET events');
  const points=[...records.values()].sort((a,b)=>b.time-a.time);
  return {points,updated:points[0]?.time ?? null};
}

export async function fetchEvents({signal}={}) {
  return parseEvents(await fetchJSON(EONET_URL,signal));
}

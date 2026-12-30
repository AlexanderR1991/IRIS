import {parseQuakes} from './feeds.js';
import {fetchJSON} from './http.js';
import {coordinates, distance} from './news.js';

// All points use the same request. The selected event stays in the browser.
const feed = 'https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minmagnitude=1.5&limit=500';
const provider = {label:'EMSC-CSEM SeismicPortal', url:'https://www.seismicportal.eu/'};
const minute = 60_000;
let cache;

const code = value => typeof value === 'string' && /^[a-z0-9._-]{1,24}$/i.test(value) ? value : '';
function valid(p) {
  return p && coordinates(p) && Number.isSafeInteger(p.time) && p.time > 0 &&
    Number.isFinite(p.mag) && p.mag >= -3 && p.mag <= 12 &&
    Number.isFinite(p.depth) && p.depth >= -20 && p.depth <= 1000;
}

function catalogue(data, now) {
  const rows = data?.features;
  if (data?.type !== 'FeatureCollection' || !Array.isArray(rows) || rows.length > 500 ||
      data.metadata?.count !== rows.length) throw Error('Invalid EMSC catalogue');
  const events = new Map();
  for (const row of rows) {
    const p = row?.properties;
    if (row?.type !== 'Feature' || row.geometry?.type !== 'Point' || p?.evtype !== 'ke' ||
        typeof p.source_id !== 'string' || !/^\d{1,15}$/.test(p.source_id) ||
        typeof p.time !== 'string' || !p.time.endsWith('Z')) continue;
    // GeoJSON's third coordinate is elevation. Use the explicit depth in km.
    const event = {lat:p.lat, lon:p.lon, depth:p.depth, mag:p.mag, time:Date.parse(p.time),
      auth:code(p.auth), magtype:code(p.magtype),
      url:'https://www.emsc-csem.org/Earthquake_information/earthquake.php?id='+p.source_id};
    if (!valid(event) || event.time > now + 5*minute) continue;
    events.set(p.source_id, event);
  }
  const points = [...events.values()];
  if (rows.length && !points.some(p => p.time >= now - 6*60*minute))
    throw Error('No recent EMSC earthquakes');
  return points;
}

function compare(point, events, catalogue=provider) {
  // Keep the wider window for ambiguous events, e.g. two close aftershocks.
  const nearby = [];
  for (const event of events) {
    if (Math.abs(event.time - point.time) > 45_000) continue;
    const km = distance(point,event);
    if (km <= 60) nearby.push({...event,km});
  }
  const dt = event => Math.abs(event.time - point.time);
  nearby.sort((a,b) => dt(a) - dt(b) || a.km - b.km);
  const first = nearby[0];
  const close = nearby.length === 1 && dt(first) <= 15_000 && first.km <= 30 &&
    Math.abs(first.mag - point.mag) <= 0.6 + 1e-12 && Math.abs(first.depth - point.depth) <= 40;
  return {...catalogue,status:!first ? 'none' : close ? 'match' : 'ambiguous',candidates:nearby.slice(0,3)};
}

/** Match catalogue entries, never infer independent observations from two listings. */
export async function checkQuake(point,{signal}={}) {
  signal?.throwIfAborted();
  if (!valid(point)) throw Error('Invalid reference earthquake');
  const elapsed = cache ? Date.now() - cache.received : Infinity;
  if (elapsed < 0 || elapsed >= 3*minute) {
    const data = await fetchJSON(feed,signal,10_000);
    signal?.throwIfAborted();
    const received = Date.now();
    cache = {received,events:catalogue(data,received)};
  }
  return compare(point,cache.events);
}

// GDACS is a report about an event. Compare its origin time, not the
// publication date. Its upstream data may itself come from the USGS.
const weekly='https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';
let recent;
export function reportedQuake(item){
  if(item?.source!=='gdacs' || item.basis!=='event' || item.hazard!=='EQ' || !item.quake)return null;
  const {mag,time,depth}=item.quake;
  const p={layer:'gdacs',lat:item.lat,lon:item.lon,time,mag,depth};
  return valid(p) && time<=Date.now()+5*minute && time>=Date.now()-7*1440*minute?p:null;
}
export async function checkReport(point,{signal}={}){
  signal?.throwIfAborted();
  if(!valid(point))throw Error('Missing GDACS origin');
  const elapsed=recent?Date.now()-recent.received:Infinity;
  if(elapsed<0||elapsed>=3*minute){
    const data=await fetchJSON(weekly,signal,10000);
    signal?.throwIfAborted();
    const received=Date.now();
    const events=parseQuakes(data,received,7*1440*minute,4.5).points.filter(valid);
    recent={received,events};
  }
  return compare(point,recent.events,{label:'USGS · M ≥ 4.5',url:weekly});
}

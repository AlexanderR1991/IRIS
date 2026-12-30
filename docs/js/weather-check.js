import {fetchJSON} from './http.js';
import {coordinates, distance} from './news.js';
import {weatherPlaces, WEATHER_MAX_AGE} from './weather.js';

// Pin, IEM network, ICAO, approximate station coordinates, short label.
// Coordinates are fixed metadata, never the visitor's location.
const airports = new Map([
  ['london', 'GB__ASOS', 'EGLC', 51.505, 0.055, 'London City'],
  ['lisbon', 'PT__ASOS', 'LPPT', 38.781, -9.136, 'Lisboa'],
  ['athens', 'GR__ASOS', 'LGAV', 37.936, 23.945, 'Athens'],
  ['tromso', 'NO__ASOS', 'ENTC', 69.675, 18.916, 'Tromsø'],
  ['nuuk', 'GL__ASOS', 'BGGH', 64.191, -51.677, 'Nuuk'],
  ['toronto', 'CA_ON_ASOS', 'CYTZ', 43.627, -79.397, 'Toronto City'],
  ['new-york', 'NY_ASOS', 'KJRB', 40.701, -74.009, 'Manhattan Wall Street'],
  ['anchorage', 'AK_ASOS', 'PAMR', 61.215, -149.85, 'Merrill Field'],
  ['vancouver', 'CA_BC_ASOS', 'CYVR', 49.183, -123.168, 'Vancouver'],
  ['los-angeles', 'CA_ASOS', 'KLAX', 33.9382, -118.3866, 'Los Angeles'],
  ['mexico', 'MX__ASOS', 'MMMX', 19.436, -99.072, 'Ciudad de México'],
  ['havana', 'CU__ASOS', 'MUHA', 22.991, -82.41, 'La Habana'],
  ['bogota', 'CO__ASOS', 'SKBO', 4.706, -74.151, 'Bogotá'],
  ['lima', 'PE__ASOS', 'SPJC', -12.024, -77.113, 'Jorge Chávez'],
  ['manaus', 'BR__ASOS', 'SBEG', -3.039, -60.05, 'Manaus'],
  ['rio', 'BR__ASOS', 'SBRJ', -22.91, -43.163, 'Santos Dumont'],
  ['buenos-aires', 'AR__ASOS', 'SABE', -34.559, -58.416, 'Buenos Aires'],
  ['ushuaia', 'AR__ASOS', 'SAWH', -54.844, -68.308, 'Ushuaia'],
  ['dakar', 'SN__ASOS', 'GOOY', 14.741, -17.49, 'Dakar'],
  ['lagos', 'NG__ASOS', 'DNMM', 6.5774, 3.3212, 'Lagos'],
  ['giza', 'EG__ASOS', 'HECA', 30.133, 31.405, 'Cairo'],
  ['nairobi', 'KE__ASOS', 'HKNW', -1.322, 36.815, 'Nairobi Wilson'],
  ['cape-town', 'ZA__ASOS', 'FACT', -33.965, 18.602, 'Cape Town'],
  ['dubai', 'AE__ASOS', 'OMDB', 25.254, 55.366, 'Dubai'],
  ['almaty', 'KZ__ASOS', 'UAAA', 43.35, 77.027, 'Almaty'],
  ['delhi', 'IN__ASOS', 'VIDP', 28.567, 77.117, 'Delhi'],
  ['singapore', 'SG__ASOS', 'WSSS', 1.368, 103.982, 'Singapore Changi'],
  ['jakarta', 'ID__ASOS', 'WIHH', -6.267, 106.891, 'Halim Perdanakusuma'],
  ['manila', 'PH__ASOS', 'RPLL', 14.507, 121.004, 'Manila'],
  ['beijing', 'CN__ASOS', 'ZBAA', 40.082, 116.603, 'Beijing Capital'],
  ['yakutsk', 'RU__ASOS', 'UEEE', 62.093, 129.774, 'Yakutsk'],
  ['tokyo', 'JP__ASOS', 'RJTT', 35.553, 139.781, 'Tokyo Haneda'],
  ['perth', 'AU__ASOS', 'YPPH', -31.927, 115.976, 'Perth'],
  ['sydney', 'AU__ASOS', 'YSSY', -33.946, 151.173, 'Sydney'],
  ['suva', 'FJ__ASOS', 'NFNA', -18.043, 178.559, 'Nausori'],
  ['honolulu', 'HI_ASOS', 'PHNL', 21.315, -157.924, 'Honolulu'],
  ['mcmurdo', 'AQ__ASOS', 'NZCM', -77.85, 166.667, 'McMurdo'],
].map(([pin,network,stationId,lat,lon,name])=>['weather-'+pin,{
  network, stationId, lat, lon, name,
  site: network==='NY_ASOS'||network==='CA_ASOS' ? stationId.slice(1) : stationId
}]));
const dwd = ['01166','02641','02928','02932'];
const fresh = (time,now)=>Number.isSafeInteger(time) && now-time<=WEATHER_MAX_AGE && time-now<=300000;
const iso = time=>new Date(time).toISOString();

export function supportsWeather(point) {
  return !!point && (point.id==='weather-eilenburg' || airports.has(point.id)) &&
    weatherPlaces.some(pin=>pin.id===point.id && pin.lat===point.lat && pin.lon===point.lon);
}

function synop(data) {
  if (!Array.isArray(data?.sources) || !Array.isArray(data.weather)) throw Error('Invalid SYNOP feed');
  const sites=new Map();
  for (const s of data.sources) {
    if (s?.observation_type!=='synop' || !dwd.includes(s.dwd_station_id) ||
        !Number.isSafeInteger(s.id) || !coordinates(s) || typeof s.station_name!=='string' ||
        !s.station_name.trim() || s.station_name.length>100) continue;
    if (sites.has(s.id)) throw Error('Ambiguous SYNOP source');
    const name=s.station_name.trim().replace(/^Klitzschen bei Torga$/,'Klitzschen bei Torgau');
    sites.set(s.id,{lat:s.lat,lon:s.lon,name,stationId:s.dwd_station_id});
  }
  const rows=[];
  for (const record of data.weather) {
    const site=sites.get(record?.source_id);
    if (!site || typeof record.timestamp!=='string') continue;
    const utc=record.timestamp.replace(/\+00:00$/,'Z');
    const time=Date.parse(utc);
    if (!Number.isFinite(time) || iso(time).replace('.000Z','Z')!==utc) continue;
    rows.push({...site,time,temperature:record.temperature});
  }
  return rows;
}

// IEM rounds some Fahrenheit values. Keep whole degrees from the METAR
// temperature/dew-point pair and reject inconsistent reports.
function metar(data, airport) {
  const {network,site,stationId,lat,lon,name}=airport;
  if (data?.network!==network || data.id!==site) throw Error('Wrong IEM station');
  const ob=data.last_ob, fahrenheit=ob?.['airtemp[F]'];
  if (typeof ob?.raw!=='string' || !Number.isFinite(fahrenheit) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:00Z$/.test(ob.utc_valid)) return [];
  const time=Date.parse(ob.utc_valid);
  if (!Number.isFinite(time) || iso(time).replace('.000Z','Z')!==ob.utc_valid) return [];
  const stamp=ob.utc_valid.slice(8,16).replace(/[T:]/g,'')+'Z';
  const raw=ob.raw.trim().replace(/^(?:(?:METAR|SPECI|COR)\s+)+/,'');
  if (!raw.startsWith(stationId+' '+stamp+' ')) return [];
  const pair=raw.match(/\s(M?\d\d)\/(?:M?\d\d|\/\/)?\s+[AQ]\d{4}\b/);
  if (!pair) return [];
  const temperature=Number(pair[1].replace('M','-'))+0; // M00 rounds to zero
  if (Math.abs(temperature-(fahrenheit-32)*5/9)>1) return [];
  return [{lat,lon,name,stationId,time,temperature}];
}

export async function checkWeather(point,{signal}={}) {
  if (!supportsWeather(point) || !fresh(point.time,Date.now())) throw Error('Unsupported or stale weather pin');
  const airport=airports.get(point.id);
  const label=airport?'IEM · METAR':'DWD · Bright Sky';
  const url=airport
    ? 'https://mesonet.agron.iastate.edu/json/current.py?network='+airport.network+'&station='+airport.site
    : 'https://api.brightsky.dev/synop?dwd_station_id='+dwd.join(',')+'&date='+iso(point.time-WEATHER_MAX_AGE)+
      '&last_date='+iso(point.time+WEATHER_MAX_AGE)+'&units=dwd';
  const data=await fetchJSON(url,signal,10000);
  const readings=airport?metar(data,airport):synop(data);
  const now=Date.now();
  const gap=r=>Math.abs(point.time-r.time);
  // Never select by agreement with the model.
  const observation=readings.filter(r=>fresh(r.time,now) && gap(r)<=WEATHER_MAX_AGE &&
      Number.isFinite(r.temperature) && r.temperature>=-100 && r.temperature<=70)
    .map(r=>({...r,km:distance(point,r)})).filter(r=>r.km<=30)
    .sort((a,b)=>gap(a)-gap(b) || a.km-b.km || b.time-a.time)[0];
  return fresh(point.time,now) && observation ? {status:'match',label,url,observation} : {status:'none',label,url};
}

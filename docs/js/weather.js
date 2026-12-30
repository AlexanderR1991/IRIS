import { fetchJSON } from './http.js';

// Named reference points, not instrument locations. Keep ids stable across edits.
export const weatherPlaces = [
  ['eilenburg', 'Eilenburg', 51.46, 12.63],
  ['london', 'London', 51.51, -0.13],
  ['lisbon', 'Lisboa', 38.72, -9.14],
  ['athens', 'Athens', 37.98, 23.73],
  ['tromso', 'Tromsø', 69.65, 18.96],
  ['nuuk', 'Nuuk', 64.18, -51.72],
  ['toronto', 'Toronto', 43.65, -79.38],
  ['new-york', 'New York', 40.71, -74.01],
  ['anchorage', 'Anchorage', 61.22, -149.90],
  ['vancouver', 'Vancouver', 49.28, -123.12],
  ['los-angeles', 'Los Angeles', 34.05, -118.24],
  ['mexico', 'Ciudad de México', 19.43, -99.13],
  ['havana', 'La Habana', 23.11, -82.37],
  ['bogota', 'Bogotá', 4.71, -74.07],
  ['lima', 'Lima', -12.05, -77.04],
  ['manaus', 'Manaus', -3.12, -60.02],
  ['rio', 'Rio de Janeiro', -22.91, -43.17],
  ['buenos-aires', 'Buenos Aires', -34.60, -58.38],
  ['ushuaia', 'Ushuaia', -54.80, -68.30],
  ['dakar', 'Dakar', 14.72, -17.47],
  ['lagos', 'Lagos', 6.52, 3.38],
  ['giza', 'Giza', 30.01, 31.21],
  ['nairobi', 'Nairobi', -1.29, 36.82],
  ['cape-town', 'Cape Town', -33.92, 18.42],
  ['antananarivo', 'Antananarivo', -18.88, 47.51],
  ['dubai', 'Dubai', 25.20, 55.27],
  ['almaty', 'Almaty', 43.24, 76.95],
  ['delhi', 'New Delhi', 28.61, 77.21],
  ['singapore', 'Singapore', 1.29, 103.85],
  ['jakarta', 'Jakarta', -6.21, 106.85],
  ['manila', 'Manila', 14.60, 120.98],
  ['beijing', 'Beijing', 39.90, 116.41],
  ['yakutsk', 'Yakutsk', 62.03, 129.73],
  ['tokyo', 'Tokyo', 35.68, 139.69],
  ['perth', 'Perth', -31.95, 115.86],
  ['sydney', 'Sydney', -33.87, 151.21],
  ['wellington', 'Wellington', -41.29, 174.78],
  ['suva', 'Suva', -18.14, 178.44],
  ['honolulu', 'Honolulu', 21.31, -157.86],
  ['mcmurdo', 'McMurdo', -77.85, 166.67],
].map(([id,title,lat,lon])=>({id:'weather-'+id,title,lat,lon}));

export const WEATHER_MAX_AGE = 45 * 60_000;
const variables = 'temperature_2m,wind_speed_10m,precipitation,relative_humidity_2m';
export const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?' +
  'latitude=' + weatherPlaces.map(p=>p.lat).join(',') +
  '&longitude=' + weatherPlaces.map(p=>p.lon).join(',') +
  '&current=' + variables + '&timeformat=unixtime';

function within(value, low, high) {
  return Number.isFinite(value) && value>=low && value<=high;
}

function weatherNote(c, u, lang) {
  const de=lang==='de';
  const number=v=>de ? String(v).replace('.',',') : String(v);
  const fields=[];
  if (u.wind_speed_10m==='km/h' && within(c.wind_speed_10m,0,500))
    fields.push((de?'Wind in 10 m Höhe ':'Wind at 10 m ')+number(c.wind_speed_10m)+' km/h');
  if (u.relative_humidity_2m==='%' && within(c.relative_humidity_2m,0,100))
    fields.push((de?'Luftfeuchte ':'Humidity ')+number(c.relative_humidity_2m)+' %');
  if (u.precipitation==='mm' && within(c.precipitation,0,1000) && u.interval==='seconds' &&
      within(c.interval,60,3600) && c.interval%60===0) {
    fields.push((de?'Niederschlag der letzten ':'Precipitation over the previous ')+
      (c.interval/60)+' min '+number(c.precipitation)+' mm');
  }
  const intro=de?'Modellwert für die Lufttemperatur in 2 m Höhe.':'Modelled air temperature at 2 m.';
  return fields.length ? intro+' '+fields.join(' · ') : intro;
}

export function parseWeather(records, now=Date.now()) {
  if (!Array.isArray(records)) throw new Error('Invalid Open-Meteo response');
  const points=[], seen=new Set();
  for (const [index,record] of records.entries()) {
    // Open-Meteo can omit the first location_id. Check grid proximity even with an explicit id.
    const placeId=record?.location_id ?? index;
    if (!Number.isInteger(placeId) || seen.has(placeId)) continue;
    const place=weatherPlaces[placeId];
    const {latitude,longitude,current:c,current_units:u}=record??{};
    if (!place || !within(latitude,-90,90) || !within(longitude,-180,180) ||
        Math.abs(latitude-place.lat)>.5 || Math.abs(longitude-place.lon)>.5 ||
        u?.time!=='unixtime' || u.temperature_2m!=='°C' ||
        !Number.isSafeInteger(c?.time) || !within(c.temperature_2m,-100,70)) continue;
    const time=c.time*1000;
    if (time<now-WEATHER_MAX_AGE || time>now+5*60_000) continue;
    seen.add(placeId);
    points.push({
      ...place, layer:'weather', time, temperature:c.temperature_2m, value:c.temperature_2m+' °C',
      source:'Open-Meteo', license:'https://creativecommons.org/licenses/by/4.0/',
      url:'https://open-meteo.com/en/docs#latitude='+place.lat+'&longitude='+place.lon+'&current='+variables,
      note:{de:weatherNote(c,u,'de'),en:weatherNote(c,u,'en')},
    });
  }
  if (!points.length) throw new Error('No current Open-Meteo model values');
  return {points,updated:Math.max(...points.map(p=>p.time))};
}

export async function fetchWeather({signal}={}) {
  return parseWeather(await fetchJSON(WEATHER_URL,signal));
}

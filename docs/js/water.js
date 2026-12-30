import { fetchJSON } from './http.js';

// One public request for all gauges, restricted to the W (water level) series.
export const WATER_URL = 'https://pegelonline.wsv.de/webservices/rest-api/v2/stations.json?timeseries=W&includeTimeseries=true&includeCurrentMeasurement=true';
export const WATER_MAX_AGE = 2 * 60 * 60 * 1000;
const TIME_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const INVALID_STATES = new Set(['commented', 'out-dated']);

function displayName(raw) {
  if (typeof raw !== 'string' || raw.length > 255) return '';
  // Retain original mixed-case names and short codes such as OP and UP.
  return raw.trim().replace(/\p{Lu}{3,}/gu, name => name[0]+name.slice(1).toLowerCase());
}

export function parseWater(data, now = Date.now()) {
  if (!Array.isArray(data)) throw new Error('Invalid PEGELONLINE response');
  const gauges = new Map();
  let updated = null;
  for (const station of data) {
    const { number, latitude:lat, longitude:lon, timeseries } = station ?? {};
    if (typeof number !== 'string' || !/^\d{1,16}$/.test(number) ||
        !Number.isFinite(lat) || Math.abs(lat)>90 || !Number.isFinite(lon) || Math.abs(lon)>180 ||
        !Array.isArray(timeseries)) continue;

    const title = displayName(station.shortname);
    const river = displayName(station.water?.longname) || displayName(station.water?.shortname);
    if (!title || !river) continue;
    const series = timeseries.find(item => item?.shortname === 'W' && item.unit === 'cm');
    const m = series?.currentMeasurement;
    // "unknown" means no reference values exist for this gauge, not that the reading failed.
    if (!m || series.comment || INVALID_STATES.has(m.stateMnwMhw) || INVALID_STATES.has(m.stateNswHsw) ||
        !Number.isFinite(m.value) || typeof m.timestamp !== 'string' || !TIME_WITH_ZONE.test(m.timestamp)) continue;
    const time = Date.parse(m.timestamp);
    if (!Number.isFinite(time) || time > now + 5*60*1000 || now-time > WATER_MAX_AGE ||
        gauges.get(number)?.time >= time) continue;
    gauges.set(number, {
      id: 'water-'+number, layer:'water', lat, lon, title, time, river,
      level:m.value, value: m.value+' cm', source:'WSV · PEGELONLINE',
      url:'https://pegelonline.wsv.de/gast/stammdaten?pegelnr='+number,
      note: {
        de: river+' · Pegel '+number+'. Der Wasserstand bezieht sich auf den örtlichen Pegelnullpunkt. Ungeprüfter Messwert, keine Hochwasserwarnung.',
        en: river+' · Gauge '+number+'. The water level is relative to the local gauge datum. Unverified reading, no flood warning assessment.',
      },
    });
    updated = Math.max(updated ?? time, time);
  }
  if (data.length && !gauges.size) throw new Error('No current PEGELONLINE readings');
  return { points: [...gauges.values()].sort((a,b)=>a.title.localeCompare(b.title,'de')), updated };
}

export async function fetchWater({signal} = {}) {
  return parseWater(await fetchJSON(WATER_URL, signal));
}

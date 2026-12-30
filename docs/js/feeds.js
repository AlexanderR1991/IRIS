// USGS GeoJSON Summary: https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php
export const QUAKES_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
export const QUAKES_MAX_AGE = 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const CLOCK_SKEW = 5 * 60 * 1000;

/** Returns the USGS generation time and earthquake epicentres in its preceding 24 h. */
export function parseQuakes(data, now = Date.now()) {
  const { metadata, features } = data ?? {};
  const updated = metadata?.generated;
  if (data?.type !== 'FeatureCollection' || !Array.isArray(features) ||
      metadata?.status !== 200 || metadata.count !== features.length ||
      !Number.isSafeInteger(updated) || updated <= 0) {
    throw new Error('Invalid USGS feed');
  }
  if (updated > now + CLOCK_SKEW || now - updated > QUAKES_MAX_AGE) {
    throw new Error('USGS feed outside freshness window');
  }

  const points = [];
  const seen = new Set();
  let validRecords = 0;
  for (const feature of features) {
    const { id, geometry, properties } = feature ?? {};
    if (feature?.type !== 'Feature' || geometry?.type !== 'Point' ||
        !Array.isArray(geometry.coordinates) || typeof properties?.type !== 'string' ||
        typeof id !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,64}$/.test(id) || seen.has(id)) continue;

    // GeoJSON uses longitude first. USGS reports depth in km, sometimes negative.
    const [lon, lat, depth] = geometry.coordinates;
    const { mag, place, time } = properties;
    if (![lon, lat, depth, mag].every(Number.isFinite) || Math.abs(lon) > 180 ||
        Math.abs(lat) > 90 || !Number.isSafeInteger(time) ||
        time < updated - DAY || time > updated) continue;

    validRecords++;
    // USGS sometimes rounds 2.45 to 2.5 in the title. Apply our threshold to the raw value.
    if (properties.type !== 'earthquake' || properties.status === 'deleted' || mag < 2.5) continue;
    seen.add(id);
    points.push({
      id: 'quake-' + id, lat, lon, time, mag, depth,
      title: typeof place === 'string' && place.trim() ? place.trim() : 'USGS ' + id,
      url: 'https://earthquake.usgs.gov/earthquakes/eventpage/' + id,
    });
  }
  if (features.length && !validRecords) throw new Error('No valid USGS earthquake records');
  return { updated, points: points.sort((a, b) => b.time - a.time) };
}

/** Opt-in network request. No timers run in the background between requests. */
export async function fetchQuakes({ signal } = {}) {
  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch(QUAKES_URL, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
  });
  if (!response.ok) throw new Error('USGS HTTP ' + response.status);
  return parseQuakes(await response.json());
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchQuakes, parseQuakes, QUAKES_URL, QUAKES_MAX_AGE } from '../docs/js/feeds.js';

const now = Date.UTC(2026, 11, 30, 9);
const feature = (id = 'test1', properties = {}, coordinates = [98, -12, 3]) => ({
  type: 'Feature', id, geometry: { type: 'Point', coordinates },
  properties: { type: 'earthquake', mag: 2.5, time: now - 1000, place: 'Test', ...properties },
});
const feed = (...features) => ({
  type: 'FeatureCollection', features,
  metadata: { generated: now, status: 200, count: features.length },
});

test('USGS coordinates, event link, timestamps and units', () => {
  const data = feed(feature('abc', { url: 'https://example.com' }));
  assert.deepEqual(parseQuakes(data, now), {
    updated: now,
    points: [{
      id: 'quake-abc', lat: -12, lon: 98, time: now - 1000, mag: 2.5, depth: 3,
      title: 'Test', url: 'https://earthquake.usgs.gov/earthquakes/eventpage/abc',
    }],
  });
});

test('keep valid records once in descending time order, even at the date line', () => {
  const data = feed(
    null, {}, feature('old', { time: now - 86_400_000 }),
    feature('mag', { mag: null }), feature('small', { mag: 2.49 }),
    feature('past', { time: now - 86_400_001 }), feature('future', { time: now + 1 }),
    feature('deleted', { status: 'deleted' }), feature('other', { type: 'quarry blast' }),
    feature('invalid', {}, [180.01, 0, 3]), feature('pole', {}, [1, 91, 4]),
    feature('missing', {}, [2, 1]), feature('../../path'), feature('NaN', {}, [0, NaN, 1]),
    feature('new', { place: null }, [-180, 90, -0.5]), feature('new'),
  );
  const { points } = parseQuakes(data, now);
  assert.deepEqual(points.map(p => p.id), ['quake-new', 'quake-old']);
  assert.equal(points[0].title, 'USGS new');
  assert.equal(points[0].depth, -0.5);
});

test('distinguish empty, malformed and stale feeds', () => {
  assert.deepEqual(parseQuakes(feed(), now), { updated: now, points: [] });
  const rounded = feed(feature('rounded', { mag: 2.45, title: 'M 2.5 - Test' }));
  assert.deepEqual(parseQuakes(rounded, now).points, []);
  for (const data of [null, {}, feed(null), { ...feed(), features: [feature()] }]) {
    assert.throws(() => parseQuakes(data, now));
  }
  assert.throws(() => parseQuakes(feed(), now + QUAKES_MAX_AGE + 1), /freshness/);
  assert.throws(() => parseQuakes(feed(), now - 300_001), /freshness/);
});

test('fetch sends no credentials, parses JSON and propagates HTTP and JSON errors', async t => {
  t.mock.method(Date, 'now', () => now);
  const request = t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url, QUAKES_URL);
    assert.equal(opts.credentials, 'omit');
    assert.ok(opts.signal instanceof AbortSignal);
    return Response.json(feed(feature()));
  });
  assert.deepEqual(await fetchQuakes(), parseQuakes(feed(feature()), now));
  request.mock.mockImplementation(async () => new Response('', { status: 503 }));
  await assert.rejects(fetchQuakes(), /503/);
  request.mock.mockImplementation(async () => new Response('bad json'));
  await assert.rejects(fetchQuakes(), SyntaxError);
});

test('both timeout and external cancellation reach the request', async t => {
  const timer = new AbortController();
  t.mock.method(AbortSignal, 'timeout', ms => {
    assert.equal(ms, 10_000);
    return timer.signal;
  });
  t.mock.method(globalThis, 'fetch', (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }));
  const caller = new AbortController();
  const byCaller = fetchQuakes({ signal: caller.signal });
  caller.abort();
  await assert.rejects(byCaller, { name: 'AbortError' });
  const byTimeout = fetchQuakes();
  timer.abort(new DOMException('Timed out', 'TimeoutError'));
  await assert.rejects(byTimeout, { name: 'TimeoutError' });
});

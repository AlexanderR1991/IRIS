import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../docs/js/catalog.js';

test('named places have stable unique IDs, coordinates and bilingual notes', () => {
  const ids = new Set();
  for (const point of catalog) {
    const { id, layer, title, lat, lon, source, note } = point;
    assert.match(id, /^[a-z]+-[a-z0-9-]+$/);
    assert.ok(!ids.has(id), 'Duplicate ID: ' + id);
    ids.add(id);
    assert.ok(['cams', 'observatories', 'sites'].includes(layer), id);
    assert.ok(Number.isFinite(lat) && Math.abs(lat) <= 90, id);
    assert.ok(Number.isFinite(lon) && Math.abs(lon) <= 180, id);
    for (const value of [title, source, note.de, note.en]) {
      assert.ok(typeof value === 'string' && value.trim(), id);
    }
    assert.notEqual(note.de, note.en, id);
  }
});

test('each place links to a secure source page with no embedded credentials', () => {
  for (const { id, url } of catalog) {
    const link = new URL(url);
    assert.equal(link.protocol, 'https:', id);
    assert.equal(link.username + link.password, '', id);
    assert.doesNotMatch(link.pathname, /\.(m3u8|mp4|jpe?g|png|mjpeg|webp)$/i, id);
  }
});

test('each layer covers both hemispheres and both sides of Greenwich', () => {
  for (const layer of ['cams', 'observatories', 'sites']) {
    const points = catalog.filter(point => point.layer === layer);
    for (const axis of ['lat', 'lon']) {
      assert.ok(points.some(point => point[axis] < 0), layer);
      assert.ok(points.some(point => point[axis] > 0), layer);
    }
  }
});

test('Giza marker identifies the pyramid fields on the west bank of the Nile', () => {
  const giza = catalog.find(point => point.id === 'site-giza');
  assert.equal(giza.layer, 'sites');
  assert.ok(Math.abs(giza.lat - 29.98) < 0.02);
  assert.ok(Math.abs(giza.lon - 31.13) < 0.02);
  assert.equal(giza.url, 'https://whc.unesco.org/en/list/86/');
});

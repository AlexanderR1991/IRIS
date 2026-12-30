import test from 'node:test';
import assert from 'node:assert/strict';
import {gaugeURL,parseSeries} from '../docs/js/history.js';

const now=Date.UTC(2026,11,30,10,0);
const sample=(mins,value)=>({timestamp:new Date(now-mins*60000).toISOString(),value});
test('only numeric WSV station identifiers form part of a series URL',()=>{
  assert.equal(gaugeURL('water-501060'),'https://pegelonline.wsv.de/webservices/rest-api/v2/stations/501060/W/measurements.json?start=P1D');
  for(const id of ['501060','water-../','water-1?p=1','weather-eilenburg'])assert.throws(()=>gaugeURL(id));
});
test('chart preserves timing, negative levels, zero and gaps without counting corrections twice',()=>{
  const series=parseSeries([sample(0,3),sample(15,100),sample(60,0),sample(75,-2),sample(15,1),
    sample(1441,500),sample(-2,200),sample(20,null)],now);
  assert.deepEqual(series.groups.map(part=>part.map(p=>p.v)),[[-2,0],[1,3]]);
  assert.equal(series.count,4);assert.equal(series.high,3);assert.equal(series.low,-2);
  assert.equal(series.to-series.from,86400000);
});
test('chart accepts a constant level and rejects missing or stale series',()=>{
  const series=parseSeries([sample(60,12),sample(30,12)],now);
  assert.equal(series.low,series.high);
  for(const invalid of [null,[],[sample(10,2)],[sample(180,1),sample(150,3)]])assert.throws(()=>parseSeries(invalid,now));
});

import {sampleAt} from '../docs/js/history.js';
test('WSV cross-check compares one instant and preserves a corrected zero',()=>{
  const series=parseSeries([sample(0,3),sample(15,9),sample(15,0),sample(120,1)],now);
  const at=(age,level)=>sampleAt(series,{time:now-age*60000,level});
  assert.deepEqual(at(0,3),{status:'same',level:3});
  assert.deepEqual(at(15,9),{status:'changed',level:0});
  assert.deepEqual(at(1,3),{status:'none'});
});

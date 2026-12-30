import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWater, parseWater, WATER_URL, WATER_MAX_AGE } from '../docs/js/water.js';

const now = Date.parse('2026-12-30T09:42:00Z');
const station = (number='501060', overrides={}, series={}) => ({
  number, shortname:'DRESDEN', water:{longname:'ELBE'}, latitude:51.05446, longitude:13.738832,
  timeseries: [{shortname:'W', unit:'cm', currentMeasurement:{
    timestamp:'2026-12-30T10:30:00+01:00', value:192, stateNswHsw:'unknown', ...overrides,
  }, ...series}],
});

test('PEGELONLINE interprets gauge units, station coordinates and explicit UTC offsets',()=>{
  const {points:[point], updated} = parseWater([station()], now);
  assert.equal(updated, Date.parse('2026-12-30T09:30:00Z'));
  assert.equal(point.time, updated);
  assert.equal(point.title,'Dresden');
  assert.equal(point.river,'Elbe');
  assert.equal(point.value,'192 cm');
  assert.equal(point.layer,'water');
  assert.equal(point.lat,51.05446);
  assert.equal(point.lon,13.738832);
  assert.equal(point.url,'https://pegelonline.wsv.de/gast/stammdaten?pegelnr=501060');
  assert.match(point.note.de,/Pegelnullpunkt/);
  assert.match(point.note.en,/gauge datum/);
});

test('PEGELONLINE ignores outages, stale readings, missing locations and unrelated series',()=>{
  const dataset = [
    null, {}, station('../123'), station('1',{value:null}), station('2',{value:'52'}),
    station('3',{stateMnwMhw:'commented'}), station('4',{stateNswHsw:'out-dated'}),
    station('5',{}, {comment:{shortDescription:'Störung'}}),
    station('6',{}, {unit:'m+NN'}), station('7',{}, {shortname:'WV'}),
    station('8',{timestamp:'2026-12-30T09:30:00'}), station('9',{timestamp:'not a date'}),
    station('10',{timestamp:new Date(now-WATER_MAX_AGE-1).toISOString()}),
    station('11',{timestamp:new Date(now+300001).toISOString()}),
    {...station('12'),latitude:null}, {...station('13'),longitude:181},
  ];
  assert.throws(()=>parseWater(dataset, now),/No current/);
  const {points} = parseWater([...dataset,station('14',{value:0})], now);
  assert.deepEqual(points.map(p=>[p.id,p.value]),[['water-14','0 cm']]);
  assert.throws(()=>parseWater({error:true},now),/Invalid/);
  assert.deepEqual(parseWater([],now), {points:[],updated:null});
});

test('PEGELONLINE keeps newest measurement per station, including negative values',()=>{
  const latest = station('1',{timestamp:new Date(now).toISOString(),value:-3.5});
  const oldest = station('2',{timestamp:new Date(now-WATER_MAX_AGE).toISOString()});
  const {points,updated} = parseWater([latest, oldest, station('1')],now);
  assert.equal(updated,now);
  assert.equal(points.length,2);
  assert.equal(points.find(p=>p.id==='water-1').value,'-3.5 cm');
});

test('one public request gets all water levels and passes the cancellation signal',async t=>{
  t.mock.method(Date,'now',()=>now);
  const fetchMock=t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,WATER_URL);
    assert.equal(new URL(url).searchParams.get('timeseries'),'W');
    assert.equal(options.credentials,'omit');
    assert.equal(options.signal.aborted,true);
    throw options.signal.reason;
  });
  await assert.rejects(fetchWater({signal:AbortSignal.abort()}),{name:'AbortError'});
  assert.equal(fetchMock.mock.callCount(),1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {checkQuake} from '../docs/js/quake-check.js';

const now = Date.UTC(2026,11,30,12);
const point = {time:now-60000,lat:0,lon:179.96,depth:8,mag:3.4};
const row = (id, fields={}) => ({
  type:'Feature', geometry:{type:'Point',coordinates:[-179.97,0,-12]},
  properties:{source_id:id, lat:0, lon:-179.97, depth:12, mag:3.5, auth:'NEIC', magtype:'mb',
    time:new Date(point.time + 1000).toISOString(), evtype:'ke', ...fields}
});
const data = (...features) => ({type:'FeatureCollection',metadata:{count:features.length},features});
function mock(t,...features) {
  t.mock.method(Date,'now',()=>now);
  return t.mock.method(globalThis,'fetch',async()=>Response.json(data(...features)));
}

test('EMSC lookup compares across the date line, keeps the origin and uses positive depth',async t=>{
  const request = mock(t,row('14'),row('14'),row('15',{evtype:'qb'}),row('../bad'),row('16',{mag:null}));
  const result = await checkQuake(point);
  assert.equal(result.status,'match');
  assert.equal(result.candidates.length,1);
  const [event] = result.candidates;
  assert.equal(event.auth,'NEIC');
  assert.equal(event.depth,12);
  assert.equal(event.time,point.time+1000);
  assert.ok(event.km>7 && event.km<8);
  assert.equal(event.url,'https://www.emsc-csem.org/Earthquake_information/earthquake.php?id=14');
  const [url,options] = request.mock.calls[0].arguments;
  assert.equal(url,'https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minmagnitude=1.5&limit=500');
  assert.equal(options.credentials,'omit');
  assert.equal(options.referrerPolicy,'no-referrer');
  assert.equal((await checkQuake({...point,lon:15})).status,'none');
  assert.equal(request.mock.callCount(),1);
});

test('a lone loose candidate stays ambiguous, competing candidates cannot be hidden by truncation',async t=>{
  let at=now+180000;
  const request=mock(t,row('1'));
  Date.now.mock.mockImplementation(()=>at);
  for (const change of [{lat:.35},{mag:4.2},{depth:60},{time:point.time+17000}])
    assert.equal((await checkQuake({...point,...change})).status,'ambiguous');
  for (const change of [{lat:.9},{time:point.time+48000}])
    assert.equal((await checkQuake({...point,...change})).status,'none');
  request.mock.mockImplementation(async()=>Response.json(data(row('1'),row('2'),row('3'),row('4'))));
  at+=180000;
  const group=await checkQuake(point);
  assert.equal(group.status,'ambiguous');
  assert.equal(group.candidates.length,3);
});

test('errors and cancellations stay distinct from an empty result',async t=>{
  const request=mock(t);
  Date.now.mock.mockImplementation(()=>now + 600000);
  await assert.rejects(checkQuake({...point,lon:NaN}),/reference/);
  await assert.rejects(checkQuake(point,{signal:AbortSignal.abort()}),{name:'AbortError'});
  assert.equal(request.mock.callCount(),0);
  request.mock.mockImplementation(async()=>new Response('',{status:503}));
  await assert.rejects(checkQuake(point),/503/);
  for(const payload of [{},data(row('1',{lat:91})),data(row('1',{time:'2022-01-01T00:00:00Z'}))]){
    request.mock.mockImplementation(async()=>Response.json(payload));
    await assert.rejects(checkQuake(point),/EMSC/);
  }
  request.mock.mockImplementation(async()=>Response.json(data()));
  assert.equal((await checkQuake(point)).status,'none');
});

import {reportedQuake,checkReport} from '../docs/js/quake-check.js';
test('GDACS matches USGS across days by event time, even when publication was much later',async t=>{
  const now=Date.UTC(2026,11,30,11),time=now-2*86400000;
  t.mock.method(Date,'now',()=>now);
  const a={basis:'event',source:'gdacs',hazard:'EQ',date:new Date(now).toISOString(),
    lat:12,lon:24,quake:{time,mag:5.7,depth:11}};
  const mock=t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson');
    return Response.json({type:'FeatureCollection',metadata:{generated:now,status:200,count:1},features:[
      {type:'Feature',id:'xx',geometry:{type:'Point',coordinates:[24,12,11]},
       properties:{type:'earthquake',time:time+620,mag:5.7}}]});
  });
  const point=reportedQuake(a);
  assert.equal(point.time,time);
  const result=await checkReport(point);
  assert.equal(result.status,'match');
  assert.match(result.candidates[0].url,/earthquake.usgs.gov/);
  assert.equal(result.candidates[0].km,0);
  assert.equal((await checkReport({...point,time:now})).status,'none');
  assert.equal(mock.mock.callCount(),1);
  for(const bad of [{source:'other'},{basis:'mention'},{hazard:'WF'},{quake:null},{lat:91},
    {quake:{...a.quake,time:now-8*86400000}},{quake:{...a.quake,mag:NaN}},{quake:{...a.quake,time:now+8*60000}}])
    assert.equal(reportedQuake({...a,...bad}),null);
});

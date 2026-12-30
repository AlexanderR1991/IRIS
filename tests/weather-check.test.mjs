import test from 'node:test';
import assert from 'node:assert/strict';
import {weatherPlaces, WEATHER_MAX_AGE} from '../docs/js/weather.js';
import {supportsWeather, checkWeather} from '../docs/js/weather-check.js';

const now=Date.UTC(2026,11,30,12,35);
const pin=id=>({...weatherPlaces.find(p=>p.id==='weather-'+id),time:now-5*60000});
const eilenburg=pin('eilenburg'), london=pin('london');
const iso=time=>new Date(time).toISOString().replace('.000Z','Z');
const site={id:1,dwd_station_id:'01166',observation_type:'synop',lat:51.4603,lon:12.6687,station_name:'Eilenburg'};
const other={id:2,dwd_station_id:'02641',observation_type:'synop',lat:51.5185,lon:12.9065,station_name:'Klitzschen bei Torga'};
const reading={timestamp:'2026-12-30T12:30:00+00:00',source_id:1,temperature:4.2};
const londonData={id:'EGLC',network:'GB__ASOS',last_ob:{
  utc_valid:'2026-12-30T12:20:00Z','airtemp[F]':28.4,raw:'COR EGLC 301220Z AUTO 23008KT 9999 FEW047 M02/M05 Q1001'
}};

function setup(t,respond){
  t.mock.method(Date,'now',()=>now);
  return t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    options.signal.throwIfAborted();
    return Response.json(respond(new URL(url)));
  });
}

test('38 reference pins have configured stations, unsupported and stale pins send nothing',async t=>{
  const mock=setup(t,()=>assert.fail('unexpected request'));
  assert.deepEqual(weatherPlaces.filter(p=>!supportsWeather(p)).map(p=>p.id),['weather-antananarivo','weather-wellington']);
  assert.equal(weatherPlaces.filter(supportsWeather).length,38);
  for (const point of [null,pin('wellington'),{...london,lat:50},{...london,time:now-WEATHER_MAX_AGE-1},
                       {...london,time:now+300001},{...london,time:NaN}]) await assert.rejects(checkWeather(point));
  assert.equal(mock.mock.callCount(),0);
});

test('SYNOP links the actual station to each reading and ranks time then distance, never temperature',async t=>{
  const data={sources:[site,other],weather:[{...reading,source_id:2,temperature:0},{...reading,timestamp:iso(now-15*60000)}]};
  setup(t,url=>{
    assert.equal(url.origin+url.pathname,'https://api.brightsky.dev/synop');
    assert.equal(url.searchParams.get('units'),'dwd');
    assert.equal(Date.parse(url.searchParams.get('date')),eilenburg.time-WEATHER_MAX_AGE);
    return data;
  });
  const result=await checkWeather({...eilenburg,value:'4.2 °C'});
  assert.equal(result.status,'match');
  assert.equal(result.observation.temperature,0);
  assert.equal(result.observation.time,eilenburg.time);
  assert.equal(result.observation.name,'Klitzschen bei Torgau');
  assert.equal(result.observation.stationId,'02641');
  assert.ok(Math.abs(result.observation.km-20.2)<0.1);
  data.weather.push(reading);
  assert.equal((await checkWeather({...eilenburg,value:'0 °C'})).observation.stationId,'01166');
});

test('DWD rejects unlinked sources, forecasts, malformed values, invalid times and distant stations',async t=>{
  const data={};
  setup(t,()=>data);
  for (const overrides of [{source_id:0},{temperature:null},{temperature:270},{temperature:'3'},
    {timestamp:'12:00'},{timestamp:iso(now-WEATHER_MAX_AGE-1000)},{timestamp:iso(now+301000)}]) {
    data.sources=[site];data.weather=[{...reading,...overrides}];
    assert.equal((await checkWeather(eilenburg)).status,'none');
  }
  for(const overrides of [{lat:54},{lat:null},{station_name:''},{observation_type:'forecast'},{dwd_station_id:'99999'}]){
    data.sources=[{...site,...overrides}];data.weather=[reading];
    assert.equal((await checkWeather(eilenburg)).status,'none');
  }
  data.sources=[site,site];
  await assert.rejects(checkWeather(eilenburg),/Ambiguous/);
});

test('IEM checks the coded station and UTC day, reads Celsius, and recognises US network IDs',async t=>{
  setup(t,url=>{
    assert.equal(url.hostname,'mesonet.agron.iastate.edu');
    if(url.searchParams.get('station')==='JRB')return {id:'JRB',network:'NY_ASOS',last_ob:{
      utc_valid:'2026-12-30T12:25:00Z','airtemp[F]':35.6,raw:'KJRB 301225Z AUTO 10SM 02/ A2990 RMK AO2'
    }};
    assert.equal(url.searchParams.get('station'),'EGLC');
    return londonData;
  });
  const result=await checkWeather(london);
  assert.equal(result.label,'IEM · METAR');
  assert.equal(result.observation.temperature,-2);
  assert.equal(result.observation.name,'London City');
  assert.ok(Math.abs(result.observation.km-12.8)<0.1);
  assert.equal((await checkWeather(pin('new-york'))).observation.temperature,2);
});

test('wrong times, station codes or inconsistent temperature fields cannot provide a comparison',async t=>{
  let data;
  setup(t,()=>data);
  const raw=londonData.last_ob.raw;
  for(const change of [{raw:raw.replace('EGLC','EGLL')},{raw:raw.replace('301220Z','291220Z')},
    {raw:raw.replace('M02/M05','////')},{'airtemp[F]':null},{'airtemp[F]':48.2},
    {utc_valid:'2025-12-30T12:20:00Z'}]){
    data={...londonData,last_ob:{...londonData.last_ob,...change}};
    assert.equal((await checkWeather(london)).status,'none');
  }
  data=londonData;
  assert.equal((await checkWeather({...london,time:now-40*60000})).status,'match');
  data={...londonData,id:'EGLL'};
  await assert.rejects(checkWeather(london),/Wrong IEM station/);
});

test('strict time gap, request cancellation and HTTP errors are distinct from a comparison',async t=>{
  setup(t,()=>({sources:[site],weather:[{...reading,timestamp:iso(now+60000)}]}));
  assert.equal((await checkWeather({...eilenburg,time:now-WEATHER_MAX_AGE})).status,'none');
  await assert.rejects(checkWeather(london,{signal:AbortSignal.abort()}),{name:'AbortError'});
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
  await assert.rejects(checkWeather(london),/HTTP 503/);
});

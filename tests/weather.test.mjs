import test from 'node:test';
import assert from 'node:assert/strict';
import {
  weatherPlaces, parseWeather, fetchWeather, WEATHER_URL, WEATHER_MAX_AGE,
} from '../docs/js/weather.js';

const now=Date.UTC(2026,11,30,9,40);
function fixture(id=0) {
  const {lat,lon}=weatherPlaces[id];
  return {
    ...(id ? {location_id:id} : {}),
    latitude:lat+.01, longitude:lon-.02,
    current_units:{time:'unixtime',interval:'seconds',temperature_2m:'°C',
      wind_speed_10m:'km/h',precipitation:'mm',relative_humidity_2m:'%'},
    current:{time:now/1000-600,interval:900,temperature_2m:8.2,wind_speed_10m:18.3,
      precipitation:0,relative_humidity_2m:77},
  };
}

test('one multi-location request, unique points and city names across the globe',async t=>{
  const request=new URL(WEATHER_URL);
  assert.equal(request.origin+request.pathname,'https://api.open-meteo.com/v1/forecast');
  assert.equal(request.searchParams.get('timeformat'),'unixtime');
  assert.equal(request.searchParams.has('apikey'),false);
  assert.equal(weatherPlaces.length,40);
  assert.equal(new Set(weatherPlaces.map(p=>p.id)).size,weatherPlaces.length);
  assert.deepEqual(request.searchParams.get('latitude').split(',').map(Number),weatherPlaces.map(p=>p.lat));
  assert.deepEqual(request.searchParams.get('longitude').split(',').map(Number),weatherPlaces.map(p=>p.lon));
  t.mock.method(Date,'now',()=>now);
  const mock=t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,WEATHER_URL);
    assert.equal(options.credentials,'omit');
    return Response.json(weatherPlaces.map((_,id)=>fixture(id)));
  });
  const result=await fetchWeather();
  assert.equal(mock.mock.callCount(),1);
  assert.equal(result.points.length,40);
  assert.equal(result.updated,now-600000);
  assert.equal(result.points[0].title,'Eilenburg');
  assert.equal(result.points[0].value,'8.2 °C');
  assert.ok(result.points.some(p=>p.lat<-60));
  for (const point of result.points) {
    assert.equal(new URL(point.url).hostname,'open-meteo.com');
    assert.equal(point.license,'https://creativecommons.org/licenses/by/4.0/');
    assert.equal(point.layer,'weather');
    assert.equal(point.source,'Open-Meteo');
  }
});

test('open data keeps model provenance, real accumulation interval and zero rainfall',()=>{
  const record=fixture();
  record.current.interval=1800;
  const {points:[point]}=parseWeather([record],now);
  assert.match(point.note.de,/Modellwert/);
  assert.match(point.note.de,/18,3 km\/h/);
  assert.match(point.note.en,/Humidity 77 %/);
  assert.match(point.note.en,/30 min 0 mm/);
  assert.equal(point.lat,weatherPlaces[0].lat);
  assert.equal(point.time,now-600000);
});

test('skip mismatched cells and duplicate ids, retain valid cities, drop invalid units',()=>{
  const wrong=fixture(3), good=fixture(2);
  wrong.location_id=2;
  good.current.wind_speed_10m=null;
  good.current_units.precipitation='inch';
  good.current.relative_humidity_2m=112;
  good.current.temperature_2m=0;
  const {points}=parseWeather([wrong,good,fixture(2),null],now);
  assert.equal(points.length,1);
  assert.equal(points[0].id,weatherPlaces[2].id);
  assert.equal(points[0].value,'0 °C');
  assert.doesNotMatch(points[0].note.en,/km\/h|Precipitation|Humidity/);
});

test('fail on all-stale or malformed data, wrong temperature unit, far-future time',()=>{
  const invalid=fixture(), wrong=fixture();
  invalid.current.temperature_2m=null;
  wrong.current_units.temperature_2m='°F';
  for(const payload of [null,[],{error:true},[invalid],[wrong],[{}]]){
    assert.throws(()=>parseWeather(payload,now));
  }
  const time=fixture().current.time*1000;
  assert.throws(()=>parseWeather([fixture()],time+WEATHER_MAX_AGE+1));
  assert.throws(()=>parseWeather([fixture()],time-300001));
  assert.equal(parseWeather([fixture()],time+WEATHER_MAX_AGE).updated,time);
});

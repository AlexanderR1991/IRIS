import test from 'node:test';
import assert from 'node:assert/strict';
import { EONET_URL, fetchEvents, parseEvents } from '../docs/js/eonet.js';

const now=Date.UTC(2026,11,30,9), day=86400000;
function at(age=1, coordinates=[179,-80], extra={}) {
  return {type:'Point',date:new Date(now-age*day).toISOString(),coordinates,...extra};
}
function event(id=1,category='wildfires',geometry=[at()]) {
  return {id:'EONET_'+id,title:'Example '+id,categories:[{id:category}],closed:null,
    geometry,sources:[{id:'NASA',url:'javascript:alert(1)'}]};
}
const parse=(...events)=>parseEvents({events},now);

test('one latest point per event, independent of geometry order and injected URLs', ()=>{
  const result=parse(
    event(1,'severeStorms',[at(0.5,[-179,15],{magnitudeUnit:'kts',magnitudeValue:35}),at(1,[179,12]),at(-1)]),
    event(1,'severeStorms',[at(2)]),
    {...event(2),closed:new Date(now).toISOString()},
    event(3,'wildfires',[at(3),at(1,[],{type:'Polygon'})]),
  );
  assert.equal(result.updated,now-day/2);
  assert.equal(result.points.length,1);
  const p=result.points[0];
  assert.equal(p.id,'eonet-1');
  assert.equal(p.layer,'storms');
  assert.deepEqual([p.lon,p.lat],[-179,15]);
  assert.match(p.note.de,/65 km\/h/);
  assert.equal(p.url,'https://eonet.gsfc.nasa.gov/api/v3/events/EONET_1');
});

test('open status alone cannot override the per-layer observation age limits',()=>{
  const results=parse(
    event(1,'wildfires',[at(14)]), event(2,'severeStorms',[at(14.1)]),
    event(3,'volcanoes',[at(42)]), event(4,'volcanoes',[at(43)]),
    event(5,'seaLakeIce',[at(21)]), event(6,'seaLakeIce',[at(22)]),
    event(7,'wildfires',[at(14.1)]),
  );
  assert.deepEqual(results.points.map(p=>p.layer),['fires','icebergs','volcanoes']);
  assert.deepEqual(parse(event(1,'severeStorms',[at(15)])),{updated:null,points:[]});
});

test('controlled fires are identified, reported units translated only when known',()=>{
  const fire={...event(10,'wildfires',[at(1,[20,10],{magnitudeValue:939,magnitudeUnit:'acres'})]), title:'Prescribed Fire Rx Example'};
  const ice=event(11,'seaLakeIce',[at(1,[12,-71],{magnitudeValue:136,magnitudeUnit:'NM^2'})]);
  const unknown=event(12,'seaLakeIce',[at(1,[12,-71],{magnitudeValue:136,magnitudeUnit:'unknown'})]);
  const {points:[a,b,c]}=parse(fire,ice,unknown);
  assert.match(a.note.de,/Kontrolliertes Feuer.*380 ha/);
  assert.match(a.note.en,/Prescribed burn/);
  assert.match(b.note.en,/466 km²/);
  assert.doesNotMatch(c.note.de,/km²/);
});

test('malformed dates, locations and identifiers never become markers',()=>{
  const bad=[
    event(1,'severeStorms',[at(-1)]),
    event(2,'seaLakeIce',[at(1,[1,2],{date:'2026-02-31T12:00:00Z'})]),
    event(3,'wildfires',[at(1,[181,1])]), event(4,'wildfires',[at(1,['1',2])]),
    {...event(5),id:'EONET_11/../../'}, event(6,'floods'), {}, null,
  ];
  assert.throws(()=>parse(...bad),/readable/);
  assert.throws(()=>parseEvents({}),/Invalid/);
  assert.deepEqual(parse(),{points:[],updated:null});
  assert.equal(parse(...bad,event(7)).points.length,1);
});

test('one shared EONET request for four categories, with support for cancellation',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,EONET_URL);
    assert.equal(new URL(url).searchParams.get('category'),'wildfires,volcanoes,severeStorms,seaLakeIce');
    assert.equal(new URL(url).searchParams.get('status'),'open');
    options.signal.throwIfAborted();
    return Response.json({events:[]});
  });
  assert.deepEqual(await fetchEvents(),{updated:null,points:[]});
  assert.equal(mock.mock.callCount(),1);
  await assert.rejects(fetchEvents({signal:AbortSignal.abort()}),{name:'AbortError'});
});

test('Original references have to match both the agency and the HTTPS host',()=>{
  const url='https://volcano.si.edu/volcano.cfm?vn=243018';
  const sources=[url,url,'http://volcano.si.edu/test','javascript:alert(1)','https://volcano.si.edu.fake.org/1',
    'https://member@volcano.si.edu','https://volcano.si.edu:9999/',null].map(url=>({id:'SIVolcano',url}));
  sources.push({id:'NotSmithsonian',url},null);
  const {points:[point]}=parse({...event(2,'volcanoes'),sources});
  assert.deepEqual(point.references,[{id:'SIVolcano',url}]);
});

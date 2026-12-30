import assert from 'node:assert/strict';
import test from 'node:test';
import {LiveSource,providers} from '../docs/js/live.js';
import {layers,searchPoints} from '../docs/js/layers.js';
import {EONET_DAYS} from '../docs/js/eonet.js';
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('each remote layer maps to a known source and all EONET layers share one provider',()=>{
  for(const [key,def] of Object.entries(layers)){
    if(!def.remote)continue;
    const source=providers[def.remote];
    assert.equal(typeof source.load,'function',key);
    assert.ok(source.interval>=15000 && source.ttl>source.interval);
    assert.match(source.url,/^https:\/\//);
    if(def.remote==='events')assert.ok(key in EONET_DAYS);
  }
  assert.equal(Object.keys(providers).length,6);
  assert.equal(Object.values(layers).filter(l=>l.remote).length,9);
});
test('disable cancels a pending request and late responses cannot overwrite current data',async()=>{
  let t=1000;
  const jobs=[];
  const live=new LiveSource({interval:100,ttl:200,load:({signal})=>new Promise(resolve=>jobs.push({signal,resolve}))},()=>{},()=>t);
  live.check();
  assert.equal(jobs.length,0);
  live.setActive(true);live.setActive(true);live.check();
  assert.equal(jobs.length,1);
  live.setActive(false);
  assert.ok(jobs[0].signal.aborted);
  live.setActive(true);
  jobs[1].resolve({updated:t,points:[{id:'current'}]});
  await tick();
  jobs[0].resolve({updated:t-100,points:[{id:'old'}]});
  await tick();
  assert.equal(live.data.points[0].id,'current');
  live.setActive(false);
  assert.equal(live.data,null);
  live.setActive(true);
  assert.equal(jobs.length,2);
  t+=150;live.check(false);
  assert.equal(jobs.length,2);
  t+=100;live.check(false);
  assert.equal(live.data,null);
  live.check(true);assert.equal(jobs.length,3);
  live.setActive(false);
});
test('zero events, provider failure and partial expiry are distinct',async()=>{
  let t=1000;
  let points=[{time:910},{time:999}];
  const live=new LiveSource({interval:90,ttl:150,pointAge:()=>100,
    load:async()=>{if(!points)throw Error('offline');return {updated:t,points};}},()=>{},()=>t);
  live.setActive(true);await tick();
  t+=20;live.check();
  assert.equal(live.data.points.length,1);
  points=[];t+=75;await live.check();
  assert.equal(live.failure,false);assert.equal(live.data.points.length,0);
  points=null;t+=95;await live.check();
  assert.equal(live.failure,true);assert.equal(live.data,null);
});
test('search resolves gauge, river and spelling variants',()=>{
  const p={title:'Meissen',id:'water-123',river:'Elbe',layer:'water'};
  assert.deepEqual(searchPoints([p],'Elbe Meißen','de'),[p]);
});

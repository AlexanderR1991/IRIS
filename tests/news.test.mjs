import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sanitize,nearby,distance,publicURL,expand,direct} from '../docs/js/news.js';
import {addresses,localPlaces} from '../docs/js/places.js';
import {readFileSync} from 'node:fs';

const generatedAt='2026-12-30T08:10:00Z',now=Date.parse(generatedAt);
const sources=[{id:'one',group:'one',url:'https://example.org/rss',name:'Stadt'},{id:'two',name:'Presse',group:'two',url:'https://example.net/rss'}];
const centre={lat:51.46,lon:12.63};
const box={w:800,h:540,cx:400,cy:270,r:255};
const place={id:'a',source:'one',title:'Baustelle in Eilenburg',url:'https://example.org/a',place:'Eilenburg',date:generatedAt,scope:'place',...centre};
const article=(id,p)=>({...place,id,url:'https://example.org/'+id,...p});
const raw={generatedAt,sources,items:[
  place,article('b',{lat:51.34,lon:12.37,place:'Leipzig',title:'Bahnhof Leipzig'}),
  article('c',{lat:48.2,lon:11.5,place:'München',title:'Wetter in München'}),
  article('d',{place:'Deutschland',scope:'country',source:'two'}),
  article('e',{place:'Welt',scope:'world',lat:null,lon:null}),
  article('f',{place:'Nordsachsen',scope:'region',source:'two'}),
]};
const snap=sanitize(raw,now);
test('Street view includes the surrounding 50 km, no country or global fallback',()=>{
  const results=nearby(snap,{...centre,streetZoom:18},box);
  assert.deepEqual(results.map(r=>r.item.id),['a','b','f']);
  assert.ok(results[1].km>20&&results[1].km<28);
  assert.deepEqual(nearby(snap,{lat:-65,lon:-110,streetZoom:13},box),[]);
  assert.equal(nearby(snap,centre,box,true).length,raw.items.length);
});
test('Filtering uses the visible hemisphere, international date line and query accents',()=>{
  assert.equal(nearby(snap,centre,box,false,'munchen').length,1);
  assert.equal(nearby(snap,{lat:-centre.lat,lon:centre.lon-180},box).length,0);
  assert.ok(distance({lat:0,lon:179.94},{lat:0,lon:-179.94})<14);
  assert.equal(nearby(snap,centre,box,false,'xxyyzz').length,0);
});
test('Multiple desks appear before the second item from the same publishing batch',()=>{
  assert.deepEqual(nearby(snap,centre,box,true).slice(0,2).map(row=>row.source.id),['one','two']);
});
test('Stale, future, malformed or unsafe entries cannot create a clickable story',()=>{
  for(const u of ['javascript:evil','data:text/html,test','file:///file','https://foo@bar.org/','//host/'])assert.equal(publicURL(u),null);
  for(const time of [now-3600000,now+86400001])assert.throws(()=>sanitize(raw,time));
  for(const change of [{source:'unknown'},{lat:91},{lon:NaN},{scope:'bad'},{date:'now'},{url:'http://example.org/'}]){
    assert.throws(()=>sanitize({...raw,items:[{...place,...change}]},now));
  }
  assert.equal(sanitize({...raw,items:[place,place]},now).items.length,1);
});
test('Comparison contacts multiple sources, survives a failure and drops duplicate URLs',async()=>{
  const calls=[];
  const data=await expand(snap,place,async s=>{
    calls.push(s.url);
    if(s.id===direct[0].id)throw Error('offline');
    return [place,article('x',{source:s.id})];
  });
  assert.equal(calls.length,direct.length);
  assert.ok(new Set(calls.map(x=>new URL(x).hostname)).size>=3);
  assert.equal(data.failed.length,1);
  assert.equal(data.items.length,snap.items.length+1);
});
test('Street search works locally and accepts only valid geocoder points',()=>{
  assert.equal(localPlaces('Eilenburg')[0].place,'Eilenburg');
  assert.equal(localPlaces('Munchen',snap)[0].place,'München');
  const geo=coordinates=>({geometry:{coordinates,type:'Point'},properties:{city:'Leipzig',street:'Markt',housenumber:'1'}});
  const result=addresses({features:[geo([12.37,51.34]),geo([251,800])]});
  assert.deepEqual(result,[{place:'Markt 1, Leipzig',lat:51.34,lon:12.37,z:17}]);
});
test('News UI bindings refer to existing controls',()=>{
  const read=file=>readFileSync(new URL('../docs/'+file,import.meta.url),'utf8');
  const html=read('index.html');
  for(const [,id] of read('js/weltnews.js').matchAll(/\$\('([^']+)'\)/g))assert.ok(html.includes('id="'+id+'"'),id);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStation, parseAurora, auroraValue, sunPosition} from '../docs/js/space.js';
import {paintSurface} from '../docs/js/earth.js';
const now=Date.UTC(2026,11,30,9,45);

test('ISS keeps its timestamp, units and location and rejects stale or impossible positions',()=>{
  const example={id:25544,units:'kilometers',timestamp:now/1000,altitude:416.22,velocity:27002,latitude:42,longitude:110};
  assert.equal(parseStation(example,now).points[0].value,'416 km');
  for(const other of [{units:'miles'},{latitude:-91},{velocity:NaN},{longitude:null},{altitude:120},{timestamp:now/1000-61},{timestamp:now/1000+60}]){
    assert.throws(()=>parseStation({...example,...other},now));
  }
});
test('OVATION requires coverage and checks both observation and forecast timestamps',()=>{
  const example={'Observation Time':new Date(now-300000).toISOString(),
    'Forecast Time':new Date(now+1200000).toISOString(),
    coordinates:Array.from({length:360*181},(_,i)=>[i%360,90-Math.floor(i/360),i%360===359?30:10])};
  const {grid,points,forecast}=parseAurora(example,now);
  assert.equal(points.length,0);assert.equal(forecast,now+1200000);
  assert.equal(auroraValue(grid,179.5,90),20);
  assert.equal(auroraValue(grid,180,90),10);
  assert.equal(auroraValue(grid,179,90),30);
  assert.throws(()=>parseAurora({...example,coordinates:[[359,90,27]]},now));
  assert.throws(()=>parseAurora({...example,'Forecast Time':'invalid'},now));
  assert.throws(()=>parseAurora(example,now+3600000));
  grid[90*360]=255;
  assert.equal(auroraValue(grid,180,90),0);
});
test('solar overlay tracks solstice and Greenwich noon with opposite sides of the Earth',()=>{
  const summer=sunPosition(Date.UTC(2024,5,21,12));
  assert.ok(Math.abs(summer.lat-23.44)<.2 && Math.abs(summer.lon)<1);
  assert.ok(Math.abs(sunPosition(Date.UTC(2026,11,21,12)).lat+23.44)<.2);
  const time=Date.UTC(2026,2,20,12),sun=sunPosition(time);
  const texture={w:4,h:2,pixels:new Uint8ClampedArray(32).fill(60)};
  const center=(lat,lon,field)=>{
    const image={width:1,height:1,data:new Uint8ClampedArray(4)};
    paintSurface(image,texture,lat,lon,.5,.5,1,false,field);
    return image.data;
  };
  assert.ok(center(sun.lat,sun.lon,{time,solar:true})[0]>center(-sun.lat,sun.lon-180,{time,solar:true})[0]);
  assert.ok(center(65,0,{aurora:new Uint8Array(360*181).fill(30)})[1]>150);
});

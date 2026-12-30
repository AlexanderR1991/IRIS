import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { geographic, project, groupPoints, wrap, home } from '../docs/js/geo.js';
import { paintSurface } from '../docs/js/earth.js';
import { searchPoints, layers, formatPosition } from '../docs/js/layers.js';
import { catalog } from '../docs/js/catalog.js';
import { copy } from '../docs/js/copy.js';

test('orthographic coordinates round-trip at poles and across the antimeridian',()=>{
  let checked=0;
  for(const lat of [-90,-70,-15,0,45,90]){
    const view={lat,lon:-179.999};
    for(let i=-89;i<=89;i+=5)for(let j=-180;j<180;j+=4){
      const p=project({lat:i,lon:j},view);
      if(p.z<0.0001)continue;
      const back=geographic(p.x,p.y,view);
      assert.ok(Math.abs(back.lat-i)<1e-6);
      assert.ok(Math.abs(wrap(back.lon-j))<1e-6);
      checked++;
    }
  }
  assert.ok(checked>9000);
  assert.equal(geographic(1,.1,home),null);
  assert.equal(wrap(361),1);
});

test('far side stays hidden, nearby points group, zoom separates them',()=>{
  const points=[{lon:0,lat:0},{lon:2,lat:0},{lon:180,lat:0}];
  const view={lat:0,lon:0}, box={cx:250,cy:250,r:200,w:500,h:500};
  const groups=groupPoints(points,view,box,24);
  assert.equal(groups.length,1);
  assert.deepEqual(groups[0].items,points.slice(0,2));
  assert.equal(groupPoints(points,view,{...box,r:1500},24).length,2);
});

test('same projection for ground and pins in both rendering passes',()=>{
  const w=360,h=180,pixels=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<w*h;i++){
    pixels[4*i]=Math.floor((i%w)/2);pixels[4*i+1]=Math.floor(i/w);
  }
  for(const fast of [true,false]){
    const image={width:101,height:101,data:new Uint8ClampedArray(101*101*4)};
    paintSurface(image,{w,h,pixels},home.lat,home.lon,50.5,50.5,50,fast);
    for(const [x,y] of [[50,50],[34,21],[14,79],[63,92],[77,39]]){
      const geo=geographic((x-50)/50,(y-50)/50,home);
      const idx=(101*y+x)*4;
      assert.ok(Math.abs(image.data[idx]-(geo.lon+180)/2)<1.1);
      assert.ok(Math.abs(image.data[idx+1]-(90-geo.lat))<1.1);
      assert.equal(image.data[idx+3],255);
    }
    assert.equal(image.data[3],0);
  }
});

test('search finds sources, German names and accent variants irrespective of position',()=>{
  for(const [q,id] of [['gizeh','site-giza'],['Giza','site-giza'],['Kilauea','cam-kilauea'],['eso paranal','obs-paranal']]){
    assert.ok(searchPoints(catalog,q,'de').some(p=>p.id===id));
  }
  assert.ok(searchPoints(catalog,'UNESCO','en').length>=15);
  assert.equal(searchPoints(catalog,'<script>','de').length,0);
  assert.ok(formatPosition(home,'de').endsWith('O'));
  assert.ok(formatPosition(home,'en').endsWith('E'));
  for(const p of catalog)assert.ok(layers[p.layer]?.en && layers[p.layer]?.de);
});

test('application references existing controls, translations and local assets',()=>{
  const load=path=>readFileSync(new URL('../docs/'+path,import.meta.url),'utf8');
  const html=load('index.html');
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const file of ['app','navigation']){
    const js=load('js/'+file+'.js');
    for(const [,id] of js.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),id);
    for(const [,id] of js.matchAll(/\bt\('([^']+)'\)/g))assert.equal(copy[id]?.length,2,id);
  }
  for (const [k,pair] of Object.entries(copy))assert.ok(pair.length===2 && pair.every(s=>s.trim()),k);
  for(const file of ['assets/atlas.webp','assets/earth-night.jpg','assets/iris.svg','style.css']){
    assert.ok(load(file).length>200);
  }
  for(const file of readdirSync(new URL('../docs/js/',import.meta.url))){
    if(file.endsWith('.js')&&file!=='feeds.js')assert.doesNotMatch(load('js/'+file),/\bfetch\(/);
  }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mercatorY, latitudeAt, MERCATOR_LIMIT, pixel, groupPoints, wrap, worldSize} from '../docs/js/geo.js';
import {zoomAt,locationAt,streetView,visibleTiles,startZ,scaleText,tileLayer} from '../docs/js/street.js';

const box={base:290,w:1000,h:700,cx:615,cy:350,r:290};
const centre={x:box.cx,y:box.cy};
const city={lat:51.46,lon:12.63};
function near(a,b,tolerance=1e-7){assert.ok(Math.abs(a-b)<tolerance,a+' ≠ '+b);}
function anchor(view,box,factor,from,to=from) {
  const p=locationAt(view,box,from);
  const moved=zoomAt(view,box,factor,from,to);
  const retained=locationAt(moved,box,to);
  near(p.lat,retained.lat);
  near(wrap(p.lon-retained.lon),0);
  return moved;
}

test('Mercator roundtrip, map edges and date line stay bounded',()=>{
  near(MERCATOR_LIMIT,85.05112878);
  for(let lat=-85;lat<=85;lat+=.5) near(latitudeAt(mercatorY(lat)),lat);
  near(mercatorY(0),.5); near(mercatorY(90),0); near(mercatorY(-90),1);
  const v=streetView({lat:0,lon:179.999},14,box);
  const p=pixel({lat:0,lon:-179.999},v,box);
  assert.ok(p.x>box.cx && p.visible);
  near(locationAt(v,box,p).lon,-179.999);
  assert.equal(pixel({lat:null,lon:null},v,box).visible,false);
  assert.equal(pixel({lat:90,lon:-179.999},streetView({lat:90,lon:-179.999},9,box),box).visible,false);
});

test('wheel retains a point across the globe / street boundary in both directions',()=>{
  const from={x:540,y:265};
  for(const lon of [12.63,179.91,-179.98]){
    let v={...city,lon,zoom:1};
    for(let i=0;i<8;i++)v=anchor(v,box,1.42,from);
    assert.ok(v.streetZoom>3);
    for(let i=0;i<8;i++)v=anchor(v,box,1/1.42,from);
    assert.equal(v.streetZoom,null);
    near(v.lat,city.lat);
    near(wrap(v.lon-lon),0);
    near(v.zoom,1,.04);
  }
  near(worldSize(startZ(city.lat,box)),box.base*9*2*Math.PI*Math.cos(city.lat*Math.PI/180));
});

test('moving pinch, pan and zoom keep pins under the fingers down to street level 19',()=>{
  const start=streetView(city,12.2,box);
  let v=anchor(start,box,2.4,{x:300,y:170},{x:635,y:323});
  v=anchor(v,box,1,{x:720,y:510},{x:649,y:453});
  v=anchor(v,box,128,{x:284,y:56});
  assert.equal(v.streetZoom,19);
  const p=locationAt(v,box,{x:752,y:41});
  const pin=pixel(p,v,box);
  near(pin.x,752);near(pin.y,41);
  assert.equal(groupPoints([p,{...p,lat:p.lat+.000001},city],v,box,28)[0].items.length,2);
  assert.match(scaleText(v,'de'),/^z 19 · 0,\d+ m\/px$/);
});

test('only visible tiles requested, no seams or invalid indices at any longitude or zoom',()=>{
  for(const viewport of [box,{...box,cx:195,w:390,cy:406,h:812},{...box,cx:1163,w:2048,cy:526,h:1052}]){
    for(const z of [3,4.49,5.51,13.7,17,19]) for(const lon of [-180,-179.99,-112,0,10,90,179.99,180]){
      const view=streetView({...city,lon},z,viewport);
      const tiles=visibleTiles(view,viewport);
      assert.equal(new Set(tiles.map(t=>t.key)).size,tiles.length);
      let area=0;
      for(const tile of tiles) {
        const {x,y,l,t,w,h,z}=tile;
        assert.ok(x>=0 && x<2**z && y>=0 && y<2**z);
        const width=Math.min(viewport.w,l+w)-Math.max(0,l), height=Math.min(viewport.h,t+h)-Math.max(0,t);
        assert.ok(width>0 && height>0);
        area+=width*height;
        const p=locationAt(view,viewport,{x:l+w/2,y:t+h/2});
        near((p.lon+180)/360*2**z,x+.5,.004);
        near(mercatorY(p.lat)*2**z,y+.5,.004);
      }
      assert.equal(area,viewport.w*viewport.h);
    }
  }
});

test('polar views retain their centre, omit unmapped caps, and never mirror tiles',()=>{
  for(const lat of [-90,-85,85,90]){
    const view=streetView({lat,lon:3},3,box);
    near(view.lat,Math.sign(lat)*Math.min(MERCATOR_LIMIT,Math.abs(lat)));
    for(const tile of visibleTiles(view,box)) assert.ok(tile.y>=0&&tile.y<8);
  }
  for(const lat of [-84,84]){
    const view=anchor({lat,lon:1,zoom:9},box,1.38,centre);
    near(view.lat,lat);
  }
});

test('tile layer waits for settled input and retries only failed visible cells, offline mock',t=>{
  const nodes=new Set(), requests=[];
  const container={style:{},append(el){nodes.add(el);},replaceChildren(){nodes.clear();}};
  const retry={hidden:true};
  const original=globalThis.document;
  t.after(()=>{if(!original)delete globalThis.document;else globalThis.document=original;});
  globalThis.document={createElement(){return {style:{},remove(){nodes.delete(this);},
    set src(url){requests.push(url);assert.equal(this.referrerPolicy,'strict-origin-when-cross-origin');}
  };}};
  const layer=tileLayer(container,retry), view=streetView(city,14,box);
  layer.draw(view,box,true);
  assert.equal(requests.length,0);
  layer.draw(view,box,false);
  const expected=visibleTiles(view,box).map(({key})=>'https://tile.openstreetmap.org/'+key+'.png');
  assert.deepEqual(requests,expected);
  layer.draw(view,box,false);
  assert.equal(requests.length,expected.length);
  const [failed,...others]=nodes;
  others.forEach(img=>img.onload());
  failed.onerror();
  assert.equal(retry.hidden,false);
  layer.retryFailed(view,box);
  assert.equal(retry.hidden,true);
  assert.deepEqual(requests,[...expected,expected[0]]);
  layer.clear();
  assert.equal(nodes.size,0);
});

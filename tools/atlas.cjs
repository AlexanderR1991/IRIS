// Optional cartography build. See SOURCES.md for inputs. No build needed to run IRIS.
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const fs = require('node:fs');
const path = require('node:path');
const input = file => path.join(path.resolve(process.argv[2] || '.'), file);
const W = 4096, H = W / 2;
const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');

function geometry(file, fill, stroke, width) {
  ctx.fillStyle = fill || '#000';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  for (const {geometry: {type, coordinates}} of JSON.parse(fs.readFileSync(input(file+'.json'))).features) {
    const lines = type === 'LineString' ? [coordinates] :
      type === 'MultiPolygon' ? coordinates.flat() : coordinates;
    ctx.beginPath();
    for (const line of lines) {
      line.forEach(([lon,lat],i) => {
        const x = (180+lon)*W/360, y = (90-lat)*H/180;
        if (i===0) ctx.moveTo(x,y);
        else ctx.lineTo(x,y);
      });
    }
    if (fill) ctx.fill('evenodd');
    ctx.stroke();
  }
}

async function generate() {
  ctx.drawImage(await loadImage(input('terrain.png')), 0,0,W,H);
  const relief = ctx.getImageData(0,0,W,H).data;
  ctx.fillStyle = '#081d36';
  ctx.fillRect(0,0,W,H);
  geometry('ne_50m_land', '#286379', '#80c6d9', 1.7);
  geometry('ne_50m_lakes', '#081d36', '#5a9eb0', 0.8);
  geometry('ne_110m_admin_0_boundary_lines_land', null, '#94cbd9aa', 1.4);
  const map = ctx.getImageData(0,0,W,H), px = map.data;
  for (let i=4*W;i<px.length-4*W;i+=4) {
    if (px[i+1]<55) continue;
    const h = relief[i];
    const d = (relief[i-4*W]+relief[i-4]-relief[i+4]-relief[i+4*W])*0.8;
    px[i] += h*0.49+d;
    px[i+1] += h*0.32+d;
    px[i+2] += h*0.31+d;
  }
  ctx.putImageData(map,0,0);
  fs.writeFileSync(path.join(__dirname,'../docs/assets/atlas.webp'),canvas.toBuffer('image/webp',93));
}
generate().catch(e=>{ console.error(e); process.exitCode = 1; });

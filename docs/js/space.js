import {fetchJSON} from './http.js';
import {DEG, wrap} from './geo.js';
export const ISS_URL='https://api.wheretheiss.at/v1/satellites/25544';
export const AURORA_URL='https://services.swpc.noaa.gov/json/ovation_aurora_latest.json';
export const NOAA='https://www.swpc.noaa.gov/products/aurora-30-minute-forecast';
const minute=60000;

export function parseStation(data, now=Date.now()){
  const {id,latitude:lat,longitude:lon,altitude,velocity,timestamp,units}=data??{};
  const time=timestamp*1000;
  if(id!==25544 || units!=='kilometers' || !Number.isSafeInteger(timestamp) ||
      ![lat,lon,altitude,velocity].every(Number.isFinite) || Math.abs(lat)>90 || Math.abs(lon)>180 ||
      altitude<150 || altitude>1000 || velocity<10000 || velocity>40000 ||
      time<now-minute || time>now+15000)throw Error('Invalid or stale ISS report');
  const speed=Math.round(velocity)+' km/h';
  return {updated:time,points:[{id:'iss-25544',layer:'iss',title:'ISS',time,lat,lon,
    source:'Where the ISS at?',url:'https://wheretheiss.at/',value:Math.round(altitude)+' km',
    note:{de:'Internationale Raumstation · '+speed+'. Der Punkt zeigt die berechnete Bodenposition zum angegebenen Zeitpunkt. Der Wert oben ist die Bahnhöhe.',
      en:'International Space Station · '+speed+'. The marker gives the calculated ground position at the stated time. The value above is orbital altitude.'}}]};
}
export async function fetchStation({signal}){
  return parseStation(await fetchJSON(ISS_URL,signal));
}

// NOAA OVATION is a grid. Keep it as a field, never turn grid cells into event markers.
export function parseAurora(data,now=Date.now()){
  const observation=Date.parse(data?.['Observation Time']);
  const forecast=Date.parse(data?.['Forecast Time']);
  const cells=data?.coordinates;
  if(![observation,forecast].every(Number.isFinite)||observation>now+5*minute||
    observation<now-120*minute||forecast<now-30*minute||forecast<observation||
    forecast>now+120*minute||!Array.isArray(cells)||cells.length>70000)
    throw Error('Invalid or stale OVATION forecast');
  const grid=new Uint8Array(360*181).fill(255);
  let count=0;
  for(const row of cells){
    if(!Array.isArray(row))continue;
    const [lon,lat,v]=row;
    if(!Number.isInteger(lon)||!Number.isInteger(lat)||!Number.isFinite(v)||
       lon<0||lon>=360||lat< -90||lat>90||v<0||v>100)continue;
    const index=(90-lat)*360+lon;
    if(grid[index]===255)count++;
    grid[index]=Math.round(v);
  }
  if(count<grid.length*.99)throw Error('Incomplete OVATION field');
  return {points:[],updated:observation,forecast,grid};
}
export async function fetchAurora({signal}){
  return parseAurora(await fetchJSON(AURORA_URL,signal));
}

// Approximate subsolar point, NOAA GML fractional-year method, UTC.
export function sunPosition(now=Date.now()){
  const year=new Date(now).getUTCFullYear(), start=Date.UTC(year,0,1);
  const fraction=(now-start-43200000)/(Date.UTC(year+1,0,1)-start);
  const g=2*Math.PI*fraction;
  const c=Math.cos, s=Math.sin;
  const correction=229.18*(.000075+.001868*c(g)-.032077*s(g)-.014615*c(2*g)-.040849*s(2*g));
  const decl=.006918-.399912*c(g)+.070257*s(g)-.006758*c(2*g)+.000907*s(2*g)-.002697*c(3*g)+.00148*s(3*g);
  return {lat:decl/DEG,lon:wrap(180-((now%86400000)/minute+correction)/4)};
}

// Keep unknown cells transparent. Bilinear interpolation joins longitude 359 to 0.
export function auroraValue(grid, u, v){
  const x=(u+180)%360, y=Math.min(v,180);
  const i=x|0, j=y|0, k=(i+1)%360, m=Math.min(j+1,180);
  const a=grid[j*360+i], b=grid[j*360+k], c=grid[m*360+i], d=grid[m*360+k];
  if(a===255||b===255||c===255||d===255)return 0;
  return (a+(b-a)*(x-i))*(1-(y-j))+(c+(d-c)*(x-i))*(y-j);
}

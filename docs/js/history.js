import {fetchJSON} from './http.js';
import {WATER_MAX_AGE} from './water.js';

const DAY=86400000;
export function gaugeURL(id){
  const number=/^water-(\d{1,16})$/.exec(id)?.[1];
  if(!number)throw Error('Invalid gauge identifier');
  return 'https://pegelonline.wsv.de/webservices/rest-api/v2/stations/'+number+'/W/measurements.json?start=P1D';
}

export function parseSeries(records,now=Date.now()){
  if(!Array.isArray(records))throw Error('Invalid measurements');
  const unique=new Map();
  for(const entry of records){
    const stamp=entry?.timestamp;
    if(typeof stamp!=='string'|| !/(Z|[+-]\d\d:\d\d)$/.test(stamp) || !Number.isFinite(entry.value))continue;
    const time=Date.parse(stamp);
    if(!Number.isFinite(time)||time<now-DAY||time>now)continue;
    unique.set(time,entry.value);
  }
  const samples=[...unique].map(([time,v])=>({time,v})).sort((a,b)=>a.time-b.time);
  if(samples.length<2 || now-samples.at(-1).time>WATER_MAX_AGE)throw Error('Insufficient recent measurements');
  const intervals=samples.slice(1).map((p,i)=>p.time-samples[i].time).sort((a,b)=>a-b);
  const cadence=intervals[Math.floor((intervals.length-1)/2)];
  const maxGap=Math.min(90*60000,1.5*cadence);
  const values=samples.map(p=>p.v);
  const low=Math.min(...values), high=Math.max(...values);
  const groups=[];
  for(const sample of samples){
    const group=groups.at(-1);
    if(!group || sample.time-group.at(-1).time>maxGap)groups.push([sample]);
    else group.push(sample);
  }
  return {groups,low,high,count:samples.length,from:now-DAY,to:now};
}

const svg=(name,attrs={})=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
  return el;
};
const clock=ms=>new Date(ms).toISOString().slice(11,16);
export function gaugeChart(series,lang){
  const {low,high,groups,from,to,count}=series;
  const figure=document.createElement('figure');
  figure.className='hydro';
  const heading=document.createElement('figcaption');
  heading.textContent=(lang==='de'?'24 Stunden · ':'24 hours · ')+count+(lang==='de'?' Messwerte':' readings');
  const range=document.createElement('strong');
  range.textContent=low===high?low+' cm':low+' – '+high+' cm';
  const plot=svg('svg',{viewBox:'0 0 250 76',role:'img','aria-label':heading.textContent+' · '+range.textContent});
  for(const y of [10,38,66])plot.append(svg('path',{d:'M3 '+y+'h244',stroke:'#9dcaec38','stroke-dasharray':'3,4'}));
  const xy=p=>[3+244*(p.time-from)/DAY,high===low?38:66-56*(p.v-low)/(high-low)];
  for(const part of groups){
    if(part.length>1)plot.append(svg('polyline',{points:part.map(p=>xy(p).join(',')).join(' '),
      fill:'none',stroke:'#69aeff','stroke-width':1.8,'stroke-linejoin':'round'}));
    for(const p of part){
      const [cx,cy]=xy(p);
      const mark=svg('circle',{cx,cy,r:part.length===1||p===part.at(-1)?2.7:1.55,fill:'#a6dcff'});
      const tip=svg('title');
      tip.textContent=clock(p.time)+' UTC · '+p.v+' cm';
      mark.append(tip);plot.append(mark);
    }
  }
  const axis=document.createElement('div');
  for(const instant of [from,from+DAY/2,to]){
    const label=document.createElement('span');
    label.textContent=clock(instant)+(instant===to?' UTC':'');axis.append(label);
  }
  figure.append(heading,range,plot,axis);
  if(groups.length>1){
    const note=document.createElement('small');
    note.textContent=lang==='de'?'Unterbrechungen zeigen Messlücken.':'Breaks indicate gaps in readings.';
    figure.append(note);
  }
  return figure;
}

// Only the explicit chart request sends the selected public station ID to PEGELONLINE.
export function sampleAt(series,point){
  const sample=series.groups.flat().find(p=>p.time===point.time);
  if(!sample)return {status:'none'};
  return {status:sample.v===point.level?'same':'changed',level:sample.v};
}
export function gaugeHistory(id,lang,point){
  const wrap=document.createElement('section'),button=document.createElement('button');
  wrap.className='series';
  wrap.setAttribute('aria-live','polite');
  const de=lang==='de';
  button.textContent=de?'24-Stunden-Verlauf laden':'Load 24-hour history';
  button.onclick=async()=>{
    button.disabled=true;
    button.textContent=de?'Pegelverlauf wird geladen …':'Loading gauge data …';
    try{
      const data=await fetchJSON(gaugeURL(id));
      const series=parseSeries(data);
      if(!wrap.isConnected)return;
      const result=sampleAt(series,point);
      const note=document.createElement('p');
      note.className='limit';
      note.textContent={
        none:de?'Für diese Uhrzeit fehlt ein Vergleichswert.':'No reading at the same time.',
        same:de?'Gleicher Wert zur selben Zeit in der WSV-Reihe.':'Same value at the same time in the WSV series.',
        changed:(de?'Abweichender Wert zur selben Zeit in der WSV-Reihe · ':'Different value at the same time in the WSV series · ')+result.level+' cm'
      }[result.status]+' '+(de?'Beide Angaben stammen vom selben Pegel.':'Both readings come from the same gauge.');
      wrap.replaceChildren(gaugeChart(series,lang),note);
    }catch{
      button.disabled=false;
      button.textContent=de?'Verlauf fehlt · Erneut versuchen':'No history · Retry';
    }
  };
  wrap.append(button);return wrap;
}

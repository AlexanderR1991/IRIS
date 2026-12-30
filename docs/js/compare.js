import {checkWeather,supportsWeather} from './weather-check.js';
import {checkQuake,checkReport} from './quake-check.js';
import {icon} from './icons.js';

function node(tag,text='',cls=''){
  const el=document.createElement(tag);
  el.textContent=text;
  el.className=cls;
  return el;
}
function source(name,url){
  const el=node('a',name);
  el.href=url;
  el.target='_blank';
  el.rel='noopener noreferrer';
  el.append(icon('external'));
  return el;
}
const license=()=>source('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/');

// The secondary service is contacted only on request, and only for this panel.
export function comparePoint(p,lang,signal){
  const tr=(de,en)=>lang==='en'?en:de;
  const weather=p.layer==='weather', quake=p.layer==='quakes', report=p.layer==='gdacs';
  const panel=node('section','','measure');
  panel.setAttribute('aria-live','polite');
  if(!report && !quake && !(weather && supportsWeather(p))){
    if(p.references?.length){
      panel.append(node('strong',tr('Von NASA genannte Quellen','Sources listed by NASA')));
      for(const ref of p.references)panel.append(source(ref.id,ref.url));
    }else if(weather)panel.append(node('p',tr('Keine Vergleichsstation hinterlegt.','No comparison station listed.')));
    return panel.childElementCount?panel:null;
  }
  const button=node('button',report?tr('Mit USGS vergleichen','Compare with USGS'):weather?tr('Mit Station vergleichen','Compare with station'):tr('Mit EMSC vergleichen','Compare with EMSC'));
  const fmt=new Intl.NumberFormat(lang,{maximumFractionDigits:1});
  const f=n=>fmt.format(n);
  const stamp=ms=>new Intl.DateTimeFormat(lang,{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'UTC'}).format(ms)+' UTC';
  function reading(a,b,hint){
    const row=node('div','','readingPair');
    row.append(node('b',a),node('span','↔'),node('b',b));
    panel.append(row,node('p',hint));
  }
  button.prepend(icon('layers'));
  button.onclick=async()=>{
    button.setAttribute('aria-disabled','true');
    if(button.dataset.busy)return;
    button.dataset.busy='1';
    button.textContent=tr('Vergleiche …','Comparing …');
    try{
      const data=await (weather?checkWeather:report?checkReport:checkQuake)(p,{signal});
      if(signal.aborted || !panel.isConnected)return;
      const focused=document.activeElement===button;
      panel.replaceChildren();
      if(data.status==='none'){
        panel.append(node('p',weather?tr('Keine zeitnahe Messung im Umkreis von 30 km.','No recent reading within 30 km.'):
          tr('Kein zeitlich und räumlich passender Eintrag in dieser Auswahl.','No matching time and location in this sample.')));
      }else if(weather){
        const o=data.observation;
        panel.append(node('strong',tr('Modell und Station','Model and station')));
        reading(f(p.temperature)+' °C',f(o.temperature)+' °C',
          tr('Abstand der Werte','Absolute difference')+' · '+f(Math.abs(p.temperature-o.temperature))+' °C');
        panel.append(node('p',o.name+' · '+o.stationId+' · '+f(o.km)+' km\n'+stamp(o.time)),
          node('p',tr('Ort und Zeitpunkt können abweichen.','Location and time can differ.')));
      }else{
        panel.append(node('strong',data.status==='match'?tr('Enger Treffer','Close match'):tr('Zuordnung offen','Uncertain match')));
        for(const entry of data.candidates){
          reading((report?'GDACS ':'USGS ')+f(p.mag),(report?'USGS ':'EMSC ')+f(entry.mag),f(entry.km)+' km · '+f(Math.abs(entry.time-p.time)/1000)+' s · '+
            tr('Tiefe','Depth')+' '+f(entry.depth)+' km');
          panel.append(source([entry.auth,entry.magtype,stamp(entry.time)].filter(Boolean).join(' · '),entry.url));
        }
        panel.append(node('p',tr('Die Kataloge können dieselben Messungen und unterschiedliche Magnitudenskalen verwenden.',
          'Catalogues can share observations and use different magnitude scales.')));
      }
      panel.append(source(data.label,data.url));
      if(quake || p.id==='weather-eilenburg')panel.append(license());
      if(focused)panel.querySelector('a').focus({preventScroll:true});
    }catch{
      if(signal.aborted || !panel.isConnected)return;
      button.removeAttribute('aria-disabled');
      delete button.dataset.busy;
      button.textContent=tr('Abruf fehlgeschlagen · Erneut versuchen','Fetch failed · Retry');
    }
  };
  panel.append(button);
  return panel;
}

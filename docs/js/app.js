import {comparePoint} from './compare.js';
import {gaugeHistory} from './history.js';
import {catalog} from './catalog.js';
import {LiveSource,providers} from './live.js';
import {layers, names, searchPoints, formatPosition} from './layers.js';
import {mountNews} from './weltnews.js';
import {geocode,localPlaces} from './places.js';
import {groupPoints,pixel} from './geo.js';
import {copy} from './copy.js';
import {icon} from './icons.js';
import {mountGlobe} from './navigation.js';

const $ = id=>document.getElementById(id);
const compact = matchMedia('(max-width:790px), (max-height:530px)');
const repo = 'https://github.com/AlexanderR1991/IRIS';
const opts = new URLSearchParams(location.search);
let lang = opts.get('lang')==='en'?'en':'de';
let detailRequest, news, interest, placeController, localRows=[], globe, selected=null, selection=[], focusBeforeDetail, matches=[], rowIndex=-1;

const enabled=new Set(Object.keys(layers).filter(k=>!layers[k].remote));
const t = key => copy[key][lang==='de'?0:1];
const all=()=>catalog.concat(currentPoints());
const value=p=>lang==='de'&&p.value?p.value.replace('.',','):p.value;
const title = p => p.layer==='quakes'?'M '+p.mag.toFixed(1)+' · '+p.title:names(p,lang);
const coord = p=>formatPosition(p,lang);
const utc = ms => new Date(ms).toISOString().slice(11,19);
const color = point => layers[point.layer].color;
const element=(tag,cls='',text='')=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  return el;
};
function link(url,label,cls='smallLink') {
  const a=element('a',cls,label);
  a.href=url;
  a.target='_blank'; a.rel='noopener noreferrer';
  a.append(icon('external'));return a;
}
function label(el,name) {
  el.title=name;
  el.setAttribute('aria-label',name);
}
function setLocation(id=''){
  const url = new URL(location.href);
  url.hash=id;
  if(lang==='en')url.searchParams.set('lang',lang);
  else url.searchParams.delete('lang');
  history.replaceState(null,'',url);
}
function showMessage(key){
  $('message').hidden=!key;
  $('message').textContent=key?t(key):'';
}
function fold(value){
  $('layerBody').hidden=value;
  $('panel').classList.toggle('collapsed',value);
  $('fold').setAttribute('aria-expanded',String(!value));
}
const liveKeys=Object.keys(layers).filter(k=>layers[k].remote);
const sources=Object.fromEntries(Object.entries(providers).map(([id,config])=>[
  id,new LiveSource(config,changed=>changed?feedChanged(id):renderLayers())
]));
let liveTab=true, solar=false;
const activeSources=()=>Object.values(sources).filter(s=>s.active);
const counts=()=>liveKeys.filter(k=>enabled.has(k)).length;
const providerFor=key=>sources[layers[key].remote];
const eventsOf=key=>providerFor(key)?.data?.points.filter(p=>p.layer===key)||[];
const currentPoints=()=>activeSources().flatMap(src=>src.data?.points??[]).filter(p=>enabled.has(p.layer));

function toggle(keys,on){
  for(const key of keys) {
    if(on)enabled.add(key);
    else enabled.delete(key);
  }
  for(const [id,src] of Object.entries(sources)){
    src.setActive(liveKeys.some(key=>layers[key].remote===id && enabled.has(key)));
  }
  feedChanged('aurora');
}
function action(text,fn,cls=''){
  const b=element('button',cls,text);
  b.onclick=fn;
  return b;
}
function showLayer(key){
  const events=eventsOf(key);
  if(!events.length)return;
  if(key==='water'){
    if(compact.matches)fold(true);
    globe.center({lat:51.3,lon:10.4},9);
  }else if(events.length===1)openPoints(events);
  else {
    $('search').focus();
    $('search').value=layers[key][lang];
    search();
  }
}
function statusFor(key,source){
  const def=layers[key],data=source.data;
  if(!enabled.has(key)){
    if(key==='weather')return 'Open-Meteo · '+t('model');
    if(key==='water')return lang==='de'?'WSV · Bundeswasserstraßen':'WSV · German waterways';
    if(key==='quakes')return 'USGS · M ≥ 2.5';
    if(key==='iss')return t('simulation')+' · 15 s';
    if(key==='aurora')return t('forecast')+' · OVATION';
    return 'NASA EONET · '+(lang==='de'?'offen':'open');
  }
  if(!data)return source.controller?t('load'):t('error');
  if(key==='aurora')return t('forecast')+' · '+utc(data.forecast).slice(0,5)+' UTC';
  if(def.remote==='events'){
    const last=eventsOf(key)[0];
    if(!last)return t('none');
    return t('latest')+' · '+new Date(last.time).toISOString().slice(0,10);
  }
  const prefix=key==='water'?t('query'):key==='weather'?t('model'):key==='iss'?'ISS':'USGS';
  return prefix+' · '+utc(key==='water'?data.received:data.updated)+' UTC';
}
function renderLayers(){
  const n=counts();
  $('liveTab').textContent=t('liveTab')+(n?' · '+n:'');
  $('liveTab').classList.toggle('hasData',activeSources().some(s=>s.data));
  $('catalogTab').textContent=t('catalogTab')+' · '+catalog.length;
  $('liveTab').setAttribute('aria-pressed',String(liveTab));
  $('catalogTab').setAttribute('aria-pressed',String(!liveTab));
  $('enable').hidden=!liveTab;
  $('enable').textContent=n===liveKeys.length?t('off'):n?t('rest'):t('on');
  $('enable').setAttribute('aria-pressed',String(n===liveKeys.length));
  $('attribution').hidden=!sources.weather.data;
  for(const [key,def] of Object.entries(layers)) {
    const btn=$('toggle-'+key), src=providerFor(key);
    const on=enabled.has(key);
    btn.parentElement.hidden=!!src!==liveTab;
    const count=src?eventsOf(key).length:catalog.filter(p=>p.layer===key).length;
    const number=src && (!on || !src.data || key==='aurora')?def.hint:String(count);
    btn.setAttribute('aria-checked',String(on));
    btn.querySelector('.layerName').replaceChildren(def[lang],element('small','',number));
    if(!src)continue;
    const status=btn.querySelector('.state');
    status.textContent=statusFor(key,src);
    status.classList.toggle('bad',src.failure&&!src.controller);
    btn.title=src.config.label+(def.remote==='events'?' · '+t('sourceNote'):'');
    const tools=btn.nextElementSibling;
    if(!on){tools.hidden=true;tools.classList.remove('inlinePick');continue;}
    tools.replaceChildren();
    if(src.failure&&!src.controller){
      tools.append(action(t('reload'),()=>src.refresh()),link(src.config.url,src.config.label,''));
    }else if(src.data){
      if(key==='aurora'){
        tools.append(element('span','legendBar',t('field')));
        for(const [k,lat] of [['north',85],['south',-85]]){
          tools.append(action(t(k),()=>{if(compact.matches)fold(true);mark(null);globe.center({lat,lon:0},1.42);}));
        }
      }else if(count){
        const caption=key==='water'?(lang==='de'?'Deutschland':'Germany'):t('display');
        const go=action('',()=>showLayer(key));
        go.append(icon(key==='water'||count===1?'cross':'list'));
        label(go,def[lang]+' · '+caption);
        tools.append(go);
      }
    }
    tools.classList.toggle('inlinePick',!!src.data && count>0);
    tools.hidden=!tools.childElementCount;
  }
  $('browseText').textContent=t('browse')+' ('+all().length+')';
}
function buildLayers(){
  for(const [key,def] of Object.entries(layers)){
    const row=element('div'), btn=element('button','layer'), legend=element('span','legend');
    btn.id='toggle-'+key;
    btn.setAttribute('role','switch');
    btn.style.setProperty('--color',def.color);
    legend.append(element('span','layerName'));
    if(def.remote)legend.append(element('span','state'));
    btn.append(icon(def.icon),legend,element('span','switch'));
    btn.onclick=()=>toggle([key],!enabled.has(key));
    const extra=element('div','pickRow');
    extra.hidden=true;
    row.append(btn,extra);
    $('layers').append(row);
  }
  $('liveTab').onclick=()=>{liveTab=true;renderLayers();};
  $('catalogTab').onclick=()=>{liveTab=false;renderLayers();};
  $('enable').onclick=()=>toggle(liveKeys,counts()!==liveKeys.length);
  $('solar').onclick=()=>{
    solar=!solar;
    $('solar').setAttribute('aria-pressed',String(solar));
    globe.refresh();
  };
}

function result(p,option=false){
  const btn=element('button','result');
  btn.style.setProperty('--color',color(p));
  const name=element('span','',title(p)+(p.value?' · '+value(p):''));
  name.append(element('small','',layers[p.layer][lang]+' · '+(p.river||p.source)));
  btn.append(icon(layers[p.layer].icon),name);
  if(option) {
    btn.setAttribute('role','option');btn.tabIndex=-1;
    btn.id='opt-'+p.id;
    btn.setAttribute('aria-selected','false');
  }
  btn.onclick=()=>openPoints([p]);
  return btn;
}
function paginate(container,points,option=false) {
  let index=0;
  container.replaceChildren();
  const next=()=>{
    more.remove();
    const batch=points.slice(index,index+60);
    container.append(...batch.map(p=>result(p,option)));
    index+=batch.length;
    if(index<points.length)container.append(more);
  };
  const more=action(t('more'),next,'more');
  more.tabIndex=option?-1:0;
  next();
}
function mark(point){
  interest=point;
  $('interest').textContent=point?.place||'';
  globe.markers();
}
function navigateTo(p){
  hideSearch();$('search').blur();closeDetail(false);news.reset();news.collapse();
  mark(p);globe.street(p,p.z);$('stage').focus({preventScroll:true});
}
function placeButton(p){
  const btn=action('',()=>navigateTo(p),'result placeHit');
  const name=element('span','',p.place);
  name.append(element('small','',t('locate')));
  btn.append(icon('street'),name);
  return btn;
}
async function addressSearch(){
  const q=$('search').value.trim(),out=$('places');
  if(q.length<3)return;
  placeController?.abort();
  const controller=placeController=new AbortController();
  out.replaceChildren(element('p','',t('load')));
  try{
    const rows=await geocode(q,lang,controller.signal);
    if(controller.signal.aborted)return;
    localRows=rows;
    matches=[];rowIndex=-1;
    $('matches').replaceChildren();$('resultTitle').textContent='';
    out.replaceChildren(...rows.map(placeButton));
    if(!rows.length)out.append(element('p','',t('none')));
    out.append(link('https://www.openstreetmap.org/copyright','Photon · © OpenStreetMap contributors'));
  }catch{
    if(!controller.signal.aborted)out.replaceChildren(element('p','','Photon · '+t('error')),action(t('reload'),addressSearch,'smallLink'));
  }
}
function search(){
  news?.collapse();
  placeController?.abort();
  const q=$('search').value.trim();
  localRows=localPlaces(q,news?.snapshot());
  $('places').replaceChildren(...localRows.map(placeButton));
  if(q.length>=3)$('places').append(action(t('address'),addressSearch,'lookup'));
  if(!$('detail').hidden)closeDetail(false);
  if(compact.matches)fold(true);
  rowIndex=-1;
  $('search').removeAttribute('aria-activedescendant');
  matches=searchPoints(all(),$('search').value,lang);
  paginate($('matches'),matches,true);
  // Keep the first keyboard target aligned with the first visible result.
  if(matches.length&&matches.length<=5)$('results').append($('places'));
  else $('results').prepend($('places'));
  if(!matches.length&&!localRows.length&&q.length<3)$('matches').append(element('p','',t('empty')));
  $('resultTitle').textContent=($('search').value?t('hits'):t('browse'))+' · '+matches.length;
  $('results').hidden=false;
  $('results').scrollTop=0;
  $('clear').hidden=false;
  document.querySelector('kbd').hidden=true;
  $('search').setAttribute('aria-expanded','true');
}
function hideSearch(){
  placeController?.abort();
  $('results').hidden=true;
  $('clear').hidden=true;
  $('search').value='';
  $('search').removeAttribute('aria-activedescendant');
  $('search').setAttribute('aria-expanded','false');
  document.querySelector('kbd').hidden=false;
}
function openPoints(items){
  news.collapse();mark(null);
  if(!$('results').hidden) focusBeforeDetail=$('search');
  else if($('detail').hidden)focusBeforeDetail=document.activeElement;
  hideSearch();$('search').blur();
  selection=items;
  selected=items.length===1 ? items[0] : null;
  $('panel').hidden=true;
  $('detail').hidden=false;
  $('detail').scrollTop=0;
  globe.stop();
  if(selected){
    enabled.add(selected.layer);
    setLocation(layers[selected.layer].remote?'':selected.id);
    renderLayers();
    globe.center(selected,globe.getView().view.streetZoom!=null?undefined:selected.layer==='water'?9:selected.layer==='iss'?1.1:undefined);
  }
  renderDetail();
  $('detail').focus({preventScroll:true});
}
function renderDetail(){
  detailRequest?.abort();
  const p=selected, out=$('content');
  if(!p){
    const list=element('div');
    out.replaceChildren(element('h2','',t('group')+' · '+selection.length));
    const focus=selection[0];
    out.append(action(t('zoomGroup'),()=>{closeDetail(false);globe.street(focus,Math.min(19,(globe.getView().view.streetZoom??8)+2));},'smallLink groupZoom'),list);
    paginate(list,selection);
    return;
  }
  const meta=element('div','meta overline');
  meta.style.setProperty('--color',color(p));
  meta.append(icon(layers[p.layer].icon),layers[p.layer][lang]);
  out.replaceChildren(meta,element('h2','',title(p)),element('span','location',coord(p)));
  const source=providerFor(p.layer);
  if(p.value){
    const reading=element('strong','reading',value(p));
    reading.style.setProperty('--color',color(p));
    out.append(reading);
  }
  if(source){
    const date=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'medium',timeZone:'UTC'}).format(p.time);
    const kind={weather:'model',water:'measurement',iss:'simulation'}[p.layer]||'latest';
    out.append(element('span','date',t(kind)+' · '+date+' UTC'));
    if(p.layer==='quakes')out.append(element('p','',t('depth')+' '+p.depth.toFixed(1)+' km'),
      element('span','location',t('time')+' '+utc(source.data.updated)+' UTC'));
  }
  if(p.layer==='water')out.append(gaugeHistory(p.id,lang,p));
  if(source && (p.layer==='weather'||p.layer==='quakes'||p.references?.length)){
    detailRequest=new AbortController();
    const check=comparePoint(p,lang,detailRequest.signal);
    if(check)out.append(check);
  }
  if(p.note)out.append(element('p','',p.note[lang]));
  if(layers[p.layer].remote==='events')out.append(element('p','limit',t('sourceNote')));
  if(p.layer==='cams') out.append(element('p','',t('cameraNote')));
  out.append(element('span','credit',p.source),link(p.url,t(p.layer==='cams'?'camera':'source'),'sourceLink'));
  if(p.layer!=='iss')out.append(action(t('locate'),()=>{globe.street(p,14);},'smallLink'));
  if(p.layer==='weather')out.append(link(p.license,'CC BY 4.0'));
  if(p.id==='weather-eilenburg'||p.id==='water-501060')out.append(link('https://www.umwelt.sachsen.de/umwelt/infosysteme/hwims/portal/web/wasserstand-flussgebiet-105',t('river')));
  if(p.id==='site-giza'||p.id==='weather-giza')out.append(link('https://alexanderr1991.github.io/GIZA/',t('giza')));
}
function closeDetail(restore=true){
  if($('detail').hidden)return;
  detailRequest?.abort();
  selected=null;selection=[];setLocation();
  $('detail').hidden=true;$('panel').hidden=false;
  if(compact.matches)fold(true);
  globe.refresh();
  if(restore){
    const target=focusBeforeDetail?.isConnected && focusBeforeDetail!==$('search') ? focusBeforeDetail : $('stage');
    target.focus({preventScroll:true});
  }
}
function renderPins(view,box){
  news?.move(view,box);
  const target=$('interest');
  const projected=interest&&pixel(interest,view,box);
  target.hidden=!projected?.visible || (interest?.scope==='place' && view.streetZoom>13);
  if(!target.hidden){
    target.style.left=projected.x+'px';target.style.top=projected.y+'px';
  }
  const shown=all().filter(p=>enabled.has(p.layer));
  const station=shown.find(p=>p.layer==='iss');
  if(station){shown.splice(shown.indexOf(station),1);shown.unshift(station);}
  if(selected)shown.sort((a,b)=>Number(b.id===selected.id)-Number(a.id===selected.id));
  const groups=groupPoints(shown,view,box,compact.matches?32:27);
  const fragment=document.createDocumentFragment();
  for(const {x,y,items} of groups){
    const first=items[0], multi=items.length>1;
    const active=selected?.id===first.id;
    const pin=element('button','pin'+(multi?' multi':'')+(active?' active':''));
    pin.style.left=x+'px';pin.style.top=y+'px';
    pin.style.setProperty('--color',color(first));
    const text=multi&&!active ? items.length+' · '+t('group'):title(first)+(first.value?' · '+value(first):'');
    pin.setAttribute('aria-label',text);
    if(multi){
      pin.append(element('b','',String(items.length)));
      const colors=[...new Set(items.map(color))];
      if(colors.length>1){
        const step=100/colors.length;
        pin.style.setProperty('--ring','conic-gradient('+colors.map((c,i)=>c+' '+i*step+'% '+(i+1)*step+'%').join(',')+')');
      }
    }else if(first.layer==='iss'){
      pin.classList.add('station');
      pin.append(icon('iss'),element('span','readout','ISS'));
    }else if(first.layer==='weather'&&!compact.matches && !active && x>35 && x<box.w-35 &&
        !groups.some(g=>Math.abs(g.x-x)<39&&g.y>y&&g.y-y<45)){
      pin.append(element('span','readout',value(first)));
    }
    pin.append(element('em','',text));
    pin.onclick=()=>openPoints(items);
    fragment.append(pin);
  }
  $('pins').replaceChildren(fragment);
}
function feedChanged(id){
  // Reconcile visible records when a feed retracts or corrects a report.
  if(selection.some(p=>layers[p.layer].remote===id)){
    const map=new Map(all().map(p=>[p.id,p]));
    selection=selection.map(p=>map.get(p.id)).filter(Boolean);
    if(selection.length){
      selected=selection.length===1?selection[0]:null;renderDetail();
    }else closeDetail(false);
  }
  renderLayers();
  if(id==='aurora')globe.refresh();
  else globe.markers();
  if(!$('results').hidden && id!=='iss')search();
  if(id==='iss' && !$('results').hidden){
    const item=matches.findIndex(p=>p.layer==='iss');
    const station=searchPoints(sources.iss.data?.points||[],$('search').value,lang)[0];
    if(item===-1 && !station)return;
    if(item===-1 || !station)search();
    else {
      matches[item]=station;
      const old=$('opt-'+station.id);
      if(old){
        const replacement=result(station,true);
        replacement.setAttribute('aria-selected',String(item===rowIndex));
        old.replaceWith(replacement);
      }
    }
  }
  const offline=Object.entries(sources).filter(([,s])=>s.active&&s.failure).map(([,s])=>s.config.label);
  $('feedStatus').textContent=offline.length?t('error')+' · '+offline.join(', '):'';
}
function checkFeed(){
  for(const src of activeSources())src.check(!document.hidden);
}
function translate(){
  document.documentElement.lang=lang;
  news?.locale();
  label($('street'),t('streetText')+' · OpenStreetMap');
  for(const id of ['layersTitle','hint','nightText','streetText','retryTiles'])$(id).textContent=t(id);
  for(const id of ['code','info','language','in','out','grid','home','rotate','clear','close','solar','coord']) label($(id),t(id));
  $('stage').setAttribute('aria-label',t('stage'));
  $('controls').setAttribute('aria-label',t('controls'));
  $('dismiss').setAttribute('aria-label',t('close'));
  $('language').textContent=lang.toUpperCase();
  $('codeText').textContent=t('code');
  $('vera').href='https://alexanderr1991.github.io/Vera/'+lang+'/';
  $('search').placeholder=t('search');
  $('search').setAttribute('aria-label',t('search'));
  $('matches').setAttribute('aria-label',t('hits'));
  const heading=element('h2','','IRIS · The Eyes of Vera');
  heading.id='modalHeading';
  $('explain').replaceChildren(heading,element('p','',t('tagline')),element('h3','',t('controls')),
    element('p','',t('hint')),element('h3','',t('origin')),element('p','',t('data')),element('p','',t('feed')),element('p','',t('space')),
    element('h3','',t('method')),element('p','',t('maps')),element('p','',t('details')),element('p','',t('newsInfo')),
    ...Object.values(providers).map(def=>link(def.url,def.label)),
    link(repo+'/blob/main/SOURCES.md',t('aboutLinks')),link(repo+'/blob/main/ROADMAP.md',t('roadmap')));
  renderLayers();
  if(!$('detail').hidden)renderDetail();
  globe?.refresh();
}

for(const el of document.querySelectorAll('[data-icon]'))el.append(icon(el.dataset.icon));
$('language').onclick=()=>{lang=lang==='de'?'en':'de';setLocation(location.hash.slice(1));translate();};
$('info').onclick=()=>{$('about').showModal();globe.stop();};
$('dismiss').onclick=()=>$('about').close();
$('close').onclick=()=>closeDetail();
$('fold').onclick=()=>{news?.collapse();fold(!$('layerBody').hidden);};
$('browse').onclick=()=>{$('search').focus();search();};

$('search').onfocus=$('search').oninput=search;
$('search').onclick=()=>{if($('results').hidden)search();};
$('clear').onclick=()=>{hideSearch();$('stage').focus();};
$('search').onkeydown=e=>{
  if(e.key==='Enter'&&rowIndex<0&&localRows.length&&(!matches.length||matches.length>5)){
    e.preventDefault();navigateTo(localRows[0]);return;
  }
  if(e.key==='Enter'&&!matches.length&&$('search').value.trim().length>=3){
    e.preventDefault();addressSearch();return;
  }
  if(e.key==='Enter'&&matches.length){
    e.preventDefault();openPoints([matches[Math.max(0,rowIndex)]]);
  }
  if(['ArrowDown','ArrowUp'].includes(e.key)&&matches.length){
    e.preventDefault();
    rowIndex=rowIndex<0?(e.key==='ArrowDown'?0:matches.length-1):
      (rowIndex+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length;
    const rows=$('matches').children;
    while(rows.length<=rowIndex+1 && $('matches').querySelector('.more'))$('matches').querySelector('.more').click();
    Array.from(rows).forEach((el,i)=>el.setAttribute('aria-selected',String(i===rowIndex)));
    $('search').setAttribute('aria-activedescendant',rows[rowIndex].id);
    rows[rowIndex].scrollIntoView({block:'nearest'});
  }
};
document.addEventListener('pointerdown',e=>{
  if(!$('searchBox').contains(e.target))hideSearch();
  if(compact.matches && !$('panel').contains(e.target))fold(true);
});
document.addEventListener('focusin',e=>{if(!$('searchBox').contains(e.target))hideSearch();});
document.addEventListener('keydown',e=>{
  if($('about').open)return;
  if(e.key==='Escape'){
    if(!$('results').hidden){hideSearch();$('stage').focus();}
    else if(!$('detail').hidden)closeDetail();
    else fold(true);
  }
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&document.activeElement?.tagName!=='INPUT'){
    e.preventDefault();$('search').focus();
  }
});
function clock(){
  const now=new Date();
  $('utc').dateTime=now.toISOString();
  $('utc').textContent=utc(now);
}
buildLayers();fold(compact.matches);translate();clock();
globe=mountGlobe({renderPins, coordinates:coord,onReset:()=>{closeDetail(false);mark(null);news.reset();},message:showMessage,fields:()=>({solar,aurora:sources.aurora.data?.grid})});
news=mountNews({globe,language:()=>lang,mark,clearPanels:()=>{closeDetail(false);if(compact.matches)fold(true);}});
$('street').onclick=()=>{
  const {view}=globe.getView();
  if(view.streetZoom==null)globe.street(view,12);
  else globe.center(view,5);
};
compact.addEventListener('change',()=>fold(compact.matches));
setInterval(clock,1000);
setInterval(checkFeed,1000);
setInterval(()=>{if(solar&&!document.hidden)globe.refresh();},60000);
document.addEventListener('visibilitychange',checkFeed);
const initial=catalog.find(p=>p.id===location.hash.slice(1));
if(initial)openPoints([initial]);
else if(opts.get('ort')==='eilenburg')navigateTo(localPlaces('Eilenburg')[0]);

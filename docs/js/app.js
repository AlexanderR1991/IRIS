import {catalog} from './catalog.js';
import {fetchQuakes, QUAKES_MAX_AGE} from './feeds.js';
import {layers, names, searchPoints, formatPosition} from './layers.js';
import {groupPoints} from './geo.js';
import {copy} from './copy.js';
import {icon} from './icons.js';
import {mountGlobe} from './navigation.js';

const $ = id=>document.getElementById(id);
const compact = matchMedia('(max-width:790px), (max-height:530px)');
const repo = 'https://github.com/AlexanderR1991/IRIS';
const opts = new URLSearchParams(location.search);
let lang = opts.get('lang')==='en'?'en':'de';
let globe, selected=null, selection=[], focusBeforeDetail, matches=[], rowIndex=-1;
let quakes=[], updated=0, controller=null, failure=false, attempted=0;
const enabled=new Set(Object.keys(layers).filter(k=>!layers[k].remote));
const t = key => copy[key][lang==='de'?0:1];
const all = ()=>catalog.concat(quakes);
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
function renderLayers(){
  for(const [key,def] of Object.entries(layers)) {
    const btn=$('toggle-'+key);
    const count=all().filter(p=>p.layer===key).length;
    const number=def.remote && !updated?'24 h':String(count);
    btn.setAttribute('aria-checked',String(enabled.has(key)));
    btn.querySelector('.layerName').replaceChildren(def[lang],element('small','',number));
    if(def.remote)btn.title=t('feed');
  }
  $('browseText').textContent=t('browse')+' ('+all().length+')';
  $('feedNote').hidden=!enabled.has('quakes');
  $('feedStatus').textContent=controller?t('load'):failure?t('error'):'USGS · '+utc(updated)+' UTC';
  $('reload').disabled=!!controller;
}
function buildLayers(){
  for(const [key,def] of Object.entries(layers)) {
    const btn=element('button','layer');
    btn.id='toggle-'+key;
    btn.setAttribute('role','switch');
    btn.style.setProperty('--color',def.color);
    btn.append(icon(def.icon),element('span','layerName'),element('span','switch'));
    btn.onclick=()=>{
      if(enabled.has(key))enabled.delete(key);
      else enabled.add(key);
      if(key==='quakes'){
        if(enabled.has(key))loadFeed();
        else {
          controller?.abort();controller=null;
          quakes=[];updated=0;failure=false;
        }
      }
      renderLayers();globe.refresh();
    };
    $('layers').append(btn);
  }
}
function result(p,option=false){
  const btn=element('button','result');
  btn.style.setProperty('--color',color(p));
  const name=element('span','',title(p));
  name.append(element('small','',layers[p.layer][lang]+' · '+p.source));
  btn.append(icon(layers[p.layer].icon),name);
  if(option) {
    btn.setAttribute('role','option');btn.tabIndex=-1;
    btn.id='opt-'+p.id;
    btn.setAttribute('aria-selected','false');
  }
  btn.onclick=()=>openPoints([p]);
  return btn;
}
function search(){
  if(!$('detail').hidden)closeDetail(false);
  if(compact.matches)fold(true);
  rowIndex=-1;
  $('search').removeAttribute('aria-activedescendant');
  matches=searchPoints(all(),$('search').value,lang);
  $('matches').replaceChildren(...matches.map(p=>result(p,true)));
  if(!matches.length)$('matches').append(element('p','',t('empty')));
  $('resultTitle').textContent=($('search').value?t('hits'):t('browse'))+' · '+matches.length;
  $('results').hidden=false;
  $('results').scrollTop=0;
  $('clear').hidden=false;
  document.querySelector('kbd').hidden=true;
  $('search').setAttribute('aria-expanded','true');
}
function hideSearch(){
  $('results').hidden=true;
  $('clear').hidden=true;
  $('search').value='';
  $('search').removeAttribute('aria-activedescendant');
  $('search').setAttribute('aria-expanded','false');
  document.querySelector('kbd').hidden=false;
}
function openPoints(items){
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
    setLocation(selected.layer==='quakes'?'':selected.id);
    renderLayers();
    globe.center(selected);
  }
  renderDetail();
  $('detail').focus({preventScroll:true});
}
function renderDetail(){
  const p=selected, out=$('content');
  if(!p){
    out.replaceChildren(element('h2','',t('group')), ...selection.map(item=>result(item)));
    return;
  }
  const meta=element('div','meta overline');
  meta.style.setProperty('--color',color(p));
  meta.append(icon(layers[p.layer].icon),layers[p.layer][lang]);
  out.replaceChildren(meta,element('h2','',title(p)),element('span','location',coord(p)));
  if(p.layer==='quakes'){
    const date=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'medium',timeZone:'UTC'}).format(p.time);
    out.append(element('p','',date+' UTC · '+t('depth')+' '+p.depth.toFixed(1)+' km'),
      element('span','location',t('time')+' '+utc(updated)+' UTC'));
  }else out.append(element('p','',p.note[lang]));
  if(p.layer==='cams') out.append(element('p','',t('cameraNote')));
  out.append(element('span','credit',p.source),link(p.url,t(p.layer==='cams'?'camera':'source'),'sourceLink'));
  if(p.id==='site-giza')out.append(link('https://alexanderr1991.github.io/GIZA/',t('giza')));
}
function closeDetail(restore=true){
  if($('detail').hidden)return;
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
  const shown=all().filter(p=>enabled.has(p.layer));
  if(selected)shown.sort((a,b)=>Number(b.id===selected.id)-Number(a.id===selected.id));
  const groups=groupPoints(shown,view,box,compact.matches?32:27);
  const fragment=document.createDocumentFragment();
  for(const {x,y,items} of groups){
    const first=items[0], multi=items.length>1;
    const active=selected?.id===first.id;
    const pin=element('button','pin'+(multi?' multi':'')+(active?' active':''));
    pin.style.left=x+'px';pin.style.top=y+'px';
    pin.style.setProperty('--color',color(first));
    const text=multi&&!active ? items.length+' · '+t('group'):title(first);
    pin.setAttribute('aria-label',text);
    if(multi)pin.append(element('b','',String(items.length)));
    pin.append(element('em','',text));
    pin.onclick=()=>openPoints(items);
    fragment.append(pin);
  }
  $('pins').replaceChildren(fragment);
}
function feedChanged(){
  // A refresh may remove or correct an event while its details are visible.
  if(selection.some(p=>p.layer==='quakes')){
    selection=selection.map(item=>all().find(p=>p.id===item.id)).filter(Boolean);
    if(selection.length){
      selected=selection.length===1?selection[0]:null;renderDetail();
    }else closeDetail(false);
  }
  renderLayers();globe.refresh();
  if(!$('results').hidden)search();
}
async function loadFeed(){
  if(!enabled.has('quakes') || controller)return;
  const current=new AbortController();
  controller=current;attempted=Date.now();renderLayers();
  try{
    const data=await fetchQuakes({signal:current.signal});
    if(controller!==current)return;
    updated=data.updated;
    quakes=data.points.map(p=>({...p,layer:'quakes',source:'USGS'}));
    failure=false;
  }catch{
    if(controller!==current)return;
    quakes=[];updated=0;failure=true;
  }finally{
    if(controller===current){controller=null;feedChanged();}
  }
}
function checkFeed(){
  if(!enabled.has('quakes'))return;
  if(updated && Date.now()-updated>QUAKES_MAX_AGE){
    updated=0;quakes=[];failure=true;feedChanged();
  }
  if(!document.hidden && Date.now()-attempted>=300000)loadFeed();
}
function translate(){
  document.documentElement.lang=lang;
  for(const id of ['layersTitle','hint','nightText'])$(id).textContent=t(id);
  for(const id of ['code','info','language','in','out','grid','home','rotate','clear','close','reload','coord']) label($(id),t(id));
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
    element('p','',t('hint')),element('h3','',t('origin')),element('p','',t('data')),element('p','',t('feed')),
    element('h3','',t('method')),element('p','',t('maps')),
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
$('fold').onclick=()=>fold(!$('layerBody').hidden);
$('browse').onclick=()=>{$('search').focus();search();};
$('reload').onclick=loadFeed;
$('search').onfocus=$('search').oninput=search;
$('search').onclick=()=>{if($('results').hidden)search();};
$('clear').onclick=()=>{hideSearch();$('stage').focus();};
$('search').onkeydown=e=>{
  if(e.key==='Enter'&&matches.length){
    e.preventDefault();openPoints([matches[Math.max(0,rowIndex)]]);
  }
  if(['ArrowDown','ArrowUp'].includes(e.key)&&matches.length){
    e.preventDefault();
    rowIndex=rowIndex<0?(e.key==='ArrowDown'?0:matches.length-1):
      (rowIndex+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length;
    const rows=$('matches').children;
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
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&document.activeElement!==$('search')){
    e.preventDefault();$('search').focus();
  }
});
function clock(){
  const now=new Date();
  $('utc').dateTime=now.toISOString();
  $('utc').textContent=utc(now);
}
buildLayers();fold(compact.matches);translate();clock();
globe=mountGlobe({renderPins, coordinates:coord,onReset:()=>closeDetail(false),message:showMessage});
compact.addEventListener('change',()=>fold(compact.matches));
setInterval(clock,1000);
setInterval(checkFeed,15000);
document.addEventListener('visibilitychange',checkFeed);
const initial=catalog.find(p=>p.id===location.hash.slice(1));
if(initial)openPoints([initial]);

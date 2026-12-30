import {fetchJSON} from './http.js';
import {indexURL, sanitize, nearby, expand} from './news.js';
import {review} from './review.js';
import {icon} from './icons.js';
import {simplify} from './layers.js';

const $=id=>document.getElementById(id);
const narrow=matchMedia('(max-width:1020px), (max-height:530px)');
const node=(tag,cls,text='')=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
};
const button=(cls,text,fn)=>{
  const b=node('button',cls,text);b.onclick=fn;return b;
};
const external=(label,url,cls='newsLink')=>{
  const a=node('a',cls,label);
  a.href=url;a.rel='noopener noreferrer';a.target='_blank';a.append(icon('external'));return a;
};
export function mountNews({globe,language,clearPanels,mark}){
  const news=$('news'),list=$('stories'),story=$('story'),query=$('newsQuery'),foot=$('newsFooter');
  const tr=(de,en)=>language()==='de'?de:en;
  let mode='region',snapshot,active,comparison,busy=false,error=false,previous='',timer,rows=[],limit=24,scroll=0;
  let lastAttempt=0;
  const opened=()=>!$('newsBody').hidden;
  const stamp=date=>new Intl.DateTimeFormat(language(),{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(date));
  const tag=p=>p.basis==='coverage'?tr('Redaktionsgebiet','Coverage')+' · '+p.place:({
    world:tr('Welt','World'),country:tr('Land','Country'),region:tr('Region','Region'),place:tr('Ortsbezug','Place')
  })[p.scope]+(p.scope==='world'?'':' · '+p.place);
  function status(){
    const n=snapshot?.sources.filter(s=>s.count>0).length;
    foot.classList.toggle('warn',error||Date.now()-Date.parse(snapshot?.generatedAt)>2*3600000);
    foot.textContent=busy?tr('Index wird geladen …','Loading index …'):!snapshot?
      tr('Kein aktueller Index verfügbar','No recent index available'):
      (error?tr('Letzter Abruf fehlgeschlagen · ','Last fetch failed · '):'')+
      n+'/'+snapshot.sources.length+' Feeds · '+stamp(snapshot.generatedAt);
    $('updateNews').disabled=busy;
  }
  async function load(){
    if(busy||!opened()||document.hidden||active)return;
    lastAttempt=Date.now();busy=true;status();
    try{
      snapshot=sanitize(await fetchJSON(indexURL));
      error=false;
    }catch{
      error=true;
      if(Date.now()-Date.parse(snapshot?.generatedAt)>86400000)snapshot=null;
    }finally{
      busy=false;status();if(!active)render();
    }
  }
  function check(){
    if(opened() && !document.hidden && Date.now()-lastAttempt>(error?60000:600000))load();
  }
  function setOpen(on){
    if(on&&narrow.matches)clearPanels();
    $('newsBody').hidden=!on;
    $('updateNews').hidden=!on||!!active;
    $('newsToggle').setAttribute('aria-expanded',String(on));
    news.classList.toggle('closed',!on);
    document.body.classList.toggle('reading',on);
    globe.resize();
    if(on){render();check();}
  }
  function exit(restore=false){
    const was=active;
    active=comparison=null;
    mark(null);render();
    if(restore&&was){
      list.scrollTop=scroll;
      const button=[...list.querySelectorAll('.headline')].find(el=>el.dataset.id===was.id);
      (button||$('newsToggle')).focus({preventScroll:true});
    }
  }
  function tab(key){
    mode=key;limit=24;query.value='';render();
    list.scrollTop=0;
  }
  function locale(){
    $('newsName').textContent=tr('Vera Weltnews','Vera World News');
    $('updateNews').title=tr('Feedindex aktualisieren','Refresh news index');
    $('updateNews').setAttribute('aria-label',$('updateNews').title);
    $('regionTab').textContent=tr('Umgebung','Nearby');
    $('worldTab').textContent=tr('Welt','World');
    $('feedTab').textContent=tr('Quellen','Sources');
    render();
  }
  function showFeed(){
    const q=simplify(query.value);
    const sources=snapshot.sources.filter(s=>simplify(s.name).includes(q));
    $('coverage').textContent=sources.length+' Feeds · '+tr('Auswahl','Selection');
    list.append(node('p','sourceNote',tr('Der Index sammelt pro Feed bis zu 24 Links. Ein Ort kann auch das Gebiet der Redaktion bezeichnen.','The index collects up to 24 links per feed. A place can also refer to the publisher’s region.')));
    for(const s of sources){
      const a=external(s.name,s.url,'publisher');
      a.append(node('span','state',s.status==='error'?tr('Ausfall','Failed'):String(s.count)));
      list.append(a);
    }
    list.append(external(tr('Zum Quellenregister','View source registry'),'https://github.com/AlexanderR1991/IRIS/blob/main/sources/feeds.json'));
  }
  function addRows(start){
    list.querySelector('.nextNews')?.remove();
    const block=document.createDocumentFragment();
    for(const {item,source} of rows.slice(start,limit)){
      const b=button('headline','',()=>openStory(item));
      b.dataset.id=item.id;
      const meta=node('span','headlineMeta');
      meta.append(node('span','publisherName',source.name),node('time','',stamp(item.date)));
      const hint=node('span','headlinePlace',tag(item));
      hint.append(icon('right'));
      b.append(meta,node('strong','',item.title),hint);
      block.append(b);
    }
    if(limit<rows.length)block.append(button('nextNews',tr('Mehr Meldungen','More stories'),()=>{
      const start=limit;limit+=24;addRows(start);
    }));
    list.append(block);
  }
  function render(){
    status();
    if(!opened())return;
    $('updateNews').hidden=!!active;
    $('filters').hidden=list.hidden=!!active;
    story.hidden=!active;
    if(active){renderStory();return;}
    for(const key of ['region','world','feed'])$(key+'Tab').setAttribute('aria-pressed',String(mode===key));
    query.placeholder=mode==='feed'?tr('Quelle filtern','Filter sources'):tr('Thema, Quelle oder Ort','Topic, source or place');
    query.setAttribute('aria-label',query.placeholder);
    list.replaceChildren();$('coverage').textContent='';
    if(!snapshot){
      if(error)list.append(button('nextNews',tr('Erneut versuchen','Retry'),load));
      return;
    }
    if(mode==='feed'){showFeed();return;}
    const {view,box}=globe.getView();
    const world=mode==='world';
    rows=nearby(snapshot,view,box,world,query.value.trim());
    const range=world?tr('Weltweit','Worldwide'):view.streetZoom==null?tr('Im Kartenausschnitt','In view'):
      tr('Kartenausschnitt + 50 km um die Mitte','In view + 50 km from centre');
    $('coverage').textContent=range+' · '+rows.length;
    if(!rows.length){
      list.append(node('p','sourceNote',tr('Keine passenden Meldungen im aktuellen Index.','No matching stories in the current index.')));
      if(!world)list.append(button('nextNews',tr('Weltweit suchen','Search worldwide'),()=>{mode='world';render();}));
    }
    addRows(0);
  }
  function locate(p){
    clearPanels();
    if(narrow.matches)setOpen(false);
    if(p.scope==='place'){mark(p);globe.street(p,12);}
    else {mark(null);globe.center(p,p.scope==='region'?9:4);}
  }
  async function openStory(p){
    scroll=list.scrollTop;
    globe.stop();active=p;comparison=null;
    const token=active;
    mark(p.scope==='place'?p:null);
    render();story.scrollTop=0;story.focus({preventScroll:true});
    const result=await expand(snapshot,p);
    if(token!==active)return;
    comparison=result;
    if(opened())renderChecks();
  }
  function renderStory(){
    const p=active,source=snapshot.feeds.get(p.source);
    const back=button('backNews',tr('Alle Meldungen','All stories'),()=>exit(true));
    back.prepend(icon('right'));
    story.replaceChildren(back,node('div','storyPlace',tag(p)),
      node('h2','',p.title),node('div','storyBy',source.name+' · '+stamp(p.date)),
      external(tr('Original lesen','Read original'),p.url));
    if(p.scope!=='world')story.append(button('onMap',tr('Auf Karte zeigen','Show on map'),()=>locate(p)));
    const box=node('div','checks');
    box.setAttribute('aria-live','polite');
    story.append(box);renderChecks();
  }
  function renderChecks(){
    const data=comparison||snapshot;
    const r=review(active,data,language());
    const box=story.querySelector('.checks');
    const lead=node('h3','',tr('Veras Quellenprobe','Vera’s source check'));
    lead.prepend(icon('layers'));
    box.replaceChildren(lead,node('p','finding',r.summary));
    const note=comparison?
      [data.ok.length?tr('Direktfeeds · ','Direct feeds · ')+data.ok.join(', '):'',
        data.failed.length?tr('Nicht erreichbar · ','Unavailable · ')+data.failed.join(', '):''].filter(Boolean).join(' · '):
      tr('Weitere Feeds werden abgefragt …','Checking more feeds …');
    box.append(node('p','direct',note));
    if(r.matches.length){
      box.append(node('h4','',tr('Ähnliche Überschriften','Similar headlines')));
      for(const match of r.matches){
        const {item,related,note}=match;
        const a=external(item.title,item.url,'evidence');
        a.prepend(node('span','storyBy',data.feeds.get(item.source).name+' · '+stamp(item.date)));
        a.append(node('span',related?'caution':'why',note));
        box.append(a);
      }
    }
    box.append(node('h4','',tr('Was bleibt offen?','What remains open?')));
    for(const text of r.questions)box.append(node('p','question',text));
    box.append(node('p','direct',tr('Regelbasierter Titelvergleich. Artikeltexte, Augenzeugen und Originalbelege bleiben ungeprüft.','Rule-based headline comparison. Article bodies, eyewitnesses and primary evidence remain unverified.')),
      external(tr('So prüft Vera','How the check works'),'https://github.com/AlexanderR1991/IRIS/blob/main/sources/VERA.md'),
      external(tr('Quellenprobe ausprobieren','Try the source test'),'https://alexanderr1991.github.io/Vera/'+language()+'/quellenprobe/'));
  }
  function move(view,box){
    if(!opened()||active||mode!=='region')return;
    const key=[view.lat,view.lon,view.zoom,box.w,box.h,box.cy].join('/');
    if(previous===key)return;
    previous=key;
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(active||!opened()||mode!=='region')return;
      limit=24;render();list.scrollTop=0;
    },220);
  }
  $('newsToggle').onclick=()=>setOpen(!opened());
  $('regionTab').onclick=()=>tab('region');
  $('worldTab').onclick=()=>tab('world');
  $('feedTab').onclick=()=>tab('feed');
  $('updateNews').onclick=load;
  query.oninput=()=>{limit=24;render();list.scrollTop=0;};
  news.onkeydown=e=>{
    if(e.key==='Escape'){
      e.stopPropagation();
      if(active)exit(true);
      else if(query.value){query.value='';render();}
      else {setOpen(false);$('newsToggle').focus();}
    }
  };
  narrow.addEventListener('change',()=>setOpen(!narrow.matches));
  setInterval(check,60000);
  document.addEventListener('visibilitychange',check);
  locale();
  setOpen(!narrow.matches);
  return {locale,move,snapshot:()=>snapshot,collapse:()=>{if(narrow.matches&&opened())setOpen(false);},
    reset(){if(active)exit();tab('region');}};
}

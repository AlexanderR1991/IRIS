import {DEG,pixel,wrap} from './geo.js';
import {simplify} from './layers.js';
import {fetchXML} from './http.js';
export const indexURL='https://raw.githubusercontent.com/AlexanderR1991/IRIS/weltnews/news.json';
const hour=3600000;
const validText=(s,max)=>typeof s==='string' && s.trim() && s.length<=max;
export function publicURL(value){
  if(!validText(value,4096))return null;
  try {
    const url=new URL(value);
    return url.protocol==='https:' && !url.username && !url.password ? url.href : null;
  }catch{return null;}
}
export const coordinates=p=>Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180;
export function sanitize(data,now=Date.now()){
  const at=Date.parse(data?.generatedAt);
  if(!Number.isFinite(at)||at>now+5*60000||now-at>24*hour||
    !Array.isArray(data.sources)||!Array.isArray(data.items))throw Error('expired or invalid snapshot');
  const sources=data.sources.filter(s=>s && validText(s.id,100)&&validText(s.name,160)&&publicURL(s.url));
  const feeds=new Map(sources.map(s=>[s.id,s]));
  const seen=new Set(),items=[];
  for(const p of data.items){
    if(!p||!feeds.has(p.source)||!validText(p.title,600)||!validText(p.id,180)||!publicURL(p.url))continue;
    if(/^(Meldungen|Schlagzeilen|Entdecken Sie das ZDF-Nachrichtenstudio|Aktuelle Pressemitteilungen des ZDF)$/i.test(p.title))continue;
    const age=now-Date.parse(p.date);
    if(!(age>=-300000 && age<31*24*hour)||seen.has(p.url))continue;
    if(!['place','country','region','world'].includes(p.scope))continue;
    if(p.scope!=='world'&&(!coordinates(p)||!validText(p.place,200)))continue;
    seen.add(p.url);items.push(p);
  }
  if(!items.length)throw Error('no valid headlines');
  return {sources,items,feeds,generatedAt:data.generatedAt};
}
export function distance(a,b){
  const ds=Math.sin((a.lat-b.lat)*DEG/2)**2+
    Math.cos(a.lat*DEG)*Math.cos(b.lat*DEG)*Math.sin(wrap(a.lon-b.lon)*DEG/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,ds)));
}

// A city mention describes the city, never the street under the cursor.
export function nearby(snapshot,view,box,world=false,query=''){
  const tokens=simplify(query).split(/\s+/).filter(Boolean);
  const local=view.streetZoom!=null;
  const rows=[];
  for(const item of snapshot.items){
    const source=snapshot.feeds.get(item.source);
    if(tokens.length){
      const haystack=simplify([item.title,item.place,source.name].join(' '));
      if(!tokens.every(token=>haystack.includes(token)))continue;
    }
    const km=item.scope==='world'?Infinity:distance(view,item);
    if(!world){
      if(!Number.isFinite(km))continue;
      if(local&&item.scope==='country')continue;
      if(!pixel(item,view,box).visible && !(local&&km<=50))continue;
    }
    const rank=world||!local?0:item.scope==='region'?3:km<=8?0:km<=25?1:2;
    rows.push({item,km,rank,source});
  }
  rows.sort((a,b)=>a.rank-b.rank || Date.parse(b.item.date)-Date.parse(a.item.date));
  // Interleave news desks within one half hour so a batch update cannot
  // monopolise the first screen. Region, age window and quantity are unchanged.
  const seen=new Map();
  for(const row of rows){
    row.slot=Math.floor(Date.parse(row.item.date)/1800000);
    const key=[row.rank,row.slot,row.source.group].join('/');
    row.order=seen.get(key)||0;
    seen.set(key,row.order+1);
  }
  return rows.sort((a,b)=>a.rank-b.rank||b.slot-a.slot||a.order-b.order);
}

export const direct=[
  ['tagesschau','Quelle tagesschau.de','ard','https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml'],
  ['dw-de','DW Deutsch','dw','https://rss.dw.com/rdf/rss-de-all'],
  ['dw','DW World','dw','https://rss.dw.com/rdf/rss-en-world'],
  ['srf','SRF','srg','https://www.srf.ch/news/bnf/rss/1890'],
  ['mdr-l','MDR Leipzig','ard','https://www.mdr.de/nachrichten/sachsen/leipzig/index~rss2.xml']
].map(([id,name,group,url])=>({id,name,group,url}));
export function readRSS(xml,source,now=Date.now()){
  if(xml.length>1800000 || /<!DOCTYPE|<!ENTITY/i.test(xml))return [];
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror'))return [];
  const found=[];
  for(const node of Array.from(doc.getElementsByTagNameNS('*','item')).slice(0,120)){
    const field=key=>node.getElementsByTagNameNS('*',key)[0]?.textContent?.trim();
    const title=field('title'),url=publicURL(field('link')),time=Date.parse(field('pubDate')||field('date'));
    if(!url||!validText(title,600)||!(now-time>=-300000&&now-time<8*24*hour))continue;
    const host=new URL(source.url).hostname.replace(/^(www|rss)\./,'');
    if(!('.'+new URL(url).hostname).endsWith('.'+host))continue;
    found.push({id:source.id+'-'+found.length,title,url,date:new Date(time).toISOString(),
      source:source.id,scope:'world',place:'',lat:null,lon:null});
  }
  return found;
}
const recent=new Map();
async function request(source){
  const last=recent.get(source.url);
  if(last&&Date.now()-last.time<180000)return last.promise;
  const promise=fetchXML(source.url).then(xml=>readRSS(xml,source));
  recent.set(source.url,{time:Date.now(),promise});
  return promise;
}
export async function expand(snapshot,item,load=request){
  const extra=direct.filter(s=>s.id!==item.source);
  const results=await Promise.allSettled(extra.map(s=>load(s)));
  const feeds=new Map(snapshot.feeds),seen=new Set(snapshot.items.map(p=>p.url));
  const items=snapshot.items.slice(),ok=[],failed=[];
  results.forEach((result,i)=>{
    const source=extra[i];
    if(result.status!=='fulfilled'||!result.value.length){failed.push(source.name);return;}
    ok.push(source.name);
    if(!feeds.has(source.id))feeds.set(source.id,source);
    for(const row of result.value){
      if(!seen.has(row.url)){items.push(row);seen.add(row.url);}
    }
  });
  return {sources:[...feeds.values()],feeds,items,ok,failed,generatedAt:snapshot.generatedAt};
}

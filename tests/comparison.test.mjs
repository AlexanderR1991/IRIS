import test from 'node:test';
import assert from 'node:assert/strict';
import {review,preview,agency} from '../docs/js/review.js';
import {searchPoints} from '../docs/js/layers.js';

const sources=[...'ABCDEFGH'].map(id=>({id,group:id==='B'?'A':id,kind:id==='H'?'institution':undefined}));
const article=(source,title,fields={})=>({id:source,source,title,url:'https://example.org/'+source,
  place:'Eilenburg',basis:'mention',scope:'place',date:'2026-12-30T12:00:00Z',...fields});
const a=article('A','Unfall in Eilenburg auf der Brücke über die Mulde, 3 Verletzte');
const b=article('B','Mulde-Brücke gesperrt nach Unfall in Eilenburg',{wire:'dpa'});
const c=article('C','Eilenburg meldet 3 Verletzte nach Unfall an der Mulde',{wire:'dpa'});
const d=article('D','Rettungsdienst meldet Unfall mit 5 Verletzten in Eilenburg');
const check=(...items)=>review(a,{items:[a,...items],sources});

test('one agency in two groups and transitive connections are counted once',()=>{
  const result=check(b,c);
  assert.equal(result.remaining,0);
  assert.equal(result.status,'shared');
  assert.match(result.matches.find(m=>m.item===c).note,/Gleiche Agentur/);
  assert.equal(result.facts.find(r=>r.label==='3 Verletzte').repeats.length,0);
  assert.equal(agency({wire:'<img onload=x>'}),'');
  assert.equal(agency({wire:'Bloomberg'}),'Bloomberg');
});
test('a change, a repeated count and an unsupported word have separate references',()=>{
  const result=check(c,d);
  assert.equal(result.remaining,2);
  assert.equal(result.status,'difference');
  const figure=result.facts.find(row=>row.label==='3 Verletzte');
  assert.deepEqual(figure.changed,[{index:0,value:'5'}]);
  assert.deepEqual(figure.repeats,[1]);
  assert.equal(result.matches[0].item,d);
  assert.equal(result.matches[1].item,c);
  assert.deepEqual(result.facts.find(row=>row.label.includes('Brücke')).repeats,[]);
  assert.equal(result.facts.find(row=>row.label==='Eilenburg').repeats.length,2);
});
test('regional coverage contributes no explicit place match',()=>{
  const result=check({...c,scope:'region',basis:'coverage',title:'Unfall an der Mulde, Brücke gesperrt'});
  assert.equal(result.remaining,1);
  assert.deepEqual(result.facts.find(row=>row.label==='Eilenburg').repeats,[]);
  const regional=article('A','Unfall auf der Autobahn mit 3 Verletzten',{place:'Sachsen',scope:'region'});
  const other=article('D','3 Verletzte bei Unfall auf der Autobahn',{place:'Hessen',scope:'region'});
  assert.equal(review(regional,{items:[regional,other],sources}).status,'single');
});
test('approximate and bounded counts are neither exact overlap nor exact change',()=>{
  for(const n of ['mindestens 5','über 5','~5','4 oder 5','rund 5','etwa 5','at least 5','bis zu 3','1.200']){
    const result=check({...c,title:'Unfall in Eilenburg an der Mulde mit '+n+' Verletzten'});
    assert.equal(result.status,'compare',n);
    const figure=result.facts.find(row=>row.label==='3 Verletzte');
    assert.deepEqual([figure.repeats,figure.changed],[[],[]],n);
  }
});
test('the list and article use the same grouping and never reuse an old snapshot',()=>{
  const origin=Object.freeze({items:Object.freeze([a,b]),sources});
  const expanded=Object.freeze({items:Object.freeze([a,b,d]),sources});
  assert.deepEqual(preview(a,origin),{status:'shared',remaining:0,count:1});
  assert.deepEqual(preview(a,expanded),{status:'difference',remaining:1,count:2});
  assert.equal(review(a,expanded).status,preview(a,expanded).status);
  assert.equal(preview(a,origin).remaining,0);
});
test('a disagreement remains visible even if many other publishers match',()=>{
  const matches=[...'BCEFGH'].map(id=>article(id,a.title));
  const result=check(...matches,d);
  assert.equal(result.matches.length,5);
  assert.equal(result.matches[0].item,d);
  assert.equal(result.matches[0].delta,true);
});
test('the weather shortcut selects weather stations even if a camera mentions weather',()=>{
  const camera={layer:'cams',title:'Wetterkamera',note:{en:'Weather camera'}};
  const station={layer:'weather',title:'Eilenburg'};
  for(const [lang,key] of [['de','Wetter'],['en','Weather']])
    assert.deepEqual(searchPoints([camera,station],key,lang),[station]);
  assert.deepEqual(searchPoints([camera,station],'kamera','de'),[camera]);
});

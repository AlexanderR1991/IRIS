import test from 'node:test';
import assert from 'node:assert/strict';
import {review} from '../docs/js/review.js';

const date = '2026-03-15T12:00:00Z';
const sources = ['A','B','C','D','E','F','G','H'].map(id => ({id,group:id==='B' ? 'A' : id}));
const base = {
  source:'A', id:'origin', date, place:'Eilenburg', scope:'place', url:'https://a.example/1',
  title:'Unfall in Eilenburg auf der Brücke über die Mulde, 3 Verletzte',
};
const story = (source, title=base.title, other={}) =>
  ({...base,source,id:source,url:'https://'+source+'.example/x',title,...other});
const run = (...items) => review(base,{sources,items:[base,...items]});

test('Vera counts other feeds with dated titles, not headlines or empty sources',()=>{
  const result = run(
    story('A'), story('B','Eilenburg eröffnet eine Schule'),
    story('B','Eilenburg berät über die Stadthalle'),story('C',base.title,{date:'broken'}),
    story('D',base.title,{date:'2026-03-13T11:59:59Z'}),story('E',base.title,{date:'2026-03-17T12:00:01Z'}),
    story('F',base.title,{url:base.url}),story('missing'),
  );
  assert.equal(result.checked,2);
  assert.equal(result.status,'single');
  assert.equal(result.matches.length,0);
  assert.match(result.summary,/bleibt offen/);
  assert.equal(run().checked,0);
});

test('a shared location, common numbers or separate localities cannot anchor a comparison alone',()=>{
  const result = run(story('B','Eilenburg ist 3 Jahre dabei'),
    story('C','Unfall an der Brücke über die Mulde, 3 Verletzte',{place:'Grimma'}),
    story('D','Polizei meldet 3 Verletzte in Hamburg',{place:'Hamburg'}));
  assert.equal(result.status,'single');
});

test('omission test groups same publishers and near-identical titles without assuming a common wire',()=>{
  const output = run(story('B','Mulde-Brücke gesperrt nach Unfall in Eilenburg'),
    story('C'),story('D',base.title+' laut Rettungsdienst'));
  assert.equal(output.status,'shared');
  assert.equal(output.groups,3);
  assert.equal(output.matches.length,3);
  assert.ok(output.matches.every(m => m.related));
  assert.match(output.matches.find(m=>m.item.source==='B').note,/Gleiche Mediengruppe/);
  assert.match(output.matches.find(m=>m.item.source==='C').note,/Wortlaut/);
  assert.match(output.questions[1],/Agentur/);
});

test('same-day figure differences include the label and values, do not imply a contradiction',()=>{
  const result = run(story('C','Eilenburg meldet nach Unfall an der Mulde 5 Verletzte'),
    story('D','Unfall in Eilenburg mit 3 Toten an der Mulde'));
  assert.equal(result.status,'difference');
  assert.match(result.matches.find(m=>m.item.source==='C').note,/Verletzte · 3 ↔ 5/);
  assert.doesNotMatch(result.matches.find(m=>m.item.source==='D').note,/↔/);
  assert.match(result.questions[0],/Zeitpunkt/);
});

test('decimals, ranges, grouping separators and multiple labels are ambiguous',()=>{
  for (const value of ['1.020','1,5','1 – 5','1 bis 5','5 Verletzte und 10','1 200']) {
    assert.equal(run(story('D','Eilenburg meldet nach Unfall an der Mulde '+value+' Verletzte')).status,'compare',value);
  }
});

test('an explicit negation warrants a question even within a publishing family',()=>{
  const out = run(story('B','Unfall in Eilenburg, keine Verletzten an der Mulde'));
  assert.equal(out.status,'difference');
  assert.match(out.matches[0].note,/Verneinung/);
  assert.equal(out.groups,1);
});

test('English notes compare German and English concepts at both 48-hour boundaries',()=>{
  const a = story('A','Hochwasser sperrt Brücke in Eilenburg');
  const b = story('C','Floods in Eilenburg lead to cancelled trains',{date:'2026-03-17T12:00:00Z'});
  const c = story('D','Eilenburg warnt vor Hochwasser',{date:'2026-03-13T12:00:00Z'});
  const out = review(a,{items:[a,b,c],sources},'en');
  assert.equal(out.checked,2);
  assert.equal(out.status,'compare');
  assert.match(out.summary,/Independence unknown/);
  assert.match(out.matches.find(m=>m.item.source==='C').note,/Related terms · Hochwasser/);
  assert.match(out.questions[1],/wire/);
  assert.deepEqual(out,review(a,{items:[a,b,c],sources},1));
});

test('bounded display prefers another publisher over repeated headlines and preserves the snapshot',()=>{
  const items = Object.freeze([...sources.map(s=>story(s.id)),story('H','Mulde-Brücke bei Eilenburg nach Unfall gesperrt',{url:'https://h.example/new'})]);
  const result = review(base,{sources,items});
  assert.equal(result.checked,7);
  assert.equal(result.matches.length,5);
  assert.equal(result.matches[0].item.source,'H');
  assert.equal(result.matches[0].related,false);
  assert.equal(new Set(result.matches.map(m=>m.item.source)).size,5);
  assert.equal(result.matches[0].item,items.at(-1));
});

test('two distant themes or Romance-language function words do not suffice',()=>{
  const a = story('A','Russia and Ukraine to swap hundreds more prisoners of war',{place:'World',scope:'world'});
  const b = story('B','Ukraine und Russland vor der neusten Feuerpause im Krieg',{place:'World',scope:'world'});
  assert.equal(review(a,{items:[a,b],sources}).status,'single');
  const c = story('C','Un libro que es más antiguo que los demás',{place:'World',scope:'world'});
  const d = story('D','Los parques que reciben más visitantes',{place:'World',scope:'world'});
  assert.equal(review(c,{items:[c,d],sources}).status,'single');
});

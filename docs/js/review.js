// Vera's omission question, applied to public feed metadata only. The results
// are reading suggestions. Even different publishers may cite the same wire.
const windowMs = 48 * 3600_000;
const ignored = new Set(`der die das den dem des ein eine eines einer einem einen und oder aber auch als fur auf aus uber unter mit bei
nach von vom vor beim ins zum zur seit bis was wie wer warum wenn kann sind hat haben wird werden wurde nicht kein keine nun noch mehr
sich sein ihre ihr diese dieser durch wegen laut gibt will soll sollen konnte mussten sagt meldet gegen neue neuen neues neuer
mehrere zwischen sowie ohne erste heute morgen jetzt wieder gestern videos meldungen newsfeed live news aktuell ticker bilder video bericht meldung update polizei menschen mindestens jahr
the and for are its his her was that after with from over has says said new more this their will than they have about how why
meeting allies leader leaders first but not two into may could would police people latest reports report today amid via year last one over out about more
para que mas por una uno las los sus sin del son como con por tras sobre dos cuando entre quien esta este hay
des pour pas aux les dans est son sur avec une ses qui que apres ont par sans mais cette ces vous
della dello del chi tra alla gli che dei una per nel con sul das dos como nao mais por para uma com em
van met het een voor uit bij naar door zijn`.split(/\s+/));

// A small, explicit vocabulary bridges some German and English headlines.
// Keep the original text for showing the actual basis of the comparison.
const vocabulary = new Map([
  'erdbeben quake earthquake beben', 'hochwasser uberschwemmung uberschwemmungen flood floods flooding',
  'waldbrand waldbrande wildfire wildfires', 'unfall crash accident', 'brand feuer fire',
  'verletzt verletzte verletzten injured', 'tote toten getotet killed dead', 'sturm storm',
  'angriff angriffe attack attacks', 'wahl wahlen election elections',
  'russland russlands russia russian', 'ukraine ukrainian', 'kiew kyiv', 'moskau moscow',
  'waffenruhe ceasefire', 'gesperrt sperrung closed closure',
].flatMap(row => row.split(' ').map(word => [word, row.split(' ')[0]])));

function tokens(text) {
  return String(text || '').match(/[\p{L}\p{N}]+/gu) || [];
}
function normalize(word) {
  return word.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss');
}
function terms(title) {
  const map = new Map();
  for (const word of tokens(title)) {
    const key = normalize(word);
    if (key.length >= 3 && !ignored.has(key) && /\p{L}/u.test(key)) map.set(vocabulary.get(key) || key, word);
  }
  return map;
}

function similar(a, b) {
  const x = tokens(a).map(normalize), y = tokens(b).map(normalize);
  if (x.join(' ') === y.join(' ')) return true;
  const pairs = words => new Set(words.slice(1).map((w,i) => words[i]+' '+w));
  const left = pairs(x), right = pairs(y);
  const hits = [...left].filter(pair => right.has(pair)).length;
  return hits >= 3 && 2 * hits >= .72 * (left.size + right.size);
}

// Only compare a single explicit integer next to a known label. Do not
// compare dates, money, ranges, or a death count against an injury count.
function quantities(title) {
  const result = new Map();
  title = title.replace(/\d+\s*(?:bis|to|–|-|−|—|und|and|oder|or)\s*\d+|\d+(?:[ \u00a0]\d{3})+/giu, '…');
  const pattern = /(?<![\p{L}\d.,:/+−–-])(\d+)\s*(Tote[nr]?|Verletzte[nr]?|dead|killed|injured|Prozent|percent|%)(?!\p{L})/giu;
  for (const match of title.matchAll(pattern)) {
    const [,value,word] = match;
    const label = /^(verletzte|injured)/i.test(word) ? 0 : /^(prozent|percent|%)/i.test(word) ? 1 : 2;
    // Estimates, limits and repeated quantities must not become exact counts.
    const before = title.slice(0,match.index);
    const approx = /(?:(?<!\p{L})(?:ca\.?|mindestens|rund|etwa|circa|knapp|fast|gut|bis zu|über|unter|mehr als|weniger als|at least|around|about|up to|nearly|over|more than|fewer than|less than)|[~<>≤≥±])\s*$/iu.test(before);
    result.set(label, result.has(label) || approx || value.length>8 ? null : value);
  }
  return result;
}

const qualifier = /\b(nicht|kein(?:e|en|er)?|dementiert|bestreitet|widerruft|not|no|denies|denied|rejects)\b/i;
const unitName = (key,t) => [t('Verletzte','Injured'), '%', t('Tote','Deaths')][key];
function differences(a,b,t) {
  const notes = [];
  const other = b.numbers;
  for (const [label, value] of a.numbers) {
    const next = other.get(label);
    if (value && next && value !== next) {
      const unit = unitName(label,t);
      notes.push(unit+' · '+value+' ↔ '+next);
    }
  }
  if (a.negative !== b.negative) {
    notes.push(t('Nur ein Titel enthält eine Verneinung', 'Only one headline contains a negation'));
  }
  return notes;
}

function overlap(a,b) {
  const {item:original, words, places} = a;
  const {item:article, words:other, places:local} = b;
  if (original.basis==='mention' && article.basis==='mention' &&
      original.scope===article.scope && original.place!==article.place) return;
  if (original.scope === 'place' && article.scope === 'place' && original.place !== article.place) return;
  const shared = [...words.keys()].filter(w => other.has(w));
  if (shared.length < 2) return;
  const score = 2 * shared.length / (words.size + other.size);
  if (score < .28) return;

  // Location alone cannot establish an event. With a matching place name
  // in both titles we accept one topical term, otherwise require two.
  const topics = shared.filter(w => !places.has(w) && !local.has(w));
  const sameTown = (original.scope === 'place' && shared.some(w => places.has(w))) ||
                   (article.scope === 'place' && shared.some(w => local.has(w)));
  if (topics.length < (sameTown ? 1 : 2)) return;
  if (shared.length === 2 && score < (sameTown ? .38 : .55)) return;
  return {score, labels:shared.slice(0,3).map(w => words.get(w)).join(' · ')};
}

function question(title,t) {
  if (/\b(soll|will|plant|fordert|may|plans|calls for|could)\b/i.test(title))
    return t('Was wurde angekündigt und was ist schon umgesetzt?', 'What was announced and what has happened so far?');
  if (/\b(verdacht|vorwurf|alleged|allegation)\b/i.test(title))
    return t('Wer erhebt den Vorwurf und welche Stellungnahme liegt vor?', 'Who made the allegation and what response is on record?');
  if (/\b(wahl|wahlen|election|poll|umfrage)\b/i.test(title))
    return t('Ist das eine Umfrage, eine Hochrechnung oder das amtliche Ergebnis?', 'Is this a poll, a projection or the official result?');
  if (/\b(unfall|brand|feuer|fire|crash|accident|rettung|rescue)\b/i.test(title))
    return t('Was hat die Einsatzleitung selbst beobachtet und was beruht auf ersten Schätzungen?',
             'What did responders observe directly and what is based on early estimates?');
  if (/\b(hochwasser|flut|erdbeben|flood|earthquake|sturm|storm)\b/i.test(title))
    return t('Welche Messstation belegt die Meldung für diesen Ort und Zeitpunkt?',
             'Which station recorded measurements for this place and time?');
  if (/\d/.test(title))
    return t('Wo stehen die Originalzahlen und für welchen Zeitraum gelten sie?', 'Where are the original figures and what period do they cover?');
  return t('Welche Beobachtung oder welches Dokument könnte die Kernaussage widerlegen?', 'What observation or document could disprove the central claim?');
}

// One inverted index for each immutable snapshot. The list and the detail
// panel share the same logic. No headline goes to an external search engine.
const indexes = new WeakMap();
export function agency(item) {
  return ['dpa','AP','Reuters','AFP','ANSA','APA','Bloomberg'].includes(item.wire) ? item.wire : '';
}
function describe(item,feeds) {
  const source=feeds.get(item.source);
  return {item, negative:qualifier.test(item.title), words:terms(item.title), places:terms(item.place), numbers:quantities(item.title),
    time:Date.parse(item.date), group:source?.group || item.source,
    institution:source?.kind==='institution', wire:agency(item)};
}
function indexFor(snapshot) {
  if(indexes.has(snapshot))return indexes.get(snapshot);
  const feeds=new Map(snapshot.sources.map(s=>[s.id,s]));
  const rows=new Map(), postings=new Map(), results=new Map();
  for(const item of snapshot.items){
    if(!feeds.has(item.source) || !item.title?.trim() || !Number.isFinite(Date.parse(item.date)))continue;
    const row=describe(item,feeds);
    rows.set(item,row);
    for(const word of row.words.keys()){
      if(!postings.has(word))postings.set(word,[]);
      postings.get(word).push(row);
    }
  }
  const index={feeds,rows,postings,results};
  indexes.set(snapshot,index);
  return index;
}

// A bridge (same outlet as A, same agency as C) can link A and C even
// when that bridge falls outside the five displayed headlines.
function families(rows) {
  const parent=rows.map((_,i)=>i);
  function find(i){
    while(parent[i]!==i)i=parent[i];
    return i;
  }
  const reasons=rows.map(()=>new Set());
  for(let i=1;i<rows.length;i++){
    const a=rows[i];
    for(let j=0;j<i;j++){
      const b=rows[j], common=[];
      if(a.group===b.group)common.push('group');
      if(a.wire && a.wire===b.wire)common.push('agency');
      if(similar(a.item.title,b.item.title))common.push('wording');
      if(!common.length)continue;
      parent[find(i)]=find(j);
      for(const why of common){
        reasons[i].add(why);reasons[j].add(why);
      }
    }
  }
  return rows.map((row,i)=>({row,root:find(i),reasons:reasons[i]}));
}
function comparable(item,index) {
  if(index.results.has(item))return index.results.get(item);
  const a=index.rows.get(item) || describe(item,index.feeds);
  const seen=new Set(), candidates=[];
  for(const word of a.words.keys()){
    for(const b of index.postings.get(word)||[]){
      if(seen.has(b))continue;
      seen.add(b);
      if(b.item.source===item.source || (item.url && b.item.url===item.url) ||
        !(Math.abs(b.time-a.time)<=windowMs))continue;
      const match=overlap(a,b);
      if(match)candidates.push({b,...match,copy:similar(item.title,b.item.title),delta:differences(a,b,de=>de).length>0});
    }
  }
  candidates.sort((x,y)=>Number(y.delta)-Number(x.delta) ||
    Number(x.copy)-Number(y.copy) || Number(y.b.institution)-Number(x.b.institution) || y.score-x.score || y.b.time-x.b.time);
  const links=new Set(), outlets=new Set();
  const unique=candidates.filter(({b:{item:p}})=>{
    if(outlets.has(p.source) || (p.url && links.has(p.url)))return false;
    outlets.add(p.source);links.add(p.url);return true;
  });
  const [base,...other]=families([a,...unique.map(c=>c.b)]);
  const used=new Set([base.root]);
  const ranked=other.map(({row:b,root,reasons},i)=>{
    const related=used.has(root);
    used.add(root);
    return {b,reasons,related,labels:unique[i].labels,delta:unique[i].delta};
  });
  ranked.sort((x,y)=>Number(y.delta)-Number(x.delta) || Number(x.related)-Number(y.related));
  const shown=ranked.slice(0,5);
  const remaining=shown.filter(row=>!row.related).length;
  const difference=shown.some(row=>row.delta);
  const status=!shown.length?'single':difference?'difference':remaining?'compare':'shared';
  const result={a,shown,remaining,status};
  index.results.set(item,result);
  return result;
}
export function preview(item,snapshot) {
  const {status,remaining,shown}=comparable(item,indexFor(snapshot));
  return {status,remaining,count:shown.length};
}

// A repeated place, word or number is evidence only of its occurrence.
function details(a,shown,t) {
  const facts=[];
  const row=(label,select)=>{
    const repeats=[], changed=[];
    for(const [i,{b,related}] of shown.entries()){
      const match=select(b);
      if(match===true && !related)repeats.push(i);
      if(typeof match==='string')changed.push({index:i,value:match});
    }
    facts.push({label,repeats,changed});
  };
  for(const [key,value] of a.numbers){
    if(!value)continue;
    row(value+' '+unitName(key,t),b=>{
      const next=b.numbers.get(key);
      if(!next)return false;
      if(value!==next)return next;
      return a.negative===b.negative;
    });
  }
  if(a.item.basis==='mention' && a.item.place)
    row(a.item.place,b=>b.item.basis==='mention' && b.item.place===a.item.place);
  // Collapse words shared by the same set of reports into a single row.
  const sets=new Map();
  for(const [key,word] of a.words){
    if(a.item.basis==='mention' && a.places.has(key))continue;
    if((key==='tote' || key==='verletzt') && a.numbers.get(key==='tote'?2:0))continue;
    const refs=shown.flatMap(({b,related},i)=>!related && b.words.has(key)?[i]:[]);
    const id=refs.join('/');
    if(!sets.has(id))sets.set(id,{words:[],refs});
    sets.get(id).words.push(word);
  }
  for(const {words,refs} of [...sets.values()].sort((a,b)=>b.refs.length-a.refs.length))
    facts.push({label:words.join(' · '),repeats:refs,changed:[],terms:true});
  return facts;
}

export function review(item,snapshot,lang='de') {
  const t=(de,en)=>lang==='en'||lang===1?en:de;
  const index=indexFor(snapshot);
  const {a,shown,status,remaining}=comparable(item,index);
  const groups=new Set([a.group]), checked=new Set();
  for(const b of index.rows.values()){
    if(b.item.source!==item.source && Math.abs(b.time-a.time)<=windowMs)checked.add(b.item.source);
  }
  const matches=shown.map(({b,related,delta,reasons,labels})=>{
    groups.add(b.group);
    const notes=differences(a,b,t);
    if(related){
      if(reasons.has('group'))notes.push(t('Gleiche Mediengruppe','Same publisher group'));
      if(reasons.has('wording'))notes.push(t('Sehr ähnlicher Wortlaut','Very similar wording'));
      if(reasons.has('agency'))notes.push(t('Gleiche Agentur','Same agency')+' · '+b.wire);
    }
    if(!notes.length)notes.push(t('Ähnliche Begriffe','Related terms')+' · '+labels);
    return {item:b.item,related,delta,note:notes.join(' · ')};
  });
  const summary=!matches.length
    ? t('Kein ähnlicher Titel im Zeitfenster. Die Aussage bleibt offen.', 'No similar headline in this time window. The claim remains open.')
    : !remaining
      ? t('Alle Treffer teilen möglicherweise denselben Ursprung.', 'All matches may share a common origin.')
      : t('Nach Abzug möglicher Übernahmen '+(remaining===1?'bleibt ein Titel':'bleiben '+remaining+' Titel')+' zum Vergleich. Unabhängigkeit offen.',
          (remaining===1?'One headline remains':remaining+' headlines remain')+' after possible repeats are excluded. Independence unknown.');
  const difference=status==='difference';
  const questions = [difference
    ? t('Geht es um dieselbe Aussage, denselben Ort und denselben Zeitpunkt? Könnte ein neuer Stand den Unterschied erklären?',
        'Are the claim, location and time the same? Could an update explain the difference?')
    : question(item.title,t)];
  questions.push(matches.length
    ? t('Welche eigenen Belege bleiben, wenn die Berichte dieselbe Agenturmeldung übernehmen?', 'What original evidence remains if these reports reuse the same wire story?')
    : t('Wer könnte den Vorgang unabhängig vor Ort belegen?', 'Who could independently document the event on site?'));
  return {summary,questions,matches,checked:checked.size,groups:groups.size,status,remaining,facts:details(a,shown,t)};
}

// Vera's omission question, applied to public feed metadata only. The results
// are reading suggestions. Even different publishers may cite the same wire.
const windowMs = 48 * 3600_000;
const ignored = new Set(`der die das den dem des ein eine eines einer einem einen und oder aber auch als fur auf aus uber unter mit bei
nach von vom vor zum zur seit bis was wie wer warum wenn kann sind hat haben wird werden wurde nicht kein keine nun noch mehr
sich sein ihre ihr diese dieser durch wegen laut gibt will soll sollen konnte mussten sagt meldet gegen neue neuen neues neuer
erste heute morgen jetzt wieder gestern videos meldungen newsfeed live news aktuell ticker bilder video bericht meldung update polizei menschen mindestens jahr
the and for are its his her was that after with from over has says said new more this their will than they have about how why
first but not two into may could would police people latest reports report today amid via year last one over out about more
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
  title = title.replace(/\d+\s*(?:bis|to|–|-|−)\s*\d+|\d+(?:[ \u00a0]\d{3})+/giu, '…');
  const pattern = /(?<![\p{L}\d.,:/+−–-])(\d+)\s*(Tote[nr]?|Verletzte[nr]?|dead|killed|injured|Prozent|percent|%)(?!\p{L})/giu;
  for (const [,value,word] of title.matchAll(pattern)) {
    const label = /^(verletzte|injured)/i.test(word) ? 0 : /^(prozent|percent|%)/i.test(word) ? 1 : 2;
    result.set(label, result.has(label) ? null : value);
  }
  return result;
}

function differences(a,b,t) {
  const notes = [];
  const other = quantities(b);
  for (const [label, value] of quantities(a)) {
    const next = other.get(label);
    if (value && next && value !== next) {
      const unit = [t('Verletzte','Injured'), '%', t('Tote','Deaths')][label];
      notes.push(unit+' · '+value+' ↔ '+next);
    }
  }
  const qualifier = /\b(nicht|kein(?:e|en|er)?|dementiert|bestreitet|widerruft|not|no|denies|denied|rejects)\b/i;
  if (qualifier.test(a) !== qualifier.test(b)) {
    notes.push(t('Nur ein Titel enthält eine Verneinung', 'Only one headline contains a negation'));
  }
  return notes;
}

function overlap(original, article, words, places) {
  if (original.scope === 'place' && article.scope === 'place' && original.place !== article.place) return;
  const other = terms(article.title);
  const shared = [...words.keys()].filter(w => other.has(w));
  if (shared.length < 2) return;
  const score = 2 * shared.length / (words.size + other.size);
  if (score < .28) return;

  // Location alone cannot establish an event. With a matching place name
  // in both titles we accept one topical term, otherwise require two.
  const local = terms(article.place);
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

export function review(item, snapshot, lang = 'de') {
  const t = (de,en) => lang === 'en' || lang === 1 ? en : de;
  const feeds = new Map(snapshot.sources.map(s => [s.id,s.group || s.id]));
  const checked = new Set(), candidates = [];
  const words = terms(item.title), places = terms(item.place), when = Date.parse(item.date);
  for (const article of snapshot.items) {
    if (!feeds.has(article.source) || article.source === item.source || !article.title?.trim()) continue;
    if (!(Math.abs(Date.parse(article.date) - when) <= windowMs)) continue;
    checked.add(article.source);
    if (article.url && article.url === item.url) continue;
    const match = overlap(item,article,words,places);
    if (match) candidates.push({article,...match});
  }

  const matches = [], groups = new Set([feeds.get(item.source) || item.source]);
  const seen = new Set(), examples = [item];
  let difference = false;
  candidates.sort((a,b) => b.score - a.score || Date.parse(b.article.date) - Date.parse(a.article.date));
  // Give more publishers a chance before filling in likely repetitions.
  for (const repeat of [false,true]) {
    for (const {article,labels} of candidates) {
      if (matches.length >= 5) break;
      if (seen.has(article.source) || (article.url && seen.has(article.url))) continue;
      const group = feeds.get(article.source);
      const duplicate = examples.some(other => similar(article.title,other.title));
      const related = groups.has(group) || duplicate;
      if (related !== repeat) continue;
      const notes = differences(item.title,article.title,t);
      if (notes.length) difference = true;
      if (groups.has(group)) notes.push(t('Gleiche Mediengruppe','Same publisher group'));
      if (duplicate) notes.push(t('Sehr ähnlicher Wortlaut','Very similar wording'));
      if (!notes.length) notes.push(t('Ähnliche Begriffe','Related terms')+' · '+labels);
      matches.push({item:article,related,note:notes.join(' · ')});
      examples.push(article);
      groups.add(group);
      seen.add(article.source);
      if (article.url) seen.add(article.url);
    }
  }
  const remaining = matches.filter(m => !m.related).length;
  const status = !matches.length ? 'single' : difference ? 'difference' : remaining ? 'compare' : 'shared';
  const scope = checked.size
    ? t('Vera vergleicht die Titel aus '+checked.size+(checked.size === 1 ? ' weiterem Feed' : ' weiteren Feeds')+' (±48 h).',
        'Vera compares headlines from '+checked.size+(checked.size === 1 ? ' other feed' : ' other feeds')+' (±48 h).')
    : t('Im Zeitfenster von ±48 h fehlen weitere Feeds.', 'No other feeds have headlines within ±48 h.');
  const finding = !matches.length
    ? t('Kein hinreichend ähnlicher Titel gefunden. Die Aussage bleibt offen.', 'No close headline match. The claim remains open.')
    : !remaining
      ? t('Alle Treffer teilen sich eine Mediengruppe oder haben sehr ähnlichen Wortlaut.',
          'All matches share a publisher group or have very similar wording.')
      : t('Nach Abzug gleicher Mediengruppen und ähnlicher Titel '+(remaining === 1 ? 'bleibt ein Treffer' : 'bleiben '+remaining+' Treffer')+'. Unabhängigkeit offen.',
          (remaining === 1 ? 'One match remains' : remaining+' matches remain')+' after excluding repeated publisher groups and similar wording. Independence unknown.');
  const summary = scope+' '+finding;
  const questions = [difference
    ? t('Geht es um dieselbe Aussage, denselben Ort und denselben Zeitpunkt? Könnte ein neuer Stand den Unterschied erklären?',
        'Are the claim, location and time the same? Could an update explain the difference?')
    : question(item.title,t)];
  questions.push(matches.length
    ? t('Welche eigenen Belege bleiben, wenn die Berichte dieselbe Agenturmeldung übernehmen?', 'What original evidence remains if these reports reuse the same wire story?')
    : t('Wer könnte den Vorgang unabhängig vor Ort belegen?', 'Who could independently document the event on site?'));
  return {summary,questions,matches,checked:checked.size,groups:groups.size,status};
}

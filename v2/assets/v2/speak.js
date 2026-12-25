// "Say your offering" on Make an offering: a spoken (or typed) request becomes the choices in the sentence.
// The browser's own speech recognition turns the voice into text; understand() then picks out the offerings, dates and times.
// Loads after make-offering.js and tithi.js. Nothing is added to the cart here: the devotee checks the sentence and presses Add.
const understand = (said, { today, lastStart, festivals, special, days = [], family = [] }) => {
  const DAY = 86400000, at = (y, m, d) => { const x = new Date(y, m, d); return x.getMonth() === m ? +x : 0; };
  const plus = (t, n) => { const d = new Date(t); return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); };
  const T = new Date(today), t0 = +new Date(T.getFullYear(), T.getMonth(), T.getDate());
  // ----- numbers said as words -----
  const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
  let s = ` ${said.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]s\b/g, ' s').replace(/[–—]/g, ' to ').replace(/(\d)\s*-\s*(\d+)(?!\d*[-/])/g, (x, a, b, i, all) => /[-/]\d*$/.test(all.slice(0, i)) ? x : `${a} to ${b}`).replace(/[^a-z0-9/ -]/g, ' ').replace(/([a-z])-([a-z])/g, '$1 $2')} `;
  s = s.replace(/\btwenty twenty (\w+)\b/g, (x, w) => ONES.indexOf(w) > 0 ? `${2020 + ONES.indexOf(w)}` : x).replace(/\btwo thousand (?:and )?twenty (\w+)\b/g, (x, w) => ONES.indexOf(w) > 0 ? `${2020 + ONES.indexOf(w)}` : x)
    .replace(/\b(twenty|thirty) (\w+)\b/g, (x, a, b) => { const n = a === 'twenty' ? 20 : 30, i = ORD.indexOf(b), j = ONES.indexOf(b); return i > 0 && i < 10 ? `${n + i}th` : j > 0 && j < 10 ? `${n + j}` : x; })
    .replace(/\bthirtieth\b/g, '30th').replace(/\bthirty\b/g, '30').replace(/\btwenty\b/g, '20')
    .replace(/\b[a-z]+\b/g, w => { const i = ORD.indexOf(w), j = ONES.indexOf(w); return i > 0 ? `${i}th` : j > 0 ? `${j}` : w; }).replace(/\s+/g, ' ');

  // ----- names, however they were spelt: Shivratri or Shivaratri, Deepavali or Dipavali -----
  const sound = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/ee|ie|y/g, 'i').replace(/oo|ou/g, 'u').replace(/w/g, 'v').replace(/([bcdfgjklmnpqrstvxz])h/g, '$1').replace(/(.)\1+/g, '$1').replace(/(..)a$/, '$1');
  const apart = (a, b) => { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; } return row[b.length]; };
  const names = [];
  const know = (type, key, ...list) => list.forEach(n => { const x = sound(n); if (x) names.push({ type, key, x }); });
  days.forEach(d => know('day', d.id, d.name));
  know('offer', 'abhishekam', 'abhishekam', 'abhishek', 'abhisheka', 'abhishegam'); know('offer', 'aarti', 'aarti', 'arati', 'harathi'); know('offer', 'sahasranama', 'sahasranama', 'vishnu sahasranama', 'sahasranamam'); know('offer', 'sringar', 'sringar', 'shringar', 'shringara', 'singar', 'sringaar', 'alankar');
  const ALSO = { shivaratri: ['shivaratri', 'shivratri', 'maha shivratri'], ramanavami: ['ram navami'], janmashtami: ['janmashtami', 'krishna jayanthi', 'gokulashtami'], ganesh: ['ganesha chaturthi', 'vinayaka chaturthi', 'ganesh chaturthi'], diwali: ['deepavali', 'dipawali'], dussehra: ['vijayadashami', 'dasara', 'dussera'],
    raksha: ['rakhi', 'rakshabandhan'], navratri: ['navratri', 'navaratri', 'durga puja'], chaitra: ['chaitra navaratri', 'vasant navratri'], sankranti: ['sankranti', 'sankranthi'], baisakhi: ['vaisakhi'], puthandu: ['puthandu', 'tamil new year'], vasant: ['basant panchami', 'saraswati puja'], rathyatra: ['rath yatra'], hanuman: ['hanuman jayanthi'], karwa: ['karva chauth'], chhath: ['chhath'], akshaya: ['akshay tritiya'] };
  Object.entries(festivals).forEach(([k, n]) => know('festival', k, n.replace(/\(.*\)/, ''), ...(ALSO[k] || [])));
  know('lunar', 'Ekadashi', 'ekadashi', 'ekadasi', 'ekadashis'); know('lunar', 'Purnima', 'purnima', 'poornima', 'purnimas', 'pournami', 'full moon'); know('lunar', 'Amavasya', 'amavasya', 'amavasyas', 'amavasai', 'new moon', 'no moon');
  const words = s.trim().split(' '), hits = [];
  for (let n = 6; n; n--) for (let i = 0; i + n <= words.length; i++) {
    const part = words.slice(i, i + n); if (part.includes('|') || part.some(w => /\d/.test(w))) continue;
    const x = sound(part.join('')); if (x.length < 3) continue;
    let best = null, score = 9;
    names.forEach(c => { const slack = c.x.length >= 11 ? 2 : c.x.length >= 7 ? 1 : 0; if (Math.abs(c.x.length - x.length) > slack || (slack && c.x[0] !== x[0])) return; const d = c.x === x ? 0 : slack ? apart(x, c.x) : 9; if (d <= slack && d < score) { best = c; score = d; } });
    if (best) { hits.push({ ...best, i }); part.forEach((_, j) => { words[i + j] = '|'; }); }
  }
  const hit = (type) => hits.filter(h => h.type === type).sort((a, b) => a.i - b.i);
  const everyHit = (h) => /^(every|each|all)$/.test(words[h.i - 1] || '') || (/^(the|of)$/.test(words[h.i - 1] || '') && words[h.i - 2] === 'all');
  let r = ` ${words.join(' ')} `;   // what is left once the names are taken out
  const f = { offers: [...new Set(hit('offer').map(h => h.key))], bad: [], extra: false };
  if (!f.offers.length && /\b(all|every) (the )?(4 )?offerings?\b/.test(r)) f.offers = ['abhishekam', 'aarti', 'sahasranama', 'sringar'];

  // ----- the time of day -----
  const am = /\bmorning|\bsunrise|\d ?a ?m\b/.test(r), pm = /\bevening|\bnight|\bsunset|\d ?p ?m\b/.test(r);
  if ((am && pm) || /\bboth (the )?times?\b|\btwice a day\b/.test(r)) f.time = 'both'; else if (am) f.time = 'morning'; else if (pm) f.time = 'evening';
  r = r.replace(/\b\d{1,2}( \d\d)? ?[ap] ?m\b/g, ' | ');

  // ----- how often -----
  const UNIT = { yearly: 'year', annually: 'year', monthly: 'month', weekly: 'week' }, WD = 'sunday|monday|tuesday|wednesday|thursday|friday|saturday', WEEKDAYS = WD.split('|');
  const special1 = hit('day')[0] || hit('festival')[0], lunar = hit('lunar')[0];
  let weekday = -1, monthDay = 0, m = /\b(?:every|each) (year|month|week)\b|\b(yearly|annually|monthly|weekly)\b/.exec(r);
  if (m) f.every = m[1] || UNIT[m[2]];
  if ((m = new RegExp(`\\b(?:every|each) (${WD})s?\\b`).exec(r))) { f.every = 'week'; weekday = WEEKDAYS.indexOf(m[1]); r = r.replace(m[0], ' | '); }
  if ((m = /\b(\d{1,2})(?:st|nd|rd|th)? (?:of|day of) (?:every|each|the) month\b/.exec(r)) || (m = /\b(?:every|each) (\d{1,2})(?:st|nd|rd|th)\b(?: of the month)?/.exec(r))) { f.every = 'month'; monthDay = +m[1]; r = r.replace(m[0], ' | '); }
  if (special1 && everyHit(special1)) f.every = 'year';
  const count = /\b(?:for|over|during|next)(?: the)?(?: next)? (\d+|a|an) (?:more )?(day|week|month|year)s?\b/.exec(r) || /\b(\d+) (day|week|month|year)s?\b/.exec(r);
  const n = count ? Number(count[1]) || 1 : 0, unit = count?.[2];
  const birthday = /\bbirthday\b/.test(r), wedding = /\banniversary\b/.test(r) && !/\bdeath anniversary\b/.test(r);
  const occasion = special1 || lunar || birthday || wedding;
  if (occasion && unit === 'year' && !f.every && n && (!lunar || !everyHit(lunar))) f.every = 'year';
  if (f.every && count) { f.times = Math.round(n * ({ week: { week: 1, month: 4, year: 52 }, month: { month: 1, year: 12 }, year: { year: 1 } }[f.every][unit] || 0)) || 0; r = r.replace(count[0], ' | '); }

  // ----- dates -----
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], mon = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)', th = '(?:st|nd|rd|th)?';
  const mi = (x) => MON.indexOf(x.slice(0, 3)), nice = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const dated = (d, mm, y, after = t0) => { d = +d; if (y) return at(+y < 100 ? 2000 + +y : +y, mm, d); for (let k = 0; k < 5; k++) { const t = at(new Date(after).getFullYear() + k, mm, d); if (t && t >= after) return t; } return 0; };
  const found = [], mark = (x, t, i) => { if (t) found.push({ t, i }); return x.replace(/\S/g, '~'); };
  const joined = '(?:to|till|until|through|and)';
  const range = (d1, d2, mm, y, x, i) => { const a = dated(d1, mm, y), b = dated(d2, mm, y, a || t0); if (a && b) found.push({ t: a, i, to: b }); return x.replace(/\S/g, '~'); };
  r = r.replace(new RegExp(`\\b(\\d{1,2})${th} ${joined} (?:the )?(\\d{1,2})${th} (?:of )?${mon}(?: (\\d{4}))?\\b`, 'g'), (x, a, b, c, y, i) => / and /.test(x) && !/between $/.test(r.slice(0, i)) && +b - +a !== 1 ? (f.extra = true, mark(x, dated(a, mi(c), y), i)) : range(a, b, mi(c), y, x, i));
  r = r.replace(new RegExp(`\\b${mon} (?:the )?(\\d{1,2})${th} ${joined} (?:the )?(\\d{1,2})${th}(?: (\\d{4}))?\\b(?! (?:of )?${mon})`, 'g'), (x, c, a, b, y, _, i) => range(a, b, mi(c), y, x, i));
  r = r.replace(new RegExp(`\\b(\\d{1,2})${th} (?:of )?${mon}(?: (\\d{4}))?\\b`, 'g'), (x, d, c, y, i) => mark(x, dated(d, mi(c), y), i));
  r = r.replace(new RegExp(`\\b${mon} (?:the )?(\\d{1,2})${th}(?: (\\d{4}))?\\b`, 'g'), (x, c, d, y, i) => mark(x, dated(d, mi(c), y), i));
  r = r.replace(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d\d))?\b/g, (x, d, c, y, i) => +c > 0 && +c < 13 ? mark(x, dated(d, c - 1, y), i) : x);
  r = r.replace(/\bday after tomorrow\b/g, (x, i) => mark(x, plus(t0, 2), i)).replace(/\btomorrow\b/g, (x, i) => mark(x, plus(t0, 1), i)).replace(/\btoday\b/g, (x, i) => mark(x, t0, i));
  const coming = (w, strict) => plus(t0, ((w - T.getDay() + 7) % 7) || (strict ? 7 : 0));
  r = r.replace(new RegExp(`\\b(next |coming |this )?(${WD})s?\\b`, 'g'), (x, a, w, i) => /~ $/.test(r.slice(0, i)) || /^ ~/.test(r.slice(i + x.length)) ? x : mark(x, coming(WEEKDAYS.indexOf(w), a === 'next '), i));   // "Thursday, 17 June": the date already says it
  r = r.replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/g, (x, d, i) => { for (let k = 0; k < 13; k++) { const t = at(T.getFullYear(), T.getMonth(), 1) && +new Date(T.getFullYear(), T.getMonth() + k, +d); if (new Date(t).getDate() === +d && t >= t0) return mark(x, t, i); } return x; });
  found.sort((a, b) => a.i - b.i);
  if (weekday >= 0 && !found.length) found.push({ t: coming(weekday), i: 0 });
  if (monthDay && !found.length) { for (let k = 0; k < 13; k++) { const d = new Date(T.getFullYear(), T.getMonth() + k, monthDay); if (d.getDate() === monthDay && +d >= t0) { found.push({ t: +d, i: 0 }); break; } } }
  const usable = (t) => { if (t >= t0 && t <= +lastStart) return true; f.bad.push(`${nice(t)} ${t < t0 ? 'has passed' : 'is more than a year away'}`); return false; };

  // ----- what kind of day it is -----
  const months = [...new Set([...r.matchAll(new RegExp(`\\b${mon}\\b`, 'g'))].map(x => x[1]).filter((x, _, all) => x !== 'may' || all.length > 1 || /\b(in|of|and) may\b/.test(r)).map(mi))];
  const first = found[0], second = found[1];
  if (hit('day')[0]) { f.kind = 'family'; f.when = `my-${hit('day')[0].key}`; }
  else if (hit('festival')[0]) { f.kind = 'festival'; f.when = hit('festival')[0].key; f.extra ||= hit('festival').length > 1; }
  else if (birthday || wedding) {
    f.kind = 'family';
    if (birthday) {
      const before = r.slice(0, r.indexOf('birthday')).trim().split(' ').slice(-5), REL = { wife: 'Spouse', husband: 'Spouse', spouse: 'Spouse', son: 'Son', daughter: 'Daughter', father: 'Father', dad: 'Father', papa: 'Father', mother: 'Mother', mom: 'Mother', mum: 'Mother', brother: 'Brother', sister: 'Sister', grandfather: 'Grandparent', grandmother: 'Grandparent', grandson: 'Grandchild', granddaughter: 'Grandchild' };
      const after = (r.slice(r.indexOf('birthday')).match(/^birthday of (?:my )?((?:\S+ ?){1,2})/)?.[1] || '').trim().split(' '), near = [...before, ...after];
      const kin = near.map(w => REL[w]).find(Boolean), one = family.filter(p => near.some(w => w.length > 2 && sound(w) === sound(p.name.split(' ')[0])));
      const who = one[0] || (kin && family.filter(p => p.relation === kin).length === 1 ? family.find(p => p.relation === kin) : null);
      f.when = who ? `dep-${who.id}` : !kin ? 'birthday' : family.length ? '' : 'dependent';   // not among the dependants: left as a question
    } else f.when = 'anniversary';
    if (f.when && first && usable(first.t)) f.from = first.t;
  } else if (lunar) {
    f.kind = 'lunar'; f.when = lunar.key; f.extra ||= hit('lunar').some(h => h.key !== lunar.key);
    let list = [...special].filter(([t, k]) => k === lunar.key && t >= t0 && t <= +lastStart).map(([t]) => t).sort((a, b) => a - b);
    const next = /\bnext (\d+ )?$/.exec(` ${words.slice(0, lunar.i).join(' ')} `.replace(/ $/, ' ')), dates = found.map(x => x.t);
    if (dates.length) { const on = list.filter(t => dates.includes(t)); if (!on.length) f.bad.push(`${nice(dates[0])} isn’t ${lunar.key}`); list = on; }
    else if (months.length) { list = list.filter(t => months.includes(new Date(t).getMonth())); }
    else if (next) list = list.slice(0, Number(next[1]) || 1);
    else if (!everyHit(lunar)) list = [];
    f.picked = list;
  } else {
    const whole = new RegExp(`\\b(?:month of|whole of|whole|all of|entire) ${mon}\\b`).exec(r);
    const to = first?.to || (second && /\b(to|till|until|through)\b/.test(r.slice(first.i, second.i)) || (second && /\bbetween\b/.test(r)) ? second.t : 0);
    if (!to && second) f.extra = true;
    if (to && usable(first.t) && usable(to)) { f.kind = to > first.t ? 'several' : 'day'; f.from = first.t; f.to = to > first.t ? to : 0; }
    else if (!to && whole && !first) { const t = dated(1, mi(whole[1])); if (usable(t)) { f.kind = 'month'; f.from = t; } }
    else if (!to && !f.every && count && unit !== 'day' && n === 1) { f.kind = unit; if (first && usable(first.t)) f.from = first.t; }
    else if (!to && !f.every && count && n > 1 && unit !== 'year') {
      f.kind = 'several';
      if (first && usable(first.t)) { const d = new Date(first.t), end = unit === 'month' ? +new Date(d.getFullYear(), d.getMonth() + n, d.getDate() - 1) : plus(first.t, n * (unit === 'week' ? 7 : 1) - 1); f.from = first.t; if (usable(end)) f.to = end; }
    } else if (!to && first) { if (usable(first.t)) { f.kind = 'day'; f.from = first.t; } }
  }
  f.any = !!(f.offers.length || f.kind || f.time || f.every || f.bad.length);
  return f;
};

if (typeof document !== 'undefined') (() => {
  const box = document.getElementById('sayBox'), $s = (id) => document.getElementById(id), opener = $s('snMic');
  if (!box?.showModal || !opener) return;
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = $s('sayMic'), words = $s('sayWords'), status = $s('sayStatus'), err = $s('sayError'), use = $s('sayUse'), again = $s('sayAgain');
  let rec = null, began = 0, timer = 0, done = null;
  const show = (el, msg) => { el.textContent = msg; el.hidden = !msg; };
  const paint = () => {
    const on = !!rec, has = !!words.value.trim();
    mic.setAttribute('aria-pressed', on); mic.setAttribute('aria-label', on ? 'Stop recording' : 'Start recording'); box.classList.toggle('live', on);
    mic.innerHTML = on ? '<span class="say-stop" aria-hidden="true"></span>' : ic('mic', 28);
    words.readOnly = on; use.disabled = !has; again.hidden = on || !has;
    if (!on) status.textContent = has ? 'Tap to add more' : 'Tap to record';
  };
  const stop = () => { const r = rec; rec = null; clearInterval(timer); try { r?.stop(); } catch (e) {} paint(); };
  const WHY = { 'not-allowed': 'The microphone is blocked. Allow it for this site in your browser, or type below.', 'service-not-allowed': 'Voice recording isn’t allowed in this browser. Type below instead.', 'audio-capture': 'No microphone was found. Type below instead.', 'no-speech': 'Nothing was heard. Tap to try again.', network: 'The speech service couldn’t be reached. Try again, or type below.', 'language-not-supported': 'English (India) isn’t available for speech in this browser. Type below instead.' };
  const start = () => {
    show(err, '');
    const before = words.value.trim(), r = new Speech();
    r.lang = 'en-IN'; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      if (rec !== r && !box.open) return;
      const parts = [];   // some phones send each result as the whole phrase so far: the longer one replaces the shorter
      [...e.results].forEach(x => { const t = x[0].transcript.trim(), last = parts[parts.length - 1]; if (!t) return; if (last && t.toLowerCase().startsWith(last.toLowerCase())) parts[parts.length - 1] = t; else parts.push(t); });
      words.value = [before, ...parts].filter(Boolean).join(' '); words.scrollTop = words.scrollHeight; use.disabled = !words.value.trim(); if (rec !== r) paint();
    };
    r.onerror = (e) => { if (e.error !== 'aborted') show(err, WHY[e.error] || 'The recording stopped. Try again, or type below.'); };
    r.onend = () => { if (rec === r) stop(); };
    try { r.start(); } catch (e) { show(err, WHY.network); return; }
    rec = r; began = Date.now(); paint();
    const tick = () => { const n = Math.floor((Date.now() - began) / 1000); status.textContent = `Listening ${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
    tick(); timer = setInterval(tick, 500);
  };
  mic.addEventListener('click', () => { rec ? stop() : start(); });
  again.addEventListener('click', () => { words.value = ''; show(err, ''); paint(); (Speech ? mic : words).focus(); });
  words.addEventListener('input', () => { show(err, ''); paint(); });
  opener.addEventListener('click', () => {
    words.value = ''; show(err, ''); done = null;
    mic.hidden = status.hidden = $s('sayNote').hidden = !Speech; if (!Speech) show(err, 'Voice recording isn’t available in this browser. Type what you would like to offer.');
    paint(); document.documentElement.classList.add('doc-open'); box.showModal(); (Speech ? mic : words).focus();
  });
  // runs straight after "Go to booking", and again (with nothing left to do) when the close event arrives
  const finish = () => {
    if (box.open || !document.documentElement.classList.contains('doc-open')) return;
    document.documentElement.classList.remove('doc-open');
    const f = done; done = null;
    if (f) planner.fill(f); else opener.focus();
  };
  $s('sayForm').addEventListener('submit', (e) => {
    e.preventDefault(); if (rec) stop();
    const f = understand(words.value, { today, lastStart, festivals: FESTIVALS, special: SPECIAL, ...planner.known() });
    if (!f.any) { show(err, 'That didn’t include an offering, a date or a time. Try saying it like the example.'); return; }
    done = f; box.close(); finish();
  });
  box.querySelector('.doc-close').addEventListener('click', () => box.close());
  let down = null; box.addEventListener('pointerdown', (e) => { down = e.target; });
  box.addEventListener('click', (e) => { if (e.target === box && down === box) box.close(); });
  box.addEventListener('close', () => {
    if (rec) { const r = rec; stop(); try { r.abort(); } catch (e) {} }
    finish();
  });
})();
if (typeof module !== 'undefined') module.exports = { understand };

// Make an offering: choose offerings, dates and a time, review them in the cart and pay, all on one screen.
// Payments aren't connected yet, so a valid form ends with an honest note instead of a pretend payment.
const $ = (id) => document.getElementById(id);
const form = $('offerForm');
// Prototype only: ?option=1 (wizard), 2 (three columns) or 3 (week planner); without it, the single page
const OPTION = document.documentElement.dataset.option || '';
const WIZARD = OPTION === '1', COLUMNS = OPTION === '2', PLANNER = OPTION === '3';

// Times and amounts per offering. The amounts are placeholders until the Ashram confirms its fees.
const OFFERINGS = {
  abhishekam:  { name: 'Abhishekam',  fee: 2100, slots: [['morning', 'Morning', '7:00 AM']] },
  aarti:       { name: 'Aarti',       fee: 501,  slots: [['morning', 'Morning', '6:30 AM'], ['evening', 'Evening', '7:00 PM']] },
  sahasranama: { name: 'Sahasranama', fee: 1100, slots: [['morning', 'Morning', '6:00 AM'], ['evening', 'Evening', '6:00 PM']] },
  sringar:     { name: 'Sringar',     fee: 5100, slots: [['morning', 'Morning', '9:00 AM']] },
};
const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
document.querySelectorAll('[data-fee]').forEach(el => { el.textContent = rupees(OFFERINGS[el.dataset.fee].fee); });

const today = new Date(); today.setHours(0, 0, 0, 0);
const lastStart = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());   // bookable a year ahead
// in the week planner a week, month or year may start on any of those days, so it can end up to a year later
const lastDay = new URLSearchParams(location.search).get('option') === '3' ? new Date(today.getFullYear() + 2, today.getMonth(), today.getDate()) : lastStart;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d) => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
document.querySelectorAll('[data-times]').forEach(el => { el.textContent = OFFERINGS[el.dataset.times].slots.map(s => s[1]).join(', '); });
// ----- Which offerings are performed on which day -----
// A placeholder schedule until the Ashram publishes its own: Aarti and Sahasranama every day,
// Abhishekam on selected days (October follows the Ashram's published days), Sringar on Sundays.
const ABHISHEKAM_OCT_2026 = [6, 10, 11, 12, 14, 15, 16, 17, 18, 19, 22, 25];
const hash = (d) => { let x = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); x = (x ^ 61) ^ (x >>> 16); x *= 9; x ^= x >>> 4; x *= 0x27d4eb2d; return ((x ^ (x >>> 15)) >>> 0) % 100; };
const ORDER = ['aarti', 'abhishekam', 'sahasranama', 'sringar'];

// ----- Special days: Purnima, Amavasya and Ekadashi, worked out from the moon -----
// The lunar day (tithi) at sunrise in India decides the day. Sun and moon longitudes use the standard
// low-precision series (good to a fraction of a degree), so a day may differ from the printed panchang
// when a tithi changes right around sunrise; the Ashram's own calendar should replace this when it's ready.
const R = Math.PI / 180, norm = (x) => ((x % 360) + 360) % 360, sin = (x) => Math.sin(x * R);
const elongation = (ms) => {
  const T = (ms / 86400000 + 2440587.5 - 2451545) / 36525;
  const M = norm(357.52911 + 35999.05029 * T);
  const sun = norm(280.46646 + 36000.76983 * T) + 1.914602 * sin(M) + 0.019993 * sin(2 * M);
  const Lm = norm(218.3164477 + 481267.88123421 * T), D = norm(297.8501921 + 445267.1114034 * T);
  const Mm = norm(134.9633964 + 477198.8675055 * T), F = norm(93.272095 + 483202.0175233 * T);
  const moon = Lm + 6.288774 * sin(Mm) + 1.274027 * sin(2 * D - Mm) + 0.658314 * sin(2 * D) + 0.213618 * sin(2 * Mm)
    - 0.185116 * sin(M) - 0.114332 * sin(2 * F) + 0.058793 * sin(2 * D - 2 * Mm) + 0.057066 * sin(2 * D - M - Mm)
    + 0.053322 * sin(2 * D + Mm) + 0.045758 * sin(2 * D - M) - 0.040923 * sin(M - Mm) - 0.03472 * sin(D) - 0.030383 * sin(M + Mm);
  return norm(moon - sun);
};
const tithiAt = (date, h, m) => Math.floor(elongation(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), h, m)) / 12) + 1;
const atSunrise = (d) => tithiAt(d, 0, 45);    // ~6:15 AM IST: Amavasya and Ekadashi are kept by the tithi at sunrise
const atEvening = (d) => tithiAt(d, 12, 30);   // ~6:00 PM IST: Purnima is kept on the evening the full moon holds
const dayAfter = (d, n = 1) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
// is lunar day `target` "kept" on date d? It holds at the moment that matters, and didn't already hold then the day before;
// or (rarely) it begins and ends between two such moments, and is kept on the first day
const kept = (d, target, at) => {
  const t0 = at(d), prev = at(dayAfter(d, -1)), t1 = at(dayAfter(d));
  if (t0 === target) return prev !== target;
  const span = (t1 - t0 + 30) % 30;                       // lunar days passed by the next moment (usually 1)
  for (let i = 1; i < span; i++) if ((t0 + i - 1) % 30 + 1 === target) return true;
  return false;
};
const SPECIAL = new Map();   // day (timestamp) → 'Purnima' | 'Amavasya' | 'Ekadashi'
for (let d = new Date(today); d <= lastDay; d = dayAfter(d)) {
  const kind = kept(d, 15, atEvening) ? 'Purnima' : kept(d, 30, atSunrise) ? 'Amavasya'
    : (kept(d, 11, atSunrise) || kept(d, 26, atSunrise)) ? 'Ekadashi' : '';
  if (kind) SPECIAL.set(+new Date(d.getFullYear(), d.getMonth(), d.getDate()), kind);
}
const specialOf = (date) => SPECIAL.get(+date);
// which special days each offering is performed on. Abhishekam follows the Ashram's practice (every Ekadashi,
// Purnima and Amavasya); Sringar's days are a placeholder until the Ashram confirms them.
const SPECIAL_DAYS = { abhishekam: ['Ekadashi', 'Purnima', 'Amavasya'], sringar: ['Purnima', 'Ekadashi'] };

const heldOn = (date) => ORDER.filter(k => {
  if (k === 'aarti' || k === 'sahasranama') return true;
  if (SPECIAL_DAYS[k] && SPECIAL_DAYS[k].includes(specialOf(date))) return true;   // its special days of the year
  if (k === 'sringar') return date.getDay() === 0;
  if (date.getFullYear() === 2026 && date.getMonth() === 9) return ABHISHEKAM_OCT_2026.includes(date.getDate());
  return hash(date) < 40;
});
// ----- What has been chosen -----
// A plan is a set of days plus a time. Offerings share one plan ('shared') until the devotee asks for
// different dates; then each has its own ('each'). Nothing moves between plans unless they ask for it.
const newPlan = () => ({ dates: new Set(), time: 'morning', range: { from: 0, to: 0 }, src: {}, occ: '', occDates: {} });
const clonePlan = (p, dates = p.dates) => ({ ...newPlan(), dates: new Set(dates), time: p.time });
const state = {
  view: new Date(today.getFullYear(), today.getMonth(), 1),
  mode: 'shared', method: 'days', edit: '', notice: null, choosing: false, open: new Set(),
  shared: newPlan(), own: {}, except: {},   // except: shared days removed from one offering only, in the cart
};
const NAMES = Object.keys(OFFERINGS);
const nameOf = (k) => OFFERINGS[k].name;
const grid = Object.fromEntries(NAMES.map(k => [k, new Map()]));   // week planner: day → the times chosen that day
const chosen = () => PLANNER ? NAMES.filter(k => grid[k].size) : ticked();
const ticked = () => [...form.querySelectorAll('input[name="offering"]:checked')].map(i => i.value);
const planOf = (k) => state.mode === 'each' ? (state.own[k] ||= newPlan()) : state.shared;
const current = () => state.mode === 'each' ? planOf(state.edit) : state.shared;
const scope = () => state.mode === 'each' ? [state.edit] : chosen();   // the offerings the panel is editing
const heldCache = new Map();
const held = (t, k) => { if (!heldCache.has(t)) heldCache.set(t, heldOn(new Date(t))); return heldCache.get(t).includes(k); };
const inWindow = (t) => t >= +today && t <= +lastDay;
const sorted = (set) => [...set].sort((a, b) => a - b);
const excepted = (k, t) => state.mode === 'shared' && !!state.except[k]?.has(t);
const planDays = (k) => sorted(planOf(k).dates).filter(t => held(t, k) && !excepted(k, t));   // what will be booked
const daysOf = (k) => PLANNER ? sorted(grid[k].keys()) : planDays(k);
const skippedOf = (k) => sorted(planOf(k).dates).filter(t => !held(t, k));
// the times that apply; an offering without the chosen time keeps the one it has, and the panel says so
const slotsFor = (k) => { const want = planOf(k).time, all = OFFERINGS[k].slots, hit = all.filter(s => want === 'both' || s[0] === want); return hit.length ? hit : all; };
// an offering's bookings, grouped by the times they share
const groupsOf = (k) => {
  if (!PLANNER) { const days = daysOf(k); return days.length ? [{ slots: slotsFor(k), days }] : []; }
  const by = new Map();
  daysOf(k).forEach(t => { const slots = OFFERINGS[k].slots.filter(x => grid[k].get(t).has(x[0])), key = slots.map(x => x[0]).join(); if (!by.has(key)) by.set(key, { slots, days: [] }); by.get(key).days.push(t); });
  return [...by.values()];
};
const bookingsOf = (k) => groupsOf(k).reduce((n, g) => n + g.days.length * g.slots.length, 0);
const subtotal = (k) => OFFERINGS[k].fee * bookingsOf(k);
const total = () => chosen().reduce((n, k) => n + subtotal(k), 0);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
// days as a short line: "24–27, 31 Dec · 3 Jan 2027"; long lists end with how many more there are
const daysLine = (days, max = 6) => {
  const runs = [];
  days.forEach(t => { const r = runs[runs.length - 1]; if (r && +dayAfter(new Date(r[1])) === t) r[1] = t; else runs.push([t, t]); });
  const shown = runs.slice(0, max), rest = runs.slice(max).reduce((n, [a, b]) => n + span(a, b).length, 0), mon = (t) => { const d = new Date(t), y = d.getFullYear(); return MONTHS[d.getMonth()].slice(0, 3) + (y === today.getFullYear() ? '' : ` ${y}`); }, num = (t) => new Date(t).getDate();
  const parts = []; let last = '';
  shown.forEach(([a, b]) => {
    if (mon(a) !== mon(b)) { parts.push([`${num(a)} ${mon(a)} – ${num(b)} ${mon(b)}`, '']); last = ''; return; }
    const text = a === b ? `${num(a)}` : `${num(a)}–${num(b)}`;
    if (mon(a) === last) parts[parts.length - 1][0] += `, ${text}`; else parts.push([text, mon(a)]);
    last = mon(a);
  });
  return parts.map(([x, m]) => `${x} ${m}`.trim()).join(' · ') + (rest ? ` and ${rest} more` : '');
};
const andList = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
const ic = (name, size = 16) => `<span class="ic" style="--i:url('icons/${name}.svg');--s:${size}px" aria-hidden="true"></span>`;
const icon = (k, size = 16) => ic(`off-${k}`, size);
const say = (msg) => { $('live').textContent = ''; requestAnimationFrame(() => { $('live').textContent = msg; }); };

// ----- Days in and out of a plan -----
// A range or an occasion remembers the days it added, so changing it replaces only those
const forget = (p, t) => Object.keys(p.src).forEach(s => { p.src[s] = p.src[s].filter(x => x !== t); });
const setSource = (p, key, list) => {
  (p.src[key] || []).forEach(t => p.dates.delete(t));
  p.src[key] = list.filter(t => inWindow(t) && !p.dates.has(t));
  p.src[key].forEach(t => p.dates.add(t));
  if (list.length) clearExcept(list);
};
const clearExcept = (list) => NAMES.forEach(k => list.forEach(t => state.except[k]?.delete(t)));
const toggleDay = (t) => {
  const p = current(); forget(p, t);
  if (p.dates.has(t)) p.dates.delete(t); else { p.dates.add(t); clearExcept([t]); }
};
const span = (a, b) => { const out = []; for (let d = new Date(Math.min(a, b)), e = Math.max(a, b); +d <= e; d = dayAfter(d)) out.push(+d); return out; };
const showMonth = (t) => { const d = new Date(t); state.view = new Date(d.getFullYear(), d.getMonth(), 1); };
// yyyy-mm-dd ↔ local midnight
const toField = (t) => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fromField = (v) => { const [y, m, d] = v.split('-').map(Number); const t = v ? +new Date(y, m - 1, d) : 0; return t && inWindow(t) ? t : 0; };

// ----- Who the panel is editing -----
const toEach = (k) => {
  ticked().forEach(c => { state.own[c] = clonePlan(state.shared, planDays(c)); });
  state.mode = 'each'; state.edit = k || chosen()[0]; state.choosing = false; state.method = 'days';
};
const toShared = (from) => {
  state.shared = clonePlan(state.own[from] || newPlan()); state.except = {};
  state.mode = 'shared'; state.edit = ''; state.choosing = false; state.method = 'days';
};
const samePlans = () => { const [a, ...rest] = chosen().map(planOf); return rest.every(p => p.time === a.time && String(sorted(p.dates)) === String(sorted(a.dates))); };

const renderScope = () => {
  const list = chosen(), el = $('scope');
  $('whenLede').textContent = state.mode === 'each' ? 'Each offering has its own dates and time.' : list.length > 1 ? 'One choice for all your offerings.' : 'Pick days, a range or an occasion.';
  if (!list.length) { el.innerHTML = '<p class="mb-for">No offering chosen yet. Choose one above to see its days.</p>'; return; }
  if (state.mode === 'shared') {
    el.innerHTML = `<p class="mb-for"><span>Dates and time for</span>${list.map(k => `<b>${icon(k)}${nameOf(k)}</b>`).join('')}</p>${list.length > 1 ? '<button type="button" class="mb-link" data-act="each">Set different dates for each</button>' : ''}`;
    return;
  }
  el.innerHTML = `<div class="mb-tabs" role="group" aria-label="Offering to edit">${list.map(k => { const n = daysOf(k).length; return `<button type="button" class="mb-tab" data-edit="${k}" aria-pressed="${k === state.edit}"><span>${icon(k)}${nameOf(k)}</span><small>${n ? plural(n, 'date') : 'No dates yet'}</small></button>`; }).join('')}</div>
    <div class="mb-editing"><p class="mb-for"><span>Editing</span><b>${icon(state.edit)}${nameOf(state.edit)} only</b></p><button type="button" class="mb-link" data-act="same">Use the same dates for all</button></div>
    ${state.choosing ? `<div class="mb-choose" role="group" aria-label="Dates to use for all"><p>Whose dates should all offerings use? The others will be replaced.</p><div>${list.filter(k => daysOf(k).length).map(k => `<button type="button" class="cr-filter" data-same="${k}">${nameOf(k)}</button>`).join('')}<button type="button" class="mb-link" data-act="cancel">Cancel</button></div></div>` : ''}`;
};

// ----- Notes: what just happened, and the dates an offering has to skip -----
const renderNotes = () => {
  const out = [], n = state.notice;
  if (n) out.push(`<div class="mb-note"><p>${n.text}</p>${n.act ? `<button type="button" class="mb-link" data-act="${n.act}" ${n.k ? `data-k="${n.k}"` : ''}>${n.label}</button>` : ''}</div>`);
  if (state.mode === 'each' && !current().dates.size) {
    const from = chosen().filter(k => k !== state.edit && daysOf(k).length);
    if (from.length) out.push(`<div class="mb-note"><p>${nameOf(state.edit)} has no dates yet. Choose them below, or copy them.</p><span class="mb-note-acts">${from.map(k => `<button type="button" class="mb-link" data-copy="${k}">Copy from ${nameOf(k)}</button>`).join('')}</span></div>`);
  }
  scope().filter(Boolean).forEach(k => {
    const skip = skippedOf(k), all = planOf(k).dates.size; if (!skip.length) return;
    const open = state.open.has(`skip-${k}`), show = open ? skip : skip.slice(0, 6), left = all - skip.length;
    out.push(`<div class="mb-note warn"><span class="ic" style="--i:url('icons/alert.svg');--s:18px" aria-hidden="true"></span><div>
      <p><b>${nameOf(k)} isn’t available on ${skip.length === all ? (all === 1 ? 'this date' : 'any of these dates') : `${skip.length} of your ${all} dates`}.</b> ${left ? `We’ll book the other ${left === 1 ? 'date' : left}.` : 'It isn’t in your total yet.'}</p>
      <p class="mb-skip">${show.map(t => shortDate(new Date(t))).join(' · ')}${skip.length > 6 ? ` <button type="button" class="mb-link" data-more="skip-${k}">${open ? 'Show fewer' : `and ${skip.length - 6} more`}</button>` : ''}</p></div></div>`);
  });
  $('notes').innerHTML = out.join('');
};

// ----- Calendar -----
const renderCal = () => {
  const y = state.view.getFullYear(), m = state.view.getMonth(), p = current(), who = scope().filter(Boolean);
  $('calMonth').textContent = `${MONTHS[m]} ${y}`;
  $('calPrev').disabled = y === today.getFullYear() && m === today.getMonth();
  $('calNext').disabled = y === lastDay.getFullYear() && m === lastDay.getMonth();
  // this month opens on the current week: the weeks already gone are left out
  const from = y === today.getFullYear() && m === today.getMonth() ? Math.max(1, today.getDate() - today.getDay()) : 1;
  const cells = Array.from({ length: new Date(y, m, from).getDay() }, () => '<span></span>');
  const pending = state.method === 'range' && p.range.from && !p.range.to ? p.range.from : 0;   // first day of a range, awaiting its last
  for (let d = from; d <= new Date(y, m + 1, 0).getDate(); d++) {
    const date = new Date(y, m, d), t = +date, on = who.filter(k => held(t, k));
    const ok = inWindow(t) && (!who.length || on.length > 0), sel = ok && (p.dates.has(t) || t === pending), isToday = t === +today;
    const show = who.length ? who : ORDER.filter(k => held(t, k));
    // the icons of the offerings booked on, or open to, that day
    const marks = inWindow(t) && ok ? `<span class="mb-marks" aria-hidden="true">${show.filter(k => held(t, k) && !(sel && excepted(k, t))).map(k => icon(k, 12)).join('')}</span>` : '';
    const missing = who.filter(k => !on.includes(k));
    const label = `${longDate(date)}${isToday ? ', today' : ''}${SPECIAL.has(t) ? `, ${SPECIAL.get(t)}` : ''}${ok && missing.length ? `, not available for ${andList(missing.map(nameOf))}` : ''}`;
    const cls = `mb-day${isToday ? ' today' : ''}`;
    cells.push(ok
      ? `<button type="button" class="${cls}${sel ? ' sel' : ''}" data-t="${t}" aria-pressed="${sel}" aria-label="${label}" tabindex="-1"><b>${d}</b>${marks}</button>`
      : `<span class="${cls} off"><b aria-hidden="true">${d}</b><span class="visually-hidden">${label}, unavailable</span></span>`);
  }
  $('calDays').innerHTML = cells.join('');
  // one tab stop; the arrow keys move between the days that can be chosen
  ($('calDays').querySelector('.sel') || $('calDays').querySelector('button'))?.setAttribute('tabindex', '0');
  const n = p.dates.size;
  $('calCount').innerHTML = `<span>${pending ? 'Now choose the last day.' : n ? `${plural(n, 'date')} selected` : 'No dates selected'}</span>${n ? '<button type="button" class="mb-link" data-act="clear">Clear dates</button>' : ''}`;
};
const focusDay = (t) => {
  const b = $('calDays').querySelector(`button[data-t="${t}"]`); if (!b) return false;
  $('calDays').querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1');
  b.setAttribute('tabindex', '0'); b.focus(); return true;
};
const canPick = (t) => { const who = scope().filter(Boolean); return inWindow(t) && (!who.length || who.some(k => held(t, k))); };
$('calPrev').addEventListener('click', () => { state.view.setMonth(state.view.getMonth() - 1); renderCal(); });
$('calNext').addEventListener('click', () => { state.view.setMonth(state.view.getMonth() + 1); renderCal(); });
$('calDays').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-t]'); if (!b) return;
  const t = Number(b.dataset.t), p = current();
  state.notice = null;
  if (state.method === 'range') {
    if (!p.range.from || p.range.to) { p.range = { from: t, to: 0 }; setSource(p, 'range', []); }
    else setRange(p, p.range.from, t);
  } else toggleDay(t);
  render(); focusDay(t);
});
$('calDays').addEventListener('keydown', (e) => {
  const b = e.target.closest('button[data-t]'); if (!b) return;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!step) return;
  e.preventDefault();
  let d = dayAfter(new Date(Number(b.dataset.t)), step);
  while (inWindow(+d) && !canPick(+d)) d = dayAfter(d, step);
  if (!canPick(+d)) return;
  if (d.getMonth() !== state.view.getMonth()) { showMonth(+d); renderCal(); }
  focusDay(+d);
});

// ----- Three ways to choose dates -----
const setRange = (p, a, b) => {
  p.range = { from: Math.min(a, b), to: Math.max(a, b) };
  setSource(p, 'range', span(a, b));
};
const renderMethod = () => {
  const p = current();
  document.querySelectorAll('[data-method]').forEach(b => b.setAttribute('aria-pressed', b.dataset.method === state.method));
  $('m-range').hidden = state.method !== 'range';
  $('m-occasion').hidden = state.method !== 'occasion';
  $('rFrom').value = toField(p.range.from); $('rTo').value = toField(p.range.to);
  $('rTo').min = toField(p.range.from || +today);
  const n = p.range.to ? span(p.range.from, p.range.to).length : 0;
  $('rHint').innerHTML = n ? `${plural(n, 'day')} in this range. <button type="button" class="mb-link" data-act="newrange">Add another range</button>` : 'Choose the first and last day here, or on the calendar below.';
  $('occ').value = p.occ;
  renderOccasion(p);
};
const FAMILY = { birthday: 'Date of the birthday', dependent: 'Date of the dependant’s birthday', anniversary: 'Date of the anniversary' };
const FESTIVALS = { navratri: 'Navratri', diwali: 'Diwali', dussehra: 'Dussehra', padwa: 'Padwa' };
// First and last day of each, from published panchangs (Drik Panchang, ProKerala) for India. Navratri is the
// autumn (Sharad) one and Padwa is Gudi Padwa. Add each new year here; without a date, the devotee enters it.
const FESTIVAL_DATES = {
  navratri: [['2027-09-30', '2027-10-08']], dussehra: [['2027-10-09']], diwali: [['2027-10-29']], padwa: [['2027-04-07']],
};
const festivalDates = (k) => (FESTIVAL_DATES[k] || []).map(([a, b = a]) => ({ from: fromField(a), to: fromField(b) })).find(d => d.from >= +today && d.to <= +lastStart);
const renderOccasion = (p) => {
  const o = p.occ, el = $('occBody'), saved = p.occDates[o] || {};
  const field = (id, label, v) => `<div class="field"><label for="${id}">${label}</label><div class="input"><input type="date" id="${id}" min="${toField(+today)}" max="${toField(+lastDay)}" value="${toField(v)}"></div></div>`;
  if (!o) { el.innerHTML = ''; return; }
  if (FAMILY[o]) { el.innerHTML = field('oFrom', FAMILY[o], saved.from) + '<p class="field-hint">Choose when it falls in the next 12 months.</p>'; return; }
  if (FESTIVALS[o]) {
    el.innerHTML = (festivalDates(o) ? '' : `<div class="mb-tbc"><span class="mb-tag">Placeholder</span><p>${FESTIVALS[o]} dates are to be confirmed by the Ashram. Until then, enter them yourself.</p></div>`)
      + (o === 'navratri' ? `<div class="mb-two">${field('oFrom', 'First day', saved.from)}${field('oTo', 'Last day', saved.to)}</div>` : field('oFrom', `Date of ${FESTIVALS[o]}`, saved.from));
    return;
  }
  const days = [...SPECIAL].filter(([, kind]) => kind === o).map(([t]) => t), open = days.filter(canPick), all = open.length && open.every(t => p.dates.has(t));
  el.innerHTML = `<div class="mb-kind"><span>${plural(days.length, 'day')} in the next 12 months</span><button type="button" class="mb-link" data-act="${all ? 'nokind' : 'allkind'}" ${open.length ? '' : 'disabled'}>${all ? 'Clear all' : 'Select all'}</button></div>
    <div class="mb-days">${days.map(t => `<button type="button" class="mb-pick" data-kind-day="${t}" aria-pressed="${p.dates.has(t) && canPick(t)}" ${canPick(t) ? '' : 'disabled'}>${shortDate(new Date(t))}</button>`).join('')}</div>
    ${open.length < days.length ? `<p class="field-hint">${andList(scope().map(nameOf))} ${scope().length > 1 ? 'are' : 'is'} not performed on the days crossed out.</p>` : ''}`;
};
$('methods').addEventListener('click', (e) => {
  const b = e.target.closest('[data-method]'); if (!b) return;
  state.method = b.dataset.method; render();
});
[$('rFrom'), $('rTo')].forEach(i => {
  i.min = toField(+today); i.max = toField(+lastDay);
  i.addEventListener('change', () => {
    const p = current(), a = fromField($('rFrom').value), b = fromField($('rTo').value);
    if (a && b) { setRange(p, a, b); showMonth(p.range.from); }
    else { p.range = { from: a, to: 0 }; setSource(p, 'range', []); if (a) showMonth(a); }
    state.notice = null; render();
  });
});
$('occ').addEventListener('change', () => {
  const p = current(), o = p.occ = $('occ').value, d = festivalDates(o);
  if (d && !p.occDates[o]) { p.occDates[o] = d; setSource(p, `occ-${o}`, span(d.from, d.to)); showMonth(d.from); state.notice = null; }
  render();
});
$('occBody').addEventListener('change', (e) => {
  if (e.target.type !== 'date') return;
  const p = current(), a = fromField($('oFrom').value), two = $('oTo'), b = two ? fromField(two.value) : a, id = e.target.id;
  p.occDates[p.occ] = { from: a, to: b };
  setSource(p, `occ-${p.occ}`, a && b ? span(a, b) : []);
  if (a) showMonth(a);
  state.notice = null; render(); $(id)?.focus();
});
$('occBody').addEventListener('click', (e) => {
  const b = e.target.closest('[data-kind-day]'); if (!b) return;
  const t = Number(b.dataset.kindDay); toggleDay(t); showMonth(t); state.notice = null; render();
  $('occBody').querySelector(`[data-kind-day="${t}"]`)?.focus();
});

// ----- Time: one choice for every date -----
const renderTimes = () => {
  const p = current(), who = scope().filter(Boolean);
  form.querySelectorAll('input[name="time"]').forEach(i => {
    i.checked = i.value === p.time;
    i.disabled = i.value !== 'morning' && who.length > 0 && who.every(k => !OFFERINGS[k].slots.some(s => s[0] === 'evening'));
  });
  $('timeHint').textContent = who.length > 1 ? 'Applies to every date and offering.' : 'Applies to every date chosen.';
  $('slotList').innerHTML = who.map(k => {
    const got = slotsFor(k), only = p.time !== 'morning' && !OFFERINGS[k].slots.some(s => s[0] === 'evening');
    return `<li><span>${icon(k)}${nameOf(k)}</span><span>${got.map(s => s[2]).join(', ')}${only ? '<small>Morning only</small>' : ''}</span></li>`;
  }).join('');
};
$('times').addEventListener('change', (e) => { current().time = e.target.value; state.notice = null; render(); });

// ----- Cart -----
const renderCart = () => {
  const list = chosen(), many = list.length > 1;
  $('sumList').innerHTML = !list.length ? '<p class="mb-cart-empty">Nothing here yet. Choose an offering to begin.</p>' : list.map(k => {
    const days = daysOf(k), open = state.open.has(k);
    return `<section class="mb-item${state.mode === 'each' && state.edit === k ? ' editing' : ''}" aria-label="${nameOf(k)}">
      <div class="mb-item-head"><h3>${icon(k)}${nameOf(k)}</h3><strong>${days.length ? rupees(subtotal(k)) : '—'}</strong></div>
      ${days.length ? groupsOf(k).map(g => `<p class="mb-item-days">${daysLine(g.days)}</p>
      <p class="mb-item-meta">${g.slots.map(x => `${x[1]} ${x[2]}`).join(', ')}<br>${rupees(OFFERINGS[k].fee)} × ${plural(g.days.length, 'date')}${g.slots.length > 1 ? ` × ${g.slots.length} times` : ''}</p>`).join('') : `<p class="mb-item-meta">${planOf(k).dates.size ? 'Not available on the dates chosen.' : 'Choose dates to see the amount.'}</p>`}
      <div class="mb-item-acts"><button type="button" class="mb-link" data-edit="${k}" aria-label="Edit ${nameOf(k)}${many ? ' only' : ''}">Edit</button><button type="button" class="mb-link" data-remove="${k}" aria-label="Remove ${nameOf(k)}">Remove</button>${days.length > 1 ? `<button type="button" class="mb-link" data-more="${k}" aria-expanded="${open}">${open ? 'Done' : 'Remove a date'}</button>` : ''}</div>
      ${open && days.length > 1 ? `<ul class="mb-chips">${days.map(t => `<li><button type="button" class="mb-chip" data-drop="${k}" data-t="${t}" aria-label="Remove ${longDate(new Date(t))} from ${nameOf(k)}">${shortDate(new Date(t))}<span class="ic" style="--i:url('icons/x.svg');--s:11px" aria-hidden="true"></span></button></li>`).join('')}</ul>` : ''}
    </section>`;
  }).join('');
  const sum = rupees(total()), n = list.reduce((x, k) => x + bookingsOf(k), 0);
  $('sumTotal').textContent = sum; $('barTotal').textContent = sum;
  $('barTitle').textContent = list.length ? plural(list.length, 'offering') : 'Your offering';
  $('barSub').textContent = !list.length ? 'Nothing chosen yet' : n ? plural(n, 'booking') : 'Choose dates';
  $('dotLegend').innerHTML = (!list.length ? ORDER : state.mode === 'each' ? [state.edit] : list).map(k => `<li>${icon(k)}${nameOf(k)}</li>`).join('');
};

const render = () => {
  if (PLANNER) { planner.render(); renderCart(); if (!$('offering-error').hidden) show('offering'); $('moStatus').hidden = true; return; }
  renderScope(); renderNotes(); renderMethod(); renderCal(); renderTimes(); renderCart();
  ['offering', 'date'].forEach(k => { if (!$(`${k}-error`).hidden) show(k); });
  $('moStatus').hidden = true;
  if (WIZARD) wizard.render();
};

// ----- Adding, removing, editing -----
const boxOf = (k) => form.querySelector(`input[name="offering"][value="${k}"]`);
const changed = (k, on) => {
  const list = chosen(); state.notice = null; state.choosing = false; state.open.delete(k);
  delete state.except[k]; delete state.own[k];
  if (on && state.mode === 'each') { state.edit = k; state.method = 'days'; say(`${nameOf(k)} added. It has no dates yet.`); }
  else if (on && list.length > 1 && state.shared.dates.size) {
    state.notice = { text: `<b>${nameOf(k)}</b> now shares the ${plural(state.shared.dates.size, 'date')} you chose.`, act: 'own', k, label: 'Give it its own dates' };
  } else if (!on && state.mode === 'each') {
    if (list.length === 1) toShared(list[0]); else if (state.edit === k) state.edit = list[0];
    if (!list.length) { state.mode = 'shared'; state.edit = ''; }
  }
  render();
};
form.querySelectorAll('input[name="offering"]').forEach(i => i.addEventListener('change', () => changed(i.value, i.checked)));
const setChosen = (k, on) => { const b = boxOf(k); if (b.checked !== on) { b.checked = on; changed(k, on); } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const goTo = (el, focus = el) => { if (WIZARD) wizard.reveal(el); el.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' }); focus?.focus({ preventScroll: true }); };
const editOnly = (k) => {   // from the cart
  if (state.mode === 'each') { state.edit = k; state.notice = null; }
  else if (chosen().length > 1) {
    toEach(k);
    state.notice = { text: `You’re now editing <b>${nameOf(k)}</b> only. The other offerings keep their dates.`, act: 'undo', label: 'Undo' };
  }
  render();
};

const ACTS = {
  each: () => { toEach(); state.notice = { text: 'Each offering now has its own dates, starting from the ones you had chosen.', act: 'undo', label: 'Undo' }; },
  own: (b) => { const k = b.dataset.k; toEach(k); state.own[k] = newPlan(); },
  undo: () => { state.mode = 'shared'; state.edit = ''; state.notice = null; },   // the shared plan was never touched
  same: () => { const has = chosen().filter(k => daysOf(k).length); state.notice = null; if (samePlans() || has.length < 2) toShared(has[0] || chosen()[0]); else state.choosing = true; },
  cancel: () => { state.choosing = false; },
  clear: () => { const p = current(); p.dates.clear(); p.src = {}; p.range = { from: 0, to: 0 }; p.occDates = {}; if (state.mode === 'shared') state.except = {}; state.notice = null; },
  newrange: () => { const p = current(); p.src.range = []; p.range = { from: 0, to: 0 }; },   // the first range's days stay chosen
  allkind: () => { const p = current(); [...SPECIAL].forEach(([t, kind]) => { if (kind === p.occ && canPick(t)) { p.dates.add(t); clearExcept([t]); } }); },
  nokind: () => { const p = current(); [...SPECIAL].forEach(([t, kind]) => { if (kind === p.occ) { p.dates.delete(t); forget(p, t); } }); },
};
$('when').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const { act, edit, same, copy, more } = b.dataset;
  if (!act && !edit && !same && !copy && !more) return;
  if (act) ACTS[act](b);
  if (edit) { state.edit = edit; state.notice = null; state.choosing = false; }
  if (same) toShared(same);
  if (copy) state.own[state.edit] = clonePlan(planOf(copy), daysOf(copy));
  if (more) state.open[state.open.has(more) ? 'delete' : 'add'](more);
  // an undo is only offered while nothing has been changed since
  if (act !== 'each' && act !== 'undo' && state.notice?.act === 'undo') state.notice = null;
  render();
  // the pressed button may be gone: keep the keyboard in the same place
  const next = act ? $('when').querySelector(`[data-act="${act}"]`) : edit ? $('scope').querySelector(`[data-edit="${edit}"]`) : more ? $('when').querySelector(`[data-more="${more}"]`) : null;
  (next || $('scope').querySelector('button') || $('methods').querySelector('button')).focus({ preventScroll: true });
});
$('sumList').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const { edit, remove, drop, more } = b.dataset;
  if (PLANNER && edit) { openCart(false, false); planner.showRow(edit); return; }
  if (PLANNER && remove) { grid[remove].clear(); render(); say(`${nameOf(remove)} removed.`); $('sumList').focus({ preventScroll: true }); return; }
  if (edit) { openCart(false, false); editOnly(edit); goTo($('stepWhen'), $('scope').querySelector('[aria-pressed="true"]') || $('methods').querySelector('button')); return; }
  if (remove) { setChosen(remove, false); say(`${nameOf(remove)} removed.`); $('sumList').focus({ preventScroll: true }); return; }
  if (drop) {
    const t = Number(b.dataset.t), p = planOf(drop); state.notice = null;
    if (PLANNER) grid[drop].delete(t);
    else if (state.mode === 'shared' && chosen().length > 1) (state.except[drop] ||= new Set()).add(t);   // only this offering loses the day
    else { p.dates.delete(t); forget(p, t); }
    render(); say(`${shortDate(new Date(t))} removed from ${nameOf(drop)}.`);
    ($('sumList').querySelector(`[data-drop="${drop}"]`) || $('sumList')).focus({ preventScroll: true });
  }
  if (more) { state.open[state.open.has(more) ? 'delete' : 'add'](more); renderCart(); $('sumList').querySelector(`[data-more="${more}"]`)?.focus({ preventScroll: true }); }
});

// small screens: the cart is a bar that opens
const small = matchMedia('(max-width: 1100px)');
function openCart(on, focus = true) {
  if (!small.matches || WIZARD) on = false;
  $('cart').classList.toggle('open', on); $('cartScrim').hidden = !on;
  $('cartBar').setAttribute('aria-expanded', on);
  document.documentElement.classList.toggle('mb-locked', on);
  if (focus) $('cartBar').focus({ preventScroll: true });
}
$('cartBar').addEventListener('click', () => openCart(!$('cart').classList.contains('open')));
$('cartScrim').addEventListener('click', () => openCart(false));
$('cart').addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('cart').classList.contains('open')) openCart(false); });
small.addEventListener('change', () => openCart(false, false));

// ----- Checks: each returns an error message, or '' when the value is fine -----
const pan = $('pan');
pan.addEventListener('input', () => { pan.value = pan.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
const without = () => chosen().filter(k => !daysOf(k).length);
const checks = {
  offering: () => chosen().length ? '' : 'Choose at least one offering.',
  date: () => !chosen().length || !without().length ? '' : `Choose a date for ${andList(without().map(nameOf))}${chosen().length > 1 ? ', or remove it from your offering' : ''}.`,
  behalf: () => $('behalf').value.trim() ? '' : 'Enter the name the offering is made in.',
  pan: () => !pan.value ? 'Enter your PAN number.' : /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.value) ? '' : 'This PAN number isn’t complete or has a character out of place. It should look like ABCDE1234F.',
  terms: () => $('terms').checked ? '' : 'Agree to the terms and conditions to continue.',
};
const target = { offering: () => PLANNER ? $('planner').querySelector('.wp-slot:enabled') || $('wpNext') : boxOf('abhishekam'), date: () => $('calDays').querySelector('[tabindex="0"]') || $('calNext'), behalf: () => $('behalf'), pan: () => pan, terms: () => $('terms') };
function show(k) {
  const msg = checks[k](), el = $(`${k}-error`);
  el.textContent = msg; el.hidden = !msg;
  el.closest('.field, .donate-consent, .mo-step')?.classList.toggle('invalid', !!msg);
  if (['behalf', 'pan', 'terms'].includes(k)) target[k]().setAttribute('aria-invalid', !!msg);
  return !msg;
}
['behalf', 'pan'].forEach(k => {
  target[k]().addEventListener('blur', () => { if (target[k]().value) show(k); });
  target[k]().addEventListener('input', () => { if (target[k]().getAttribute('aria-invalid') === 'true') show(k); });
});
$('terms').addEventListener('change', () => show('terms'));
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (PLANNER && !planner.stage()) { openCart(false, false); planner.next(); return; }
  const bad = Object.keys(checks).map(k => [k, show(k)]).find(([, ok]) => !ok);
  if (bad) {
    const k = bad[0], el = target[k]();
    $('moStatus').hidden = true;
    if (k === 'date' && state.mode === 'each' && !without().includes(state.edit)) { state.edit = without()[0]; render(); }
    if (k === 'terms') { if (WIZARD) wizard.go(3, true); if (small.matches) openCart(true, false); el.focus(); return; }
    openCart(COLUMNS && small.matches === false, false);
    if (WIZARD) wizard.reveal(el);
    el.closest('.field, .mo-step').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: k === 'behalf' || k === 'pan' ? 'center' : 'start' });
    target[k]()?.focus({ preventScroll: true });
    return;
  }
  if (small.matches) openCart(true, false);
  $('moStatus').textContent = `Thank you. Your offering for ${$('behalf').value.trim()} (${rupees(total())}) is ready, but online payments are not connected yet. Nothing has been charged and your details have not been stored.`;
  $('moStatus').hidden = false;
  $('moStatus').scrollIntoView({ block: 'nearest' });
});

// ===== Option 1 · Wizard: one question at a time =====
const wizard = WIZARD && (() => {
  const STEPS = [['stepOfferings', 'Offerings'], ['stepWhen', 'Dates and time'], ['stepWho', 'Your details'], ['cart', 'Review and pay']];
  const NEEDS = [['offering'], ['date'], ['behalf', 'pan'], []];
  let at = 0;
  const nav = document.createElement('ol'); nav.className = 'wz-steps'; nav.setAttribute('aria-label', 'Steps');
  nav.innerHTML = STEPS.map(([, name], i) => `<li><button type="button" data-step="${i}"><span class="wz-num" aria-hidden="true">${i + 1}</span><span class="wz-name">${name}</span></button></li>`).join('');
  form.prepend(nav);
  const foot = document.createElement('div'); foot.className = 'wz-foot';
  foot.innerHTML = '<button type="button" class="btn wz-back">Back</button><p class="wz-sum" aria-live="polite"></p><button type="button" class="btn btn-primary wz-next">Continue</button>';
  form.append(foot);
  $('sumTitle').textContent = 'Review your offering';
  const valid = (i) => { const bad = NEEDS[i].map(k => [k, show(k)]).find(([, ok]) => !ok); if (bad) target[bad[0]]()?.focus(); return !bad; };
  const render = () => {
    document.documentElement.dataset.step = at;
    STEPS.forEach(([id], i) => { $(id).hidden = i !== at; });
    nav.querySelectorAll('button').forEach((b, i) => { b.parentNode.dataset.state = i < at ? 'done' : i === at ? 'now' : 'next'; if (i === at) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    foot.querySelector('.wz-back').hidden = !at;
    foot.querySelector('.wz-next').hidden = at === 3;
    foot.querySelector('.wz-next').textContent = at === 2 ? 'Review' : 'Continue';
    const list = chosen(), n = list.reduce((x, k) => x + bookingsOf(k), 0);
    foot.querySelector('.wz-sum').innerHTML = list.length ? `<span>${list.map(k => icon(k, 18)).join('')}</span><b>${rupees(total())}</b><small>${n ? plural(n, 'booking') : plural(list.length, 'offering')}</small>` : '';
    foot.querySelector('.wz-sum').hidden = at === 3;
    $('cartWho').innerHTML = $('behalf').value.trim() ? `<div class="wz-who"><p><small>Offered on behalf of</small>${$('behalf').value.trim().replace(/[<&]/g, c => ({ '<': '&lt;', '&': '&amp;' }[c]))}</p><p><small>PAN number</small>${pan.value.slice(0, 2)}••••${pan.value.slice(-4)}</p><button type="button" class="mb-link" data-step="2">Edit</button></div>` : '';
  };
  // forward moves are checked one step at a time; going back is always free
  const go = (to, quiet) => {
    if (!quiet) while (at < to) { if (!valid(at)) { render(); return; } at++; }
    const moved = at !== to; at = to; render();
    if (moved || !quiet) history.pushState({ step: at }, '');
    if (!quiet) { const h = $(STEPS[at][0]).querySelector('h2'); h.tabIndex = -1; form.scrollIntoView({ block: 'start', behavior: 'instant' }); h.focus({ preventScroll: true }); }
  };
  form.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.step) go(Number(b.dataset.step));
    if (b.classList.contains('wz-next')) go(at + 1);
    if (b.classList.contains('wz-back')) go(at - 1);
  });
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && at < 3 && e.target.matches('.input input')) { e.preventDefault(); go(at + 1); } });
  history.replaceState({ step: 0 }, '');
  addEventListener('popstate', (e) => { if (e.state && 'step' in e.state) { at = e.state.step; render(); } });
  return { render, go, start: (i) => { at = i; render(); history.replaceState({ step: i }, ''); },
    reveal: (el) => { const i = STEPS.findIndex(([id]) => $(id).contains(el)); if (i >= 0 && i !== at) go(i, true); } };
})();

// ===== Option 2 · Three columns: the details move into the third column, beside the cart =====
if (COLUMNS) {
  $('sumTitle').innerHTML = '<span class="mo-num" aria-hidden="true">3</span>Review and pay';
  const place = () => { (small.matches ? $('stepWho') : $('cartWho')).append($('whoFields')); $('stepWho').hidden = !small.matches; };
  small.addEventListener('change', place); place();
}

// ===== Option 3 · Week planner: offerings down the side, days across, tap the times =====
// Every booking sits in its own cell, so there is nothing to carry over between offerings.
const PROCEED = 'Proceed to occasion or prayer';
const planner = PLANNER && (() => {
  const phone = matchMedia('(max-width: 768px)');
  // the kinds of "when": the name on the button, then for occasions the dropdown's label and prompt
  const KINDS = {
    range: ['Date range'], week: ['Week'], month: ['Month'], year: ['Year'],
    family: ['Family occasion', 'Which occasion', 'Choose the occasion.'],
    festival: ['Festival', 'Which festival', 'Choose the festival.'],
    lunar: ['Special days', 'Which day', 'Choose Ekadashi, Purnima or Amavasya.'],
  };
  const DATES = ['range', 'week', 'month', 'year'], OCCASIONS = ['family', 'festival', 'lunar'];
  const S = { start: +today, day: +today, offers: new Set(), kind: 'range', when: 'range', time: '', from: 0, to: 0, who: '', picked: new Set(), note: null };
  const el = document.createElement('section');
  el.className = 'mo-step'; el.id = 'planner'; el.setAttribute('aria-labelledby', 'wpTitle');
  const SLOT_ICON = { morning: 'sun', evening: 'moon' };
  el.innerHTML = `<h2 class="visually-hidden" id="wpTitle">Choose offerings, dates and times</h2>
    <div class="wp-card">
      <div class="wp-fill" role="group" aria-label="Choose offerings and dates">
        <div class="wp-top"><p class="wp-label" id="wpOffersLabel">Choose your offerings</p><button type="button" class="mb-link" id="wpClear" aria-label="Clear the offerings, dates and time chosen here">Clear</button></div>
        <div class="wp-offers" id="wpOffers" role="group" aria-labelledby="wpOffersLabel">${NAMES.map(k => `<button type="button" class="wp-offer" data-offer="${k}" aria-pressed="false">${icon(k, 18)}${nameOf(k)}</button>`).join('')}</div>
        <p class="wp-label" id="wpKindLabel">Choose dates or an occasion</p>
        <div class="wp-when">
        <div class="wp-kinds" role="group" aria-labelledby="wpKindLabel">${Object.keys(KINDS).map(k => `<button type="button" class="wp-kind${k === 'family' ? ' split' : ''}" data-kind="${k}" aria-pressed="false">${KINDS[k][0]}</button>`).join('')}</div>
        <div class="wp-row">
          <div class="field" id="wpWhenField"><label for="wpWhen" id="wpWhenLabel"></label><div class="input select"><select id="wpWhen"></select></div></div>
          <div class="field" id="wpWhoField"><label for="wpWho">Whose birthday</label><div class="input select"><select id="wpWho"></select></div></div>
          <div class="field" id="wpDatesField"><label for="wpDates">Date selection</label><div class="input select"><select id="wpDates" multiple data-empty="Choose dates"></select></div></div>
          <div class="field" id="wpFromField"><label for="wpFrom" id="wpFromLabel">From</label><div class="input"><input type="date" id="wpFrom" min="${toField(+today)}" max="${toField(+lastStart)}"></div></div>
          <div class="field" id="wpToField"><label for="wpTo">To</label><div class="input"><input type="date" id="wpTo" min="${toField(+today)}" max="${toField(+lastStart)}"></div></div>
          <div class="field"><label for="wpTime">Time</label><div class="input select"><select id="wpTime"><option value="">Choose time</option><option value="morning" data-icons="sun">Morning</option><option value="evening" data-icons="moon">Evening</option><option value="both" data-icons="sun moon">Both times</option></select></div></div>
          <button type="button" class="btn btn-primary wp-add" id="wpAdd"></button>
        </div>
        <div id="wpHint"></div>
        </div>
      </div>
      <div class="mb-notes" id="wpNote" aria-live="polite"></div>
      <div class="wp-nav">
        <p class="mo-cal-month" id="wpTitleDates" aria-live="polite"></p>
        <div class="wp-jump"><label class="visually-hidden" for="wpJump">Show another week</label><div class="input"><input type="date" id="wpJump" data-empty="Go to date" min="${toField(+today)}" max="${toField(+lastDay)}"></div></div>
        <button class="mo-cal-nav" type="button" id="wpPrev" aria-label="Previous 7 days">${ic('chevron-left')}</button>
        <button class="mo-cal-nav" type="button" id="wpNext" aria-label="Next 7 days">${ic('chevron-right')}</button>
      </div>
      <div id="wpGrid"></div>
    </div>`;
  $('stepOfferings').before(el);
  el.append($('offering-error'));
  $('stepOfferings').hidden = $('stepWhen').hidden = true;
  // the second step: an occasion or prayer for each date, then who it is for
  const next = document.createElement('button');
  next.type = 'submit'; next.className = 'btn btn-primary wp-proceed'; next.innerHTML = `<span>${PROCEED}</span>${ic('chevron-right', 13)}`;
  el.append(next);
  const pr = document.createElement('section');
  pr.className = 'mo-step'; pr.id = 'prayers'; pr.setAttribute('aria-labelledby', 'prTitle');
  pr.innerHTML = `<button type="button" class="mb-link pr-back" id="prBack">${ic('arrow-left', 15)}Back to dates</button>
    <header class="mo-step-head"><div><h2 id="prTitle" tabindex="-1">Occasion or prayer</h2><p>Optional. Add one for each date.</p></div></header>
    <div class="wp-card pr-card"><label class="check pr-same" id="prSameRow"><input type="checkbox" id="prSame"><span>Use the same for every date</span></label><div id="prList"></div></div>`;
  el.after(pr);
  $('stepWho').querySelector('.mo-num').remove();
  $('stepWho').querySelector('.mo-step-head p').textContent = 'All your offerings are made in this name.';
  $('note').closest('.field').remove();   // replaced by the ones above
  const notes = new Map();   // day → its occasion or prayer
  let stage = 0, same = null, all = '', most = 14;   // same: null until chosen; most: how many dates are listed
  const safe = (x) => x.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const field = (id, label, value) => `<div class="field"><label class="visually-hidden" for="${id}">${label}</label><div class="input area"><textarea id="${id}" rows="1" placeholder="A birthday, in memory of someone, or a prayer">${safe(value)}</textarea></div></div>`;
  const renderPrayers = () => {
    const days = sorted(new Set(NAMES.flatMap(k => [...grid[k].keys()])));
    if (days.length < 2) same = null;
    const one = same ?? (days.length > 14 && ![...notes.values()].some(Boolean)), listed = days.slice(0, most);   // a long booking starts with one for every date
    $('prSameRow').hidden = days.length < 2; $('prSame').checked = one;
    const what = (t) => NAMES.filter(k => grid[k].has(t)).map(k => `<li>${icon(k, 16)}<span>${nameOf(k)}<small>${OFFERINGS[k].slots.filter(x => has(k, t, x[0])).map(x => x[2]).join(', ')}</small></span></li>`).join('');
    const rows = listed.map(t => `<div class="pr-row"><div class="pr-day"><h3>${longDate(new Date(t))}${SPECIAL.has(t) ? `<small>${SPECIAL.get(t)}</small>` : ''}</h3><ul>${what(t)}</ul></div>${one ? '' : field(`pr-${t}`, `Occasion or prayer for ${longDate(new Date(t))}`, notes.get(t) || '')}</div>`).join('');
    $('prList').innerHTML = (one ? `<div class="pr-all">${field('pr-all', 'Occasion or prayer for every date', all)}</div>` : '') + rows + (days.length > most ? `<div class="pr-more"><span>Showing ${most} of ${days.length} dates</span><button type="button" class="mb-link" id="prMore">Show ${Math.min(30, days.length - most)} more</button></div>` : '');
    $('prList').classList.toggle('same', one);
  };
  const setStage = (to, push = true) => {
    stage = to; render();
    if (push) history.pushState({ stage }, '');
    openCart(false, false);
    scrollTo({ top: 0, behavior: 'instant' });
    if (stage) $('prTitle').focus({ preventScroll: true });
  };
  pr.addEventListener('input', (e) => { if (e.target.id === 'pr-all') all = e.target.value; else if (e.target.id.startsWith('pr-')) notes.set(Number(e.target.id.slice(3)), e.target.value); });
  $('prSame').addEventListener('change', (e) => {
    const days = sorted(new Set(NAMES.flatMap(k => [...grid[k].keys()])));
    same = e.target.checked;
    if (same) all = all || days.map(t => notes.get(t)).find(Boolean) || '';   // each date's own words are kept, in case this is switched off again
    render(); $('prSame').focus();
  });
  pr.addEventListener('click', (e) => { if (e.target.id === 'prMore') { most += 30; render(); $('prMore')?.focus({ preventScroll: true }); } });
  $('prBack').addEventListener('click', () => setStage(0));
  history.replaceState({ stage: 0 }, '');
  addEventListener('popstate', (e) => { if (e.state && 'stage' in e.state) setStage(chosen().length ? e.state.stage : 0, false); });

  const week = () => Array.from({ length: 7 }, (_, i) => +dayAfter(new Date(S.start), i)).filter(inWindow);
  const has = (k, t, s) => !!grid[k].get(t)?.has(s);
  const put = (k, t, s, on) => { const set = grid[k].get(t) || new Set(); set[on ? 'add' : 'delete'](s); if (set.size) grid[k].set(t, set); else grid[k].delete(t); };
  const moveTo = (t) => { S.start = t; S.day = t; };
  // what is chosen above, shown in the calendar before it is added: its days, and the times "Add" would book
  const marked = () => { const d = fillDays(); return d.length ? d : S.from ? [S.from] : []; };
  // once offerings are picked above, only their rows can be used; with none picked, all can
  const idle = (k) => S.offers.size > 0 && !S.offers.has(k);
  let on = new Set(), will = new Set();
  // bring the chosen days into view, unless they all are already
  const follow = () => { const d = marked(), w = week(); if (!d.length) return; if (d.every(t => w.includes(t))) S.day = d[0]; else moveTo(d[0]); };
  const nextHeld = (k, t) => { let d = dayAfter(new Date(t)); while (inWindow(+d) && !held(+d, k)) d = dayAfter(d); return inWindow(+d) ? +d : 0; };
  const slotBtn = (k, t, s, words) => `<button type="button"${idle(k) ? ' disabled' : ''} class="wp-slot${will.has(`${k}|${t}|${s[0]}`) ? ' will' : ''}" data-slot="${k}|${t}|${s[0]}" aria-pressed="${has(k, t, s[0])}" aria-label="${nameOf(k)}, ${longDate(new Date(t))}, ${s[1].toLowerCase()} ${s[2]}${will.has(`${k}|${t}|${s[0]}`) ? ', ready to add' : ''}"${words ? '' : ` title="${s[1]} ${s[2]}"`}>${ic(SLOT_ICON[s[0]], 18)}${words ? `<span>${s[1]} ${s[2]}</span>` : ''}</button>`;
  const thumb = (k) => `<img src="${boxOf(k).parentNode.querySelector('img').getAttribute('src')}" alt="" width="48" height="48">`;

  // ----- the quick add: what it would add, before it adds it -----
  const LUNAR = ['Ekadashi', 'Purnima', 'Amavasya'];
  const two = () => S.when === 'range' || S.when === 'navratri';
  // the last day of a week, month or year from its start date: a month from 24 Dec ends on 23 Jan
  const PERIOD = ['week', 'month', 'year'];
  const endOf = (t) => {
    const d = new Date(t); if (S.kind === 'week') return +dayAfter(d, 6);
    const n = S.kind === 'month' ? 1 : 12, same = new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
    return same.getDate() === d.getDate() ? +dayAfter(same, -1) : +new Date(d.getFullYear(), d.getMonth() + n + 1, 0);
  };
  const lunarDays = () => [...SPECIAL].filter(([t, kind]) => kind === S.when && t <= +lastStart).map(([t]) => t);
  const fillDays = () => PERIOD.includes(S.kind) ? (S.from ? span(S.from, endOf(S.from)) : []) : LUNAR.includes(S.when) ? sorted(S.picked) : !S.from || (two() && !S.to) ? [] : span(S.from, two() ? S.to : S.from);
  const fillSlots = (k) => { const all = OFFERINGS[k].slots, hit = all.filter(s => S.time === 'both' || s[0] === S.time); return hit.length ? hit : all; };
  const fillList = () => !S.time ? [] : [...S.offers].flatMap(k => fillDays().filter(t => held(t, k)).flatMap(t => fillSlots(k).filter(s => !has(k, t, s[0])).map(s => [k, t, s[0]])));
  const dayMonth = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  // birthdays come from the signed-in devotee's profile and their dependants; signed out, the date is entered by hand
  const acct = window.sbaAccount?.user ? window.sbaAccount.load() : null;
  const family = acct?.dependants || [], me = acct ? [acct.profile.first, acct.profile.middle, acct.profile.last].filter(Boolean).join(' ') : '';
  const nextBirthday = (dob) => {
    const [, m, d] = (dob || '').split('-').map(Number); if (!m || !d) return 0;
    const on = (y) => +new Date(y, m - 1, Math.min(d, new Date(y, m, 0).getDate())), y = today.getFullYear();   // 29 Feb falls on the 28th in other years
    return on(y) >= +today ? on(y) : on(y + 1);
  };
  const signIn = `signin.html?next=make-offering.html`;
  const person = () => family.find(d => d.id === S.who);
  const knownDates = () => {
    const t = S.when === 'birthday' ? nextBirthday(acct?.profile.dob) : S.when === 'dependent' ? nextBirthday(person()?.dob) : 0;
    return t ? { from: t, to: t } : festivalDates(S.when);
  };
  const occasionName = () => {
    const who = S.when === 'birthday' ? me : S.when === 'dependent' ? person()?.name : '';
    return who ? `Birthday of ${who}` : S.when === 'birthday' ? 'Birthday' : $('wpWhen').selectedOptions[0].textContent;
  };
  const familyHint = () => {
    if (S.when === 'birthday' && !acct?.profile.dob) return acct ? 'Choose the date, or add your date of birth in <a href="profile.html">your profile</a>.' : `Choose the date, or <a href="${signIn}">sign in</a> to use the one in your profile.`;
    if (S.when !== 'dependent') return '';
    if (!acct) return `Choose the date, or <a href="${signIn}">sign in</a> to pick from your dependants.`;
    if (!family.length) return 'Choose the date, or add them to <a href="dependants.html">your dependants</a> to pick them here.';
    return S.who ? '' : 'Choose whose birthday it is.';
  };
  const renderFill = () => {
    el.querySelectorAll('[data-offer]').forEach(b => b.setAttribute('aria-pressed', S.offers.has(b.dataset.offer)));
    el.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === S.kind));
    $('wpClear').hidden = !S.offers.size && S.kind === 'range' && !S.from && !S.to;   // nothing chosen, nothing to clear
    $('wpWhenField').hidden = DATES.includes(S.kind);
    if (!DATES.includes(S.kind) && $('wpWhen').dataset.kind !== S.kind) {
      const group = $('occ').querySelectorAll('optgroup')[OCCASIONS.indexOf(S.kind)];
      $('wpWhenLabel').textContent = KINDS[S.kind][1]; $('wpWhen').dataset.kind = S.kind;
      $('wpWhen').innerHTML = `<option value="">Choose</option>${group.innerHTML}`;
    }
    const pickWho = S.when === 'dependent' && family.length > 0;
    $('wpWhoField').hidden = !pickWho; el.querySelector('.wp-row').classList.toggle('has-who', pickWho);
    if (pickWho && !$('wpWho').options.length) $('wpWho').innerHTML = `<option value="">Choose</option>${family.map(d => `<option value="${safe(d.id)}">${safe(d.name)}${d.relation ? ` (${safe(d.relation)})` : ''}</option>`).join('')}`;
    if (pickWho) $('wpWho').value = S.who;
    $('wpWhen').value = DATES.includes(S.kind) ? '' : S.when; $('wpTime').value = S.time;
    $('wpFrom').value = toField(S.from); $('wpTo').value = toField(S.to);
    $('wpTo').min = toField(S.from || +today); $('wpJump').dataset.view = toField(S.start);
    $('wpFromField').hidden = !S.when || LUNAR.includes(S.when); $('wpToField').hidden = !two();
    $('wpFromLabel').textContent = S.when === 'range' ? 'From' : S.when === 'navratri' ? 'First day' : PERIOD.includes(S.kind) ? 'Start date' : 'Date';
    $('wpTime').disabled = !fillDays().length;
    const lunar = LUNAR.includes(S.when), dates = $('wpDates');
    $('wpDatesField').hidden = !lunar;
    if (lunar && dates.dataset.kind !== S.when) {
      dates.dataset.kind = S.when;
      dates.innerHTML = lunarDays().map(t => `<option value="${t}">${shortDate(new Date(t))} ${new Date(t).getFullYear()}</option>`).join('');
    }
    [...dates.options].forEach(o => { o.selected = S.picked.has(+o.value); }); dates.repaint?.();
    // the chosen days can run past the week on show: a way to the next of them, then back to the first
    const shown = week(), some = fillDays(), later = some.some(t => !shown.includes(t)) ? some.find(t => t > shown[shown.length - 1]) || some[0] : 0;
    const list = fillList(), cost = list.reduce((n, [k]) => n + OFFERINGS[k].fee, 0), days = fillDays();
    $('wpAdd').disabled = !list.length;
    $('wpAdd').textContent = list.length ? `Add ${list.length} · ${rupees(cost)}` : 'Add';
    const single = [...S.offers].filter(k => S.time && S.time !== 'morning' && OFFERINGS[k].slots.length === 1);
    $('wpHint').innerHTML = (FESTIVALS[S.when] && !festivalDates(S.when) ? `<div class="mb-tbc"><span class="mb-tag">Placeholder</span><p>${FESTIVALS[S.when]} dates are to be confirmed by the Ashram. Until then, enter them yourself.</p></div>` : '')
      + `<p class="field-hint">${!S.when ? KINDS[S.kind][2] : !days.length ? (two() ? 'Choose the first and last day.' : LUNAR.includes(S.when) ? `<b>${lunarDays().length} ${S.when} days in the next 12 months.</b> Choose your dates.` : PERIOD.includes(S.kind) ? `Choose the day your ${S.kind} starts.` : familyHint() || 'Choose the date.')
        : [`<b>${LUNAR.includes(S.when) && days.length > 1 ? `${days.length} ${S.when} days chosen` : days.length === 1 ? longDate(new Date(days[0])) : `${plural(days.length, 'day')}, ${dayMonth(days[0])} to ${dayMonth(days[days.length - 1])}`}.</b>`,
          !S.time ? 'Now choose a time.' : !S.offers.size ? 'Now choose one or more offerings above.' : !list.length ? 'These are already in your plan, or not held on those days.' : single.length ? `${andList(single.map(nameOf))} ${single.length > 1 ? 'are' : 'is'} held in the morning only.` : [...S.offers].some(k => days.some(t => !held(t, k))) ? 'Days an offering isn’t held are left out.' : ''].join(' ')}${later ? ` <button type="button" class="mb-link" data-goto="${later}">Show ${later > S.start ? 'next' : 'first'}: ${shortDate(new Date(later))}</button>` : ''}</p>`;
  };
  const add = () => {
    const list = fillList(), days = fillDays(); if (!list.length) return;
    const wasNotes = [...notes], before = NAMES.map(k => [k, [...grid[k]].map(([t, set]) => [t, new Set(set)])]);
    const left = [...S.offers].map(k => [k, days.filter(t => !held(t, k))]).filter(([, d]) => d.length);
    list.forEach(([k, t, s]) => put(k, t, s, true));
    // a birthday or festival added here is already the occasion for those dates
    if (FAMILY[S.when] || FESTIVALS[S.when]) { const name = occasionName(); list.forEach(([, t]) => { if (!notes.get(t)) notes.set(t, name); }); }
    S.note = { wasNotes, text: `<b>Added ${plural(list.length, 'booking')}.</b>${left.map(([k, d]) => ` ${nameOf(k)} isn’t available on ${daysLine(d)}, so ${d.length > 1 ? 'those were' : 'that was'} left out.`).join('')}`, before };
    moveTo(Math.min(...list.map(x => x[1])));
  };

  // ----- the plan itself: a table on wide screens, a day at a time on phones -----
  const headCell = (t) => { const d = new Date(t); const wd = d.toLocaleDateString('en-IN', { weekday: 'short' }); return `<span>${t === +today && !phone.matches ? `Today<span class="visually-hidden">, ${wd}</span>` : wd}</span><b>${d.getDate()}</b>`; };
  const renderGrid = () => {
    on = new Set(marked()); will = new Set(fillList().map(x => x.join('|')));
    const days = week(), a = new Date(days[0]), b = new Date(days[days.length - 1]);
    $('wpTitleDates').textContent = a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${phone.matches ? MONTHS[b.getMonth()].slice(0, 3) : MONTHS[b.getMonth()]} ${b.getFullYear()}` : `${a.getDate()} ${MONTHS[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MONTHS[b.getMonth()].slice(0, 3)}${phone.matches ? '' : ` ${b.getFullYear()}`}`;
    $('wpPrev').disabled = S.start <= +today; $('wpNext').disabled = +b >= +lastDay;
    if (phone.matches) {
      const t = S.day, count = (d) => NAMES.reduce((n, k) => n + (grid[k].get(d)?.size || 0), 0);
      $('wpGrid').innerHTML = `<div class="wp-days" role="group" aria-label="Day">${days.map(d => { const n = count(d); return `<button type="button" class="wp-day${d === +today ? ' today' : ''}${on.has(d) ? ' on' : ''}" data-day="${d}" aria-pressed="${d === t}" aria-label="${longDate(new Date(d))}${n ? `, ${plural(n, 'booking')}` : ''}">${headCell(d)}<small>${n || ''}</small></button>`; }).join('')}</div>
        <p class="wp-daytitle">${t === +today ? "Today, " : ""}${longDate(new Date(t))}${SPECIAL.has(t) ? ` · ${SPECIAL.get(t)}` : ''}</p>
        <div class="wp-list">${NAMES.map(k => { const next = held(t, k) ? 0 : nextHeld(k, t); return `<div class="wp-line${idle(k) ? ' idle' : ''}" data-row="${k}"><div class="wp-who">${thumb(k)}<div><b>${icon(k, 17)}${nameOf(k)}</b><small>${rupees(OFFERINGS[k].fee)}</small></div></div>${held(t, k) ? `<div class="wp-slots">${OFFERINGS[k].slots.map(s => slotBtn(k, t, s, true)).join('')}</div>` : `<p>Not held this day.${next && !idle(k) ? ` <button type="button" class="mb-link" data-goto="${next}">Next: ${shortDate(new Date(next))}</button>` : ''}</p>`}</div>`; }).join('')}</div>`;
      return;
    }
    $('wpGrid').innerHTML = `<table class="wp-table"><thead><tr><th scope="col"><span>Offering</span></th>${days.map(t => `<th scope="col" class="${t === +today ? 'today' : ''}${on.has(t) ? ' on' : ''}">${headCell(t)}${SPECIAL.has(t) ? `<small>${SPECIAL.get(t)}</small>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${NAMES.map(k => { const open = days.filter(t => held(t, k)); return `<tr data-row="${k}"${idle(k) ? ' class="idle"' : ''}><th scope="row"><div class="wp-who">${thumb(k)}<div><b>${icon(k, 17)}${nameOf(k)}</b><small>${rupees(OFFERINGS[k].fee)} · ${OFFERINGS[k].slots.map(s => s[2]).join(', ')}</small>${open.length || idle(k) ? '' : `<button type="button" class="mb-link" data-goto="${nextHeld(k, days[days.length - 1]) || ''}">Next: ${shortDate(new Date(nextHeld(k, days[days.length - 1])))}</button>`}</div></div></th>${days.map(t => `<td${on.has(t) ? ' class="on"' : ''}>${held(t, k) ? `<div class="wp-slots">${OFFERINGS[k].slots.map(s => slotBtn(k, t, s)).join('')}</div>` : '<span class="wp-none" aria-hidden="true">—</span><span class="visually-hidden">Not held</span>'}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
  };
  // the total and the button lead the cart; the offerings are listed under them
  document.querySelector('#cartBody .mb-scroll').before(...['.mo-sum-total', '.mo-consent', '.mo-pay', '#moStatus'].map(q => document.querySelector(`#cartBody ${q}`)));
  const renderAll = () => {
    if (stage && !chosen().length) stage = 0;   // everything was removed: back to the planner
    el.hidden = !!stage; pr.hidden = $('stepWho').hidden = !stage;
    document.querySelector('.mo-consent').hidden = !stage;
    document.querySelector('.mo-pay > span').textContent = stage ? 'Proceed to pay' : PROCEED;
    if (stage) renderPrayers();
    renderFill(); renderGrid();
    $('wpNote').innerHTML = S.note ? `<div class="mb-note"><p>${S.note.text}</p><button type="button" class="mb-link" id="wpUndo">Undo</button></div>` : '';
  };
  const keep = (sel) => { render(); el.querySelector(sel)?.focus({ preventScroll: true }); };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.slot) { const [k, t, s] = d.slot.split('|'); put(k, +t, s, !has(k, +t, s)); S.note = null; keep(`[data-slot="${d.slot}"]`); }
    if (d.offer) { S.offers[S.offers.has(d.offer) ? 'delete' : 'add'](d.offer); keep(`[data-offer="${d.offer}"]`); }
    if (d.kind) { if (d.kind !== S.kind) { S.kind = d.kind; S.when = DATES.includes(d.kind) ? d.kind : ''; S.time = S.who = ''; S.from = S.to = 0; S.picked.clear(); moveTo(+today); } keep(`[data-kind="${d.kind}"]`); }
    if (d.day) { S.day = +d.day; keep(`[data-day="${d.day}"]`); }
    if (d.goto) { moveTo(+d.goto); keep(b.closest('#wpHint') ? '#wpHint [data-goto]' : '#wpNext'); }
    if (b.id === 'wpClear') {   // these choices only: what has been added stays in the cart
      S.offers.clear(); S.picked.clear(); S.kind = S.when = 'range'; S.time = S.who = ''; S.from = S.to = 0; moveTo(+today);
      keep('.wp-offer'); say('Choices cleared.');
    }
    if (b.id === 'wpAdd') { add(); keep('#wpUndo'); }
    if (b.id === 'wpUndo') { notes.clear(); S.note.wasNotes.forEach(([t, x]) => notes.set(t, x)); S.note.before.forEach(([k, list]) => { grid[k].clear(); list.forEach(([t, set]) => grid[k].set(t, set)); }); S.note = null; keep('#wpAdd'); }
    if (b.id === 'wpPrev' || b.id === 'wpNext') { moveTo(Math.max(+today, +dayAfter(new Date(S.start), b.id === 'wpNext' ? 7 : -7))); keep(`#${b.id}`); }
  });
  el.addEventListener('change', (e) => {
    const id = e.target.id;
    if (id === 'wpWho') S.who = e.target.value;
    if (id === 'wpWhen') { S.when = e.target.value; S.who = ''; S.picked.clear(); }
    if (id === 'wpWhen' || id === 'wpWho') { const d = knownDates(); S.from = d ? d.from : 0; S.to = d ? d.to : 0; }
    if (id === 'wpTime') S.time = e.target.value;
    if (id === 'wpFrom') { S.from = fromField(e.target.value); if (S.to && S.to < S.from) S.to = 0; }
    if (id === 'wpTo') S.to = fromField(e.target.value);
    if (['wpWhen', 'wpWho', 'wpFrom', 'wpTo'].includes(id)) follow();
    if (id === 'wpDates') {   // the calendar goes to the date just ticked
      const now = [...e.target.selectedOptions].map(o => +o.value), fresh = now.filter(t => !S.picked.has(t));
      S.picked = new Set(now);
      if (fresh.length === 1) { if (week().includes(fresh[0])) S.day = fresh[0]; else moveTo(fresh[0]); } else if (fresh.length) follow();
    }
    if (id === 'wpJump') { const t = fromField(e.target.value); if (t) moveTo(t); e.target.value = ''; }
    render();
    // a special day is chosen: on to its dates
    if (id === 'wpWhen' && LUNAR.includes(S.when)) { $('wpDates').focus({ preventScroll: true }); document.activeElement.click(); }
    // a dependant's birthday: on to whose it is
    if (id === 'wpWhen' && !$('wpWhoField').hidden) { $('wpWho').focus({ preventScroll: true }); document.activeElement.click(); }
    // the dates are set: on to the time
    if (['wpWhen', 'wpWho', 'wpFrom', 'wpTo'].includes(id) && !S.time && fillDays().length) { $('wpTime').focus({ preventScroll: true }); document.activeElement.click(); }
  });
  el.addEventListener('click', (e) => { if (e.target.closest('a[href^="signin.html"]')) try { sessionStorage.setItem('sba-mo-option', '3'); } catch (err) {} });
  el.addEventListener('picked', () => { if (S.picked.size && !S.time) { $('wpTime').focus({ preventScroll: true }); document.activeElement.click(); } });
  phone.addEventListener('change', () => render());
  return { render: renderAll, S, add, stage: () => stage, open: () => { stage = 1; },
    next: () => { if (show('offering')) setStage(1); else target.offering().focus(); }, offer: (k) => S.offers.add(k),
    showRow: (k) => { if (stage) setStage(0); if (idle(k)) S.offers.add(k); const days = daysOf(k); if (days.length && !week().some(t => grid[k].has(t))) moveTo(days[0]); else if (days.length) S.day = days.find(t => t >= S.start) || days[0]; render(); const row = el.querySelector(`[data-row="${k}"]`); goTo(phone.matches ? row : el, row.querySelector('button:enabled') || $('wpNext')); } };
})();


// Arriving from an offering's "Make Offerings" button preselects it (make-offering.html?offering=aarti)
const params = new URLSearchParams(location.search);
if (NAMES.includes(params.get('offering'))) { if (PLANNER) planner.offer(params.get('offering')); else boxOf(params.get('offering')).checked = true; }
render();

// ----- Prototype only: ?state=… opens the page in one of the states to review -----
const DEMO = {
  empty: ['Empty', () => {}],
  one: ['One offering', () => { pick('aarti'); addDays(nextDays('aarti', 3)); }],
  shared: ['Several, same dates', () => { pick('abhishekam', 'aarti', 'sahasranama'); addDays(nextDays('abhishekam', 3)); }],
  different: ['Several, different dates', () => {
    pick('abhishekam', 'aarti', 'sringar'); toEach('sringar');
    nextDays('abhishekam', 2).forEach(t => state.own.abhishekam.dates.add(t));
    span(+dayAfter(today, 1), +dayAfter(today, 5)).forEach(t => state.own.aarti.dates.add(t)); state.own.aarti.time = 'evening';
    nextDays('sringar', 1).forEach(t => state.own.sringar.dates.add(t));
  }],
  unavailable: ['Some dates unavailable', () => { pick('aarti', 'sringar'); state.method = 'range'; setRange(state.shared, +dayAfter(today, 1), +dayAfter(today, 7)); }],
  pan: ['PAN error', () => { DEMO.shared[1](); $('behalf').value = 'Sample Name'; pan.value = 'ABCD1234F'; }],
};
const pick = (...ks) => ks.forEach(k => { boxOf(k).checked = true; });
const nextDays = (k, n) => span(+dayAfter(today, 1), +lastDay).filter(t => held(t, k)).slice(0, n);
const addDays = (list) => list.forEach(t => state.shared.dates.add(t));
const demo = params.get('state');
if (DEMO[demo] && !(PLANNER && demo === 'unavailable')) {
  DEMO[demo][1]();
  if (PLANNER) {   // the same sample choices, placed on the planner
    const list = ticked().map(k => [k, planDays(k), slotsFor(k).map(s => s[0])]);
    list.forEach(([k, days, slots]) => { days.forEach(t => grid[k].set(t, new Set(slots))); boxOf(k).checked = false; });
  } else {
    const first = chosen().flatMap(daysOf).sort((a, b) => a - b)[0]; if (first) showMonth(state.mode === 'each' ? daysOf(state.edit)[0] : first);
  }
}
if (PLANNER && demo === 'unavailable') {
  Object.assign(planner.S, { time: 'morning', from: +dayAfter(today, 1), to: +dayAfter(today, 7) });
  ['aarti', 'sringar'].forEach(planner.offer); planner.add();
}
if (PLANNER && demo === 'pan') planner.open();
if (WIZARD) wizard.start({ one: 1, shared: 1, different: 1, unavailable: 1, pan: 2 }[demo] || 0);
render();
if (demo === 'pan') { show('pan'); addEventListener('load', () => pan.closest('.field').scrollIntoView({ block: 'center', behavior: 'instant' })); }
if (OPTION || DEMO[demo]) {
  const link = (o, s, name) => `<a href="?${[o && `option=${o}`, s && `state=${s}`].filter(Boolean).join('&')}" ${o === OPTION && s === (demo || '') ? 'aria-current="page"' : ''}>${name}</a>`;
  const OPTIONS = [['1', 'Wizard'], ['2', 'Three columns'], ['3', 'Week planner']], opt = OPTIONS.find(([o]) => o === OPTION);
  const box = document.createElement('aside');
  box.className = 'mb-demo'; box.setAttribute('aria-label', 'Prototype options');
  box.innerHTML = `<div class="mb-demo-panel" id="demoPanel">
      <h3>Option</h3><div>${OPTIONS.map(([o, name]) => link(o, demo || '', `${o}. ${name}`).replace('<a ', o === OPTION ? '<a data-on ' : '<a ')).join('')}</div>
      <h3>State</h3><div>${link(OPTION, '', 'Start fresh').replace('<a ', DEMO[demo] ? '<a ' : '<a data-on ')}${Object.entries(DEMO).filter(([k]) => k !== 'empty').map(([k, [name]]) => link(OPTION, k, name).replace('<a ', k === demo ? '<a data-on ' : '<a ')).join('')}</div>
    </div>
    <button type="button" class="mb-demo-btn" aria-controls="demoPanel"><span><small>Prototype</small>${opt ? `${opt[0]}. ${opt[1]}` : 'Single page'}</span>${ic('chevron-up', 14)}</button>`;
  const btn = box.querySelector('.mb-demo-btn');
  // stays open while you move between options, until you close it
  const setOpen = (on) => { box.classList.toggle('open', on); btn.setAttribute('aria-expanded', on); try { sessionStorage.setItem('sba-demo-open', on ? '1' : ''); } catch (e) {} };
  let was = ''; try { was = sessionStorage.getItem('sba-demo-open'); } catch (e) {}
  setOpen(!!was);
  btn.addEventListener('click', () => setOpen(!box.classList.contains('open')));
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setOpen(false); btn.focus(); } });
  document.body.append(box);
}

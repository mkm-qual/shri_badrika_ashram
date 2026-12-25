// Make an offering: a week planner. Choose offerings, dates and times, add an occasion or prayer for each date,
// review the cart and pay, all on one page. Every booking sits in its own cell, so nothing carries over between offerings.
// Payments aren't connected yet, so a valid form ends with an honest note instead of a pretend payment.
const $ = (id) => document.getElementById(id);
const form = $('offerForm');

// Times and amounts per offering. The amounts are placeholders until the Ashram confirms its fees.
const OFFERINGS = {
  abhishekam:  { name: 'Abhishekam',  fee: 2100, img: 'offering-abhishekam-card.jpg?v=2', slots: [['once', '', '7:00 AM']] },
  aarti:       { name: 'Aarti',       fee: 501,  img: 'offering-aarti-card.jpg?v=4', slots: [['morning', 'Morning', '6:30 AM'], ['evening', 'Evening', '7:00 PM']] },
  sahasranama: { name: 'Sahasranama', fee: 1100, img: 'offering-sahasranama-card.jpg?v=4', slots: [['morning', 'Morning', '6:00 AM'], ['evening', 'Evening', '6:00 PM']] },
  sringar:     { name: 'Sringar',     fee: 5100, img: 'offering-sringar-card.jpg?v=4', slots: [['once', '', '9:00 AM']] },
};
const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

const today = new Date(); today.setHours(0, 0, 0, 0);
const lastStart = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());   // bookable a year ahead
// a week, month or year can end a year after that, and dates can repeat for up to five years more
const lastDay = new Date(today.getFullYear() + 7, today.getMonth(), today.getDate());
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d) => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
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
// which lunar month a special day belongs to: named by the sign the sun is in when the month's new moon falls, so a
// leap month (two new moons in one sign) shares its name with the one after it and is passed over when repeating
const sunSign = (ms) => { const T = (ms / 86400000 + 2440587.5 - 2451545) / 36525, M = norm(357.52911 + 35999.05029 * T); return Math.floor(norm(280.46646 + 36000.76983 * T + 1.914602 * sin(M) + 0.019993 * sin(2 * M) - 23.85 - 1.397 * T) / 30); };
const newMoon = (ms, turn) => { let t = ms + turn * 86400000 * 29.530588; for (let i = 0; i < 5; i++) t -= ((elongation(t) + 180) % 360 - 180) / 12.19 * 86400000; return t; };
const lunarMonth = (day) => {
  const d = new Date(day), ms = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 45) - (SPECIAL.get(day) === 'Amavasya' ? 3 * 86400000 : 0);
  const from = ms - elongation(ms) / 12.19 * 86400000, a = newMoon(from, 0), b = newMoon(a, 1);
  return { name: sunSign(a), leap: sunSign(a) === sunSign(b) };
};
const waxing = (day) => tithiAt(new Date(day), 0, 45) <= 15;
// the same special day `i` years on, or 0 past the last day worked out
const againCache = new Map();
const specialAgain = (day, i) => {
  const key = `${day}|${i}`; if (againCache.has(key)) return againCache.get(key);
  const kind = SPECIAL.get(day), { name } = lunarMonth(day), d = new Date(day), aim = +new Date(d.getFullYear() + i, d.getMonth(), d.getDate());
  const t = [...SPECIAL].filter(([t, k]) => k === kind && Math.abs(t - aim) < 45 * 86400000 && (k !== 'Ekadashi' || waxing(t) === waxing(day)))
    .map(([t]) => t).find(t => { const m = lunarMonth(t); return m.name === name && !m.leap; }) || 0;
  againCache.set(key, t); return t;
};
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
const NAMES = Object.keys(OFFERINGS);
const nameOf = (k) => OFFERINGS[k].name;
const grid = Object.fromEntries(NAMES.map(k => [k, new Map()]));   // offering → day → the times chosen that day, each with the addition it came from
const adds = new Map();   // every addition, kept apart in the cart: id → { id, k: its offering, label: what it was chosen as }
let addCount = 0;
const newAdd = (k, label, id = `a${++addCount}`) => { if (!adds.has(id)) adds.set(id, { id, k, label }); return id; };
const opened = new Set();   // additions whose dates are listed one by one
const chosen = () => NAMES.filter(k => grid[k].size);
const heldCache = new Map();
// PLACEHOLDER: sample days with no places left, to show how it looks. The Ashram's booking system will give the real ones.
const FULLY_BOOKED = { abhishekam: ['2027-01-10', '2027-01-24'], aarti: ['2027-01-08'], sahasranama: ['2027-01-21'], sringar: ['2027-01-17'] };
const onceADay = (k) => OFFERINGS[k].slots.length === 1;   // held at one time, so there is no morning or evening to choose
const slotName = (s) => `${s[1]} ${s[2]}`.trim();
const isFull = (t, k) => FULLY_BOOKED[k].some(x => { const [y, m, d] = x.split('-').map(Number); return +new Date(y, m - 1, d) === t; });
const performed = (t, k) => { if (!heldCache.has(t)) heldCache.set(t, heldOn(new Date(t))); return heldCache.get(t).includes(k); };
const held = (t, k) => performed(t, k) && !isFull(t, k);   // performed that day, with places left
const HELD_ON = { sringar: 'It is held on Sundays, Ekadashi and Purnima.' };
const whyNot = (t, k) => !performed(t, k) ? `${nameOf(k)} isn’t held on this day.${HELD_ON[k] ? ` ${HELD_ON[k]}` : ''}` : isFull(t, k) ? `${nameOf(k)} is fully booked on this day.` : '';
const inWindow = (t) => t >= +today && t <= +lastDay;
const sorted = (set) => [...set].sort((a, b) => a - b);
const daysOf = (k) => sorted(grid[k].keys());
const bookingsOf = (k) => daysOf(k).reduce((n, t) => n + grid[k].get(t).size, 0);
// one addition's days, grouped by the times they share
const groupsOf = ({ id, k }) => {
  const by = new Map();
  daysOf(k).forEach(t => { const slots = OFFERINGS[k].slots.filter(x => grid[k].get(t).get(x[0]) === id), key = slots.map(x => x[0]).join(); if (!key) return; if (!by.has(key)) by.set(key, { slots, days: [] }); by.get(key).days.push(t); });
  return [...by.values()];
};
// what is in the cart, the latest addition first; one with nothing left in it is gone
const additions = () => [...adds.values()].map(a => { const groups = groupsOf(a); return { ...a, groups, days: sorted(new Set(groups.flatMap(g => g.days))), count: groups.reduce((n, g) => n + g.days.length * g.slots.length, 0) }; })
  .filter(a => a.count || (adds.delete(a.id), opened.delete(a.id), false)).reverse();
const takeOut = (id, day) => { const { k } = adds.get(id); (day ? [day] : daysOf(k)).forEach(t => { const m = grid[k].get(t); m?.forEach((from, x) => { if (from === id) m.delete(x); }); if (m && !m.size) grid[k].delete(t); }); };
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
// many scattered days read better as the first and the last; the number of dates is given beside the price
const daysShort = (days) => {
  if (days.filter((t, i) => !i || +dayAfter(new Date(days[i - 1])) !== t).length <= 6) return daysLine(days);
  const full = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
  return `${full(days[0])} – ${full(days[days.length - 1])}`;
};
const andList = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
const ic = (name, size = 16) => `<span class="ic" style="--i:url('icons/${name}.svg');--s:${size}px" aria-hidden="true"></span>`;
const icon = (k, size = 16) => ic(`off-${k}`, size);
const say = (msg) => { $('live').textContent = ''; requestAnimationFrame(() => { $('live').textContent = msg; }); };

const span = (a, b) => { const out = []; for (let d = new Date(Math.min(a, b)), e = Math.max(a, b); +d <= e; d = dayAfter(d)) out.push(+d); return out; };
// yyyy-mm-dd ↔ local midnight
const toField = (t) => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fromField = (v) => { const [y, m, d] = v.split('-').map(Number); const t = v ? +new Date(y, m - 1, d) : 0; return t && inWindow(t) ? t : 0; };

// ----- Occasions -----
const FAMILY = { birthday: 'Your birthday', dependent: 'Dependant’s birthday', anniversary: 'Marriage anniversary' };
// Hindu festivals: the name, then the first (and last) day of each year's date, 2027 to 2031. Dates are for India, from
// Drik Panchang (where traditions differ, the Smarta date). Lohri is taken as the day before Makar Sankranti and Diwali Padwa
// as the day of Govardhan Puja. The Ashram should confirm them. Add each new year as another [first, last]: a festival can
// recur for as many years as are listed, and once the last one has passed the devotee enters the date.
const FESTIVAL_LIST = {
  lohri: ['Lohri', ['2027-01-14'], ['2028-01-14'], ['2029-01-13'], ['2030-01-13'], ['2031-01-14']],
  sankranti: ['Makar Sankranti', ['2027-01-15'], ['2028-01-15'], ['2029-01-14'], ['2030-01-14'], ['2031-01-15']],
  pongal: ['Pongal', ['2027-01-15'], ['2028-01-15'], ['2029-01-14'], ['2030-01-14'], ['2031-01-15']],
  vasant: ['Vasant Panchami', ['2027-02-11'], ['2028-01-31'], ['2029-01-19'], ['2030-02-07'], ['2031-01-27']],
  ratha: ['Ratha Saptami', ['2027-02-13'], ['2028-02-03'], ['2029-01-22'], ['2030-02-09'], ['2031-01-29']],
  shivaratri: ['Maha Shivaratri', ['2027-03-06'], ['2028-02-23'], ['2029-02-11'], ['2030-03-02'], ['2031-02-20']],
  holika: ['Holika Dahan', ['2027-03-21'], ['2028-03-10'], ['2029-02-28'], ['2030-03-19'], ['2031-03-08']],
  holi: ['Holi', ['2027-03-22'], ['2028-03-11'], ['2029-03-01'], ['2030-03-20'], ['2031-03-09']],
  chaitra: ['Chaitra Navratri', ['2027-04-07', '2027-04-15'], ['2028-03-27', '2028-04-03'], ['2029-04-14', '2029-04-23'], ['2030-04-03', '2030-04-12'], ['2031-03-24', '2031-04-01']],
  padwa: ['Gudi Padwa', ['2027-04-07'], ['2028-03-27'], ['2029-04-14'], ['2030-04-03'], ['2031-03-24']],
  ugadi: ['Ugadi', ['2027-04-07'], ['2028-03-27'], ['2029-04-14'], ['2030-04-03'], ['2031-03-24']],
  baisakhi: ['Baisakhi', ['2027-04-14'], ['2028-04-13'], ['2029-04-14'], ['2030-04-14'], ['2031-04-14']],
  puthandu: ['Puthandu (Tamil New Year)', ['2027-04-14'], ['2028-04-13'], ['2029-04-14'], ['2030-04-14'], ['2031-04-14']],
  vishu: ['Vishu', ['2027-04-15'], ['2028-04-14'], ['2029-04-14'], ['2030-04-15'], ['2031-04-15']],
  ramanavami: ['Rama Navami', ['2027-04-15'], ['2028-04-03'], ['2029-04-23'], ['2030-04-12'], ['2031-04-01']],
  hanuman: ['Hanuman Jayanti', ['2027-04-20'], ['2028-04-09'], ['2029-04-28'], ['2030-04-18'], ['2031-04-07']],
  parashurama: ['Parashurama Jayanti', ['2027-05-08'], ['2028-04-27'], ['2029-05-16'], ['2030-05-05'], ['2031-04-24']],
  akshaya: ['Akshaya Tritiya', ['2027-05-09'], ['2028-04-27'], ['2029-05-16'], ['2030-05-05'], ['2031-04-24']],
  narasimha: ['Narasimha Jayanti', ['2027-05-18'], ['2028-05-07'], ['2029-05-26'], ['2030-05-16'], ['2031-05-05']],
  buddha: ['Buddha Purnima', ['2027-05-20'], ['2028-05-08'], ['2029-05-27'], ['2030-05-17'], ['2031-05-07']],
  vatsavitri: ['Vat Savitri', ['2027-06-04'], ['2028-05-24'], ['2029-06-11'], ['2030-05-31'], ['2031-05-20']],
  ganga: ['Ganga Dussehra', ['2027-06-13'], ['2028-06-02'], ['2029-06-21'], ['2030-06-11'], ['2031-05-31']],
  nirjala: ['Nirjala Ekadashi', ['2027-06-14'], ['2028-06-03'], ['2029-06-22'], ['2030-06-12'], ['2031-06-01']],
  rathyatra: ['Jagannath Rath Yatra', ['2027-07-05'], ['2028-06-24'], ['2029-07-13'], ['2030-07-02'], ['2031-06-22']],
  devshayani: ['Devshayani Ekadashi', ['2027-07-14'], ['2028-07-02'], ['2029-07-21'], ['2030-07-11'], ['2031-07-01']],
  guru: ['Guru Purnima', ['2027-07-18'], ['2028-07-06'], ['2029-07-25'], ['2030-07-15'], ['2031-07-04']],
  hariyali: ['Hariyali Teej', ['2027-08-04'], ['2028-07-24'], ['2029-08-12'], ['2030-08-02'], ['2031-07-22']],
  nag: ['Nag Panchami', ['2027-08-06'], ['2028-07-26'], ['2029-08-14'], ['2030-08-04'], ['2031-07-24']],
  varalakshmi: ['Varalakshmi Vratam', ['2027-08-13'], ['2028-08-04'], ['2029-08-24'], ['2030-08-09'], ['2031-08-01']],
  raksha: ['Raksha Bandhan', ['2027-08-17'], ['2028-08-05'], ['2029-08-23'], ['2030-08-13'], ['2031-08-02']],
  janmashtami: ['Krishna Janmashtami', ['2027-08-25'], ['2028-08-13'], ['2029-09-01'], ['2030-08-21'], ['2031-08-09']],
  hartalika: ['Hartalika Teej', ['2027-09-03'], ['2028-08-22'], ['2029-09-11'], ['2030-08-31'], ['2031-09-19']],
  ganesh: ['Ganesh Chaturthi', ['2027-09-04'], ['2028-08-23'], ['2029-09-11'], ['2030-09-01'], ['2031-09-20']],
  radha: ['Radha Ashtami', ['2027-09-08'], ['2028-08-27'], ['2029-09-15'], ['2030-09-05'], ['2031-09-24']],
  vamana: ['Vamana Jayanti', ['2027-09-12'], ['2028-08-31'], ['2029-09-19'], ['2030-09-08'], ['2031-09-27']],
  onam: ['Onam', ['2027-09-12'], ['2028-09-01'], ['2029-08-22'], ['2030-09-09'], ['2031-08-30']],
  anant: ['Anant Chaturdashi', ['2027-09-14'], ['2028-09-02'], ['2029-09-21'], ['2030-09-10'], ['2031-09-29']],
  navratri: ['Sharad Navratri', ['2027-09-30', '2027-10-08'], ['2028-09-19', '2028-09-26'], ['2029-10-08', '2029-10-15'], ['2030-09-28', '2030-10-05'], ['2031-10-17', '2031-10-24']],
  ashtami: ['Durga Ashtami', ['2027-10-07'], ['2028-09-26'], ['2029-10-14'], ['2030-10-04'], ['2031-10-23']],
  navami: ['Maha Navami', ['2027-10-08'], ['2028-09-26'], ['2029-10-15'], ['2030-10-05'], ['2031-10-24']],
  dussehra: ['Dussehra', ['2027-10-09'], ['2028-09-27'], ['2029-10-16'], ['2030-10-06'], ['2031-10-25']],
  sharad: ['Sharad Purnima', ['2027-10-14'], ['2028-10-02'], ['2029-10-21'], ['2030-10-10'], ['2031-10-29']],
  karwa: ['Karwa Chauth', ['2027-10-18'], ['2028-10-07'], ['2029-10-26'], ['2030-10-15'], ['2031-11-02']],
  dhanteras: ['Dhanteras', ['2027-10-27'], ['2028-10-15'], ['2029-11-04'], ['2030-10-24'], ['2031-11-12']],
  narak: ['Narak Chaturdashi', ['2027-10-28'], ['2028-10-17'], ['2029-11-05'], ['2030-10-26'], ['2031-11-13']],
  diwali: ['Diwali', ['2027-10-29'], ['2028-10-17'], ['2029-11-05'], ['2030-10-26'], ['2031-11-14']],
  govardhan: ['Govardhan Puja', ['2027-10-30'], ['2028-10-18'], ['2029-11-06'], ['2030-10-27'], ['2031-11-15']],
  diwalipadwa: ['Diwali Padwa', ['2027-10-30'], ['2028-10-18'], ['2029-11-06'], ['2030-10-27'], ['2031-11-15']],
  bhaidooj: ['Bhai Dooj', ['2027-10-31'], ['2028-10-19'], ['2029-11-07'], ['2030-10-28'], ['2031-11-16']],
  chhath: ['Chhath Puja', ['2027-11-04'], ['2028-10-23'], ['2029-11-11'], ['2030-11-01'], ['2031-11-20']],
  devuthani: ['Dev Uthani Ekadashi', ['2027-11-10'], ['2028-10-28'], ['2029-11-16'], ['2030-11-05'], ['2031-11-24']],
  tulsi: ['Tulsi Vivah', ['2027-11-11'], ['2028-10-29'], ['2029-11-17'], ['2030-11-06'], ['2031-11-25']],
  kartik: ['Kartik Purnima', ['2027-11-14'], ['2028-11-02'], ['2029-11-21'], ['2030-11-10'], ['2031-11-28']],
  vivah: ['Vivah Panchami', ['2027-12-03'], ['2028-11-21'], ['2029-12-10'], ['2030-11-29'], ['2031-12-18']],
  gita: ['Gita Jayanti', ['2027-12-09'], ['2028-11-27'], ['2029-12-16'], ['2030-12-05'], ['2031-12-24']],
  dattatreya: ['Dattatreya Jayanti', ['2027-12-13'], ['2028-12-01'], ['2029-12-20'], ['2030-12-09'], ['2031-12-28']],
};
const FESTIVALS = Object.fromEntries(Object.entries(FESTIVAL_LIST).map(([k, [name]]) => [k, name]));
const LONG = Object.keys(FESTIVAL_LIST).filter(k => FESTIVAL_LIST[k].slice(1).some(d => d.length > 1));   // these run over several days
const festivalYears = (k) => (FESTIVAL_LIST[k] || []).slice(1).map(([a, b = a]) => ({ from: fromField(a), to: fromField(b) })).filter(d => d.from >= +today);   // still to come
const festivalDates = (k) => festivalYears(k).find(d => d.to <= +lastStart);
// the list in the order they come, under the month each falls in
const festivalOptions = () => {
  const groups = new Map(), add = (label, html) => groups.set(label, (groups.get(label) || '') + html), day = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
  Object.keys(FESTIVALS).map(k => [k, festivalDates(k)]).sort((a, b) => (a[1]?.from || Infinity) - (b[1]?.from || Infinity) || 0).forEach(([k, d]) => {
    const m = d && new Date(d.from);
    add(m ? `${MONTHS[m.getMonth()]} ${m.getFullYear()}` : 'Date to be confirmed', `<option value="${k}"${d ? ` data-note="${day(d.from)}${d.to > d.from ? ` – ${day(d.to)}` : ''}"` : ''}>${FESTIVALS[k]}</option>`);
  });
  return [...groups].map(([label, html]) => `<optgroup label="${label}">${html}</optgroup>`).join('');
};
const LUNAR = ['Ekadashi', 'Purnima', 'Amavasya'];

// ----- Cart -----
const renderCart = () => {
  const list = chosen(), items = additions();
  $('sumList').innerHTML = !items.length ? '<p class="mb-cart-empty">Nothing here yet. Choose an offering to begin.</p>' : items.map(({ id, k, label, groups, days, count }) => {
    const open = opened.has(id), name = `${nameOf(k)}, ${daysShort(days)}`;
    return `<section class="mb-item" aria-label="${name}">
      <div class="mb-item-head"><h3>${icon(k)}${nameOf(k)}</h3><strong>${rupees(OFFERINGS[k].fee * count)}</strong></div>
      ${label ? `<p class="mb-item-meta mb-item-label">${label}</p>` : ''}
      ${groups.map(g => `<p class="mb-item-days">${daysShort(g.days)}</p>
      <p class="mb-item-meta">${g.slots.map(slotName).join(', ')}<br>${rupees(OFFERINGS[k].fee)} × ${plural(g.days.length, 'date')}${g.slots.length > 1 ? ` × ${g.slots.length} times` : ''}</p>`).join('')}
      <div class="mb-item-acts"><button type="button" class="mb-link" data-edit="${id}" aria-label="Edit ${name}">Edit</button><button type="button" class="mb-link" data-remove="${id}" aria-label="Remove ${name}">Remove</button>${days.length > 1 ? `<button type="button" class="mb-link" data-more="${id}" aria-expanded="${open}">${open ? 'Done' : 'Remove a date'}</button>` : ''}</div>
      ${open && days.length > 1 ? `<ul class="mb-chips">${days.map(t => `<li><button type="button" class="mb-chip" data-drop="${id}" data-t="${t}" aria-label="Remove ${longDate(new Date(t))} from ${nameOf(k)}">${shortDate(new Date(t))}<span class="ic" style="--i:url('icons/x.svg');--s:11px" aria-hidden="true"></span></button></li>`).join('')}</ul>` : ''}
    </section>`;
  }).join('');
  const sum = rupees(total()), n = list.reduce((x, k) => x + bookingsOf(k), 0);
  $('sumTotal').textContent = sum; $('barTotal').textContent = sum;
  $('barTitle').textContent = list.length ? plural(list.length, 'offering') : 'Your offering';
  $('barSub').textContent = n ? plural(n, 'booking') : 'Nothing chosen yet';
};

const render = () => {
  hideTip();
  planner.render(); renderCart();
  if (!$('offering-error').hidden) show('offering');
  $('moStatus').hidden = true;
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const goTo = (el, focus) => { el.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' }); focus?.focus({ preventScroll: true }); };
$('sumList').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const { edit, remove, drop, more } = b.dataset;
  if (edit) { openCart(false, false); const a = additions().find(x => x.id === edit); planner.showRow(a.k, a.days); }
  if (remove) { const { k } = adds.get(remove); takeOut(remove); render(); say(`${nameOf(k)} removed.`); $('sumList').focus({ preventScroll: true }); }
  if (drop) {
    const t = Number(b.dataset.t), { k } = adds.get(drop); takeOut(drop, t); render(); say(`${shortDate(new Date(t))} removed from ${nameOf(k)}.`);
    ($('sumList').querySelector(`[data-drop="${drop}"]`) || $('sumList')).focus({ preventScroll: true });
  }
  if (more) { opened[opened.has(more) ? 'delete' : 'add'](more); renderCart(); $('sumList').querySelector(`[data-more="${more}"]`)?.focus({ preventScroll: true }); }
});

// ----- Buttons that can't be used yet say why, on hover, focus or tap -----
// They are marked aria-disabled rather than disabled, because a disabled button can't be hovered or focused.
const tip = document.createElement('div');
tip.className = 'why-tip'; tip.id = 'whyTip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
if ('popover' in tip) tip.popover = 'manual';   // so it can sit above an open calendar or list
document.body.append(tip);
const block = (b, why) => {
  if (why) { b.dataset.why = why; b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-describedby', 'whyTip'); }
  else { delete b.dataset.why; b.removeAttribute('aria-disabled'); b.removeAttribute('aria-describedby'); }
};
const hideTip = () => { if (tip.popover && tip.matches(':popover-open')) tip.hidePopover(); tip.hidden = true; };
const showTip = (b) => {
  hideTip(); tip.textContent = b.dataset.why; tip.hidden = false; if (tip.popover) tip.showPopover();
  const at = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, below = at.top - h - 10 < 80;   // clear of the header
  tip.style.left = `${Math.max(12, Math.min(document.documentElement.clientWidth - w - 12, at.left + at.width / 2 - w / 2))}px`;
  tip.style.top = `${below ? at.bottom + 10 : at.top - h - 10}px`;
};
const whyOf = (e) => e.target.closest?.('[data-why]');
form.addEventListener('pointerover', (e) => { const b = whyOf(e); if (b && e.pointerType !== 'touch') showTip(b); });
form.addEventListener('pointerout', (e) => { const b = whyOf(e); if (b && e.pointerType !== 'touch' && !b.contains(e.relatedTarget)) hideTip(); });
form.addEventListener('focusin', (e) => { const b = whyOf(e); if (b && b.matches(':focus-visible')) showTip(b); });
form.addEventListener('focusout', hideTip);
form.addEventListener('click', (e) => { const b = whyOf(e); if (!b) return; e.preventDefault(); e.stopPropagation(); showTip(b); say(b.dataset.why); }, true);
document.addEventListener('pointerdown', (e) => { if (!whyOf(e)) hideTip(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
addEventListener('scroll', hideTip, { passive: true });

// small screens: the cart is a bar that opens
const small = matchMedia('(max-width: 1100px)');
function openCart(on, focus = true) {
  if (!small.matches) on = false;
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
const checks = {
  offering: () => chosen().length ? '' : 'Choose at least one offering.',
  behalf: () => $('behalf').value.trim() ? '' : 'Enter the name the offering is made in.',
  pan: () => !pan.value ? 'Enter your PAN number.' : /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.value) ? '' : 'This PAN number isn’t complete or has a character out of place. It should look like ABCDE1234F.',
  terms: () => $('terms').checked ? '' : 'Agree to the terms and conditions to continue.',
};
const target = { offering: () => $('planner').querySelector('.wp-slot:enabled') || $('wpNext'), behalf: () => $('behalf'), pan: () => pan, terms: () => $('terms') };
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
// small screens: the form ends in a button that opens the cart, once the name and PAN are in
$('review').addEventListener('click', () => {
  const bad = ['behalf', 'pan'].filter(k => !show(k))[0];
  if (!bad) { openCart(true); return; }
  target[bad]().closest('.field').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
  target[bad]().focus({ preventScroll: true });
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!planner.stage()) { openCart(false, false); planner.next(); return; }
  const bad = Object.keys(checks).map(k => [k, show(k)]).find(([, ok]) => !ok);
  if (bad) {
    const k = bad[0], el = target[k]();
    $('moStatus').hidden = true;
    if (k === 'terms') { if (small.matches) openCart(true, false); el.focus(); return; }
    openCart(false, false);
    el.closest('.field, .mo-step').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: k === 'behalf' || k === 'pan' ? 'center' : 'start' });
    target[k]()?.focus({ preventScroll: true });
    return;
  }
  if (small.matches) openCart(true, false);
  $('moStatus').textContent = `Thank you. Your offering for ${$('behalf').value.trim()} (${rupees(total())}) is ready, but online payments are not connected yet. Nothing has been charged and your details have not been stored.`;
  $('moStatus').hidden = false;
  $('moStatus').scrollIntoView({ block: 'nearest' });
});

// ----- The planner: offerings down the side, days across, tap the times -----
const PROCEED = 'Proceed to occasion or prayer';
const planner = (() => {
  const phone = matchMedia('(max-width: 768px)');
  // the kinds of "when": the name on the button, then for occasions the dropdown's label and prompt
  const KINDS = {
    range: ['Date/range'], week: ['Week'], month: ['Month'], year: ['Year'],
    family: ['Family occasion', 'Which occasion', 'Choose the occasion.'],
    festival: ['Festival', 'Which festival', 'Choose the festival.'],
    lunar: ['Special days', 'Which day', 'Choose the day.'],
  };
  const DATES = ['range', 'week', 'month', 'year'];
  const OCCASIONS = { family: Object.entries(FAMILY), lunar: LUNAR.map(x => [x, x]) };
  const S = { start: +today, day: +today, offers: new Set(), kind: 'range', when: 'range', time: '', from: 0, to: 0, who: '', picked: new Set(), repeat: false, every: '', times: 0, tithi: null, many: false, chosen: false };   // many: in the sentence, a range still waiting for its last day
  let aside = '';   // what a spoken request asked for that couldn't be used
  let saved = '';   // the name a day was just saved under, said once beside Add
  const el = document.createElement('section');
  el.className = 'mo-step'; el.id = 'planner'; el.setAttribute('aria-labelledby', 'wpTitle');
  const SLOT_ICON = { morning: 'sun', evening: 'moon' };
  el.innerHTML = `<h2 class="visually-hidden" id="wpTitle">Choose offerings, dates and times</h2>
    <div class="wp-card">
      <div class="wp-fill" role="group" aria-label="Choose offerings and dates">
        <div class="wp-top"><p class="wp-label" id="wpOffersLabel">Choose your offerings</p><span class="wp-links"><button type="button" class="mb-link" id="wpClear" aria-label="Clear the offerings, dates and time chosen here">Clear</button><button type="button" class="mb-link" id="snToggle">As a sentence</button></span></div>
        <div class="sn" id="snBox" hidden><div class="sn-text" id="snText" role="group" aria-label="Your offering, as a sentence"></div><div class="sn-foot" id="snFoot"></div></div>
        <div class="wp-offers" id="wpOffers" role="group" aria-labelledby="wpOffersLabel">${NAMES.map(k => `<button type="button" class="wp-offer" data-offer="${k}" aria-pressed="false">${icon(k, 18)}${nameOf(k)}</button>`).join('')}</div>
        <p class="wp-label" id="wpKindLabel">Choose dates or an occasion</p>
        <div class="wp-when">
        <div class="wp-kinds" role="group" aria-labelledby="wpKindLabel">${Object.keys(KINDS).map(k => `<button type="button" class="wp-kind${k === 'family' ? ' split' : ''}" data-kind="${k}" aria-pressed="false">${KINDS[k][0]}</button>`).join('')}</div>
        <div class="wp-row">
          <div class="field" id="wpWhenField"><label for="wpWhen" id="wpWhenLabel"></label><div class="input select"><select id="wpWhen"></select></div></div>
          <div class="field" id="wpWhoField"><label for="wpWho">Whose birthday</label><div class="input select"><select id="wpWho"></select></div></div>
          <div class="field" id="wpDatesField"><label for="wpDates">Date selection</label><div class="input select"><select id="wpDates" multiple data-empty="Choose dates"></select></div></div>
          <div class="field" id="wpFromField"><label for="wpFrom" id="wpFromLabel">From</label><div class="input"><input type="date" id="wpFrom" min="${toField(+today)}" max="${toField(+lastStart)}"></div></div>
          <div class="field" id="wpToField"><label for="wpTo">To</label><div class="input"><input type="date" id="wpTo" data-empty="Optional" min="${toField(+today)}" max="${toField(+lastStart)}"></div></div>
          <div class="field" id="wpTimeField"><label for="wpTime">Time</label><div class="input select"><select id="wpTime"><option value="">Choose time</option><option value="morning" data-icons="sun">Morning</option><option value="evening" data-icons="moon">Evening</option><option value="both" data-icons="sun moon">Both times</option></select></div></div>
          <button type="button" class="btn btn-primary wp-add" id="wpAdd"></button>
        </div>
        <div class="wp-repeat" id="wpRepeatBox" hidden>
          <label class="wp-switch"><input type="checkbox" role="switch" id="wpRepeat"><span>Recurring</span></label>
          <div class="wp-every" id="wpRepeatRow" hidden>
            <label for="wpEvery" id="wpEveryLabel">Every</label><div class="input select"><select id="wpEvery"></select></div>
            <label for="wpTimes" id="wpTimesLabel">for the next</label><div class="input select"><select id="wpTimes"></select></div>
          </div>
        </div>
        <div id="wpHint"></div>
        </div>
      </div>
      <div class="wp-done" id="wpDone" hidden>
        <h3 id="wpDoneTitle" tabindex="-1">${ic('check', 20)}Added</h3>
        <div id="wpDoneSays"></div>
        <div class="wp-done-acts"><button type="button" class="btn btn-secondary" id="wpNew">Make new offering</button><button type="submit" class="btn btn-secondary" id="wpGo"><span>${PROCEED}</span>${ic('chevron-right', 13)}</button></div>
      </div>
      <div class="wp-nav">
        <button type="button" class="mo-cal-month wp-fold" id="wpFold" aria-expanded="true" aria-controls="wpGrid"><span id="wpSee">See your selection on calendar</span><span id="wpTitle7"><span class="visually-hidden">Calendar, </span><span id="wpTitleDates" aria-live="polite"></span></span><span class="wp-fold-cta">${ic('calendar', 16)}${ic('chevron-down', 14)}</span></button>
        <div class="wp-jump"><label class="visually-hidden" for="wpJump">Show another week</label><div class="input"><input type="date" id="wpJump" data-empty="Go to date" min="${toField(+today)}" max="${toField(+lastDay)}"></div></div>
        <button class="mo-cal-nav" type="button" id="wpPrev" aria-label="Previous 7 days">${ic('chevron-left')}</button>
        <button class="mo-cal-nav" type="button" id="wpNext" aria-label="Next 7 days">${ic('chevron-right')}</button>
      </div>
      <div id="wpGrid"></div>
    </div>
    <p class="field-error" id="offering-error" hidden></p>`;
  $('stepWho').before(el);
  // the second step: an occasion or prayer for each date, then who it is for
  const next = document.createElement('button');
  next.type = 'submit'; next.className = 'btn btn-primary wp-proceed'; next.innerHTML = `<span>${PROCEED}</span>${ic('chevron-right', 13)}`;
  el.append(next);
  const pr = document.createElement('section');
  pr.className = 'mo-step'; pr.id = 'prayers'; pr.setAttribute('aria-labelledby', 'prTitle');
  pr.innerHTML = `<header class="mo-step-head"><div><h2 id="prTitle" tabindex="-1">Occasion or prayer</h2><p>Optional</p></div></header>
    <div id="prList"></div>`;
  el.after(pr);
  // the calendar folds away under its title; anything that points into it opens it again
  const fold = (shut) => {
    $('wpFold').setAttribute('aria-expanded', !shut); $('wpGrid').hidden = shut;
    $('wpSee').hidden = !shut; $('wpTitle7').hidden = shut;   // closed, it says what it is for; open, which week is on show
    [el.querySelector('.wp-jump'), $('wpPrev'), $('wpNext')].forEach(x => { x.hidden = shut; });
  };
  fold(true);   // closed to begin with
  // dates just added while the calendar is closed: its button pulses three times
  const glow = () => {
    const at = el.querySelector('.wp-fold-cta'); if (!$('wpGrid').hidden) return;
    at.classList.remove('glow'); void at.offsetWidth; at.classList.add('glow');
  };
  el.addEventListener('animationend', (e) => { if (e.animationName === 'wp-breathe') e.target.classList.remove('glow'); });
  $('wpFold').addEventListener('click', () => {
    const shut = !$('wpGrid').hidden; fold(shut); if (shut) return;
    // it opens on the selection: the dates chosen above, or else the first ones in the cart
    const booked = sorted(new Set(NAMES.flatMap(daysOf)));
    if (marked().length) follow(); else if (booked.length && !week().some(t => booked.includes(t))) moveTo(booked[0]);
    render(); $('wpFold').focus({ preventScroll: true });
  });
  // each addition keeps its own occasions. notes: day → its occasion or prayer; same: null until chosen; most: how many dates are listed
  const prayers = new Map(), prayersOf = (id) => { if (!prayers.has(id)) prayers.set(id, { notes: new Map(), same: null, all: '', most: 14 }); return prayers.get(id); };
  let stage = 0;
  const safe = (x) => x.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const field = (id, label, value, data = '') => `<div class="field"><label class="visually-hidden" for="${id}">${label}</label><div class="input area"><textarea id="${id}" ${data} rows="1" placeholder="A birthday, in memory of someone, or a prayer">${safe(value)}</textarea></div></div>`;
  // one card for each addition, as in the cart, in the order their dates come. Each folds under its name: folded, it still has its tick box and field, and opening it lists the dates
  const dated = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
  const renderPrayers = () => {
    $('prList').innerHTML = additions().sort((a, b) => a.days[0] - b.days[0]).map(({ id, k, label, groups, days }) => {
      const p = prayersOf(id), { notes, most } = p, name = nameOf(k), many = days.length > 1;
      if (!many) { if (p.same && p.all && !notes.get(days[0])) notes.set(days[0], p.all); p.same = null; }
      // one for every date to begin with, unless its dates already have different occasions
      const own = new Set(days.map(t => notes.get(t) || '')), one = many && (p.same ?? own.size < 2);
      if (one && p.same === null) p.all = [...own][0];
      const times = (t) => groups.find(g => g.days.includes(t)).slots.map(slotName).join(', ');
      const rows = days.slice(0, most).map(t => `<div class="pr-row"><div class="pr-day"><h4>${longDate(new Date(t))}${SPECIAL.has(t) ? `<small>${SPECIAL.get(t)}</small>` : ''}</h4><p>${times(t)}</p></div>${one || !many ? '' : field(`pr-${id}-${t}`, `Occasion or prayer for ${name}, ${longDate(new Date(t))}`, notes.get(t) || '', `data-add="${id}" data-t="${t}"`)}</div>`).join('');
      const open = p.open ?? (many && !one), title = `${icon(k, 20)}${name}`;   // opens by itself only when its dates differ
      const same = many ? `<label class="check pr-same"><input type="checkbox" id="pr-${id}-same" data-same="${id}"${one ? ' checked' : ''}><span>Use the same for every date<span class="visually-hidden"> of ${name}</span></span></label>` : '';
      const said = one || !many ? '' : [...new Set(days.map(t => (notes.get(t) || '').trim()).filter(Boolean))].join(', ');   // shown while it is folded, when each date has its own
      const whole = one ? field(`pr-${id}-all`, `Occasion or prayer for every date of ${name}`, p.all, `data-add="${id}"`) : many ? '' : field(`pr-${id}-${days[0]}`, `Occasion or prayer for ${name}, ${longDate(new Date(days[0]))}`, notes.get(days[0]) || '', `data-add="${id}" data-t="${days[0]}"`);
      const head = `<header class="pr-top${many ? ' has-same' : ''}"><h3 class="pr-fold" id="pr-${id}-title"><button type="button" id="pr-${id}-fold" data-fold="${id}" aria-expanded="${open}" aria-controls="pr-${id}-body"><span class="pr-name">${title}</span><span class="pr-sum">${[label, many ? plural(days.length, 'date') : '', `${many ? dated(days[0]).replace(new RegExp(` ${new Date(days[days.length - 1]).getFullYear()}$`), '') + ' – ' : ''}${dated(days[days.length - 1])}`].filter(Boolean).map((x, n, a) => `<span>${x}${n < a.length - 1 ? ' ·' : ''}</span>`).join(' ')}</span>${!open && said.trim() ? `<span class="pr-said">${safe(said)}</span>` : ''}${ic('chevron-down', 18)}</button></h3>${same}</header>`;
      return `<section class="wp-card pr-card" aria-labelledby="pr-${id}-title">
        ${head}
        ${whole ? `<div class="pr-all">${whole}</div>` : ''}
        <div id="pr-${id}-body"${open ? '' : ' hidden'}><div class="pr-list${whole ? ' same' : ''}">${rows}${days.length > most ? `<div class="pr-more"><span>Showing ${most} of ${days.length} dates</span><button type="button" class="mb-link" id="pr-${id}-more" data-list="${id}">Show ${Math.min(30, days.length - most)} more</button></div>` : ''}</div></div>
      </section>`;
    }).join('');
  };
  const setStage = (to, push = true) => {
    stage = to; render();
    if (push) history.pushState({ stage }, '');
    openCart(false, false);
    scrollTo({ top: 0, behavior: 'instant' });
    if (stage) $('prTitle').focus({ preventScroll: true });
  };
  pr.addEventListener('input', (e) => { const d = e.target.dataset; if (!d.add) return; const p = prayersOf(d.add); if (d.t) { p.notes.set(+d.t, e.target.value); p.same = false; } else { p.all = e.target.value; p.same = true; } });
  pr.addEventListener('change', (e) => {
    const id = e.target.dataset.same; if (!id) return;
    const p = prayersOf(id); p.same = e.target.checked; if (!p.same) p.open = true;   // each date now needs its own, so they are shown
   
    if (p.same) p.all = p.all || additions().find(a => a.id === id).days.map(t => p.notes.get(t)).find(Boolean) || '';   // each date's own words are kept, in case this is switched off again
    render(); $(e.target.id).focus({ preventScroll: true });
  });
  pr.addEventListener('click', (e) => { const b = e.target.closest('[data-fold]'); if (!b) return; prayersOf(b.dataset.fold).open = b.getAttribute('aria-expanded') !== 'true'; render(); $(b.id).focus({ preventScroll: true }); });
  pr.addEventListener('click', (e) => { const id = e.target.dataset.list; if (!id) return; prayersOf(id).most += 30; render(); $(e.target.id)?.focus({ preventScroll: true }); });
  // the breadcrumb carries this step: "Make an offering" and the back arrow return to the dates
  const crumbs = document.querySelector('nav.crumbs');
  const stepCrumb = () => {
    const back = crumbs.querySelector('.crumb-back'), at = crumbs.querySelector('[data-step]');
    if (!!stage === !!at) return;
    crumbs.classList.toggle('at-step', !!stage);
    if (stage) {
      if (back) { back.dataset.href = back.getAttribute('href'); back.setAttribute('href', '#dates'); back.setAttribute('aria-label', 'Back to dates'); }
      const page = crumbs.querySelector('[aria-current]');
      page.outerHTML = `<a href="#dates" data-step>${page.textContent}</a><span class="sep" aria-hidden="true">/</span><span aria-current="step">Occasion or prayer</span>`;
    } else {
      if (back) { back.setAttribute('href', back.dataset.href); back.setAttribute('aria-label', 'Back'); }
      at.nextElementSibling.remove(); at.nextElementSibling.remove(); at.outerHTML = `<span aria-current="page">${at.textContent}</span>`;
    }
  };
  document.addEventListener('click', (e) => { if (!e.target.closest?.('a[href="#dates"]')) return; e.preventDefault(); e.stopPropagation(); setStage(0); }, true);   // the page's own breadcrumb and its copy in the header
  history.replaceState({ stage: 0 }, '');
  addEventListener('popstate', (e) => { if (e.state && 'stage' in e.state) setStage(chosen().length ? e.state.stage : 0, false); });

  const week = () => Array.from({ length: 7 }, (_, i) => +dayAfter(new Date(S.start), i)).filter(inWindow);
  const has = (k, t, s) => !!grid[k].get(t)?.has(s);
  const put = (k, t, s, id) => { const set = grid[k].get(t) || new Map(); if (id) set.set(s, id); else set.delete(s); if (set.size) grid[k].set(t, set); else grid[k].delete(t); };
  const moveTo = (t) => { S.start = t; S.day = t; };
  // what is chosen above, shown in the calendar before it is added: its days, and the times "Add" would book
  const marked = () => { const d = fillDays(); return d.length ? d : S.from ? [S.from] : []; };
  // once offerings are picked above, only their rows can be used; with none picked, all can
  const idle = (k) => S.offers.size > 0 && !S.offers.has(k);
  let on = new Set(), will = new Set();
  // bring the chosen days into view, unless they all are already
  const follow = () => { const d = marked(), w = week(); if (!d.length) return; if (d.every(t => w.includes(t))) S.day = d[0]; else moveTo(d[0]); };
  const nextHeld = (k, t) => { let d = dayAfter(new Date(t)); while (inWindow(+d) && !held(+d, k)) d = dayAfter(d); return inWindow(+d) ? +d : 0; };
  const slotBtn = (k, t, s, words) => `<button type="button"${idle(k) ? ' disabled' : ''} class="wp-slot${will.has(`${k}|${t}|${s[0]}`) ? ' will' : ''}" data-slot="${k}|${t}|${s[0]}" aria-pressed="${has(k, t, s[0])}" aria-label="${nameOf(k)}, ${longDate(new Date(t))}, ${slotName(s).replace(/^[ME]/, c => c.toLowerCase())}${will.has(`${k}|${t}|${s[0]}`) ? ', shortlisted' : ''}"${words ? '' : ` title="${slotName(s)}"`}>${SLOT_ICON[s[0]] ? ic(SLOT_ICON[s[0]], 18) : words ? '' : `<span class="wp-at">${s[2]}</span>`}${((state) => words ? `<span>${slotName(s)}${state}</span>` : state)(has(k, t, s[0]) ? '<small>Selected</small>' : will.has(`${k}|${t}|${s[0]}`) ? '<small>Shortlisted</small>' : '')}</button>`;
  const thumb = (k) => `<img src="assets/${OFFERINGS[k].img}" alt="" width="48" height="48">`;

  // ----- the quick add: what it would add, before it adds it -----
  const two = () => S.when === 'range' || LONG.includes(S.when);
  // the last day of a week, month or year from its start date: a month from 24 Dec ends on 23 Jan
  const PERIOD = ['week', 'month', 'year'];
  const endOf = (t) => {
    const d = new Date(t); if (S.kind === 'week') return +dayAfter(d, 6);
    const n = S.kind === 'month' ? 1 : 12, same = new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
    return same.getDate() === d.getDate() ? +dayAfter(same, -1) : +new Date(d.getFullYear(), d.getMonth() + n + 1, 0);
  };
  const lunarDays = () => [...SPECIAL].filter(([t, kind]) => kind === S.when && t <= +lastStart).map(([t]) => t);
  // a date or range can come round again every week, month or year; `most` is a placeholder limit until the Ashram sets one
  const EVERY = { week: { fits: 7, most: 52 }, month: { fits: 28, most: 12 }, year: { fits: 365, most: 5 } };
  // what is chosen, before any repeats
  const rangeDays = () => LUNAR.includes(S.when) ? sorted(S.picked) : !S.from || (S.many && !S.to) || (LONG.includes(S.when) && !S.to) ? [] : span(S.from, two() && S.to ? S.to : S.from);
  // festivals and special days move with the moon, or the sun, so they recur by the year, on that year's own dates
  // the devotee's own saved days, listed as Personal under Special days: 'my-' and the day's id
  const account = window.sbaAccount, myDays = () => account?.days() || [];
  const mine = () => S.when.startsWith('my-') ? myDays().find(d => `my-${d.id}` === S.when) : null;
  const tithiFrom = (t) => ({ ...t, dates: tithiDays(t, +today, lastDay) });
  const nextMine = (d) => d.tithi ? tithiFrom(d.tithi).dates[0] : nextBirthday(d.date);
  const lunarOptions = () => {
    const own = myDays().map(d => [d, nextMine(d)]).sort((a, b) => a[1] - b[1]), moon = LUNAR.map(x => `<option value="${x}">${x}</option>`).join('');
    return own.length ? `<optgroup label="Personal">${own.map(([d, t]) => `<option value="my-${safe(d.id)}" data-note="${dayMonth(t)}">${safe(d.name)}</option>`).join('')}</optgroup><optgroup label="Lunar days">${moon}</optgroup>` : moon;
  };
  // a date brought over from the Tithi calculator, until another is chosen: { name, dates: this and later years' }
  const tithi = () => S.tithi && (S.when === 'range' || mine()) && S.from === S.tithi.dates[0] && (!S.to || S.to === S.from) ? S.tithi : null;
  const moves = () => LUNAR.includes(S.when) || !!FESTIVALS[S.when] || !!tithi();
  const limit = (u) => tithi() ? Math.min(EVERY.year.most, S.tithi.dates.length - 1) : FESTIVALS[S.when] ? (festivalDates(S.when) ? festivalYears(S.when).length - 1 : 0) : EVERY[u].most;
  const units = () => { const n = PERIOD.includes(S.kind) ? 0 : rangeDays().length; return !n ? [] : moves() ? (limit('year') > 0 ? ['year'] : []) : Object.keys(EVERY).filter(u => n <= EVERY[u].fits); };   // never so often that it would overlap itself
  const repeating = () => S.repeat && units().length > 0;
  // "every" in the words of the date itself: Thursday of the week, 24th of the month, Year; a range gives its first and last day
  const everyName = (u) => {
    const d = rangeDays(), a = new Date(d[0]), b = new Date(d[d.length - 1]), one = d.length === 1;
    const nth = (n) => `${n}${n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`, day = (x, weekday) => x.toLocaleDateString('en-IN', { weekday });
    return u === 'week' ? (one ? `${day(a, 'long')} of the week` : `${day(a, 'short')} – ${day(b, 'short')}`) : u === 'month' ? (one ? `${nth(a.getDate())} of the month` : `${nth(a.getDate())} – ${nth(b.getDate())}`) : 'Year';
  };
  const later = (t, i) => {   // the same date i weeks, months or years on; the 31st falls on the last day of a shorter month
    const d = new Date(t); if (S.every === 'week') return +dayAfter(d, 7 * i);
    const n = d.getMonth() + i * (S.every === 'year' ? 12 : 1), end = new Date(d.getFullYear(), n + 1, 0);
    return +new Date(end.getFullYear(), end.getMonth(), Math.min(S.every === 'year' && leapBorn() ? 29 : d.getDate(), end.getDate()));
  };
  // someone born on 29 February: the 28th in other years, the 29th again in leap years
  const leapBorn = () => { const dob = S.when === 'birthday' ? acct?.profile.dob : S.when === 'dependent' ? person()?.dob : mine()?.date; return !!dob?.endsWith('-02-29') && S.from === nextBirthday(dob); };
  const repeatDays = () => {
    const base = rangeDays(), n = base.length, years = Array.from({ length: S.times }, (_, i) => i + 1);
    if (tithi()) return S.tithi.dates.slice(0, S.times + 1);
    if (LUNAR.includes(S.when)) return sorted(new Set([...base, ...years.flatMap(i => base.map(t => specialAgain(t, i)).filter(Boolean))]));
    if (FESTIVALS[S.when]) {   // the whole festival each year; if its dates were changed by hand, the same part of it
      const [first, ...rest] = festivalYears(S.when), whole = S.from === first.from && base[n - 1] === first.to, off = Math.round((S.from - first.from) / 86400000);
      return [...base, ...rest.slice(0, S.times).flatMap(d => { const a = dayAfter(new Date(d.from), off); return whole ? span(d.from, d.to) : span(+a, +dayAfter(a, n - 1)); })];
    }
    return Array.from({ length: S.times + 1 }, (_, i) => later(S.from, i)).flatMap(t => span(t, +dayAfter(new Date(t), n - 1)));
  };
  const fillDays = () => PERIOD.includes(S.kind) ? (S.from ? span(S.from, endOf(S.from)) : []) : repeating() && S.times ? repeatDays() : rangeDays();
  const fillSlots = (k) => { const all = OFFERINGS[k].slots, hit = all.filter(s => S.time === 'both' || s[0] === S.time); return hit.length ? hit : all; };
  const fillList = () => !S.time || (repeating() && !S.times) ? [] : [...S.offers].flatMap(k => fillDays().filter(t => held(t, k)).flatMap(t => fillSlots(k).filter(s => !has(k, t, s[0])).map(s => [k, t, s[0]])));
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
    const t = mine() ? nextMine(mine()) : S.when === 'birthday' ? nextBirthday(acct?.profile.dob) : S.when === 'dependent' ? nextBirthday(person()?.dob) : 0;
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
  // ----- the same choices written as a sentence: the form's own controls move into it, so both work alike -----
  let sn = false;
  const KIND_SAY = { day: 'on a day of my choice', several: 'over several days', week: 'for one week', month: 'for one month', year: 'for one year', family: 'for a family occasion', festival: 'for a festival', lunar: 'on a special day' };
  // once chosen, only the joining word stays ("on 17 June", "for Diwali"); pressing it opens the list again
  const KIND_JOIN = { day: 'on', several: 'from', family: 'for', festival: 'for', lunar: 'for' };
  const TIME_SAY = { morning: 'in the morning', evening: 'in the evening', both: 'in the morning and evening' };
  // the sentence's parts in order: the control each holds, and where it lives in the form (the sentence's own have no home)
  const PARTS = [['offers', 'snOffers'], ['kind', 'snKind'], ['when', 'wpWhen', 'wpWhenField'], ['who', 'wpWho', 'wpWhoField'], ['dates', 'wpDates', 'wpDatesField'], ['from', 'wpFrom', 'wpFromField'], ['to', 'wpTo', 'wpToField'], ['note'], ['time', 'wpTime', 'wpTimeField'], ['every', 'snEvery'], ['times', 'snTimes']];
  const own = (id, label, inner = '', more = '') => `<div class="field"><label for="${id}">${label}</label><div class="input select"><select id="${id}"${more}>${inner}</select></div></div>`;
  const OWN = { offers: own('snOffers', 'Offerings', NAMES.map(k => `<option value="${k}">${nameOf(k)}</option>`).join(''), ' multiple'), every: own('snEvery', 'How often'), times: own('snTimes', 'How many times'),
    kind: own('snKind', 'When', [['day', 'several', 'week', 'month', 'year'], ['family', 'festival', 'lunar']].map((g, i) => `<optgroup label="${i ? 'Occasions' : 'Dates'}">${g.map(k => `<option value="${k}">${KIND_SAY[k][0].toUpperCase()}${KIND_SAY[k].slice(1)}</option>`).join('')}</optgroup>`).join(''), ' data-columns') };
  $('snText').innerHTML = `<button type="button" class="sn-mic" id="snMic" aria-haspopup="dialog" aria-label="Say your offering" title="Say your offering">${ic('mic', 20)}</button><span>I would like to offer</span>${PARTS.map(([p]) => `<span data-part="${p}"> <span class="sn-pre"></span><span class="sn-hold">${OWN[p] || ''}<span class="sn-post"></span></span></span>`).join('')}`;
  const part = (p) => $('snText').querySelector(`[data-part="${p}"]`);
  const homes = new Map();   // a borrowed field → the mark it goes back to
  const setSentence = (on) => {
    if (on === sn) return; sn = on;
    if (!on) PARTS.forEach(([p]) => part(p).querySelector('.sn-hold').append(part(p).querySelector('.sn-post')));
    PARTS.forEach(([p, , home]) => { if (!home) return; const f = $(home); if (on) { const m = document.createComment(home); homes.set(home, m); f.replaceWith(m); part(p).querySelector('.sn-hold').prepend(f); } else homes.get(home).replaceWith(f); });
    S.many = on && S.when === 'range' && !!S.to;
    $('snBox').hidden = !on; [$('wpOffersLabel'), $('wpOffers'), $('wpKindLabel'), el.querySelector('.wp-when')].forEach(x => { x.hidden = on; });
    $('snToggle').textContent = on ? 'As a form' : 'As a sentence';
    if (on) $('snFoot').append($('wpAdd'), $('wpHint')); else { el.querySelector('.wp-when').append($('wpHint')); placeAdd(); }
    PARTS.forEach(([, id]) => id && $(id).repaint?.());
  };
  // the dates each chosen offering is available on, within the days chosen: "10 Abhishekam dates available"
  const openDays = (k, days) => days.filter(t => held(t, k));
  const partly = (days) => [...S.offers].some(k => openDays(k, days).length < days.length);
  const available = (days, span = '') => {
    const each = NAMES.filter(k => S.offers.has(k)).map(k => [k, openDays(k, days)]), only = each.length === 1 && partly(days) && each[0][1].length <= 20 ? each[0][1] : [];   // a longer list is easier to read on the calendar
    if (!each.some(([, d]) => d.length)) return '';
    return `<b>${andList(each.map(([k, d]) => d.length ? plural(d.length, `${nameOf(k)} date`) : `no ${nameOf(k)} dates`))} available${span}.</b>${only.length ? ` ${daysLine(only, 20)}.` : ''}`;
  };
  const quietHint = ({ days, list, nothing, ready, single }) => {
    const says = [safe(aside), !days.length && FAMILY[S.when] ? familyHint() : '', repeating() && S.times && moves() ? (FESTIVALS[S.when] ? 'Later years use the festival’s own dates.' : tithi() ? 'Later years use the same tithi.' : 'Later years use the same days of the lunar calendar.') : '',
      saved ? `Saved as ${safe(saved)} in My special days.` : ready && !list.length ? nothing : [days.length > 1 && S.offers.size && partly(days) ? available(days) : list.length ? someOnly(days) : '', ready && single.length ? onceSays(single) : ''].filter(Boolean).join(' ')].filter(Boolean);
    return says.length ? `<p class="field-hint">${says.join(' ')}</p>` : '';
  };
  const renderSentence = (days) => {
    const full = (t) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
    const set = (id, ask, sayAs = '') => { const x = $(id); x.dataset.ask = ask; x.dataset.say = sayAs; x.repaint?.(); };
    const options = (id, html, value) => { const x = $(id); if (x.dataset.made !== html) { x.dataset.made = html; x.innerHTML = html; } x.value = value; };
    [...$('snOffers').options].forEach(o => { o.selected = S.offers.has(o.value); });
    set('snOffers', 'which offering?', andList(NAMES.filter(k => S.offers.has(k)).map(nameOf)));
    const kind = S.kind === 'range' ? (S.many ? 'several' : 'day') : S.kind;
    const asked = S.chosen || kind !== 'day' || !!S.from;   // false until they say when
    $('snKind').value = asked ? kind : ''; set('snKind', 'when?', KIND_JOIN[kind] || KIND_SAY[kind]); part('kind').classList.toggle('sn-join', asked && kind in KIND_JOIN);
    set('wpWhen', { family: 'which occasion?', festival: 'which festival?' }[S.kind] || 'which day?', { birthday: 'my birthday', anniversary: 'my marriage anniversary', dependent: family.length ? 'the birthday of' : 'a dependant’s birthday' }[S.when] || '');
    set('wpWho', 'whom?', person()?.name || '');
    set('wpDates', 'which dates?', S.picked.size && S.picked.size < 4 ? daysLine(sorted(S.picked)) : '');
    const period = PERIOD.includes(S.kind), several = two() && (S.when !== 'range' || S.many);
    set('wpFrom', 'which date?'); set('wpTo', 'which date?'); set('wpTime', 'what time?', TIME_SAY[S.time]);
    const can = units();
    options('snEvery', `<option value="once">Just this once</option>${can.map(u => `<option value="${u}">Every ${u === 'year' ? 'year' : everyName(u)}</option>`).join('')}`, repeating() ? S.every : 'once');
    set('snEvery', '', repeating() ? `every ${S.every === 'year' ? 'year' : everyName(S.every)}` : 'just this once');
    if (can.length) options('snTimes', `<option value="">Choose</option>${Array.from({ length: limit(S.every) }, (_, i) => `<option value="${i + 1}">${plural(i + 1, S.every)}</option>`).join('')}`, S.times || '');
    set('snTimes', `how many ${S.every}s?`);
    // each part in turn: the mark before it, then its joining word; false leaves it out until it is needed
    const note = period && S.from ? ['', `to ${full(endOf(S.from))}`] : tithi() ? [',', tithi().name] : false;
    const text = { offers: ['', ''], kind: ['', ''], when: !DATES.includes(S.kind) && ['', ''], who: !$('wpWhoField').hidden && ['', ''], dates: LUNAR.includes(S.when) && [',', 'on'],
      from: asked && !$('wpFromField').hidden && (S.kind === 'range' ? ['', ''] : period ? ['', 'from'] : [',', several ? 'from' : 'on']), to: several && ['', 'to'], note,
      time: S.time !== 'once' && (S.time || days.length > 0) && [',', ''], every: S.time && can.length > 0 && [',', ''], times: repeating() && S.time && ['', 'for the next'] };
    let before = null, last = '';
    PARTS.forEach(([p, id]) => {
      const x = part(p), t = text[p]; x.hidden = !t; if (!t) return;
      if (before) before.textContent = last && !$(last).value ? '' : t[0];   // no comma straight after a question
      x.querySelector('.sn-pre').textContent = t[1] ? `${t[1]}${p === 'note' ? '' : ' '}` : ''; before = x.querySelector('.sn-post'); last = id;
      const b = x.querySelector('.pk-btn'); if (b && before.parentElement !== b) b.append(before);   // inside the button, so it stays with the last word when that wraps
    });
    before.textContent = last && !$(last).value ? '' : '.';   // a question still to answer ends the line itself
  };
  // one answer leads to the next: the first part after this one still waiting opens
  const advance = (id) => {
    if (id !== 'snKind' && !$(id).value) return;
    const at = PARTS.findIndex(([, x]) => x === id), to = PARTS.slice(at + 1).find(([p, x]) => x && !part(p).hidden && !$(x).value);
    if (to) { $(to[1]).focus({ preventScroll: true }); document.activeElement.click(); }
  };
  // ----- only what can be booked is open: the days, times, festivals and special days of the offerings chosen -----
  const DAILY = NAMES.filter(k => Array.from({ length: 28 }, (_, i) => +dayAfter(today, i)).every(t => performed(t, k)));
  const isOpen = (t) => [...S.offers].every(k => held(t, k));   // every offering chosen is available that day
  const nextOpen = (t) => { let d = dayAfter(new Date(t)); while (inWindow(+d) && !isOpen(+d)) d = dayAfter(d); return inWindow(+d) ? +d : 0; };
  const nextSays = (t) => { const n = nextOpen(t); return !n ? '' : S.offers.size > 1 ? ` ${S.offers.size === 2 ? 'Both' : `All ${['three', 'four'][S.offers.size - 3]}`} are next available on ${longDate(new Date(n))}.` : ` The next is ${longDate(new Date(n))}.`; };
  // one day chosen, and only some of the offerings are available on it
  const someOnly = (days) => {
    const on = days.length === 1 ? NAMES.filter(k => S.offers.has(k) && held(days[0], k)) : [];
    return !on.length || on.length === S.offers.size ? '' : `${[...S.offers].map(k => whyNot(days[0], k)).filter(Boolean).join(' ')} Only ${andList(on.map(nameOf))} will be added.${nextSays(days[0])}`;
  };
  const onceSays = (ks) => ks.map(k => `${nameOf(k)} is held once a day, at ${OFFERINGS[k].slots[0][2]}.`).join(' ');
  const fitChoices = () => {
    const names = andList([...S.offers].map(nameOf)), limited = [...S.offers].some(k => !DAILY.includes(k));
    ['wpFrom', 'wpTo'].forEach(id => { $(id).allow = isOpen; $(id).dataset.rule = !limited ? '' : S.offers.size > 1 ? `Open days have ${S.offers.size === 2 ? 'both' : `all ${['three', 'four'][S.offers.size - 3]}`} offerings.` : 'Crossed-out days aren’t available.';
      $(id).reason = (t) => t < +today ? 'This day has passed.' : id === 'wpTo' && S.from && t < S.from ? 'That is before your first day.' : t > +lastStart ? `Bookings are open until ${longDate(lastStart)}.` : [...S.offers].map(k => whyNot(t, k)).filter(Boolean).join(' '); });
    $('wpJump').reason = (t) => t < +today ? 'This day has passed.' : '';
    // time: nothing to choose when every offering chosen is held once a day
    if (S.offers.size && [...S.offers].every(onceADay)) { if (['evening', 'both'].includes(S.time)) aside = `${aside} ${onceSays([...S.offers])}`.trim(); S.time = 'once'; }
    else if (S.time === 'once') S.time = '';
    $('wpTimeField').hidden = S.time === 'once';
    if (S.kind !== 'festival' && S.kind !== 'lunar') return;
    [...$('wpWhen').options].forEach(o => {
      if (!o.value) return;
      const f = FESTIVALS[o.value] && festivalDates(o.value), own = myDays().find(d => `my-${d.id}` === o.value);
      const on = f ? span(f.from, f.to) : own ? [nextMine(own)] : LUNAR.includes(o.value) ? [...SPECIAL].filter(([t, x]) => x === o.value && t >= +today && t <= +lastStart).map(([t]) => t) : [];
      o.dataset.plain ??= o.dataset.note || '';
      o.disabled = on.length > 0 && !on.some(isOpen); const note = o.disabled ? 'Not available' : o.dataset.plain;
      if (o.disabled) o.dataset.why = on.length === 1 ? `${longDate(new Date(on[0]))}: ${[...S.offers].map(k => whyNot(on[0], k)).filter(Boolean).join(' ')}` : `${names} ${S.offers.size > 1 ? 'aren’t available together' : 'isn’t available'} on any of these days.`; else delete o.dataset.why;
      if (note) o.dataset.note = note; else delete o.dataset.note;
    });
  };
  const renderFill = () => {
    el.querySelectorAll('[data-offer]').forEach(b => b.setAttribute('aria-pressed', S.offers.has(b.dataset.offer)));
    el.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === S.kind));
    $('wpClear').hidden = !S.offers.size && S.kind === 'range' && !S.chosen && !S.many && !S.from && !S.to;   // nothing chosen, nothing to clear
    $('wpWhenField').hidden = DATES.includes(S.kind);
    if (!DATES.includes(S.kind) && $('wpWhen').dataset.kind !== S.kind) {
      $('wpWhenLabel').textContent = KINDS[S.kind][1]; $('wpWhen').dataset.kind = S.kind;
      $('wpWhen').innerHTML = `<option value="">Choose</option>${S.kind === 'festival' ? festivalOptions() : S.kind === 'lunar' ? lunarOptions() : OCCASIONS[S.kind].map(([v, name]) => `<option value="${v}">${name}</option>`).join('')}`;
    }
    fitChoices();
    const pickWho = S.when === 'dependent' && family.length > 0;
    $('wpWhoField').hidden = !pickWho; el.querySelector('.wp-row').classList.toggle('has-who', pickWho);
    if (pickWho && !$('wpWho').options.length) $('wpWho').innerHTML = `<option value="">Choose</option>${family.map(d => `<option value="${safe(d.id)}">${safe(d.name)}${d.relation ? ` (${safe(d.relation)})` : ''}</option>`).join('')}`;
    if (pickWho) $('wpWho').value = S.who;
    $('wpWhen').value = DATES.includes(S.kind) ? '' : S.when; $('wpTime').value = S.time;
    $('wpFrom').value = toField(S.from); $('wpTo').value = toField(S.to);
    $('wpTo').min = toField(S.from || +today); $('wpJump').dataset.view = toField(S.start);
    $('wpFromField').hidden = !S.when || LUNAR.includes(S.when); $('wpToField').hidden = !two();
    $('wpFromLabel').textContent = S.when === 'range' ? 'From' : LONG.includes(S.when) ? 'First day' : PERIOD.includes(S.kind) ? 'Start date' : 'Date';
    $('wpTime').disabled = !fillDays().length;
    const can = units();
    $('wpRepeatBox').hidden = !can.length; $('wpRepeat').checked = S.repeat; $('wpRepeatRow').hidden = !S.repeat;
    if (can.length) {
      if (!can.includes(S.every)) { S.every = FAMILY[S.when] || mine() ? 'year' : can[0]; S.times = 0; }   // a birthday or anniversary comes round once a year
      S.times = Math.min(S.times, limit(S.every));
      const only = can.length === 1; [$('wpEvery').closest('.input'), $('wpEveryLabel')].forEach(x => { x.hidden = only; });   // nothing to choose between
      $('wpTimesLabel').textContent = only ? 'Every year for the next' : 'for the next';
      const names = can.map(everyName).join('|');
      if ($('wpEvery').dataset.names !== names) { $('wpEvery').dataset.names = names; $('wpEvery').innerHTML = can.map(u => `<option value="${u}">${everyName(u)}</option>`).join(''); }
      const most = limit(S.every);
      if ($('wpTimes').dataset.unit !== S.every + most) { $('wpTimes').dataset.unit = S.every + most; $('wpTimes').innerHTML = `<option value="">Choose</option>${Array.from({ length: most }, (_, i) => `<option value="${i + 1}">${plural(i + 1, S.every)}</option>`).join('')}`; }
      $('wpEvery').value = S.every; $('wpTimes').value = S.times || '';
    }
    const lunar = LUNAR.includes(S.when), dates = $('wpDates');
    $('wpDatesField').hidden = !lunar;
    const listed = lunar ? lunarDays().filter(t => isOpen(t) || S.picked.has(t)) : [], key = S.when + listed.join();
    if (lunar && dates.dataset.kind !== key) {
      dates.dataset.kind = key;
      dates.innerHTML = listed.map(t => `<option value="${t}">${shortDate(new Date(t))} ${new Date(t).getFullYear()}</option>`).join('');
    }
    [...dates.options].forEach(o => { o.selected = S.picked.has(+o.value); }); dates.repaint?.();
    const list = fillList(), cost = list.reduce((n, [k]) => n + OFFERINGS[k].fee, 0), days = fillDays();
    // ready but nothing left to add: either it is all in the plan, or the offering isn't held on those days
    const ready = S.offers.size && days.length && S.time && !(repeating() && !S.times), someHeld = [...S.offers].some(k => days.some(t => held(t, k)));
    const nothing = someHeld ? `${days.length > 1 ? 'These dates are' : 'This date is'} already in your plan.` : `${days.length === 1 ? [...S.offers].map(k => whyNot(days[0], k)).join(' ') : `${andList([...S.offers].map(nameOf))} ${S.offers.size > 1 ? 'aren’t' : 'isn’t'} available on these dates.`}${days.length === 1 ? nextSays(days[0]) : ''}`;
    $('wpAdd').innerHTML = list.length ? `Add ${list.length} · ${rupees(cost)}` : ready && someHeld ? `${ic('check', 15)}Added` : 'Add';
    block($('wpAdd'), list.length ? '' : !S.offers.size ? 'Choose an offering first.' : !days.length ? (LUNAR.includes(S.when) || DATES.includes(S.kind) || S.when ? 'Choose your dates first.' : KINDS[S.kind][2]) : !S.time ? 'Choose a time first.' : repeating() && !S.times ? `Choose how many ${S.every}s it recurs for first.` : `${nothing} Change the ${someHeld ? `offering${S.time === 'once' ? ' or dates' : ', dates or time'} to add more` : 'dates or the offering'}.`);
    const proceed = stage || chosen().length ? '' : list.length ? 'Your dates aren’t in the plan yet. Choose Add first.' : S.time === 'once' ? 'Choose a date first.' : 'Choose a date and time first.';
    [next, document.querySelector('.mo-pay')].forEach(b => block(b, proceed));
    const single = [...S.offers].filter(k => ['evening', 'both'].includes(S.time) && onceADay(k));
    $('wpHint').innerHTML = (FESTIVALS[S.when] && !festivalDates(S.when) ? `<div class="mb-tbc"><span class="mb-tag">Placeholder</span><p>${FESTIVALS[S.when]} dates are to be confirmed by the Ashram. Until then, enter them yourself.</p></div>` : '')
      + (sn ? quietHint({ days, list, nothing, ready, single }) : `<p class="field-hint">${!S.when ? KINDS[S.kind][2] : !days.length ? (S.when === 'range' ? 'Choose a date, or the first and last day of a range.' : two() ? 'Choose the first and last day.' : LUNAR.includes(S.when) ? `<b>${listed.length} ${S.when} days in the next 12 months.</b> Choose your dates.` : PERIOD.includes(S.kind) ? `Choose the day your ${S.kind} starts.` : familyHint() || 'Choose the date.')
        : [days.length > 1 && [...S.offers].some(k => openDays(k, days).length) && (!LUNAR.includes(S.when) || partly(days)) ? available(days, `, ${dayMonth(days[0])} to ${dayMonth(days[days.length - 1])}`) : `<b>${LUNAR.includes(S.when) && days.length > 1 ? `${days.length} ${S.when} days chosen` : days.length === 1 ? longDate(new Date(days[0])) : `${plural(days.length, 'day')}, ${dayMonth(days[0])} to ${dayMonth(days[days.length - 1])}`}.</b>`,
          tithi() ? `${tithi().name}.` : '', !moves() && rangeDays().length > 7 && repeating() ? `More than a week long, so ${units().length > 1 ? 'they can recur by month or year' : 'they can recur by year'}.` : '', S.time && repeating() && !S.times ? `Now choose how many ${S.every}s it recurs for.` : repeating() && S.times && moves() ? (tithi() ? 'Later years use the same tithi.' : FESTIVALS[S.when] ? 'Later years use the festival’s own dates.' : 'Later years use the same days of the lunar calendar.') : '',
          saved ? `Saved as ${safe(saved)} in My special days.` : !S.time ? 'Now choose a time.' : repeating() && !S.times ? '' : !S.offers.size ? 'Now choose one or more offerings above.' : !list.length ? nothing : someOnly(days) ? someOnly(days) : single.length ? onceSays(single) : '', safe(aside)].join(' ')}</p>`);
    if (sn) renderSentence(days);
  };
  // once added, the choices clear and this takes their place, until a new offering is begun
  let done = null;   // { ids: what was just added, note: how many of the days chosen it was available on }
  const reset = () => { S.offers.clear(); S.picked.clear(); S.chosen = false; S.kind = S.when = 'range'; S.time = S.who = ''; S.from = S.to = S.times = 0; S.repeat = S.many = false; S.every = ''; S.tithi = null; };
  const renderDone = () => {
    const mineNow = done ? additions().filter(a => done.ids.includes(a.id)) : [];
    if (!mineNow.length) done = null;   // all of it was removed again
    el.classList.toggle('added', !!done); el.querySelector('.wp-fill').hidden = !!done; $('wpDone').hidden = !done;
    if (done) $('wpDoneSays').innerHTML = `${mineNow.map(a => `<p><b>${nameOf(a.k)}</b> ${a.days.length > 7 ? plural(a.days.length, 'date') : daysLine(a.days)}</p>`).join('')}${done.note || saved ? `<p class="field-hint">${[done.note, saved && `Saved as ${safe(saved)} in My special days.`].filter(Boolean).join(' ')}</p>` : ''}`;
  };
  const add = () => {
    const list = fillList(); if (!list.length) return;
    // each press of Add stays its own line in the cart, one for each offering it books
    const again = repeating() ? `Recurring every ${S.every === 'year' ? 'year' : everyName(S.every)} for ${plural(S.times, S.every)}` : '';
    const label = safe({ range: tithi() ? [tithi().name, again.replace('R', 'r')].filter(Boolean).join(', ') : again, week: 'One week', month: 'One month', year: 'One year' }[S.kind] ?? ([LUNAR.includes(S.when) ? S.when : occasionName(), again.replace('R', 'r')].filter(Boolean).join(', '))), ids = {};
    list.forEach(([k, t, s]) => put(k, t, s, ids[k] ??= newAdd(k, label)));
    // a birthday or festival added here is already the occasion for those dates
    if (FAMILY[S.when] || FESTIVALS[S.when] || tithi() || mine()) { const name = mine()?.name || tithi()?.name || occasionName(); list.forEach(([k, t]) => prayersOf(ids[k]).notes.set(t, name)); }
    moveTo(Math.min(...list.map(x => x[1])));
    const days = fillDays();
    done = { ids: Object.values(ids), note: days.length > 1 && partly(days) ? `${andList(NAMES.filter(k => S.offers.has(k) && openDays(k, days).length < days.length).map(k => `${nameOf(k)} was available on ${openDays(k, days).length}`))} of the ${days.length} days you chose.` : '' };
    say(`Added ${plural(list.length, 'booking')}.`);
  };

  // ----- a single date just added can be named and kept in My special days -----
  const box = $('saveDay'), declined = new Set();
  let asking = null;
  const isoOf = (t) => toField(t).slice(5);
  const askSave = () => {   // true when the pop-up opens
    if (!box?.showModal || S.when !== 'range' || rangeDays().length !== 1) return false;
    const t = tithi(), at = S.from, key = t ? `${t.sign}|${t.n}` : isoOf(at);
    if (declined.has(key) || myDays().some(d => (d.tithi ? `${d.tithi.sign}|${d.tithi.n}` : d.date.slice(5)) === key)) return false;
    asking = { key, at, ids: done.ids, tithi: t && { n: t.n, sign: t.sign, name: t.name }, dates: t ? t.dates.map(toField) : [], added: repeating() && S.times ? repeatDays() : [at] };
    $('sdWhen').innerHTML = `<b>${longDate(new Date(at))}</b><span>${t ? `${safe(t.name)}. It comes round every year on this tithi.` : `It comes round every year on ${new Date(at).getDate()} ${MONTHS[new Date(at).getMonth()]}.`}</span>`;
    $('sdName').value = ''; nameError('');
    $('sdGuest').hidden = !!account.user;
    document.documentElement.classList.add('doc-open'); box.showModal(); $('sdName').focus();
    return true;
  };
  const nameError = (msg) => { $('sdName-error').textContent = msg; $('sdName-error').hidden = !msg; $('sdName').setAttribute('aria-invalid', !!msg); $('sdName').closest('.field').classList.toggle('invalid', !!msg); };
  const afterAdd = () => { render(); glow(); if (!done) return; if (phone.matches) goTo(el, $('wpDoneTitle')); else $('wpDoneTitle').focus({ preventScroll: true }); };
  if (box) {
    $('sdForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('sdName').value.trim(); if (!name) { nameError('Please enter a name.'); $('sdName').focus(); return; }
      account.saveDays([...myDays(), { id: `s${Date.now().toString(36)}`, name, date: toField(asking.at), tithi: asking.tithi, dates: asking.dates }]);
      asking.ids.forEach(id => asking.added.forEach(t => prayersOf(id).notes.set(t, name)));   // its name is the occasion too
      if ($('wpWhen').dataset.kind === 'lunar') $('wpWhen').dataset.kind = '';   // listed afresh, with the new day
      saved = name; box.close();
    });
    $('sdName').addEventListener('input', () => nameError(''));
    [$('sdSkip'), box.querySelector('.doc-close')].forEach(b => b.addEventListener('click', () => box.close()));
    box.addEventListener('close', () => {
      document.documentElement.classList.remove('doc-open');
      if (saved) say(`Saved as ${saved} in My special days.`); else declined.add(asking.key);   // not asked again for the same day
      afterAdd();
    });
  }

  // ----- the plan itself: a table on wide screens, a day at a time on phones -----
  const headCell = (t) => { const d = new Date(t); const wd = d.toLocaleDateString('en-IN', { weekday: 'short' }); return `<span>${t === +today && !phone.matches ? `Today<span class="visually-hidden">, ${wd}</span>` : wd}</span><b>${d.getDate()}</b>`; };
  // the arrows go to the next or previous dates of the selection (29 Dec this year, then 29 Dec next year); near ones, or none left that way, move a week.
  // the selection is what is being chosen above or, once that is added, what is in the cart
  const jump = (dir) => {
    const now = marked(), all = now.length ? now : S.offers.size ? [] : sorted(new Set(NAMES.flatMap(daysOf)));
    const plain = Math.max(+today, +dayAfter(new Date(S.start), 7 * dir));
    const to = dir > 0 ? all.find(t => t >= plain) : all.filter(t => t < S.start).pop();
    if (!to) return { to: plain };
    return (dir > 0 ? to < +dayAfter(new Date(plain), 7) : to >= plain) ? { to: plain } : { to, far: true };
  };
  const renderGrid = () => {
    on = new Set(marked()); will = new Set(fillList().map(x => x.join('|')));
    const days = week(), a = new Date(days[0]), b = new Date(days[days.length - 1]);
    $('wpTitleDates').textContent = a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${phone.matches ? MONTHS[b.getMonth()].slice(0, 3) : MONTHS[b.getMonth()]} ${b.getFullYear()}` : `${a.getDate()} ${MONTHS[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MONTHS[b.getMonth()].slice(0, 3)} ${b.getFullYear()}`;
    $('wpPrev').disabled = S.start <= +today; $('wpNext').disabled = +b >= +lastDay;
    [['wpPrev', -1, 'Previous'], ['wpNext', 1, 'Next']].forEach(([id, dir, word]) => { const j = jump(dir), says = j.far ? `${word} selected date, ${dated(j.to)}` : `${word} 7 days`; $(id).setAttribute('aria-label', says); $(id).title = says; });
    if (phone.matches) {
      const t = S.day, count = (d) => NAMES.reduce((n, k) => n + (grid[k].get(d)?.size || 0), 0);
      $('wpGrid').innerHTML = `<div class="wp-days" role="group" aria-label="Day">${days.map(d => { const n = count(d); return `<button type="button" class="wp-day${d === +today ? ' today' : ''}${on.has(d) ? ' on' : ''}" data-day="${d}" aria-pressed="${d === t}" aria-label="${longDate(new Date(d))}${n ? `, ${plural(n, 'booking')}` : ''}">${headCell(d)}<small>${n || ''}</small></button>`; }).join('')}</div>
        <p class="wp-daytitle">${t === +today ? "Today, " : ""}${longDate(new Date(t))}${SPECIAL.has(t) ? ` · ${SPECIAL.get(t)}` : ''}</p>
        <div class="wp-list">${NAMES.map(k => { const next = held(t, k) ? 0 : nextHeld(k, t); return `<div class="wp-line${idle(k) ? ' idle' : ''}" data-row="${k}"><div class="wp-who">${thumb(k)}<div><b>${icon(k, 17)}${nameOf(k)}</b><small>${rupees(OFFERINGS[k].fee)}</small></div></div>${held(t, k) ? `<div class="wp-slots">${OFFERINGS[k].slots.map(s => slotBtn(k, t, s, true)).join('')}</div>` : `<p>${whyNot(t, k)}${next && !idle(k) ? ` <button type="button" class="mb-link" data-goto="${next}">Next: ${shortDate(new Date(next))}</button>` : ''}</p>`}</div>`; }).join('')}</div>`;
      return;
    }
    $('wpGrid').innerHTML = `<table class="wp-table"><thead><tr><th scope="col"><span>Offering</span></th>${days.map(t => `<th scope="col" class="${t === +today ? 'today' : ''}${on.has(t) ? ' on' : ''}">${headCell(t)}${SPECIAL.has(t) ? `<small>${SPECIAL.get(t)}</small>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${NAMES.map(k => { const open = days.filter(t => held(t, k)); return `<tr data-row="${k}"${idle(k) ? ' class="idle"' : ''}><th scope="row"><div class="wp-who">${thumb(k)}<div><b>${icon(k, 17)}${nameOf(k)}</b><small>${rupees(OFFERINGS[k].fee)} · ${OFFERINGS[k].slots.map(s => s[2]).join(', ')}</small>${open.length || idle(k) ? '' : `<button type="button" class="mb-link" data-goto="${nextHeld(k, days[days.length - 1]) || ''}">Next: ${shortDate(new Date(nextHeld(k, days[days.length - 1])))}</button>`}</div></div></th>${days.map(t => `<td${on.has(t) ? ' class="on"' : ''}>${held(t, k) ? `<div class="wp-slots"${idle(k) ? ` data-why="Choose ${nameOf(k)} above to book it here."` : ''}>${OFFERINGS[k].slots.map(s => slotBtn(k, t, s)).join('')}</div>` : `<span class="wp-none" data-why="${whyNot(t, k)}"><span aria-hidden="true">${isFull(t, k) ? 'Full' : '—'}</span><span class="visually-hidden">${whyNot(t, k)}</span></span>`}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
  };
  const renderAll = () => {
    if (stage && !chosen().length) stage = 0;   // everything was removed: back to the planner
    el.hidden = !!stage; pr.hidden = $('stepWho').hidden = !stage;
    document.querySelector('.mo-consent').hidden = !stage;
    document.querySelector('.mo-pay > span').textContent = stage ? 'Proceed to pay' : PROCEED;
    if (stage) renderPrayers();
    stepCrumb();
    renderFill(); renderGrid(); renderDone();
  };
  const setKind = (kind) => { if (kind === S.kind) return; S.kind = kind; S.when = DATES.includes(kind) ? kind : ''; S.time = S.who = ''; S.from = S.to = S.times = 0; S.repeat = S.many = false; S.every = ''; S.picked.clear(); moveTo(+today); };
  const keep = (sel) => { render(); el.querySelector(sel)?.focus({ preventScroll: true }); };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; saved = aside = '';
    if (d.slot) { const [k, t, s] = d.slot.split('|'); put(k, +t, s, has(k, +t, s) ? '' : newAdd(k, 'Picked in the calendar', `cal-${k}`)); keep(`[data-slot="${d.slot}"]`); }
    if (d.offer) { S.offers[S.offers.has(d.offer) ? 'delete' : 'add'](d.offer); keep(`[data-offer="${d.offer}"]`); }
    if (d.kind) { setKind(d.kind); keep(`[data-kind="${d.kind}"]`); }
    if (d.day) { S.day = +d.day; keep(`[data-day="${d.day}"]`); }
    if (d.goto) { fold(false); moveTo(+d.goto); keep('#wpNext'); }
    if (b.id === 'wpClear') {   // these choices only: what has been added stays in the cart
      reset(); moveTo(+today);
      if (sn) { render(); $('snOffers').focus(); } else keep('.wp-offer'); say('Choices cleared.');
    }
    if (b.id === 'snToggle') { setSentence(!sn); keep('#snToggle'); }
    if (b.id === 'wpAdd') { add(); if (!done) return; const asks = askSave(); reset(); if (asks) render(); else afterAdd(); }
    if (b.id === 'wpNew') { done = null; render(); (sn ? $('snOffers') : el.querySelector('.wp-offer')).focus({ preventScroll: true }); }
    if (b.id === 'wpPrev' || b.id === 'wpNext') { moveTo(jump(b.id === 'wpNext' ? 1 : -1).to); keep(`#${b.id}`); }
  });
  el.addEventListener('change', (e) => {
    const id = e.target.id; saved = aside = '';
    if (id === 'wpWho') S.who = e.target.value;
    if (id === 'snOffers') S.offers = new Set([...e.target.selectedOptions].map(o => o.value));
    if (id === 'snKind') { const k = e.target.value, range = k === 'day' || k === 'several'; setKind(range ? 'range' : k); if (range) { S.many = k === 'several'; S.to = 0; } S.chosen = true; }
    if (id === 'snEvery') { S.repeat = e.target.value !== 'once'; if (S.repeat) { if (S.every !== e.target.value) S.times = 0; S.every = e.target.value; } }
    if (id === 'snTimes') S.times = Number(e.target.value);
    if (id === 'wpWhen') { S.when = e.target.value; S.who = ''; S.picked.clear(); S.tithi = mine()?.tithi ? tithiFrom(mine().tithi) : null; }
    if (id === 'wpWhen' || id === 'wpWho') { const d = knownDates(); S.from = d ? d.from : 0; S.to = d ? d.to : 0; }
    if (id === 'wpTime') S.time = e.target.value;
    if (id === 'wpRepeat') S.repeat = e.target.checked;
    if (id === 'wpEvery') { S.every = e.target.value; S.times = Math.min(S.times, EVERY[S.every].most); }
    if (id === 'wpTimes') S.times = Number(e.target.value);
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
    if (sn) { if (!['snOffers', 'wpDates', 'wpJump'].includes(id)) advance(id); return; }
    // a special day is chosen: on to its dates
    if (id === 'wpWhen' && LUNAR.includes(S.when)) { $('wpDates').focus({ preventScroll: true }); document.activeElement.click(); }
    // a dependant's birthday: on to whose it is
    if (id === 'wpWhen' && !$('wpWhoField').hidden) { $('wpWho').focus({ preventScroll: true }); document.activeElement.click(); }
    // the dates are set: on to the time
    if (['wpWhen', 'wpWho', 'wpFrom', 'wpTo'].includes(id) && !(S.when === 'range' && id === 'wpFrom') && !S.time && fillDays().length) { $('wpTime').focus({ preventScroll: true }); document.activeElement.click(); }
  });
  el.addEventListener('picked', (e) => { if (e.target.id === 'wpDates' && S.picked.size && !S.time) { $('wpTime').focus({ preventScroll: true }); document.activeElement.click(); } });
  // on phones Add comes last, under the repeat choices; on wide screens it ends the row of fields
  const placeAdd = () => { if (sn) return; phone.matches ? $('wpHint').before($('wpAdd')) : el.querySelector('.wp-when .wp-row').append($('wpAdd')); };
  placeAdd();
  phone.addEventListener('change', () => { placeAdd(); render(); });
  // from the Tithi calculator: its date goes into the form, ready for an offering and a time
  const useTithi = (t) => {
    done = null;
    if (stage) setStage(0);
    Object.assign(S, { kind: 'range', when: 'range', from: t.dates[0], to: 0, who: '', repeat: false, every: '', times: 0, tithi: t, many: false }); S.picked.clear();
    follow(); render(); say(`${t.name}, ${longDate(new Date(t.dates[0]))}, is in the form.`);
    goTo(el, S.time === 'once' ? $('wpAdd') : S.offers.size ? $('wpTime') : sn ? $('snOffers') : el.querySelector('.wp-offer'));
  };
  // from My special days (make-offering.html?day=its id): that day is chosen, ready for an offering and a time
  const useDay = (id) => {
    if (!myDays().some(d => d.id === id)) return;
    S.kind = 'lunar'; S.when = `my-${id}`; if (mine().tithi) S.tithi = tithiFrom(mine().tithi);
    S.from = S.to = nextMine(mine()); follow(); render();
  };
  // always opens as the sentence, unless the link asks for the form (?view=form)
  setSentence(new URLSearchParams(location.search).get('view') !== 'form');
  // from a spoken request (speak.js): only what was said changes, and anything left out stays a question in the sentence
  const fill = (f) => {
    done = null;
    if (stage) setStage(0);
    // an offering with a date is a whole new request; a date that can't be used never leaves the old one standing
    if (f.offers.length && (f.kind || f.bad.length)) Object.assign(S, { time: '', repeat: false, every: '', times: 0 });
    if (!f.kind && f.bad.length) Object.assign(f, { kind: 'day', from: 0, to: 0 });
    if (f.offers.length) S.offers = new Set(f.offers);
    if (f.kind) {
      const range = f.kind === 'day' || f.kind === 'several';
      Object.assign(S, { chosen: false, kind: range ? 'range' : f.kind, when: range ? 'range' : DATES.includes(f.kind) ? f.kind : f.when, who: f.who || '', many: f.kind === 'several', repeat: false, every: '', times: 0, tithi: null });
      S.picked = new Set(f.picked || []);
      if (mine()?.tithi) S.tithi = tithiFrom(mine().tithi);
      const d = DATES.includes(S.kind) || LUNAR.includes(S.when) ? null : f.from ? { from: f.from, to: f.from } : knownDates();
      S.from = d ? d.from : f.from || 0; S.to = d ? d.to : f.to || 0;
    }
    if (f.time) S.time = f.time;
    if (f.every) { S.repeat = true; S.every = f.every; S.times = f.times || 0; }
    aside = [...f.bad.map(x => `${x}.`), f.extra ? 'Only the first date or occasion was used. Add this one, then the next.' : ''].filter(Boolean).join(' ');
    setSentence(true); if (marked().length) follow(); render();
    const words = $('snText').cloneNode(true); words.querySelectorAll('[hidden], label, select, input, .pk-pop').forEach(x => x.remove()); say(words.textContent.replace(/\s+/g, ' ').trim());
    const open = PARTS.find(([p, id]) => id && !part(p).hidden && !$(id).value); (open ? $(open[1]) : $('wpAdd')).focus({ preventScroll: true });
  };
  return { fill, known: () => ({ days: myDays(), family }), useTithi, useDay, render: renderAll, stage: () => stage,
    next: () => { if (show('offering')) setStage(1); else { fold(false); target.offering().focus(); } }, offer: (k) => S.offers.add(k),
    showRow: (k, days) => { done = null; if (stage) setStage(0); fold(false); if (idle(k)) S.offers.add(k); if (days.length && !week().some(t => days.includes(t))) moveTo(days[0]); else if (days.length) S.day = days.find(t => t >= S.start) || days[0]; render(); const row = el.querySelector(`[data-row="${k}"]`); goTo(phone.matches ? row : el, row.querySelector('button:enabled') || $('wpNext')); } };
})();

// Arriving from an offering's "Make Offerings" button preselects it (make-offering.html?offering=aarti)
const asked = new URLSearchParams(location.search).get('offering');
if (NAMES.includes(asked)) planner.offer(asked);
render();

// small screens: the chat button would float over prices and fields here, so it sits under the form instead
const chatFab = document.querySelector('.chat-fab');
if (chatFab) {
  const place = () => { small.matches ? form.querySelector('.mo-main').append(chatFab) : document.body.append(chatFab); };
  small.addEventListener('change', place); place();
}

// The Tithi calculator on "Make an offering": the lunar day of any date, and when it next comes round.
// It shares the moon's position, lunar months and the planner with make-offering.js, which loads first.
const TITHIS = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi'];
const LUNAR_MONTHS = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashwina', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'];
const DAY_MS = 86400000, IST = 5.5 * 3600000;
const tithiNo = (ms) => Math.floor(elongation(ms) / 12) + 1;   // 1 to 15 waxing, 16 to 30 waning
const istMidnight = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - IST;
const lunarMonthAt = (ms) => { const a = newMoon(ms - elongation(ms) / 12.19 * DAY_MS, 0), b = newMoon(a, 1); return { sign: sunSign(a), leap: sunSign(a) === sunSign(b) }; };
// the moment nearest `ms` when the moon is `deg` ahead of the sun
const momentOf = (deg, ms) => { let t = ms; for (let i = 0; i < 6; i++) t += ((deg - elongation(t) + 540) % 360 - 180) / 12.19 * DAY_MS; return t; };
// month names as used in North India: the waning fortnight comes first, so it takes the name of the month that follows
const tithiName = (n, { sign, leap }) => {
  const month = `${leap ? 'Adhika ' : ''}${LUNAR_MONTHS[(sign + 1 + (n > 15 && !leap ? 1 : 0)) % 12]}`;
  return n === 15 ? `${month} Purnima` : n === 30 ? `${month} Amavasya` : `${month} ${n < 15 ? 'Shukla' : 'Krishna'} ${TITHIS[(n - 1) % 15]}`;
};
// the tithis that touch a date in India, midnight to midnight: [{ n, name, sign, from, to, sunrise }]
const tithisOn = (d) => {
  const start = istMidnight(d), end = start + DAY_MS, dawn = start + 6.25 * 3600000, out = [];
  for (let at = start; at < end;) {
    const n = tithiNo(at + 1000), to = momentOf(n * 12 % 360, at + DAY_MS / 2), month = lunarMonthAt(momentOf((n - .5) * 12, at));
    out.push({ n, sign: month.sign, name: tithiName(n, month), from: at > start ? at : 0, to: to < end ? to : 0, sunrise: at <= dawn && to > dawn });
    at = Math.max(to, at + 60000);
  }
  return out;
};
// the days a tithi is kept from `from` on, one for each lunar year; a leap month is passed over
const tithiDays = ({ n, sign }, from, until) => {
  const out = [];
  for (let d = new Date(from); d <= until; d = dayAfter(d)) {
    if (!kept(d, n, n === 15 ? atEvening : atSunrise)) continue;
    const m = lunarMonthAt(momentOf((n - .5) * 12, istMidnight(d) + DAY_MS / 2));
    if (m.sign === sign && !m.leap) { out.push(+d); d = dayAfter(d, 300); }
  }
  return out;
};

(() => {
  const box = document.getElementById('tithiBox'), $t = (id) => document.getElementById(id), opener = $t('tithiOpen');
  if (!box?.showModal || !opener) return;
  const fields = ['tiDay', 'tiMonth', 'tiYear'].map($t), body = box.querySelector('.doc-body'), result = $t('tiResult'), use = $t('tiUse');
  const lastYear = lastStart.getFullYear();
  const options = (list) => list.map(([v, name]) => `<option value="${v}">${name}</option>`).join('');
  fields[0].innerHTML = '<option value="">Day</option>' + options(Array.from({ length: 31 }, (_, i) => [i + 1, i + 1]));
  fields[1].innerHTML = '<option value="">Month</option>' + options(MONTHS.map((m, i) => [i + 1, m]));
  fields[2].innerHTML = '<option value="">Year</option>' + options(Array.from({ length: lastYear - 1899 }, (_, i) => [lastYear - i, lastYear - i]));
  let found = [], picked = 0, next = [];
  const exact = (ms, step = 1) => { const day = 1440, m = ((Math.round((ms + IST) / 60000 / step) * step) % day + day) % day, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const clock = (ms) => exact(ms, 5);   // to the nearest 5 minutes
  const when = (x) => !x.from && !x.to ? 'All day' : !x.from ? `Until about ${clock(x.to)}` : !x.to ? `From about ${clock(x.from)}` : `About ${clock(x.from)} to ${clock(x.to)}`;
  const date = () => { const [d, m, y] = fields.map(f => Number(f.value)); return d && m && y ? new Date(y, m - 1, d) : null; };
  const full = () => fields.every(f => f.value);
  // the next time it comes round: from today, or from the date itself when that is still to come
  const showNext = () => {
    const from = Math.max(+today, +date());
    next = tithiDays(found[picked], from, lastDay);
    $t('tiNext').innerHTML = `<span>${from === next[0] && from > +today ? 'Falls on' : 'Next falls on'}</span><b>${longDate(new Date(next[0]))}</b>`;
    use.disabled = false;
  };
  // a time, when given, settles which tithi it is; within 10 minutes of a change both stay, as the change is only worked out to about 5
  const timeOf = (d) => { const [h, m] = $t('tiTime').value.split(':').map(Number); return $t('tiTime').value ? istMidnight(d) + (h * 60 + m) * 60000 : 0; };
  const draw = () => {
    use.disabled = true; found = []; next = [];
    if (!full()) { result.innerHTML = '<p class="ti-empty">Choose a day, month and year to see its tithi.</p>'; return; }
    const d = date();
    if (d.getDate() !== Number(fields[0].value)) { result.innerHTML = `<p class="field-error ti-empty">${MONTHS[fields[1].value - 1]} ${fields[2].value} doesn’t have ${fields[0].value} days. Choose another day.</p>`; return; }
    const at = timeOf(d);
    let close = null;
    found = tithisOn(d); picked = Math.max(0, found.findIndex(x => at ? (!x.to || at < x.to) : x.sunrise));
    if (at) { close = found.find(x => x.from && Math.abs(at - x.from) <= 600000); if (!close) { found = [found[picked]]; picked = 0; } }
    result.innerHTML = `<fieldset class="ti-list"><legend>${close ? `The tithi changes at about ${clock(close.from)} on ${longDate(d)}, close to your time. Check which one you need.` : at ? `The tithi at ${exact(at)} on ${longDate(d)}` : found.length > 1 ? `The tithi changes on ${longDate(d)}. Choose the one you need.` : `The tithi on ${longDate(d)}`}</legend>${found.map((x, i) =>
      `<label class="ti-item"><input type="radio" name="tithi" value="${i}"${i === picked ? ' checked' : ''}><span><b>${x.name}</b><small>${when(x)}${x.sunrise ? ' · at sunrise' : ''}</small></span></label>`).join('')}</fieldset><p class="ti-next" id="tiNext"></p>`;
    showNext();
  };
  box.addEventListener('change', (e) => { if (e.target.name === 'tithi') { picked = Number(e.target.value); showNext(); } else draw(); });
  opener.addEventListener('click', () => { document.documentElement.classList.add('doc-open'); [...fields, $t('tiTime')].forEach(f => { f.value = ''; }); draw(); box.showModal(); fields[0].focus(); });   // always opens empty
  let used = null;   // the tithi to hand over once the pop-up has closed
  box.querySelector('.doc-close').addEventListener('click', () => box.close());
  let down = null; box.addEventListener('pointerdown', (e) => { down = e.target; });
  box.addEventListener('click', (e) => { if (e.target === box && down === box) box.close(); });   // on the backdrop
  box.addEventListener('close', () => {
    document.documentElement.classList.remove('doc-open');
    if (used) planner.useTithi(used); else opener.focus();
    used = null;
  });
  use.addEventListener('click', () => { const { n, sign, name } = found[picked]; used = { n, sign, name, dates: next }; box.close(); });
})();

// arriving from Family occasions: its days are worked out here, so it is chosen once this file has loaded
const askedDay = new URLSearchParams(location.search).get('day');
if (askedDay) planner.useDay(askedDay);

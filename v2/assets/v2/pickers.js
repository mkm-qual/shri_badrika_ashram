// Calendar and list pop-ups in the site's own style, in place of the browser's.
// Each date field and dropdown inside [data-pickers] keeps its real control, hidden, as the value the
// page reads and sets; choosing here sets it and sends the usual change event.
(() => {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const icon = (name, size) => `<span class="ic" style="--i:url('icons/${name}.svg');--s:${size}px" aria-hidden="true"></span>`;
  // an option can carry icons before its words: <option data-icons="sun moon">
  const icons = (o) => o?.dataset.icons ? `<span class="pk-ics">${o.dataset.icons.split(' ').map(n => icon(n, 17)).join('')}</span>` : '';
  const text = (t) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  let count = 0, open = null;   // one pop-up at a time

  const place = ({ btn, pop, box }) => {
    const r = (box.closest('.sn') ? btn : box).getBoundingClientRect(), gap = 6, edge = 8;
    if (pop.classList.contains('pk-list')) pop.style.minWidth = `${r.width}px`;
    const w = pop.offsetWidth, h = pop.offsetHeight, below = innerHeight - r.bottom - gap - edge, above = r.top - gap - edge;
    pop.style.left = `${Math.max(edge, Math.min(r.left, document.documentElement.clientWidth - w - edge))}px`;
    const top = h <= below || below >= above ? r.bottom + gap : r.top - gap - h;
    pop.style.top = `${Math.max(edge, Math.min(top, innerHeight - h - edge))}px`;
  };
  const hide = (focus) => {
    if (!open) return;
    const { btn, pop } = open; open = null;
    if (pop.isConnected) pop.hidePopover();
    btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant');
    if (focus) btn.focus();
  };
  const show = (p) => {
    hide(); open = p;
    p.pop.showPopover(); p.btn.setAttribute('aria-expanded', 'true'); place(p);
  };
  document.addEventListener('pointerdown', (e) => { if (open && !open.pop.contains(e.target) && !open.btn.contains(e.target)) hide(); }, true);
  addEventListener('scroll', (e) => { if (open && !open.pop.contains(e.target)) place(open); }, true);
  addEventListener('resize', () => { if (open) place(open); });

  const enhance = (el) => {
    if (el.dataset.pk) return;
    const id = el.dataset.pk = `pk${++count}`, isDate = el.type === 'date', hadFocus = document.activeElement === el;
    const label = document.querySelector(`label[for="${el.id}"]`), box = el.closest('.input') || el.parentElement;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = `${id}-btn`; btn.className = 'pk-btn';
    btn.innerHTML = `<span class="pk-value" id="${id}-value"></span>${isDate ? icon('calendar', 16) : ''}`;
    if (label) { label.id ||= `${id}-label`; label.htmlFor = btn.id; }
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', `${id}-pop`);
    const pop = document.createElement('div');
    pop.id = `${id}-pop`; pop.popover = 'manual'; pop.className = `pk-pop ${isDate ? 'pk-cal' : 'pk-list'}`;
    if (label) pop.setAttribute('aria-labelledby', label.id);
    const p = { btn, pop, box };
    el.classList.add('pk-native'); el.tabIndex = -1; el.setAttribute('aria-hidden', 'true');
    el.after(btn); box.after(pop);
    el.focus = (o) => btn.focus(o);
    // the page sets .value itself when it redraws: keep the button's text in step
    const native = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    const paint = () => {
      const d = isDate && parse(native.get.call(el)), shown = isDate ? (d ? `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}` : el.dataset.empty || 'Choose date') : el.multiple ? (el.selectedOptions.length ? `${el.selectedOptions.length} ${el.selectedOptions.length > 1 ? 'dates' : 'date'}` : el.dataset.empty || 'Choose') : el.selectedOptions[0]?.textContent || '';
      // inside a sentence (.sn) it reads as words: data-say in place of the choice's own name, data-ask while nothing is chosen
      const said = el.closest('.sn') && (!native.get.call(el) ? el.dataset.ask : d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : el.dataset.say || shown);
      btn.firstElementChild.innerHTML = said ? text(said) : (isDate || el.multiple ? '' : icons(el.selectedOptions[0])) + text(shown);
      btn.classList.toggle('empty', !native.get.call(el));
    };
    Object.defineProperty(el, 'value', { configurable: true, get: () => native.get.call(el), set: (v) => { native.set.call(el, v); paint(); } });
    const off = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'disabled');
    Object.defineProperty(el, 'disabled', { configurable: true, get: () => off.get.call(el), set: (v) => { off.set.call(el, v); btn.disabled = v; } });
    btn.disabled = off.get.call(el);
    paint(); el.repaint = paint;   // for a page that sets the ticked options of a multiple list
    const choose = (v) => {
      hide(true);
      if (el.value === v) return;
      el.value = v; el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    // clicks and keys in here are the picker's own, not the page's
    [btn, pop].forEach(x => x.addEventListener('click', (e) => e.stopPropagation()));
    pop.addEventListener('mousedown', (e) => { if (!isDate) e.preventDefault(); });
    const leave = (e) => { if (open === p && e.relatedTarget && !pop.contains(e.relatedTarget) && e.relatedTarget !== btn) hide(); };
    btn.addEventListener('focusout', leave); pop.addEventListener('focusout', leave);
    (isDate ? calendar : el.multiple ? checks : list)(el, p, id, choose);
    if (hadFocus) btn.focus({ preventScroll: true });
  };

  const calendar = (el, p, id, choose) => {
    const { btn, pop } = p;
    let view, cursor;
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-labelledby', `${btn.closest('.field, .wp-jump')?.querySelector('label')?.id || ''} ${id}-value`);
    pop.setAttribute('role', 'dialog');
    pop.innerHTML = `<div class="pk-head"><button type="button" class="mo-cal-nav" data-move="-1" aria-label="Previous month">${icon('chevron-left', 14)}</button>
        <p class="pk-month" aria-live="polite"></p>
        <button type="button" class="mo-cal-nav" data-move="1" aria-label="Next month">${icon('chevron-right', 14)}</button></div>
      <div class="pk-dow" aria-hidden="true">${DAYS.map(d => `<span>${d.slice(0, 3)}</span>`).join('')}</div>
      <div class="pk-days"></div>
      <p class="pk-why" hidden></p>
      <div class="pk-foot"><button type="button" class="mb-link" data-today>Today</button><button type="button" class="mb-link" data-clear>Clear</button></div>`;
    const [prev, next] = pop.querySelectorAll('[data-move]'), days = pop.querySelector('.pk-days');
    const min = () => parse(el.min), max = () => parse(el.max);
    const inside = (d) => !(min() && d < min()) && !(max() && d > max());
    const ok = (d) => inside(d) && (!el.allow || el.allow(+d));   // the page can close single days with .allow, say what is open in data-rule, and give each closed day's .reason
    const clamp = (d) => min() && d < min() ? min() : max() && d > max() ? max() : d;
    const now = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
    const draw = () => {
      const y = view.getFullYear(), m = view.getMonth(), last = new Date(y, m + 1, 0), today = +now(), chosen = +(parse(el.value) || 0), lo = min(), hi = max();
      pop.querySelector('.pk-month').textContent = `${MONTHS[m]} ${y}`;
      prev.disabled = !!lo && new Date(y, m, 0) < lo; next.disabled = !!hi && new Date(y, m + 1, 1) > hi;
      // as on the page's own calendar, weeks that can no longer be chosen are left out
      const from = lo && lo.getFullYear() === y && lo.getMonth() === m ? Math.max(1, lo.getDate() - lo.getDay()) : 1;
      let html = '<span></span>'.repeat(new Date(y, m, from).getDay());
      for (let n = from; n <= last.getDate(); n++) {
        const d = new Date(y, m, n), cls = `mb-day${+d === today ? ' today' : ''}`, name = `${DAYS[d.getDay()]}, ${n} ${MONTHS[m]} ${y}${+d === today ? ', today' : ''}`;
        html += ok(d) ? `<button type="button" class="${cls}${+d === chosen ? ' sel' : ''}" data-date="${iso(d)}" aria-label="${name}" aria-pressed="${+d === chosen}" tabindex="${+d === +cursor ? 0 : -1}"><b>${n}</b></button>`
          : ((why) => `<span class="${cls} off"${why ? ` data-why="${text(why)}"` : ''}><b aria-hidden="true">${n}</b><span class="visually-hidden">${name}. ${text(why || 'Unavailable')}</span></span>`)(el.reason?.(+d));
      }
      days.innerHTML = html;
      // Today stays in its place even when today is closed, and says why it can't be chosen
      const t = pop.querySelector('[data-today]'), shut = ok(now()) ? '' : el.reason?.(+now()) || '';
      t.hidden = !ok(now()) && !shut;
      if (shut) { t.dataset.why = shut.replace(/on this day/g, 'today'); t.setAttribute('aria-disabled', 'true'); t.setAttribute('aria-describedby', 'whyTip'); } else { delete t.dataset.why; t.removeAttribute('aria-disabled'); t.removeAttribute('aria-describedby'); }
      pop.querySelector('[data-clear]').hidden = !el.value;
      const why = pop.querySelector('.pk-why'); why.textContent = el.dataset.rule || ''; why.hidden = !el.dataset.rule;
    };
    // a closed day is stepped over: on in the direction of travel, or to the nearest open day of the same month
    const open1 = (d, step) => {
      d = clamp(d); if (ok(d)) return d;
      if (step) { let x = d; while (inside(x = plus(x, step))) if (ok(x)) return x; return cursor && ok(cursor) ? cursor : d; }
      for (let i = 1; i < 31; i++) for (const x of [plus(d, i), plus(d, -i)]) if (x.getMonth() === d.getMonth() && ok(x)) return x;
      return d;
    };
    const go = (d, focus = true, step = 0) => {
      cursor = open1(d, step); view = new Date(cursor.getFullYear(), cursor.getMonth(), 1); draw(); if (open === p) place(p);
      if (focus) days.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
    };
    const month = (n) => new Date(cursor.getFullYear(), cursor.getMonth() + n, Math.min(cursor.getDate(), new Date(cursor.getFullYear(), cursor.getMonth() + n + 1, 0).getDate()));
    btn.addEventListener('click', () => {
      if (open === p) { hide(true); return; }
      cursor = null; if (el.value) { cursor = parse(el.value); view = new Date(cursor.getFullYear(), cursor.getMonth(), 1); draw(); } else go(parse(el.dataset.view) || now(), false, 1);
      show(p);
      days.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
    });
    btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && open !== p) { e.preventDefault(); btn.click(); } });
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.date) choose(b.dataset.date);
      else if ('today' in b.dataset) { if (ok(now())) choose(iso(now())); }
      else if ('clear' in b.dataset) choose('');
      else { go(month(+b.dataset.move), false); if (b.disabled) days.querySelector('[tabindex="0"]')?.focus({ preventScroll: true }); }
    });
    const onKey = (e) => {
      if (open !== p) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(true); return; }
      if (!e.target.dataset.date) return;
      const to = { ArrowLeft: () => plus(cursor, -1), ArrowRight: () => plus(cursor, 1), ArrowUp: () => plus(cursor, -7), ArrowDown: () => plus(cursor, 7),
        Home: () => plus(cursor, -cursor.getDay()), End: () => plus(cursor, 6 - cursor.getDay()), PageUp: () => month(-1), PageDown: () => month(1) }[e.key];
      if (to) { e.preventDefault(); go(to(), true, { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key] || 0); }
    };
    pop.addEventListener('keydown', onKey); btn.addEventListener('keydown', onKey);
  };

  const list = (el, p, id, choose) => {
    const { btn, pop } = p;
    let at = 0, typed = '', timer;
    btn.setAttribute('role', 'combobox'); btn.setAttribute('aria-haspopup', 'listbox');
    if (pop.getAttribute('aria-labelledby')) btn.setAttribute('aria-labelledby', pop.getAttribute('aria-labelledby'));   // the choice itself is read as the value
    pop.setAttribute('role', 'listbox');
    pop.classList.toggle('pk-cols', 'columns' in el.dataset);   // its groups side by side
    const all = () => [...el.options];
    const first = () => Math.max(0, all().findIndex(o => o.value));   // an empty first option is only the prompt: it isn't listed
    const item = (o) => { const i = all().indexOf(o); return i < first() ? '' : `<div class="pk-opt" role="option" id="${id}-o${i}" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ` aria-disabled="true"${o.dataset.why ? ` data-why="${text(o.dataset.why)}"` : ''}` : ''}>${o.dataset.icons ? `<span class="pk-label">${icons(o)}${text(o.textContent)}</span>` : text(o.textContent)}${o.dataset.note ? `<small>${text(o.dataset.note)}</small>` : ''}</div>`; };
    const move = (i) => {
      at = Math.max(first(), Math.min(i, el.options.length - 1));
      pop.querySelector('.at')?.classList.remove('at');
      const o = pop.querySelector(`[data-i="${at}"]`); o.classList.add('at'); o.scrollIntoView({ block: 'nearest' });
      btn.setAttribute('aria-activedescendant', o.id);
    };
    const start = () => {
      pop.innerHTML = [...el.children].map((c, n) => c.tagName === 'OPTGROUP'
        ? `<div role="group" aria-labelledby="${id}-g${n}"><div class="pk-group" id="${id}-g${n}">${c.label}</div>${[...c.children].map(item).join('')}</div>` : item(c)).join('');
      show(p); move(el.selectedIndex);
    };
    const take = (i) => { if (!el.options[i].disabled) choose(el.options[i].value); };
    btn.addEventListener('click', () => { open === p ? hide(true) : start(); });
    pop.addEventListener('click', (e) => { const o = e.target.closest('.pk-opt'); if (o) take(+o.dataset.i); });
    pop.addEventListener('pointermove', (e) => { const o = e.target.closest('.pk-opt'); if (o && +o.dataset.i !== at) move(+o.dataset.i); });
    btn.addEventListener('keydown', (e) => {
      const isOpen = open === p, k = e.key;
      if (k === 'Escape' && isOpen) { e.preventDefault(); e.stopPropagation(); hide(true); }
      else if (k === 'Tab' && isOpen) { hide(); }
      else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) {
        e.preventDefault();
        if (!isOpen) start(); else move({ ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: el.options.length - 1 }[k]);
      } else if ((k === 'Enter' || (k === ' ' && !typed)) && isOpen) { e.preventDefault(); take(at); }
      else if (k.length === 1 && (k !== ' ' || typed) && !e.metaKey && !e.ctrlKey && !e.altKey) {   // type a name, or any word in it, to reach it
        if (k === ' ') e.preventDefault();
        if (!isOpen) start();
        typed += k.toLowerCase(); clearTimeout(timer); timer = setTimeout(() => { typed = ''; }, 600);
        const names = all().map(o => o.textContent.toLowerCase()), starts = names.findIndex(n => n.startsWith(typed));
        const i = starts >= first() ? starts : names.findIndex((n, j) => j >= first() && (n.includes(` ${typed}`) || n.includes(`(${typed}`))); if (i >= first()) move(i);
      }
    });
  };

  // a list with a tick box on every line: it stays open while choosing, until Done
  const checks = (el, p, id) => {
    const { btn, pop } = p;
    let at = 0;
    btn.setAttribute('role', 'combobox'); btn.setAttribute('aria-haspopup', 'listbox');
    const label = pop.getAttribute('aria-labelledby'); pop.removeAttribute('aria-labelledby');
    if (label) btn.setAttribute('aria-labelledby', label);
    pop.classList.add('pk-checks');
    pop.innerHTML = `<div class="pk-lines" role="listbox" aria-multiselectable="true"${label ? ` aria-labelledby="${label}"` : ''} id="${id}-lines"></div><div class="pk-done"><button type="button" class="btn btn-primary" tabindex="-1">Done</button></div>`;
    btn.setAttribute('aria-controls', `${id}-lines`);
    const lines = pop.firstElementChild, rows = () => [...lines.children], all = () => [...el.options].every(o => o.selected);
    const tick = () => rows().forEach((r, i) => r.setAttribute('aria-selected', i ? el.options[i - 1].selected : all()));
    const move = (i, scroll = true) => {
      at = Math.max(0, Math.min(i, el.options.length));
      lines.querySelector('.at')?.classList.remove('at');
      const r = rows()[at]; r.classList.add('at'); if (scroll) r.scrollIntoView({ block: 'nearest' });
      btn.setAttribute('aria-activedescendant', r.id);
    };
    const start = () => {
      lines.innerHTML = ['Select all', ...[...el.options].map(o => o.textContent)].map((t, i) => `<div class="pk-opt${i ? '' : ' pk-all'}" role="option" id="${id}-o${i}">${t}</div>`).join('');
      tick(); show(p); move(0);
    };
    const toggle = (i) => {
      if (i) el.options[i - 1].selected = !el.options[i - 1].selected;
      else { const on = !all(); [...el.options].forEach(o => { o.selected = on; }); }
      el.repaint(); el.dispatchEvent(new Event('change', { bubbles: true })); tick(); move(i, false);
    };
    btn.addEventListener('click', () => { open === p ? hide(true) : start(); });
    pop.addEventListener('click', (e) => {
      const r = e.target.closest('.pk-opt');
      if (r) toggle(rows().indexOf(r));
      else if (e.target.closest('.pk-done button')) { hide(true); el.dispatchEvent(new Event('picked', { bubbles: true })); }
    });
    pop.addEventListener('pointermove', (e) => { const i = rows().indexOf(e.target.closest('.pk-opt')); if (i >= 0 && i !== at) move(i, false); });
    btn.addEventListener('keydown', (e) => {
      const isOpen = open === p, k = e.key;
      if (k === 'Escape' && isOpen) { e.preventDefault(); e.stopPropagation(); hide(true); }
      else if (k === 'Tab' && isOpen) hide();
      else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) { e.preventDefault(); if (!isOpen) start(); else move({ ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: el.options.length }[k]); }
      else if ((k === 'Enter' || k === ' ') && isOpen) { e.preventDefault(); toggle(at); }
    });
  };

  if (!HTMLElement.prototype.hasOwnProperty('popover')) return;   // older browsers keep their own controls
  document.querySelectorAll('[data-pickers]').forEach(root => {
    const scan = () => root.querySelectorAll('input[type="date"]:not([data-pk]), select:not([data-pk])').forEach(enhance);
    scan(); new MutationObserver(scan).observe(root, { childList: true, subtree: true });
  });
})();

// Offerings page: once the row of offering names scrolls up under the header, the same names stay there
// with Make Offerings, which always opens the offering being read.
(() => {
  const header = document.querySelector('.nav'), index = document.querySelector('.off-index');
  const parts = [...document.querySelectorAll('.offering[id]')];
  if (!header || !index || !parts.length) return;
  const bar = document.createElement('div');
  bar.className = 'off-bar'; bar.inert = true;
  bar.innerHTML = `<nav class="off-bar-links" aria-label="Offerings on this page">${index.innerHTML}</nav>`;
  const cta = parts[0].querySelector('.btn-primary').cloneNode(true);
  bar.append(cta); header.append(bar);   // part of the header, so its menus open over the bar
  const row = bar.firstElementChild, links = [...row.children];
  let shown = false, current = null;
  const size = () => {
    header.style.setProperty('--sticky-h', bar.offsetHeight + 'px');
    document.documentElement.style.setProperty('--off-bar-top', header.offsetHeight + bar.offsetHeight + 'px');
  };
  const check = () => {
    const top = header.offsetHeight, past = index.getBoundingClientRect().bottom < top;
    if (past !== shown) { shown = past; bar.classList.toggle('show', past); header.classList.toggle('has-sticky', past); bar.inert = !past; }
    const line = top + bar.offsetHeight + 120;
    const now = parts.filter(p => p.getBoundingClientRect().top <= line).pop() || parts[0];
    if (now === current) return;
    current = now;
    links.forEach(a => {
      const on = a.hash === '#' + now.id;
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      if (on) row.scrollTo({ left: a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2 });   // phones: keep it in view
    });
    cta.href = now.querySelector('.btn-primary').getAttribute('href');
    cta.setAttribute('aria-label', `Make Offerings: ${now.querySelector('.off-name').textContent.trim()}`);
  };
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; check(); }); } }, { passive: true });
  addEventListener('resize', () => { size(); check(); });
  document.fonts?.ready.then(size);
  size(); check();
})();

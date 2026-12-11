// Career page: the "coming soon" empty state and its email sign-up.
// The empty state shows only when the ATS has put no job listings in #crJobs.
const jobs = document.getElementById('crJobs');

// ----- Job listings -----
// Roles come from assets/jobs.js (window.SBA_JOBS) until the ATS is connected. career.html?listings shows them so the
// listed state can be reviewed; the plain page shows the empty state. Each card opens its own page, career-role.html.
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const renderJobs = (list) => {
  if (!list.length) { jobs.innerHTML = ''; return; }
  const depts = [...new Set(list.map((j) => j.dept))];
  jobs.innerHTML = `
    <div class="cr-jobs-head">
      <p class="cr-jobs-count"><strong>${list.length}</strong> open ${list.length === 1 ? 'role' : 'roles'}</p>
      <div class="cr-filters" role="group" aria-label="Filter by team">
        <button type="button" class="cr-filter" aria-pressed="true" data-dept="">All</button>
        ${depts.map((d) => `<button type="button" class="cr-filter" aria-pressed="false" data-dept="${esc(d)}">${esc(d)}</button>`).join('')}
      </div>
    </div>
    <ul class="cr-list">
      ${list.map((j) => `
      <li class="cr-job" data-dept="${esc(j.dept)}">
        <a class="cr-job-link" href="career-role.html?id=${encodeURIComponent(j.id)}">
          <span class="cr-job-main">
            <span class="cr-job-dept">${esc(j.dept)}</span>
            <span class="cr-job-title">${esc(j.title)}</span>
            <span class="cr-job-summary">${esc(j.summary)}</span>
          </span>
          <span class="cr-job-meta">
            <span><span class="ic" style="--i:url('icons/map-pin.svg');--s:14px" aria-hidden="true"></span>${esc(j.mode)}</span>
            <span><span class="ic" style="--i:url('icons/layers.svg');--s:14px" aria-hidden="true"></span>${esc(j.type)}</span>
          </span>
          <span class="cr-job-toggle" aria-hidden="true"><span class="ic" style="--i:url('icons/arrow-right-thin.svg');--s:16px"></span></span>
        </a>
      </li>`).join('')}
    </ul>`;
  jobs.querySelector('.cr-filters').addEventListener('click', (e) => {
    const b = e.target.closest('.cr-filter'); if (!b) return;
    jobs.querySelectorAll('.cr-filter').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    jobs.querySelectorAll('.cr-job').forEach((li) => { li.hidden = !!b.dataset.dept && li.dataset.dept !== b.dataset.dept; });
  });
};
const empty = document.getElementById('crEmpty');
const syncEmpty = () => { empty.hidden = jobs.children.length > 0; };
syncEmpty();
new MutationObserver(syncEmpty).observe(jobs, { childList: true });
if (new URLSearchParams(location.search).has('listings')) renderJobs(window.SBA_JOBS || []);

const form = document.getElementById('crNotify');
const email = document.getElementById('crEmail');
const msg = document.getElementById('crEmailMsg');
const btn = form.querySelector('button');
const label = btn.querySelector('.cr-notify-label');

const setError = (text) => {
  msg.textContent = text;
  msg.classList.toggle('is-error', !!text);
  email.setAttribute('aria-invalid', text ? 'true' : 'false');
  form.classList.toggle('invalid', !!text);
};
email.addEventListener('input', () => { if (form.classList.contains('invalid') && email.checkValidity() && email.value.trim()) setError(''); });

// Placeholder for the real sign-up request; swap in the mailing-list endpoint when there is one.
const subscribe = (address) => new Promise((resolve) => setTimeout(() => resolve(address), 900));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const value = email.value.trim();
  if (!value || !email.checkValidity()) { setError('Please enter a valid email address.'); email.focus(); return; }
  setError('');
  btn.disabled = true; form.classList.add('loading'); label.textContent = 'Subscribing…';
  try {
    await subscribe(value);
    form.querySelector('.cr-notify-row').remove();
    msg.classList.add('is-done');
    msg.textContent = 'Thank you! We’ll email you as soon as new openings are posted.';
  } catch {
    btn.disabled = false; form.classList.remove('loading'); label.textContent = 'Keep me updated';
    setError('Something went wrong. Please try again.');
  }
});

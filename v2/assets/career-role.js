// Career role page: career-role.html?id=<role id>. Reads the role from window.SBA_JOBS (assets/jobs.js).
(function () {
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (name, s = 14) => `<span class="ic" style="--i:url('icons/${name}.svg');--s:${s}px" aria-hidden="true"></span>`;
  const page = document.getElementById('rolePage');
  const id = new URLSearchParams(location.search).get('id');
  const job = (window.SBA_JOBS || []).find((j) => j.id === id);

  if (!job) {
    page.innerHTML = `<div class="rl-missing cr-empty">
      <span class="cr-empty-icon" aria-hidden="true"><span class="ic" style="--i:url('icons/sprout.svg');--s:22px"></span></span>
      <h1 class="cr-empty-title" id="rlTitle">This role is no longer open</h1>
      <p class="cr-empty-text">It may have been filled. Please see the roles that are open now.</p>
      <a class="btn btn-primary" href="career.html?listings"><span>See open roles</span></a></div>`;
    return;
  }

  document.title = `${job.title} — Career — Sri Badrika Ashram`;
  document.getElementById('rlCrumb').textContent = job.title;
  const posted = job.posted ? new Date(job.posted).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const mail = `mailto:contact.omswami@gmail.com?subject=${encodeURIComponent('Application: ' + job.title)}`;
  const apply = `<a class="btn btn-primary" href="${mail}"><span>Apply for this role</span><img src="assets/arrow-right-white.svg" width="16" height="16" alt=""></a>`;

  page.innerHTML = `
    <header class="rl-head">
      <span class="cr-job-dept">${esc(job.dept)}</span>
      <h1 id="rlTitle">${esc(job.title)}</h1>
      <ul class="rl-meta">
        <li>${ic('map-pin')}${esc(job.mode)}</li>
        <li>${ic('layers')}${esc(job.type)}</li>
      </ul>
    </header>
    <div class="rl-body">
      <section class="rl-about" aria-label="About the role">${job.about.map((p) => `<p>${esc(p)}</p>`).join('')}</section>
      ${(job.sections || []).map((s) => `
      <section class="rl-section">
        <h2>${esc(s.title)}</h2>
        <ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
      </section>`).join('')}
      <div class="rl-end">${apply}<a class="text-link" href="career.html?listings"><span>See all open roles</span><img src="assets/arrow-right-olive.svg" width="16" height="16" alt=""></a></div>
    </div>
    <aside class="rl-aside" aria-label="Apply">
      <h2>Interested in this role?</h2>
      <dl class="rl-facts">
        <div><dt>Team</dt><dd>${esc(job.dept)}</dd></div>
        <div><dt>Location</dt><dd>${esc(job.place)}</dd></div>
        <div><dt>Work</dt><dd>${esc(job.mode)}</dd></div>
        <div><dt>Hours</dt><dd>${esc(job.type)}</dd></div>
        ${posted ? `<div><dt>Posted</dt><dd>${esc(posted)}</dd></div>` : ''}
      </dl>
      ${apply}
      <button type="button" class="rl-share" id="rlShare">Share this role</button>
    </aside>`;

  const share = document.getElementById('rlShare');
  share.addEventListener('click', async () => {
    const url = location.href;
    try {
      if (navigator.share) { await navigator.share({ title: job.title, url }); return; }
      await navigator.clipboard.writeText(url);
      share.textContent = 'Link copied';
      setTimeout(() => { share.textContent = 'Share this role'; }, 2000);
    } catch (e) {}
  });
})();

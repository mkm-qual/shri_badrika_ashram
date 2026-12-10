// Career page: the "coming soon" empty state and its email sign-up.
// The empty state shows only when the ATS has put no job listings in #crJobs.
const jobs = document.getElementById('crJobs');
const empty = document.getElementById('crEmpty');
const syncEmpty = () => { empty.hidden = jobs.children.length > 0; };
syncEmpty();
new MutationObserver(syncEmpty).observe(jobs, { childList: true });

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

// Payment result pages. The Donate form keeps the donation's details for this visit (sessionStorage, never the URL);
// the success page shows them, and Try Again returns to the same cause.
let d = null;
try { d = JSON.parse(sessionStorage.getItem('sba-donation') || 'null'); } catch (e) {}
const $ = (id) => document.getElementById(id);
if (d && $('drAmount')) {
  $('drLede').textContent = `Thank you${d.first ? `, ${d.first}` : ''}, for your generous donation. Your offering has been received with gratitude, and a receipt will be sent to ${d.email || 'your email'}.`;
  $('drAmount').textContent = `₹${d.amount}`;
  $('drProgram').textContent = d.program;
  $('drRef').textContent = d.ref;
  $('drDate').textContent = new Date(d.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}
if (d && d.cause && $('drRetry')) $('drRetry').href = `donate.html?cause=${encodeURIComponent(d.cause)}`;

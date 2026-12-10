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

// Download invoice: opens a printable invoice; the browser's print dialog saves it as a PDF.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inv = $('drInvoice');
if (inv) {
  if (!d) { inv.disabled = true; inv.title = 'Available after a donation'; }
  inv.addEventListener('click', () => {
    if (!d) return;
    const date = new Date(d.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    const name = [d.first, d.last].filter(Boolean).join(' ');
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Invoice ${esc(d.ref)} — Sri Badrika Ashram</title>
<style>
  @page { size: A4; margin: 18mm; }
  body { font: 14px/1.5 "Outfit", system-ui, sans-serif; color: #1b1f14; margin: 0; }
  .wrap { max-width: 720px; margin: 32px auto; padding: 0 24px; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding-bottom: 20px; border-bottom: 2px solid #8f9858; }
  h1 { font: 300 30px/1.1 "Source Serif 4", Georgia, serif; margin: 0 0 6px; }
  .org { text-align: right; color: #555450; font-size: 13px; }
  .org strong { color: #1b1f14; font-size: 15px; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 24px 0; }
  .meta dt { color: #555450; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
  .meta dd { margin: 2px 0 0; font-weight: 500; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { text-align: left; padding: 12px 0; border-bottom: 1px solid #e2e3d1; }
  th { color: #555450; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; font-weight: 500; }
  td:last-child, th:last-child { text-align: right; }
  .total td { border-bottom: 0; font-weight: 600; font-size: 16px; }
  .note { margin-top: 32px; color: #555450; font-size: 12px; }
</style></head><body><div class="wrap">
<header>
  <div><h1>Donation Invoice</h1><div>${esc(d.ref)}</div></div>
  <div class="org"><strong>Sri Badrika Ashram</strong><br>Cum Charitable &amp; Social Welfare Society<br>Village Shalamu, Post Kargaanu<br>Distt. Sirmour – 173223, H.P., India<br>contact.omswami@gmail.com · +91 8628 838 088</div>
</header>
<dl class="meta">
  <div><dt>Donor</dt><dd>${esc(name || '—')}</dd></div>
  <div><dt>Date</dt><dd>${esc(date)}</dd></div>
  <div><dt>Email</dt><dd>${esc(d.email || '—')}</dd></div>
  <div><dt>PAN</dt><dd>${esc(d.pan || '—')}</dd></div>
  <div><dt>Paid via</dt><dd>${esc(d.gateway || '—')}</dd></div>
  <div><dt>Invoice no.</dt><dd>${esc(d.ref)}</dd></div>
</dl>
<table>
  <thead><tr><th>Description</th><th>Amount</th></tr></thead>
  <tbody><tr><td>Donation towards ${esc(d.program)}</td><td>₹${esc(d.amount)}</td></tr></tbody>
  <tfoot><tr class="total"><td>Total</td><td>₹${esc(d.amount)}</td></tr></tfoot>
</table>
<p class="note">Thank you for your generous offering. Jai Sri Hari.<br>This is a computer-generated invoice and needs no signature. Eligible donations may qualify for deduction under Section 80G of the Income Tax Act, 1961; your Form 10BE will be available on our website.</p>
</div></body></html>`;
    // Print from a hidden frame (no pop-up to be blocked); the print dialog's "Save as PDF" downloads it
    document.getElementById('drInvoiceFrame')?.remove();
    const f = document.createElement('iframe');
    f.id = 'drInvoiceFrame'; f.title = 'Donation invoice'; f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    f.srcdoc = html;
    f.onload = () => { const t = document.title; document.title = `Invoice ${d.ref}`; f.contentWindow.focus(); f.contentWindow.print(); document.title = t; };
    document.body.append(f);
  });
}

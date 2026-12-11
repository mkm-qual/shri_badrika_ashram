// Ask the Ashram — the chat floater and panel, on every page.
// Prototype: answers come from this site's own content (FAQ, Ashram, Events, Offerings, Donate, Contact) by keyword.
// When SiteGPT is connected, replace answer() with a call to it; the interface and flow stay the same.
(function () {
  const KEY = 'sba-chat';
  const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const state = Object.assign({ open: false, wide: false, msgs: [] }, load());
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (name, size = 18) => `<span class="ic" style="--i:url('icons/${name}.svg');--s:${size}px" aria-hidden="true"></span>`;

  const SUGGESTIONS = ['How do I reach the Ashram?', 'When can I visit?', 'What offerings can I make?', 'What should I bring for my stay?'];
  const GREETING = 'Jai Sri Hari! I can help you with visiting the Ashram, offerings, events and donations. What would you like to know?';

  // Knowledge from the site's own pages. Each answer links to where it came from.
  const KB = [
    { k: /\b(hi|hello|hey|namaste|pranam|jai)\b/, a: 'Jai Sri Hari! What would you like to know about the Ashram?', only: true },
    { k: /\b(thank|thanks|dhanyavad)\b/, a: 'You are most welcome. Jai Sri Hari!', only: true },
    { k: /(career|job|work|vacanc|volunteer|seva)/, a: 'There are no openings right now, but new roles are shared on the Career page, where you can leave your email to hear first. You can also see the ways to support the Ashram.', src: ['Career', 'career.html'] },
    { k: /(accommodation|room|dorm|sleep|family|lodg|where (can|do) i stay)/, a: 'There are separate male and female dormitories with attached washrooms, and rooms for a family of three or four (or three people of the same gender), allotted on arrival subject to availability. Meals are served in one large dining hall.', src: ['FAQs: Accommodation', 'faq.html#accommodation'] },
    { k: /(bring|pack|carry|luggage)/, a: 'Bedding, three vegetarian meals a day and evening tea are provided. Do bring a towel and toiletries, a small flashlight, earplugs if you need them, an umbrella in the monsoon, warm clothes from November to February, and comfortable anti-skid footwear.', src: ['FAQs: What to bring', 'faq.html#bring'] },
    { k: /(rule|allowed|dress|guideline|discipline)/, a: 'Everyone is asked to keep the Ashram clean (rooms and dormitories are cleaned by their occupants), and to be respectful towards fellow visitors and nature. The Important Guidelines page has the full list.', src: ['Important Guidelines', 'guidelines.html'] },
    { k: /(weather|cold|hot|temperature|climate|season)/, a: 'From April to September the days are very hot and the evenings pleasant. From November to February it is quite cold, especially in the mornings and at night.', src: ['FAQs: Weather', 'faq.html#weather'] },
    { k: /(locker|valuable|laptop|theft|safe)/, a: 'Lockers are not provided. Please bring only what you need and keep laptops and valuables with you at all times.', src: ['FAQs: Lockers', 'faq.html#lockers'] },
    { k: /(meal|food|breakfast|lunch|dinner|eat|prasad)/, a: 'Meals are served at set times: breakfast 7:30 to 9:00 am, lunch 11:45 am to 1:00 pm, and dinner 6:00 to 7:00 pm. All meals are vegetarian, with evening tea.', src: ['Dining hall', 'ashram.html#dining-hall'] },
    { k: /(offering|abhishek|aarti|arti|sahasranam|sringar|shringar|puja|pooja|seva for)/, a: 'You can make four offerings to Sri Hari: Abhishekam, Aarti, Sahasranama and Sringar. Choose one, pick a date and add your sankalpa on the Make an offering page.', src: ['Make an offering', 'make-offering.html'] },
    { k: /(10be|10 be|80g certificate|tax certificate)/, a: 'You can download your Form 10BE on the Form 10BE page: choose the financial year of your donation and enter the PAN you gave when donating.', src: ['Form 10BE', 'form-10be.html'] },
    { k: /(donat|contribut|80g|10be|tax|receipt)/, a: 'You can donate online towards the Ashram’s causes, once or every month. Donations from India may be eligible under Section 80G, and your Form 10BE can be downloaded from the website.', src: ['Donate', 'donate.html'] },
    { k: /(event|swami|darshan|satsang|retreat|program|sadhana)/, a: 'Om Swami ji meets devotees only on Event dates. Upcoming events include The Children of Tomorrow and Maha Rudra Sadhana; the Events page has every date and how to book.', src: ['Upcoming events', 'events.html'] },
    { k: /(where|location|locat|address|reach|direction|route|get there|how to come|train|bus|taxi|airport|flight|drive)/, a: 'The Ashram is in the Shivalik hills of Himachal Pradesh: Village Shalamu, Post Kargaanu, Distt. Sirmour, H.P. 173223. The Ashram page lists the routes by train, bus and car, along with local taxi contacts.', src: ['Directions', 'ashram.html#directions'] },
    { k: /(open|when can i|visit|book|register|stay|non-event|dates)/, a: 'The Ashram is open during both Events and Non-Events. Om Swami ji meets devotees only on the dates listed under Events. To visit, choose your dates and follow the registration under Events, or the short-term stay on Non-Event days.', src: ['FAQs: Booking your visit', 'faq.html#booking'] },
    { k: /(contact|phone|call|email|mail|speak|talk|help desk)/, a: 'You can write to contact.omswami@gmail.com or call +91 8628 838 088 between 10 AM and 5 PM.', src: ['Contact us', 'contact.html'] },
  ];
  const FALLBACK = { a: 'I’m not sure about that yet. You can write to contact.omswami@gmail.com or call +91 8628 838 088 between 10 AM and 5 PM, and the team will help you.', src: ['Contact us', 'contact.html'] };
  const answer = (q) => {
    const t = q.toLowerCase();
    const hits = KB.filter((e) => e.k.test(t));
    const real = hits.filter((e) => !e.only);
    return real[0] || hits[0] || FALLBACK;
  };

  // ----- DOM -----
  const fab = document.createElement('button');
  fab.className = 'chat-fab'; fab.type = 'button';
  fab.setAttribute('aria-haspopup', 'dialog'); fab.setAttribute('aria-controls', 'chatPanel');
  fab.title = 'Ask the Ashram';
  fab.innerHTML = `${ic('sparkle', 22)}<span class="chat-fab-label">Ask the Ashram</span>`;

  const panel = document.createElement('section');
  panel.className = 'chat-panel'; panel.id = 'chatPanel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Ask the Ashram'); panel.hidden = true;
  panel.innerHTML = `
    <header class="chat-head">
      <span class="chat-avatar" aria-hidden="true"><img src="assets/lotus-mark.svg" width="24" height="16" alt=""></span>
      <div class="chat-title"><h2>Ask the Ashram</h2><p>Answers from our website</p></div>
      <div class="chat-tools">
        <button type="button" class="chat-tool" data-act="new" aria-label="Start a new chat" title="New chat">${ic('refresh')}</button>
        <button type="button" class="chat-tool chat-wide" data-act="wide" aria-label="Expand chat" title="Expand">${ic('expand')}</button>
        <button type="button" class="chat-tool" data-act="close" aria-label="Close chat" title="Close">${ic('x')}</button>
      </div>
    </header>
    <div class="chat-log" role="log" aria-live="polite" aria-relevant="additions"></div>
    <form class="chat-form" novalidate>
      <label class="visually-hidden" for="chatInput">Your question</label>
      <textarea id="chatInput" rows="1" placeholder="Ask about visiting, offerings, events…" autocomplete="off"></textarea>
      <button type="submit" class="chat-send" aria-label="Send" disabled>${ic('send', 18)}</button>
    </form>
    <p class="chat-powered"><a href="https://sitegpt.ai" target="_blank" rel="noopener">Powered by <img src="assets/sitegpt.png" width="16" height="16" alt=""> SiteGPT</a></p>`;
  document.body.append(fab, panel);

  const log = panel.querySelector('.chat-log');
  const form = panel.querySelector('.chat-form');
  const input = panel.querySelector('#chatInput');
  const send = panel.querySelector('.chat-send');
  const wideBtn = panel.querySelector('.chat-wide');
  let busy = false;

  const bubble = (m) => {
    const row = document.createElement('div');
    row.className = `chat-msg ${m.from}`;
    if (m.from === 'bot') {
      row.innerHTML = `<span class="chat-avatar sm" aria-hidden="true"><img src="assets/lotus-mark.svg" width="18" height="12" alt=""></span>
        <div class="chat-bubble"><p>${esc(m.text)}</p>${m.src ? `<a class="chat-src" href="${esc(m.src[1])}">${ic('arrow-up-right', 13)}${esc(m.src[0])}</a>` : ''}</div>`;
    } else {
      row.innerHTML = `<div class="chat-bubble"><p>${esc(m.text)}</p></div>`;
    }
    return row;
  };
  const suggestions = () => {
    const wrap = document.createElement('div');
    wrap.className = 'chat-suggest';
    wrap.innerHTML = `<p class="chat-suggest-label">Try asking</p>` + SUGGESTIONS.map((s) => `<button type="button" class="chat-chip">${esc(s)}</button>`).join('');
    return wrap;
  };
  const render = () => {
    log.innerHTML = '';
    log.append(bubble({ from: 'bot', text: GREETING }));
    state.msgs.forEach((m) => log.append(bubble(m)));
    if (!state.msgs.length) log.append(suggestions());
    panel.querySelector('[data-act="new"]').hidden = !state.msgs.length;
    log.scrollTop = log.scrollHeight;
  };
  const setWide = (on) => {
    state.wide = on; panel.classList.toggle('is-wide', on);
    wideBtn.setAttribute('aria-label', on ? 'Shrink chat' : 'Expand chat'); wideBtn.title = on ? 'Shrink' : 'Expand';
    wideBtn.innerHTML = ic(on ? 'shrink' : 'expand');
  };
  const open = (focus = true) => {
    state.open = true; save();
    panel.hidden = false; fab.hidden = true; document.documentElement.classList.add('chat-open');
    render();
    if (focus) input.focus();
  };
  const close = () => {
    state.open = false; save();
    panel.hidden = true; fab.hidden = false; document.documentElement.classList.remove('chat-open');
    fab.focus();
  };
  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 132) + 'px'; send.disabled = busy || !input.value.trim(); };

  const ask = (text) => {
    text = text.trim(); if (!text || busy) return;
    busy = true;
    state.msgs.push({ from: 'me', text }); save();
    log.querySelector('.chat-suggest')?.remove();
    panel.querySelector('[data-act="new"]').hidden = false;
    log.append(bubble({ from: 'me', text }));
    input.value = ''; autosize();
    const typing = document.createElement('div');
    typing.className = 'chat-msg bot is-typing';
    typing.innerHTML = `<span class="chat-avatar sm" aria-hidden="true"><img src="assets/lotus-mark.svg" width="18" height="12" alt=""></span><div class="chat-bubble" aria-label="Typing"><i></i><i></i><i></i></div>`;
    log.append(typing); log.scrollTop = log.scrollHeight;
    const r = answer(text);
    setTimeout(() => {
      typing.remove();
      const m = { from: 'bot', text: r.a, src: r.src };
      state.msgs.push(m); save();
      log.append(bubble(m)); log.scrollTop = log.scrollHeight;
      busy = false; autosize();
    }, 700 + Math.min(r.a.length * 4, 900));
  };

  fab.addEventListener('click', () => open());
  panel.addEventListener('click', (e) => {
    const chip = e.target.closest('.chat-chip'); if (chip) return ask(chip.textContent);
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') close();
    if (act === 'wide') { setWide(!state.wide); save(); }
    if (act === 'new') { state.msgs = []; save(); render(); input.focus(); }
  });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });

  setWide(!!state.wide);
  if (state.open) open(false);
})();

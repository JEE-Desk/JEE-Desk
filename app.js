/* App shell: router, nav, event delegation, seeding, lock screen, service worker */
const NAV = [['home', 'Home', '<path d="M3 11l9-8 9 8v10a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1z"/>'], ['syllabus', 'Syllabus', '<path d="M4 4h12a4 4 0 014 4v12H8a4 4 0 01-4-4zM8 8h8M8 12h8"/>'], ['mocks', 'Mocks', '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'], ['study', 'Study', '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'], ['more', 'More', '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>']];
const MORE = [['air', 'AIR Predictor', '🎯'], ['coach', 'AI Study Coach', '🧭'], ['state', 'My State', '🧘'], ['analytics', 'Analytics', '📈'], ['mistakes', 'Mistake Book', '📕'], ['revision', 'Revision Centre', '🔁'], ['calendar', 'Calendar & Backlog', '🗓'], ['targets', 'Targets', '🏁'], ['journal', 'Journal', '📝'], ['search', 'Search', '🔎'], ['reports', 'Weekly / Monthly report', '🧾'], ['settings', 'Settings & Backup', '⚙️']];
const TITLES = Object.fromEntries(MORE.map(m => [m[0], m[1]]));

V.more = () => `<div class="card"><div class="list">${MORE.map(m => `<div class="item" data-act="go" data-a="more:${m[0]}"><span style="font-size:1.3em;width:28px">${m[2]}</span><div class="grow t">${m[1]}</div><span class="mut">›</span></div>`).join('')}</div></div><div class="mut" style="text-align:center">Optional online features are labelled “needs internet”.</div>`;

function render() {
  const v = $('#view'), top = v.scrollTop;
  let fn, title = 'JEE DESK', act = '';
  if (R.tab === 'more' && R.sub) { fn = V[R.sub]; title = TITLES[R.sub]; act = '<button class="sec sm" data-act="go" data-a="more:">‹ More</button>'; }
  else { fn = V[R.tab]; }
  try { v.innerHTML = fn(); } catch (e) { v.innerHTML = `<div class="card"><b>Something went wrong</b><div class="mut">${esc(e.message)}</div></div>`; console.error(e); }
  v.scrollTop = top;
  $('#title').textContent = title; $('#topact').innerHTML = act;
  $('#nav').innerHTML = `<div class="in">${NAV.map(n => `<button class="${R.tab === n[0] ? 'on' : ''}" data-act="go" data-a="${n[0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${n[2]}</svg>${n[1]}</button>`).join('')}</div>`;
}
ACT.go = a => { const [t, s] = a.split(':'); R.tab = t; R.sub = s || null; if (t === 'more' && s === 'state') SQ.view = null; closeSheet(); $('#view').scrollTop = 0; render(); };
ACT.closeSheet = () => { closeSheet(); render(); };

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const f = ACT[el.dataset.act]; if (!f) return;
  e.preventDefault(); const r = f(el.dataset.a, el); if (r && r.catch) r.catch(err => { console.error(err); toast('Error: ' + err.message); });
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') ACT.closeSheet(); });

async function seed() {
  if (!DB.all('chapters').length && !DB.setting('seeded', false)) { for (const c of seedChapters()) await DB.put('chapters', c); await DB.setSetting('seeded', true); }
  if (!DB.setting('airSeeded', false)) {
    await DB.put('airdata', { id: 'seed-main26', exam: 'Main', year: 2026, label: 'JEE Main 2026 Session 1, Paper 1', appeared: 1304653, maxMarks: 300, points: [], source: 'Candidates appeared (Session 1 only). Source: https://www.pw.live/iit-jee/exams/jee-mains-2026-results-statistics (secondary; verify at jeemain.nta.nic.in). Final AIR combines sessions, so rank from percentile is approximate.' });
    await DB.put('airdata', { id: 'seed-adv26', exam: 'Advanced', year: 2026, label: 'JEE Advanced 2026', appeared: 179694, maxMarks: 360, points: [], source: 'Official press release: https://jeeadv.ac.in/documents/Result2026PressRelease.pdf (179,694 appeared in both papers; CRL qualifying aggregate 92/360). No marks→rank table seeded, so add one from the official results to enable Advanced estimates.' });
    await DB.setSetting('airSeeded', true);
  }
}

function lockScreen() {
  return new Promise(res => {
    const h = DB.setting('lock', null); if (!h) return res();
    const L = $('#lock'); L.classList.remove('hidden');
    L.innerHTML = `<div class="big">JEE DESK</div><div class="mut">Enter passcode</div><input id="pin" type="password" inputmode="numeric" autocomplete="off"><button id="pinGo">Unlock</button><div class="mut" id="pinErr"></div>`;
    const go = async () => { if (await hashPin($('#pin').value) === h) { L.classList.add('hidden'); L.innerHTML = ''; res(); } else { $('#pinErr').textContent = 'Wrong passcode'; $('#pin').value = ''; } };
    $('#pinGo').onclick = go; $('#pin').onkeydown = e => { if (e.key === 'Enter') go(); };
  });
}

async function checkSW() {
  const el = document.getElementById('swInfo'); if (!el) return;
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
  el.textContent = reg && navigator.serviceWorker.controller ? '✓ Offline mode ready (app files cached on this device).' : 'Offline caching not active yet. Open once online (via https), then reload.';
  const s = document.getElementById('storInfo'); if (s && navigator.storage && navigator.storage.estimate) { const q = await navigator.storage.estimate(); s.textContent = `Storage used: ${(q.usage / 1048576).toFixed(1)} MB`; }
}
const _render = render; render = function () { _render(); if (R.tab === 'more' && R.sub === 'settings') checkSW(); };

(async function boot() {
  try {
    await DB.init(); await seed(); applyTheme();
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
    await lockScreen();
    E.rolloverGoals();
    render();
    if (DB.setting('focus', null)) showFocus();
    setInterval(() => { if (R.tab === 'home' && !$('#sheet').firstChild) { /* refresh countdown minutes */ const k = $('#view'); if (k && !document.activeElement.matches('input,textarea,select')) render(); } }, 60000);
  } catch (e) {
    document.body.innerHTML = `<div style="padding:24px;font-family:sans-serif"><h2>JEE DESK could not start</h2><p>${esc(e.message)}</p><p>If you are in a private browsing tab, open the app in a normal tab or install it to the home screen (private mode blocks local storage).</p></div>`;
  }
})();

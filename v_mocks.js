/* ALLEN mock repository, screenshots, OCR (optional, needs one-time online load of Tesseract.js), analysis */
const MK = { tab: 'list', range: 5 };
const MOCK_TYPES = ['Part Test', 'Major Test', 'Full Syllabus (Main)', 'Full Syllabus (Advanced)', 'Chapter Test', 'Other'];
const MISTAKE_TYPES = ['Conceptual', 'Calculation', 'Formula', 'Misreading', 'Time management', 'Guesswork'];

V.mocks = () => {
  const ms = E.mocks().slice().reverse();
  return `<div class="row between"><h2>ALLEN mock tests</h2><button data-act="editMock" data-a="">+ Add</button></div>
  <div class="tabs">${[['list', 'Tests'], ['analysis', 'Analysis']].map(([k, n]) => `<button class="${MK.tab === k ? 'on' : ''}" data-act="mkTab" data-a="${k}">${n}</button>`).join('')}</div>
  ${MK.tab === 'list' ? (ms.length ? `<div class="card"><div class="list">${ms.map(m => `<div class="item" data-act="viewMock" data-a="${m.id}"><div class="grow"><div class="t">${esc(m.name)}</div><div class="mut">${fmtDate(m.date)} · ${esc(m.type || '')}${m.shotCount ? ' · 📷 ' + m.shotCount : ''}</div></div><div style="text-align:right"><div class="t">${E.mTotal(m) != null ? E.mTotal(m) : '–'}<span class="mut">${m.max ? '/' + m.max : ''}</span></div>${m.rank ? `<div class="mut">Rank ${m.rank}</div>` : ''}</div></div>`).join('')}</div></div>` : `<div class="card empty">No mock tests yet.<br>Tap <b>+ Add</b> to enter one, or attach screenshots from your gallery and let OCR suggest values.</div>`) : mockAnalysis()}`;
};
ACT.mkTab = t => { MK.tab = t; render(); };
ACT.mkRange = r => { MK.range = r === 'all' ? 'all' : +r; render(); };

function mockAnalysis() {
  const ms = E.lastN(MK.range), all = E.mocks();
  if (!all.length) return '<div class="card empty">Add mock tests to see analysis.</div>';
  const L = ms.map(m => (m.date || '').slice(5) || '?');
  const mistakes = E.mistakes();
  const byType = {}; mistakes.forEach(x => byType[x.type] = (byType[x.type] || 0) + 1);
  const byCh = {}; mistakes.forEach(x => { if (x.chapterId) byCh[x.chapterId] = (byCh[x.chapterId] || 0) + 1; });
  const rep = Object.entries(byCh).filter(e => e[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const timed = ms.filter(m => m.timeUsed && m.timeTotal);
  return `<div class="tabs">${[[5, 'Last 5'], [10, 'Last 10'], ['all', 'All time']].map(([k, n]) => `<button class="${MK.range === k ? 'on' : ''}" data-act="mkRange" data-a="${k}">${n}</button>`).join('')}</div>
  <div class="card"><h3>Marks progression</h3>${lineChart([{ name: 'Total', color: 'var(--acc)', pts: ms.map(E.mTotal) }], L)}</div>
  <div class="card"><h3>Subject-wise (% of subject max)</h3>${lineChart(['P', 'C', 'M'].map(s => ({ name: subjName(s), color: subjColor(s), pts: ms.map(m => E.mSubjPct(m, s)) })), L, { min: 0 })}
    <div class="grid3" style="margin-top:8px">${['P', 'C', 'M'].map(s => { const t = E.subjTrend(s), a = avg(ms.map(m => E.mSubjPct(m, s)).filter(v => v != null)); return `<div class="stat"><div class="l" style="color:${subjColor(s)}">${subjName(s)}</div><div class="v">${pct(a)}</div><div class="mut">${t ? (t.delta >= 0 ? '▲ ' : '▼ ') + f1(Math.abs(t.delta)) : 'n/a'}</div></div>`; }).join('')}</div></div>
  <div class="card"><h3>Accuracy & attempt rate</h3>${lineChart([{ name: 'Accuracy %', color: 'var(--ok)', pts: ms.map(E.mAcc) }, { name: 'Attempt %', color: 'var(--warn)', pts: ms.map(E.mAttempt) }], L, { min: 0, max: 100 })}</div>
  <div class="card"><h3>Time management</h3>${timed.length ? `<div class="list">${timed.map(m => `<div class="item"><div class="grow">${esc(m.name)}</div><span class="mut">${m.timeUsed} / ${m.timeTotal} min</span></div>`).join('')}</div>` : '<div class="mut">Enter "time used" on a test to track pacing. Time-management mistakes in the Mistake Book: ' + (byType['Time management'] || 0) + '</div>'}</div>
  <div class="card"><h3>Mistake types (from Mistake Book)</h3>${mistakes.length ? barChart(MISTAKE_TYPES.map(t => ({ label: t.slice(0, 5), value: byType[t] || 0 }))) + `<div class="mut">Conceptual ${byType.Conceptual || 0} · Calculation ${byType.Calculation || 0} · Misreading ${byType.Misreading || 0} · Guesswork ${byType.Guesswork || 0}</div>` : '<div class="empty">Log mistakes in the Mistake Book (More) to see conceptual / calculation / silly breakdown.</div>'}</div>
  <div class="card"><h3>Repeated-mistake chapters</h3>${rep.length ? `<div class="list">${rep.map(([id, n]) => `<div class="item"><div class="grow">${esc(chapName(id))}</div><span class="pill bad">${n} mistakes</span></div>`).join('')}</div>` : '<div class="empty">No chapter has 2+ logged mistakes yet.</div>'}</div>
  <div class="card"><h3>Weak vs strong (from your data)</h3><div class="mut">Weak</div>${E.weakChapters().slice(0, 5).map(w => `<div class="sm">• ${esc(w.c.name)} — ${esc(w.why.join(', '))}</div>`).join('') || '<div class="mut">None identified yet</div>'}<div class="mut" style="margin-top:8px">Strong</div>${E.strongChapters().slice(0, 5).map(c => `<div class="sm">• ${esc(c.name)}</div>`).join('') || '<div class="mut">None identified yet</div>'}</div>`;
}

/* ---- create / edit ---- */
ACT.editMock = async (id, prefill) => {
  const m = id ? DB.get('mocks', id) : Object.assign({ date: today(), type: 'Part Test', max: 300 }, prefill || {});
  const chOpts = DB.all('chapters').map(c => [c.id, subjName(c.subj).slice(0, 3) + ' · ' + c.name]);
  const msel = (id, sel) => `<select id="${id}" multiple size="4">${chOpts.map(([v, t]) => `<option value="${v}" ${(sel || []).includes(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  window._mockPending = window._mockPending || [];
  openSheet(`<div class="row between"><h2>${id ? 'Edit' : 'New'} mock test</h2><button class="ghost" data-act="closeSheet">Cancel</button></div>
  ${prefill && prefill._ocr ? '<div class="warnbox">Values below were read by OCR and may be wrong. Check every field before saving.</div>' : ''}
  ${field('Test name', 'm_name', m.name || '')}
  <div class="grid2">${field('Date', 'm_date', m.date || today(), 'date')}${select('Type', 'm_type', MOCK_TYPES, m.type)}</div>
  <div class="grid3">${field('Max marks', 'm_max', m.max ?? '', 'number', 'inputmode="decimal"')}${field('Total', 'm_total', m.total ?? '', 'number', 'inputmode="decimal"')}${field('Percentile', 'm_pctl', m.percentile ?? '', 'number', 'inputmode="decimal"')}</div>
  <div class="grid3">${field('Physics', 'm_P', m.P ?? '', 'number', 'inputmode="decimal"')}${field('Chemistry', 'm_C', m.C ?? '', 'number', 'inputmode="decimal"')}${field('Maths', 'm_M', m.M ?? '', 'number', 'inputmode="decimal"')}</div>
  <div class="grid3">${field('Correct', 'm_cor', m.correct ?? '', 'number', 'inputmode="numeric"')}${field('Incorrect', 'm_wr', m.wrong ?? '', 'number', 'inputmode="numeric"')}${field('Unattempted', 'm_un', m.unatt ?? '', 'number', 'inputmode="numeric"')}</div>
  <div class="grid3">${field('Rank', 'm_rank', m.rank ?? '', 'number', 'inputmode="numeric"')}${field('Out of', 'm_rankOf', m.rankOf ?? '', 'number', 'inputmode="numeric"')}${field('Time used (min)', 'm_tu', m.timeUsed ?? '', 'number')}</div>
  ${field('Test duration (min)', 'm_tt', m.timeTotal ?? '', 'number')}
  <label>Weak chapters in this test (multi-select)</label>${msel('m_weak', m.weakCh)}
  <label>Strong chapters in this test</label>${msel('m_strong', m.strongCh)}
  ${area('Notes', 'm_note', m.note || '')}
  <p class="mut">Leave Total blank to auto-sum subject marks.</p>
  <button style="width:100%" data-act="saveMock" data-a="${id || ''}">Save test</button>
  ${id ? `<button class="dng" style="width:100%;margin-top:8px" data-act="delMock" data-a="${id}">Delete test</button>` : ''}`, true);
};
ACT.saveMock = async id => {
  const n = k => num(val(k)), name = val('m_name').trim();
  if (!name) return toast('Enter a test name');
  const old = id ? DB.get('mocks', id) : {};
  const sel = i => [...document.getElementById(i).selectedOptions].map(o => o.value);
  const m = Object.assign({}, old, { name, date: val('m_date'), type: val('m_type'), max: n('m_max'), total: n('m_total'), percentile: n('m_pctl'), P: n('m_P'), C: n('m_C'), M: n('m_M'), correct: n('m_cor'), wrong: n('m_wr'), unatt: n('m_un'), rank: n('m_rank'), rankOf: n('m_rankOf'), timeUsed: n('m_tu'), timeTotal: n('m_tt'), weakCh: sel('m_weak'), strongCh: sel('m_strong'), note: val('m_note'), created: old.created || Date.now() });
  if (m.total == null && (m.P != null || m.C != null || m.M != null)) m.total = (m.P || 0) + (m.C || 0) + (m.M || 0);
  if (m.max && m.total != null && m.total > m.max) return toast('Total is above max marks — check values');
  await DB.put('mocks', m);
  const pend = window._mockPending || []; window._mockPending = [];
  for (const p of pend) await DB.put('shots', { id: DB.uid(), ref: m.id, kind: 'mock', note: p.note || '', name: p.name, type: p.type, added: Date.now(), buf: p.buf });
  if (pend.length) { m.shotCount = (await DB.shotsFor(m.id)).length; await DB.put('mocks', m); }
  closeSheet(); toast('Saved'); render();
};
ACT.delMock = id => confirmBox('Delete this test and its screenshots?', async () => { for (const s of await DB.shotsFor(id)) await DB.del('shots', s.id); await DB.del('mocks', id); closeSheet(); render(); }, 'Delete');

/* ---- view test + screenshot gallery ---- */
ACT.viewMock = async id => {
  const m = DB.get('mocks', id), shots = await DB.shotsFor(id);
  window._urls = (window._urls || []); window._urls.forEach(u => URL.revokeObjectURL(u)); window._urls = [];
  const urls = shots.map(s => { const u = urlFor(s); window._urls.push(u); return u; });
  openSheet(`<div class="row between"><h2>${esc(m.name)}</h2><button class="ghost" data-act="closeSheet">Close</button></div>
  <div class="mut">${fmtDate(m.date)} · ${esc(m.type || '')}</div>
  <div class="grid3" style="margin:10px 0">${[['Total', E.mTotal(m) != null ? E.mTotal(m) + (m.max ? '/' + m.max : '') : '–'], ['Physics', m.P ?? '–'], ['Chem', m.C ?? '–'], ['Maths', m.M ?? '–'], ['Accuracy', pct(E.mAcc(m))], ['Attempt', pct(E.mAttempt(m))], ['✓ / ✗ / –', [m.correct ?? '–', m.wrong ?? '–', m.unatt ?? '–'].join(' / ')], ['Rank', m.rank ? m.rank + (m.rankOf ? '/' + m.rankOf : '') : '–'], ['Percentile', m.percentile ?? '–']].map(([l, v]) => `<div class="stat"><div class="l">${l}</div><div class="v" style="font-size:1em">${v}</div></div>`).join('')}</div>
  ${m.note ? `<div class="card sm">${esc(m.note)}</div>` : ''}
  <div class="row between"><h3 style="margin:0">Screenshots (${shots.length})</h3><div class="row"><button class="sm sec" data-act="ocrPick" data-a="${id}">Read with OCR</button><button class="sm" data-act="addShots" data-a="${id}">+ Add</button></div></div>
  <input type="file" id="shotIn" accept="image/*" multiple class="hidden">
  <div class="shots" style="margin-top:8px">${shots.map((s, i) => `<img src="${urls[i]}" data-act="viewShot" data-a="${s.id}" alt="">`).join('') || '<div class="empty" style="grid-column:1/-1">No screenshots yet</div>'}</div>
  <div class="row" style="margin-top:14px"><button class="sec" style="flex:1" data-act="editMock" data-a="${id}">Edit</button></div>`, true);
};
function pickFiles(multi, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = !!multi; i.style.display = 'none'; document.body.appendChild(i);
  i.onchange = async () => { const fs = [...i.files]; i.remove(); if (fs.length) cb(fs); }; i.click();
}
ACT.addShots = id => pickFiles(true, async files => {
  for (const f of files) await DB.put('shots', { id: DB.uid(), ref: id, kind: 'mock', note: '', name: f.name, type: f.type || 'image/jpeg', added: Date.now(), buf: await readFileBuf(f) });
  const m = DB.get('mocks', id); m.shotCount = (await DB.shotsFor(id)).length; await DB.put('mocks', m); toast(files.length + ' screenshot(s) stored'); ACT.viewMock(id); render();
});
ACT.viewShot = async sid => {
  const s = await DB.shotGet(sid), u = urlFor(s);
  const back = s.kind === 'mock' ? `data-act="viewMock" data-a="${s.ref}"` : 'data-act="closeSheet"';
  openSheet(`<div class="row between"><button class="ghost" ${back}>← Back</button><button class="dng sm" data-act="delShot" data-a="${sid}">Delete</button></div><img src="${u}" style="width:100%;border-radius:12px;margin:8px 0">${area('Note on this screenshot', 'sh_note', s.note)}<button style="width:100%" data-act="saveShotNote" data-a="${sid}">Save note</button>`, true);
};
ACT.saveShotNote = async sid => { const s = await DB.shotGet(sid); s.note = val('sh_note'); await DB.put('shots', s); toast('Note saved'); };
ACT.delShot = sid => confirmBox('Delete this screenshot?', async () => { const s = await DB.shotGet(sid); await DB.del('shots', sid); if (s.kind === 'mock') { const m = DB.get('mocks', s.ref); if (m) { m.shotCount = (await DB.shotsFor(m.id)).length; await DB.put('mocks', m); } ACT.viewMock(s.ref); } else closeSheet(); render(); }, 'Delete');

/* ---- OCR ---- */
let _tess = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve();
  if (!navigator.onLine) return Promise.reject(new Error('offline'));
  return _tess || (_tess = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.onload = res; s.onerror = () => { _tess = null; rej(new Error('load failed')); }; document.head.appendChild(s); }));
}
/* Heuristic parser — returns only what it can find, always shown for confirmation */
function parseOCR(text) {
  const out = {}, t = text.replace(/[|]/g, ' ').replace(/\r/g, '');
  const grab = (re) => { const m = t.match(re); return m ? parseFloat(m[1]) : null; };
  const nm = t.split('\n').map(x => x.trim()).find(x => /(test|ATS|AIATS|JEE|major|part|CT|PT)/i.test(x) && x.length > 4 && x.length < 70); if (nm) out.name = nm;
  const dm = t.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](20\d{2})/); if (dm) out.date = `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
  let v;
  if ((v = grab(/phys\w*[^\d\-]{0,12}(-?\d{1,3})/i)) != null) out.P = v;
  if ((v = grab(/chem\w*[^\d\-]{0,12}(-?\d{1,3})/i)) != null) out.C = v;
  if ((v = grab(/math\w*[^\d\-]{0,12}(-?\d{1,3})/i)) != null) out.M = v;
  const tm = t.match(/(?:total|score|marks)[^\d\-]{0,12}(-?\d{1,3})\s*[\/ ]\s*(\d{2,3})/i); if (tm) { out.total = +tm[1]; out.max = +tm[2]; }
  if ((v = grab(/rank[^\d]{0,12}(\d{1,6})/i)) != null) out.rank = v;
  if ((v = grab(/percentile[^\d]{0,12}(\d{1,3}(?:\.\d+)?)/i)) != null) out.percentile = v;
  if ((v = grab(/correct[^\d]{0,12}(\d{1,3})/i)) != null) out.correct = v;
  if ((v = grab(/(?:incorrect|wrong)[^\d]{0,12}(\d{1,3})/i)) != null) out.wrong = v;
  if ((v = grab(/un-?attempted[^\d]{0,12}(\d{1,3})/i)) != null) out.unatt = v;
  return out;
}
ACT.ocrPick = mockId => pickFiles(false, async files => runOCR(files[0], mockId));
async function runOCR(file, mockId) {
  openSheet(`<h2>Reading screenshot…</h2><p class="mut" id="ocrst">Loading OCR engine (needs internet the first time; cached afterwards).</p>`);
  const buf = await readFileBuf(file);
  try {
    await loadTesseract();
    const worker = await Tesseract.createWorker('eng', 1, { logger: m => { const e = $('#ocrst'); if (e && m.progress != null) e.textContent = (m.status || '') + ' ' + Math.round(m.progress * 100) + '%'; } });
    const r = await worker.recognize(new Blob([buf], { type: file.type }));
    await worker.terminate();
    const parsed = parseOCR(r.data.text); parsed._ocr = true;
    window._mockPending = [{ name: file.name, type: file.type, buf, note: '' }];
    if (mockId) { const m = DB.get('mocks', mockId); Object.keys(parsed).forEach(k => { if (k !== '_ocr' && m[k] == null) m[k] = parsed[k]; }); window._mockPending = []; await DB.put('shots', { id: DB.uid(), ref: mockId, kind: 'mock', note: '', name: file.name, type: file.type, added: Date.now(), buf }); m.shotCount = (await DB.shotsFor(mockId)).length; ACT.editMock(mockId, null); const mm = Object.assign({}, m, parsed); await DB.put('mocks', m); ACT.editMock(mockId); toast('Screenshot saved. Review the fields.'); }
    else ACT.editMock('', parsed);
  } catch (e) {
    window._mockPending = [{ name: file.name, type: file.type, buf, note: '' }];
    openSheet(`<h2>OCR unavailable</h2><p>${navigator.onLine ? 'The OCR engine could not load.' : 'You are offline, and the OCR engine has not been cached yet.'} The screenshot will still be stored — enter the numbers manually.</p><button style="width:100%" data-act="editMock" data-a="">Continue with manual entry</button>`);
  }
}
ACT.newFromShot = () => pickFiles(false, f => runOCR(f[0], null));

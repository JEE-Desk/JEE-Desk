/* More menu part 1: AIR predictor, Coach, My State, Analytics */

/* ================= AIR PREDICTOR ================= */
const AIRX = { tab: 'est' };
const airLog = () => DB.setting('airlog', []);
V.air = () => {
  const tg = E.targets(), log = airLog().slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const sets = E.airData();
  return `<div class="tabs">${[['est', 'Estimate'], ['data', 'Reference data'], ['hist', 'History']].map(([k, n]) => `<button class="${AIRX.tab === k ? 'on' : ''}" data-act="airTab" data-a="${k}">${n}</button>`).join('')}</div>` + ({ est: airEst, data: airData, hist: airHist })[AIRX.tab]();
};
ACT.airTab = t => { AIRX.tab = t; render(); };
function airEst() {
  const r = window._airRes, I = window._airIn || { exam: 'Main', max: 300, date: today() };
  return `<div class="card"><h3>Profile</h3><div class="mut">Category: General (GC) · Gender: Boy · Target: JEE 2028.<br>Category and gender are not used to adjust the estimate. AIR (the open all-India rank) is computed on all candidates together, so neither changes it.</div></div>
  <div class="card"><h3>Enter a score</h3>${select('Exam type', 'a_exam', [['Main', 'JEE Main (NTA)'], ['Advanced', 'JEE Advanced']], I.exam)}
  <div class="grid2">${field('Marks', 'a_marks', I.marks ?? '', 'number', 'inputmode="decimal"')}${field('Max marks', 'a_max', I.max ?? 300, 'number')}</div>
  <div class="grid2">${field('NTA-style percentile (if known)', 'a_pc', I.pc ?? '', 'number', 'inputmode="decimal"')}${field('Test date', 'a_date', I.date, 'date')}</div>
  ${field('Label (e.g. ALLEN AIATS-3)', 'a_label', I.label || '')}
  <button style="width:100%;margin-top:12px" data-act="airCalc">Estimate</button></div>
  ${r ? airResult(r) : ''}
  <div class="warnbox">An ALLEN test rank is a rank among ALLEN students for that test. It is <b>not</b> an actual JEE AIR and is never used as one here. Estimates use only the reference data on the Reference data tab, and show no result where data is missing.</div>
  ${airTarget()}`;
}
function airResult(r) {
  const e = r.est;
  return `<div class="card"><h3>Estimated AIR range</h3>${e.low != null ? `<div class="big">${e.low.toLocaleString()} – ${e.high.toLocaleString()}</div>` : '<div class="big">No estimate</div>'}
  ${e.res.map(x => `<div class="sm" style="margin-top:8px"><b>${esc(x.label)}</b> (data year ${x.year}): ~${x.rank.toLocaleString()}<div class="mut">${esc(x.how)}</div></div>`).join('')}
  ${e.notes.map(n => `<div class="mut" style="margin-top:6px">${esc(n)}</div>`).join('')}
  ${e.res.length ? '' : '<div class="mut" style="margin-top:8px">No reference dataset matches this input. For percentile → rank, add a Main dataset with the number of candidates. For marks → rank, add official marks-vs-rank points (Reference data tab).</div>'}
  <div class="mut" style="margin-top:10px">Uncertainty: it is high. Different years differ in difficulty and normalisation, mock marks are not exam marks, and a single-session candidate count is not the full-year pool. Treat the range as a rough guide.</div></div>`;
}
ACT.airCalc = async () => {
  const exam = val('a_exam'), marks = num(val('a_marks')), max = num(val('a_max')), pc = num(val('a_pc'));
  window._airIn = { exam, marks, max, pc, date: val('a_date'), label: val('a_label') };
  if (marks == null && pc == null) return toast('Enter marks or percentile');
  if (pc != null && (pc < 0 || pc > 100)) return toast('Percentile must be 0–100');
  const est = E.estimateAIR({ exam, marks, max, percentile: pc });
  window._airRes = { est };
  const log = airLog(); log.push({ id: DB.uid(), exam, marks, max, percentile: pc, date: val('a_date'), label: val('a_label'), low: est.low, high: est.high }); await DB.setSetting('airlog', log);
  render();
};
function airTarget() {
  const tg = E.targets(); if (!tg.air) return `<div class="card"><h3>Target AIR</h3><div class="mut">Set a target AIR in More → Targets to see required marks/percentile.</div></div>`;
  const req = E.requiredFor(+tg.air);
  return `<div class="card"><h3>Target AIR ≤ ${(+tg.air).toLocaleString()}</h3>${req.length ? req.map(r => `<div class="row between sm" style="margin:6px 0"><span>${esc(r.label)}</span><b>${r.kind === 'percentile' ? f1(r.v) + ' percentile' : f1(r.v) + ' marks'}</b></div>`).join('') + '<div class="mut">Requirements are derived from your reference data only, so they are approximate.</div>' : '<div class="mut">Add reference data to compute what the target needs.</div>'}</div>`;
}
function airHist() {
  const l = airLog().slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const pc = l.filter(x => x.percentile != null), mk = l.filter(x => x.marks != null && x.max);
  return `<div class="card"><h3>Percentile over time</h3>${lineChart([{ name: 'Percentile', color: 'var(--ok)', pts: pc.map(x => x.percentile) }], pc.map(x => (x.date || '').slice(5)), { min: 0, max: 100 })}</div>
  <div class="card"><h3>Marks over time (% of max)</h3>${lineChart([{ name: 'Score %', color: 'var(--acc)', pts: mk.map(x => x.marks / x.max * 100) }], mk.map(x => (x.date || '').slice(5)))}</div>
  <div class="card"><h3>Marks vs percentile</h3>${l.filter(x => x.marks != null && x.percentile != null).map(x => `<div class="row between sm" style="margin:5px 0"><span>${esc(x.label || fmtDate(x.date))}</span><b>${x.marks}/${x.max} → ${x.percentile}%ile</b></div>`).join('') || '<div class="empty">Enter both marks and percentile to build your own marks↔percentile picture.</div>'}</div>
  <div class="card"><h3>Entries</h3><div class="list">${l.slice().reverse().map(x => `<div class="item"><div class="grow"><div class="t">${esc(x.label || x.exam)}</div><div class="mut">${fmtDate(x.date)} · ${x.exam} · ${x.marks ?? '–'}/${x.max ?? '–'} · ${x.percentile ?? '–'}%ile${x.low != null ? ' · est ' + x.low.toLocaleString() + '–' + x.high.toLocaleString() : ''}</div></div><button class="sm sec" data-act="delAirLog" data-a="${x.id}">✕</button></div>`).join('') || '<div class="empty">No entries yet.</div>'}</div></div>`;
}
ACT.delAirLog = async id => { await DB.setSetting('airlog', airLog().filter(x => x.id !== id)); render(); };
function airData() {
  return `<div class="card"><h3>Reference datasets</h3><div class="mut">Only data you can verify belongs here. Seeded entries come from the official/press sources listed. Add official marks → rank tables yourself from the NTA / JEE Advanced results documents.</div>
  <div class="list">${E.airData().map(d => `<div class="item"><div class="grow"><div class="t">${esc(d.label)}</div><div class="mut">${d.exam} · year ${d.year}${d.appeared ? ' · ' + d.appeared.toLocaleString() + ' appeared' : ''}${d.points ? ' · ' + d.points.length + ' marks→rank points' : ''}<br>${esc(d.source || '')}</div></div><button class="sm sec" data-act="editAirSet" data-a="${d.id}">Edit</button></div>`).join('')}</div>
  <button style="width:100%;margin-top:10px" data-act="editAirSet" data-a="">+ Add dataset</button></div>`;
}
ACT.editAirSet = id => {
  const d = id ? DB.get('airdata', id) : { exam: 'Main', year: new Date().getFullYear(), label: '', appeared: '', maxMarks: 300, points: [], source: '' };
  openSheet(`<h2>${id ? 'Edit' : 'Add'} dataset</h2>${select('Exam', 'ad_exam', ['Main', 'Advanced'], d.exam)}<div class="grid2">${field('Data year', 'ad_year', d.year, 'number')}${field('Max marks', 'ad_max', d.maxMarks ?? '', 'number')}</div>${field('Label', 'ad_label', d.label)}${field('Candidates appeared', 'ad_app', d.appeared ?? '', 'number')}
  ${area('Marks → rank points, one per line as "marks,rank" (official data only)', 'ad_pts', (d.points || []).map(p => p.marks + ',' + p.rank).join('\n'))}${field('Source (URL or document)', 'ad_src', d.source || '')}
  <button style="width:100%;margin-top:10px" data-act="saveAirSet" data-a="${id || ''}">Save</button>${id ? `<button class="dng" style="width:100%;margin-top:8px" data-act="delAirSet" data-a="${id}">Delete</button>` : ''}`);
};
ACT.saveAirSet = async id => {
  const pts = val('ad_pts').split('\n').map(l => l.split(',').map(x => parseFloat(x.trim()))).filter(p => p.length >= 2 && !isNaN(p[0]) && !isNaN(p[1])).map(p => ({ marks: p[0], rank: p[1] }));
  await DB.put('airdata', Object.assign(id ? DB.get('airdata', id) : {}, { exam: val('ad_exam'), year: +val('ad_year'), label: val('ad_label') || val('ad_exam') + ' ' + val('ad_year'), appeared: num(val('ad_app')), maxMarks: num(val('ad_max')), points: pts, source: val('ad_src') }));
  closeSheet(); render();
};
ACT.delAirSet = id => confirmBox('Delete this dataset?', async () => { await DB.del('airdata', id); closeSheet(); render(); }, 'Delete');

/* ================= COACH ================= */
V.coach = () => {
  const goals = E.todayGoals(), backlog = DB.all('goals').filter(g => g.status === 'missed' && !g.rescheduled), st = E.latestState();
  const ep = DB.setting('aiEndpoint', '');
  return `<div class="card"><div class="row between"><h3>Today's plan</h3><button class="sm" data-act="genGoals2">${goals.length ? 'Regenerate' : 'Generate'}</button></div>
  <div class="mut">Offline rule-based coach using your syllabus, mocks, mistakes, study hours and ${st ? 'your latest check-in (' + fmtTime(st.ts) + ')' : 'no recent check-in (do My State for tuned goals)'}.</div></div>
  ${goals.map(goalCard).join('') || '<div class="card empty">No goals yet.</div>'}
  <div class="card"><h3>Backlog (${backlog.length})</h3>${backlog.length ? `<div class="list">${backlog.map(g => `<div class="item"><div class="grow"><div class="t">${esc(g.title)}</div><div class="mut">${fmtDate(g.date)} · ${g.minutes} min</div></div></div>`).join('')}</div><div class="mut">These are carried into the matching slot in the next plan, at no more than the original time, and then replaced. Items never picked up within 5 days are parked, so the backlog cannot grow without limit.</div>` : '<div class="mut">Nothing pending.</div>'}</div>
  <div class="card"><h3>Optional online AI <span class="pill warn">needs internet</span></h3><div class="mut">Sends a compact summary of your stats to a backend <b>you</b> host (so no API key lives in this app) and shows its reply. Leave empty to stay fully offline.</div>${field('Backend URL (POST, returns {"reply": "..."})', 'ai_url', ep, 'url')}<div class="row" style="margin-top:8px"><button class="sec" style="flex:1" data-act="saveAI">Save</button><button style="flex:1" data-act="askAI">Ask</button></div><div id="aiOut" class="sm" style="margin-top:8px;white-space:pre-wrap"></div></div>`;
};
function goalCard(g) {
  const col = { done: 'ok', rejected: 'bad', accepted: 'acc' }[g.status] || '';
  return `<div class="card"><div class="row between"><div class="t">${esc(g.title)}</div><span class="pill ${col}">${g.status}</span></div>
  <div class="mut" style="margin:4px 0">${slotName(g.slot)} · ${g.minutes} min · priority ${g.priority}${g.carried ? ' · carried over' : ''}</div>
  <div class="sm"><b>Why:</b> ${esc(g.why)}</div><div class="sm"><b>Benefit:</b> ${esc(g.benefit)}</div><div class="sm"><b>Complete:</b> ${esc(g.deliverable)}</div>
  <div class="row wrap" style="margin-top:10px">${g.status === 'proposed' ? `<button class="sm" data-act="goalSet" data-a="${g.id}|accepted">Accept</button>` : ''}<button class="sm sec" data-act="goalEdit" data-a="${g.id}">Modify</button>${g.status !== 'rejected' ? `<button class="sm sec" data-act="goalSet" data-a="${g.id}|rejected">Reject</button>` : `<button class="sm sec" data-act="goalSet" data-a="${g.id}|proposed">Restore</button>`}<button class="sm ${g.status === 'done' ? 'sec' : ''}" data-act="goalDone" data-a="${g.id}">${g.status === 'done' ? 'Undo done' : 'Mark done'}</button></div></div>`;
}
ACT.genGoals2 = async () => { await E.generateGoals(true); render(); };
ACT.goalSet = async a => { const [id, s] = a.split('|'); const g = DB.get('goals', id); g.status = s; await DB.put('goals', g); render(); };
ACT.goalEdit = id => { const g = DB.get('goals', id); openSheet(`<h2>Modify goal</h2>${field('Title', 'g_t', g.title)}${field('Minutes', 'g_m', g.minutes, 'number')}${select('Priority', 'g_p', ['High', 'Medium', 'Low'], g.priority)}<button style="width:100%;margin-top:10px" data-act="saveGoal" data-a="${id}">Save</button>`); };
ACT.saveGoal = async id => { const g = DB.get('goals', id); g.title = val('g_t'); g.minutes = Math.max(5, num(val('g_m')) || g.minutes); g.priority = val('g_p'); if (g.status === 'proposed') g.status = 'accepted'; await DB.put('goals', g); closeSheet(); render(); };
ACT.saveAI = async () => { await DB.setSetting('aiEndpoint', val('ai_url').trim()); toast('Saved'); };
ACT.askAI = async () => {
  const url = val('ai_url').trim(), out = $('#aiOut'); if (!url) return toast('Add a backend URL first');
  if (!navigator.onLine) { out.textContent = 'You are offline. The offline coach above still works.'; return; }
  out.textContent = 'Asking…';
  try {
    const ms = E.mocks().slice(-5).map(m => ({ date: m.date, total: E.mTotal(m), max: m.max, P: m.P, C: m.C, M: m.M, acc: E.mAcc(m) }));
    const payload = { syllabus: Math.round(E.overallProg()), weekHours: +hrs(E.secsWeek()).toFixed(1), mocks: ms, weak: E.weakChapters().slice(0, 5).map(w => w.c.name), state: E.latestState() };
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json(); out.textContent = j.reply || JSON.stringify(j);
  } catch (e) { out.textContent = 'Request failed: ' + e.message + '. The backend must allow CORS from this app.'; }
};

/* ================= MY STATE ================= */
const SQ = { cur: null };
const TROUBLES = ['Concepts not clear', 'Too many backlogs', 'Low mock scores', 'Silly mistakes', 'Time management', 'Distractions / phone', 'Low motivation', 'Comparison with others', 'Family / social pressure', 'Health / tiredness', 'Nothing in particular'];
V.state = () => {
  const hist = E.states().slice().reverse(), c = SQ.cur || {};
  if (SQ.view) return stateResult(SQ.view);
  return `<div class="card"><h3>Check-in <span class="mut">(as often as you like)</span></h3>
  ${[['energy', '1. How is my energy today?', ['drained', 'great']], ['focus', '2. How focused am I?', ['scattered', 'sharp']], ['confidence', '3. How confident am I about JEE preparation?', ['not at all', 'very']], ['stress', '4. How stressed am I about studies?', ['calm', 'very stressed']], ['sleep', '5. How was my sleep?', ['poor', 'great']]].map(([k, q, lab]) => `<label>${q}</label>${rating('s_' + k, 5, c[k], lab)}`).join('')}
  ${select('6. How much time can I realistically study today?', 's_min', [[0, '— choose —'], [60, '1 hour'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours'], [300, '5 hours'], [360, '6 hours'], [480, '8 hours'], [600, '10+ hours']], c.minutes || 0)}
  <label>7. Which subject feels difficult? (select any)</label>${chips('s_diff', ['Physics', 'Chemistry', 'Mathematics'], c.difficult || [])}
  <label>8. Am I understanding concepts?</label>${rating('s_understand', 5, c.understand, ['not really', 'clearly'])}
  <label>9. Am I able to solve questions?</label>${rating('s_solving', 5, c.solving, ['not able', 'comfortably'])}
  <label>10. Am I satisfied with my progress?</label>${rating('s_satisfied', 5, c.satisfied, ['not at all', 'very'])}
  <label>11. What is troubling me most right now? (select any)</label>${chips('s_trouble', TROUBLES, c.trouble || [])}
  ${area('More about what is troubling me (optional)', 's_ttext', c.troubleText || '')}${area('12. What do I want to accomplish next? (optional)', 's_next', c.next || '')}
  <button style="width:100%;margin-top:12px" data-act="stateSubmit">Submit check-in</button></div>
  <div class="card"><h3>Patterns</h3>${E.statePatterns().map(p => `<div class="sm" style="margin:5px 0">• ${esc(p)}</div>`).join('')}</div>
  <div class="card"><h3>History (${hist.length})</h3>${hist.length >= 2 ? `<div class="mut">Trend</div>${lineChart([['energy', 'Energy', 'var(--ok)'], ['focus', 'Focus', 'var(--acc)'], ['stress', 'Stress', 'var(--bad)'], ['sleep', 'Sleep', 'var(--warn)']].map(([k, n, col]) => ({ name: n, color: col, pts: E.states().slice(-14).map(s => s[k]) })), E.states().slice(-14).map(s => dkey(s.ts).slice(5)), { min: 1, max: 5 })}` : ''}
  <div class="list">${hist.map(h => `<div class="item" data-act="viewState" data-a="${h.id}"><div class="grow"><div class="t">${fmtTime(h.ts)}</div><div class="mut">E${h.energy} F${h.focus} C${h.confidence} S${h.stress} Sl${h.sleep}</div></div><span class="pill acc">${h.intensity || ''}</span></div>`).join('') || '<div class="empty">No check-ins yet.</div>'}</div>
  ${hist.length >= 2 ? '<button class="sec" style="width:100%;margin-top:8px" data-act="cmpState">Compare two check-ins</button>' : ''}</div>`;
};
ACT.chip = (a, el) => { el.classList.toggle('on'); };
ACT.stateSubmit = async () => {
  const R2 = window._rate || {}, g = k => R2['s_' + k] || (document.querySelector(`[data-rate="s_${k}"] .on`) ? +document.querySelector(`[data-rate="s_${k}"] .on`).textContent : 0);
  const sel = id => [...document.querySelectorAll(`[data-chips="${id}"] .on`)].map(b => b.dataset.a);
  const miss = ['energy', 'focus', 'confidence', 'stress', 'sleep', 'understand', 'solving', 'satisfied'].filter(k => !g(k));
  if (miss.length) return toast('Please rate: ' + miss.join(', '));
  const s = { id: DB.uid(), ts: Date.now(), energy: g('energy'), focus: g('focus'), confidence: g('confidence'), stress: g('stress'), sleep: g('sleep'), minutes: +val('s_min'), difficult: sel('s_diff'), understand: g('understand'), solving: g('solving'), satisfied: g('satisfied'), trouble: sel('s_trouble'), troubleText: val('s_ttext'), next: val('s_next') };
  const a = E.analyseState(s); s.intensity = a.intensity; s.analysis = a;
  await DB.put('states', s); window._rate = {}; SQ.view = s.id; render();
};
function stateResult(id) {
  const s = DB.get('states', id), a = s.analysis || E.analyseState(s);
  return `<div class="row between"><h2>Your state</h2><button class="ghost" data-act="stateBack">Done</button></div><div class="mut">${fmtTime(s.ts)}</div>
  <div class="card"><h3>Summary</h3><div>${esc(a.summary)}</div></div>
  <div class="card"><h3>Suggested intensity</h3><div class="big">${a.intensity}</div><div class="mut">${esc(a.rationale)}${s.minutes ? ' Of your ' + s.minutes + ' min, plan about ' + a.budget + ' min.' : ''}</div></div>
  <div class="card"><h3>Realistic goals</h3>${a.goals.map(x => `<div class="sm">• ${esc(x)}</div>`).join('')}${s.next ? `<div class="mut" style="margin-top:8px">You wrote: "${esc(s.next)}"</div>` : ''}</div>
  <div class="card"><h3>Subject priorities</h3>${a.priorities.map((x, i) => `<div class="sm">${i + 1}. ${x}</div>`).join('')}</div>
  <div class="card"><h3>Practical advice</h3>${a.advice.map(x => `<div class="sm">• ${esc(x)}</div>`).join('')}${a.care ? `<div class="warnbox">${esc(a.care)}</div>` : ''}</div>
  <div class="card"><div>${esc(a.encouragement)}</div><div class="mut" style="margin-top:8px">This is a study-planning aid, not a medical or mental-health assessment.</div></div>
  <button style="width:100%" data-act="coachFromState">Build today's plan from this</button><button class="dng sm" style="margin-top:10px" data-act="delState" data-a="${id}">Delete this check-in</button>`;
}
ACT.stateBack = () => { SQ.view = null; SQ.cur = null; render(); };
ACT.viewState = id => { SQ.view = id; render(); };
ACT.coachFromState = async () => { SQ.view = null; await E.generateGoals(true); R.sub = 'coach'; render(); };
ACT.delState = id => confirmBox('Delete this check-in?', async () => { await DB.del('states', id); SQ.view = null; render(); }, 'Delete');
ACT.cmpState = () => {
  const l = E.states().slice().reverse(), o = l.map((s, i) => [s.id, fmtTime(s.ts)]);
  openSheet(`<h2>Compare check-ins</h2>${select('A', 'cmpA', o, l[1] ? l[1].id : l[0].id)}${select('B', 'cmpB', o, l[0].id)}<button style="width:100%;margin-top:10px" data-act="doCmp">Compare</button><div id="cmpOut"></div>`);
};
ACT.doCmp = () => {
  const a = DB.get('states', val('cmpA')), b = DB.get('states', val('cmpB')), rows = [['energy', 'Energy'], ['focus', 'Focus'], ['confidence', 'Confidence'], ['stress', 'Stress'], ['sleep', 'Sleep'], ['understand', 'Concepts'], ['solving', 'Solving'], ['satisfied', 'Satisfaction']];
  $('#cmpOut').innerHTML = `<div class="card" style="margin-top:12px">${rows.map(([k, n]) => { const d = b[k] - a[k]; return `<div class="row between sm" style="margin:6px 0"><span>${n}</span><span>${a[k]} → ${b[k]} <b style="color:${d === 0 ? 'var(--mut)' : (k === 'stress' ? d < 0 : d > 0) ? 'var(--ok)' : 'var(--bad)'}">${d > 0 ? '+' : ''}${d}</b></span></div>`; }).join('')}<div class="row between sm"><span>Time available</span><span>${a.minutes} → ${b.minutes} min</span></div></div>`;
};

/* ================= ANALYTICS ================= */
V.analytics = () => {
  const ms = E.mocks(), L = ms.map(m => (m.date || '').slice(5));
  const wk = []; for (let i = 7; i >= 0; i--) { const s = +startOfWeek() - i * 7 * DAY; wk.push({ label: dkey(s).slice(5), value: +hrs(E.secsBetween(s, s + 7 * DAY)).toFixed(1) }); }
  const ins = analyticsInsights(), rk = ms.filter(m => m.rank);
  const revW = []; for (let i = 7; i >= 0; i--) { const s = +startOfWeek() - i * 7 * DAY, days = new Set(E.sessions().filter(x => x.end >= s && x.end < s + 7 * DAY).map(x => dkey(x.end))); revW.push({ label: dkey(s).slice(5), value: days.size }); }
  const revs = E.chapters().filter(c => c.lastRev); const revCount = {}; revs.forEach(c => { const k = dkey(startOfWeek(c.lastRev)); revCount[k] = (revCount[k] || 0) + 1; });
  return `<div class="card"><h3>Insights (from your recorded data)</h3>${ins.map(i => `<div class="sm" style="margin:6px 0">• ${esc(i)}</div>`).join('')}</div>
  <div class="card"><h3>Total marks</h3>${lineChart([{ name: 'Total', color: 'var(--acc)', pts: ms.map(E.mTotal) }], L)}</div>
  ${['P', 'C', 'M'].map(s => `<div class="card"><h3>${subjName(s)} marks</h3>${lineChart([{ name: subjName(s), color: subjColor(s), pts: ms.map(m => m[s]) }], L)}</div>`).join('')}
  <div class="card"><h3>Accuracy</h3>${lineChart([{ name: 'Accuracy', color: 'var(--ok)', pts: ms.map(E.mAcc) }], L, { min: 0, max: 100 })}</div>
  <div class="card"><h3>ALLEN test rank (lower is better)</h3>${rk.length ? lineChart([{ name: 'Rank', color: 'var(--warn)', pts: rk.map(m => m.rank) }], rk.map(m => (m.date || '').slice(5))) : '<div class="empty">No ranks recorded.</div>'}<div class="mut">ALLEN ranks are within that test's ALLEN cohort only.</div></div>
  <div class="card"><h3>Study hours per week</h3>${barChart(wk)}</div>
  <div class="card"><h3>Chapter completion</h3>${['P', 'C', 'M'].map(s => `<div class="row between sm" style="margin:6px 0"><span style="width:90px">${subjName(s)}</span><div style="flex:1;margin:0 10px">${bar(E.subjProg(s))}</div><b>${pct(E.subjProg(s))}</b></div>`).join('')}</div>
  <div class="card"><h3>Revision consistency</h3><div class="mut">Days studied per week</div>${barChart(revW, { max: 7 })}<div class="mut">Chapter revisions logged: ${sum(E.chapters().map(c => c.revisions))}</div></div>`;
};
function analyticsInsights() {
  const out = [], names = { P: 'Physics', C: 'Chemistry', M: 'Mathematics' };
  const tr = ['P', 'C', 'M'].map(s => [s, E.subjTrend(s)]).filter(x => x[1]);
  if (tr.length) { const up = tr.filter(x => x[1].delta > 2).map(x => names[x[0]]), dn = tr.filter(x => x[1].delta < -2).map(x => names[x[0]]); out.push(up.length ? `Improving: ${up.join(', ')} (last vs previous mocks).` : 'No subject shows a clear improvement yet.'); out.push(dn.length ? `Declining: ${dn.join(', ')}.` : 'No subject is clearly declining.'); } else out.push('Subject trends need at least 4 mocks with subject marks.');
  const byCh = {}; E.mistakes().forEach(m => { if (m.chapterId) byCh[m.chapterId] = (byCh[m.chapterId] || 0) + 1; });
  const rep = Object.entries(byCh).filter(e => e[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3);
  out.push(rep.length ? 'Chapters with repeated mistakes: ' + rep.map(([id, n]) => `${chapName(id)} (${n})`).join(', ') + '.' : 'No chapter has repeated logged mistakes yet.');
  const nr = E.notRevised(21); out.push(nr.length ? `${nr.length} studied chapters unrevised for 21+ days, e.g. ${nr.slice(0, 3).map(c => c.name).join(', ')}.` : 'No studied chapters are overdue for revision.');
  const sv = E.studyVsScore(); out.push(sv.r == null ? 'Study-time vs result: needs at least 4 mocks with study sessions in the preceding week.' : `Study hours in the week before a mock vs its score: correlation ${f1(sv.r)} over ${sv.n} tests. ${sv.r > 0.4 ? 'Time seems to be translating into scores.' : sv.r < -0.2 ? 'More hours have not mapped to higher scores. Check the quality of the practice.' : 'No clear relationship yet. Small samples are noisy.'}`);
  const w = E.weakChapters()[0], co = E.coachSubjectOrder()[0]; out.push(`Prioritise next: ${co ? names[co.s] : ''}${w ? ', starting with ' + w.c.name : ''}.`);
  return out;
}

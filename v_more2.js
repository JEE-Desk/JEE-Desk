/* More menu part 2: Mistake Book, Revision Centre, Calendar, Targets, Journal, Search, Reports, Settings/Backup */

/* ================= MISTAKE BOOK ================= */
const MB = { f: 'all' };
V.mistakes = () => {
  let l = E.mistakes().slice().sort((a, b) => b.created - a.created); if (MB.f === 'open') l = l.filter(x => !x.resolved); if (MB.f === 'due') l = E.dueMistakes();
  const byCh = {}; E.mistakes().forEach(m => { const k = m.chapterId || m.q.slice(0, 40); byCh[k] = (byCh[k] || 0) + 1; });
  const rep = Object.entries(byCh).filter(e => e[1] >= 2 && DB.get('chapters', e[0])).sort((a, b) => b[1] - a[1]);
  return `<div class="row between"><h2>Mistake Book</h2><button data-act="editMistake" data-a="">+ Add</button></div>
  ${rep.length ? `<div class="card"><h3>Repeated-mistake detector</h3>${rep.slice(0, 5).map(([id, n]) => `<div class="row between sm" style="margin:5px 0"><span>${esc(chapName(id))}</span><span class="pill bad">${n} mistakes</span></div>`).join('')}<div class="mut">Chapters where you keep making mistakes. Revise the concept, not just the questions.</div></div>` : ''}
  <div class="tabs">${[['all', 'All'], ['open', 'Unresolved'], ['due', 'Due for review (' + E.dueMistakes().length + ')']].map(([k, n]) => `<button class="${MB.f === k ? 'on' : ''}" data-act="mbF" data-a="${k}">${n}</button>`).join('')}</div>
  <div class="card"><div class="list">${l.map(m => `<div class="item" data-act="editMistake" data-a="${m.id}"><div class="grow"><div class="t">${esc(m.q.slice(0, 70) || 'Screenshot question')}</div><div class="mut">${subjName(m.subj)}${m.chapterId ? ' · ' + esc(chapName(m.chapterId)) : ''} · ${m.type}${m.resolved ? ' · ✓ resolved' : ' · review ' + fmtDate(m.reviewDue)}</div></div>${m.shotCount ? '<span>📷</span>' : ''}</div>`).join('') || '<div class="empty">Nothing here.</div>'}</div></div>`;
};
ACT.mbF = f => { MB.f = f; render(); };
ACT.editMistake = async id => {
  const m = id ? DB.get('mistakes', id) : { subj: 'P', type: 'Conceptual', q: '', sol: '', wrongApproach: '', why: '' }, shots = id ? await DB.shotsFor(id) : [];
  window._urls = window._urls || []; const urls = shots.map(s => { const u = urlFor(s); window._urls.push(u); return u; });
  window._mbPending = [];
  openSheet(`<div class="row between"><h2>${id ? 'Mistake' : 'New mistake'}</h2><button class="ghost" data-act="closeSheet">Close</button></div>
  ${area('Question', 'mb_q', m.q)}${area('Correct solution', 'mb_sol', m.sol)}${area('My incorrect approach', 'mb_wrong', m.wrongApproach)}
  ${select('Mistake type', 'mb_type', MISTAKE_TYPES, m.type)}${select('Subject', 'mb_subj', SUBJ_OPTS, m.subj)}${select('Chapter', 'mb_ch', chapterOpts(null), m.chapterId || '')}${area('Personal explanation / how I will avoid it', 'mb_why', m.why)}
  <div class="row between" style="margin-top:10px"><b>Screenshots</b><button class="sm sec" data-act="mbShot">+ Add image</button></div><div class="shots" id="mbShots">${urls.map(u => `<img src="${u}">`).join('')}</div>
  <div class="row" style="margin-top:14px"><button style="flex:1" data-act="saveMistake" data-a="${id || ''}">Save</button>${id ? `<button class="sec" data-act="mbResolve" data-a="${id}">${m.resolved ? 'Reopen' : 'Resolved'}</button><button class="dng" data-act="delMistake" data-a="${id}">Delete</button>` : ''}</div>
  ${id ? `<button class="sec" style="width:100%;margin-top:8px" data-act="mbReviewed" data-a="${id}">Reviewed today (${m.reviews || 0} so far)</button>` : ''}`, true);
};
ACT.mbShot = () => pickFiles(true, async fs => { for (const f of fs) { const buf = await readFileBuf(f); window._mbPending.push({ name: f.name, type: f.type, buf }); } $('#mbShots').insertAdjacentHTML('beforeend', fs.map(() => '<div class="pill">new image</div>').join('')); });
ACT.saveMistake = async id => {
  if (!val('mb_q').trim() && !(window._mbPending || []).length && !id) return toast('Add a question or an image');
  const old = id ? DB.get('mistakes', id) : { created: Date.now(), reviews: 0, reviewDue: dkey(Date.now() + DAY) };
  const m = Object.assign(old, { q: val('mb_q'), sol: val('mb_sol'), wrongApproach: val('mb_wrong'), type: val('mb_type'), subj: val('mb_subj'), chapterId: val('mb_ch'), why: val('mb_why') });
  await DB.put('mistakes', m);
  for (const p of window._mbPending || []) await DB.put('shots', { id: DB.uid(), ref: m.id, kind: 'mistake', note: '', name: p.name, type: p.type, added: Date.now(), buf: p.buf });
  m.shotCount = (await DB.shotsFor(m.id)).length; await DB.put('mistakes', m); closeSheet(); render();
};
const MB_INTERVALS = [1, 3, 7, 14, 30, 60];
ACT.mbReviewed = async id => { const m = DB.get('mistakes', id); m.reviews = (m.reviews || 0) + 1; m.reviewDue = dkey(Date.now() + MB_INTERVALS[Math.min(m.reviews, MB_INTERVALS.length - 1)] * DAY); await DB.put('mistakes', m); toast('Next review ' + fmtDate(m.reviewDue)); };
ACT.mbResolve = async id => { const m = DB.get('mistakes', id); m.resolved = !m.resolved; await DB.put('mistakes', m); closeSheet(); render(); };
ACT.delMistake = id => confirmBox('Delete this mistake and its images?', async () => { for (const s of await DB.shotsFor(id)) await DB.del('shots', s.id); await DB.del('mistakes', id); closeSheet(); render(); }, 'Delete');

/* ================= REVISION CENTRE ================= */
const RC = { f: 'due' };
const CARD_KINDS = ['Physics formula', 'Chemistry reaction', 'Organic mechanism', 'Inorganic exception', 'Maths formula', 'Important concept', 'Difficult question'];
V.revision = () => {
  const due = E.dueCards(); let l = DB.all('cards');
  if (RC.f === 'due') l = due; else if (RC.f !== 'all') l = l.filter(c => c.kind === RC.f);
  const byCh = {}; l.forEach(c => { const k = c.chapterId || ''; (byCh[k] = byCh[k] || []).push(c); });
  return `<div class="row between"><h2>Revision Centre</h2><button data-act="editCard" data-a="">+ Card</button></div>
  <div class="row" style="margin-bottom:10px"><button style="flex:1" data-act="quickRev" ${due.length ? '' : 'disabled'}>Quick revision (${due.length} due)</button></div>
  <div class="tabs"><button class="${RC.f === 'due' ? 'on' : ''}" data-act="rcF" data-a="due">Due</button><button class="${RC.f === 'all' ? 'on' : ''}" data-act="rcF" data-a="all">All</button>${CARD_KINDS.map(k => `<button class="${RC.f === k ? 'on' : ''}" data-act="rcF" data-a="${k}">${k.split(' ')[0]} ${k.split(' ')[1] || ''}</button>`).join('')}</div>
  ${Object.entries(byCh).map(([ch, cs]) => `<div class="card"><h3>${ch ? esc(chapName(ch)) : 'No chapter'}</h3><div class="list">${cs.map(c => `<div class="item" data-act="editCard" data-a="${c.id}"><div class="grow"><div class="t">${esc(c.front.slice(0, 80))}</div><div class="mut">${c.kind} · due ${fmtDate(c.due)}</div></div></div>`).join('')}</div></div>`).join('') || '<div class="card empty">No cards here. Add formulas, reactions, mechanisms and exceptions as flashcards.</div>'}`;
};
ACT.rcF = f => { RC.f = f; render(); };
ACT.editCard = id => {
  const c = id ? DB.get('cards', id) : { kind: CARD_KINDS[0], front: '', back: '' };
  openSheet(`<h2>${id ? 'Edit' : 'New'} card</h2>${select('Type', 'cd_k', CARD_KINDS, c.kind)}${select('Chapter', 'cd_ch', chapterOpts(null), c.chapterId || '')}${area('Front (question / prompt)', 'cd_f', c.front)}${area('Back (answer)', 'cd_b', c.back)}<button style="width:100%;margin-top:10px" data-act="saveCard" data-a="${id || ''}">Save</button>${id ? `<button class="dng" style="width:100%;margin-top:8px" data-act="delCard" data-a="${id}">Delete</button>` : ''}`);
};
ACT.saveCard = async id => { if (!val('cd_f').trim() || !val('cd_b').trim()) return toast('Fill both sides'); const old = id ? DB.get('cards', id) : { due: today(), interval: 0, ease: 2.5, reps: 0, created: Date.now() }; await DB.put('cards', Object.assign(old, { kind: val('cd_k'), chapterId: val('cd_ch'), front: val('cd_f'), back: val('cd_b') })); closeSheet(); render(); };
ACT.delCard = id => confirmBox('Delete this card?', async () => { await DB.del('cards', id); closeSheet(); render(); }, 'Delete');
/* SM-2 style spaced repetition */
function sm2(c, q) { // q: 0 again, 3 hard, 4 good, 5 easy
  if (q < 3) { c.reps = 0; c.interval = 1; } else { c.reps = (c.reps || 0) + 1; c.interval = c.reps === 1 ? 1 : c.reps === 2 ? 3 : Math.round((c.interval || 1) * (c.ease || 2.5)); }
  c.ease = Math.max(1.3, (c.ease || 2.5) + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  c.due = dkey(Date.now() + c.interval * DAY); c.last = Date.now();
}
const QR = { q: [], i: 0, show: false };
ACT.quickRev = () => { QR.q = E.dueCards().sort(() => Math.random() - .5); QR.i = 0; QR.show = false; qrShow(); };
function qrShow() {
  if (QR.i >= QR.q.length) { openSheet(`<h2>All done 🎉</h2><p>${QR.q.length} card(s) reviewed.</p><button style="width:100%" data-act="closeSheet">Close</button>`); render(); return; }
  const c = QR.q[QR.i];
  openSheet(`<div class="row between"><span class="mut">${QR.i + 1}/${QR.q.length} · ${c.kind}</span><button class="ghost" data-act="closeSheet">Stop</button></div><div class="card" style="min-height:150px;margin-top:10px"><div style="white-space:pre-wrap">${esc(c.front)}</div>${QR.show ? `<hr style="border-color:var(--line)"><div style="white-space:pre-wrap;color:var(--acc)">${esc(c.back)}</div>` : ''}</div>
  ${QR.show ? `<div class="grid2"><button class="dng" data-act="qrGrade" data-a="0">Again</button><button class="sec" data-act="qrGrade" data-a="3">Hard</button><button data-act="qrGrade" data-a="4">Good</button><button class="sec" data-act="qrGrade" data-a="5">Easy</button></div>` : '<button style="width:100%" data-act="qrFlip">Show answer</button>'}`, true);
}
ACT.qrFlip = () => { QR.show = true; qrShow(); };
ACT.qrGrade = async q => { const c = QR.q[QR.i]; sm2(c, +q); await DB.put('cards', c); if (c.chapterId) { const ch = DB.get('chapters', c.chapterId); if (ch && +q >= 3) { ch.lastRev = Date.now(); await DB.put('chapters', ch); } } QR.i++; QR.show = false; qrShow(); };

/* ================= CALENDAR + BACKLOG ================= */
const CAL = { m: new Date().getMonth(), y: new Date().getFullYear(), sel: today() };
const EV_TYPES = ['Mock test', 'Revision deadline', 'Chapter target', 'Task'];
V.calendar = () => {
  const first = new Date(CAL.y, CAL.m, 1), start = (first.getDay() + 6) % 7, days = new Date(CAL.y, CAL.m + 1, 0).getDate(), evs = DB.all('events'), cells = [];
  for (let i = 0; i < start; i++) cells.push('<div></div>');
  for (let d = 1; d <= days; d++) { const k = `${CAL.y}-${String(CAL.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, n = evs.filter(e => e.date === k).length; cells.push(`<button class="${CAL.sel === k ? '' : 'sec'}" style="padding:8px 0;position:relative;${k === today() ? 'outline:1px solid var(--acc)' : ''}" data-act="calSel" data-a="${k}">${d}${n ? '<i style="position:absolute;bottom:3px;left:50%;width:5px;height:5px;margin-left:-2px;border-radius:9px;background:var(--warn)"></i>' : ''}</button>`); }
  const dayEv = evs.filter(e => e.date === CAL.sel), goals = DB.all('goals').filter(g => g.date === CAL.sel && g.status !== 'rejected');
  const pending = evs.filter(e => !e.done && e.date < today()), upcoming = evs.filter(e => !e.done && e.date >= today()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const wk = [...Array(7)].map((_, i) => dkey(+startOfWeek() + i * DAY));
  return `<div class="row between"><h2>${new Date(CAL.y, CAL.m).toLocaleString(undefined, { month: 'long', year: 'numeric' })}</h2><div class="row"><button class="sec sm" data-act="calNav" data-a="-1">‹</button><button class="sec sm" data-act="calNav" data-a="1">›</button></div></div>
  <div class="card"><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center" class="mut">${'MTWTFSS'.split('').map(x => `<div>${x}</div>`).join('')}${cells.join('')}</div></div>
  <div class="card"><div class="row between"><h3>${fmtDate(CAL.sel)}</h3><button class="sm" data-act="editEvent" data-a="">+ Add</button></div>${dayEv.map(evRow).join('')}${goals.map(g => `<div class="sm" style="margin:6px 0">🎯 ${esc(g.title)} <span class="mut">(${g.status})</span></div>`).join('')}${dayEv.length || goals.length ? '' : '<div class="mut">Nothing planned.</div>'}</div>
  <div class="card"><h3>Weekly plan</h3>${wk.map(d => { const ev = evs.filter(e => e.date === d), g = DB.all('goals').filter(x => x.date === d && x.status !== 'rejected'); return `<div class="row between sm" style="margin:6px 0" data-act="calSel" data-a="${d}"><b style="width:60px">${new Date(d + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</b><span class="mut" style="flex:1;text-align:right">${ev.length + g.length ? (ev.length ? ev.length + ' event(s) ' : '') + (g.length ? g.length + ' goal(s)' : '') : '–'}</span></div>`; }).join('')}</div>
  <div class="card"><h3>Upcoming</h3>${upcoming.map(evRow).join('') || '<div class="mut">None</div>'}</div>
  <div class="card"><h3>Backlog (overdue, ${pending.length})</h3>${pending.map(evRow).join('') || '<div class="mut">Nothing overdue.</div>'}${pending.length ? `<div class="row" style="margin-top:8px"><button class="sec" style="flex:1" data-act="resched">Spread over coming days</button></div><div class="mut">Moves overdue items onto the next days, at most 2 per day, highest priority first, so the load stays realistic.</div>` : ''}</div>`;
};
const evRow = e => `<div class="item"><div class="grow"><div class="t" style="${e.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(e.title)}</div><div class="mut">${e.type} · ${fmtDate(e.date)}${e.chapterId ? ' · ' + esc(chapName(e.chapterId)) : ''}</div></div><button class="sm ${e.done ? 'sec' : ''}" data-act="evDone" data-a="${e.id}">${e.done ? '✓' : 'Done'}</button><button class="sm sec" data-act="editEvent" data-a="${e.id}">✎</button></div>`;
ACT.calSel = d => { CAL.sel = d; render(); };
ACT.calNav = d => { CAL.m += +d; if (CAL.m < 0) { CAL.m = 11; CAL.y--; } if (CAL.m > 11) { CAL.m = 0; CAL.y++; } render(); };
ACT.evDone = async id => { const e = DB.get('events', id); e.done = !e.done; await DB.put('events', e); render(); };
ACT.editEvent = id => {
  const e = id ? DB.get('events', id) : { title: '', type: 'Task', date: CAL.sel, priority: 'Medium' };
  openSheet(`<h2>${id ? 'Edit' : 'New'} event</h2>${field('Title', 'ev_t', e.title)}${select('Type', 'ev_k', EV_TYPES, e.type)}${field('Date', 'ev_d', e.date, 'date')}${select('Priority', 'ev_p', ['High', 'Medium', 'Low'], e.priority)}${select('Chapter (optional)', 'ev_c', chapterOpts(null), e.chapterId || '')}<button style="width:100%;margin-top:10px" data-act="saveEvent" data-a="${id || ''}">Save</button>${id ? `<button class="dng" style="width:100%;margin-top:8px" data-act="delEvent" data-a="${id}">Delete</button>` : ''}`);
};
ACT.saveEvent = async id => { if (!val('ev_t').trim()) return toast('Add a title'); await DB.put('events', Object.assign(id ? DB.get('events', id) : { done: false }, { title: val('ev_t'), type: val('ev_k'), date: val('ev_d'), priority: val('ev_p'), chapterId: val('ev_c') })); closeSheet(); render(); };
ACT.delEvent = id => confirmBox('Delete this event?', async () => { await DB.del('events', id); closeSheet(); render(); }, 'Delete');
ACT.resched = async () => {
  const od = DB.all('events').filter(e => !e.done && e.date < today()).sort((a, b) => ({ High: 0, Medium: 1, Low: 2 }[a.priority] - { High: 0, Medium: 1, Low: 2 }[b.priority]));
  const load = {}; DB.all('events').filter(e => !e.done && e.date >= today()).forEach(e => load[e.date] = (load[e.date] || 0) + 1);
  let d = 0;
  for (const e of od) { while (true) { const k = dkey(Date.now() + d * DAY); if ((load[k] || 0) < 2) { e.date = k; load[k] = (load[k] || 0) + 1; break; } d++; } await DB.put('events', e); }
  toast('Rescheduled ' + od.length); render();
};

/* ================= TARGETS ================= */
V.targets = () => {
  const t = E.targets(), ms = E.mocks(), best = Math.max(0, ...ms.filter(m => /Main|Full/.test(m.type || '')).map(m => E.mTotal(m) || 0)), lastPc = ms.filter(m => m.percentile != null).slice(-1)[0];
  const row = (label, target, cur, unit, lowerBetter) => `<div style="margin:12px 0"><div class="row between sm"><span>${label}</span><span class="mut">${cur != null ? f1(cur) + unit : '–'} / ${target != null && target !== '' ? target + unit : 'not set'}</span></div>${target ? bar(cur == null ? 0 : lowerBetter ? 100 : Math.min(100, cur / target * 100)) : ''}</div>`;
  return `<div class="card"><h3>Progress</h3>
  ${row('JEE Main marks (best Main-pattern mock)', t.mainMarks, best || null, '')}${row('Percentile (latest entered)', t.percentile, lastPc ? lastPc.percentile : null, '')}
  ${row('JEE Advanced marks', t.advMarks, Math.max(0, ...ms.filter(m => /Advanced/.test(m.type || '')).map(m => E.mTotal(m) || 0)) || null, '')}
  ${row('Weekly study hours (this week)', t.weeklyHours, hrs(E.secsWeek()), ' h')}${row('Syllabus completion', 100, E.overallProg(), '%')}
  ${t.air ? `<div class="sm">Target AIR ≤ <b>${(+t.air).toLocaleString()}</b> — see AIR Predictor for what it needs.</div>` : ''}
  ${t.syllabusDate ? (() => { const left = Math.ceil((+new Date(t.syllabusDate) - Date.now()) / DAY), rem = 100 - E.overallProg(); return `<div class="sm" style="margin-top:8px">Syllabus by ${fmtDate(t.syllabusDate)}: ${left} days left, ${f1(rem)}% remaining → about ${f1(left > 0 ? rem / left * 7 : rem)}% per week needed.</div>`; })() : ''}</div>
  <div class="card"><h3>Edit targets</h3>${field('Target JEE Main marks', 't_mm', t.mainMarks ?? '', 'number')}${field('Target percentile', 't_pc', t.percentile ?? '', 'number')}${field('Target AIR', 't_air', t.air ?? '', 'number')}${field('Target JEE Advanced marks', 't_am', t.advMarks ?? '', 'number')}${field('Target weekly study hours', 't_wh', t.weeklyHours ?? '', 'number')}${field('Syllabus completion date', 't_sd', t.syllabusDate ?? '', 'date')}<button style="width:100%;margin-top:12px" data-act="saveTargets">Save targets</button></div>`;
};
ACT.saveTargets = async () => { await DB.setSetting('targets', { mainMarks: num(val('t_mm')), percentile: num(val('t_pc')), air: num(val('t_air')), advMarks: num(val('t_am')), weeklyHours: num(val('t_wh')), syllabusDate: val('t_sd') }); toast('Saved'); render(); };

/* ================= JOURNAL, SEARCH, REPORTS ================= */
V.journal = () => {
  const l = DB.all('journal').sort((a, b) => b.date.localeCompare(a.date)), t = l.find(j => j.date === today());
  return `<div class="card"><h3>Today's entry</h3>${area('What did I do, learn, struggle with?', 'j_t', t ? t.text : '')}<button style="width:100%;margin-top:8px" data-act="saveJournal">Save</button></div><div class="card"><h3>Past entries</h3>${l.map(j => `<div class="item" style="display:block"><div class="mut">${fmtDate(j.date)}</div><div class="sm" style="white-space:pre-wrap">${esc(j.text)}</div></div>`).join('') || '<div class="empty">No entries.</div>'}</div>`;
};
ACT.saveJournal = async () => { const ex = DB.all('journal').find(j => j.date === today()); await DB.put('journal', Object.assign(ex || { date: today() }, { text: val('j_t') })); toast('Saved'); render(); };
const SR = { q: '' };
V.search = () => {
  const q = SR.q.toLowerCase(), hit = [];
  if (q.length >= 2) {
    const has = (...f) => f.some(x => String(x || '').toLowerCase().includes(q));
    DB.all('chapters').forEach(c => has(c.name, c.note) && hit.push(['Chapter', c.name, c.note, 'openChapter', c.id]));
    DB.all('mocks').forEach(m => has(m.name, m.note) && hit.push(['Mock', m.name, m.note, 'viewMock', m.id]));
    DB.all('mistakes').forEach(m => has(m.q, m.sol, m.wrongApproach, m.why) && hit.push(['Mistake', m.q.slice(0, 60), m.why, 'editMistake', m.id]));
    DB.all('cards').forEach(c => has(c.front, c.back) && hit.push(['Card', c.front.slice(0, 60), c.back, 'editCard', c.id]));
    DB.all('journal').forEach(j => has(j.text) && hit.push(['Journal', fmtDate(j.date), j.text.slice(0, 80), 'go', 'more:journal']));
    DB.all('states').forEach(s => has(s.troubleText, s.next) && hit.push(['Check-in', fmtTime(s.ts), (s.troubleText || '') + ' ' + (s.next || ''), 'viewState', s.id]));
  }
  return `<input id="srq" placeholder="Search chapters, notes, tests, mistakes, cards, journal" value="${esc(SR.q)}" oninput="SR.q=this.value;clearTimeout(window._srt);window._srt=setTimeout(()=>{render();const e=document.getElementById('srq');e.focus();e.setSelectionRange(e.value.length,e.value.length)},300)"><div class="card" style="margin-top:12px"><div class="list">${hit.slice(0, 60).map(h => `<div class="item" data-act="${h[3]}" data-a="${esc(h[4])}"><div class="grow"><div class="t">${esc(h[1])}</div><div class="mut">${h[0]}${h[2] ? ' · ' + esc(String(h[2]).slice(0, 80)) : ''}</div></div></div>`).join('') || `<div class="empty">${q.length < 2 ? 'Type at least 2 characters.' : 'No results.'}</div>`}</div></div>`;
};
const RP = { kind: 'week' };
V.reports = () => {
  const wk = RP.kind === 'week', from = wk ? +startOfWeek() : (() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return +d; })(), to = wk ? from + 7 * DAY : (() => { const d = new Date(from); d.setMonth(d.getMonth() + 1); return +d; })();
  const ss = E.sessions().filter(s => s.end >= from && s.end < to), ms = E.mocks().filter(m => m.date && +new Date(m.date) >= from && +new Date(m.date) < to), bs = E.secsBy(s => s.subj, from);
  const prevFrom = from - (to - from), prevSec = E.secsBetween(prevFrom, from);
  const days = new Set(ss.map(s => dkey(s.end))).size, goals = DB.all('goals').filter(g => +new Date(g.date) >= from && +new Date(g.date) < to), done = goals.filter(g => g.status === 'done').length;
  const states = E.states().filter(s => s.ts >= from && s.ts < to), ms2 = E.mistakes().filter(m => m.created >= from && m.created < to);
  return `<div class="tabs"><button class="${wk ? 'on' : ''}" data-act="rpK" data-a="week">This week</button><button class="${!wk ? 'on' : ''}" data-act="rpK" data-a="month">This month</button></div>
  <div class="card"><h3>Study</h3><div class="grid2"><div class="stat"><div class="l">Hours</div><div class="v">${f1(hrs(sum(ss.map(s => s.sec))))}</div></div><div class="stat"><div class="l">Days studied</div><div class="v">${days}</div></div></div><div class="mut" style="margin-top:6px">vs previous ${wk ? 'week' : 'month'}: ${f1(hrs(prevSec))} h</div>${['P', 'C', 'M', 'O'].map(s => `<div class="row between sm" style="margin:4px 0"><span>${subjName(s)}</span><b>${fmtH(bs[s] || 0)}</b></div>`).join('')}</div>
  <div class="card"><h3>Mocks (${ms.length})</h3>${ms.map(m => `<div class="row between sm" style="margin:4px 0"><span>${esc(m.name)}</span><b>${E.mTotal(m) ?? '–'}${m.max ? '/' + m.max : ''}</b></div>`).join('') || '<div class="mut">No mocks in this period.</div>'}</div>
  <div class="card"><h3>Goals & mistakes</h3><div class="sm">Coach goals completed: ${done}/${goals.length}</div><div class="sm">Mistakes logged: ${ms2.length}</div><div class="sm">Check-ins: ${states.length}${states.length ? ' (avg stress ' + f1(avg(states.map(s => s.stress))) + ')' : ''}</div></div>
  <button class="sec" style="width:100%" data-act="rpExport">Export report as text</button>`;
};
ACT.rpK = k => { RP.kind = k; render(); };
ACT.rpExport = () => { const t = document.querySelector('#view').innerText; saveFile('jee-desk-' + RP.kind + 'ly-report-' + today() + '.txt', new Blob([t], { type: 'text/plain' })); };

/* ================= SETTINGS & BACKUP ================= */
const ACCENTS = ['#7c8cff', '#4cc38a', '#e8b04b', '#ef6b6b', '#c084fc', '#38bdf8'];
V.settings = () => {
  const th = DB.setting('theme', 'dark'), ac = DB.setting('accent', '#7c8cff'), fs = DB.setting('fs', 16), lock = DB.setting('lock', null);
  return `<div class="card"><h3>Appearance</h3><div class="chips"><button class="${th === 'dark' ? 'on' : ''}" data-act="setTheme" data-a="dark">Dark</button><button class="${th === 'light' ? 'on' : ''}" data-act="setTheme" data-a="light">Light</button></div>
  <label>Accent colour</label><div class="chips">${ACCENTS.map(c => `<button style="background:${c};color:#fff;${c === ac ? 'outline:2px solid var(--tx)' : ''}" data-act="setAccent" data-a="${c}">&nbsp;&nbsp;</button>`).join('')}</div>
  <label>Font size: <b id="fsv">${fs}px</b></label><input type="range" min="13" max="20" value="${fs}" oninput="document.getElementById('fsv').textContent=this.value+'px'" onchange="ACT.setFs(this.value)"></div>
  <div class="card"><h3>Backup & restore</h3><div class="mut">Everything lives on this device only. Export regularly. iOS can clear a web app's storage if it is unused for a long time.</div>
  <div class="mut" id="lastBk" style="margin:6px 0">Last backup: ${DB.setting('lastBackup', null) ? fmtTime(DB.setting('lastBackup')) : 'never'}</div>
  <button style="width:100%;margin-top:8px" data-act="exportData" data-a="1">Export everything (with screenshots)</button><button class="sec" style="width:100%;margin-top:8px" data-act="exportData" data-a="0">Export data only (small file)</button>
  <button class="sec" style="width:100%;margin-top:8px" data-act="importData">Restore from backup file</button></div>
  <div class="card"><h3>Privacy lock</h3><div class="mut">A passcode screen shown when the app opens. It keeps casual onlookers out. It does not encrypt your data.</div>${lock ? `<button class="sec" style="width:100%;margin-top:8px" data-act="lockOff">Remove passcode</button>` : `${field('New passcode (4+ digits)', 'lk_new', '', 'password', 'inputmode="numeric"')}<button style="width:100%;margin-top:8px" data-act="lockOn">Set passcode</button>`}</div>
  <div class="card"><h3>Offline & install</h3><div class="sm" id="swInfo">Checking…</div><div class="mut">Online-only features: optional OCR engine download (first use) and optional online AI coach. Everything else works offline.</div><div class="mut" id="storInfo"></div></div>
  <div class="card"><h3>Danger zone</h3><button class="dng" style="width:100%" data-act="resetApp">Reset app (delete all data)</button></div>
  <div class="mut" style="text-align:center">JEE DESK v1 · single-user · no accounts, no tracking</div>`;
};
function applyTheme() {
  const r = document.documentElement; r.dataset.theme = DB.setting('theme', 'dark'); r.style.setProperty('--acc', DB.setting('accent', '#7c8cff')); r.style.setProperty('--fs', DB.setting('fs', 16) + 'px');
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = r.dataset.theme === 'light' ? '#f4f5f9' : '#0e111a';
}
ACT.setTheme = async t => { await DB.setSetting('theme', t); applyTheme(); render(); };
ACT.setAccent = async c => { await DB.setSetting('accent', c); applyTheme(); render(); };
ACT.setFs = async v => { await DB.setSetting('fs', +v); applyTheme(); };
ACT.exportData = async withShots => {
  toast('Preparing backup…');
  const obj = await DB.exportAll(withShots === '1'); await DB.setSetting('lastBackup', Date.now()); obj.data.kv = DB.all('kv');
  await saveFile('jee-desk-backup-' + today() + (withShots === '1' ? '-full' : '') + '.json', new Blob([JSON.stringify(obj)], { type: 'application/json' }));
  render();
};
ACT.importData = () => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.style.display = 'none'; document.body.appendChild(i);
  i.onchange = async () => {
    const f = i.files[0]; i.remove(); if (!f) return;
    try {
      const obj = JSON.parse(await f.text()); if (obj.app !== 'JEE DESK') throw new Error('Not a JEE DESK backup');
      openSheet(`<h2>Restore backup?</h2><p>Backup from ${fmtTime(obj.exported)}.</p><div class="row"><button class="sec" style="flex:1" id="rMerge">Merge</button><button class="dng" style="flex:1" id="rRepl">Replace all</button></div><button class="ghost" data-act="closeSheet" style="width:100%;margin-top:6px">Cancel</button>`);
      const go = async mode => { try { await DB.importAll(obj, mode); closeSheet(); applyTheme(); toast('Restored'); render(); } catch (e) { toast('Restore failed: ' + e.message); } };
      $('#rMerge').onclick = () => go('merge'); $('#rRepl').onclick = () => go('replace');
    } catch (e) { toast('Could not read file: ' + e.message); }
  }; i.click();
};
const hashPin = async p => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('jd:' + p)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); };
ACT.lockOn = async () => { const p = val('lk_new'); if (p.length < 4) return toast('At least 4 digits'); await DB.setSetting('lock', await hashPin(p)); toast('Passcode set'); render(); };
ACT.lockOff = () => { openSheet(`<h2>Remove passcode</h2>${field('Current passcode', 'lk_cur', '', 'password', 'inputmode="numeric"')}<button style="width:100%;margin-top:10px" data-act="lockOffGo">Remove</button>`); };
ACT.lockOffGo = async () => { if (await hashPin(val('lk_cur')) !== DB.setting('lock')) return toast('Wrong passcode'); await DB.setSetting('lock', null); closeSheet(); render(); };
ACT.resetApp = () => confirmBox('Delete ALL data on this device? Export a backup first. This cannot be undone.', () => {
  openSheet(`<h2>Type RESET to confirm</h2>${field('Confirmation', 'rs_c')}<button class="dng" style="width:100%;margin-top:10px" data-act="resetGo">Delete everything</button>`);
}, 'Continue');
ACT.resetGo = async () => { if (val('rs_c').trim() !== 'RESET') return toast('Type RESET'); await DB.resetAll(); try { localStorage.clear(); } catch (e) {} location.reload(); };

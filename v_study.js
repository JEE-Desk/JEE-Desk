/* Study tab: timestamp-based timer (survives iOS suspension), history, manual entry, stats, Focus Mode (Pomodoro) */
const ACTIVITIES = ['Theory', 'Problem solving', 'Revision', 'PYQs', 'Mock test', 'Mock test analysis'];
const ST = { tab: 'timer', statRange: 'week' };
const timerState = () => E.timer();
const saveTimer = t => DB.setSetting('timer', t);
const tSel = () => DB.setting('timerSel', { subj: 'P', chapterId: '', activity: 'Problem solving' });

V.study = () => {
  const tabs = [['timer', 'Timer'], ['stats', 'Stats'], ['history', 'History'], ['focus', 'Focus']];
  return `<div class="tabs">${tabs.map(([k, n]) => `<button class="${ST.tab === k ? 'on' : ''}" data-act="stTab" data-a="${k}">${n}</button>`).join('')}</div>` + ({ timer: stTimer, stats: stStats, history: stHistory, focus: stFocus })[ST.tab]();
};
ACT.stTab = t => { ST.tab = t; render(); };

function stTimer() {
  const t = timerState(), sel = t.status === 'idle' ? tSel() : t.sel, el = E.timerElapsed(t);
  const idle = t.status === 'idle';
  return `<div class="card"><div class="timer" id="tmr">${hms(el)}</div>
  <div class="mut" style="text-align:center">${idle ? 'Ready' : t.status === 'running' ? 'Running' : 'Paused'} · timestamp-based, keeps counting if the app is suspended</div>
  ${idle ? `<div class="chips" style="margin-top:10px" data-chips="subj">${SUBJ_OPTS.map(([k, n]) => `<button class="${sel.subj === k ? 'on' : ''}" data-act="selSubj" data-a="${k}">${n}</button>`).join('')}</div>
  ${select('Chapter', 'tm_ch', chapterOpts(sel.subj === 'O' ? '__none' : sel.subj), sel.chapterId)}${select('Activity', 'tm_act', ACTIVITIES, sel.activity)}`
      : `<div class="center" style="text-align:center;margin-top:8px">${subjName(t.sel.subj)}${t.sel.chapterId ? ' · ' + esc(chapName(t.sel.chapterId)) : ''} · ${esc(t.sel.activity)}</div>`}
  <div class="row" style="margin-top:14px">
    ${idle ? `<button style="flex:1" data-act="tStart">Start</button>` : ''}
    ${t.status === 'running' ? `<button class="sec" style="flex:1" data-act="tPause">Pause</button>` : ''}
    ${t.status === 'paused' ? `<button style="flex:1" data-act="tResume">Resume</button>` : ''}
    ${!idle ? `<button class="dng" style="flex:1" data-act="tStop">Stop</button>` : ''}</div></div>
  <div class="grid3"><div class="stat"><div class="l">Today</div><div class="v">${fmtH(E.secsToday())}</div></div><div class="stat"><div class="l">Week</div><div class="v">${fmtH(E.secsWeek())}</div></div><div class="stat"><div class="l">Month</div><div class="v">${fmtH(E.secsMonth())}</div></div></div>
  <div class="row" style="margin-top:12px"><button class="sec" style="flex:1" data-act="manualSession">+ Add session manually</button></div>`;
}
ACT.selSubj = s => { const x = tSel(); x.subj = s; x.chapterId = ''; DB.setSetting('timerSel', x); render(); };
ACT.tStart = async () => {
  const sel = { subj: tSel().subj, chapterId: val('tm_ch'), activity: val('tm_act') }; await DB.setSetting('timerSel', sel);
  await saveTimer({ status: 'running', acc: 0, seg: Date.now(), startedAt: Date.now(), sel }); render();
};
ACT.tPause = async () => { const t = timerState(); t.acc = E.timerElapsed(t); t.status = 'paused'; t.seg = 0; await saveTimer(t); render(); };
ACT.tResume = async () => { const t = timerState(); t.status = 'running'; t.seg = Date.now(); await saveTimer(t); render(); };
ACT.tStop = async () => {
  const t = timerState(); t.acc = E.timerElapsed(t); t.status = 'paused'; t.seg = 0; await saveTimer(t);
  const sec = Math.round(t.acc), s = t.sel;
  openSheet(`<h2>Save session?</h2><p>${hms(sec)} · ${subjName(s.subj)}${s.chapterId ? ' · ' + esc(chapName(s.chapterId)) : ''} · ${esc(s.activity)}</p>${field('Adjust minutes (optional)', 'ts_min', Math.round(sec / 60), 'number')}${area('Note', 'ts_note')}<div class="row"><button class="sec" style="flex:1" data-act="tKeep">Keep timer</button><button class="dng sm" data-act="tDiscard">Discard</button><button style="flex:1" data-act="tSave">Save</button></div>`);
};
ACT.tKeep = () => { closeSheet(); render(); };
ACT.tDiscard = () => confirmBox('Discard this session without saving?', async () => { await saveTimer({ status: 'idle', acc: 0, seg: 0 }); closeSheet(); render(); }, 'Discard');
ACT.tSave = async () => {
  const t = timerState(), s = t.sel, min = Math.max(0, num(val('ts_min')) || 0);
  if (min > 0) await DB.put('sessions', { subj: s.subj, chapterId: s.chapterId, activity: s.activity, sec: Math.round(min * 60), start: t.startedAt, end: Date.now(), note: val('ts_note'), src: 'timer' });
  await saveTimer({ status: 'idle', acc: 0, seg: 0 }); closeSheet(); toast('Session saved'); render();
};
ACT.manualSession = (id) => {
  const s = typeof id === 'string' && id ? DB.get('sessions', id) : { subj: 'P', chapterId: '', activity: 'Problem solving', sec: 3600, end: Date.now(), note: '' };
  const d = new Date(s.end);
  openSheet(`<h2>${s.id ? 'Edit' : 'Add'} session</h2>${select('Subject', 'ms_subj', SUBJ_OPTS, s.subj)}${select('Chapter', 'ms_ch', chapterOpts(null), s.chapterId)}${select('Activity', 'ms_act', ACTIVITIES, s.activity)}<div class="grid2">${field('Date', 'ms_date', dkey(d), 'date')}${field('Minutes', 'ms_min', Math.round(s.sec / 60), 'number')}</div>${area('Note', 'ms_note', s.note)}<button style="width:100%" data-act="saveManual" data-a="${s.id || ''}">Save</button>${s.id ? `<button class="dng" style="width:100%;margin-top:8px" data-act="delSession" data-a="${s.id}">Delete session</button>` : ''}`);
};
ACT.saveManual = async id => {
  const min = num(val('ms_min')); if (!min || min <= 0) return toast('Enter minutes');
  const old = id ? DB.get('sessions', id) : {}; const end = +new Date(val('ms_date') + 'T12:00:00');
  await DB.put('sessions', Object.assign(old, { subj: val('ms_subj'), chapterId: val('ms_ch'), activity: val('ms_act'), sec: Math.round(min * 60), end, start: end - min * 60000, note: val('ms_note'), src: old.src || 'manual' }));
  closeSheet(); render();
};
ACT.delSession = id => confirmBox('Delete this session?', async () => { await DB.del('sessions', id); closeSheet(); render(); }, 'Delete');

function stStats() {
  const from = ST.statRange === 'week' ? +startOfWeek() : ST.statRange === 'month' ? (() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return +d; })() : 0;
  const bySubj = E.secsBy(s => s.subj, from), byCh = E.secsBy(s => s.chapterId || '', from), byAct = E.secsBy(s => s.activity, from);
  const d30 = E.dailySecs(14);
  return `<div class="tabs">${[['week', 'This week'], ['month', 'This month'], ['all', 'All time']].map(([k, n]) => `<button class="${ST.statRange === k ? 'on' : ''}" data-act="stRange" data-a="${k}">${n}</button>`).join('')}</div>
  <div class="grid2"><div class="stat"><div class="l">Total preparation</div><div class="v">${f1(hrs(E.secsTotal()))} h</div></div><div class="stat"><div class="l">In range</div><div class="v">${f1(hrs(sum(Object.values(bySubj))))} h</div></div></div>
  <div class="card" style="margin-top:12px"><h3>Daily hours (14 days)</h3>${barChart(d30.map(x => ({ label: x.d.slice(8), value: +hrs(x.sec).toFixed(2) })))}</div>
  <div class="card"><h3>Subject-wise</h3>${['P', 'C', 'M', 'O'].map(s => `<div class="row between sm" style="margin:6px 0"><span style="color:${subjColor(s)}">${subjName(s)}</span><b>${fmtH(bySubj[s] || 0)}</b></div>`).join('')}</div>
  <div class="card"><h3>Activity</h3>${ACTIVITIES.map(a => `<div class="row between sm" style="margin:6px 0"><span>${a}</span><b>${fmtH(byAct[a] || 0)}</b></div>`).join('')}</div>
  <div class="card"><h3>Chapter-wise</h3>${Object.entries(byCh).filter(e => e[0]).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([id, s]) => `<div class="row between sm" style="margin:6px 0"><span>${esc(chapName(id))}</span><b>${fmtH(s)}</b></div>`).join('') || '<div class="empty">Select a chapter when starting the timer.</div>'}</div>`;
}
ACT.stRange = r => { ST.statRange = r; render(); };
function stHistory() {
  const l = E.sessions().sort((a, b) => b.end - a.end).slice(0, 80);
  return `<div class="card"><div class="list">${l.map(s => `<div class="item" data-act="manualSession" data-a="${s.id}"><div class="grow"><div class="t">${subjName(s.subj)}${s.chapterId ? ' · ' + esc(chapName(s.chapterId)) : ''}</div><div class="mut">${fmtTime(s.end)} · ${esc(s.activity || '')}${s.src === 'focus' ? ' · focus' : ''}</div></div><b>${fmtH(s.sec)}</b></div>`).join('') || '<div class="empty">No sessions yet.</div>'}</div></div>`;
}

/* ---- Focus mode (Pomodoro). State is timestamp-based too. ---- */
const focusCfg = () => DB.setting('focusCfg', { work: 25, brk: 5, subj: 'P', chapterId: '' });
function stFocus() {
  const c = focusCfg(), f = DB.setting('focus', null);
  const hist = DB.all('focus').sort((a, b) => b.end - a.end).slice(0, 15);
  return `<div class="card"><h3>Pomodoro</h3>
  <div class="grid2">${field('Study (min)', 'fo_w', c.work, 'number')}${field('Break (min)', 'fo_b', c.brk, 'number')}</div>
  ${select('Subject', 'fo_s', SUBJ_OPTS, c.subj)}${select('Chapter', 'fo_c', chapterOpts(null), c.chapterId)}
  <button style="width:100%;margin-top:12px" data-act="focusStart">${f ? 'Resume focus session' : 'Start focus mode'}</button></div>
  <div class="card"><h3>Focus session history</h3><div class="list">${hist.map(h => `<div class="item"><div class="grow">${subjName(h.subj)}${h.chapterId ? ' · ' + esc(chapName(h.chapterId)) : ''}<div class="mut">${fmtTime(h.end)}</div></div><b>${h.rounds} × ${h.work}m</b></div>`).join('') || '<div class="empty">No focus sessions yet.</div>'}</div></div>`;
}
ACT.focusStart = async () => {
  let f = DB.setting('focus', null);
  if (!f) {
    const cfg = { work: Math.max(1, num(val('fo_w')) || 25), brk: Math.max(1, num(val('fo_b')) || 5), subj: val('fo_s'), chapterId: val('fo_c') }; await DB.setSetting('focusCfg', cfg);
    f = { phase: 'work', phaseStart: Date.now(), phaseDur: cfg.work * 60, paused: false, pausedAt: 0, rounds: 0, workSec: 0, cfg, started: Date.now() };
    await DB.setSetting('focus', f);
  }
  showFocus();
};
function focusRemaining(f) { const now = f.paused ? f.pausedAt : Date.now(); return f.phaseDur - (now - f.phaseStart) / 1000; }
async function focusTick() {
  const f = DB.setting('focus', null); if (!f || !document.getElementById('foT')) return;
  let rem = focusRemaining(f);
  if (rem <= 0 && !f.paused) { // phase transition (also catches up after suspension)
    if (f.phase === 'work') { f.rounds++; f.workSec += f.phaseDur; f.phase = 'break'; f.phaseDur = f.cfg.brk * 60; } else { f.phase = 'work'; f.phaseDur = f.cfg.work * 60; }
    f.phaseStart = Date.now(); await DB.setSetting('focus', f); try { navigator.vibrate && navigator.vibrate(200); } catch (e) {} rem = focusRemaining(f); showFocus(); return;
  }
  document.getElementById('foT').textContent = hms(rem);
}
function showFocus() {
  const f = DB.setting('focus', null); if (!f) return;
  const s = $('#sheet'); s.className = 'sheet full';
  s.innerHTML = `<div class="focus"><div class="mut">${f.phase === 'work' ? 'FOCUS' : 'BREAK'} · round ${f.rounds + (f.phase === 'work' ? 1 : 0)}</div><div class="timer" id="foT">${hms(focusRemaining(f))}</div><div>${subjName(f.cfg.subj)}${f.cfg.chapterId ? ' · ' + esc(chapName(f.cfg.chapterId)) : ''}</div>
  <div class="row"><button class="sec" data-act="focusPause">${f.paused ? 'Resume' : 'Pause'}</button><button data-act="focusSkip">Skip</button><button class="dng" data-act="focusEnd">End</button></div><button class="ghost" data-act="focusMin">Minimise (keeps running)</button></div>`;
}
ACT.focusPause = async () => { const f = DB.setting('focus'); if (f.paused) { f.phaseStart += Date.now() - f.pausedAt; f.paused = false; } else { f.paused = true; f.pausedAt = Date.now(); } await DB.setSetting('focus', f); showFocus(); };
ACT.focusSkip = async () => { const f = DB.setting('focus'); f.phaseStart = Date.now() - f.phaseDur * 1000 - 1; f.paused = false; await DB.setSetting('focus', f); focusTick(); };
ACT.focusMin = () => { closeSheet(); render(); };
ACT.focusEnd = async () => {
  const f = DB.setting('focus'); let ws = f.workSec; if (f.phase === 'work') ws += Math.max(0, Math.min(f.phaseDur, (f.paused ? f.pausedAt : Date.now()) - f.phaseStart) / 1000);
  if (ws >= 60) {
    await DB.put('sessions', { subj: f.cfg.subj, chapterId: f.cfg.chapterId, activity: 'Problem solving', sec: Math.round(ws), start: f.started, end: Date.now(), note: 'Focus mode', src: 'focus' });
    await DB.put('focus', { subj: f.cfg.subj, chapterId: f.cfg.chapterId, rounds: f.rounds + (f.phase === 'work' && ws > f.workSec ? 1 : 0), work: f.cfg.work, end: Date.now(), sec: Math.round(ws) });
    toast('Focus session saved (' + fmtH(ws) + ')');
  }
  await DB.setSetting('focus', null); closeSheet(); render();
};
setInterval(() => { // live tick for timer + focus
  const e = document.getElementById('tmr'); if (e) e.textContent = hms(E.timerElapsed(timerState()));
  focusTick();
}, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { const e = document.getElementById('tmr'); if (e) e.textContent = hms(E.timerElapsed(timerState())); focusTick(); } });

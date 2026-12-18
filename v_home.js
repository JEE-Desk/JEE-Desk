const V = {}, ACT = {};
const R = { tab: 'home', sub: null, p: {} }; // router state

const EXAM_DEFAULTS = { main: '2028-01-24', adv: '2028-05-21', confirmed: false };
const exams = () => DB.setting('exams', EXAM_DEFAULTS);
const DASH_DEFAULT = [['countdown', 'Countdown', 1], ['overview', 'Preparation overview', 1], ['priorities', "Today's priorities", 1], ['performance', 'Performance', 1], ['insight', 'Personal insight', 1], ['quote', 'Motivation', 1]];
const dashCfg = () => { const s = DB.setting('dash', null); if (!s) return DASH_DEFAULT.map(x => ({ id: x[0], on: !!x[2] })); const ids = s.map(x => x.id); DASH_DEFAULT.forEach(x => { if (!ids.includes(x[0])) s.push({ id: x[0], on: !!x[2] }); }); return s; };
const QUOTES = ['Small, consistent blocks beat occasional marathons.', 'Review your mistakes: every wrong answer points to a chapter.', 'Start with the hardest task while your energy is high.', 'A mock is for learning, not judging — analyse it the same day.', 'Rank is a lagging result; hours of focused work are the lead.', 'Rest is part of the plan, not a break from it.', 'Revise before you forget, not after.', 'Accuracy first; speed follows.'];

function countdownBlock(label, dateStr) {
  const t = +new Date(dateStr + 'T09:00:00') - Date.now();
  if (t <= 0) return `<div class="stat"><div class="l">${label}</div><div class="v">Date passed</div></div>`;
  const d = Math.floor(t / DAY), h = Math.floor(t % DAY / 36e5), m = Math.floor(t % 36e5 / 6e4);
  return `<div class="stat"><div class="l">${label}</div><div class="big">${d}<span class="mut" style="font-size:.4em"> days</span></div><div class="mut">${h}h ${m}m · ${fmtDate(dateStr)}</div></div>`;
}
const W = {
  countdown() {
    const e = exams();
    return `<div class="card"><div class="row between"><h3>JEE 2028 countdown</h3><button class="ghost sm" data-act="editExams">Edit dates</button></div><div class="grid2">${countdownBlock('JEE Main', e.main)}${countdownBlock('JEE Advanced', e.adv)}</div>${e.confirmed ? '' : '<div class="mut" style="margin-top:8px">Placeholder dates — the official 2028 dates are not announced. Tap Edit dates.</div>'}</div>`;
  },
  overview() {
    const ms = E.mocks(), l = ms[ms.length - 1], p = ms[ms.length - 2], tg = E.targets();
    const mk = m => m ? (E.mTotal(m) != null ? E.mTotal(m) + (m.max ? '/' + m.max : '') : '–') : '–';
    let air = '–';
    if (l && l.rank) air = '#' + l.rank + (l.rankOf ? ' of ' + l.rankOf : '') + ' (ALLEN)';
    const prog = tg.air ? (() => { const est = E.latestAirEst(); return est ? est : 'Set in Air Predictor'; })() : 'No target set';
    return `<div class="card"><h3>Preparation overview</h3>
    <div class="row" style="gap:14px">${ring(E.overallProg(), 74)}<div class="grid2" style="flex:1">
      <div class="stat"><div class="l">Today</div><div class="v">${fmtH(E.secsToday())}</div></div>
      <div class="stat"><div class="l">This week</div><div class="v">${fmtH(E.secsWeek())}</div></div></div></div>
    <div class="grid2" style="margin-top:10px">
      <div class="stat"><div class="l">Total hours</div><div class="v">${f1(hrs(E.secsTotal()))}h</div></div>
      <div class="stat"><div class="l">Accuracy (latest)</div><div class="v">${pct(E.accLatest())}</div></div>
      <div class="stat"><div class="l">Latest mock</div><div class="v">${mk(l)}</div></div>
      <div class="stat"><div class="l">Previous mock</div><div class="v">${mk(p)}</div></div>
      <div class="stat"><div class="l">Latest test rank</div><div class="v" style="font-size:1em">${air}</div></div>
      <div class="stat"><div class="l">Target AIR</div><div class="v" style="font-size:1em">${tg.air ? '≤ ' + Number(tg.air).toLocaleString() : 'not set'}</div></div></div>
    ${tg.air ? `<div class="mut" style="margin-top:6px">Progress toward target AIR: ${prog}</div>` : ''}</div>`;
  },
  priorities() {
    const g = E.todayGoals().filter(x => x.status !== 'rejected');
    return `<div class="card"><div class="row between"><h3>Today's priorities</h3><button class="ghost sm" data-act="go" data-a="more:coach">Open coach</button></div>${g.length ? `<div class="list">${g.map(x => `<div class="item"><div class="grow"><div class="t" style="${x.status === 'done' ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(x.title)}</div><div class="mut">${slotName(x.slot)} · ${x.minutes} min · ${x.priority}</div></div><button class="sm ${x.status === 'done' ? 'sec' : ''}" data-act="goalDone" data-a="${x.id}">${x.status === 'done' ? '✓' : 'Done'}</button></div>`).join('')}</div>` : `<div class="empty">No goals yet today.<br><button data-act="genGoals" style="margin-top:8px">Generate today's plan</button></div>`}</div>`;
  },
  performance() {
    const ms = E.mocks().slice(-8), S = { P: 'Physics', C: 'Chemistry', M: 'Mathematics' };
    const last = E.mocks()[E.mocks().length - 1];
    return `<div class="card"><h3>Performance</h3>${last && (last.P != null || last.C != null || last.M != null) ? `<div class="grid3">${['P', 'C', 'M'].map(s => `<div class="stat"><div class="l" style="color:${subjColor(s)}">${S[s]}</div><div class="v">${last[s] != null ? last[s] : '–'}</div>${bar(E.mSubjPct(last, s))}</div>`).join('')}</div>` : '<div class="empty">Add a mock test with subject marks.</div>'}
    <div style="margin-top:10px" class="mut">Recent score trend (% of max)</div>${lineChart([{ name: 'Score %', color: 'var(--acc)', pts: ms.map(E.mPct) }], ms.map(m => (m.date || '').slice(5)), { h: 120 })}</div>`;
  },
  insight() { return `<div class="card"><h3>Personal insight</h3><div>${esc(E.insight())}</div></div>`; },
  quote() { const q = QUOTES[Math.floor(Date.now() / DAY) % QUOTES.length]; return `<div class="card"><h3>Reminder</h3><div>${esc(q)}</div></div>`; }
};
const slotName = s => ({ P: 'Physics', C: 'Chemistry', M: 'Mathematics', REV: 'Revision', PRAC: 'Practice' }[s] || s);
E.latestAirEst = () => {
  const tg = E.targets(), ms = E.mocks().filter(m => m.percentile != null), l = ms[ms.length - 1]; if (!l) return null;
  const r = E.estimateAIR({ exam: 'Main', percentile: l.percentile }); return r.low != null ? 'est. AIR ~' + r.low.toLocaleString() + '–' + r.high.toLocaleString() + ' from latest percentile (assumption-based)' : null;
};
V.home = () => dashCfg().filter(x => x.on).map(x => W[x.id] ? W[x.id]() : '').join('') + `<div class="row" style="justify-content:center"><button class="ghost" data-act="editDash">Customise home screen</button></div>`;

ACT.editExams = () => {
  const e = exams();
  openSheet(`<h2>Exam dates</h2>${field('JEE Main 2028', 'xm', e.main, 'date')}${field('JEE Advanced 2028', 'xa', e.adv, 'date')}<p class="mut">Update when the official schedule is announced.</p><button data-act="saveExams" style="width:100%">Save</button>`);
};
ACT.saveExams = async () => { await DB.setSetting('exams', { main: val('xm'), adv: val('xa'), confirmed: true }); closeSheet(); render(); };
ACT.editDash = () => {
  const cfg = dashCfg(), nm = Object.fromEntries(DASH_DEFAULT.map(x => [x[0], x[1]]));
  openSheet(`<h2>Home screen</h2><div class="list">${cfg.map((x, i) => `<div class="item"><div class="grow">${nm[x.id]}</div><button class="sm sec" data-act="dashMove" data-a="${i}|-1">↑</button><button class="sm sec" data-act="dashMove" data-a="${i}|1">↓</button><button class="sm ${x.on ? '' : 'sec'}" data-act="dashTog" data-a="${i}">${x.on ? 'Shown' : 'Hidden'}</button></div>`).join('')}</div>`);
};
ACT.dashMove = async a => { const [i, d] = a.split('|').map(Number), c = dashCfg(), j = i + d; if (j < 0 || j >= c.length) return; [c[i], c[j]] = [c[j], c[i]]; await DB.setSetting('dash', c); ACT.editDash(); render(); };
ACT.dashTog = async a => { const c = dashCfg(); c[+a].on = !c[+a].on; await DB.setSetting('dash', c); ACT.editDash(); render(); };
ACT.genGoals = async () => { await E.generateGoals(false); render(); };
ACT.goalDone = async id => { const g = DB.get('goals', id); g.status = g.status === 'done' ? 'accepted' : 'done'; g.doneAt = Date.now(); await DB.put('goals', g); render(); };

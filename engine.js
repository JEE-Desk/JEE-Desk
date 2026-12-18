/* Calculation + rule-based recommendation engine. Everything here uses only data the user recorded. */
const E = {};

/* ---------- syllabus ---------- */
E.chProg = c => avg(TRACKS.map(t => c[t[0]] || 0));
E.chapters = subj => DB.all('chapters').filter(c => !subj || c.subj === subj);
E.subjProg = subj => { const l = E.chapters(subj); return l.length ? avg(l.map(E.chProg)) : 0; };
E.overallProg = () => { const l = E.chapters(); return l.length ? avg(l.map(E.chProg)) : 0; };

/* ---------- study time ---------- */
E.sessions = () => DB.all('sessions');
E.secsBetween = (from, to) => sum(E.sessions().filter(s => s.end >= from && s.end < to).map(s => s.sec));
E.secsToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return E.secsBetween(+d, +d + DAY) + E.liveSecs(); };
E.secsWeek = () => E.secsBetween(+startOfWeek(), +startOfWeek() + 7 * DAY) + E.liveSecs();
E.secsMonth = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(1); const e = new Date(d); e.setMonth(e.getMonth() + 1); return E.secsBetween(+d, +e) + E.liveSecs(); };
E.secsTotal = () => sum(E.sessions().map(s => s.sec)) + E.liveSecs();
E.liveSecs = () => { const t = E.timer(); return t.status === 'idle' ? 0 : E.timerElapsed(t); };
E.timer = () => DB.setting('timer', { status: 'idle', acc: 0, seg: 0 });
E.timerElapsed = t => (t.acc || 0) + (t.status === 'running' ? (Date.now() - t.seg) / 1000 : 0);
E.secsBy = (keyFn, from = 0) => { const m = {}; E.sessions().filter(s => s.end >= from).forEach(s => { const k = keyFn(s); m[k] = (m[k] || 0) + s.sec; }); return m; };
E.dailySecs = days => { const out = []; for (let i = days - 1; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); out.push({ d: dkey(d), sec: E.secsBetween(+d, +d + DAY) }); } return out; };

/* ---------- mocks ---------- */
E.mocks = () => DB.all('mocks').sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.created || 0) - (b.created || 0));
E.mTotal = m => m.total != null ? m.total : (m.P != null || m.C != null || m.M != null ? (m.P || 0) + (m.C || 0) + (m.M || 0) : null);
E.mAcc = m => (m.correct != null && m.wrong != null && (m.correct + m.wrong) > 0) ? m.correct / (m.correct + m.wrong) * 100 : null;
E.mAttempt = m => (m.correct != null && m.wrong != null && m.unatt != null && (m.correct + m.wrong + m.unatt) > 0) ? (m.correct + m.wrong) / (m.correct + m.wrong + m.unatt) * 100 : null;
E.mPct = m => { const t = E.mTotal(m); return t != null && m.max ? t / m.max * 100 : null; };
E.mSubjPct = (m, s) => m[s] != null && m.max ? m[s] / (m.max / 3) * 100 : null;
E.lastN = n => n === 'all' ? E.mocks() : E.mocks().slice(-n);
E.accLatest = () => { const l = E.mocks().filter(m => E.mAcc(m) != null); return l.length ? E.mAcc(l[l.length - 1]) : null; };

/* ---------- targets ---------- */
E.targets = () => DB.setting('targets', {});

/* ---------- weak/strong chapters ---------- */
E.mistakes = () => DB.all('mistakes');
E.weakChapters = () => {
  const mk = {}; E.mistakes().forEach(m => { if (m.chapterId && !m.resolved) mk[m.chapterId] = (mk[m.chapterId] || 0) + 1; });
  const flagged = {}; E.mocks().forEach(m => (m.weakCh || []).forEach(id => flagged[id] = (flagged[id] || 0) + 1));
  return E.chapters().map(c => {
    let score = 0; const why = [];
    if (c.status === 'Needs improvement') { score += 4; why.push('marked Needs improvement'); }
    if (c.confidence > 0 && c.confidence <= 2) { score += 3; why.push('low confidence (' + c.confidence + '/5)'); }
    if (mk[c.id]) { score += Math.min(4, mk[c.id] * 1.5); why.push(mk[c.id] + ' open mistake' + (mk[c.id] > 1 ? 's' : '')); }
    if (flagged[c.id]) { score += Math.min(4, flagged[c.id] * 1.5); why.push('flagged weak in ' + flagged[c.id] + ' mock(s)'); }
    return { c, score, why };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
};
E.strongChapters = () => {
  const flagged = {}; E.mocks().forEach(m => (m.strongCh || []).forEach(id => flagged[id] = (flagged[id] || 0) + 1));
  return E.chapters().filter(c => (c.confidence >= 4 && E.chProg(c) >= 60) || flagged[c.id] >= 2);
};
E.notRevised = days => E.chapters().filter(c => (c.status === 'Completed' || c.status === 'Revision pending' || c.theory >= 80) && (!c.lastRev || Date.now() - c.lastRev > days * DAY));

/* ---------- subject trend (last 3 vs previous 3 mocks) ---------- */
E.subjTrend = s => {
  const l = E.mocks().filter(m => E.mSubjPct(m, s) != null);
  if (l.length < 4) return null;
  const k = Math.min(3, Math.floor(l.length / 2)), a = avg(l.slice(-k).map(m => E.mSubjPct(m, s))), b = avg(l.slice(-2 * k, -k).map(m => E.mSubjPct(m, s)));
  return { delta: a - b, recent: a, prev: b, n: l.length };
};
E.pearson = (xs, ys) => {
  const n = xs.length; if (n < 4) return null; const mx = avg(xs), my = avg(ys);
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
};
E.studyVsScore = () => { // study hours in the 7 days before each mock vs that mock's score %
  const xs = [], ys = [];
  E.mocks().forEach(m => { const p = E.mPct(m); if (p == null || !m.date) return; const end = +new Date(m.date + 'T23:59:59'); xs.push(hrs(E.secsBetween(end - 7 * DAY, end))); ys.push(p); });
  return { n: xs.length, r: E.pearson(xs, ys) };
};

/* ---------- My State ---------- */
E.states = () => DB.all('states').sort((a, b) => a.ts - b.ts);
E.latestState = (maxAgeH = 24) => { const l = E.states(); const s = l[l.length - 1]; return s && (Date.now() - s.ts) / 36e5 <= maxAgeH ? s : null; };
E.analyseState = s => {
  const sub = { P: 'Physics', C: 'Chemistry', M: 'Mathematics' };
  const readiness = (s.energy + s.focus + s.sleep) / 3 - (s.stress - 3) * 0.4;
  const intensity = readiness >= 3.8 ? 'Push' : readiness >= 2.6 ? 'Steady' : 'Light';
  const avail = s.minutes || 0;
  const plan = { Push: [0.9, 'Deep work on your hardest material, then a timed practice block.'], Steady: [0.8, 'Normal day: one core study block per subject, one short revision block.'], Light: [0.6, 'Keep it light: shorter blocks, easier consolidation work (revision, formulas, mistake review) rather than new hard topics.'] }[intensity];
  const budget = Math.round(avail * plan[0] / 15) * 15;
  const parts = [];
  parts.push(`Energy ${s.energy}/5, focus ${s.focus}/5, sleep ${s.sleep}/5, stress ${s.stress}/5, confidence ${s.confidence}/5.`);
  if (s.understand <= 2 && s.solving >= 3) parts.push('You feel you can solve questions but are shaky on concepts — worth rebuilding theory for the chapters involved.');
  else if (s.understand >= 3 && s.solving <= 2) parts.push('You feel you understand concepts but struggle to solve — shift time toward timed problem practice.');
  else if (s.understand <= 2 && s.solving <= 2) parts.push('Both concept understanding and problem solving feel low — go slower on fewer chapters rather than wider.');
  if (s.satisfied <= 2) parts.push('You are not satisfied with your progress right now; that is useful information for the plan, not a verdict on you.');
  // subject priorities: difficult first, then lowest syllabus progress
  const diff = (s.difficult || []).map(x => ({ Physics: 'P', Chemistry: 'C', Mathematics: 'M' }[x])).filter(Boolean);
  const order = ['P', 'C', 'M'].sort((a, b) => (diff.includes(b) ? 30 : 0) - (diff.includes(a) ? 30 : 0) + (E.subjProg(a) - E.subjProg(b)));
  const goals = [];
  if (budget >= 30) {
    goals.push(`${Math.round(budget * 0.35)} min on ${sub[order[0]]} (your top priority right now)`);
    if (budget >= 90) goals.push(`${Math.round(budget * 0.25)} min on ${sub[order[1]]}`);
    if (budget >= 150) goals.push(`${Math.round(budget * 0.2)} min on ${sub[order[2]]}`);
    goals.push(`${Math.max(15, Math.round(budget * 0.15))} min revision / mistake review`);
  } else goals.push('Under 30 minutes available: do a single flashcard or mistake-book review session.');
  const advice = [];
  if (s.sleep <= 2) advice.push('Sleep was poor, so protect tonight\'s sleep; avoid long late sessions.');
  if (s.stress >= 4) advice.push('Stress is high. Use shorter Pomodoro blocks (e.g. 25/5), and pick tasks you can finish so the day ends with clear wins.');
  if (s.focus <= 2) advice.push('Focus is low: start with 15 minutes of easy problem solving to build momentum, phone out of reach.');
  if (s.energy <= 2) advice.push('Low energy: a short walk, water and food before the first block often helps more than forcing a long session.');
  if (!advice.length) advice.push('You look well set up today — start with the hardest task while energy is high.');
  const care = (s.stress >= 4 && s.sleep <= 2) ? 'If this heavy, tired pattern continues for several days, talking to a parent, mentor or friend is worth doing. This app is a study tool and cannot assess your health.' : '';
  const enc = s.confidence <= 2 ? 'Doubt is normal at this stage of a long preparation. What matters is the next honest block of work.' : 'Consistent small days are what move rank, and you are logging them.';
  return { intensity, budget, summary: parts.join(' '), goals, priorities: order.map(x => sub[x]), advice, care, encouragement: enc, rationale: plan[1] };
};
E.statePatterns = () => {
  const l = E.states(); if (l.length < 3) return ['Need at least 3 check-ins to detect patterns.'];
  const out = [], last = l.slice(-7), m = k => avg(last.map(x => x[k]));
  out.push(`Last ${last.length} check-ins average — energy ${f1(m('energy'))}, focus ${f1(m('focus'))}, stress ${f1(m('stress'))}, sleep ${f1(m('sleep'))}.`);
  const tc = {}; l.forEach(x => (x.trouble || []).forEach(t => tc[t] = (tc[t] || 0) + 1));
  const top = Object.entries(tc).sort((a, b) => b[1] - a[1]).filter(e => e[1] >= 2)[0]; if (top) out.push(`"${top[0]}" has been selected in ${top[1]} of ${l.length} check-ins.`);
  const dc = {}; l.forEach(x => (x.difficult || []).forEach(t => dc[t] = (dc[t] || 0) + 1));
  const dtop = Object.entries(dc).sort((a, b) => b[1] - a[1])[0]; if (dtop && dtop[1] >= 2) out.push(`${dtop[0]} is the subject you most often call difficult (${dtop[1]} times).`);
  if (l.length >= 6) { const lo = l.filter(x => x.sleep <= 2), hi = l.filter(x => x.sleep >= 4); if (lo.length >= 2 && hi.length >= 2) out.push(`On poor-sleep check-ins your focus averaged ${f1(avg(lo.map(x => x.focus)))} vs ${f1(avg(hi.map(x => x.focus)))} after good sleep.`); }
  const h = l.slice(-5).filter(x => x.stress >= 4).length; if (h >= 3) out.push(`Stress was 4–5 in ${h} of your last ${Math.min(5, l.length)} check-ins.`);
  return out;
};

/* ---------- Coach (offline, rule-based) ---------- */
E.goals = () => DB.all('goals');
E.coachSubjectOrder = () => {
  const st = E.latestState(), diff = st ? (st.difficult || []).map(x => ({ Physics: 'P', Chemistry: 'C', Mathematics: 'M' }[x])) : [];
  const lastM = E.mocks().filter(m => m.P != null && m.C != null && m.M != null && m.max).slice(-3);
  const week = E.secsBy(s => s.subj, +startOfWeek());
  return ['P', 'C', 'M'].map(s => {
    let sc = 100 - E.subjProg(s);
    const reasons = [`${Math.round(E.subjProg(s))}% of syllabus done`];
    if (lastM.length) { const mine = avg(lastM.map(m => E.mSubjPct(m, s))), all = avg(['P', 'C', 'M'].map(x => avg(lastM.map(m => E.mSubjPct(m, x))))); if (mine < all - 3) { sc += 15; reasons.push('below your other subjects in recent mocks'); } }
    if (diff.includes(s)) { sc += 12; reasons.push('you flagged it difficult'); }
    sc += E.weakChapters().filter(w => w.c.subj === s).length * 2;
    const tot = sum(Object.values(week)) || 1; if ((week[s] || 0) / tot < 0.2 && tot > 3600) { sc += 6; reasons.push('little time this week'); }
    return { s, score: sc, reasons };
  }).sort((a, b) => b.score - a.score);
};
E.pickChapter = s => {
  const l = E.chapters(s), weak = E.weakChapters().filter(w => w.c.subj === s)[0];
  if (weak) return { c: weak.c, why: 'It is your weakest chapter here (' + weak.why.join(', ') + ').' };
  const learning = l.filter(c => c.status === 'Learning').sort((a, b) => E.chProg(b) - E.chProg(a))[0];
  if (learning) return { c: learning, why: 'You already started it, so finishing it avoids half-learnt topics.' };
  const next = l.filter(c => c.status === 'Not started')[0];
  if (next) return { c: next, why: 'Next untouched chapter in syllabus order.' };
  const pend = l.filter(c => c.status === 'Revision pending')[0] || l[0];
  return pend ? { c: pend, why: 'Everything is started; consolidating this one.' } : null;
};
E.taskFor = c => {
  if (c.theory < 100) return ['Complete theory and make short notes', 'Theory + notes for ' + c.name];
  if (c.practice < 100) return ['Solve problems', 'Question practice for ' + c.name + ' (basic → JEE level)'];
  if (c.ncert < 100) return ['NCERT', 'NCERT exercises for ' + c.name];
  return ['PYQs', 'JEE PYQs for ' + c.name];
};
E.dueCards = () => DB.all('cards').filter(c => (c.due || '') <= today());
E.dueMistakes = () => E.mistakes().filter(m => !m.resolved && (m.reviewDue || '') <= today());
E.rolloverGoals = () => { // past unfinished goals become backlog ("missed")
  const t = today();
  DB.all('goals').forEach(g => { if (g.date < t && (g.status === 'proposed' || g.status === 'accepted')) { g.status = 'missed'; DB.put('goals', g); } });
};
E.todayGoals = () => DB.all('goals').filter(g => g.date === today());
E.generateGoals = async (force) => {
  E.rolloverGoals();
  let cur = E.todayGoals(); if (cur.length && !force) return cur;
  if (force) for (const g of cur.filter(g => g.status === 'proposed')) await DB.del('goals', g.id);
  cur = E.todayGoals();
  const st = E.latestState(); const an = st ? E.analyseState(st) : null;
  const tg = E.targets(); const weeklyT = tg.weeklyHours || 0;
  const base = st && st.minutes ? st.minutes : (weeklyT ? Math.round(weeklyT * 60 / 7 / 15) * 15 : 240);
  const budget = Math.max(45, Math.min(base, (an ? an.budget : base) || base));
  const order = E.coachSubjectOrder(), W = { 0: 0.3, 1: 0.2, 2: 0.15 };
  const slots = []; // [slot, weight]
  order.forEach((o, i) => slots.push({ slot: o.s, w: W[i], o }));
  slots.push({ slot: 'REV', w: 0.2 }); slots.push({ slot: 'PRAC', w: 0.15 });
  const carried = DB.all('goals').filter(g => g.status === 'missed' && !g.rescheduled).sort((a, b) => (b.date).localeCompare(a.date));
  const keep = {}; carried.forEach(g => { if (!keep[g.slot]) keep[g.slot] = g; });
  const made = [];
  for (const sl of slots) {
    if (cur.find(g => g.slot === sl.slot)) continue;
    let minutes = Math.max(20, Math.round(budget * sl.w / 5) * 5), g;
    if (['P', 'C', 'M'].includes(sl.slot)) {
      const pk = E.pickChapter(sl.slot); if (!pk) continue;
      const [what, title] = E.taskFor(pk.c);
      g = { slot: sl.slot, title, chapterId: pk.c.id, why: pk.why + ' Subject priority: ' + sl.o.reasons.join('; ') + '.', benefit: 'Moves ' + pk.c.name + ' closer to done (' + Math.round(E.chProg(pk.c)) + '% now).', deliverable: what + ' — finish at least one full block without switching topics.', priority: sl.o.score >= order[0].score - 0.01 ? 'High' : 'Medium' };
    } else if (sl.slot === 'REV') {
      let nr = E.notRevised(14).sort((a, b) => (a.lastRev || 0) - (b.lastRev || 0))[0], dc = E.dueCards().length, dm = E.dueMistakes().length;
      const parts = []; if (dc) parts.push(dc + ' flashcard(s) due'); if (dm) parts.push(dm + ' mistake(s) due for review');
      if (nr) parts.push('revise ' + nr.name + (nr.lastRev ? ' (last revised ' + Math.round((Date.now() - nr.lastRev) / DAY) + ' days ago)' : ' (never revised)'));
      if (!parts.length) {
        const done = E.chapters().filter(c => c.status === 'Completed' || c.theory >= 60).sort((a, b) => (a.lastRev || 0) - (b.lastRev || 0))[0];
        parts.push(done ? 'recall-test ' + done.name + ' from memory, then check your notes' : 'recap what you studied yesterday from memory (formulas, key steps)');
        if (done) nr = done;
      }
      g = { slot: 'REV', title: 'Revision: ' + parts.join(', '), chapterId: nr ? nr.id : '', why: 'Spaced revision stops completed chapters from decaying.', benefit: 'Better retention of what you have already studied.', deliverable: 'Clear the due flashcards/mistakes, then a quick formula/notes pass.', priority: dc + dm > 8 ? 'High' : 'Medium' };
    } else {
      const up = DB.all('events').filter(e => e.type === 'Mock test' && !e.done && e.date >= today() && (+new Date(e.date) - Date.now()) < 4 * DAY)[0];
      const lastM = E.mocks().slice(-1)[0], an2 = lastM && Date.now() - +new Date(lastM.date) < 3 * DAY && !lastM.analysed;
      if (an2) g = { slot: 'PRAC', title: 'Analyse your latest mock: ' + lastM.name, why: 'Mock analysis is where most score gain comes from, and it is still fresh.', benefit: 'Turns mistakes into specific chapters to fix.', deliverable: 'Log each wrong question in the Mistake Book with its mistake type.', priority: 'High' };
      else if (up) g = { slot: 'PRAC', title: 'Timed practice before ' + up.title, why: 'A mock test is coming within 4 days.', benefit: 'Speed and exam temperament.', deliverable: 'One timed section (e.g. 30 questions) and review it.', priority: 'High' };
      else { const wk = E.weakChapters()[0]; g = { slot: 'PRAC', title: wk ? 'Mixed practice incl. ' + wk.c.name : 'Mixed PYQ practice (timed)', chapterId: wk ? wk.c.id : '', why: wk ? 'Targeted practice on your weakest area.' : 'Regular timed practice builds accuracy.', benefit: 'Accuracy and speed under time pressure.', deliverable: 'A timed set; note every wrong question.', priority: 'Medium' }; }
    }
    if (keep[sl.slot] && keep[sl.slot].title && ['P', 'C', 'M'].includes(sl.slot)) { // reschedule missed goal into the same slot, shrunk so the day is not overloaded
      const k = keep[sl.slot]; g.title = k.title; g.chapterId = k.chapterId || g.chapterId; g.why = 'Carried over from ' + fmtDate(k.date) + ' (missed). ' + g.why; g.carried = (k.carried || 0) + 1; minutes = Math.min(minutes, Math.max(20, k.minutes || minutes));
      k.rescheduled = true; await DB.put('goals', k);
    }
    g.minutes = minutes; g.id = DB.uid(); g.date = today(); g.status = 'proposed'; made.push(g);
  }
  // keep total within budget
  let tot = sum(made.concat(cur).map(g => g.minutes)); if (tot > budget * 1.05) { const f = budget / tot; made.forEach(g => g.minutes = Math.max(15, Math.round(g.minutes * f / 5) * 5)); }
  for (const g of made) await DB.put('goals', g);
  // anything older than 5 days that was never rescheduled is parked (avoid unrealistic backlog)
  DB.all('goals').forEach(g => { if (g.status === 'missed' && !g.rescheduled && Date.now() - +new Date(g.date) > 5 * DAY) { g.rescheduled = true; g.parked = true; DB.put('goals', g); } });
  return E.todayGoals();
};
E.insight = () => {
  const ms = E.mocks(), w = E.weakChapters()[0], nr = E.notRevised(21);
  if (!ms.length && !E.sessions().length) return 'Start by logging a mock test or a study session — insights use only your recorded data.';
  if (ms.length >= 2) { const a = E.mPct(ms[ms.length - 1]), b = E.mPct(ms[ms.length - 2]); if (a != null && b != null) return `Your latest mock was ${a >= b ? 'up' : 'down'} ${f1(Math.abs(a - b))} percentage points on the previous one.` + (w ? ` Your top weak spot is ${w.c.name} (${w.why[0]}).` : ''); }
  if (w) return `Top weak spot: ${w.c.name} — ${w.why.join(', ')}.`;
  if (nr.length) return `${nr.length} studied chapter(s) have not been revised in 3 weeks, e.g. ${nr[0].name}.`;
  return 'Keep logging sessions and mocks — trends appear after a few data points.';
};

/* ---------- AIR estimation (reference data is user-supplied/verified; nothing is fabricated) ---------- */
E.airData = () => DB.all('airdata');
E.interp = (pts, x, key, outKey) => { // linear interpolation on user-entered official points; no extrapolation
  const p = pts.filter(q => q[key] != null && q[outKey] != null).sort((a, b) => a[key] - b[key]); if (p.length < 2) return null;
  if (x < p[0][key] || x > p[p.length - 1][key]) return { out: true };
  for (let i = 0; i < p.length - 1; i++) if (x >= p[i][key] && x <= p[i + 1][key]) { const t = (x - p[i][key]) / ((p[i + 1][key] - p[i][key]) || 1); return { v: p[i][outKey] + t * (p[i + 1][outKey] - p[i][outKey]) }; }
  return null;
};
E.estimateAIR = ({ exam, marks, max, percentile }) => {
  const sets = E.airData().filter(d => d.exam === exam), res = [], notes = [];
  const stdMax = exam === 'Main' ? 300 : null;
  sets.forEach(d => {
    if (percentile != null && d.appeared) res.push({ year: d.year, label: d.label, rank: Math.round(d.appeared * (100 - percentile) / 100), how: `percentile × ${d.appeared.toLocaleString()} candidates`, src: d.source });
    if (marks != null && d.points && d.points.length >= 2) {
      let m = marks; const dm = d.maxMarks || stdMax;
      if (max && dm && max !== dm) m = marks * dm / max;
      const r = E.interp(d.points, m, 'marks', 'rank');
      if (r && r.v != null) res.push({ year: d.year, label: d.label, rank: Math.round(r.v), how: 'interpolated between your entered official marks→rank points' + (max && dm && max !== dm ? ` (scaled ${max}→${dm})` : ''), src: d.source });
      else if (r && r.out) notes.push(`${d.label}: marks are outside the entered data range, so no extrapolation was made.`);
    }
  });
  const ranks = res.map(r => r.rank);
  return { res, low: ranks.length ? Math.min(...ranks) : null, high: ranks.length ? Math.max(...ranks) : null, notes };
};
E.requiredFor = air => { // percentile / marks needed for a target AIR, from user-entered datasets
  const out = [];
  E.airData().forEach(d => {
    if (d.exam === 'Main' && d.appeared) out.push({ label: d.label, kind: 'percentile', v: 100 - air / d.appeared * 100 });
    if (d.points && d.points.length >= 2) { const r = E.interp(d.points.map(p => ({ rank: p.rank, marks: p.marks })), air, 'rank', 'marks'); if (r && r.v != null) out.push({ label: d.label, kind: 'marks', v: r.v }); }
  });
  return out;
};

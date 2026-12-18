/* Syllabus tracker */
const SY = { subj: 'P', group: 'all', q: '' };
V.syllabus = () => {
  const subj = SY.subj, groups = [...new Set(E.chapters(subj).map(c => c.group))];
  const list = E.chapters(subj).filter(c => (SY.group === 'all' || c.group === SY.group) && c.name.toLowerCase().includes(SY.q.toLowerCase()));
  const weak = E.weakChapters().slice(0, 5);
  return `<div class="card"><div class="row" style="gap:14px">${ring(E.overallProg(), 70)}<div class="grow" style="flex:1"><div class="t">Overall syllabus</div>${['P', 'C', 'M'].map(s => `<div class="row between sm" style="margin-top:6px"><span style="width:90px">${subjName(s)}</span><div style="flex:1">${bar(E.subjProg(s))}</div><span class="mut" style="width:38px;text-align:right">${pct(E.subjProg(s))}</span></div>`).join('')}</div></div></div>
  ${weak.length ? `<div class="card"><h3>Weak chapters</h3><div class="list">${weak.map(w => `<div class="item" data-act="openChapter" data-a="${w.c.id}"><div class="grow"><div class="t">${esc(w.c.name)}</div><div class="mut">${esc(w.why.join(' · '))}</div></div><span class="pill bad">${subjName(w.c.subj)}</span></div>`).join('')}</div></div>` : ''}
  <div class="tabs">${['P', 'C', 'M'].map(s => `<button class="${SY.subj === s ? 'on' : ''}" data-act="sySubj" data-a="${s}">${subjName(s)}</button>`).join('')}</div>
  <div class="tabs"><button class="${SY.group === 'all' ? 'on' : ''}" data-act="syGroup" data-a="all">All</button>${groups.map(g => `<button class="${SY.group === g ? 'on' : ''}" data-act="syGroup" data-a="${esc(g)}">${esc(g)}</button>`).join('')}</div>
  <div class="row" style="margin-bottom:10px"><input id="syq" placeholder="Search chapters" value="${esc(SY.q)}" oninput="SY.q=this.value;clearTimeout(window._syt);window._syt=setTimeout(()=>{render();const e=document.getElementById('syq');e.focus();e.setSelectionRange(e.value.length,e.value.length)},350)"><button class="sec sm" data-act="addChapter">+ Topic</button></div>
  <div class="card"><div class="list">${list.map(c => `<div class="item" data-act="openChapter" data-a="${c.id}"><div class="grow"><div class="t">${esc(c.name)}${c.adv ? ' <span class="pill acc">Adv</span>' : ''}${c.custom ? ' <span class="pill">custom</span>' : ''}</div><div class="mut">${esc(c.group)} · ${esc(c.status)}${c.revisions ? ' · rev ×' + c.revisions : ''}</div>${bar(E.chProg(c))}</div><span class="mut">${pct(E.chProg(c))}</span></div>`).join('') || '<div class="empty">No chapters match.</div>'}</div></div>`;
};
ACT.sySubj = s => { SY.subj = s; SY.group = 'all'; render(); };
ACT.syGroup = g => { SY.group = g; render(); };
ACT.openChapter = id => {
  const c = DB.get('chapters', id), secs = E.secsBy(s => s.chapterId)[id] || 0;
  openSheet(`<div class="row between"><h2>${esc(c.name)}</h2><button class="ghost" data-act="closeSheet">Close</button></div>
  <div class="mut">${subjName(c.subj)} · ${esc(c.group)} · ${fmtH(secs)} studied</div>
  ${select('Status', 'c_status', STATUSES, c.status)}
  ${TRACKS.map(([k, n]) => `<label>${n}: <b id="v_${k}">${c[k]}%</b></label><input type="range" id="c_${k}" min="0" max="100" step="5" value="${c[k]}" oninput="document.getElementById('v_${k}').textContent=this.value+'%'">`).join('')}
  <label>Confidence</label>${rating('c_conf', 5, c.confidence, ['low', 'high'])}
  <div class="row between" style="margin-top:12px"><div>Revisions: <b id="c_revn">${c.revisions}</b>${c.lastRev ? `<span class="mut"> · last ${fmtDate(dkey(c.lastRev))}</span>` : ''}</div><button class="sec sm" data-act="chRev" data-a="${id}">+ Revised today</button></div>
  ${area('Personal notes', 'c_note', c.note)}
  ${c.custom ? field('Rename (custom topic)', 'c_name', c.name) : ''}
  <div class="row" style="margin-top:14px"><button style="flex:1" data-act="saveChapter" data-a="${id}">Save</button>${c.custom ? `<button class="dng" data-act="delChapter" data-a="${id}">Delete</button>` : ''}</div>`);
  window._conf = c.confidence;
};
ACT.rate = a => { const [id, v] = a.split('|'); const box = document.querySelector(`[data-rate="${id}"]`); [...box.children].forEach((b, i) => b.classList.toggle('on', i + 1 === +v)); if (id === 'c_conf') window._conf = +v; else (window._rate = window._rate || {})[id] = +v; };
ACT.chRev = async id => { const c = DB.get('chapters', id); c.revisions++; c.lastRev = Date.now(); await DB.put('chapters', c); $('#c_revn').textContent = c.revisions; toast('Revision logged'); };
ACT.saveChapter = async id => {
  const c = DB.get('chapters', id); c.status = val('c_status'); TRACKS.forEach(([k]) => c[k] = +val('c_' + k)); c.confidence = window._conf || 0; c.note = val('c_note');
  if (c.custom && val('c_name').trim()) c.name = val('c_name').trim();
  await DB.put('chapters', c); closeSheet(); render(); toast('Saved');
};
ACT.delChapter = id => confirmBox('Delete this custom topic?', async () => { await DB.del('chapters', id); closeSheet(); render(); }, 'Delete');
ACT.addChapter = () => {
  const gs = [...new Set(E.chapters(SY.subj).map(c => c.group))];
  openSheet(`<h2>Add custom topic</h2>${field('Topic name', 'n_name')}${select('Subject', 'n_subj', [['P', 'Physics'], ['C', 'Chemistry'], ['M', 'Mathematics']], SY.subj)}${field('Group (e.g. Class 11)', 'n_group', gs[0] || '')}<p class="mut">Use this when the official syllabus changes or you want to track a sub-topic.</p><button data-act="saveNewChapter" style="width:100%">Add</button>`);
};
ACT.saveNewChapter = async () => {
  const name = val('n_name').trim(); if (!name) return toast('Enter a name');
  await DB.put('chapters', { subj: val('n_subj'), group: val('n_group') || 'Custom', name, adv: false, status: 'Not started', theory: 0, notes: 0, practice: 0, ncert: 0, pyqMain: 0, pyqAdv: 0, revisions: 0, lastRev: null, confidence: 0, note: '', custom: true });
  closeSheet(); render();
};

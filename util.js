/* UI helpers: escaping, sheets, toasts, charts, rings, dates. */
const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
const sum = a => a.reduce((x, y) => x + y, 0);
const avg = a => a.length ? sum(a) / a.length : null;
const f1 = v => v == null ? '–' : (Math.round(v * 10) / 10).toString();
const pct = v => v == null ? '–' : Math.round(v) + '%';
const DAY = 864e5;
const dkey = d => { d = new Date(d); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const today = () => dkey(Date.now());
const fmtDate = d => d ? new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
const fmtTime = d => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const hrs = sec => (sec / 3600);
const fmtH = sec => { const m = Math.round(sec / 60); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm'; };
const hms = sec => { sec = Math.max(0, Math.floor(sec)); return [Math.floor(sec / 3600), Math.floor(sec % 3600 / 60), sec % 60].map(x => String(x).padStart(2, '0')).join(':'); };
const startOfWeek = (d = new Date()) => { d = new Date(d); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }; // Monday

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2400); }
function openSheet(html, full) { const s = $('#sheet'); s.className = 'sheet' + (full ? ' full' : ''); s.innerHTML = '<div>' + html + '</div>'; s.firstChild.scrollTop = 0; }
function closeSheet() { const s = $('#sheet'); s.classList.add('hidden'); s.innerHTML = ''; }
function confirmBox(msg, onYes, yesLabel = 'Confirm') {
  openSheet(`<h2>${esc(msg)}</h2><div class="row"><button class="sec" style="flex:1" data-act="closeSheet">Cancel</button><button class="dng" style="flex:1" id="cfmYes">${esc(yesLabel)}</button></div>`);
  $('#cfmYes').onclick = () => { closeSheet(); onYes(); };
}
const subjName = s => SUBJECTS[s] || 'Other';
const subjColor = s => ({ P: '#7c8cff', C: '#4cc38a', M: '#e8b04b' }[s] || '#8b93ab');

/* ---------- SVG charts ---------- */
function ring(p, size = 64, color = 'var(--acc)', label) {
  p = Math.max(0, Math.min(100, p || 0)); const r = size / 2 - 6, c = 2 * Math.PI * r;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--card2)" stroke-width="6"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c * p / 100} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><span style="font-size:${size / 4.6}px">${label != null ? label : Math.round(p) + '%'}</span></div>`;
}
const bar = p => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, p || 0))}%"></i></div>`;
/* series: [{name,color,pts:[{x(label),y}]}]  — x are category labels shared by index */
function lineChart(series, labels, opts = {}) {
  const W = 320, H = opts.h || 150, pl = 30, pr = 8, pt = 10, pb = 22;
  const ys = series.flatMap(s => s.pts.filter(v => v != null));
  if (!ys.length) return '<div class="empty">No data yet</div>';
  let mn = opts.min != null ? opts.min : Math.min(...ys), mx = opts.max != null ? opts.max : Math.max(...ys);
  if (mn === mx) { mn -= 1; mx += 1; }
  const pad = (mx - mn) * 0.08; if (opts.min == null) mn -= pad; if (opts.max == null) mx += pad;
  const n = labels.length, X = i => pl + (n <= 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (n - 1)), Y = v => pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb);
  let g = '';
  for (let i = 0; i <= 3; i++) { const v = mn + (mx - mn) * i / 3, y = Y(v); g += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="1"/><text x="${pl - 4}" y="${y + 3}" fill="var(--mut)" font-size="9" text-anchor="end">${Math.round(v * 10) / 10}</text>`; }
  const step = Math.ceil(n / 6);
  labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${X(i)}" y="${H - 6}" fill="var(--mut)" font-size="9" text-anchor="middle">${esc(l)}</text>`; });
  series.forEach(s => {
    let d = '', pen = false; s.pts.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`;
    s.pts.forEach((v, i) => { if (v != null) g += `<circle cx="${X(i)}" cy="${Y(v)}" r="2.6" fill="${s.color}"/>`; });
  });
  const leg = series.length > 1 ? `<div class="row wrap" style="gap:12px;margin-top:4px">${series.map(s => `<span class="mut"><span style="color:${s.color}">●</span> ${esc(s.name)}</span>`).join('')}</div>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${g}</svg>${leg}`;
}
function barChart(items, opts = {}) { // items [{label,value,color}]
  if (!items.length) return '<div class="empty">No data yet</div>';
  const W = 320, H = opts.h || 140, pl = 30, pb = 22, pt = 8, mx = Math.max(opts.max || 0, ...items.map(i => i.value), 0.0001);
  const bw = (W - pl - 8) / items.length; let g = '';
  items.forEach((it, i) => {
    const h = (it.value / mx) * (H - pb - pt), x = pl + i * bw + bw * 0.15, y = H - pb - h;
    g += `<rect x="${x}" y="${y}" width="${bw * 0.7}" height="${Math.max(h, 0)}" rx="3" fill="${it.color || 'var(--acc)'}"/>`;
    if (items.length <= 14 || i % 2 === 0) g += `<text x="${x + bw * 0.35}" y="${H - 8}" fill="var(--mut)" font-size="9" text-anchor="middle">${esc(it.label)}</text>`;
  });
  g += `<text x="${pl - 4}" y="${pt + 6}" fill="var(--mut)" font-size="9" text-anchor="end">${Math.round(mx * 10) / 10}</text><text x="${pl - 4}" y="${H - pb}" fill="var(--mut)" font-size="9" text-anchor="end">0</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${g}</svg>`;
}

/* ---------- form helpers ---------- */
const field = (label, id, val = '', type = 'text', extra = '') => `<label for="${id}">${esc(label)}</label><input id="${id}" type="${type}" value="${esc(val)}" ${extra}>`;
const area = (label, id, val = '') => `<label for="${id}">${esc(label)}</label><textarea id="${id}">${esc(val)}</textarea>`;
const select = (label, id, opts, val) => `<label for="${id}">${esc(label)}</label><select id="${id}">${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
const val = id => { const e = document.getElementById(id); return e ? e.value : ''; };
function rating(id, n, cur, labels) { return `<div class="rate" data-rate="${id}">${Array.from({ length: n }, (_, i) => `<button type="button" class="${cur === i + 1 ? 'on' : ''}" data-act="rate" data-a="${id}|${i + 1}">${i + 1}</button>`).join('')}</div>${labels ? `<div class="row between mut" style="margin-top:3px"><span>${labels[0]}</span><span>${labels[1]}</span></div>` : ''}`; }
function chips(id, opts, sel) { return `<div class="chips" data-chips="${id}">${opts.map(o => `<button type="button" class="${sel.includes(o) ? 'on' : ''}" data-act="chip" data-a="${esc(o)}">${esc(o)}</button>`).join('')}</div>`; }
const chapterOpts = (subj, withBlank = true) => (withBlank ? [['', '— none —']] : []).concat(DB.all('chapters').filter(c => !subj || c.subj === subj).sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name]));
const chapName = id => { const c = DB.get('chapters', id); return c ? c.name : ''; };
const SUBJ_OPTS = [['P', 'Physics'], ['C', 'Chemistry'], ['M', 'Mathematics'], ['O', 'Other']];

/* file download / share */
async function saveFile(name, blob) {
  try {
    const f = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
function readFileBuf(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsArrayBuffer(file); }); }
const urlFor = x => URL.createObjectURL(new Blob([x.buf], { type: x.type || 'image/jpeg' }));

// Shared UI helpers: action registry, modal, toast, tooltip, small components, shared forms.
import { S, subj, commit, sessMin } from './store.js';
import { esc, uid, today, nowHM, toMin, fromMin, fmtHM } from './util.js';

export const actions = {};
export const ui = { open: new Set(), rerender: () => {} };

/* ---------------------------------------------------------------- modal */

let modalCleanup = null;
export function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
  document.body.classList.remove('modal-open');
  if (modalCleanup) { modalCleanup(); modalCleanup = null; }
}

export function modal({ title, body, submit = 'Save', onSubmit, extra = '', wide = false }) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-bg" data-close-bg>
    <form class="modal ${wide ? 'wide' : ''}" novalidate>
      <header><h3>${title}</h3><button type="button" class="icon-btn" data-close aria-label="Close">✕</button></header>
      <div class="modal-body">${body}</div>
      <footer>${extra}<span class="sp"></span><button type="button" class="btn ghost" data-close>Cancel</button>${submit ? `<button class="btn primary" type="submit">${submit}</button>` : ''}</footer>
    </form></div>`;
  document.body.classList.add('modal-open');
  const form = root.querySelector('form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = {};
    new FormData(form).forEach((v, k) => { fd[k] = typeof v === 'string' ? v.trim() : v; });
    form.querySelectorAll('input[type=checkbox][name]').forEach((cb) => { fd[cb.name] = cb.checked; });
    if (onSubmit && onSubmit(fd, form) === false) return;
    closeModal();
  });
  root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
  root.querySelector('[data-close-bg]').addEventListener('mousedown', (e) => { if (e.target.hasAttribute('data-close-bg')) closeModal(); });
  const onKey = (e) => { if (e.key === 'Escape') closeModal(); };
  document.addEventListener('keydown', onKey);
  modalCleanup = () => document.removeEventListener('keydown', onKey);
  setTimeout(() => form.querySelector('input:not([type=hidden]):not([type=checkbox]),textarea,select')?.focus(), 30);
  return form;
}

/* ---------------------------------------------------------------- toast & tooltip */

let toastT;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 2600);
}

export function initTooltip() {
  const tip = document.getElementById('tip');
  let hideT;
  const show = (el, x, y) => {
    tip.textContent = el.getAttribute('data-tip');
    tip.classList.add('show');
    const r = tip.getBoundingClientRect();
    let left = x - r.width / 2, top = y - r.height - 12;
    left = Math.max(8, Math.min(window.innerWidth - r.width - 8, left));
    if (top < 8) top = y + 16;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  };
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('[data-tip]');
    if (!el || e.pointerType === 'touch') return;
    show(el, e.clientX, e.clientY);
  });
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest('[data-tip]');
    if (!el || e.pointerType === 'touch') { if (e.pointerType !== 'touch') tip.classList.remove('show'); return; }
    show(el, e.clientX, e.clientY);
  });
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-tip]');
    if (e.pointerType !== 'touch') return;
    if (!el || el.closest('button,a,input,select,label')) { tip.classList.remove('show'); return; }
    show(el, e.clientX, e.clientY);
    clearTimeout(hideT);
    hideT = setTimeout(() => tip.classList.remove('show'), 2200);
  });
  window.addEventListener('scroll', () => tip.classList.remove('show'), { passive: true });
}

/* ---------------------------------------------------------------- components */

export const pageHead = (title, sub = '', right = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${right ? `<div class="head-actions">${right}</div>` : ''}</div>`;
export const tile = (label, value, sub = '', cls = '') => `<div class="tile ${cls}"><span class="tile-label">${label}</span><b class="tile-value">${value}</b>${sub ? `<span class="tile-sub">${sub}</span>` : ''}</div>`;
export const card = (title, body, right = '', cls = '') => `<section class="card ${cls}">${title ? `<div class="card-head"><h2>${title}</h2>${right ? `<div>${right}</div>` : ''}</div>` : ''}${body}</section>`;
export const empty = (msg, action = '') => `<div class="empty"><p>${msg}</p>${action}</div>`;
export const subjDot = (s) => (s ? `<i class="dot" style="background:${s.color}"></i>` : '');
export const subjChip = (sid) => { const s = subj(sid); return s ? `<span class="chip subj">${subjDot(s)}${esc(s.short)}</span>` : ''; };
export const tabs = (items, active, act) => `<div class="tabs" role="tablist">${items.map(([k, l]) => `<button class="tab ${k === active ? 'on' : ''}" data-act="${act}" data-v="${k}" role="tab" aria-selected="${k === active}">${l}</button>`).join('')}</div>`;

export function subjectOptions(selected = '', { blank = '', only = null } = {}) {
  return (blank ? `<option value="">${blank}</option>` : '') + S.subjects.filter((s) => !only || only(s)).map((s) => `<option value="${s.id}" ${s.id === selected ? 'selected' : ''}>${esc(s.short)} — ${esc(s.name)}</option>`).join('');
}
export function chapterOptions(sid, selected = '', blank = '— Whole subject / mixed —') {
  const s = subj(sid);
  if (!s) return `<option value="">${blank}</option>`;
  let html = `<option value="">${blank}</option>`, area = null;
  for (const c of s.chapters) {
    if (c.area && c.area !== area) { if (area !== null) html += '</optgroup>'; html += `<optgroup label="${esc(c.area)}">`; area = c.area; }
    html += `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${esc(c.name)}</option>`;
  }
  if (area !== null) html += '</optgroup>';
  return html;
}
export const options = (pairs, selected) => pairs.map(([v, l]) => `<option value="${v}" ${String(v) === String(selected) ? 'selected' : ''}>${esc(l)}</option>`).join('');

// subject <select data-chg="pickSubj"> updates the chapter select in the same form
actions.pickSubj = (el) => {
  const form = el.closest('form, .form');
  const ch = form && form.querySelector('select[name=chapterId]');
  if (ch) ch.innerHTML = chapterOptions(el.value);
};

/* ---------------------------------------------------------------- session form (used by hours, dashboard, planner) */

export function openSessionModal(existing = null, defaults = {}) {
  const x = existing || { date: defaults.date || today(), subjectId: defaults.subjectId || S.subjects[0].id, chapterId: defaults.chapterId || '', start: defaults.start || fromMin(Math.max(0, toMin(nowHM()) - 60)), end: defaults.end || nowHM(), breakMin: 0, questions: '', note: '' };
  modal({
    title: existing ? 'Edit study session' : 'Log a study session',
    body: `<div class="grid2">
        <label>Date<input type="date" name="date" value="${x.date}" required></label>
        <label>Subject<select name="subjectId" data-chg="pickSubj">${subjectOptions(x.subjectId)}</select></label>
      </div>
      <label>Chapter<select name="chapterId">${chapterOptions(x.subjectId, x.chapterId)}</select></label>
      <div class="grid3">
        <label>Start<input type="time" name="start" value="${x.start}" required></label>
        <label>End<input type="time" name="end" value="${x.end}" required></label>
        <label>Break (min)<input type="number" name="breakMin" min="0" step="1" value="${x.breakMin || 0}"></label>
      </div>
      <div class="grid2">
        <label>Questions solved<input type="number" name="questions" min="0" value="${x.questions || ''}" placeholder="optional"></label>
        <label>Note<input name="note" value="${esc(x.note || '')}" placeholder="optional"></label>
      </div>
      <p class="muted small">Productive time = end − start − break. Breaks never count as study.</p>`,
    extra: existing ? '<button type="button" class="btn danger ghost" data-act="delSession" data-id="' + existing.id + '">Delete</button>' : '',
    onSubmit: (f) => {
      if (!f.start || !f.end) { toast('Enter start and end time'); return false; }
      const rec = { date: f.date || today(), subjectId: f.subjectId, chapterId: f.chapterId, start: f.start, end: f.end, breakMin: +f.breakMin || 0, questions: +f.questions || 0, note: f.note };
      if (sessMin(rec) <= 0) { toast('Session has no productive time — check times / break'); return false; }
      if (existing) Object.assign(existing, rec); else S.sessions.push({ id: uid(), source: 'manual', ...rec });
      commit();
      toast(existing ? 'Session updated' : `Logged ${fmtHM(sessMin(rec))}`);
    },
  });
}

actions.addSession = (el) => openSessionModal(null, { date: el.dataset.date, subjectId: el.dataset.subj, chapterId: el.dataset.chap });
actions.editSession = (el) => { const x = S.sessions.find((s) => s.id === el.dataset.id); if (x) openSessionModal(x); };
actions.delSession = (el) => {
  if (!confirm('Delete this session?')) return;
  S.sessions = S.sessions.filter((s) => s.id !== el.dataset.id);
  closeModal();
  commit();
  toast('Session deleted');
};

export function sessionRow(x, { showDate = false } = {}) {
  const s = subj(x.subjectId);
  const ch = s?.chapters.find((c) => c.id === x.chapterId);
  return `<div class="row-item">
    <div class="ri-main">
      <div class="ri-title">${subjDot(s)}<b>${esc(s?.short || '—')}</b>${ch ? `<span class="muted"> · ${esc(ch.name)}</span>` : ''}</div>
      <div class="ri-sub muted small">${showDate ? esc(x.date) + ' · ' : ''}${x.start || ''}–${x.end || ''}${+x.breakMin ? ` · break ${x.breakMin}m` : ''}${+x.questions ? ` · ${x.questions} Qs` : ''}${x.source === 'timer' ? ' · ⏱ timer' : ''}${x.note ? ' · ' + esc(x.note) : ''}</div>
    </div>
    <b class="ri-val">${fmtHM(sessMin(x))}</b>
    <button class="icon-btn" data-act="editSession" data-id="${x.id}" aria-label="Edit">✎</button>
  </div>`;
}

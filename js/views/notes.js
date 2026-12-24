// Notes & quick revision: provisions, short notes, difficult questions, mnemonics, formulas, last-minute list. Searchable.
import { S, subj, commit } from '../store.js';
import { NOTE_TYPES } from '../data.js';
import { esc, uid, today, fmtDate } from '../util.js';
import { actions, ui, pageHead, card, modal, closeModal, toast, options, subjectOptions, subjDot } from '../ui.js';

const TYPE_LABEL = Object.fromEntries(NOTE_TYPES);
const TYPE_ICON = { provision: '§', note: '✎', question: '?', mnemonic: '✦', formula: 'ƒ', lastminute: '⚡' };
let f = { type: '', subject: '', q: '' };

function noteModal(x = null, defType = 'note') {
  const r = x || { type: f.type || defType, subjectId: f.subject || '', title: '', body: '', tags: '' };
  modal({
    wide: true,
    title: x ? 'Edit note' : 'New note',
    body: `<div class="grid2"><label>Type<select name="type">${options(NOTE_TYPES, r.type)}</select></label>
      <label>Subject<select name="subjectId">${subjectOptions(r.subjectId, { blank: '— General —' })}</select></label></div>
      <label>Title<input name="title" value="${esc(r.title)}" placeholder="e.g. Sec 2(76) – Related party" required></label>
      <label>Content<textarea name="body" rows="8" placeholder="Write freely. Line breaks are kept.">${esc(r.body)}</textarea></label>
      <label>Tags<input name="tags" value="${esc(r.tags || '')}" placeholder="comma separated, e.g. important, amendment"></label>`,
    extra: x ? `<button type="button" class="btn ghost danger" data-act="noteDel" data-id="${x.id}">Delete</button>` : '',
    onSubmit: (d) => {
      if (!d.title) { toast('Add a title'); return false; }
      const rec = { type: d.type, subjectId: d.subjectId, title: d.title, body: d.body, tags: d.tags, updated: today() };
      if (x) Object.assign(x, rec); else S.notes.push({ id: uid(), created: today(), pinned: false, done: false, ...rec });
      commit();
    },
  });
}
actions.noteAdd = (el) => noteModal(null, el.dataset.type);
actions.noteEdit = (el) => { const x = S.notes.find((n) => n.id === el.dataset.id); if (x) noteModal(x); };
actions.noteDel = (el) => { if (!confirm('Delete this note?')) return; S.notes = S.notes.filter((n) => n.id !== el.dataset.id); closeModal(); commit(); };
actions.notePin = (el) => { const x = S.notes.find((n) => n.id === el.dataset.id); if (x) { x.pinned = !x.pinned; commit(); } };
actions.noteDone = (el) => { const x = S.notes.find((n) => n.id === el.dataset.id); if (x) { x.done = !x.done; commit(); } };
actions.noteType = (el) => { f.type = el.dataset.v; ui.rerender(); };
actions.noteSubj = (el) => { f.subject = el.value; ui.rerender(); };
actions.noteSearch = (el) => { f.q = el.value; const box = document.getElementById('note-list'); if (box) box.innerHTML = list(); };

const hl = (text, q) => {
  const e = esc(text);
  if (!q) return e;
  const safe = esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return e.replace(new RegExp(safe, 'gi'), (m) => `<mark>${m}</mark>`);
};

function list() {
  const q = f.q.trim().toLowerCase();
  const items = S.notes.filter((n) => (!f.type || n.type === f.type) && (!f.subject || n.subjectId === f.subject)
    && (!q || [n.title, n.body, n.tags, subj(n.subjectId)?.short].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (b.pinned - a.pinned) || (a.type === 'lastminute' && b.type === 'lastminute' ? a.done - b.done : 0) || (b.updated || '').localeCompare(a.updated || ''));
  if (!items.length) return `<p class="muted">${S.notes.length ? 'No notes match your search.' : 'Nothing saved yet. Add provisions, mnemonics, formulas and your last-minute list here.'}</p>`;
  return items.map((n) => {
    const s = subj(n.subjectId);
    return `<article class="note t-${n.type} ${n.pinned ? 'pinned' : ''} ${n.done ? 'done' : ''}">
      <header><span class="note-type">${TYPE_ICON[n.type]} ${TYPE_LABEL[n.type]}</span>${s ? `<span class="chip subj">${subjDot(s)}${esc(s.short)}</span>` : ''}<span class="sp"></span>
        <button class="icon-btn sm ${n.pinned ? 'on' : ''}" data-act="notePin" data-id="${n.id}" data-tip="${n.pinned ? 'Unpin' : 'Pin to top'}">📌</button>
        <button class="icon-btn sm" data-act="noteEdit" data-id="${n.id}" aria-label="Edit">✎</button></header>
      <h3>${n.type === 'lastminute' ? `<label class="check"><input type="checkbox" ${n.done ? 'checked' : ''} data-chg="noteDone" data-id="${n.id}"> ${hl(n.title, f.q)}</label>` : hl(n.title, f.q)}</h3>
      ${n.body ? `<div class="note-body pre">${hl(n.body, f.q)}</div>` : ''}
      ${n.tags ? `<div class="chips">${n.tags.split(',').map((t) => t.trim()).filter(Boolean).map((t) => `<span class="chip">#${hl(t, f.q)}</span>`).join('')}</div>` : ''}
    </article>`;
  }).join('');
}

export function renderNotes() {
  const counts = Object.fromEntries(NOTE_TYPES.map(([k]) => [k, S.notes.filter((n) => n.type === k).length]));
  return `${pageHead('Notes & quick revision', 'Your private notebook — searchable from anywhere.', '<button class="btn primary" data-act="noteAdd">+ New note</button>')}
  <div class="filters sticky-filters">
    <input type="search" id="note-search" placeholder="Search provisions, mnemonics, formulas…" value="${esc(f.q)}" data-inp="noteSearch" aria-label="Search notes">
    <select data-chg="noteSubj" aria-label="Subject"><option value="">All subjects</option>${S.subjects.map((s) => `<option value="${s.id}" ${f.subject === s.id ? 'selected' : ''}>${esc(s.short)}</option>`).join('')}</select>
  </div>
  <div class="chips filter-chips">
    <button class="chip btn-chip ${!f.type ? 'on' : ''}" data-act="noteType" data-v="">All · ${S.notes.length}</button>
    ${NOTE_TYPES.map(([k, l]) => `<button class="chip btn-chip ${f.type === k ? 'on' : ''}" data-act="noteType" data-v="${k}">${TYPE_ICON[k]} ${l} · ${counts[k]}</button>`).join('')}
  </div>
  <div id="note-list" class="notes-grid">${list()}</div>`;
}

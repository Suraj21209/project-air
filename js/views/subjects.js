// Subjects, subject detail (chapter checklist), revision management and test series.
import {
  S, subj, commit, findChapter, makeChapter, idx, subjPct, chaptersDone, subjRevPct, currentRevision, chapQ, subjQ, subjPYQ,
  LV, revCount, levelPct, lastTouch, nextRevDue, testStats, getTest, testPct, isDone, testsOrdered, overallRevPct, allChapters, examStart,
} from '../store.js';
import { STATUSES, TEST_SLOTS } from '../data.js';
import { esc, uid, today, addDays, diffDays, fmtDate, fmtHM, pct, parseYmd, monthKey, addMonths, daysInMonth, fmtMonth, pad, DOW, weekStart } from '../util.js';
import { actions, ui, pageHead, card, tile, empty, subjDot, modal, closeModal, toast, options, tabs } from '../ui.js';
import { ring, pbar, hbars, lineChart, spark } from '../charts.js';

const STATUS_LABEL = Object.fromEntries(STATUSES);
const getC = (el) => findChapter(el.dataset.c);
let chFilter = 'all';

/* ---------------------------------------------------------------- subjects overview */

function subjectCard(s) {
  const cr = currentRevision(s);
  const ts = testStats(s.id);
  const mins = idx().sub[s.id] || 0;
  return `<a class="card subj-card" href="#/subject/${s.id}" style="--c:${s.color}">
    <div class="sc-top">${ring(subjPct(s), { color: s.color, size: 70, label: s.short + ' syllabus' })}
      <div><span class="eyebrow">Group ${s.group}</span><h3>${esc(s.short)}</h3><p class="muted small">${esc(s.name)}</p></div></div>
    <div class="sc-stats">
      <span><b>${chaptersDone(s)}/${s.chapters.length}</b> chapters</span>
      <span><b>${cr.short}</b> ${cr.level <= 4 ? cr.pct + '%' : ''}</span>
      <span><b>${fmtHM(mins)}</b> studied</span>
      <span><b>${ts.avg === null ? '—' : Math.round(ts.avg) + '%'}</b> test avg</span>
    </div>
  </a>`;
}

export function renderSubjects() {
  return `${pageHead('Subjects', 'Seven papers, two groups. Tap a subject to open its chapter checklist.')}
    <h2 class="group-h">Group 1</h2>
    <div class="grid-cards">${S.subjects.filter((s) => s.group === 1).map(subjectCard).join('')}</div>
    <h2 class="group-h">Group 2</h2>
    <div class="grid-cards">${S.subjects.filter((s) => s.group === 2).map(subjectCard).join('')}</div>`;
}

/* ---------------------------------------------------------------- chapter actions */

function setStatus(c, s, v) {
  if (v === c.status) return;
  if (v === 'done' && !c.completedOn) c.completedOn = today();
  if (v === 'rev') c.flags = (c.flags || 0) + 1;
  if (v === 'ns' || v === 'learn') c.completedOn = c.status === 'done' || c.status === 'rev' ? c.completedOn : '';
  c.status = v;
}
actions.chStatus = (el) => { const f = getC(el); if (!f) return; setStatus(f.c, f.s, el.value); commit(); };
actions.chConf = (el) => { const f = getC(el); if (!f) return; const v = +el.dataset.v; f.c.confidence = f.c.confidence === v ? 0 : v; commit(); };
actions.chRev = (el) => {
  const f = getC(el); if (!f) return;
  const lv = el.dataset.lv;
  if (f.c.rev[lv]) {
    f.c.rev[lv] = '';
    const i = S.revLog.map((r) => r.chapterId === f.c.id && r.level === lv).lastIndexOf(true);
    if (i >= 0) S.revLog.splice(i, 1);
  } else {
    f.c.rev[lv] = today();
    S.revLog.push({ date: today(), subjectId: f.s.id, chapterId: f.c.id, level: lv });
    if (f.c.status === 'ns' || f.c.status === 'learn') { f.c.status = 'done'; f.c.completedOn = f.c.completedOn || today(); }
    toast(`${lv === 'q' ? 'Quick revision' : lv.toUpperCase()} marked · ${f.c.name}`);
  }
  commit();
};
actions.chNum = (el) => {
  const f = getC(el); if (!f) return;
  const v = Math.max(0, +el.value || 0);
  if (el.dataset.f === 'q') f.c.qManual = Math.max(0, v - (chapQ(f.c) - (+f.c.qManual || 0)));
  else f.c.pyqs = v;
  commit();
};
actions.chWeak = (el) => { const f = getC(el); if (!f) return; f.c.weak = !f.c.weak; commit(); };
actions.chOpen = (el) => { const id = el.dataset.c; ui.open.has(id) ? ui.open.delete(id) : ui.open.add(id); ui.rerender(); };
actions.chField = (el) => { const f = getC(el); if (!f) return; f.c[el.dataset.f] = el.value; commit(); };
actions.topicAdd = (form) => {
  const f = findChapter(form.dataset.c); const inp = form.querySelector('input');
  if (!f || !inp.value.trim()) return;
  inp.value.split(/\n|;/).map((t) => t.trim()).filter(Boolean).forEach((t) => f.c.topics.push({ id: uid(), t, done: false }));
  commit();
  setTimeout(() => document.querySelector(`form[data-c="${f.c.id}"] input`)?.focus(), 20);
};
actions.topicToggle = (el) => { const f = getC(el); const t = f?.c.topics.find((x) => x.id === el.dataset.t); if (t) { t.done = !t.done; commit(); } };
actions.topicDel = (el) => { const f = getC(el); if (!f) return; f.c.topics = f.c.topics.filter((x) => x.id !== el.dataset.t); commit(); };
actions.chRename = (el) => {
  const f = getC(el); if (!f) return;
  modal({
    title: 'Edit chapter',
    body: `<label>Chapter name<input name="name" value="${esc(f.c.name)}" required></label>${f.s.id === 'tax' ? `<label>Area<select name="area">${options([['Income Tax', 'Income Tax'], ['GST', 'GST'], ['Customs', 'Customs']], f.c.area)}</select></label>` : ''}`,
    onSubmit: (d) => { if (!d.name) return false; f.c.name = d.name; if (d.area) f.c.area = d.area; commit(); },
  });
};
actions.chDelete = (el) => {
  const f = getC(el); if (!f) return;
  if (!confirm(`Delete chapter "${f.c.name}"? Its checklist data will be lost (study sessions stay).`)) return;
  f.s.chapters = f.s.chapters.filter((c) => c.id !== f.c.id);
  commit();
};
actions.chAdd = (el) => {
  const s = subj(el.dataset.s); if (!s) return;
  modal({
    title: `Add chapter · ${esc(s.short)}`,
    body: `<label>Chapter name<input name="name" required placeholder="e.g. Law of Torts"></label>${s.id === 'tax' ? `<label>Area<select name="area">${options([['Income Tax', 'Income Tax'], ['GST', 'GST'], ['Customs', 'Customs']], 'Income Tax')}</select></label>` : ''}`,
    onSubmit: (d) => {
      if (!d.name) return false;
      const c = makeChapter(d.name, d.area || '');
      if (d.area) { const lastIdx = s.chapters.map((x) => x.area).lastIndexOf(d.area); s.chapters.splice(lastIdx + 1, 0, c); } else s.chapters.push(c);
      commit();
    },
  });
};
actions.chFilter = (el) => { chFilter = el.dataset.v; ui.rerender(); };
actions.chMove = (el) => {
  const f = getC(el); if (!f) return;
  const arr = f.s.chapters, i = arr.indexOf(f.c), j = i + (+el.dataset.d);
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  commit();
};

/* ---------------------------------------------------------------- subject detail */

const revChips = (c) => `<div class="rev-chips">${[['r1', 'R1'], ['r2', 'R2'], ['r3', 'R3'], ['q', 'Quick']].map(([lv, l]) => `<button class="rchip ${c.rev[lv] ? 'on' : ''}" data-act="chRev" data-c="${c.id}" data-lv="${lv}" data-tip="${c.rev[lv] ? `${l} done on ${fmtDate(c.rev[lv])} — tap to undo` : `Mark ${l} done today`}">${l}</button>`).join('')}</div>`;
const confDots = (c) => `<div class="conf" aria-label="Confidence">${[1, 2, 3, 4, 5].map((v) => `<button class="cdot ${c.confidence >= v ? 'on' : ''}" data-act="chConf" data-c="${c.id}" data-v="${v}" data-tip="Confidence ${v}/5"></button>`).join('')}</div>`;

function chapterRow(s, c) {
  const open = ui.open.has(c.id);
  const mins = idx().chap[c.id] || 0;
  const tDone = c.topics.filter((t) => t.done).length;
  const overdue = c.deadline && c.deadline < today() && c.status !== 'done';
  return `<div class="ch-row st-${c.status} ${open ? 'open' : ''}">
    <div class="ch-main">
      <button class="ch-name" data-act="chOpen" data-c="${c.id}" aria-expanded="${open}">
        <span class="caret">${open ? '▾' : '▸'}</span>
        <span>${esc(c.name)}</span>
        ${c.weak ? '<span class="tag pink">weak</span>' : ''}${overdue ? '<span class="tag warn">overdue</span>' : ''}${c.flags > 1 ? `<span class="tag">↻${c.flags}</span>` : ''}
      </button>
      <div class="ch-ctrls">
        <select class="st-sel st-${c.status}" data-chg="chStatus" data-c="${c.id}" aria-label="Status">${options(STATUSES, c.status)}</select>
        ${confDots(c)}
        ${revChips(c)}
        <label class="num" data-tip="Questions practised (incl. logged sessions)">Q<input type="number" min="0" id="q-${c.id}" value="${chapQ(c)}" data-chg="chNum" data-f="q" data-c="${c.id}"></label>
        <label class="num" data-tip="PYQs completed">PYQ<input type="number" min="0" id="p-${c.id}" value="${c.pyqs || 0}" data-chg="chNum" data-f="pyqs" data-c="${c.id}"></label>
        <button class="icon-btn star ${c.weak ? 'on' : ''}" data-act="chWeak" data-c="${c.id}" data-tip="Mark as weak topic">⚑</button>
      </div>
    </div>
    ${open ? `<div class="ch-detail">
      <div class="grid3 form">
        <label>Deadline<input type="date" value="${c.deadline || ''}" data-chg="chField" data-f="deadline" data-c="${c.id}"></label>
        <label>Completed on<input type="date" value="${c.completedOn || ''}" data-chg="chField" data-f="completedOn" data-c="${c.id}"></label>
        <div class="kv"><span>Time spent</span><b>${fmtHM(mins)}</b><span>Marked for revision</span><b>${c.flags || 0}×</b></div>
      </div>
      <h4 class="mini-h">Concepts / topics <span class="muted">${tDone}/${c.topics.length} done</span></h4>
      <div class="topics">${c.topics.map((t) => `<div class="topic ${t.done ? 'done' : ''}"><label class="check"><input type="checkbox" ${t.done ? 'checked' : ''} data-chg="topicToggle" data-c="${c.id}" data-t="${t.id}"> ${esc(t.t)}</label><button class="icon-btn sm" data-act="topicDel" data-c="${c.id}" data-t="${t.id}" aria-label="Remove topic">✕</button></div>`).join('')}</div>
      <form class="inline-form" data-submit="topicAdd" data-c="${c.id}"><input placeholder="Add a concept/topic (use ; to add several)"><button class="btn sm">Add</button></form>
      <label class="block">Notes<textarea rows="2" data-chg="chField" data-f="note" data-c="${c.id}" placeholder="Key sections, sources, doubts…">${esc(c.note || '')}</textarea></label>
      <div class="row-actions">
        <button class="btn sm" data-act="addSession" data-subj="${s.id}" data-chap="${c.id}">+ Log study</button>
        <button class="btn sm" data-act="focusTask" data-subj="${s.id}" data-chap="${c.id}">⏱ Focus on this</button>
        <button class="btn sm ghost" data-act="chMove" data-c="${c.id}" data-d="-1">↑</button>
        <button class="btn sm ghost" data-act="chMove" data-c="${c.id}" data-d="1">↓</button>
        <button class="btn sm ghost" data-act="chRename" data-c="${c.id}">Rename</button>
        <button class="btn sm ghost danger" data-act="chDelete" data-c="${c.id}">Delete</button>
      </div>
    </div>` : ''}
  </div>`;
}

export function renderSubject(r) {
  const s = subj(r.args[0]);
  if (!s) return empty('Subject not found. <a href="#/subjects">Back to subjects</a>');
  const cr = currentRevision(s);
  const ts = testStats(s.id);
  const mins = idx().sub[s.id] || 0;
  const tgt = S.targets.subject[s.id] || { hours: 0, questions: 0 };
  const topics = s.chapters.flatMap((c) => c.topics);
  const tDone = topics.filter((t) => t.done).length;
  const counts = Object.fromEntries(STATUSES.map(([k]) => [k, s.chapters.filter((c) => c.status === k).length]));
  const weak = s.chapters.filter((c) => c.weak || (c.confidence && c.confidence <= 2));
  const filt = (c) => chFilter === 'all' || (chFilter === 'weak' ? c.weak || (c.confidence && c.confidence <= 2) : c.status === chFilter);
  const list = s.chapters.filter(filt);
  let lastArea = null;
  const rows = list.map((c) => {
    let h = '';
    if (c.area && c.area !== lastArea) { h = `<h3 class="area-h">${esc(c.area)}</h3>`; lastArea = c.area; }
    return h + chapterRow(s, c);
  }).join('');
  const tests = TEST_SLOTS.map((sl) => getTest(s.id, sl)).filter(isDone);
  return `<div class="crumbs"><a href="#/subjects">Subjects</a> / ${esc(s.short)}</div>
  ${pageHead(`${subjDot(s)} ${esc(s.name)}`, `Group ${s.group} · Paper on ${fmtDate(S.settings.papers[s.id])}`, `<button class="btn primary" data-act="addSession" data-subj="${s.id}">+ Log study</button>${s.id === 'tax' ? '<a class="btn" href="#/tax">Tax lab →</a>' : ''}`)}
  <div class="subj-hero card" style="--c:${s.color}">
    ${ring(subjPct(s), { size: 104, stroke: 10, color: s.color, sub: 'syllabus', label: 'Syllabus completion' })}
    <div class="tiles">
      ${tile('Chapters completed', `${counts.done}/${s.chapters.length}`, `${counts.learn} learning · ${counts.rev} need revision · ${counts.ns} not started`)}
      ${tile('Concepts completed', `${tDone}`, `${topics.length - tDone} topics pending`)}
      ${tile('Current revision', cr.label, cr.level <= 4 ? `${cr.pct}% through` : 'all revisions done')}
      ${tile('Questions practised', subjQ(s), tgt.questions ? `${pct(subjQ(s), tgt.questions)}% of ${tgt.questions}` : '')}
      ${tile('PYQs completed', subjPYQ(s))}
      ${tile('Hours studied', fmtHM(mins), tgt.hours ? `${pct(mins, tgt.hours * 60)}% of ${tgt.hours}h target` : '')}
      ${tile('Mock test avg', ts.avg === null ? '—' : Math.round(ts.avg) + '%', `${ts.count}/7 tests taken`)}
    </div>
  </div>
  <div class="cols-2">
    ${card('Revision status', `${[['r1', 'Revision 1'], ['r2', 'Revision 2'], ['r3', 'Revision 3'], ['q', 'Quick revision']].map(([lv, l]) => `<div class="kv-row"><span>${l}</span>${pbar(levelPct(lv, s))}<b>${levelPct(lv, s)}%</b></div>`).join('')}`)}
    ${card('Mock test scores', tests.length ? `<div class="test-strip">${tests.map((t) => `<div class="ts"><span>${t.slot}</span><b>${Math.round(testPct(t))}%</b></div>`).join('')}</div>` : '<p class="muted small">No tests recorded yet. <a href="#/tests">Add scores →</a></p>')}
  </div>
  ${weak.length ? card('Weak topics', `<div class="chips">${weak.map((c) => `<span class="chip pink">${esc(c.name)}${c.confidence ? ` · ${c.confidence}/5` : ''}</span>`).join('')}</div>`) : ''}
  ${card('Chapter checklist', `
    <div class="chips filter-chips">${[['all', 'All'], ...STATUSES, ['weak', 'Weak / low confidence']].map(([k, l]) => `<button class="chip btn-chip ${chFilter === k ? 'on' : ''}" data-act="chFilter" data-v="${k}">${l}${k !== 'all' && k !== 'weak' ? ` · ${counts[k]}` : ''}</button>`).join('')}</div>
    <p class="muted small legend-line">Status · confidence (1–5) · revisions R1 / R2 / R3 / Quick · questions · PYQs · ⚑ weak. Tap a chapter name for topics, deadline and notes.</p>
    <div class="ch-list">${rows || '<p class="muted">No chapters match this filter.</p>'}</div>`, `<button class="btn sm" data-act="chAdd" data-s="${s.id}">+ Chapter</button>`)}`;
}

/* ---------------------------------------------------------------- revision management */

let revMonth = null;
let revDay = null;
actions.revMonth = (el) => { revMonth = addMonths(revMonth || monthKey(today()), +el.dataset.d); revDay = null; ui.rerender(); };
actions.revDay = (el) => { revDay = el.dataset.d === revDay ? null : el.dataset.d; ui.rerender(); };
actions.staleDays = (el) => { S.settings.staleDays = +el.value; commit(); };

function revCalendar() {
  const mk = revMonth || monthKey(today());
  const n = daysInMonth(mk);
  const firstDow = (parseYmd(mk + '-01').getDay() + 6) % 7;
  const done = {}, due = {};
  S.revLog.forEach((r) => { if (r.date.startsWith(mk)) (done[r.date] || (done[r.date] = [])).push(r); });
  allChapters().forEach(({ s, c }) => { const nd = nextRevDue(c); if (nd && nd.date.startsWith(mk)) (due[nd.date] || (due[nd.date] = [])).push({ s, c, nd }); });
  // overdue items shown on today
  const t = today();
  if (t.startsWith(mk)) allChapters().forEach(({ s, c }) => { const nd = nextRevDue(c); if (nd && nd.date < t) (due[t] || (due[t] = [])).push({ s, c, nd, overdue: true }); });
  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += '<span class="cal-cell blank"></span>';
  for (let i = 1; i <= n; i++) {
    const d = `${mk}-${pad(i)}`;
    const dn = (done[d] || []).length, du = (due[d] || []).length;
    cells += `<button class="cal-cell ${d === t ? 'today' : ''} ${d === revDay ? 'sel' : ''}" data-act="revDay" data-d="${d}" data-tip="${fmtDate(d)} · ${dn} revised · ${du} due">
      <span class="cal-n">${i}</span><span class="cal-marks">${dn ? `<i class="m done">${dn}</i>` : ''}${du ? `<i class="m due">${du}</i>` : ''}</span></button>`;
  }
  const LVL = { r1: 'R1', r2: 'R2', r3: 'R3', q: 'Quick' };
  const detail = revDay ? `<div class="cal-detail"><h4>${fmtDate(revDay)}</h4>
      ${(done[revDay] || []).map((r) => { const f = findChapter(r.chapterId); return f ? `<div class="row-item">${subjDot(f.s)}<span>${esc(f.c.name)}</span><span class="tag sage">${LVL[r.level]} done</span></div>` : ''; }).join('')}
      ${(due[revDay] || []).map(({ s, c, nd, overdue }) => `<div class="row-item">${subjDot(s)}<span>${esc(c.name)}</span><span class="tag ${overdue ? 'warn' : 'pink'}">${LVL[nd.level]} ${overdue ? 'overdue since ' + fmtDate(nd.date, false) : 'due'}</span><button class="btn sm" data-act="chRev" data-c="${c.id}" data-lv="${nd.level}">Mark done</button></div>`).join('')}
      ${!(done[revDay] || []).length && !(due[revDay] || []).length ? '<p class="muted small">Nothing on this day.</p>' : ''}</div>` : '';
  return `<div class="cal-head"><button class="icon-btn" data-act="revMonth" data-d="-1">‹</button><b>${fmtMonth(mk)}</b><button class="icon-btn" data-act="revMonth" data-d="1">›</button></div>
    <div class="cal-grid">${DOW.map((d) => `<span class="cal-dow">${d[0]}</span>`).join('')}${cells}</div>
    <div class="legend"><span><i class="sw" style="background:var(--sage-d)"></i>Revised</span><span><i class="sw" style="background:var(--pink-d)"></i>Due (spaced: R1 +7d, R2 +15d, R3 +30d; Quick in the last 3 weeks)</span></div>
    ${detail}`;
}

export function renderRevision() {
  const t = today();
  const stale = S.settings.staleDays || 14;
  const touched = allChapters().filter(({ c }) => c.status === 'done' || c.status === 'rev' || revCount(c));
  const staleList = touched.map(({ s, c }) => ({ s, c, last: lastTouch(c), days: lastTouch(c) ? diffDays(lastTouch(c), t) : 999 }))
    .filter((x) => x.days >= stale).sort((a, b) => b.days - a.days);
  const dueList = allChapters().map(({ s, c }) => ({ s, c, nd: nextRevDue(c) })).filter((x) => x.nd && x.nd.date <= addDays(t, 3)).sort((a, b) => a.nd.date.localeCompare(b.nd.date));
  const LVL = { r1: 'R1', r2: 'R2', r3: 'R3', q: 'Quick' };
  return `${pageHead('Revision management', 'Three full revisions plus a quick revision before the exam — for every chapter.')}
  <div class="tiles">
    ${tile('Revision 1', levelPct('r1') + '%', 'of all chapters')}
    ${tile('Revision 2', levelPct('r2') + '%')}
    ${tile('Revision 3', levelPct('r3') + '%')}
    ${tile('Quick revision', levelPct('q') + '%', 'before exam')}
    ${tile('Overall revision', overallRevPct() + '%', 'R1–R3 combined')}
  </div>
  <div class="cols-2">
    ${card('Due now', dueList.length ? dueList.slice(0, 25).map(({ s, c, nd }) => `<div class="row-item">${subjDot(s)}<div class="ri-main"><div>${esc(c.name)}</div><div class="muted small">${esc(s.short)} · ${LVL[nd.level]} ${nd.date < t ? `overdue ${diffDays(nd.date, t)}d` : nd.date === t ? 'due today' : 'due ' + fmtDate(nd.date)}</div></div><button class="btn sm" data-act="chRev" data-c="${c.id}" data-lv="${nd.level}">✓ ${LVL[nd.level]}</button></div>`).join('') : '<p class="muted small">Nothing due. Complete chapters to start their revision cycle.</p>')}
    ${card('Not revised recently', `<div class="form inline"><label>Not touched for<select data-chg="staleDays">${options([[7, '7 days'], [14, '14 days'], [21, '21 days'], [30, '30 days']], stale)}</select></label></div>
      ${staleList.length ? staleList.slice(0, 25).map(({ s, c, days }) => `<div class="row-item">${subjDot(s)}<div class="ri-main"><div>${esc(c.name)}</div><div class="muted small">${esc(s.short)} · ${days >= 999 ? 'never revised' : `last touched ${days} days ago`}</div></div><span class="tag pink">${revCount(c)}/3</span></div>`).join('') : '<p class="muted small">Everything you have completed was revised recently. 🌿</p>'}`)}
  </div>
  ${card('Revision calendar', revCalendar())}
  ${card('All chapters', S.subjects.map((s) => `<details class="rev-sub" ${ui.open.has('rev-' + s.id) ? 'open' : ''} data-key="rev-${s.id}">
      <summary>${subjDot(s)}<b>${esc(s.short)}</b><span class="muted small"> · R1 ${levelPct('r1', s)}% · R2 ${levelPct('r2', s)}% · R3 ${levelPct('r3', s)}% · Quick ${levelPct('q', s)}%</span></summary>
      ${s.chapters.map((c) => `<div class="rev-row"><span class="${c.status === 'done' ? '' : 'muted'}">${esc(c.name)}</span>${revChips(c)}<span class="muted small">${lastTouch(c) ? fmtDate(lastTouch(c), false) : '—'}</span></div>`).join('')}
    </details>`).join(''))}`;
}

/* ---------------------------------------------------------------- test series */

let testSubj = 'all';
actions.testSubj = (el) => { testSubj = el.dataset.v; ui.rerender(); };
actions.testEdit = (el) => {
  const sid = el.dataset.s, slot = el.dataset.slot;
  const s = subj(sid);
  const t = getTest(sid, slot) || { subjectId: sid, slot, date: '', marks: '', max: 100, notes: '' };
  const exists = !!getTest(sid, slot);
  modal({
    title: `${esc(s.short)} · ${slot}`,
    body: `<div class="grid3">
        <label>Test date<input type="date" name="date" value="${t.date || ''}"></label>
        <label>Marks obtained<input type="number" step="0.5" min="0" name="marks" value="${t.marks ?? ''}" placeholder="leave empty if upcoming"></label>
        <label>Maximum marks<input type="number" step="1" min="1" name="max" value="${t.max || 100}"></label>
      </div>
      <label>Mistakes &amp; weak areas<textarea name="notes" rows="4" placeholder="What went wrong? Which chapters / questions?">${esc(t.notes || '')}</textarea></label>
      <p class="muted small">Add only a date to schedule an upcoming test — it will show on your dashboard.</p>`,
    extra: exists ? `<button type="button" class="btn ghost danger" data-act="testDel" data-s="${sid}" data-slot="${slot}">Delete</button>` : '',
    onSubmit: (d) => {
      const rec = { date: d.date, marks: d.marks === '' ? null : +d.marks, max: +d.max || 100, notes: d.notes };
      if (rec.marks !== null && rec.marks > rec.max) { toast('Marks exceed maximum'); return false; }
      if (exists) Object.assign(getTest(sid, slot), rec); else S.tests.push({ id: uid(), subjectId: sid, slot, ...rec });
      commit();
    },
  });
};
actions.testDel = (el) => {
  S.tests = S.tests.filter((t) => !(t.subjectId === el.dataset.s && t.slot === el.dataset.slot));
  closeModal();
  commit();
};

export function renderTests() {
  const ts = testStats();
  const done = S.tests.filter(isDone);
  const scheduled = S.tests.filter((t) => !isDone(t) && t.date);
  const grid = `<div class="table-wrap"><table class="tgrid"><thead><tr><th>Subject</th>${TEST_SLOTS.map((x) => `<th>${x}</th>`).join('')}<th>Avg</th></tr></thead><tbody>
    ${S.subjects.map((s) => {
      const st = testStats(s.id);
      return `<tr><th>${subjDot(s)}${esc(s.short)}</th>${TEST_SLOTS.map((sl) => {
        const t = getTest(s.id, sl);
        const p = testPct(t);
        const cls = p === null ? (t?.date ? 'sched' : 'empty') : p >= 60 ? 'good' : p >= 50 ? 'ok' : 'low';
        return `<td><button class="tcell ${cls}" data-act="testEdit" data-s="${s.id}" data-slot="${sl}" data-tip="${p === null ? (t?.date ? 'Scheduled ' + fmtDate(t.date) : 'Add score') : `${t.marks}/${t.max} · ${fmtDate(t.date)}`}">${p === null ? (t?.date ? fmtDate(t.date, false) : '+') : Math.round(p) + '%'}</button></td>`;
      }).join('')}<td><b>${st.avg === null ? '—' : Math.round(st.avg) + '%'}</b></td></tr>`;
    }).join('')}</tbody></table></div>
    <div class="legend"><span><i class="sw good"></i>≥ 60%</span><span><i class="sw ok"></i>50–59%</span><span><i class="sw low"></i>&lt; 50% (below exemption)</span><span><i class="sw sched"></i>scheduled</span></div>`;
  const subjects = testSubj === 'all' ? S.subjects : [subj(testSubj)];
  const trend = lineChart({
    labels: TEST_SLOTS,
    series: subjects.map((s) => ({ name: s.short, color: s.color, values: TEST_SLOTS.map((sl) => testPct(getTest(s.id, sl))) })).filter((x) => x.values.some((v) => v !== null)),
  });
  const recent = [...done].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 12);
  return `${pageHead('Test series', 'Unit Tests 1–5 and Full Tests 1–2 for every paper. Tap a cell to add marks or schedule a test.')}
  <div class="tiles">
    ${tile('Highest score', ts.best === null ? '—' : Math.round(ts.best) + '%', ts.bestTest ? `${subj(ts.bestTest.subjectId)?.short} ${ts.bestTest.slot}` : '')}
    ${tile('Average score', ts.avg === null ? '—' : Math.round(ts.avg) + '%', `${done.length} tests`)}
    ${tile('Completion', pct(done.length, ts.total) + '%', `${done.length} of ${ts.total} tests`)}
    ${tile('Scheduled', scheduled.length, 'upcoming tests')}
  </div>
  ${card('Scoreboard', grid)}
  ${card('Score trend', `${tabs([['all', 'All'], ...S.subjects.map((s) => [s.id, s.short])], testSubj, 'testSubj')}${trend}`)}
  ${card('Recent tests · improvement & weak areas', recent.length ? recent.map((t) => {
    const s = subj(t.subjectId);
    const ord = testsOrdered(t.subjectId);
    const i = ord.indexOf(t);
    const prev = i > 0 ? ord[i - 1] : null;
    const dl = prev ? testPct(t) - testPct(prev) : null;
    return `<div class="row-item top"><div class="ri-main"><div>${subjDot(s)}<b>${esc(s.short)} ${t.slot}</b> <span class="muted small">${fmtDate(t.date)}</span></div>
      ${t.notes ? `<div class="small pre">${esc(t.notes)}</div>` : ''}</div>
      <div class="ri-val"><b>${t.marks}/${t.max}</b><div class="small ${dl === null ? 'muted' : dl >= 0 ? 'up' : 'down'}">${dl === null ? 'first test' : `${dl >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(dl))}% vs ${prev.slot}`}</div></div></div>`;
  }).join('') : '<p class="muted small">Your recent tests will appear here.</p>')}`;
}

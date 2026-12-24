// Special Tax Practice Tracker: area progress, numerical practice log, mistake notebook, provisions.
import { S, subj, commit, findChapter, subjPct, chapPct, testStats } from '../store.js';
import { TAX_AREAS, MISTAKE_REASONS, STATUSES } from '../data.js';
import { esc, uid, today, addDays, fmtDate, pct, sum, diffDays, parseYmd } from '../util.js';
import { actions, ui, pageHead, card, tile, tabs, modal, closeModal, toast, options, subjectOptions, chapterOptions, subjDot } from '../ui.js';
import { ring, bars, hbars, pbar } from '../charts.js';

const tax = () => subj('tax');
const STATUS_LABEL = Object.fromEntries(STATUSES);
const areaChapters = (a) => tax().chapters.filter((c) => c.area === a);
const areaPct = (a) => { const ch = areaChapters(a); return ch.length ? Math.round((sum(ch, chapPct) / ch.length) * 100) : 0; };
const logOn = (d) => S.taxLog.filter((x) => x.date === d);
const AREA_COLORS = { 'Income Tax': '#7a63b8', GST: '#3f78b8', Customs: '#16a08a' };

let mFilter = { status: 'open', reason: '', subject: 'tax', q: '' };

actions.taxTab = (el) => { location.hash = `#/tax?t=${el.dataset.v}`; };

/* ---------------------------------------------------------------- practice log */

function practiceModal(x = null) {
  const r = x || { date: today(), area: 'Income Tax', chapterId: '', attempted: '', correct: '', help: '', note: '' };
  modal({
    title: x ? 'Edit practice entry' : 'Log numerical practice',
    body: `<div class="grid2"><label>Date<input type="date" name="date" value="${r.date}"></label>
      <label>Area<select name="area">${options(TAX_AREAS.map((a) => [a, a]), r.area)}</select></label></div>
      <label>Chapter (optional)<select name="chapterId">${chapterOptions('tax', r.chapterId, '— Mixed —')}</select></label>
      <div class="grid3"><label>Attempted independently<input type="number" min="0" name="attempted" value="${r.attempted}" required></label>
      <label>Solved correctly<input type="number" min="0" name="correct" value="${r.correct}"></label>
      <label>Needed help<input type="number" min="0" name="help" value="${r.help}"></label></div>
      <label>Note<input name="note" value="${esc(r.note || '')}" placeholder="Source, question numbers…"></label>`,
    extra: x ? `<button type="button" class="btn ghost danger" data-act="taxLogDel" data-id="${x.id}">Delete</button>` : '',
    onSubmit: (d) => {
      const rec = { date: d.date || today(), area: d.area, chapterId: d.chapterId, attempted: +d.attempted || 0, correct: +d.correct || 0, help: +d.help || 0, note: d.note };
      if (!rec.attempted) { toast('Enter how many questions you attempted'); return false; }
      if (rec.correct > rec.attempted) { toast('Correct cannot exceed attempted'); return false; }
      if (x) Object.assign(x, rec); else S.taxLog.push({ id: uid(), ...rec });
      commit();
      toast('Practice logged');
    },
  });
}
actions.taxLogAdd = () => practiceModal();
actions.taxLogEdit = (el) => { const x = S.taxLog.find((t) => t.id === el.dataset.id); if (x) practiceModal(x); };
actions.taxLogDel = (el) => { if (!confirm('Delete this entry?')) return; S.taxLog = S.taxLog.filter((t) => t.id !== el.dataset.id); closeModal(); commit(); };

/* ---------------------------------------------------------------- mistakes */

function mistakeModal(x = null, defaults = {}) {
  const r = x || { date: today(), subjectId: defaults.subjectId || 'tax', chapterId: '', area: 'Income Tax', question: '', mine: '', correct: '', reason: MISTAKE_REASONS[0], provision: '' };
  modal({
    wide: true,
    title: x ? 'Edit mistake' : 'Add to mistake notebook',
    body: `<div class="grid3"><label>Date<input type="date" name="date" value="${r.date}"></label>
      <label>Subject<select name="subjectId" data-chg="pickSubj">${subjectOptions(r.subjectId)}</select></label>
      <label>Chapter<select name="chapterId">${chapterOptions(r.subjectId, r.chapterId, '— Select —')}</select></label></div>
      <label>Question / problem<textarea name="question" rows="3" required placeholder="Paste or summarise the question (source + Q no.)">${esc(r.question)}</textarea></label>
      <div class="grid2"><label>What I did wrong<textarea name="mine" rows="3">${esc(r.mine)}</textarea></label>
      <label>Correct approach / answer<textarea name="correct" rows="3">${esc(r.correct)}</textarea></label></div>
      <div class="grid2"><label>Reason<select name="reason">${options(MISTAKE_REASONS.map((m) => [m, m]), r.reason)}</select></label>
      <label>Section / provision involved<input name="provision" value="${esc(r.provision)}" placeholder="e.g. Sec 54F, Sec 16(4) CGST"></label></div>`,
    extra: x ? `<button type="button" class="btn ghost danger" data-act="mistakeDel" data-id="${x.id}">Delete</button>` : '',
    onSubmit: (d) => {
      if (!d.question) { toast('Describe the question'); return false; }
      const ch = findChapter(d.chapterId);
      const rec = { date: d.date || today(), subjectId: d.subjectId, chapterId: d.chapterId, area: ch?.c.area || '', question: d.question, mine: d.mine, correct: d.correct, reason: d.reason, provision: d.provision };
      if (x) Object.assign(x, rec); else S.mistakes.push({ id: uid(), revisits: 0, rightStreak: 0, wrongAgain: 0, lastRevisited: '', resolved: false, ...rec });
      commit();
      toast(x ? 'Mistake updated' : 'Added to mistake notebook');
    },
  });
}
actions.mistakeAdd = (el) => mistakeModal(null, { subjectId: el.dataset.subj });
actions.mistakeEdit = (el) => { const x = S.mistakes.find((m) => m.id === el.dataset.id); if (x) mistakeModal(x); };
actions.mistakeDel = (el) => { if (!confirm('Delete this mistake?')) return; S.mistakes = S.mistakes.filter((m) => m.id !== el.dataset.id); closeModal(); commit(); };
actions.mistakeRight = (el) => {
  const m = S.mistakes.find((x) => x.id === el.dataset.id); if (!m) return;
  m.revisits++; m.rightStreak++; m.lastRevisited = today();
  if (m.rightStreak >= 2) { m.resolved = true; toast('Solved correctly twice — marked as mastered 🌿'); } else toast('Nice. Solve it right once more to master it.');
  commit();
};
actions.mistakeWrong = (el) => {
  const m = S.mistakes.find((x) => x.id === el.dataset.id); if (!m) return;
  m.revisits++; m.rightStreak = 0; m.wrongAgain++; m.lastRevisited = today(); m.resolved = false;
  commit();
  toast('Kept in the revisit queue');
};
actions.mistakeReopen = (el) => { const m = S.mistakes.find((x) => x.id === el.dataset.id); if (m) { m.resolved = false; m.rightStreak = 0; commit(); } };
actions.mFilter = (el) => { mFilter[el.dataset.f] = el.value ?? el.dataset.v; ui.rerender(); };
actions.mSearch = (el) => {
  mFilter.q = el.value;
  const box = document.getElementById('mistake-list');
  if (box) box.innerHTML = mistakeList();
};

function mistakeCard(m) {
  const s = subj(m.subjectId);
  const ch = findChapter(m.chapterId)?.c;
  return `<article class="mistake ${m.resolved ? 'resolved' : ''}">
    <header><span>${subjDot(s)}<b>${esc(s?.short || '')}</b>${ch ? ` · ${esc(ch.name)}` : ''}</span><span class="muted small">${fmtDate(m.date)}</span></header>
    <p class="mq pre">${esc(m.question)}</p>
    ${m.mine ? `<div class="mrow"><span class="tag pink">My mistake</span><p class="pre">${esc(m.mine)}</p></div>` : ''}
    ${m.correct ? `<div class="mrow"><span class="tag sage">Correct</span><p class="pre">${esc(m.correct)}</p></div>` : ''}
    <div class="mmeta"><span class="tag">${esc(m.reason)}</span>${m.provision ? `<span class="tag">§ ${esc(m.provision)}</span>` : ''}<span class="muted small">Revisited ${m.revisits}× ${m.wrongAgain ? `· wrong again ${m.wrongAgain}×` : ''}${m.lastRevisited ? ` · last ${fmtDate(m.lastRevisited, false)}` : ''}</span></div>
    <footer>${m.resolved ? `<span class="tag sage">✓ Mastered</span><button class="btn sm ghost" data-act="mistakeReopen" data-id="${m.id}">Reopen</button>` : `<button class="btn sm primary" data-act="mistakeRight" data-id="${m.id}">✓ Solved it right</button><button class="btn sm" data-act="mistakeWrong" data-id="${m.id}">✗ Still wrong</button>`}
      <span class="sp"></span><button class="icon-btn" data-act="mistakeEdit" data-id="${m.id}" aria-label="Edit">✎</button></footer>
  </article>`;
}

function mistakeList() {
  const q = mFilter.q.toLowerCase();
  const list = S.mistakes.filter((m) => (mFilter.status === 'all' || (mFilter.status === 'open' ? !m.resolved : m.resolved))
    && (!mFilter.reason || m.reason === mFilter.reason) && (!mFilter.subject || m.subjectId === mFilter.subject)
    && (!q || [m.question, m.mine, m.correct, m.provision, findChapter(m.chapterId)?.c.name].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (a.resolved - b.resolved) || (a.lastRevisited || a.date).localeCompare(b.lastRevisited || b.date));
  return list.length ? list.map(mistakeCard).join('') : '<p class="muted">No mistakes match. Every wrong answer you record here becomes a mark you will not lose again.</p>';
}

/* ---------------------------------------------------------------- provisions */

function provisionModal(x = null) {
  const r = x || { area: 'Income Tax', section: '', title: '', text: '', important: false };
  modal({
    title: x ? 'Edit provision' : 'Add important provision',
    body: `<div class="grid2"><label>Area<select name="area">${options(TAX_AREAS.map((a) => [a, a]), r.area)}</select></label>
      <label>Section<input name="section" value="${esc(r.section)}" placeholder="e.g. 80C / Sec 17 CGST" required></label></div>
      <label>Title<input name="title" value="${esc(r.title)}" placeholder="What it is about"></label>
      <label>Key points<textarea name="text" rows="4">${esc(r.text)}</textarea></label>
      <label class="check"><input type="checkbox" name="important" ${r.important ? 'checked' : ''}> Very important (exam favourite)</label>`,
    extra: x ? `<button type="button" class="btn ghost danger" data-act="provDel" data-id="${x.id}">Delete</button>` : '',
    onSubmit: (d) => {
      if (!d.section) return false;
      const rec = { area: d.area, section: d.section, title: d.title, text: d.text, important: !!d.important };
      if (x) Object.assign(x, rec); else S.provisions.push({ id: uid(), revised: 0, lastRevised: '', ...rec });
      commit();
    },
  });
}
actions.provAdd = () => provisionModal();
actions.provEdit = (el) => { const x = S.provisions.find((p) => p.id === el.dataset.id); if (x) provisionModal(x); };
actions.provDel = (el) => { if (!confirm('Delete this provision?')) return; S.provisions = S.provisions.filter((p) => p.id !== el.dataset.id); closeModal(); commit(); };
actions.provRevised = (el) => { const x = S.provisions.find((p) => p.id === el.dataset.id); if (x) { x.revised++; x.lastRevised = today(); commit(); toast(`Revised § ${x.section}`); } };

/* ---------------------------------------------------------------- view */

function overview() {
  const t = today();
  const todays = logOn(t);
  const att = sum(S.taxLog, (x) => x.attempted), cor = sum(S.taxLog, (x) => x.correct), help = sum(S.taxLog, (x) => x.help);
  const tAtt = sum(todays, (x) => x.attempted);
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13));
  const open = S.mistakes.filter((m) => m.subjectId === 'tax' && !m.resolved);
  const reasons = {};
  S.mistakes.filter((m) => m.subjectId === 'tax').forEach((m) => { reasons[m.reason] = (reasons[m.reason] || 0) + 1; });
  return `<div class="tiles">
      ${tile("Today's numericals", `${tAtt}/${S.targets.taxDaily}`, tAtt >= S.targets.taxDaily ? 'Target done ✓' : `${S.targets.taxDaily - tAtt} to go`, tAtt >= S.targets.taxDaily ? 'good' : '')}
      ${tile('Attempted independently', att, 'all time')}
      ${tile('Solved correctly', cor, `accuracy ${pct(cor, att)}%`)}
      ${tile('Needed help', help, `independence ${att ? 100 - pct(help, att) : 0}%`)}
      ${tile('Open mistakes', open.length, 'in revisit queue')}
      ${tile('Tax test avg', testStats('tax').avg === null ? '—' : Math.round(testStats('tax').avg) + '%')}
    </div>
    ${pbar(pct(tAtt, S.targets.taxDaily), { tip: `Today ${tAtt}/${S.targets.taxDaily} numericals` })}
    <div class="area-grid">${TAX_AREAS.map((a) => {
      const ch = areaChapters(a);
      return card(`${a}`, `<div class="area-top">${ring(areaPct(a), { color: AREA_COLORS[a], label: a })}<div class="muted small">${ch.filter((c) => c.status === 'done').length}/${ch.length} chapters completed</div></div>
        <div class="mini-list">${ch.map((c) => `<a class="mini-row" href="#/subject/tax"><span>${esc(c.name)}</span><span class="tag st-${c.status}">${STATUS_LABEL[c.status]}</span></a>`).join('')}</div>`);
    }).join('')}</div>
    <div class="cols-2">
      ${card('Numericals · last 14 days', bars({ items: last14.map((d) => { const v = sum(logOn(d), (x) => x.attempted); return { label: String(parseYmd(d).getDate()), value: v, cls: v >= S.targets.taxDaily ? 'hit' : 'miss', tip: `${fmtDate(d)}: ${v} attempted, ${sum(logOn(d), (x) => x.correct)} correct` }; }), target: S.targets.taxDaily, unit: ' Qs', fmt: (v) => String(Math.round(v)) }))}
      ${card('Why I make mistakes', hbars(Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, color: 'var(--pink-d)', right: v })), { empty: 'Record mistakes in the notebook to see patterns.' }))}
    </div>`;
}

function practice() {
  const list = [...S.taxLog].sort((a, b) => b.date.localeCompare(a.date));
  return card('Practice log', list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Date</th><th>Area</th><th>Chapter</th><th>Attempted</th><th>Correct</th><th>Help</th><th>Accuracy</th><th></th></tr></thead><tbody>
      ${list.map((x) => `<tr><td>${fmtDate(x.date)}</td><td>${esc(x.area)}</td><td>${esc(findChapter(x.chapterId)?.c.name || '—')}</td><td>${x.attempted}</td><td>${x.correct}</td><td>${x.help}</td><td>${pct(x.correct, x.attempted)}%</td><td><button class="icon-btn" data-act="taxLogEdit" data-id="${x.id}">✎</button></td></tr>`).join('')}
    </tbody></table></div>` : '<p class="muted">Log each practice sitting: how many you attempted on your own, how many were right, and how many needed help.</p>', '<button class="btn sm primary" data-act="taxLogAdd">+ Log practice</button>');
}

function mistakes() {
  return `${card('Mistake notebook', `<div class="filters">
      <input type="search" placeholder="Search questions, sections…" value="${esc(mFilter.q)}" data-inp="mSearch" aria-label="Search mistakes">
      <select data-chg="mFilter" data-f="status">${options([['open', 'To revisit'], ['resolved', 'Mastered'], ['all', 'All']], mFilter.status)}</select>
      <select data-chg="mFilter" data-f="subject">${'<option value="">All subjects</option>' + S.subjects.map((s) => `<option value="${s.id}" ${mFilter.subject === s.id ? 'selected' : ''}>${esc(s.short)}</option>`).join('')}</select>
      <select data-chg="mFilter" data-f="reason"><option value="">All reasons</option>${options(MISTAKE_REASONS.map((m) => [m, m]), mFilter.reason)}</select>
    </div>
    <p class="muted small">Revisit queue shows the oldest-revisited first. Solve a question correctly twice in a row to master it.</p>
    <div id="mistake-list" class="mistakes">${mistakeList()}</div>`, `<button class="btn sm primary" data-act="mistakeAdd" data-subj="tax">+ Add mistake</button>`)}`;
}

function provisions() {
  const list = [...S.provisions].sort((a, b) => (b.important - a.important) || (a.lastRevised || '').localeCompare(b.lastRevised || ''));
  return card('Important sections & provisions', list.length ? `<div class="prov-list">${list.map((p) => `<div class="prov ${p.important ? 'imp' : ''}">
      <div class="ri-main"><div><span class="tag">${esc(p.area)}</span> <b>§ ${esc(p.section)}</b> ${p.important ? '<span class="tag pink">★ important</span>' : ''} ${esc(p.title)}</div>
      ${p.text ? `<div class="small pre">${esc(p.text)}</div>` : ''}
      <div class="muted small">Revised ${p.revised}× ${p.lastRevised ? '· last ' + fmtDate(p.lastRevised) : '· not yet revised'}</div></div>
      <div class="col-actions"><button class="btn sm" data-act="provRevised" data-id="${p.id}">✓ Revised</button><button class="icon-btn" data-act="provEdit" data-id="${p.id}">✎</button></div>
    </div>`).join('')}</div>` : '<p class="muted">Save sections you keep forgetting — rates, limits, exemptions, time limits — and tick them off each time you revise.</p>', '<button class="btn sm primary" data-act="provAdd">+ Add provision</button>');
}

export function renderTax(r) {
  const t = r.q.t || 'overview';
  const body = t === 'practice' ? practice() : t === 'mistakes' ? mistakes() : t === 'provisions' ? provisions() : overview();
  return `${pageHead('Tax lab', 'Independent problem-solving is the goal. Track every numerical, every mistake, every section.', '<button class="btn primary" data-act="taxLogAdd">+ Log numericals</button><button class="btn" data-act="mistakeAdd" data-subj="tax">+ Mistake</button>')}
    ${tabs([['overview', 'Overview'], ['practice', 'Practice log'], ['mistakes', 'Mistake notebook'], ['provisions', 'Provisions']], t, 'taxTab')}
    ${body}`;
}

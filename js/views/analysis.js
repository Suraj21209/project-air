// Weakness analysis, consistency calendar, exam countdown, PROJECT AIR and the Sunday review.
import {
  S, subj, commit, idx, allChapters, findChapter, subjPct, subjPctRaw, groupPct, overallPct, chaptersDone, subjRevPct, overallRevPct, groupRevPct,
  revCount, lastTouch, testStats, testsOrdered, testPct, isDone, rangeMin, rangeSub, dayMin, dayStatus, streaks, weekConsistency,
  monthConsistency, consistency, totalMin, totalQ, totalPYQ, subjQ, paperDate, examStart, daysLeft, prepIndex, currentRevision, firstStudyDate,
  isProductive, nextRevDue, levelPct, chapPct,
} from '../store.js';
import { TEST_SLOTS } from '../data.js';
import { esc, ymd, today, addDays, diffDays, weekStart, monthKey, fmtDate, fmtDateY, fmtHM, hrs, pct, sum, parseYmd, DOW, daysInMonth, addMonths, fmtMonth, pad, isSunday } from '../util.js';
import { actions, ui, pageHead, card, tile, subjDot, toast } from '../ui.js';
import { ring, bars, hbars, pbar, lineChart } from '../charts.js';

/* ---------------------------------------------------------------- weakness engine */

export function weakness() {
  const t = today();
  const chapterAvg = {};
  for (const s of S.subjects) {
    const ms = s.chapters.map((c) => idx().chap[c.id] || 0).filter((m) => m > 0);
    chapterAvg[s.id] = ms.length ? sum(ms) / ms.length : 0;
  }
  const mist = {};
  S.mistakes.forEach((m) => { if (!m.chapterId) return; const x = (mist[m.chapterId] || (mist[m.chapterId] = { open: 0, total: 0, wrongAgain: 0 })); x.total++; if (!m.resolved) x.open++; x.wrongAgain += m.wrongAgain || 0; });
  const out = [];
  for (const { s, c } of allChapters()) {
    const reasons = [];
    let score = 0;
    const ts = testStats(s.id);
    if (c.confidence === 1) { score += 3; reasons.push({ k: 'conf', txt: 'Confidence 1/5' }); }
    else if (c.confidence === 2) { score += 2; reasons.push({ k: 'conf', txt: 'Confidence 2/5' }); }
    if (c.weak) { score += 2; reasons.push({ k: 'weak', txt: 'Marked as weak topic' }); }
    if ((c.flags || 0) >= 2) { score += c.flags * 1.2; reasons.push({ k: 'flags', txt: `Marked "Needs Revision" ${c.flags}×` }); }
    const mm = mist[c.id];
    if (mm && (mm.open || mm.wrongAgain)) { score += mm.open * 1.2 + mm.wrongAgain; reasons.push({ k: 'mist', txt: `${mm.open} open mistake${mm.open === 1 ? '' : 's'}${mm.wrongAgain ? `, wrong again ${mm.wrongAgain}×` : ''}` }); }
    const mins = idx().chap[c.id] || 0;
    if (chapterAvg[s.id] && mins > chapterAvg[s.id] * 1.6 && mins > 180 && c.status !== 'done') { score += 2; reasons.push({ k: 'time', txt: `Taking long: ${fmtHM(mins)} vs ${fmtHM(chapterAvg[s.id])} avg` }); }
    if (ts.avg !== null && ts.avg < 50 && c.status !== 'ns') { score += ts.avg < 40 ? 2 : 1; reasons.push({ k: 'test', txt: `${s.short} test avg ${Math.round(ts.avg)}%` }); }
    if (c.deadline && c.deadline < t && c.status !== 'done') { score += 2; reasons.push({ k: 'deadline', txt: `Deadline missed (${fmtDate(c.deadline, false)})` }); }
    if ((c.status === 'done' || c.status === 'rev') && lastTouch(c) && diffDays(lastTouch(c), t) > 21 && revCount(c) < 3) { score += 1; reasons.push({ k: 'stale', txt: `Not revised for ${diffDays(lastTouch(c), t)} days` }); }
    if (score > 0) out.push({ s, c, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score);
}

const SUGGEST = {
  conf: 'Re-learn the core concept from the module, then write a 10-line summary from memory.',
  weak: 'Schedule a dedicated 90-minute block and solve 15 questions on it this week.',
  flags: 'You keep coming back to this — make a one-page note and add it to your last-minute list.',
  mist: 'Re-solve every open mistake from the notebook without looking at the solution.',
  time: 'Split it into topics, time-box each to 45 minutes and move on — revisit later.',
  test: 'Attempt 2 previous-year questions on this chapter under exam timing.',
  deadline: 'Reschedule it in the planner with a fresh deadline in the next 3 days.',
  stale: 'Do a quick active-recall revision today and tick the next revision level.',
};

function subjectSignals() {
  const from = addDays(today(), -13);
  const recent = rangeSub(from, today());
  const totalRecent = sum(Object.values(recent));
  const totalTarget = sum(S.subjects, (s) => S.targets.subject[s.id]?.hours || 1);
  return S.subjects.map((s) => {
    const share = totalRecent ? (recent[s.id] || 0) / totalRecent : 0;
    const expected = (S.targets.subject[s.id]?.hours || 1) / totalTarget;
    const ts = testStats(s.id);
    return { s, mins: recent[s.id] || 0, share, expected, ratio: expected ? share / expected : 1, avg: ts.avg, rev: S.subjects.length ? subjRevPct(s) : 0 };
  });
}

export function renderWeakness() {
  const w = weakness();
  const top = w.slice(0, 3);
  const sig = subjectSignals();
  const totalRecent = sum(sig, (x) => x.mins);
  const slowChapters = allChapters().map(({ s, c }) => ({ s, c, m: idx().chap[c.id] || 0 })).filter((x) => x.m > 0).sort((a, b) => b.m - a.m).slice(0, 6);
  const flagged = allChapters().filter(({ c }) => (c.flags || 0) >= 2).sort((a, b) => b.c.flags - a.c.flags).slice(0, 8);
  const mistakeCounts = {};
  S.mistakes.forEach((m) => { if (m.chapterId) mistakeCounts[m.chapterId] = (mistakeCounts[m.chapterId] || 0) + 1 + (m.wrongAgain || 0); });
  const mistakeTop = Object.entries(mistakeCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => ({ f: findChapter(id), n })).filter((x) => x.f);
  const lowTest = sig.filter((x) => x.avg !== null).sort((a, b) => a.avg - b.avg);
  const starved = sig.filter((x) => totalRecent > 0 && x.ratio < 0.6).sort((a, b) => a.ratio - b.ratio);
  return `${pageHead('Weakness analysis', 'Where you are struggling — calculated from confidence, revision flags, mistakes, time spent and test scores.')}
  ${card('Your weakest three chapters', top.length ? `<div class="weak-top">${top.map((x, i) => `<div class="weak-card" style="--c:${x.s.color}">
      <span class="eyebrow">#${i + 1} · ${esc(x.s.short)}</span><h3>${esc(x.c.name)}</h3>
      <ul>${x.reasons.map((r) => `<li>${esc(r.txt)}</li>`).join('')}</ul>
      <p class="suggest"><b>Do this:</b> ${SUGGEST[x.reasons[0].k]}</p>
      <div class="row-actions"><a class="btn sm" href="#/subject/${x.s.id}">Open chapter</a><button class="btn sm primary" data-act="focusTask" data-subj="${x.s.id}" data-chap="${x.c.id}">⏱ Work on it</button></div>
    </div>`).join('')}</div>` : '<p class="muted">Not enough signals yet. Rate your confidence per chapter, record mistakes and test scores — this page will then point at what needs attention.</p>')}
  <div class="cols-2">
    ${card('Subjects with low test scores', lowTest.length ? hbars(lowTest.map((x) => ({ label: x.s.short, value: x.avg, color: x.s.color, right: Math.round(x.avg) + '%' })), { max: 100 }) : '<p class="muted small">No test scores yet.</p>')}
    ${card('Subjects getting too few hours (last 14 days)', totalRecent ? `${hbars(sig.map((x) => ({ label: x.s.short, value: x.share * 100, color: x.s.color, right: `${Math.round(x.share * 100)}% · ideal ${Math.round(x.expected * 100)}%`, tip: `${x.s.short}: ${fmtHM(x.mins)} in 14 days` })), { max: Math.max(...sig.map((x) => Math.max(x.share, x.expected) * 100)) })}
      ${starved.length ? `<p class="small"><b>Needs more time:</b> ${starved.map((x) => esc(x.s.short)).join(', ')}</p>` : '<p class="small muted">Hours are balanced against your subject targets.</p>'}<p class="muted small">"Ideal" share comes from your subject hour targets.</p>` : '<p class="muted small">Log study sessions to see the balance.</p>')}
  </div>
  <div class="cols-3">
    ${card('Chapters taking the most time', slowChapters.length ? slowChapters.map((x) => `<div class="row-item">${subjDot(x.s)}<span class="ri-main">${esc(x.c.name)}</span><b>${fmtHM(x.m)}</b></div>`).join('') : '<p class="muted small">Link sessions to chapters to see this.</p>')}
    ${card('Repeatedly marked for revision', flagged.length ? flagged.map(({ s, c }) => `<div class="row-item">${subjDot(s)}<span class="ri-main">${esc(c.name)}</span><span class="tag pink">↻ ${c.flags}×</span></div>`).join('') : '<p class="muted small">None yet.</p>')}
    ${card('Frequently answered incorrectly', mistakeTop.length ? mistakeTop.map(({ f, n }) => `<div class="row-item">${subjDot(f.s)}<span class="ri-main">${esc(f.c.name)}</span><span class="tag pink">${n}</span></div>`).join('') : '<p class="muted small">Use the mistake notebook to track this.</p>')}
  </div>
  ${w.length > 3 ? card('All flagged chapters', w.slice(3, 20).map((x) => `<div class="row-item">${subjDot(x.s)}<div class="ri-main"><div>${esc(x.c.name)}</div><div class="muted small">${x.reasons.map((r) => esc(r.txt)).join(' · ')}</div></div><span class="tag">${x.score.toFixed(1)}</span></div>`).join('')) : ''}`;
}

/* ---------------------------------------------------------------- consistency */

let calMonth = null;
actions.calMonth = (el) => { calMonth = addMonths(calMonth || monthKey(today()), +el.dataset.d); ui.rerender(); };

const STATUS_TXT = { none: 'No study', below: 'Below target', achieved: 'Target achieved', exceeded: 'Target exceeded' };
function heatmap(weeks = 26) {
  const end = today();
  const start = weekStart(addDays(end, -7 * (weeks - 1)));
  let cols = '';
  for (let w = 0; w < weeks; w++) {
    let cells = '';
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, w * 7 + i);
      cells += d > end ? '<span class="hm-cell future"></span>' : `<span class="hm-cell s-${dayStatus(d)}" data-tip="${fmtDate(d)} · ${fmtHM(dayMin(d))} · ${STATUS_TXT[dayStatus(d)]}"></span>`;
    }
    const first = addDays(start, w * 7);
    cols += `<div class="hm-col"><span class="hm-m">${parseYmd(first).getDate() <= 7 ? fmtMonth(monthKey(first)).slice(0, 3) : ''}</span>${cells}</div>`;
  }
  return `<div class="heatmap"><div class="hm-dows"><span></span>${DOW.map((d, i) => `<span>${i % 2 === 0 ? d.slice(0, 1) : ''}</span>`).join('')}</div><div class="hm-cols">${cols}</div></div>`;
}
const legend = () => `<div class="legend"><span><i class="sw s-none"></i>No study</span><span><i class="sw s-below"></i>Below target</span><span><i class="sw s-achieved"></i>Target achieved</span><span><i class="sw s-exceeded"></i>Exceeded (≥110%)</span></div>`;

function monthCal() {
  const mk = calMonth || monthKey(today());
  const n = daysInMonth(mk);
  const firstDow = (parseYmd(mk + '-01').getDay() + 6) % 7;
  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += '<span class="cal-cell blank"></span>';
  for (let i = 1; i <= n; i++) {
    const d = `${mk}-${pad(i)}`;
    const fut = d > today();
    cells += `<div class="cal-cell day s-${fut ? 'future' : dayStatus(d)} ${d === today() ? 'today' : ''}" data-tip="${fmtDate(d)} · ${fmtHM(dayMin(d))}"><span class="cal-n">${i}</span>${!fut && dayMin(d) ? `<span class="cal-h">${hrs(dayMin(d))}h</span>` : ''}</div>`;
  }
  return `<div class="cal-head"><button class="icon-btn" data-act="calMonth" data-d="-1">‹</button><b>${fmtMonth(mk)}</b><button class="icon-btn" data-act="calMonth" data-d="1">›</button></div>
    <div class="cal-grid status">${DOW.map((d) => `<span class="cal-dow">${d[0]}</span>`).join('')}${cells}</div>`;
}

export function renderProgress() {
  const st = streaks();
  const wc = weekConsistency(), mc = monthConsistency();
  const allC = firstStudyDate() ? consistency(firstStudyDate(), today()) : null;
  const weeks = Array.from({ length: 8 }, (_, i) => weekStart(addDays(today(), -7 * (7 - i))));
  return `${pageHead('Consistency', 'Show up daily. One missed day never wipes out your progress — your totals only ever grow.')}
  <div class="tiles">
    ${tile('Current streak', `${st.current} day${st.current === 1 ? '' : 's'}`, st.graceUsed ? `${st.graceUsed} grace day${st.graceUsed > 1 ? 's' : ''} used` : 'keep it alive today', st.current >= 7 ? 'good' : '')}
    ${tile('Longest streak', `${st.longest} days`)}
    ${tile('Total study days', st.studyDays, `≥ ${S.settings.streakMinHours}h counts`)}
    ${tile('Total hours', hrs(totalMin()) + 'h', `since ${fmtDateY(S.settings.startDate)}`)}
    ${tile('This week', `${wc.pct}%`, `${wc.productive}/${wc.days} productive days`)}
    ${tile('This month', `${mc.pct}%`, `${mc.productive}/${mc.days} productive days`)}
  </div>
  <p class="muted small note">Streak rule: a single missed day is a <b>grace day</b> — your streak pauses but survives. Only two missed days in a row reset the current streak. Total days and hours are never reset.</p>
  ${card('Study activity · last 26 weeks', `${heatmap(26)}${legend()}`)}
  <div class="cols-2">
    ${card('Monthly calendar', `${monthCal()}${legend()}`)}
    ${card('Weekly consistency · last 8 weeks', bars({ items: weeks.map((ws) => { const c = consistency(ws, addDays(ws, 6)); return { label: fmtDate(ws, false), value: c.pct, cls: c.pct >= 80 ? 'hit' : 'miss', tip: `Week of ${fmtDate(ws, false)}: ${c.productive}/${c.days} productive days (${c.pct}%)` }; }), unit: '%', fmt: (v) => String(Math.round(v)), height: 190, legend: false, max: 100 })
      + `<p class="muted small">Bars at or above 80% are shown as "met". Productive day = ≥ ${S.settings.productiveDayHours}h. ${allC ? `All-time: ${allC.productive}/${allC.days} productive days.` : ''}</p>`)}
  </div>`;
}

/* ---------------------------------------------------------------- countdown */

function pendingPriority() {
  const dl = Math.max(1, daysLeft());
  const out = [];
  for (const { s, c } of allChapters()) {
    const rc = revCount(c);
    if (c.status === 'done' && rc >= 3 && c.rev.q) continue;
    const pd = Math.max(1, diffDays(today(), paperDate(s.id) || examStart()));
    const urgency = 1 + 45 / pd; // grows sharply as the paper approaches
    let base = (1 - chapPct(c)) * 3 + (3 - rc) * 0.7 + (c.rev.q ? 0 : 0.4);
    if (c.confidence && c.confidence <= 2) base += 1.2;
    if (c.weak) base += 1;
    const why = c.status !== 'done' ? (c.status === 'ns' ? 'not started' : c.status === 'learn' ? 'still learning' : 'needs revision') : rc < 3 ? `revision ${rc + 1} pending` : 'quick revision pending';
    out.push({ s, c, score: base * urgency, why, pd });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function renderCountdown() {
  const dl = daysLeft();
  const pending = allChapters().filter(({ c }) => c.status !== 'done');
  const totalCh = allChapters().length;
  const revRemaining = S.subjects.filter((s) => currentRevision(s).level <= 4);
  const doneTests = S.tests.filter(isDone).length;
  const mockTarget = S.targets.mocks;
  const phase = dl > 90 ? ['Build phase', 'Finish the syllabus with understanding. Keep tests regular.'] : dl > 45 ? ['Revision phase', 'Syllabus should close now. Revision 1 and 2 for everything.'] : dl > 15 ? ['Final stretch', 'Revision 3, full tests, mistake notebook daily.'] : dl >= 0 ? ['Final sprint', 'Quick revision, last-minute lists, sleep well. No new topics.'] : ['Exams underway / over', 'Update your paper dates in Settings for the next attempt.'];
  const pr = pendingPriority().slice(0, 15);
  const intensity = dl > 90 ? 'calm' : dl > 45 ? 'warm' : dl > 15 ? 'hot' : 'urgent';
  const pace = dl > 0 ? (pending.length / dl).toFixed(1) : '—';
  return `${pageHead('Exam countdown', esc(S.settings.goal))}
  <div class="countdown-hero card int-${intensity}">
    <div><span class="eyebrow">${esc(phase[0])}</span><div class="cd-big">${Math.max(0, dl)}</div><div class="cd-lbl">day${dl === 1 ? '' : 's'} to your first paper · ${fmtDateY(examStart())}</div></div>
    <p class="cd-advice">${esc(phase[1])}</p>
    ${!S.settings.datesConfirmed ? '<p class="small warn-text">⚠ Paper dates are placeholders. <a href="#/settings">Set the official ICSI dates →</a></p>' : ''}
  </div>
  <div class="tiles">
    ${tile('Pending chapters', `${pending.length}/${totalCh}`, dl > 0 ? `≈ ${pace} chapters/day needed` : '')}
    ${tile('Subjects left to revise', revRemaining.length, revRemaining.map((s) => s.short).join(', ') || 'all revised')}
    ${tile('Revision completion', overallRevPct() + '%', `Quick revision ${levelPct('q')}%`)}
    ${tile('Pending mock tests', Math.max(0, mockTarget - doneTests), `${doneTests}/${mockTarget} done`)}
    ${tile('Syllabus', overallPct() + '%', 'overall')}
  </div>
  <div class="cols-2 wide-left">
    ${card('What matters most right now', pr.length ? `<p class="muted small">Ranked by what is left, your confidence and how close each paper is — the closer the exam, the higher pending topics rise.</p>${pr.map((x, i) => `<div class="row-item"><span class="rank">${i + 1}</span>${subjDot(x.s)}<div class="ri-main"><div>${esc(x.c.name)}</div><div class="muted small">${esc(x.s.short)} · ${x.why} · paper in ${x.pd}d</div></div><a class="btn sm ghost" href="#/subject/${x.s.id}">Open</a></div>`).join('')}` : '<p>Everything is revised. Walk in calm. 🌿</p>')}
    ${card('Paper-wise countdown', [...S.subjects].sort((a, b) => (paperDate(a.id) || '').localeCompare(paperDate(b.id) || '')).map((s) => {
      const d = diffDays(today(), paperDate(s.id));
      return `<div class="paper-row">${subjDot(s)}<div class="ri-main"><b>${esc(s.short)}</b><div class="muted small">${fmtDate(paperDate(s.id))} · Group ${s.group}</div></div><div class="paper-meta"><span>${subjPct(s)}% syllabus</span><span>${subjRevPct(s)}% revised</span></div><b class="paper-d">${d >= 0 ? d + 'd' : 'done'}</b></div>`;
    }).join(''))}
  </div>`;
}

/* ---------------------------------------------------------------- PROJECT AIR */

export function renderAir() {
  const pi = prepIndex();
  const ts = testStats();
  const tm = totalMin();
  const q = totalQ(), pyq = totalPYQ();
  const weeks = Array.from({ length: 8 }, (_, i) => weekStart(addDays(today(), -7 * (7 - i))));
  const remaining = S.subjects.map((s) => ({ s, left: s.chapters.filter((c) => c.status !== 'done') }));
  const taxAtt = sum(S.taxLog, (x) => x.attempted), taxCor = sum(S.taxLog, (x) => x.correct), taxHelp = sum(S.taxLog, (x) => x.help);
  const testTrend = (() => {
    const all = S.tests.filter(isDone).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    if (all.length < 4) return null;
    const half = Math.floor(all.length / 2);
    const a = sum(all.slice(0, half), testPct) / half, b = sum(all.slice(half), testPct) / (all.length - half);
    return b - a;
  })();
  return `<div class="air-hero card">
    <div class="air-title"><span class="eyebrow">Project</span><h1>AIR</h1><p>${esc(S.settings.goal)}</p></div>
    <div class="air-score">${ring(pi.score, { size: 150, stroke: 12, color: 'var(--sage-d)', sub: 'prep index', label: 'Preparation index' })}</div>
    <div class="air-parts">${pi.parts.map((p) => `<div class="kv-row"><span>${p.key} <small class="muted">${Math.round(p.w * 100)}%</small></span>${pbar(p.value ?? 0)}<b>${p.value === null ? '—' : p.value + '%'}</b></div>`).join('')}
      <p class="muted small">Not just hours: syllabus, revision, test scores and consistency together.</p></div>
  </div>
  <div class="cols-2">
    ${card('Both groups', `<div class="groups">
        <div class="grp">${ring(groupPct(1), { size: 110, stroke: 10, color: '#3f78b8', sub: 'Group 1', label: 'Group 1 preparation' })}<div class="muted small">Revision ${groupRevPct(1)}%</div></div>
        <div class="grp">${ring(groupPct(2), { size: 110, stroke: 10, color: '#7a63b8', sub: 'Group 2', label: 'Group 2 preparation' })}<div class="muted small">Revision ${groupRevPct(2)}%</div></div>
      </div>`)}
    ${card('Subject-wise completion', hbars(S.subjects.map((s) => ({ label: s.short, value: subjPct(s), color: s.color, right: `${subjPct(s)}% · rev ${subjRevPct(s)}%` })), { max: 100 }))}
  </div>
  <div class="tiles">
    ${tile('Productive hours', hrs(tm) + 'h', `${fmtHM(tm / Math.max(1, Object.keys(idx().day).length))} per study day`)}
    ${tile('Questions practised', q + pyq, `${q} practice · ${pyq} PYQs`)}
    ${tile('Questions per hour', tm ? ((q + pyq) / (tm / 60)).toFixed(1) : '—', 'effectiveness')}
    ${tile('Tests attempted', ts.count, `${pct(ts.count, ts.total)}% of series`)}
    ${tile('Average test score', ts.avg === null ? '—' : Math.round(ts.avg) + '%', testTrend === null ? '' : `${testTrend >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(testTrend))}% recent trend`, testTrend !== null && testTrend < 0 ? 'warn' : '')}
    ${tile('Revision completion', overallRevPct() + '%')}
    ${tile('Tax accuracy', taxAtt ? pct(taxCor, taxAtt) + '%' : '—', taxAtt ? `independent ${100 - pct(taxHelp, taxAtt)}%` : 'log numericals')}
    ${tile('Days to exam', Math.max(0, daysLeft()), fmtDateY(examStart()))}
  </div>
  <div class="cols-2">
    ${card('Weekly performance · hours vs target', bars({ items: weeks.map((ws) => { const m = rangeMin(ws, addDays(ws, 6)); return { label: fmtDate(ws, false), value: m / 60, cls: m >= S.targets.weekly * 60 ? 'hit' : 'miss', tip: `Week of ${fmtDate(ws, false)}: ${fmtHM(m)}` }; }), target: S.targets.weekly, height: 190 }))}
    ${card('Remaining syllabus', remaining.map(({ s, left }) => `<details class="rem" ${ui.open.has('rem-' + s.id) ? 'open' : ''} data-key="rem-${s.id}"><summary>${subjDot(s)}<b>${esc(s.short)}</b><span class="muted small"> · ${left.length} chapter${left.length === 1 ? '' : 's'} left</span></summary>
        <div class="chips">${left.map((c) => `<span class="chip">${esc(c.name)}</span>`).join('') || '<span class="muted small">All chapters completed ✓</span>'}</div></details>`).join(''))}
  </div>`;
}

/* ---------------------------------------------------------------- Sunday review */

actions.reviewSave = (form) => {
  const ws = form.dataset.w;
  const fd = new FormData(form);
  S.reviews[ws] = { wins: fd.get('wins') || '', misses: fd.get('misses') || '', changes: fd.get('changes') || '', rating: +fd.get('rating') || 0, savedAt: Date.now() };
  commit();
  toast('Weekly review saved');
};

export function weekReport(ws) {
  const we = addDays(ws, 6);
  const t = today();
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const total = rangeMin(ws, we);
  const target = S.targets.weekly * 60;
  const bySub = rangeSub(ws, we);
  const inWeek = (d) => d && d >= ws && d <= we;
  const completed = allChapters().filter(({ c }) => inWeek(c.completedOn));
  const revs = S.revLog.filter((r) => inWeek(r.date));
  const tests = S.tests.filter((x) => isDone(x) && inWeek(x.date));
  const taxAtt = sum(S.taxLog.filter((x) => inWeek(x.date)), (x) => x.attempted);
  const taxCor = sum(S.taxLog.filter((x) => inWeek(x.date)), (x) => x.correct);
  const sessQ = sum(S.sessions.filter((x) => inWeek(x.date)), (x) => x.questions);
  const tasks = days.flatMap((d) => (S.planner[d] || []).map((x) => ({ ...x, d })));
  const tasksDone = tasks.filter((x) => x.done), tasksLeft = tasks.filter((x) => !x.done);
  const missedDeadlines = allChapters().filter(({ c }) => inWeek(c.deadline) && c.deadline <= t && c.status !== 'done');
  const elapsedDays = days.filter((d) => d <= t);
  const belowDays = elapsedDays.filter((d) => dayMin(d) < S.targets.daily * 60);
  const untouched = S.subjects.filter((s) => !bySub[s.id]);
  const mistakesAdded = S.mistakes.filter((m) => inWeek(m.date)).length;
  const best = elapsedDays.reduce((a, d) => (dayMin(d) > dayMin(a || d) ? d : a), elapsedDays[0]);

  const changes = [];
  if (total < target) changes.push(`You were ${fmtHM(target - total)} short of ${S.targets.weekly}h. Aim for ${hrs(target / 7)}h every day next week — protect your first two hours.`);
  else changes.push(`Weekly target met (${fmtHM(total)}). Keep the routine; raise question practice rather than hours.`);
  if (untouched.length) changes.push(`No time went to ${untouched.map((s) => s.short).join(', ')}. Schedule at least two sessions for ${untouched.length > 1 ? 'each' : 'it'}.`);
  const sig = subjectSignals().filter((x) => x.ratio < 0.6 && !untouched.includes(x.s));
  if (sig.length) changes.push(`${sig.map((x) => x.s.short).join(', ')} got less time than your targets suggest.`);
  if (S.targets.taxDaily && taxAtt < S.targets.taxDaily * 5) changes.push(`Tax numericals: ${taxAtt} this week. Target ${S.targets.taxDaily}/day — solve before looking at solutions.`);
  const open = S.mistakes.filter((m) => !m.resolved).length;
  if (open >= 5) changes.push(`${open} mistakes are waiting in the notebook. Revisit 5 of them each day.`);
  if (tasksLeft.length) changes.push(`${tasksLeft.length} planned tasks were left unfinished — plan fewer, more realistic blocks.`);
  if (missedDeadlines.length) changes.push(`Missed chapter deadlines: ${missedDeadlines.slice(0, 3).map(({ c }) => c.name).join(', ')}. Reset them in the planner.`);
  const w = weakness().slice(0, 2);
  if (w.length) changes.push(`Weakest right now: ${w.map((x) => `${x.c.name} (${x.s.short})`).join(' and ')}. Give each a dedicated block.`);
  const due = allChapters().filter(({ c }) => { const n = nextRevDue(c); return n && n.date <= addDays(we, 7); }).length;
  if (due) changes.push(`${due} chapters have a revision due by next Sunday.`);
  return { ws, we, days, total, target, bySub, completed, revs, tests, taxAtt, taxCor, sessQ, tasks, tasksDone, tasksLeft, missedDeadlines, belowDays, untouched, mistakesAdded, best, changes };
}

export function renderReview(r) {
  const cur = weekStart(today());
  const ws = r.q.w || (isSunday(today()) ? cur : weekStart(addDays(cur, -1)));
  const R = weekReport(ws);
  const saved = S.reviews[ws] || {};
  const LVL = { r1: 'R1', r2: 'R2', r3: 'R3', q: 'Quick' };
  const past = Object.keys(S.reviews).sort().reverse().slice(0, 12);
  return `${pageHead('Sunday review', 'Every Sunday: what you accomplished, what you could not finish, and what changes next week.', '<button class="btn" onclick="window.print()">⎙ Print</button>')}
  <div class="date-nav">
    <a class="icon-btn" href="#/review?w=${addDays(ws, -7)}">‹</a><b>Week of ${fmtDate(ws, false)} – ${fmtDate(R.we, false)}</b><a class="icon-btn" href="#/review?w=${addDays(ws, 7)}">›</a>
  </div>
  <div class="tiles">
    ${tile('Hours', fmtHM(R.total), `${pct(R.total, R.target)}% of ${S.targets.weekly}h`, R.total >= R.target ? 'good' : 'warn')}
    ${tile('Chapters completed', R.completed.length)}
    ${tile('Revisions done', R.revs.length)}
    ${tile('Tests taken', R.tests.length)}
    ${tile('Questions', R.sessQ + R.taxAtt, `${R.taxAtt} tax numericals`)}
    ${tile('Tasks done', `${R.tasksDone.length}/${R.tasks.length}`)}
  </div>
  <div class="cols-3 review">
    ${card('✓ Accomplished', `<ul class="rl">
      <li>Studied <b>${fmtHM(R.total)}</b>${R.best && dayMin(R.best) ? ` — best day ${fmtDate(R.best)} (${fmtHM(dayMin(R.best))})` : ''}.</li>
      ${R.completed.map(({ s, c }) => `<li>Completed <b>${esc(c.name)}</b> <span class="muted">(${esc(s.short)})</span></li>`).join('')}
      ${R.revs.length ? `<li>${R.revs.length} revision${R.revs.length > 1 ? 's' : ''}: ${R.revs.slice(0, 6).map((x) => { const f = findChapter(x.chapterId); return f ? `${esc(f.c.name)} ${LVL[x.level]}` : ''; }).filter(Boolean).join(', ')}${R.revs.length > 6 ? '…' : ''}</li>` : ''}
      ${R.tests.map((x) => `<li>${esc(subj(x.subjectId)?.short)} ${x.slot}: <b>${Math.round(testPct(x))}%</b></li>`).join('')}
      ${R.taxAtt ? `<li>${R.taxAtt} tax numericals, ${pct(R.taxCor, R.taxAtt)}% correct</li>` : ''}
      ${R.mistakesAdded ? `<li>${R.mistakesAdded} mistakes recorded for revisiting</li>` : ''}
      ${R.tasksDone.length ? `<li>${R.tasksDone.length} planned tasks completed</li>` : ''}
    </ul>
    <h4 class="mini-h">Hours by subject</h4>${hbars(Object.entries(R.bySub).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: subj(k)?.short, value: v, color: subj(k)?.color, right: fmtHM(v) })), { empty: 'No hours logged this week.' })}`, '', 'good-card')}
    ${card('✗ Could not finish', `<ul class="rl">
      ${R.total < R.target ? `<li>Short of weekly target by <b>${fmtHM(R.target - R.total)}</b></li>` : ''}
      ${R.belowDays.length ? `<li>${R.belowDays.length} day${R.belowDays.length > 1 ? 's' : ''} below ${S.targets.daily}h: ${R.belowDays.map((d) => DOW[(parseYmd(d).getDay() + 6) % 7]).join(', ')}</li>` : ''}
      ${R.tasksLeft.map((x) => `<li>${esc(x.title)} <span class="muted">(${fmtDate(x.d, false)})</span></li>`).join('')}
      ${R.missedDeadlines.map(({ s, c }) => `<li>Deadline missed: <b>${esc(c.name)}</b> <span class="muted">(${esc(s.short)})</span></li>`).join('')}
      ${R.untouched.length ? `<li>Not studied at all: ${R.untouched.map((s) => esc(s.short)).join(', ')}</li>` : ''}
    </ul>${R.total >= R.target && !R.tasksLeft.length && !R.missedDeadlines.length && !R.untouched.length ? '<p class="muted">Nothing left behind this week. 🌿</p>' : ''}`, '', 'miss-card')}
    ${card('→ Change next week', `<ul class="rl">${R.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`, '', 'change-card')}
  </div>
  ${card('Your reflection', `<form class="form" data-submit="reviewSave" data-w="${ws}">
      <div class="grid3">
        <label>What went well<textarea name="wins" rows="4">${esc(saved.wins || '')}</textarea></label>
        <label>What didn't<textarea name="misses" rows="4">${esc(saved.misses || '')}</textarea></label>
        <label>My plan for next week<textarea name="changes" rows="4">${esc(saved.changes || '')}</textarea></label>
      </div>
      <div class="row-actions"><label class="inline">Rate this week<select name="rating">${[0, 1, 2, 3, 4, 5].map((v) => `<option value="${v}" ${saved.rating === v ? 'selected' : ''}>${v ? '★'.repeat(v) : '—'}</option>`).join('')}</select></label>
      <button class="btn primary">Save review</button>${saved.savedAt ? `<span class="muted small">Saved ${fmtDate(ymd(saved.savedAt))}</span>` : ''}</div>
    </form>`)}
  ${past.length ? card('Past reviews', past.map((w) => `<a class="row-item" href="#/review?w=${w}"><span class="ri-main">Week of ${fmtDate(w, false)}</span><span>${'★'.repeat(S.reviews[w].rating || 0)}</span><span class="muted small">${fmtHM(rangeMin(w, addDays(w, 6)))}</span></a>`).join('')) : ''}`;
}

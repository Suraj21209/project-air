// Main dashboard (home).
import {
  S, subj, dayMin, totalMin, overallPct, subjPct, currentRevision, upcomingTests, paperDate, examStart, daysLeft, streaks, rangeMin,
  weekConsistency, testStats, chaptersDone, dayQ,
} from '../store.js';
import { QUOTES } from '../data.js';
import { esc, today, addDays, weekStart, fmtDate, fmtDateY, fmtHM, hrs, pct, diffDays, isSunday, parseYmd } from '../util.js';
import { pageHead, card, tile, subjDot } from '../ui.js';
import { ring, pbar, bars } from '../charts.js';
import { planSummary } from './planner.js';
import { isActive, T, phaseLabel } from '../timer.js';

function quote() {
  const d = parseYmd(today());
  const n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  return QUOTES[n % QUOTES.length];
}

function greeting() {
  const h = new Date().getHours();
  const name = S.settings.name ? `, ${esc(S.settings.name)}` : '';
  return (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + name;
}

export function renderDashboard() {
  const t = today();
  const dl = daysLeft();
  const todayM = dayMin(t), tgt = S.targets.daily * 60;
  const ws = weekStart(t);
  const weekM = rangeMin(ws, addDays(ws, 6));
  const st = streaks();
  const ps = planSummary(t);
  const up = upcomingTests().slice(0, 5);
  const ts = testStats();
  const reviewDue = isSunday(t) ? weekStart(t) : (parseYmd(t).getDay() === 1 && !S.reviews[weekStart(addDays(t, -1))] ? weekStart(addDays(t, -1)) : null);
  const exams = [...S.subjects].sort((a, b) => (paperDate(a.id) || '').localeCompare(paperDate(b.id) || ''));
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
  const isNew = !S.sessions.length && S.subjects.every((s) => s.chapters.every((c) => c.status === 'ns'));
  return `<div class="hello">
      <div><p class="muted">${greeting()} · ${fmtDateY(t)}</p><h1 class="goal">${esc(S.settings.goal)}</h1></div>
      <div class="hello-actions"><a class="btn primary" href="#/focus">${isActive() ? `⏱ ${phaseLabel()} running` : '▶ Start focus'}</a><button class="btn" data-act="addSession">+ Log hours</button></div>
    </div>
    ${isNew ? `<div class="banner"><b>Welcome to your study space.</b> Start by setting your <a href="#/settings">exam dates &amp; cloud sync</a>, adjust <a href="#/targets">targets</a>, then mark chapter status in <a href="#/subjects">Subjects</a>. Everything saves automatically.</div>` : ''}
    ${reviewDue ? `<a class="banner pink" href="#/review?w=${reviewDue}"><b>🗒 Your Sunday review is ready.</b> See what you achieved this week and what to change next week →</a>` : ''}
    <div class="dash-top">
      <a class="card countdown-card" href="#/countdown">
        <span class="eyebrow">Days remaining</span>
        <div class="cd-big">${Math.max(0, dl)}</div>
        <span class="muted small">to first paper · ${fmtDateY(examStart())}${!S.settings.datesConfirmed ? ' (placeholder)' : ''}</span>
      </a>
      <div class="card today-card">
        <div class="card-head"><h2>Today</h2><a class="small" href="#/hours">Details →</a></div>
        <div class="today-row">${ring(pct(todayM, tgt), { size: 92, stroke: 9, color: todayM >= tgt ? 'var(--sage-d)' : 'var(--pink-d)', sub: `${hrs(todayM)}/${S.targets.daily}h`, label: "Today's target" })}
          <div class="today-stats">
            <div><b>${fmtHM(todayM)}</b> <span class="muted">of ${S.targets.daily}h target</span></div>
            <div><b>${fmtHM(Math.max(0, tgt - todayM))}</b> <span class="muted">remaining</span></div>
            <div><b>${ps.done}/${ps.tasks.length}</b> <span class="muted">planned tasks done</span></div>
            <div><b>${dayQ(t)}</b> <span class="muted">questions today</span></div>
          </div></div>
      </div>
      <div class="card quote-card"><span class="eyebrow">Today's thought</span><p class="quote">“${esc(quote())}”</p></div>
    </div>
    <div class="tiles">
      ${tile('Total study hours', hrs(totalMin()) + 'h', 'productive, all time')}
      ${tile('This week', fmtHM(weekM), `${pct(weekM, S.targets.weekly * 60)}% of ${S.targets.weekly}h`)}
      ${tile('Syllabus completed', overallPct() + '%', 'all 7 papers')}
      ${tile('Study streak', `${st.current}d`, `best ${st.longest}d · consistency ${weekConsistency().pct}%`)}
      ${tile('Test average', ts.avg === null ? '—' : Math.round(ts.avg) + '%', `${ts.count} tests taken`)}
    </div>
    <div class="cols-2 wide-left">
      ${card('Subject-wise progress', `<div class="subj-table">${S.subjects.map((s) => {
        const cr = currentRevision(s);
        return `<a class="st-row" href="#/subject/${s.id}">
          <span class="st-name">${subjDot(s)}<b>${esc(s.short)}</b><small class="muted">G${s.group}</small></span>
          ${pbar(subjPct(s), { tip: `${s.short}: ${subjPct(s)}% · ${chaptersDone(s)}/${s.chapters.length} chapters` })}
          <span class="st-pct">${subjPct(s)}%</span>
          <span class="tag ${cr.level >= 4 ? 'sage' : ''}" data-tip="${cr.label}${cr.level <= 4 ? ` · ${cr.pct}% through` : ''}">${cr.short}</span>
        </a>`;
      }).join('')}</div><p class="muted small">Tag = current revision round for that subject.</p>`, '<a class="small" href="#/air">PROJECT AIR →</a>')}
      <div class="stack">
        ${card('Upcoming tests', up.length ? up.map((x) => `<div class="row-item">${subjDot(subj(x.subjectId))}<span class="ri-main">${esc(subj(x.subjectId)?.short)} ${x.slot}</span><span class="muted small">${fmtDate(x.date)} · ${diffDays(t, x.date) === 0 ? 'today' : 'in ' + diffDays(t, x.date) + 'd'}</span></div>`).join('') : '<p class="muted small">No tests scheduled. <a href="#/tests">Add test dates →</a></p>')}
        ${card('Examination dates', exams.map((s) => { const d = diffDays(t, paperDate(s.id)); return `<div class="row-item">${subjDot(s)}<span class="ri-main">${esc(s.short)}</span><span class="muted small">${fmtDate(paperDate(s.id))}</span><b class="small">${d >= 0 ? d + 'd' : '✓'}</b></div>`; }).join(''), '<a class="small" href="#/settings">Edit</a>')}
      </div>
    </div>
    ${card('Last 7 days', bars({ items: last7.map((d) => ({ label: fmtDate(d).slice(0, 3), value: dayMin(d) / 60, cls: dayMin(d) >= tgt ? 'hit' : 'miss', tip: `${fmtDate(d)}: ${fmtHM(dayMin(d))}` })), target: S.targets.daily, height: 150 }))}`;
}

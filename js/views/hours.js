// Study Hours Tracker: daily / weekly / monthly.
import { S, subj, dayMin, sessionsOn, sessMin, rangeMin, rangeSub, consistency, isProductive, dayQ } from '../store.js';
import { esc, today, addDays, weekStart, monthKey, daysInMonth, addMonths, fmtDate, fmtMonth, fmtMonthShort, DOW, toMin, fmtHM, hrs, pct, parseYmd, pad } from '../util.js';
import { actions, pageHead, card, tile, tabs, sessionRow, subjDot } from '../ui.js';
import { bars, hbars, pbar } from '../charts.js';

const H = (m) => m / 60;
const subjectBars = (map) => hbars(
  Object.entries(map).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: subj(k)?.short || k, value: v, color: subj(k)?.color, right: `${fmtHM(v)} · ${pct(v, Object.values(map).reduce((a, b) => a + b, 0))}%` })),
  { empty: 'No study logged in this period.' },
);

actions.hoursView = (el) => { location.hash = `#/hours?v=${el.dataset.v}`; };

function nav(v, label, prev, next, cur) {
  return `<div class="date-nav">
    <a class="icon-btn" href="#/hours?v=${v}&d=${prev}" aria-label="Previous">‹</a>
    <b>${label}</b>
    <a class="icon-btn" href="#/hours?v=${v}&d=${next}" aria-label="Next">›</a>
    ${cur ? '' : `<a class="btn sm ghost" href="#/hours?v=${v}">Today</a>`}
  </div>`;
}

function timeline(list) {
  if (!list.length) return '';
  const starts = list.map((x) => toMin(x.start)).filter((n) => !isNaN(n));
  let ends = list.map((x) => { let e = toMin(x.end), s = toMin(x.start); if (e < s) e += 1440; return e; }).filter((n) => !isNaN(n));
  const lo = Math.min(5 * 60, Math.floor(Math.min(...starts) / 60) * 60);
  const hi = Math.max(23 * 60, Math.ceil(Math.max(...ends) / 60) * 60);
  const span = hi - lo;
  const hours = [];
  for (let h = lo; h <= hi; h += 180) hours.push(h);
  return `<div class="timeline">
    <div class="tl-track">${list.map((x) => {
      const s = toMin(x.start); let e = toMin(x.end); if (e < s) e += 1440;
      const sub = subj(x.subjectId);
      return `<span class="tl-block" style="left:${((s - lo) / span) * 100}%;width:${Math.max(0.6, ((e - s) / span) * 100)}%;background:${sub?.color || 'var(--sage)'}" data-tip="${esc(`${sub?.short || ''} ${x.start}–${x.end} · ${fmtHM(sessMin(x))} productive`)}"></span>`;
    }).join('')}</div>
    <div class="tl-axis">${hours.map((h) => `<span style="left:${((h - lo) / span) * 100}%">${pad(Math.floor(h / 60) % 24)}:00</span>`).join('')}</div>
  </div>`;
}

function daily(d) {
  const list = sessionsOn(d);
  const total = dayMin(d), tgt = S.targets.daily * 60;
  const gross = list.reduce((a, x) => { let s = toMin(x.start), e = toMin(x.end); if (isNaN(s) || isNaN(e)) return a; if (e < s) e += 1440; return a + (e - s); }, 0);
  const brk = list.reduce((a, x) => a + (+x.breakMin || 0), 0);
  const starts = list.map((x) => x.start).filter(Boolean).sort();
  const ends = list.map((x) => x.end).filter(Boolean).sort();
  const bySub = {};
  list.forEach((x) => { bySub[x.subjectId] = (bySub[x.subjectId] || 0) + sessMin(x); });
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(d, i - 13));
  return `${nav('daily', fmtDate(d) + (d === today() ? ' · Today' : ''), addDays(d, -1), addDays(d, 1), d === today())}
  <div class="tiles">
    ${tile('Productive today', fmtHM(total), `${pct(total, tgt)}% of ${S.targets.daily}h target`, total >= tgt ? 'good' : '')}
    ${tile('Remaining', fmtHM(Math.max(0, tgt - total)), total >= tgt ? 'Target achieved 🎉' : 'to reach target')}
    ${tile('Study window', starts.length ? `${starts[0]}–${ends[ends.length - 1]}` : '—', `${list.length} session${list.length === 1 ? '' : 's'}`)}
    ${tile('Break time', fmtHM(brk + Math.max(0, gross - brk - total)), 'excluded from hours')}
    ${tile('Questions', dayQ(d), `target ${S.targets.dailyQ}/day`)}
  </div>
  ${card('Target vs achieved', `${pbar(pct(total, tgt), { tip: `${fmtHM(total)} of ${S.targets.daily}h` })}${timeline(list)}`)}
  <div class="cols-2">
    ${card('Sessions', list.length ? list.map((x) => sessionRow(x)).join('') : '<p class="muted small">No sessions on this day. Use the focus timer or add one manually.</p>', `<button class="btn sm primary" data-act="addSession" data-date="${d}">+ Add session</button>`)}
    ${card('Subjects today', subjectBars(bySub))}
  </div>
  ${card('Last 14 days', bars({ items: last14.map((x) => ({ label: parseYmd(x).getDate() + '', value: H(dayMin(x)), cls: dayMin(x) >= tgt ? 'hit' : 'miss', tip: `${fmtDate(x)}: ${fmtHM(dayMin(x))}` })), target: S.targets.daily }))}`;
}

function weekly(d) {
  const ws = weekStart(d), we = addDays(ws, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const total = rangeMin(ws, we);
  const elapsed = days.filter((x) => x <= today());
  const vals = elapsed.map((x) => ({ d: x, m: dayMin(x) }));
  const most = vals.length ? vals.reduce((a, b) => (b.m > a.m ? b : a)) : null;
  const least = vals.length ? vals.reduce((a, b) => (b.m < a.m ? b : a)) : null;
  const prev = rangeMin(addDays(ws, -7), addDays(ws, -1));
  const delta = total - prev;
  const cons = consistency(ws, we);
  const isCur = ws === weekStart(today());
  return `${nav('weekly', `${fmtDate(ws, false)} – ${fmtDate(we, false)}`, addDays(ws, -7), addDays(ws, 7), isCur)}
  <div class="tiles">
    ${tile('This week', fmtHM(total), `${pct(total, S.targets.weekly * 60)}% of ${S.targets.weekly}h`, total >= S.targets.weekly * 60 ? 'good' : '')}
    ${tile('Remaining', fmtHM(Math.max(0, S.targets.weekly * 60 - total)), isCur ? `≈ ${hrs(Math.max(0, S.targets.weekly * 60 - total) / (8 - elapsed.length))}h/day incl. today` : 'to weekly target')}
    ${tile('Daily average', fmtHM(elapsed.length ? total / elapsed.length : 0), `over ${elapsed.length} day${elapsed.length === 1 ? '' : 's'}`)}
    ${tile('Most productive', most && most.m ? DOW[(parseYmd(most.d).getDay() + 6) % 7] : '—', most && most.m ? fmtHM(most.m) : '')}
    ${tile('Least productive', least ? DOW[(parseYmd(least.d).getDay() + 6) % 7] : '—', least ? fmtHM(least.m) : '')}
    ${tile('vs last week', (delta >= 0 ? '+' : '−') + fmtHM(Math.abs(delta)), `last week ${fmtHM(prev)}`, delta >= 0 ? 'good' : 'warn')}
  </div>
  ${card('Monday to Sunday', bars({ items: days.map((x, i) => ({ label: DOW[i], value: H(dayMin(x)), cls: x > today() ? '' : dayMin(x) >= S.targets.daily * 60 ? 'hit' : 'miss', tip: `${fmtDate(x)}: ${fmtHM(dayMin(x))}` })), target: S.targets.daily, height: 200 }))}
  <div class="cols-2">
    ${card('Subject-wise hours', subjectBars(rangeSub(ws, we)))}
    ${card('Consistency', `<div class="tiles t2">${tile('Productive days', `${cons.productive}/${cons.days}`, `≥ ${S.settings.productiveDayHours}h counts as productive`)}${tile('Target hit days', `${cons.hit}/${cons.days}`, `≥ ${S.targets.daily}h`)}</div>${pbar(cons.pct, { tip: `Weekly consistency ${cons.pct}%` })}<p class="muted small">Weekly consistency: ${cons.pct}%</p>`)}
  </div>`;
}

function monthly(d) {
  const mk = monthKey(d);
  const n = daysInMonth(mk);
  const first = mk + '-01', last = `${mk}-${pad(n)}`;
  const days = Array.from({ length: n }, (_, i) => `${mk}-${pad(i + 1)}`);
  const total = rangeMin(first, last);
  const cons = consistency(first, last);
  const elapsedDays = days.filter((x) => x <= today()).length;
  const months = Array.from({ length: 6 }, (_, i) => addMonths(mk, i - 5));
  const mTotal = (k) => rangeMin(k + '-01', `${k}-${pad(daysInMonth(k))}`);
  const prev = mTotal(addMonths(mk, -1));
  const isCur = mk === monthKey(today());
  return `${nav('monthly', fmtMonth(mk), addMonths(mk, -1) + '-01', addMonths(mk, 1) + '-01', isCur)}
  <div class="tiles">
    ${tile('This month', fmtHM(total), `${pct(total, S.targets.monthly * 60)}% of ${S.targets.monthly}h`, total >= S.targets.monthly * 60 ? 'good' : '')}
    ${tile('Remaining', fmtHM(Math.max(0, S.targets.monthly * 60 - total)), 'to monthly target')}
    ${tile('Productive days', `${cons.productive}`, `of ${elapsedDays} days so far`)}
    ${tile('Daily average', fmtHM(elapsedDays ? total / elapsedDays : 0), 'per elapsed day')}
    ${tile('Consistency', `${cons.pct}%`, `productive = ≥ ${S.settings.productiveDayHours}h`)}
    ${tile('vs last month', (total - prev >= 0 ? '+' : '−') + fmtHM(Math.abs(total - prev)), `last month ${fmtHM(prev)}`, total >= prev ? 'good' : 'warn')}
  </div>
  ${card('Daily hours this month', bars({ items: days.map((x) => ({ label: String(+x.slice(8)), value: H(dayMin(x)), cls: x > today() ? '' : dayMin(x) >= S.targets.daily * 60 ? 'hit' : 'miss', tip: `${fmtDate(x)}: ${fmtHM(dayMin(x))}` })), target: S.targets.daily, labelEvery: n > 20 ? 3 : 1 }))}
  <div class="cols-2">
    ${card('Subject-wise time', subjectBars(rangeSub(first, last)))}
    ${card('Compared with previous months', bars({ items: months.map((k) => ({ label: fmtMonthShort(k), value: H(mTotal(k)), cls: mTotal(k) >= S.targets.monthly * 60 ? 'hit' : 'miss', tip: `${fmtMonth(k)}: ${fmtHM(mTotal(k))}` })), target: S.targets.monthly, height: 170 }))}
  </div>`;
}

export function renderHours(r) {
  const v = r.q.v || 'daily';
  const d = r.q.d || today();
  const body = v === 'weekly' ? weekly(d) : v === 'monthly' ? monthly(d) : daily(d);
  return `${pageHead('Study hours', 'Every minute here is productive time — breaks are always excluded.', `<button class="btn primary" data-act="addSession" data-date="${d}">+ Log session</button><a class="btn" href="#/focus">⏱ Timer</a>`)}
    ${tabs([['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']], v, 'hoursView')}
    ${body}`;
}

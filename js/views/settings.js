// Targets and Settings (exam dates, cloud sync, backup).
import {
  S, subj, commit, sync, connect, disconnect, pull, push, replaceAll, resetAll, findChapter, allChapters, dayMin, rangeMin, totalQ, totalPYQ,
  idx, subjQ, isDone, dayQ, daysLeft,
} from '../store.js';
import { esc, today, addDays, weekStart, monthKey, daysInMonth, fmtDate, fmtHM, hrs, pct, ago, sum, pad, ymd } from '../util.js';
import { actions, ui, pageHead, card, tile, toast, subjectOptions, chapterOptions, subjDot } from '../ui.js';
import { pbar } from '../charts.js';
import { accountCard } from './account.js';
import { cloudEnabled, account } from '../cloud.js';

/* ---------------------------------------------------------------- targets */

actions.tgtSet = (el) => { S.targets[el.name] = Math.max(0, +el.value || 0); commit(); };
actions.tgtSubj = (el) => { const t = (S.targets.subject[el.dataset.s] || (S.targets.subject[el.dataset.s] = { hours: 0, questions: 0 })); t[el.dataset.f] = Math.max(0, +el.value || 0); commit(); };
actions.deadlineAdd = (form) => {
  const c = findChapter(form.querySelector('[name=chapterId]').value)?.c;
  const d = form.querySelector('[name=deadline]').value;
  if (!c || !d) return toast('Pick a chapter and a date');
  c.deadline = d;
  commit();
  toast(`Deadline set: ${c.name}`);
};
actions.deadlineClear = (el) => { const f = findChapter(el.dataset.c); if (f) { f.c.deadline = ''; commit(); } };

const progRow = (label, done, target, fmtv = (v) => v, sub = '') => `<div class="tg-row">
  <div class="tg-label"><b>${label}</b>${sub ? `<span class="muted small">${sub}</span>` : ''}</div>
  ${pbar(pct(done, target))}
  <div class="tg-nums"><b>${fmtv(done)}</b><span class="muted"> / ${fmtv(target)}</span><div class="small ${done >= target ? 'up' : 'muted'}">${done >= target ? 'achieved ✓' : `${fmtv(Math.max(0, target - done))} left`}</div></div>
</div>`;

export function renderTargets() {
  const t = today(), T = S.targets;
  const ws = weekStart(t), mk = monthKey(t);
  const wk = rangeMin(ws, addDays(ws, 6)), mo = rangeMin(mk + '-01', `${mk}-${pad(daysInMonth(mk))}`);
  const mocks = S.tests.filter(isDone).length;
  const taxToday = sum(S.taxLog.filter((x) => x.date === t), (x) => x.attempted);
  const remainingHours = sum(S.subjects, (s) => Math.max(0, (T.subject[s.id]?.hours || 0) * 60 - (idx().sub[s.id] || 0)));
  const dl = Math.max(1, daysLeft());
  const deadlines = allChapters().filter(({ c }) => c.deadline).sort((a, b) => a.c.deadline.localeCompare(b.c.deadline));
  const H = (m) => hrs(m) + 'h';
  return `${pageHead('Targets', 'Every target is editable. Progress and what is remaining are calculated automatically.')}
  ${card('Your targets', `<div class="grid4 form">
      <label>Daily hours<input type="number" min="0" step="0.5" name="daily" value="${T.daily}" data-chg="tgtSet"></label>
      <label>Weekly hours<input type="number" min="0" name="weekly" value="${T.weekly}" data-chg="tgtSet"></label>
      <label>Monthly hours<input type="number" min="0" name="monthly" value="${T.monthly}" data-chg="tgtSet"></label>
      <label>Questions (total)<input type="number" min="0" name="questions" value="${T.questions}" data-chg="tgtSet"></label>
      <label>Questions per day<input type="number" min="0" name="dailyQ" value="${T.dailyQ}" data-chg="tgtSet"></label>
      <label>Mock tests to complete<input type="number" min="0" name="mocks" value="${T.mocks}" data-chg="tgtSet"></label>
      <label>Tax numericals / day<input type="number" min="0" name="taxDaily" value="${T.taxDaily}" data-chg="tgtSet"></label>
    </div>`)}
  ${card('Progress against targets', `
    ${progRow('Today', dayMin(t), T.daily * 60, H)}
    ${progRow('This week', wk, T.weekly * 60, H)}
    ${progRow('This month', mo, T.monthly * 60, H)}
    ${progRow('Questions practised', totalQ() + totalPYQ(), T.questions, (v) => Math.round(v), 'incl. PYQs and tax log')}
    ${progRow('Questions today', dayQ(t), T.dailyQ, (v) => Math.round(v))}
    ${progRow('Mock tests', mocks, T.mocks, (v) => Math.round(v))}
    ${progRow('Tax numericals today', taxToday, T.taxDaily, (v) => Math.round(v))}`)}
  ${card('Subject-specific targets', `<div class="table-wrap"><table class="table tg-table"><thead><tr><th>Subject</th><th>Hour target</th><th>Hours done</th><th></th><th>Question target</th><th>Done</th><th></th></tr></thead><tbody>
    ${S.subjects.map((s) => {
      const st = T.subject[s.id] || { hours: 0, questions: 0 };
      const m = idx().sub[s.id] || 0, q = subjQ(s);
      return `<tr><th>${subjDot(s)}${esc(s.short)}</th>
        <td><input type="number" min="0" value="${st.hours}" data-chg="tgtSubj" data-s="${s.id}" data-f="hours" aria-label="${esc(s.short)} hour target"></td>
        <td>${hrs(m)}h <span class="muted small">(${Math.max(0, st.hours - Math.round(m / 60))}h left)</span></td><td class="w-bar">${pbar(pct(m, st.hours * 60))}</td>
        <td><input type="number" min="0" value="${st.questions}" data-chg="tgtSubj" data-s="${s.id}" data-f="questions" aria-label="${esc(s.short)} question target"></td>
        <td>${q} <span class="muted small">(${Math.max(0, st.questions - q)} left)</span></td><td class="w-bar">${pbar(pct(q, st.questions))}</td></tr>`;
    }).join('')}</tbody></table></div>
    <p class="small">To finish all subject hour targets before the exam you need <b>${hrs(remainingHours / dl)}h per day</b> for the next ${dl} days (${hrs(remainingHours)}h remaining).</p>`)}
  ${card('Chapter completion deadlines', `<form class="form inline-form wrap" data-submit="deadlineAdd">
      <select name="subjectId" data-chg="pickSubj" aria-label="Subject">${subjectOptions(S.subjects[0].id)}</select>
      <select name="chapterId" aria-label="Chapter">${chapterOptions(S.subjects[0].id, '', '— Chapter —')}</select>
      <input type="date" name="deadline" value="${addDays(t, 7)}" aria-label="Deadline">
      <button class="btn sm primary">Set deadline</button></form>
    ${deadlines.length ? deadlines.map(({ s, c }) => {
      const over = c.deadline < t && c.status !== 'done';
      return `<div class="row-item">${subjDot(s)}<div class="ri-main"><div>${esc(c.name)}</div><div class="muted small">${esc(s.short)} · due ${fmtDate(c.deadline)}</div></div>
        <span class="tag ${c.status === 'done' ? 'sage' : over ? 'warn' : ''}">${c.status === 'done' ? 'completed ✓' : over ? 'overdue' : 'pending'}</span>
        <button class="icon-btn sm" data-act="deadlineClear" data-c="${c.id}" aria-label="Remove deadline">✕</button></div>`;
    }).join('') : '<p class="muted small">No deadlines yet. You can also set them inside each chapter.</p>'}`)}`;
}

/* ---------------------------------------------------------------- settings */

actions.setField = (el) => {
  const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(0, +el.value || 0) : el.value;
  S.settings[el.name] = v;
  commit();
};
actions.setPaper = (el) => { S.settings.papers[el.dataset.s] = el.value; commit(); };
actions.syncConnect = async (form) => {
  const tok = form.querySelector('[name=token]').value.trim();
  if (!tok) return toast('Paste your GitHub token first');
  const btn = form.querySelector('button');
  btn.disabled = true; btn.textContent = 'Connecting…';
  try {
    const r = await connect(tok);
    toast(r.created ? `Connected as ${r.user} · cloud copy created` : `Connected as ${r.user} · data loaded from cloud`);
  } catch (e) {
    toast('Could not connect: ' + e.message);
  }
  ui.rerender();
};
actions.syncNow = async () => { await pull(); toast(sync.status === 'error' ? 'Sync failed: ' + sync.error : 'Synced ✓'); ui.rerender(); };
actions.syncPush = async () => { await push(); toast(sync.status === 'error' ? 'Upload failed: ' + sync.error : 'Uploaded this device\'s data ✓'); ui.rerender(); };
actions.syncOff = () => { if (!confirm('Disconnect cloud sync on this device? Your data stays on this device and in your gist.')) return; disconnect(); ui.rerender(); };
actions.copyDeviceLink = async () => {
  const url = `${location.origin}${location.pathname}#/settings?connect=${encodeURIComponent(sync.token)}`;
  try { await navigator.clipboard.writeText(url); toast('Setup link copied — open it on your phone, then delete it from chats'); }
  catch { prompt('Copy this link (keep it private):', url); }
};
actions.copyShare = async () => {
  const url = `${location.origin}${location.pathname}`;
  try { await navigator.clipboard.writeText(url); toast('Website link copied'); } catch { prompt('Website link:', url); }
};
actions.exportData = () => {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `project-air-backup-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
actions.importData = (el) => {
  const file = el.files && el.files[0];
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d || !Array.isArray(d.subjects)) throw new Error('Not a PROJECT AIR backup');
      if (!confirm('Replace ALL current data with this backup?')) return;
      replaceAll(d);
      toast('Backup restored');
    } catch (e) { toast('Import failed: ' + e.message); }
  };
  rd.readAsText(file);
};
actions.resetData = () => {
  const ans = prompt('This erases all your study data on this device (and the cloud copy, if sync is on). Type RESET to confirm.');
  if (ans !== 'RESET') return;
  resetAll();
  toast('All data reset');
};

const SYNC_TXT = { off: 'Not connected — data is saved on this device only', idle: 'Connected', pending: 'Changes waiting to upload…', syncing: 'Syncing…', ok: 'Synced', error: 'Sync error' };

export function renderSettings(r) {
  const st = S.settings;
  const papers = [...S.subjects].sort((a, b) => (st.papers[a.id] || '').localeCompare(st.papers[b.id] || ''));
  const connected = sync.token && sync.gistId;
  return `${pageHead('Settings', 'Account, exam dates, definitions and backups.')}
  ${accountCard()}
  <div class="cols-2">
    ${card('Profile', `<div class="form">
        <label>Your name<input name="name" value="${esc(st.name)}" data-chg="setField" placeholder="Shown in the greeting"></label>
        <label>Ultimate target<input name="goal" value="${esc(st.goal)}" data-chg="setField"></label>
        <label>Preparation start date<input type="date" name="startDate" value="${st.startDate}" data-chg="setField"></label>
      </div>`)}
    ${card('Definitions', `<div class="form">
        <label>A day is "productive" from (hours)<input type="number" step="0.5" min="0" name="productiveDayHours" value="${st.productiveDayHours}" data-chg="setField"></label>
        <label>Minimum hours to keep the streak<input type="number" step="0.5" min="0" name="streakMinHours" value="${st.streakMinHours}" data-chg="setField"></label>
        <p class="muted small">Daily / weekly / monthly hour targets live on the <a href="#/targets">Targets</a> page.</p>
      </div>`)}
  </div>
  ${card('Examination dates', `<p class="muted small">${st.datesConfirmed ? 'Dates confirmed.' : '⚠ These are placeholder dates for January 2027. Replace them with the official ICSI time table and tick “confirmed”.'}</p>
    <div class="paper-grid form">${papers.map((s) => `<label>${subjDot(s)}${esc(s.short)} <small class="muted">G${s.group}</small><input type="date" value="${st.papers[s.id] || ''}" data-chg="setPaper" data-s="${s.id}"></label>`).join('')}</div>
    <label class="check"><input type="checkbox" name="datesConfirmed" ${st.datesConfirmed ? 'checked' : ''} data-chg="setField"> These are the official dates</label>`)}
  ${cloudEnabled() && !connected ? '<details class="card adv"><summary><b>Advanced: GitHub Gist sync</b> <span class="muted small">(not needed when signed in)</span></summary>' : ''}
  ${card(cloudEnabled() ? '' : 'Save across devices (cloud sync)', `<div class="sync-status s-${sync.status}"><i></i><b>${SYNC_TXT[sync.status] || sync.status}</b>${sync.last ? `<span class="muted small"> · last sync ${ago(sync.last)}</span>` : ''}${sync.error ? `<div class="small warn-text">${esc(sync.error)}</div>` : ''}</div>
    ${connected ? `<p class="small">Connected to GitHub as <b>${esc(sync.user || '…')}</b>. Every change uploads to a <b>private gist</b> in your account within a few seconds, and the newest copy loads whenever you open the site on any device.</p>
      <div class="row-actions"><button class="btn" data-act="syncNow">↻ Sync now</button><button class="btn" data-act="copyDeviceLink">📱 Copy setup link for another device</button><button class="btn ghost" data-act="syncPush">Force upload this device</button><button class="btn ghost danger" data-act="syncOff">Disconnect</button></div>`
      : `<ol class="steps small">
        <li>Open <a href="https://github.com/settings/tokens/new?scopes=gist&description=PROJECT%20AIR%20sync" target="_blank" rel="noopener">GitHub → New token (classic)</a>. The note and the <b>gist</b> scope are pre-filled. Set expiration to <b>No expiration</b> (or after your exam) and click <b>Generate token</b>.</li>
        <li>Copy the token (starts with <code>ghp_</code>) and paste it below.</li>
        <li>On your phone, use “Copy setup link” after connecting — or paste the same token there.</li>
      </ol>
      <form class="inline-form" data-submit="syncConnect"><input name="token" type="password" placeholder="ghp_…" autocomplete="off" aria-label="GitHub token"><button class="btn primary">Connect</button></form>
      <p class="muted small">The token is stored only in this browser and is used only to read/write one private gist. Without sync, data is still saved automatically on this device.</p>`}`)}
  ${cloudEnabled() && !connected ? '</details>' : ''}
  <div class="cols-2">
    ${card('Backup', `<p class="small muted">Download a full backup any time, or restore one.</p>
      <div class="row-actions"><button class="btn" data-act="exportData">⬇ Export backup</button>
      <label class="btn">⬆ Import backup<input type="file" accept="application/json,.json" data-chg="importData" hidden></label></div>`)}
    ${card('Share', `<p class="small">Anyone you share the link with gets their <b>own private, empty study space</b> — they sign in with their own Google or email account and can never see your data.</p>
      <div class="row-actions"><button class="btn" data-act="copyShare">🔗 Copy website link</button></div>
      <p class="muted small">Tip: on your phone, open the site and choose “Add to Home Screen” to use it like an app.</p>`)}
  </div>
  ${card('Danger zone', `<button class="btn danger" data-act="resetData">Reset all data</button>`, '', 'danger-card')}`;
}

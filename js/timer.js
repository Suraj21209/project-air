// Focus / Pomodoro timer. Timer state lives on this device (survives refresh and screen lock);
// completed focus blocks are recorded as study sessions automatically. Only focused time counts.
import { S, subj, commit, dayMin, sessionsOn, sessMin } from './store.js';
import { esc, uid, ymd, pad, toMin, fromMin, fmtHM, today, pct } from './util.js';
import { actions, toast, pageHead, card, tile, subjectOptions, chapterOptions, subjDot, sessionRow } from './ui.js';
import { hbars, pbar } from './charts.js';

const TKEY = 'projectair:timer:v1';
export let T = { phase: 'idle', running: false, segStart: 0, acc: 0, durMin: 50, blockStart: 0, subjectId: '', chapterId: '', cycle: 0, cycleDay: '' };
try { Object.assign(T, JSON.parse(localStorage.getItem(TKEY) || '{}')); } catch { /* ignore */ }
const saveT = () => localStorage.setItem(TKEY, JSON.stringify(T));

export const elapsed = () => T.acc + (T.running ? Date.now() - T.segStart : 0);
export const remaining = () => Math.max(0, T.durMin * 60000 - elapsed());
export const isActive = () => T.phase !== 'idle';
const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const clock = (ms) => { const s = Math.ceil(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(x); };
export const phaseLabel = () => ({ idle: 'Ready', focus: 'Focus', short: 'Short break', long: 'Long break' }[T.phase]);

let audio;
function beep() {
  if (!S.settings.pomodoro.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach((t) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 660; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, audio.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.3);
      o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.32);
    });
  } catch { /* ignore */ }
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch { /* ignore */ }
}
function notify(msg) {
  try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification('PROJECT AIR', { body: msg, icon: 'icon.svg' }); } catch { /* ignore */ }
}

export function startFocus(subjectId, chapterId, durMin) {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch { /* ignore */ }
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch { /* ignore */ }
  if (T.cycleDay !== today()) { T.cycle = 0; T.cycleDay = today(); }
  Object.assign(T, { phase: 'focus', running: true, segStart: Date.now(), acc: 0, durMin: +durMin || S.settings.pomodoro.focus, blockStart: Date.now(), subjectId, chapterId });
  saveT();
}
export function pause() { if (!T.running) return; T.acc += Date.now() - T.segStart; T.running = false; saveT(); }
export function resume() { if (T.running || T.phase === 'idle') return; T.segStart = Date.now(); T.running = true; saveT(); }

/** Records the focus block as a session. endMs = the moment focus actually ended. */
function recordFocus(focusMs, endMs) {
  const focusedMin = Math.round(focusMs / 60000);
  if (focusedMin < 1) return 0;
  const start = hm(T.blockStart);
  let end = hm(endMs);
  let span = toMin(end) - toMin(start);
  if (span < 0) span += 1440;
  let breakMin = span - focusedMin;
  if (breakMin < 0) { breakMin = 0; end = fromMin(toMin(start) + focusedMin); }
  S.sessions.push({ id: uid(), source: 'timer', date: ymd(T.blockStart), subjectId: T.subjectId, chapterId: T.chapterId, start, end, breakMin, questions: 0, note: '' });
  commit({ silent: true });
  return focusedMin;
}

function startBreak() {
  const p = S.settings.pomodoro;
  const long = T.cycle > 0 && T.cycle % (+p.every || 4) === 0;
  Object.assign(T, { phase: long ? 'long' : 'short', running: true, segStart: Date.now(), acc: 0, durMin: long ? +p.long : +p.short, blockStart: 0 });
}

/** Finish focus now (early or on time) and save what was studied. */
export function finishFocus(endMs = Date.now(), focusMs = Math.min(elapsed(), T.durMin * 60000)) {
  if (T.phase !== 'focus') return;
  const m = recordFocus(focusMs, endMs);
  T.cycle++;
  if (S.settings.pomodoro.autoBreak) startBreak();
  else Object.assign(T, { phase: 'idle', running: false, acc: 0 });
  saveT();
  return m;
}
export function discard() { Object.assign(T, { phase: 'idle', running: false, acc: 0, blockStart: 0 }); saveT(); }
export function skipBreak() { Object.assign(T, { phase: 'idle', running: false, acc: 0 }); saveT(); }

/** Called every second by the app. Returns true when the phase changed. */
export function tick() {
  if (!T.running || remaining() > 0) return false;
  if (T.phase === 'focus') {
    const endMs = T.segStart + (T.durMin * 60000 - T.acc);
    const m = finishFocus(endMs, T.durMin * 60000);
    beep(); notify(`Focus block done — ${m} min saved. Take a break.`);
    toast(`Focus block complete · ${m} min recorded`);
  } else {
    Object.assign(T, { phase: 'idle', running: false, acc: 0 });
    saveT();
    beep(); notify('Break over — back to focus.');
    toast('Break over — ready for the next block');
  }
  return true;
}

/* ---------------------------------------------------------------- actions */

actions.timerStart = () => {
  const f = document.querySelector('#focus-setup');
  const sid = f?.querySelector('[name=subjectId]')?.value || T.subjectId || S.subjects[0].id;
  const cid = f?.querySelector('[name=chapterId]')?.value || '';
  const dur = f?.querySelector('[name=dur]')?.value || S.settings.pomodoro.focus;
  startFocus(sid, cid, dur);
  window.dispatchEvent(new Event('timer-change'));
};
actions.timerPause = () => { pause(); window.dispatchEvent(new Event('timer-change')); };
actions.timerResume = () => { resume(); window.dispatchEvent(new Event('timer-change')); };
actions.timerFinish = () => {
  const m = finishFocus();
  toast(m ? `Saved ${m} min of focus` : 'Less than a minute — nothing saved');
  window.dispatchEvent(new Event('timer-change'));
};
actions.timerDiscard = () => {
  if (T.phase === 'focus' && elapsed() > 60000 && !confirm('Discard this focus block without saving?')) return;
  discard(); window.dispatchEvent(new Event('timer-change'));
};
actions.timerSkip = () => { skipBreak(); window.dispatchEvent(new Event('timer-change')); };
actions.timerPreset = (el) => { const i = document.querySelector('#focus-setup [name=dur]'); if (i) i.value = el.dataset.v; };
actions.pomoSet = (el) => {
  const p = S.settings.pomodoro;
  p[el.name] = el.type === 'checkbox' ? el.checked : Math.max(1, +el.value || 1);
  commit();
};
actions.focusTask = (el) => {
  T.subjectId = el.dataset.subj || T.subjectId;
  T.chapterId = el.dataset.chap || '';
  saveT();
  location.hash = '#/focus';
};

/* ---------------------------------------------------------------- views */

function todayStats() {
  const list = sessionsOn(today());
  const timer = list.filter((x) => x.source === 'timer');
  const bySub = {};
  for (const x of list) bySub[x.subjectId] = (bySub[x.subjectId] || 0) + sessMin(x);
  return { list, timer, bySub, total: dayMin(today()), focus: timer.reduce((a, x) => a + sessMin(x), 0) };
}

function controls(big = false) {
  if (T.phase === 'idle') return `<button class="btn primary ${big ? 'xl' : ''}" data-act="timerStart">▶ Start focus</button>`;
  if (T.phase === 'focus') return `${T.running ? `<button class="btn primary ${big ? 'xl' : ''}" data-act="timerPause">❚❚ Pause</button>` : `<button class="btn primary ${big ? 'xl' : ''}" data-act="timerResume">▶ Resume</button>`}
      <button class="btn ${big ? 'xl' : ''}" data-act="timerFinish">✓ Finish &amp; save</button>
      <button class="btn ghost ${big ? 'xl' : ''}" data-act="timerDiscard">Discard</button>`;
  return `${T.running ? `<button class="btn ${big ? 'xl' : ''}" data-act="timerPause">❚❚ Pause break</button>` : `<button class="btn ${big ? 'xl' : ''}" data-act="timerResume">▶ Resume break</button>`}
    <button class="btn primary ${big ? 'xl' : ''}" data-act="timerSkip">Skip break</button>`;
}

function timerFace() {
  const s = subj(T.subjectId);
  const ch = s?.chapters.find((c) => c.id === T.chapterId);
  const p = T.phase === 'idle' ? 0 : pct(elapsed(), T.durMin * 60000);
  return `<div class="timer-face phase-${T.phase}">
    <div class="tf-ring" style="--p:${p}" data-timer-ring>
      <div class="tf-inner">
        <span class="tf-phase" data-timer-phase>${phaseLabel()}</span>
        <b class="tf-clock" data-timer-clock>${T.phase === 'idle' ? clock(S.settings.pomodoro.focus * 60000) : clock(remaining())}</b>
        <span class="tf-sub">${s ? subjDot(s) + esc(s.short) : ''}${ch ? ' · ' + esc(ch.name) : ''}</span>
      </div>
    </div>
    <div class="tf-controls">${controls()}</div>
  </div>`;
}

export function renderFocus() {
  const p = S.settings.pomodoro;
  const st = todayStats();
  const sid = T.subjectId || S.subjects[0].id;
  const setup = T.phase === 'idle' ? `<div class="form" id="focus-setup">
      <div class="grid2">
        <label>Subject<select name="subjectId" data-chg="pickSubj">${subjectOptions(sid)}</select></label>
        <label>Chapter<select name="chapterId">${chapterOptions(sid, T.chapterId)}</select></label>
      </div>
      <label>Focus length (minutes)<input type="number" name="dur" min="1" max="240" value="${p.focus}"></label>
      <div class="chips">${[25, 45, 50, 60, 90].map((v) => `<button class="chip btn-chip" data-act="timerPreset" data-v="${v}">${v} min</button>`).join('')}</div>
    </div>` : '';
  return `${pageHead('Focus mode', 'Pick a subject, start the timer. Only focused minutes are saved — pauses and breaks are excluded.', '<a class="btn" href="#/zen">◐ Distraction-free</a>')}
  <div class="cols-2">
    ${card('', `${timerFace()}${setup}`, '', 'center-card')}
    <div class="stack">
      ${card('Today', `<div class="tiles t3">
          ${tile('Studied today', fmtHM(st.total), `of ${S.targets.daily}h target`)}
          ${tile('Focus blocks', st.timer.length, fmtHM(st.focus) + ' via timer')}
          ${tile('Blocks this cycle', T.cycleDay === today() ? T.cycle : 0, `long break every ${p.every}`)}
        </div>
        ${pbar(pct(st.total, S.targets.daily * 60), { tip: `${fmtHM(st.total)} of ${S.targets.daily}h` })}
        <h3 class="mini-h">By subject</h3>
        ${hbars(Object.entries(st.bySub).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: subj(k)?.short || k, value: v, color: subj(k)?.color, right: fmtHM(v) })), { empty: 'Nothing logged today yet.' })}`)}
      ${card('Timer settings', `<div class="grid4 form">
          <label>Focus<input type="number" name="focus" min="1" value="${p.focus}" data-chg="pomoSet"></label>
          <label>Short break<input type="number" name="short" min="1" value="${p.short}" data-chg="pomoSet"></label>
          <label>Long break<input type="number" name="long" min="1" value="${p.long}" data-chg="pomoSet"></label>
          <label>Long every<input type="number" name="every" min="1" value="${p.every}" data-chg="pomoSet"></label>
        </div>
        <div class="checks"><label class="check"><input type="checkbox" name="autoBreak" ${p.autoBreak ? 'checked' : ''} data-chg="pomoSet"> Start breaks automatically</label>
        <label class="check"><input type="checkbox" name="sound" ${p.sound ? 'checked' : ''} data-chg="pomoSet"> Sound &amp; vibration</label></div>`)}
      ${card("Today's sessions", st.list.length ? st.list.map((x) => sessionRow(x)).join('') : '<p class="muted small">Sessions appear here automatically when a focus block ends.</p>', `<button class="btn sm" data-act="addSession">+ Add manually</button>`)}
    </div>
  </div>`;
}

export function renderZen() {
  const s = subj(T.subjectId);
  const ch = s?.chapters.find((c) => c.id === T.chapterId);
  const done = dayMin(today()), tgt = S.targets.daily * 60;
  const sid = T.subjectId || S.subjects[0].id;
  return `<div class="zen-wrap phase-${T.phase}">
    <a class="zen-exit" href="#/focus" aria-label="Exit distraction-free mode">✕ Exit</a>
    <div class="zen-subject">${s ? esc(s.name) : 'Pick a subject below'}</div>
    <div class="zen-chapter">${ch ? esc(ch.name) : '&nbsp;'}</div>
    <div class="zen-phase" data-timer-phase>${phaseLabel()}</div>
    <div class="zen-clock" data-timer-clock>${T.phase === 'idle' ? clock(S.settings.pomodoro.focus * 60000) : clock(remaining())}</div>
    ${T.phase === 'idle' ? `<div class="form zen-setup" id="focus-setup">
        <select name="subjectId" data-chg="pickSubj" aria-label="Subject">${subjectOptions(sid)}</select>
        <select name="chapterId" aria-label="Chapter">${chapterOptions(sid, T.chapterId)}</select>
        <input type="hidden" name="dur" value="${S.settings.pomodoro.focus}">
      </div>` : ''}
    <div class="zen-controls">${controls(true)}</div>
    <div class="zen-target">
      <div>Today · <b>${fmtHM(done)}</b> of ${S.targets.daily}h</div>
      ${pbar(pct(done, tgt))}
    </div>
  </div>`;
}

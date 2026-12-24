// State, persistence (localStorage + optional private GitHub Gist sync) and derived calculations.
import { SUBJECTS, DEFAULT_PAPERS, DEFAULT_SUBJECT_TARGETS, TEST_SLOTS } from './data.js';
import { uid, today, toMin, addDays, diffDays, weekStart, monthKey, daysInMonth, pct, sum, parseYmd } from './util.js';

const KEY = 'projectair:data:v1';
const SYNC_KEY = 'projectair:sync:v1';
const FILE = 'project-air-data.json';

export let S = null;

/* ---------------------------------------------------------------- defaults */

export function makeChapter(name, area = '') {
  return {
    id: uid(), name, area, status: 'ns', confidence: 0, deadline: '', topics: [],
    rev: { r1: '', r2: '', r3: '', q: '' }, qManual: 0, pyqs: 0, weak: false, flags: 0, completedOn: '', note: '',
  };
}

export function defaultState() {
  return {
    version: 1,
    createdAt: Date.now(),
    updatedAt: 0,
    settings: {
      name: '',
      goal: 'Clear Both Groups of CS Executive with an AIR',
      startDate: today(),
      papers: { ...DEFAULT_PAPERS },
      datesConfirmed: false,
      productiveDayHours: 4,
      streakMinHours: 1,
      staleDays: 14,
      pomodoro: { focus: 50, short: 10, long: 25, every: 4, autoBreak: true, sound: true },
    },
    targets: {
      daily: 10, weekly: 65, monthly: 260, questions: 3000, dailyQ: 40, mocks: 49, taxDaily: 20,
      subject: JSON.parse(JSON.stringify(DEFAULT_SUBJECT_TARGETS)),
    },
    subjects: SUBJECTS.map((s) => ({
      id: s.id, name: s.name, short: s.short, group: s.group, color: s.color,
      chapters: s.chapters.map((c) => (Array.isArray(c) ? makeChapter(c[1], c[0]) : makeChapter(c))),
    })),
    sessions: [], tests: [], taxLog: [], mistakes: [], provisions: [], notes: [], revLog: [],
    planner: {}, todos: {}, reviews: {},
  };
}

function migrate(d) {
  const def = defaultState();
  d.settings = { ...def.settings, ...(d.settings || {}) };
  d.settings.pomodoro = { ...def.settings.pomodoro, ...(d.settings.pomodoro || {}) };
  d.settings.papers = { ...def.settings.papers, ...(d.settings.papers || {}) };
  d.targets = { ...def.targets, ...(d.targets || {}) };
  d.targets.subject = { ...def.targets.subject, ...(d.targets.subject || {}) };
  for (const k of ['sessions', 'tests', 'taxLog', 'mistakes', 'provisions', 'notes', 'revLog']) if (!Array.isArray(d[k])) d[k] = [];
  for (const k of ['planner', 'todos', 'reviews']) if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {};
  if (!Array.isArray(d.subjects) || !d.subjects.length) d.subjects = def.subjects;
  for (const s of d.subjects) for (const c of s.chapters) {
    c.rev = { r1: '', r2: '', r3: '', q: '', ...(c.rev || {}) };
    if (!Array.isArray(c.topics)) c.topics = [];
  }
  return d;
}

/* ---------------------------------------------------------------- persistence */

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
let cache = {};
function emit() { cache = {}; listeners.forEach((f) => f()); }

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    S = raw ? migrate(JSON.parse(raw)) : defaultState();
  } catch (e) {
    console.error(e);
    S = defaultState();
  }
  loadSync();
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.error('Save failed', e); }
}

/** Call after every mutation: saves locally, re-renders, queues cloud sync. */
export function commit(opts = {}) {
  S.updatedAt = Date.now();
  persist();
  if (!opts.silent) emit();
  else cache = {};
  schedulePush();
}

export function replaceAll(data) {
  S = migrate(data);
  S.updatedAt = Date.now();
  persist();
  emit();
  schedulePush();
}

/** Account cloud (Firebase) hooks — set by cloud.js once signed in. */
let cloud = null;
export function registerCloud(c) { cloud = c; }

/** Replace local data with a copy from the cloud (does not push back). */
export function applyRemote(remote) {
  S = migrate(remote);
  persist();
  emit();
}

/** Wipe this device's copy only (used on sign-out / account switch). */
export function resetLocal() {
  S = defaultState();
  persist();
  emit();
}

export function resetAll() {
  S = defaultState();
  S.updatedAt = Date.now();
  persist();
  emit();
  schedulePush();
}

/* ---------------------------------------------------------------- GitHub Gist sync */

export const sync = { token: '', gistId: '', last: 0, status: 'off', error: '', user: '' };
const syncListeners = new Set();
export const onSync = (f) => syncListeners.add(f);
export function setStatus(st, err = '') { sync.status = st; sync.error = err; syncListeners.forEach((f) => f()); }

function loadSync() {
  try { Object.assign(sync, JSON.parse(localStorage.getItem(SYNC_KEY) || '{}')); } catch { /* ignore */ }
  sync.status = sync.token && sync.gistId ? 'idle' : 'off';
}
function saveSync() {
  localStorage.setItem(SYNC_KEY, JSON.stringify({ token: sync.token, gistId: sync.gistId, last: sync.last, user: sync.user }));
}

async function gh(path, opts = {}) {
  const r = await fetch('https://api.github.com' + path, {
    ...opts,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + sync.token,
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!r.ok) {
    let msg = r.statusText;
    try { msg = (await r.json()).message || msg; } catch { /* ignore */ }
    throw new Error(`${r.status} ${msg}`);
  }
  return r.json();
}

let pushTimer = null;
function schedulePush() {
  if (cloud) cloud.push();
  if (!sync.token || !sync.gistId) return;
  clearTimeout(pushTimer);
  setStatus('pending');
  pushTimer = setTimeout(push, 2000);
}

export async function push() {
  if (!sync.token || !sync.gistId) return;
  clearTimeout(pushTimer);
  setStatus('syncing');
  try {
    await gh('/gists/' + sync.gistId, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(S) } } }) });
    sync.last = Date.now();
    saveSync();
    setStatus('ok');
  } catch (e) {
    setStatus('error', e.message);
  }
}

async function fetchRemote() {
  const g = await gh('/gists/' + sync.gistId);
  const f = g.files && g.files[FILE];
  if (!f) throw new Error('Data file missing in gist');
  const txt = f.truncated ? await (await fetch(f.raw_url, { cache: 'no-store' })).text() : f.content;
  return JSON.parse(txt);
}

/** Pull from the cloud; the newer copy (by updatedAt) wins. */
export async function pull() {
  if (!sync.token || !sync.gistId) return;
  if (sync.status === 'pending') return push();
  setStatus('syncing');
  try {
    const remote = await fetchRemote();
    if ((remote.updatedAt || 0) > (S.updatedAt || 0)) {
      S = migrate(remote);
      persist();
      emit();
    } else if ((S.updatedAt || 0) > (remote.updatedAt || 0)) {
      return push();
    }
    sync.last = Date.now();
    saveSync();
    setStatus('ok');
  } catch (e) {
    setStatus('error', e.message);
  }
}

export async function connect(token) {
  sync.token = token.trim();
  try {
    const user = await gh('/user');
    sync.user = user.login;
    let gistId = '';
    for (let page = 1; page <= 10 && !gistId; page++) {
      const list = await gh(`/gists?per_page=100&page=${page}`);
      if (!list.length) break;
      const hit = list.find((g) => g.files && g.files[FILE]);
      if (hit) gistId = hit.id;
    }
    if (gistId) {
      sync.gistId = gistId;
      saveSync();
      await pull();
      return { user: user.login, created: false };
    }
    const g = await gh('/gists', {
      method: 'POST',
      body: JSON.stringify({ description: 'PROJECT AIR – study data (private, do not edit by hand)', public: false, files: { [FILE]: { content: JSON.stringify(S) } } }),
    });
    sync.gistId = g.id;
    sync.last = Date.now();
    saveSync();
    setStatus('ok');
    return { user: user.login, created: true };
  } catch (e) {
    sync.token = '';
    sync.gistId = '';
    saveSync();
    setStatus('off');
    throw e;
  }
}

export function disconnect() {
  Object.assign(sync, { token: '', gistId: '', last: 0, user: '' });
  saveSync();
  setStatus('off');
}

/* ---------------------------------------------------------------- lookups */

const memo = (k, fn) => (k in cache ? cache[k] : (cache[k] = fn()));
export const subj = (id) => S.subjects.find((s) => s.id === id);
export const findChapter = (cid) => {
  for (const s of S.subjects) { const c = s.chapters.find((x) => x.id === cid); if (c) return { s, c }; }
  return null;
};
export const allChapters = () => S.subjects.flatMap((s) => s.chapters.map((c) => ({ s, c })));

/* ---------------------------------------------------------------- hours */

export function sessMin(x) {
  let a = toMin(x.start), b = toMin(x.end);
  if (isNaN(a) || isNaN(b)) return Math.max(0, +x.mins || 0);
  if (b < a) b += 1440;
  return Math.max(0, b - a - (+x.breakMin || 0));
}

export function idx() {
  return memo('idx', () => {
    const day = {}, daySub = {}, chap = {}, sub = {}, dayQ = {}, chapQ = {}, subQloose = {};
    for (const x of S.sessions) {
      const m = sessMin(x);
      day[x.date] = (day[x.date] || 0) + m;
      (daySub[x.date] || (daySub[x.date] = {}))[x.subjectId] = (daySub[x.date][x.subjectId] || 0) + m;
      if (x.chapterId) chap[x.chapterId] = (chap[x.chapterId] || 0) + m;
      sub[x.subjectId] = (sub[x.subjectId] || 0) + m;
      const q = +x.questions || 0;
      if (q) {
        dayQ[x.date] = (dayQ[x.date] || 0) + q;
        if (x.chapterId) chapQ[x.chapterId] = (chapQ[x.chapterId] || 0) + q;
        else subQloose[x.subjectId] = (subQloose[x.subjectId] || 0) + q;
      }
    }
    for (const t of S.taxLog) {
      const q = +t.attempted || 0;
      dayQ[t.date] = (dayQ[t.date] || 0) + q;
      if (t.chapterId) chapQ[t.chapterId] = (chapQ[t.chapterId] || 0) + q;
      else subQloose.tax = (subQloose.tax || 0) + q;
    }
    return { day, daySub, chap, sub, dayQ, chapQ, subQloose };
  });
}

export const dayMin = (d) => idx().day[d] || 0;
export const totalMin = () => memo('tot', () => sum(Object.values(idx().day)));
export const firstStudyDate = () => memo('first', () => Object.keys(idx().day).sort()[0] || null);
export function rangeMin(from, to) { let t = 0; for (let d = from; d <= to; d = addDays(d, 1)) t += dayMin(d); return t; }
export function rangeSub(from, to) {
  const out = {};
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const m = idx().daySub[d];
    if (m) for (const k in m) out[k] = (out[k] || 0) + m[k];
  }
  return out;
}
export const sessionsOn = (d) => S.sessions.filter((x) => x.date === d).sort((a, b) => (a.start || '').localeCompare(b.start || ''));

/* ---------------------------------------------------------------- syllabus */

const W = { ns: 0, learn: 0.4, rev: 0.75, done: 1 };
export const chapPct = (c) => W[c.status] || 0;
export const subjPctRaw = (s) => (s.chapters.length ? (sum(s.chapters, chapPct) / s.chapters.length) * 100 : 0);
export const subjPct = (s) => Math.round(subjPctRaw(s));
export const groupPct = (g) => { const ss = S.subjects.filter((s) => s.group === g); return ss.length ? Math.round(sum(ss, subjPctRaw) / ss.length) : 0; };
export const overallPct = () => (S.subjects.length ? Math.round(sum(S.subjects, subjPctRaw) / S.subjects.length) : 0);
export const chaptersDone = (s) => s.chapters.filter((c) => c.status === 'done').length;

export const LV = ['r1', 'r2', 'r3'];
export const revCount = (c) => LV.filter((l) => c.rev[l]).length;
export const subjRevPct = (s) => (s.chapters.length ? Math.round((sum(s.chapters, revCount) / (3 * s.chapters.length)) * 100) : 0);
export const groupRevPct = (g) => { const ch = S.subjects.filter((s) => s.group === g).flatMap((s) => s.chapters); return ch.length ? Math.round((sum(ch, revCount) / (3 * ch.length)) * 100) : 0; };
export const overallRevPct = () => { const ch = S.subjects.flatMap((s) => s.chapters); return ch.length ? Math.round((sum(ch, revCount) / (3 * ch.length)) * 100) : 0; };
export const levelPct = (lv, s = null) => { const ch = s ? s.chapters : S.subjects.flatMap((x) => x.chapters); return pct(ch.filter((c) => c.rev[lv]).length, ch.length); };

export function currentRevision(s) {
  const n = s.chapters.length || 1;
  for (let i = 0; i < 3; i++) {
    const done = s.chapters.filter((c) => c.rev[LV[i]]).length;
    if (done < s.chapters.length) return { level: i + 1, label: `Revision ${i + 1}`, short: `R${i + 1}`, pct: pct(done, n) };
  }
  const q = s.chapters.filter((c) => c.rev.q).length;
  if (q < s.chapters.length) return { level: 4, label: 'Quick revision', short: 'Quick', pct: pct(q, n) };
  return { level: 5, label: 'Exam ready', short: 'Ready', pct: 100 };
}

export const lastRevised = (c) => [c.rev.r1, c.rev.r2, c.rev.r3, c.rev.q].filter(Boolean).sort().pop() || '';
export const lastTouch = (c) => lastRevised(c) || c.completedOn || '';

const GAPS = { r1: 7, r2: 15, r3: 30 };
export function nextRevDue(c) {
  for (let i = 0; i < 3; i++) {
    const l = LV[i];
    if (!c.rev[l]) {
      const base = i === 0 ? c.completedOn : c.rev[LV[i - 1]];
      return base ? { level: l, date: addDays(base, GAPS[l]) } : null;
    }
  }
  if (!c.rev.q) return { level: 'q', date: addDays(examStart(), -21) };
  return null;
}

export const chapQ = (c) => (+c.qManual || 0) + (idx().chapQ[c.id] || 0);
export const subjQ = (s) => sum(s.chapters, chapQ) + (idx().subQloose[s.id] || 0);
export const subjPYQ = (s) => sum(s.chapters, (c) => c.pyqs);
export const totalQ = () => sum(S.subjects, subjQ);
export const totalPYQ = () => sum(S.subjects, subjPYQ);
export const dayQ = (d) => idx().dayQ[d] || 0;

/* ---------------------------------------------------------------- exam dates */

export const paperDate = (sid) => S.settings.papers[sid] || '';
export const examStart = () => Object.values(S.settings.papers).filter(Boolean).sort()[0] || '2027-01-18';
export const examEnd = () => Object.values(S.settings.papers).filter(Boolean).sort().pop() || examStart();
export const groupStart = (g) => S.subjects.filter((s) => s.group === g).map((s) => paperDate(s.id)).filter(Boolean).sort()[0] || examStart();
export const daysLeft = () => diffDays(today(), examStart());

/* ---------------------------------------------------------------- tests */

export const testPct = (t) => (t && t.marks !== null && t.marks !== '' && t.marks !== undefined && +t.max > 0 ? (+t.marks / +t.max) * 100 : null);
export const isDone = (t) => testPct(t) !== null;
export const getTest = (sid, slot) => S.tests.find((t) => t.subjectId === sid && t.slot === slot);
export const doneTests = (sid = null) => S.tests.filter((t) => isDone(t) && (!sid || t.subjectId === sid));
export function testStats(sid = null) {
  const list = doneTests(sid);
  const ps = list.map(testPct);
  return {
    count: list.length,
    avg: ps.length ? sum(ps) / ps.length : null,
    best: ps.length ? Math.max(...ps) : null,
    bestTest: list[ps.indexOf(Math.max(...ps))] || null,
    total: sid ? TEST_SLOTS.length : TEST_SLOTS.length * S.subjects.length,
  };
}
export function testsOrdered(sid) {
  return doneTests(sid).sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || TEST_SLOTS.indexOf(a.slot) - TEST_SLOTS.indexOf(b.slot));
}
export const upcomingTests = () => S.tests.filter((t) => !isDone(t) && t.date && t.date >= today()).sort((a, b) => a.date.localeCompare(b.date));

/* ---------------------------------------------------------------- consistency & streaks */

export function dayStatus(d) {
  const m = dayMin(d), t = S.targets.daily * 60;
  if (m <= 0) return 'none';
  if (m < t) return 'below';
  if (m >= t * 1.1) return 'exceeded';
  return 'achieved';
}
export const isProductive = (d) => dayMin(d) >= S.settings.productiveDayHours * 60;

export function consistency(from, to) {
  const end = to > today() ? today() : to;
  if (end < from) return { days: 0, productive: 0, studied: 0, pct: 0, hit: 0 };
  let days = 0, productive = 0, studied = 0, hit = 0;
  for (let d = from; d <= end; d = addDays(d, 1)) {
    days++;
    if (dayMin(d) > 0) studied++;
    if (isProductive(d)) productive++;
    if (dayMin(d) >= S.targets.daily * 60) hit++;
  }
  return { days, productive, studied, hit, pct: pct(productive, days) };
}
export const weekConsistency = (ws = weekStart(today())) => consistency(ws, addDays(ws, 6));
export const monthConsistency = (mk = monthKey(today())) => consistency(mk + '-01', `${mk}-${String(daysInMonth(mk)).padStart(2, '0')}`);

/** Streak counts study days; a single missed day is a "grace day" and does not break it — only 2 missed days in a row do. */
export function streaks() {
  return memo('streaks', () => {
    const thr = S.settings.streakMinHours * 60;
    const first = firstStudyDate();
    const t = today();
    const res = { current: 0, longest: 0, graceUsed: 0, studyDays: 0 };
    if (!first) return res;
    const ok = (d) => dayMin(d) >= thr;
    // longest, chronological
    let run = 0, miss = 0;
    for (let d = first; d <= t; d = addDays(d, 1)) {
      if (ok(d)) { run++; miss = 0; res.studyDays++; } else if (d !== t) { miss++; if (miss >= 2) run = 0; }
      res.longest = Math.max(res.longest, run);
    }
    // current, backwards (today never breaks the streak)
    let d = ok(t) ? t : addDays(t, -1);
    miss = 0;
    let grace = 0;
    while (d >= first) {
      if (ok(d)) { res.current++; if (miss === 1) grace++; miss = 0; } else { miss++; if (miss >= 2) break; }
      d = addDays(d, -1);
    }
    res.graceUsed = grace;
    return res;
  });
}

export const daysSinceStart = () => Math.max(1, diffDays(S.settings.startDate, today()) + 1);

/* ---------------------------------------------------------------- misc */

export function last30Consistency() { return consistency(addDays(today(), -29), today()); }

/** Composite preparation index used by PROJECT AIR. */
export function prepIndex() {
  const syl = overallPct();
  const rev = overallRevPct();
  const ts = testStats();
  const cons = last30Consistency().pct;
  const parts = [
    { key: 'Syllabus', value: syl, w: 0.35 },
    { key: 'Revision', value: rev, w: 0.25 },
    { key: 'Test average', value: ts.avg === null ? null : Math.round(ts.avg), w: 0.25 },
    { key: 'Consistency (30d)', value: cons, w: 0.15 },
  ];
  const used = parts.filter((p) => p.value !== null);
  const wsum = sum(used, (p) => p.w);
  const score = wsum ? Math.round(sum(used, (p) => p.value * p.w) / wsum) : 0;
  return { score, parts };
}

export const dateInRange = (d, from, to) => d && d >= from && d <= to;
export const isPastDate = (d) => d && parseYmd(d) < parseYmd(today());

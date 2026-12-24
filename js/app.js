// PROJECT AIR — router, navigation and global event wiring.
import { S, load, onChange, onSync, sync, pull, connect, daysLeft } from './store.js';
import { actions, ui, initTooltip, toast } from './ui.js';
import { ago } from './util.js';
import * as timer from './timer.js';
import { renderDashboard } from './views/dashboard.js';
import { renderHours } from './views/hours.js';
import { renderSubjects, renderSubject, renderRevision, renderTests } from './views/subjects.js';
import { renderTax } from './views/tax.js';
import { renderPlanner } from './views/planner.js';
import { renderWeakness, renderProgress, renderCountdown, renderAir, renderReview } from './views/analysis.js';
import { renderNotes } from './views/notes.js';
import { renderTargets, renderSettings } from './views/settings.js';
import { renderLogin } from './views/account.js';
import { account, onAccount, startCloud, needsLogin, cloudEnabled } from './cloud.js';

const NAV = [
  ['dashboard', 'Dashboard', '⌂'],
  ['air', 'PROJECT AIR', '✦'],
  ['hours', 'Study hours', '◷'],
  ['focus', 'Focus mode', '⏱'],
  ['planner', 'Daily planner', '☰'],
  ['subjects', 'Subjects', '❏'],
  ['tax', 'Tax lab', '₹'],
  ['tests', 'Test series', '✎'],
  ['revision', 'Revision', '↻'],
  ['weakness', 'Weakness', '◎'],
  ['progress', 'Consistency', '▦'],
  ['notes', 'Notes', '❝'],
  ['countdown', 'Countdown', '⌛'],
  ['review', 'Sunday review', '☼'],
  ['targets', 'Targets', '◉'],
  ['settings', 'Settings', '⚙'],
];
const BOTTOM = ['dashboard', 'hours', 'focus', 'planner'];

const ROUTES = {
  dashboard: renderDashboard, air: renderAir, hours: renderHours, focus: timer.renderFocus, zen: timer.renderZen,
  planner: renderPlanner, subjects: renderSubjects, subject: renderSubject, tax: renderTax, tests: renderTests,
  revision: renderRevision, weakness: renderWeakness, progress: renderProgress, notes: renderNotes, countdown: renderCountdown,
  review: renderReview, targets: renderTargets, settings: renderSettings, login: renderLogin,
};

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '') || 'dashboard';
  const [path, qs] = h.split('?');
  const [name, ...args] = path.split('/');
  return { name: ROUTES[name] ? name : 'dashboard', args, q: Object.fromEntries(new URLSearchParams(qs || '')) };
}

const main = document.getElementById('main');

function render() {
  let r = parseHash();
  if (needsLogin() && r.name !== 'login') r = { name: 'login', args: [], q: {} };
  if (cloudEnabled() && !account.ready && r.name !== 'zen') { main.innerHTML = '<p class="muted" style="padding:2rem">Opening your study space…</p>'; window.__airBooted = true; return; }
  document.body.classList.toggle('zen', r.name === 'zen');
  document.body.classList.toggle('login', r.name === 'login');
  try {
    main.innerHTML = ROUTES[r.name](r);
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="card"><h2>Something went wrong on this page</h2><p class="muted small">${String(e.message || e)}</p><p><a href="#/dashboard">Back to dashboard</a></p></div>`;
  }
  const navName = r.name === 'subject' ? 'subjects' : r.name === 'zen' ? 'focus' : r.name;
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === navName));
  const item = NAV.find((n) => n[0] === navName);
  document.getElementById('page-title').textContent = item ? item[1] : 'PROJECT AIR';
  document.title = item && item[0] !== 'dashboard' ? `${item[1]} · PROJECT AIR` : 'PROJECT AIR';
  updateTimerBits();
  window.__airBooted = true;
}

function rerender() {
  const y = window.scrollY;
  const active = document.activeElement;
  const aid = active && active.id;
  const sel = aid && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null;
  render();
  window.scrollTo(0, y);
  if (aid) {
    const el = document.getElementById(aid);
    if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(...sel); } catch { /* ignore */ } }
  }
}
ui.rerender = rerender;

function buildNav() {
  document.getElementById('nav').innerHTML = NAV.map(([k, l, i]) => `<a href="#/${k}" data-nav="${k}" class="${k === 'air' ? 'nav-air' : ''}"><span class="ni">${i}</span>${l}</a>`).join('');
  document.getElementById('bottombar').innerHTML = BOTTOM.map((k) => { const n = NAV.find((x) => x[0] === k); return `<a href="#/${k}" data-nav="${k}"><span class="ni">${n[2]}</span><span>${n[1].split(' ')[0]}</span></a>`; }).join('')
    + '<button data-act="openMenu"><span class="ni">≡</span><span>More</span></button>';
}

/* ---------------------------------------------------------------- timer display */

function updateTimerBits() {
  const pill = document.getElementById('timer-pill');
  if (timer.isActive()) {
    pill.hidden = false;
    pill.className = `timer-pill phase-${timer.T.phase} ${timer.T.running ? '' : 'paused'}`;
    pill.innerHTML = `<span>${timer.phaseLabel()}</span><b>${timer.clock(timer.remaining())}</b>`;
  } else pill.hidden = true;
  if (!timer.isActive()) return;
  const txt = timer.clock(timer.remaining());
  document.querySelectorAll('[data-timer-clock]').forEach((el) => { el.textContent = txt; });
  const ring = document.querySelector('[data-timer-ring]');
  if (ring) ring.style.setProperty('--p', Math.min(100, (timer.elapsed() / (timer.T.durMin * 60000)) * 100));
  if (timer.T.running) document.title = `${txt} · ${timer.phaseLabel()} · PROJECT AIR`;
}

setInterval(() => {
  if (timer.tick()) rerender();
  else updateTimerBits();
}, 1000);
window.addEventListener('timer-change', () => rerender());

/* ---------------------------------------------------------------- sync indicator */

function updateSync() {
  const el = document.getElementById('sync-ind');
  if (cloudEnabled() && !account.user && account.ready) { el.className = 'sync-ind local'; el.innerHTML = '<i></i><span>Not signed in</span>'; el.href = '#/login'; el.title = 'Sign in to save your data to your account'; return; }
  el.href = '#/settings';
  const map = { off: ['local', 'Saved on this device'], idle: ['ok', 'Cloud sync on'], pending: ['pending', 'Saving…'], syncing: ['pending', 'Syncing…'], ok: ['ok', account.user ? 'Saved to account' : 'Synced'], error: ['error', 'Sync error'] };
  const [cls, txt] = map[sync.status] || ['local', ''];
  el.className = `sync-ind ${cls}`;
  el.innerHTML = `<i></i><span>${txt}</span>`;
  el.title = sync.status === 'error' ? sync.error : sync.last ? `Last synced ${ago(sync.last)}` : 'Data saves automatically';
}

/* ---------------------------------------------------------------- global events */

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) {
    if (e.target.closest('#sidebar a')) document.body.classList.remove('menu-open');
    return;
  }
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-chg]');
  if (el && actions[el.dataset.chg]) actions[el.dataset.chg](el, e);
});
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-inp]');
  if (el && actions[el.dataset.inp]) actions[el.dataset.inp](el, e);
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-submit]');
  if (!form) return;
  e.preventDefault();
  const fn = actions[form.dataset.submit];
  if (fn) fn(form, e);
});
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d.tagName === 'DETAILS' && d.dataset.key) d.open ? ui.open.add(d.dataset.key) : ui.open.delete(d.dataset.key);
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) {
    if (location.hash.startsWith('#/notes')) { e.preventDefault(); document.getElementById('note-search')?.focus(); }
  }
});

actions.openMenu = () => document.body.classList.toggle('menu-open');
actions.closeMenu = () => document.body.classList.remove('menu-open');

/* ---------------------------------------------------------------- boot */

load();
buildNav();
initTooltip();
onChange(() => { if (!document.querySelector('.modal-bg')) rerender(); else pendingRender = true; });
let pendingRender = false;
new MutationObserver(() => { if (pendingRender && !document.querySelector('.modal-bg')) { pendingRender = false; rerender(); } }).observe(document.getElementById('modal-root'), { childList: true });
onSync(updateSync);
updateSync();
onAccount(() => { updateSync(); if (!document.querySelector('.modal-bg')) rerender(); if (account.user && location.hash.startsWith('#/login')) location.hash = '#/dashboard'; });
startCloud();
window.addEventListener('hashchange', () => { document.body.classList.remove('menu-open'); render(); window.scrollTo(0, 0); });

// one-time device setup link: #/settings?connect=TOKEN
(async () => {
  const r = parseHash();
  if (r.q.connect) {
    const tok = r.q.connect;
    history.replaceState(null, '', '#/settings');
    render();
    try { const res = await connect(tok); toast(`Connected as ${res.user} · your data is loaded`); } catch (e) { toast('Could not connect: ' + e.message); }
    rerender();
    return;
  }
  render();
  await pull();
})();

let lastPull = 0;
const maybePull = () => { if (Date.now() - lastPull < 15000) return; lastPull = Date.now(); pull(); };
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (timer.tick()) rerender(); maybePull(); }
});
window.addEventListener('focus', maybePull);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

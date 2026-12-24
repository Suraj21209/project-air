// Sign-in screen and the account card in Settings.
import { sync } from '../store.js';
import { esc, ago } from '../util.js';
import { actions, ui, card, toast } from '../ui.js';
import { account, cloudEnabled, signInGoogle, signInEmail, resetPassword, signOutNow, setGuest } from '../cloud.js';

let mode = 'signin';
let busy = false;

const GOOGLE_SVG = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

actions.loginMode = (el) => { mode = el.dataset.v; ui.rerender(); };
actions.loginGoogle = async () => {
  if (busy) return;
  busy = true; ui.rerender();
  try { await signInGoogle(); } catch (e) { toast(e.message); }
  busy = false; ui.rerender();
};
actions.loginEmail = async (form) => {
  const email = form.querySelector('[name=email]').value.trim();
  const pass = form.querySelector('[name=password]').value;
  if (!email || !pass) return toast('Enter email and password');
  if (mode === 'create' && pass !== form.querySelector('[name=password2]').value) return toast('Passwords do not match');
  busy = true; ui.rerender();
  try { await signInEmail(email, pass, mode === 'create'); } catch (e) { toast(e.message); }
  busy = false; ui.rerender();
};
actions.loginReset = async () => {
  const email = (document.querySelector('form[data-submit=loginEmail] [name=email]') || {}).value || prompt('Your email address:');
  if (!email) return toast('Type your email first');
  try { await resetPassword(email.trim()); toast('Password reset email sent — check your inbox / spam'); } catch (e) { toast(e.message); }
};
actions.loginGuest = () => { setGuest(true); location.hash = '#/dashboard'; ui.rerender(); };
actions.goLogin = () => { setGuest(false); location.hash = '#/login'; ui.rerender(); };
actions.logout = async () => {
  const wipe = confirm('Sign out?\n\nYour data is safe in your account. OK will also remove it from this device (recommended on a shared or friend\'s device).');
  await signOutNow(wipe);
  toast('Signed out');
  location.hash = '#/login';
  ui.rerender();
};

export function renderLogin() {
  if (!cloudEnabled()) return `<div class="login-wrap"><div class="card login-card"><h1>Accounts are not set up yet</h1><p class="muted">Your data is saved on this device. <a href="#/dashboard">Continue →</a></p></div></div>`;
  if (account.user) return `<div class="login-wrap"><div class="card login-card"><h1>You're signed in</h1><p>${esc(account.user.email || account.user.name || '')}</p><a class="btn primary" href="#/dashboard">Go to dashboard →</a></div></div>`;
  const create = mode === 'create';
  return `<div class="login-wrap">
    <div class="card login-card">
      <div class="login-brand"><span class="brand-mark">✦</span><div><b>PROJECT AIR</b><small>Your private CS Executive study space</small></div></div>
      <h1>${create ? 'Create your account' : 'Sign in'}</h1>
      <p class="muted small">Sign in so your progress is saved to your account — safe even if you clear your browser, and available on your phone and laptop.</p>
      ${!account.ready ? '<p class="muted">Connecting…</p>' : ''}
      <button class="btn google" data-act="loginGoogle" ${busy ? 'disabled' : ''}>${GOOGLE_SVG}<span>Continue with Google</span></button>
      <div class="or"><span>or use email</span></div>
      <form class="form" data-submit="loginEmail">
        <label>Email<input type="email" name="email" autocomplete="email" required></label>
        <label>Password<input type="password" name="password" autocomplete="${create ? 'new-password' : 'current-password'}" minlength="6" required></label>
        ${create ? '<label>Confirm password<input type="password" name="password2" autocomplete="new-password" minlength="6" required></label>' : ''}
        <button class="btn primary" ${busy ? 'disabled' : ''}>${busy ? 'Please wait…' : create ? 'Create account' : 'Sign in'}</button>
      </form>
      <div class="login-links small">
        ${create ? '<span>Have an account? <a href="#" data-act="loginMode" data-v="signin">Sign in</a></span>' : '<span>New here? <a href="#" data-act="loginMode" data-v="create">Create an account</a></span><a href="#" data-act="loginReset">Forgot password?</a>'}
      </div>
      ${account.error ? `<p class="small warn-text">${esc(account.error)}</p>` : ''}
      <button class="btn ghost sm guest" data-act="loginGuest">Continue without an account (saved on this device only)</button>
    </div>
  </div>`;
}

export function accountCard() {
  if (!cloudEnabled()) return '';
  if (!account.user) {
    return card('Account', `<p class="small"><b>Not signed in.</b> Your data is only on this device and is lost if you clear site data.</p>
      <div class="row-actions"><button class="btn primary" data-act="goLogin">Sign in / Create account</button></div>`);
  }
  const u = account.user;
  return card('Account', `<div class="acct">
      ${u.photo ? `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer">` : `<span class="acct-i">${esc((u.name || u.email || '?')[0].toUpperCase())}</span>`}
      <div class="ri-main"><b>${esc(u.name || u.email)}</b><div class="muted small">${esc(u.email || '')}</div>
      <div class="small ${sync.status === 'error' ? 'warn-text' : 'muted'}">${sync.status === 'error' ? esc(sync.error) : sync.status === 'ok' ? 'All changes saved to your account ✓' : 'Saving…'}</div></div>
      <button class="btn ghost" data-act="logout">Sign out</button>
    </div>
    <p class="muted small">Your data is stored in your account and loads on any device where you sign in. Clearing history, cache or site data on a device cannot delete it.</p>`);
}

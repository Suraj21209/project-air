// Account sign-in (Google or email) with Firebase Auth; each user's data lives in Firestore at users/{uid}.
// Local storage stays as an instant offline copy; the account copy is the safe, permanent one.
import { firebaseConfig } from './firebase-config.js';
import { S, applyRemote, resetLocal, registerCloud, setStatus } from './store.js';

const V = '10.12.2';
const OWNER_KEY = 'projectair:owner:v1';
const GUEST_KEY = 'projectair:guest:v1';

export const account = { user: null, ready: false, error: '' };
const listeners = new Set();
export const onAccount = (f) => listeners.add(f);
const emit = () => listeners.forEach((f) => f());

export const cloudEnabled = () => !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId);
export const isGuest = () => localStorage.getItem(GUEST_KEY) === '1';
export const setGuest = (v) => (v ? localStorage.setItem(GUEST_KEY, '1') : localStorage.removeItem(GUEST_KEY));
export const needsLogin = () => cloudEnabled() && account.ready && !account.user && !isGuest();

let fb = null;
async function init() {
  if (fb) return fb;
  const base = `https://www.gstatic.com/firebasejs/${V}`;
  const [appM, A, F] = await Promise.all([import(`${base}/firebase-app.js`), import(`${base}/firebase-auth.js`), import(`${base}/firebase-firestore.js`)]);
  const app = appM.initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  fb = { auth, db, A, F };
  return fb;
}

let unsub = null, pushTimer = null, ref = null, lastPushed = 0;

async function pushNow() {
  if (!fb || !ref || !account.user) return;
  clearTimeout(pushTimer);
  const json = JSON.stringify(S);
  if (json.length > 950000) { setStatus('error', 'Data is close to the 1 MB cloud limit — export a backup and delete old notes/sessions.'); return; }
  setStatus('syncing');
  try {
    lastPushed = S.updatedAt;
    await fb.F.setDoc(ref, { data: json, updatedAt: S.updatedAt || Date.now(), email: account.user.email || '', savedAt: fb.F.serverTimestamp() });
    setStatus('ok');
  } catch (e) {
    setStatus('error', friendly(e));
  }
}
function schedulePush() {
  if (!account.user) return;
  clearTimeout(pushTimer);
  setStatus('pending');
  pushTimer = setTimeout(pushNow, 1500);
}

async function attach(u) {
  const { db, F } = fb;
  ref = F.doc(db, 'users', u.uid);
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== u.uid) resetLocal(); // this device's data belonged to a different account
  setStatus('syncing');
  try {
    const snap = await F.getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      const remote = JSON.parse(d.data);
      const localHasData = (S.updatedAt || 0) > 0;
      if (!owner && localHasData && (S.updatedAt || 0) > (d.updatedAt || 0)) {
        // first sign-in on a device that already has newer data of its own
        if (confirm('Your account already has saved study data.\n\nOK = load the data from your account (recommended)\nCancel = replace the account data with what is on this device')) applyRemote(remote);
        else await pushNow();
      } else if ((d.updatedAt || 0) >= (S.updatedAt || 0)) applyRemote(remote);
      else await pushNow();
    } else {
      await pushNow(); // new account: upload whatever is on this device
    }
    localStorage.setItem(OWNER_KEY, u.uid);
    setGuest(false);
    registerCloud({ push: schedulePush });
    unsub = F.onSnapshot(ref, (s) => {
      if (!s.exists() || s.metadata.hasPendingWrites) return;
      const d = s.data();
      if ((d.updatedAt || 0) > (S.updatedAt || 0) && d.updatedAt !== lastPushed) applyRemote(JSON.parse(d.data));
    }, (e) => setStatus('error', friendly(e)));
    setStatus('ok');
  } catch (e) {
    setStatus('error', friendly(e));
  }
}
function detach() {
  if (unsub) unsub();
  unsub = null; ref = null;
  registerCloud(null);
}

export async function startCloud() {
  if (!cloudEnabled()) { account.ready = true; emit(); return; }
  const timeout = setTimeout(() => { if (!account.ready) { account.ready = true; account.error = 'Could not reach the sign-in service. Working offline on this device.'; emit(); } }, 9000);
  try {
    const { auth, A } = await init();
    try { await A.getRedirectResult(auth); } catch (e) { account.error = friendly(e); }
    A.onAuthStateChanged(auth, async (u) => {
      clearTimeout(timeout);
      account.user = u ? { uid: u.uid, email: u.email, name: u.displayName, photo: u.photoURL } : null;
      account.ready = true;
      if (u) await attach(u); else { detach(); setStatus('off'); }
      emit();
    });
  } catch (e) {
    clearTimeout(timeout);
    account.ready = true;
    account.error = 'Could not load the sign-in service: ' + (e.message || e);
    emit();
  }
}

export async function signInGoogle() {
  const { auth, A } = await init();
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await A.signInWithPopup(auth, provider);
  } catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) return A.signInWithRedirect(auth, provider);
    throw new Error(friendly(e));
  }
}
export async function signInEmail(email, pass, create) {
  const { auth, A } = await init();
  try {
    if (create) await A.createUserWithEmailAndPassword(auth, email, pass);
    else await A.signInWithEmailAndPassword(auth, email, pass);
  } catch (e) { throw new Error(friendly(e)); }
}
export async function resetPassword(email) {
  const { auth, A } = await init();
  try { await A.sendPasswordResetEmail(auth, email); } catch (e) { throw new Error(friendly(e)); }
}
export async function signOutNow(wipe = true) {
  if (!fb) return;
  await pushNow();
  detach();
  await fb.A.signOut(fb.auth);
  localStorage.removeItem(OWNER_KEY);
  if (wipe) resetLocal();
}

function friendly(e) {
  const c = (e && e.code) || '';
  const map = {
    'auth/invalid-email': 'That email address looks wrong.',
    'auth/user-not-found': 'No account with this email — choose “Create account”.',
    'auth/wrong-password': 'Wrong password. Try again or reset it.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/invalid-login-credentials': 'Email or password is incorrect.',
    'auth/email-already-in-use': 'An account with this email exists — sign in instead.',
    'auth/weak-password': 'Use a password of at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/network-request-failed': 'No internet connection (or the network blocks Google sign-in).',
    'auth/popup-closed-by-user': 'Sign-in window was closed.',
    'auth/unauthorized-domain': 'This website address is not yet allowed in Firebase (Authentication → Settings → Authorized domains).',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase (Authentication → Sign-in method).',
    'permission-denied': 'Cloud database refused access — check the Firestore security rules.',
    'unavailable': 'Cloud is unreachable right now — your changes are kept on this device.',
  };
  return map[c] || (e && e.message) || String(e);
}

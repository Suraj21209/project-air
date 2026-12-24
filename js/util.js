// Small date / format helpers. All dates are local 'YYYY-MM-DD' strings.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
export const pad = (n) => String(n).padStart(2, '0');

export const ymd = (d) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
export const today = () => ymd(new Date());
export const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffDays = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000); // b − a
export const weekStart = (s) => { const d = parseYmd(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
export const monthKey = (s) => String(s).slice(0, 7);
export const daysInMonth = (key) => new Date(+key.slice(0, 4), +key.slice(5, 7), 0).getDate();
export const addMonths = (key, n) => { const d = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
export const isSunday = (s) => parseYmd(s).getDay() === 0;

export const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const fmtDate = (s, withDow = true) => {
  if (!s) return '—';
  const d = parseYmd(s);
  return `${withDow ? DOW[(d.getDay() + 6) % 7] + ', ' : ''}${d.getDate()} ${MON[d.getMonth()]}`;
};
export const fmtDateY = (s) => { if (!s) return '—'; const d = parseYmd(s); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
export const fmtMonth = (key) => `${MONTH_FULL[+key.slice(5, 7) - 1]} ${key.slice(0, 4)}`;
export const fmtMonthShort = (key) => `${MON[+key.slice(5, 7) - 1]}`;

export const toMin = (hm) => { if (!hm || !/^\d{1,2}:\d{2}/.test(hm)) return NaN; const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const fromMin = (m) => `${pad(Math.floor((m % 1440) / 60))}:${pad(Math.round(m % 60))}`;
export const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const fmt12 = (hm) => { const m = toMin(hm); if (isNaN(m)) return '—'; const h = Math.floor(m / 60) % 24; return `${((h + 11) % 12) + 1}:${pad(m % 60)} ${h < 12 ? 'am' : 'pm'}`; };

export const hrs = (min, d = 1) => (min / 60).toFixed(d).replace(/\.0+$/, '');
export const fmtHM = (min) => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return h ? `${h}h${m ? ' ' + m + 'm' : ''}` : `${m}m`; };
export const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : 0);
export const pctRaw = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (+f(x) || 0), 0);
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const ago = (ms) => {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

// Lightweight HTML/SVG charts. Hover/tap any mark for a tooltip (data-tip).
import { esc } from './util.js';

function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/**
 * Vertical bars. items: [{label, value, tip, cls}] ; target draws a dashed line.
 * cls 'hit' / 'miss' colour bars by target status.
 */
export function bars({ items, target = 0, height = 180, unit = 'h', fmt = (v) => (Math.round(v * 10) / 10).toString(), labelEvery = 1, legend = true, max = null }) {
  const peak = Math.max(target, ...items.map((i) => i.value), 0);
  const step = niceStep((peak || 1) / 3);
  let top = Math.max(step * Math.ceil((peak * 1.08) / step), step);
  if (max) top = max;
  const ticks = [];
  const tstep = max ? niceStep(max / 4) : step;
  for (let v = tstep; v <= top + 1e-9; v += tstep) ticks.push(v);
  const hasStatus = items.some((i) => i.cls === 'hit' || i.cls === 'miss');
  return `<div class="cb" style="--h:${height}px">
    <div class="cb-plot">
      ${ticks.map((v) => `<div class="cb-grid" style="bottom:${(v / top) * 100}%"><span>${fmt(v)}</span></div>`).join('')}
      ${target ? `<div class="cb-target" style="bottom:${(target / top) * 100}%"><span>Target ${fmt(target)}${unit}</span></div>` : ''}
      <div class="cb-cols">${items.map((i) => `<div class="cb-col" data-tip="${esc(i.tip || `${i.label}: ${fmt(i.value)}${unit}`)}"><div class="cb-bar ${i.cls || ''}" style="height:${top ? (i.value / top) * 100 : 0}%"></div></div>`).join('')}</div>
    </div>
    <div class="cb-labels">${items.map((i, k) => `<span>${k % labelEvery === 0 ? esc(i.label) : ''}</span>`).join('')}</div>
    ${legend && hasStatus ? `<div class="legend"><span><i class="sw hit"></i>Target met</span><span><i class="sw miss"></i>Below target</span>${target ? '<span><i class="sw dash"></i>Target</span>' : ''}</div>` : ''}
  </div>`;
}

/** Horizontal bars: items [{label, value, color, right, tip}] */
export function hbars(items, { max = null, empty = 'No data yet' } = {}) {
  if (!items.length || items.every((i) => !i.value)) return `<p class="muted small">${empty}</p>`;
  const m = max ?? Math.max(...items.map((i) => i.value), 1);
  return `<div class="hb">${items.map((i) => `<div class="hb-row" data-tip="${esc(i.tip || `${i.label}: ${i.right ?? i.value}`)}">
      <span class="hb-label">${i.color ? `<i class="dot" style="background:${i.color}"></i>` : ''}${esc(i.label)}</span>
      <span class="hb-track"><span class="hb-fill" style="width:${Math.max(0, Math.min(100, (i.value / m) * 100))}%;${i.color ? `background:${i.color}` : ''}"></span></span>
      <span class="hb-val">${esc(i.right ?? i.value)}</span>
    </div>`).join('')}</div>`;
}

/** Line chart. series: [{name, color, values:[number|null]}], labels: [...] */
export function lineChart({ series, labels, yMax = 100, height = 170, unit = '%', legend = true }) {
  const n = labels.length;
  const x = (i) => (n <= 1 ? 50 : 4 + (i / (n - 1)) * 92);
  const y = (v) => 100 - (Math.max(0, Math.min(yMax, v)) / yMax) * 100;
  const segs = (vals) => {
    const out = []; let cur = [];
    vals.forEach((v, i) => { if (v === null || v === undefined) { if (cur.length) out.push(cur); cur = []; } else cur.push(`${x(i)},${y(v)}`); });
    if (cur.length) out.push(cur);
    return out;
  };
  const grid = [25, 50, 75, 100].map((g) => `<div class="lc-grid" style="top:${100 - g}%"><span>${Math.round((g / 100) * yMax)}${unit}</span></div>`).join('');
  return `<div class="lc" style="--h:${height}px">
    <div class="lc-plot">
      ${grid}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${series.map((s) => segs(s.values).map((pts) => `<polyline points="${pts.join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`).join('')).join('')}
      </svg>
      ${series.map((s) => s.values.map((v, i) => (v === null || v === undefined ? '' : `<span class="lc-dot" style="left:${x(i)}%;top:${y(v)}%;background:${s.color}" data-tip="${esc(`${s.name} · ${labels[i]}: ${Math.round(v)}${unit}`)}"></span>`)).join('')).join('')}
    </div>
    <div class="lc-labels">${labels.map((l, i) => `<span style="left:${x(i)}%">${esc(l)}</span>`).join('')}</div>
    ${legend && series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i class="sw" style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : ''}
  </div>`;
}

/** Progress ring */
export function ring(p, { size = 76, stroke = 8, color = 'var(--sage-d)', label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, p || 0));
  return `<div class="ring" style="width:${size}px;height:${size}px" data-tip="${esc(label ? `${label}: ${Math.round(v)}%` : `${Math.round(v)}%`)}">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
        stroke-dasharray="${(v / 100) * c} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    </svg>
    <div class="ring-txt"><b>${Math.round(v)}%</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
  </div>`;
}

export function pbar(p, { cls = '', tip = '' } = {}) {
  const v = Math.max(0, Math.min(100, p || 0));
  return `<div class="pbar ${cls}" ${tip ? `data-tip="${esc(tip)}"` : ''}><span style="width:${v}%"></span></div>`;
}

/** Tiny sparkline for a list of values 0..yMax */
export function spark(values, { color = 'var(--sage-d)', yMax = 100, w = 110, h = 30 } = {}) {
  if (!values.length) return '';
  const n = values.length;
  const pts = values.map((v, i) => `${n === 1 ? w / 2 : 3 + (i / (n - 1)) * (w - 6)},${h - 3 - (Math.min(yMax, v) / yMax) * (h - 6)}`);
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${pts.map((p) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="2.5" fill="${color}"/>`).join('')}</svg>`;
}

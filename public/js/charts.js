// Small SVG charts. Colours validated (income #2E7D55 / expenses #D08A57; CVD ΔE ≥ 10).
// Expense colour is < 3:1 on white, so every chart ships with a legend, tooltips and a table view.
import { esc, taka } from './core.js';

const COLORS = { income: 'var(--chart-income)', expenses: 'var(--chart-expense)' };
const kfmt = (n) => (n >= 100000 ? `৳${(n / 100000).toFixed(n % 100000 ? 1 : 0)}L` : n >= 1000 ? `৳${Math.round(n / 1000)}k` : `৳${n}`);
function niceMax(v) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v)); const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
const barPath = (x, y, w, h, r = 4) => {
  if (h <= 0) return '';
  r = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

let tip;
function showTip(e, html) {
  if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; tip.setAttribute('role', 'tooltip'); document.body.append(tip); }
  tip.innerHTML = html; tip.hidden = false;
  const r = (e.currentTarget || e.target).getBoundingClientRect();
  const x = e.clientX ?? r.left + r.width / 2; const y = e.clientY ?? r.top;
  tip.style.left = Math.min(window.innerWidth - tip.offsetWidth - 8, x + 12) + 'px';
  tip.style.top = Math.max(8, y - tip.offsetHeight - 12) + 'px';
}
const hideTip = () => { if (tip) tip.hidden = true; };

/** Grouped bar chart: series = [{ label, income, expenses }] */
export function incomeExpenseChart(series, { id = 'chart' } = {}) {
  const W = 640, H = 250, L = 52, R = 8, T = 12, B = 30;
  const max = niceMax(Math.max(...series.flatMap((s) => [s.income, s.expenses]), 0));
  const iw = W - L - R, ih = H - T - B, gw = iw / series.length, bw = Math.min(22, gw / 3.2);
  const y = (v) => T + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const total = series.reduce((s, d) => s + d.income + d.expenses, 0);
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Recorded rent income and expenses by month">
    ${ticks.map((t) => `<g><line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="var(--stone-200)" ${t ? 'stroke-dasharray="2 3"' : ''}/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="var(--stone-500)" font-family="Inter">${kfmt(t)}</text></g>`).join('')}
    ${series.map((s, i) => {
      const cx = L + gw * i + gw / 2;
      return `<g>
        <path class="bar" d="${barPath(cx - bw - 1, y(s.income), bw, T + ih - y(s.income))}" fill="${COLORS.income}"/>
        <path class="bar" d="${barPath(cx + 1, y(s.expenses), bw, T + ih - y(s.expenses))}" fill="${COLORS.expenses}"/>
        <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="11.5" fill="var(--ink-600)" font-family="Inter">${esc(s.label)}</text>
        <rect class="hit" data-i="${i}" x="${L + gw * i}" y="${T}" width="${gw}" height="${ih}" fill="transparent" tabindex="0" aria-label="${esc(s.label)}: income ${taka(s.income)}, expenses ${taka(s.expenses)}"/>
      </g>`;
    }).join('')}
  </svg>`;
  const table = `<table class="data" style="margin-top:8px"><thead><tr><th>Month</th><th class="num">Rent received</th><th class="num">Expenses</th><th class="num">Net</th></tr></thead><tbody>
    ${series.map((s) => `<tr><td>${esc(s.label)}</td><td class="num">${taka(s.income)}</td><td class="num">${taka(s.expenses)}</td><td class="num">${taka(s.income - s.expenses)}</td></tr>`).join('')}</tbody></table>`;
  const html = `<div class="chart-wrap" id="${id}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:6px">
      <div class="legend"><span><i style="background:${COLORS.income}"></i>Rent received</span><span><i style="background:${COLORS.expenses}"></i>Expenses</span></div>
      <button type="button" class="btn btn-text small" data-toggle-table aria-pressed="false">View as table</button></div>
    ${total ? `<div data-view="chart">${svg}</div>` : '<div data-view="chart" class="empty"><p>No income or expenses recorded in this period yet.</p></div>'}
    <div data-view="table" hidden>${table}</div></div>`;
  const wire = (root) => {
    const el = root.querySelector('#' + id); if (!el) return;
    const btn = el.querySelector('[data-toggle-table]');
    btn.onclick = () => {
      const tbl = el.querySelector('[data-view=table]'); const show = tbl.hidden;
      tbl.hidden = !show; el.querySelector('[data-view=chart]').hidden = show;
      btn.textContent = show ? 'View as chart' : 'View as table'; btn.setAttribute('aria-pressed', show);
    };
    el.querySelectorAll('.hit').forEach((h) => {
      const s = series[Number(h.dataset.i)];
      const html = `<b>${esc(s.label)}</b>Rent received ${taka(s.income)}<br>Expenses ${taka(s.expenses)}<br>Net ${taka(s.income - s.expenses)}`;
      const on = (e) => { h.parentNode.querySelectorAll('.bar').forEach((b) => (b.style.opacity = 1)); el.querySelectorAll('.hit').forEach((o) => { if (o !== h) o.parentNode.querySelectorAll('.bar').forEach((b) => (b.style.opacity = 0.45)); }); showTip(e, html); };
      const off = () => { el.querySelectorAll('.bar').forEach((b) => (b.style.opacity = 1)); hideTip(); };
      h.addEventListener('mousemove', on); h.addEventListener('focus', on); h.addEventListener('mouseleave', off); h.addEventListener('blur', off);
    });
  };
  return { html, wire };
}

/** Segmented status bar for rent collection: parts = [{ key, label, value, color }] */
export function statusBar(parts) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return `<div class="statusbar" role="img" aria-label="${esc(parts.map((p) => `${p.label}: ${p.value}`).join(', '))}">${parts.filter((p) => p.value).map((p) => `<span style="width:${(p.value / total) * 100}%;background:${p.color}" title="${esc(p.label)}: ${p.value}"></span>`).join('')}</div>
    <div class="legend">${parts.map((p) => `<span><i style="background:${p.color}"></i>${esc(p.label)} <b class="num">${p.value}</b></span>`).join('')}</div>`;
}

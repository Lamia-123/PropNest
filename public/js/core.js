// Core utilities: API client, state, formatting, icons, UI primitives, router.
export const state = { user: null, unread: 0, meta: null };

// ---------- API ----------
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method, credentials: 'same-origin',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status}).`);
    err.status = res.status;
    if (res.status === 401 && state.user) { state.user = null; }
    throw err;
  }
  return data;
}
export const qs = (obj) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) [].concat(v).forEach((x) => { if (x !== '' && x != null) p.append(k, x); });
  const s = p.toString(); return s ? `?${s}` : '';
};

// ---------- formatting ----------
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const taka = (n) => (n == null ? '—' : '৳' + Number(n).toLocaleString('en-IN'));
export function takaShort(n) {
  if (n >= 10000000) return `৳${(n / 10000000).toFixed(n % 10000000 ? 2 : 0).replace(/\.?0+$/, '')} crore`;
  if (n >= 100000) return `৳${(n / 100000).toFixed(n % 100000 ? 1 : 0).replace(/\.0$/, '')} lakh`;
  return taka(n);
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtDate(d, { year = true } = {}) {
  if (!d) return '—';
  const [y, m, day] = d.slice(0, 10).split('-').map(Number);
  return `${day} ${MON[m - 1]}${year ? ' ' + y : ''}`;
}
export function relTime(sqlDate) {
  if (!sqlDate) return '';
  const t = new Date(sqlDate.replace(' ', 'T') + (sqlDate.includes('Z') ? '' : 'Z'));
  const s = (Date.now() - t.getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return fmtDate(sqlDate.slice(0, 10));
}
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
export const label = (s) => cap(String(s || '').replace(/_/g, ' '));
export const initials = (name) => (name || '?').replace(/^Adv\.\s*/, '').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const ROLE_LABEL = { tenant: 'Tenant', landlord: 'Landlord', buyer: 'Buyer', seller: 'Seller', agent: 'Agent', developer: 'Developer', lawyer: 'Lawyer', admin: 'Administrator' };

// ---------- icons (single stroke family) ----------
const P = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>',
  building: '<path d="M5 20V5l7-2v17M12 8h7v12"/><path d="M8 8h1M8 11h1M8 14h1M15 11h1M15 14h1M3 20h18"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l2 2M14 9l2 2"/>',
  scale: '<path d="M12 4v16M7 20h10M5 8h14M5 8l-3 6a3 3 0 0 0 6 0zM19 8l-3 6a3 3 0 0 0 6 0z"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  bed: '<path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="11" r="1.5"/>',
  bath: '<path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"/>',
  ruler: '<path d="M4 16 16 4l4 4L8 20zM8 12l2 2M11 9l2 2M14 6l2 2"/>',
  pin: '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>', chevronLeft: '<path d="m15 6-6 6 6 6"/>', chevronDown: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>', users: '<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 19a6 6 0 0 0-2.5-4.9"/>',
  logout: '<path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12 4.5 4.5L19 7"/>',
  alert: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
  file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>', upload: '<path d="M12 16V5M7 10l5-5 5 5M5 19h14"/>', download: '<path d="M12 5v11M7 11l5 5 5-5M5 19h14"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2z"/>',
  wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9H4z"/><path d="M4 7l11-3v3M16 13h2"/>', chart: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V9M16 16v-6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  message: '<path d="M4 5h16v11H9l-5 4z"/>', calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8 1c0 1.7-2.3 2-2.3 3.5M12 17h.01"/>',
  spark: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.5"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>', receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', layers: '<path d="m12 4 9 5-9 5-9-5z"/><path d="m3 14 9 5 9-5"/>', shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>', share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
  dot: '<circle cx="12" cy="12" r="3"/>', expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
};
export const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[name] || P.dot}</svg>`;
export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#244C3B"/><path d="M8 24V13.5L16 8l8 5.5V24" fill="none" stroke="#FAF9F6" stroke-width="2.2" stroke-linejoin="round"/><path d="M13 24v-6h6v6" fill="none" stroke="#E2B48E" stroke-width="2.2" stroke-linejoin="round"/></svg>`;

// ---------- images ----------
const PH_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#F2F0EA"/><g fill="none" stroke="#D3D0C5" stroke-width="2"><path d="M120 230V120l80-50 80 50v110"/><path d="M175 230v-55h50v55M140 140h30v25h-30zM230 140h30v25h-30z"/><path d="M90 230h220"/></g><text x="200" y="265" text-anchor="middle" font-family="Inter,sans-serif" font-size="13" fill="#85877F">Photo not available</text></svg>`)}`;
export const PLACEHOLDER = PH_SVG;
export const img = (src, alt = '', attrs = '') => `<img src="${esc(src || PH_SVG)}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${PH_SVG}'" ${attrs}>`;

// ---------- status badges (one mapping for every role) ----------
const STATUS = {
  // rent
  paid: ['success', 'check', 'Paid'], due: ['warning', 'clock', 'Due soon'], upcoming: ['neutral', 'calendar', 'Upcoming'], overdue: ['danger', 'alert', 'Overdue'], waived: ['neutral', 'dot', 'Waived'],
  current: ['success', 'check', 'Up to date'],
  confirmed: ['success', 'check', 'Confirmed'], pending: ['warning', 'clock', 'Awaiting confirmation'], rejected: ['danger', 'x', 'Rejected'],
  // leases
  active: ['success', 'check', 'Active'], ended: ['neutral', 'dot', 'Ended'], terminated: ['neutral', 'ban', 'Terminated'], expiring: ['warning', 'clock', 'Ending soon'],
  // listings
  published: ['success', 'check', 'Published'], draft: ['neutral', 'lock', 'Private (not listed)'], rented: ['info', 'key', 'Rented'], sold: ['info', 'check', 'Sold'], archived: ['neutral', 'dot', 'Archived'],
  listing_pending: ['warning', 'clock', 'In review'], listing_rejected: ['danger', 'x', 'Changes requested'],
  // maintenance
  open: ['warning', 'dot', 'Open'], in_progress: ['info', 'wrench', 'In progress'], resolved: ['success', 'check', 'Resolved'], cancelled: ['neutral', 'x', 'Cancelled'],
  // bookings
  requested: ['warning', 'clock', 'Awaiting response'], scheduled: ['info', 'calendar', 'Scheduled'], declined: ['neutral', 'x', 'Declined'], completed: ['success', 'check', 'Completed'],
  // credentials
  not_submitted: ['neutral', 'dot', 'Not submitted'], submitted: ['warning', 'clock', 'Credentials submitted'], under_review: ['warning', 'clock', 'Credentials under review'], reviewed: ['success', 'check', 'Credentials reviewed'], credential_rejected: ['danger', 'x', 'Credentials not confirmed'],
  // inquiries / complaints / subscriptions
  replied: ['success', 'check', 'Replied'], closed: ['neutral', 'dot', 'Closed'], in_review: ['info', 'clock', 'In review'], pending_payment: ['warning', 'clock', 'Awaiting payment'], expired: ['neutral', 'dot', 'Expired'],
  suspended: ['danger', 'ban', 'Suspended'],
  // offers, applications and sales
  offer_submitted: ['warning', 'clock', 'Awaiting response'], countered: ['info', 'message', 'Counter-offer'], accepted: ['success', 'check', 'Accepted'], withdrawn: ['neutral', 'x', 'Withdrawn'],
  under_offer: ['warning', 'clock', 'Under offer'], deal_in_progress: ['info', 'clock', 'Sale in progress'], deal_completed: ['success', 'check', 'Sale completed'], deal_cancelled: ['neutral', 'x', 'Sale cancelled'],
  high: ['danger', 'alert', 'High'], medium: ['warning', 'dot', 'Medium'], low: ['neutral', 'dot', 'Low'],
};
export function badge(status, text) {
  const [tone, ic, lbl] = STATUS[status] || ['neutral', 'dot', label(status)];
  return `<span class="badge badge-${tone}">${icon(ic)}${esc(text || lbl)}</span>`;
}
export const sampleBadge = () => `<span class="badge badge-sample" title="Demonstration content — not a real listing or profile">Sample</span>`;

// ---------- toasts, dialogs, drawers ----------
export function toast(msg, tone = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${tone === 'error' ? 'error' : ''}`;
  el.innerHTML = `${icon(tone === 'error' ? 'alert' : 'check')}<span>${esc(msg)}</span>`;
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), 4200);
}

/** Modal dialog. `body` is HTML; if it contains a <form>, its values are passed to onConfirm. */
export function dialog({ title, body = '', confirm = 'Confirm', cancel = 'Cancel', danger = false, onConfirm }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'modal';
    d.setAttribute('aria-labelledby', 'dlg-title');
    d.innerHTML = `<form method="dialog" novalidate><div class="m-head"><h3 id="dlg-title">${esc(title)}</h3></div>
      <div class="m-body">${body}<div class="form-error" hidden style="margin-top:12px"></div></div>
      <div class="m-foot"><button type="button" class="btn btn-secondary" data-cancel>${esc(cancel)}</button>
      <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(confirm)}</button></div></form>`;
    document.body.append(d);
    wireLabels(d);
    const form = d.querySelector('form'); const errBox = d.querySelector('.form-error');
    const close = (v) => { d.close(); d.remove(); resolve(v); };
    d.querySelector('[data-cancel]').onclick = () => close(null);
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const values = formValues(form);
      const btn = form.querySelector('[type=submit]');
      if (onConfirm) {
        btn.setAttribute('aria-busy', 'true'); btn.disabled = true; errBox.hidden = true;
        try { await onConfirm(values); close(values); }
        catch (err) { errBox.textContent = err.message; errBox.hidden = false; btn.removeAttribute('aria-busy'); btn.disabled = false; }
      } else close(values);
    };
    d.showModal();
    (d.querySelector('input,select,textarea') || d.querySelector('[type=submit]')).focus();
  });
}
export const confirmDialog = (title, body, confirm = 'Confirm', danger = false) => dialog({ title, body: `<p>${body}</p>`, confirm, danger });

/** Side drawer for forms/records. Returns { el, close }. `onSubmit(values)` handles the form. */
export function drawer({ title, body, submit = 'Save', onSubmit, wide = false }) {
  const back = document.createElement('div'); back.className = 'drawer-backdrop';
  const el = document.createElement('aside'); el.className = 'drawer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'drw-title');
  if (wide) el.style.width = 'min(760px, 100%)';
  el.innerHTML = `<form novalidate style="display:contents"><header><h3 id="drw-title">${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></header>
    <div class="drawer-body">${body}<div class="form-error" hidden style="margin-top:16px"></div></div>
    ${onSubmit ? `<footer><button type="button" class="btn btn-secondary" data-close>Cancel</button><button type="submit" class="btn btn-primary">${esc(submit)}</button></footer>` : ''}</form>`;
  const prev = document.activeElement;
  const close = () => { back.remove(); el.remove(); document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { // focus trap
      const f = [...el.querySelectorAll('a,button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener('keydown', onKey);
  back.onclick = close;
  el.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close));
  const form = el.querySelector('form'); const errBox = el.querySelector('.form-error');
  form.onsubmit = async (e) => {
    e.preventDefault(); if (!onSubmit) return;
    const btn = form.querySelector('[type=submit]');
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true; errBox.hidden = true;
    try { await onSubmit(formValues(form), { el, close }); }
    catch (err) { errBox.textContent = err.message; errBox.hidden = false; errBox.scrollIntoView({ block: 'nearest' }); }
    finally { btn.removeAttribute('aria-busy'); btn.disabled = false; }
  };
  document.body.append(back, el);
  wireLabels(el);
  (el.querySelector('.drawer-body input, .drawer-body select, .drawer-body textarea') || el.querySelector('[data-close]')).focus();
  return { el, close };
}

/** Collect form values; repeated names (checkbox groups) become arrays. */
export function formValues(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') {
      if (el.dataset.single !== undefined) { out[el.name] = el.checked; continue; }
      out[el.name] = out[el.name] || [];
      if (el.checked) out[el.name].push(el.value);
    } else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
    else out[el.name] = el.value;
  }
  return out;
}
export const fileToDataUrl = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('The file could not be read.')); r.readAsDataURL(file); });

/** Bind a button to an async action with a loading state and toast on error. */
export async function busy(btn, fn) {
  if (btn) { btn.setAttribute('aria-busy', 'true'); btn.disabled = true; }
  try { return await fn(); }
  catch (e) { toast(e.message, 'error'); }
  finally { if (btn && btn.isConnected) { btn.removeAttribute('aria-busy'); btn.disabled = false; } }
}

// ---------- field helpers ----------
export const field = (lbl, control, { hint, optional } = {}) => `<div class="field"><label>${esc(lbl)}${optional ? ' <span class="opt">(optional)</span>' : ''}</label>${control}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
export const options = (list, sel, { blank } = {}) => (blank != null ? `<option value="">${esc(blank)}</option>` : '') +
  list.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(t)}</option>`; }).join('');

// Accessible labels: tie each .field label to its first control.
let uid = 0;
export function wireLabels(root) {
  root.querySelectorAll('.field').forEach((f) => {
    const l = f.querySelector(':scope > label'); const c = f.querySelector('input,select,textarea');
    if (l && c && !l.htmlFor) { if (!c.id) c.id = `f${++uid}`; l.htmlFor = c.id; }
  });
}

// ---------- router ----------
const routes = [];
export const on = (pattern, handler) => routes.push({ re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), handler });
export function parseHash() {
  const h = (location.hash.replace(/^#/, '') || '/').split('#')[0] || '/';
  const [p, q = ''] = h.split('?');
  return { path: p, query: Object.fromEntries(new URLSearchParams(q)), queryAll: new URLSearchParams(q) };
}
export const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
let renderSeq = 0;
export async function render() {
  const seq = ++renderSeq;
  const { path, query, queryAll } = parseHash();
  for (const r of routes) {
    const m = r.re.exec(path);
    if (m) {
      try {
        await r.handler({ ...(m.groups || {}) }, query, queryAll, () => seq === renderSeq);
        const anchor = location.hash.split('#')[2];
        if (anchor && seq === renderSeq) document.getElementById(anchor)?.scrollIntoView();
      }
      catch (e) { console.error(e); if (seq === renderSeq) document.getElementById('app').innerHTML = errorPage(e); }
      return;
    }
  }
  document.getElementById('app').innerHTML = errorPage({ status: 404 });
}
function errorPage(e) {
  const nf = e.status === 404;
  return `<main id="main" class="container" style="padding:96px 24px"><span class="eyebrow">${nf ? 'Page not found' : 'Something went wrong'}</span>
    <h1>${nf ? 'We could not find that page.' : 'This page could not be loaded.'}</h1><p class="muted measure" style="margin-top:12px">${esc(nf ? 'The link may be out of date, or the listing may have been removed.' : e.message)}</p>
    <div class="btn-row" style="margin-top:20px"><a class="btn btn-primary" href="#/">Go to the homepage</a><a class="btn btn-secondary" href="#/properties">Search properties</a></div></main>`;
}
export const setTitle = (t) => { document.title = t ? `${t} — PropNest` : 'PropNest — Property, rental management and legal services in Bangladesh'; };

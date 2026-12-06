// Signed-in workspace: shell, shared pages, landlord and tenant rental management.
import {
  state, api, qs, esc, taka, takaShort, fmtDate, relTime, icon, LOGO, img, badge, sampleBadge, toast, dialog, confirmDialog, drawer,
  field, options, wireLabels, on, go, setTitle, formValues, fileToDataUrl, busy, label, initials, ROLE_LABEL,
} from './core.js';
import { incomeExpenseChart, statusBar } from './charts.js';
import { listingCard, priceLine } from './public.js';

const app = () => document.getElementById('app');

// ---------------------------------------------------------------------------
// Navigation per role
const NAV = {
  landlord: [['Rental management', [['', 'home', 'Overview'], ['properties', 'building', 'Properties'], ['leases', 'users', 'Tenants & leases'], ['rent', 'receipt', 'Rent ledger'], ['maintenance', 'wrench', 'Maintenance'], ['finances', 'chart', 'Income & expenses']]],
    ['Marketplace', [['inquiries', 'message', 'Messages'], ['viewings', 'calendar', 'Viewings'], ['offers', 'key', 'Applications & offers'], ['bookings', 'scale', 'Legal requests'], ['plan', 'layers', 'Plan']]]],
  tenant: [['My home', [['', 'home', 'Overview'], ['payments', 'wallet', 'Rent & payments'], ['maintenance', 'wrench', 'Repairs'], ['leases', 'file', 'Lease & documents']]],
    ['Finding a home', [['saved', 'heart', 'Saved properties'], ['inquiries', 'message', 'Messages'], ['viewings', 'calendar', 'Viewings'], ['offers', 'key', 'Applications'], ['bookings', 'scale', 'Legal requests']]]],
  buyer: [['Buying', [['', 'home', 'Overview'], ['saved', 'heart', 'Saved properties'], ['inquiries', 'message', 'Messages'], ['viewings', 'calendar', 'Viewings'], ['offers', 'wallet', 'My offers'], ['deals', 'file', 'Purchases'], ['bookings', 'scale', 'Legal requests']]]],
  seller: [['Selling', [['', 'home', 'Overview'], ['listings', 'building', 'My listings'], ['inquiries', 'message', 'Messages'], ['viewings', 'calendar', 'Viewings'], ['offers', 'wallet', 'Offers'], ['deals', 'file', 'Sales'], ['bookings', 'scale', 'Legal requests'], ['plan', 'layers', 'Featured listings']]]],
  agent: [['Agency', [['', 'home', 'Overview'], ['listings', 'building', 'Listings'], ['inquiries', 'message', 'Leads & messages'], ['viewings', 'calendar', 'Viewings'], ['offers', 'wallet', 'Offers & applications'], ['deals', 'file', 'Sales'], ['plan', 'layers', 'Package']]]],
  developer: [['Projects', [['', 'home', 'Overview'], ['listings', 'building', 'Listings'], ['inquiries', 'message', 'Leads & messages'], ['viewings', 'calendar', 'Viewings'], ['offers', 'wallet', 'Offers'], ['deals', 'file', 'Sales'], ['plan', 'layers', 'Package']]]],
  lawyer: [['Practice', [['', 'home', 'Overview'], ['bookings', 'calendar', 'Requests'], ['profile', 'shield', 'Profile & credentials']]]],
  admin: [['Operations', [['', 'home', 'Overview'], ['review-listings', 'building', 'Listing review'], ['deals', 'file', 'Sales'], ['offers', 'wallet', 'Offers'], ['viewings', 'calendar', 'Viewings'], ['lawyer-reviews', 'shield', 'Lawyer credentials'], ['all-bookings', 'calendar', 'Bookings'], ['subscriptions', 'receipt', 'Plans & fees'], ['complaints', 'flag', 'Complaints']]],
    ['Records', [['users', 'users', 'Users'], ['audit', 'list', 'Activity log']]]],
};

export function wsPage(active, { title, sub = '', actions = '' }, body) {
  const u = state.user;
  setTitle(title);
  const nav = (NAV[u.role] || []).map(([g, items]) => `<div class="group">${g}</div>${items.map(([k, ic, t]) => `<a href="#/app${k ? '/' + k : ''}" ${k === active ? 'aria-current="page"' : ''}>${icon(ic)}${t}</a>`).join('')}`).join('');
  app().innerHTML = `<div class="ws">
    <aside class="ws-side" id="ws-side" aria-label="Workspace navigation">
      <a class="wordmark" href="#/">${LOGO}PropNest</a>
      <button class="icon-btn ws-close" id="ws-close" aria-label="Close navigation">${icon('x')}</button>
      <div class="who"><b>${esc(u.name)}</b><small>${ROLE_LABEL[u.role]} workspace</small></div>
      <nav class="ws-nav">${nav}</nav>
      <div class="bottom ws-nav"><a href="#/app/account" ${active === 'account' ? 'aria-current="page"' : ''}>${icon('settings')}Account</a><a href="#/app/support" ${active === 'support' ? 'aria-current="page"' : ''}>${icon('help')}Help &amp; complaints</a><a href="#/">${icon('arrowRight')}Public site</a><a href="#" id="logout">${icon('logout')}Log out</a></div>
    </aside>
    <div class="ws-scrim" id="ws-scrim" hidden></div>
    <div>
      <div class="ws-top">
        <button class="icon-btn ws-mobile-bar" id="ws-menu" aria-label="Open navigation" aria-expanded="false">${icon('menu')}</button>
        <form class="search" id="ws-search" role="search"><label class="sr-only" for="ws-q">Search properties on the marketplace</label>${icon('search')}<input id="ws-q" type="search" placeholder="Search the marketplace — area, road or PN reference"></form>
        <div class="right">
          ${['landlord', 'seller', 'agent', 'developer'].includes(u.role) ? `<a class="btn btn-secondary btn-sm" href="#/list-property">${icon('plus')} List a property</a>` : ''}
          <div style="position:relative"><button class="icon-btn" id="bell" aria-label="Notifications${state.unread ? `, ${state.unread} unread` : ''}" aria-expanded="false" aria-haspopup="true">${icon('bell')}${state.unread ? `<span class="dot">${state.unread > 9 ? '9+' : state.unread}</span>` : ''}</button><div id="notif" class="notif-pop" hidden></div></div>
          <div class="monogram" style="width:40px;height:40px;font-size:14px" aria-hidden="true">${initials(u.name)}</div>
        </div>
      </div>
      <main class="ws-main" id="main">
        <div class="ws-title"><div><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="btn-row">${actions}</div></div>
        ${body}
      </main>
    </div></div>`;
  wireLabels(app());
  document.getElementById('logout').onclick = async (e) => { e.preventDefault(); await api('/api/auth/logout', { method: 'POST' }); state.user = null; go('#/'); };
  document.getElementById('ws-search').onsubmit = (e) => { e.preventDefault(); go('#/properties' + qs({ q: document.getElementById('ws-q').value })); };
  const side = document.getElementById('ws-side'); const mb = document.getElementById('ws-menu');
  const scrim = document.getElementById('ws-scrim');
  const setSide = (open) => { side.classList.toggle('open', open); scrim.hidden = !open; mb.setAttribute('aria-expanded', String(open)); };
  mb.onclick = () => setSide(!side.classList.contains('open'));
  document.getElementById('ws-close').onclick = () => { setSide(false); mb.focus(); };
  scrim.onclick = () => setSide(false);
  side.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setSide(false); mb.focus(); } });
  side.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setSide(false)));
  const bell = document.getElementById('bell'); const pop = document.getElementById('notif');
  bell.onclick = async () => {
    const open = pop.hidden; pop.hidden = !open; bell.setAttribute('aria-expanded', open);
    if (!open) return;
    pop.innerHTML = '<div style="padding:16px"><div class="skel" style="height:40px"></div></div>';
    const { items } = await api('/api/notifications');
    pop.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid var(--stone-200)"><b>Notifications</b>${items.some((n) => !n.read) ? '<button class="btn btn-text small" id="mark-all">Mark all read</button>' : ''}</div>
      ${items.length ? items.map((n) => `<a class="n ${n.read ? '' : 'unread'}" href="${esc(n.link || '#/app')}" data-nid="${n.id}"><b>${esc(n.title)}</b>${n.body ? `<div class="muted">${esc(n.body)}</div>` : ''}<small>${relTime(n.created_at)}</small></a>`).join('') : '<div class="empty"><p>You have no notifications yet.</p></div>'}`;
    pop.querySelector('#mark-all')?.addEventListener('click', async () => { await api('/api/notifications/read', { method: 'POST', body: {} }); state.unread = 0; pop.hidden = true; refreshBell(); });
    pop.querySelectorAll('[data-nid]').forEach((a) => a.addEventListener('click', () => { api('/api/notifications/read', { method: 'POST', body: { id: Number(a.dataset.nid) } }); state.unread = Math.max(0, state.unread - (a.classList.contains('unread') ? 1 : 0)); pop.hidden = true; }));
  };
  document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target) && !bell.contains(e.target)) { pop.hidden = true; bell.setAttribute('aria-expanded', false); } }, { once: false });
  window.onscroll = null;
  window.scrollTo(0, 0);
}
async function refreshBell() {
  const me = await api('/api/me'); state.unread = me.unread || 0;
  const bell = document.getElementById('bell'); if (!bell) return;
  bell.querySelector('.dot')?.remove();
  if (state.unread) bell.insertAdjacentHTML('beforeend', `<span class="dot">${state.unread > 9 ? '9+' : state.unread}</span>`);
}

/** Guard: require login (and optionally roles). Returns false and redirects when not allowed. */
export function guard(roles) {
  if (!state.user) { go(`#/login?next=${encodeURIComponent(location.hash)}`); return false; }
  if (roles && !roles.includes(state.user.role)) { go('#/app'); return false; }
  return true;
}
export const loading = () => '<div class="stack"><div class="skel" style="height:90px"></div><div class="skel" style="height:220px"></div></div>';
export const emptyState = (title, text, action = '') => `<div class="empty"><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
export const firstName = () => state.user.name.replace(/^Adv\.\s*/, '').split(' ')[0];
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const todayLong = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const METHOD = { cash: 'Cash', bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', bank_transfer: 'Bank transfer', cheque: 'Cheque' };
const STATUS_COLORS = { paid: 'var(--success)', due: 'var(--warning)', overdue: 'var(--danger)', upcoming: 'var(--stone-300)', waived: 'var(--stone-200)' };

// ---------------------------------------------------------------------------
// Overview (dispatch by role)
on('/app', async () => {
  if (!guard()) return;
  const r = state.user.role;
  wsPage('', { title: `${greet()}, ${firstName()}`, sub: todayLong() }, loading());
  if (r === 'landlord') return landlordOverview();
  if (r === 'tenant') return tenantOverview();
  const mod = await import('./workspace2.js');
  return mod.overview(r);
});

async function landlordOverview() {
  const [o, offers, views] = await Promise.all([api('/api/landlord/overview'), api('/api/offers'), api('/api/viewings')]);
  const tm = o.this_month;
  const attention = [
    ...offers.received.filter((x) => x.status === 'submitted').map((x) => `<li>${badge('offer_submitted', x.kind === 'rental' ? 'New application' : 'New offer')}<div class="what"><b>${esc(x.buyer_name)}</b> applied for ${esc(x.property_title)}<div class="small muted">${taka(x.amount)}${x.kind === 'rental' ? `/month from ${fmtDate(x.move_in)} for ${x.lease_months} months` : ''} · ${relTime(x.created_at)}</div></div><a class="btn btn-primary btn-sm" href="#/app/offers">Review</a></li>`),
    ...views.incoming.filter((v) => v.status === 'requested').map((v) => `<li>${badge('requested', 'Viewing request')}<div class="what"><b>${esc(v.requester_name)}</b> wants to visit ${fmtDate(v.view_date)} at ${esc(v.view_time)}<div class="small muted">${esc(v.property_title)}</div></div><a class="btn btn-secondary btn-sm" href="#/app/viewings">Respond</a></li>`),
    ...o.overdue.map((c) => `<li>${badge('overdue')}<div class="what"><b>${esc(c.tenant_name)}</b> — ${esc(c.period_label)} rent, ${taka(c.balance)} outstanding<div class="small muted">${esc(c.property_title)} · due ${fmtDate(c.due_date)} · ${c.days_overdue} days overdue</div></div><a class="btn btn-secondary btn-sm" href="#/app/leases/${c.lease_id}">Open lease</a></li>`),
    o.counts.pending_payments ? `<li>${badge('pending')}<div class="what"><b>${o.counts.pending_payments} payment${o.counts.pending_payments > 1 ? 's' : ''} reported by tenants</b><div class="small muted">Confirm once you have matched the transaction.</div></div><a class="btn btn-secondary btn-sm" href="#/app/rent?status=pending">Review</a></li>` : '',
    ...o.maintenance.filter((m) => m.priority === 'high').map((m) => `<li>${badge('high', 'High priority')}<div class="what"><b>${esc(m.title)}</b><div class="small muted">${esc(m.property_title)} · reported ${relTime(m.created_at)}</div></div><a class="btn btn-secondary btn-sm" href="#/app/maintenance">View</a></li>`),
    ...o.expiring.map((l) => `<li>${badge('expiring')}<div class="what"><b>${esc(l.tenant_name)}</b>'s lease ends ${fmtDate(l.end_date)}<div class="small muted">${esc(l.property?.title)} · ${l.days_left} days left</div></div><a class="btn btn-secondary btn-sm" href="#/app/leases/${l.id}">Renew or end</a></li>`),
  ].filter(Boolean);
  const chart = incomeExpenseChart(o.series, { id: 'ov-chart' });
  const collectedPct = tm.charged ? Math.round((tm.collected / tm.charged) * 100) : 0;
  const statusCounts = Object.fromEntries(tm.by_status.map((s) => [s.status, s.count]));
  wsPage('', {
    title: `${greet()}, ${firstName()}`, sub: `${todayLong()} · ${o.counts.active_leases} active lease${o.counts.active_leases === 1 ? '' : 's'} across ${o.counts.occupied_properties} propert${o.counts.occupied_properties === 1 ? 'y' : 'ies'}`,
    actions: `<a class="btn btn-secondary" href="#/app/rent">${icon('receipt')} Rent ledger</a><button class="btn btn-primary" id="rec-pay">${icon('plus')} Record a payment</button>`,
  }, `<div class="ws-grid">
    ${attention.length ? `<section class="attention span-12" aria-labelledby="att-h"><div class="panel-head"><h2 id="att-h" style="font-size:17px">Needs attention</h2><span class="small muted">${attention.length} item${attention.length > 1 ? 's' : ''}</span></div><ul>${attention.join('')}</ul></section>`
      : `<div class="notice span-12">${icon('check')}<span>Nothing needs attention right now — no overdue rent, unconfirmed payments or urgent repairs.</span></div>`}
    <section class="panel span-5"><div class="metric"><div class="label">${esc(tm.label)} rent collected</div><div class="value">${taka(tm.collected)} <span class="muted" style="font-size:16px;font-weight:500">of ${taka(tm.charged)}</span></div>
      <div class="sub">${collectedPct}% collected${o.outstanding ? ` · <b style="color:var(--danger)">${taka(o.outstanding)}</b> overdue from earlier months` : ''}</div>
      ${statusBar(['paid', 'due', 'upcoming', 'overdue'].map((k) => ({ key: k, label: { paid: 'Paid', due: 'Due soon', upcoming: 'Upcoming', overdue: 'Overdue' }[k], value: statusCounts[k] || 0, color: STATUS_COLORS[k] })))}
    </div></section>
    <section class="panel span-7"><div class="panel-head"><h2>Coming up</h2><a class="btn btn-text small" href="#/app/rent">Full ledger</a></div>
      ${o.upcoming.length ? `<ul class="timeline">${o.upcoming.map((c) => `<li><div class="date"><b>${Number(c.due_date.slice(8))}</b><small>${fmtDate(c.due_date).split(' ')[1]}</small></div><div><b>${esc(c.tenant_name)}</b> · ${taka(c.balance)}<div class="small muted">${esc(c.property_title)} · ${esc(c.period_label)}</div></div>${c.pending ? badge('pending') : badge(c.status)}</li>`).join('')}</ul>` : emptyState('No rent due soon', 'Upcoming rent for the next month will appear here.')}
    </section>
    <section class="panel span-8"><div class="panel-head"><h2>Income and expenses, last 6 months</h2><a class="btn btn-text small" href="#/app/finances">Reports</a></div>${chart.html}
      <p class="small muted" style="padding:0 20px 14px;margin:0">Rent received is counted on the payment date; only confirmed payments are included.</p></section>
    <section class="panel span-4"><div class="panel-head"><h2>Open repairs</h2><a class="btn btn-text small" href="#/app/maintenance">All</a></div>
      ${o.maintenance.length ? `<ul class="timeline">${o.maintenance.slice(0, 5).map((m) => `<li style="grid-template-columns:1fr auto"><div><b>${esc(m.title)}</b><div class="small muted">${esc(m.property_title)} · ${relTime(m.created_at)}</div></div>${badge(m.priority)}</li>`).join('')}</ul>` : emptyState('No open repairs', 'Requests from tenants will appear here.')}
    </section>
  </div>`);
  chart.wire(app());
  document.getElementById('rec-pay').onclick = () => recordPaymentDrawer();
}

// ---------------------------------------------------------------------------
// Properties (landlord) & Listings (seller/agent/developer)
export async function listingsPage(active) {
  const { items } = await api('/api/my/properties');
  const isLandlord = state.user.role === 'landlord';
  const listStatus = (p) => (p.status === 'pending' ? badge('listing_pending') : p.status === 'rejected' ? badge('listing_rejected') : badge(p.status));
  wsPage(active, {
    title: isLandlord ? 'Properties' : 'Listings', sub: isLandlord ? 'Properties you own or manage. Private properties are used for rent management only.' : 'Your marketplace listings, their status and the interest they receive.',
    actions: `<a class="btn btn-primary" href="#/list-property">${icon('plus')} ${isLandlord ? 'Add property' : 'New listing'}</a>`,
  }, items.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Property</th><th>Status</th><th class="num">Price</th>${isLandlord ? '<th>Tenancy</th>' : ''}<th class="num">Inquiries</th><th class="num">Saves</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${items.map((p) => `<tr><td><div class="prop-row">${img(p.photos[0], '')}<div><a class="cell-title" href="#/property/${p.id}">${esc(p.title)}</a><div class="cell-sub">${esc(p.area)} · ${esc(p.ref)} ${p.featured ? '· Featured' : ''}</div></div></div></td>
      <td data-label="Status">${listStatus(p)}${p.review_note && p.status === 'rejected' ? `<div class="cell-sub" style="max-width:220px">${esc(p.review_note)}</div>` : ''}</td>
      <td class="num" data-label="Price">${priceLine(p).replace(/<small>.*<\/small>/, '')}<div class="cell-sub">${p.purpose === 'rent' ? 'per month' : 'sale'}</div></td>
      ${isLandlord ? `<td data-label="Tenancy">${p.active_leases ? `${badge('active', `${p.active_leases} active lease${p.active_leases > 1 ? 's' : ''}`)}` : p.purpose === 'rent' ? '<span class="muted small">No active lease</span>' : '—'}</td>` : ''}
      <td class="num" data-label="Inquiries">${p.inquiries}${p.open_inquiries ? ` <span class="badge badge-warning">${p.open_inquiries} new</span>` : ''}</td><td class="num" data-label="Saves">${p.saves}</td>
      <td class="actions-cell"><div class="row-actions">
        ${isLandlord && p.purpose === 'rent' ? `<button class="btn btn-secondary btn-sm" data-lease="${p.id}">Add lease</button>` : ''}
        <a class="btn btn-ghost btn-sm" href="#/list-property?edit=${p.id}">Edit</a>
        <button class="btn btn-ghost btn-sm" data-more="${p.id}" aria-label="More actions for ${esc(p.title)}">More</button></div></td></tr>`).join('')}
  </tbody></table></div>` : `<div class="panel">${emptyState(isLandlord ? 'No properties yet' : 'No listings yet', isLandlord ? 'Add a property to start recording leases and rent. You can keep it private or publish it on the marketplace.' : 'Create your first listing. It will be reviewed before it is published.', `<a class="btn btn-primary" href="#/list-property">${isLandlord ? 'Add property' : 'Create listing'}</a>`)}</div>`);
  app().querySelectorAll('[data-lease]').forEach((b) => (b.onclick = () => leaseDrawer(Number(b.dataset.lease))));
  app().querySelectorAll('[data-more]').forEach((b) => (b.onclick = async () => {
    const p = items.find((x) => x.id === Number(b.dataset.more));
    const acts = [
      p.status === 'published' && ['feature', 'Feature this listing'],
      p.status === 'published' && p.purpose === 'rent' && ['mark_rented', 'Mark as rented'],
      p.status === 'published' && p.purpose === 'sale' && ['mark_sold', 'Mark as sold'],
      ['draft', 'rejected', 'archived', 'rented'].includes(p.status) && ['submit', p.status === 'draft' ? 'Publish on marketplace (review)' : 'Resubmit for review'],
      isLandlord && p.status !== 'draft' && ['make_private', 'Remove from marketplace (keep for management)'],
      p.status !== 'archived' && ['archive', 'Archive'],
    ].filter(Boolean);
    const v = await dialog({ title: p.title, body: `<div class="stack-sm">${acts.map(([k, t], i) => `<label class="check"><input type="radio" name="action" value="${k}" ${i === 0 ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>`, confirm: 'Continue' });
    if (!v) return;
    if (v.action === 'feature') return go(`#/app/plan?feature=${p.id}`);
    await busy(null, async () => { await api(`/api/properties/${p.id}`, { method: 'PATCH', body: { action: v.action } }); toast('Listing updated'); listingsPage(active); });
  }));
}
on('/app/properties', async () => { if (guard(['landlord'])) { wsPage('properties', { title: 'Properties' }, loading()); await listingsPage('properties'); } });
on('/app/listings', async () => { if (guard(['seller', 'agent', 'developer'])) { wsPage('listings', { title: 'Listings' }, loading()); await listingsPage('listings'); } });

// ---------------------------------------------------------------------------
// Leases
function leaseDrawer(propertyId) {
  const today = state.meta.today;
  api('/api/my/properties').then(({ items }) => {
    const props = items.filter((p) => p.purpose === 'rent');
    if (!props.length) { toast('Add a rental property first.', 'error'); return go('#/list-property?purpose=rent'); }
    const sel = props.find((p) => p.id === propertyId) || props[0];
    const oneYear = (() => { const d = new Date(today); d.setFullYear(d.getFullYear() + 1); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); })();
    drawer({
      title: 'New lease', submit: 'Create lease',
      body: `<div class="stack">
        ${field('Property', `<select name="property_id">${options(props.map((p) => [p.id, `${p.title} (${p.area})`]), sel.id)}</select>`)}
        ${field('Unit or flat', '<input type="text" name="unit_label" placeholder="e.g. Flat 5B">', { optional: true })}
        <h4 style="margin-top:8px">Tenant</h4>
        ${field('Tenant name', '<input type="text" name="tenant_name" required>')}
        <div class="grid-2">${field('Mobile', '<input type="tel" name="tenant_phone">', { optional: true })}${field('Email', '<input type="email" name="tenant_email">', { optional: true, hint: 'If the tenant has (or creates) a PropNest tenant account with this email, they will see this lease, rent and reminders.' })}</div>
        <h4 style="margin-top:8px">Terms</h4>
        <div class="grid-2">${field('Start date', `<input type="date" name="start_date" value="${today}" required>`)}${field('End date', `<input type="date" name="end_date" value="${oneYear}" required>`)}</div>
        <div class="grid-3">${field('Monthly rent (৳)', `<input type="number" name="monthly_rent" min="0" step="500" value="${sel.price}" required>`)}${field('Deposit (৳)', `<input type="number" name="deposit" min="0" step="500" value="${sel.price * 2}">`)}${field('Rent due day', '<input type="number" name="due_day" min="1" max="28" value="5">', { hint: '1–28 of each month' })}</div>
        ${field('Notes', '<textarea name="notes" rows="3"></textarea>', { optional: true })}
        ${sel.status === 'published' ? '<label class="check"><input type="checkbox" name="mark_rented" data-single checked> Mark the marketplace listing as rented</label>' : ''}
        <div class="notice small">${icon('info')}<span>Monthly rent charges are created from the start month. Charges for past months appear as overdue until you record the payments.</span></div>
      </div>`,
      onSubmit: async (v, { close }) => { const r = await api('/api/leases', { method: 'POST', body: v }); close(); toast('Lease created'); go(`#/app/leases/${r.lease.id}`); },
    });
  });
}

on('/app/leases', async () => {
  if (!guard(['landlord', 'tenant'])) return;
  const isLandlord = state.user.role === 'landlord';
  wsPage('leases', { title: isLandlord ? 'Tenants & leases' : 'Lease & documents' }, loading());
  const { items } = await api('/api/leases');
  if (!isLandlord && items.length === 1) return go(`#/app/leases/${items[0].id}`);
  const filter = new URLSearchParams(location.hash.split('?')[1] || '').get('show') || 'active';
  const shown = items.filter((l) => (filter === 'all' ? true : filter === 'active' ? l.status === 'active' : l.status !== 'active'));
  wsPage('leases', {
    title: isLandlord ? 'Tenants & leases' : 'Lease & documents', sub: isLandlord ? 'Every tenancy with its term, rent and payment position.' : 'Your leases and the documents shared on them.',
    actions: isLandlord ? `<button class="btn btn-primary" id="new-lease">${icon('plus')} New lease</button>` : '',
  }, `<div class="tabs" role="tablist">${[['active', 'Active'], ['past', 'Ended'], ['all', 'All']].map(([k, t]) => `<a role="tab" href="#/app/leases?show=${k}" aria-selected="${filter === k}">${t} <span class="muted">${items.filter((l) => (k === 'all' ? true : k === 'active' ? l.status === 'active' : l.status !== 'active')).length}</span></a>`).join('')}</div>
    ${shown.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>${isLandlord ? 'Tenant' : 'Property'}</th><th>${isLandlord ? 'Property' : 'Landlord'}</th><th>Term</th><th class="num">Rent</th><th>Rent status</th><th>Lease</th><th><span class="sr-only">Open</span></th></tr></thead><tbody>
      ${shown.map((l) => `<tr><td>${isLandlord ? `<div class="cell-title">${esc(l.tenant_name)}</div><div class="cell-sub">${esc(l.tenant_phone || l.tenant_email || '—')}${l.tenant_id ? ' · has account' : ''}</div>` : `<div class="cell-title">${esc(l.property?.title)}</div>`}</td>
        <td data-label="${isLandlord ? 'Property' : 'Landlord'}">${isLandlord ? `${esc(l.property?.title)}<div class="cell-sub">${esc(l.unit_label || '')}</div>` : esc(l.landlord?.name)}</td>
        <td data-label="Term">${fmtDate(l.start_date)} – ${fmtDate(l.end_date)}${l.expiring ? `<div>${badge('expiring', `${l.days_left} days left`)}</div>` : ''}</td>
        <td class="num" data-label="Rent">${taka(l.monthly_rent)}<div class="cell-sub">due day ${l.due_day}</div></td>
        <td data-label="Rent status">${l.status !== 'active' ? '—' : l.rent_state === 'overdue' ? badge('overdue', `${taka(l.outstanding)} overdue`) : l.rent_state === 'due' ? badge('due') : badge('current')}</td>
        <td data-label="Lease">${badge(l.status)}</td><td class="actions-cell"><div class="row-actions"><a class="btn btn-secondary btn-sm" href="#/app/leases/${l.id}">Open</a></div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="panel">${isLandlord ? emptyState('No leases here', 'Create a lease to start the monthly rent schedule and reminders for a tenant.', '<button class="btn btn-primary" id="new-lease-2">New lease</button>') : emptyState('No lease linked to your account', 'Ask your landlord to add your lease on PropNest using the email address you registered with. It will appear here automatically.')}</div>`}`);
  document.getElementById('new-lease')?.addEventListener('click', () => leaseDrawer());
  document.getElementById('new-lease-2')?.addEventListener('click', () => leaseDrawer());
});

// Lease detail — the rent tracking record
on('/app/leases/:id', async ({ id }, q) => {
  if (!guard(['landlord', 'tenant'])) return;
  wsPage('leases', { title: 'Lease' }, loading());
  const data = await api(`/api/leases/${id}`);
  const { lease: l, charges, payments, maintenance, documents, viewer_is_landlord: isLL } = data;
  const tab = q.tab || 'rent';
  const summary = `<div class="ws-grid" style="margin-bottom:20px">
    <section class="panel span-8"><div class="panel-body lease-sum">
      ${img(l.property?.photos?.[0], '', 'style="width:120px;height:90px;object-fit:cover;border-radius:8px"')}
      <dl class="kv small">
        <dt>Property</dt><dd><a href="#/property/${l.property?.id}">${esc(l.property?.title)}</a>${l.unit_label ? ` · ${esc(l.unit_label)}` : ''}</dd>
        <dt>${isLL ? 'Tenant' : 'Landlord'}</dt><dd>${isLL ? `${esc(l.tenant_name)} · ${esc(l.tenant_phone || '')} ${l.tenant_id ? badge('active', 'PropNest account linked') : l.tenant_email ? '<span class="muted">invite pending sign-up</span>' : ''}` : `${esc(l.landlord?.name)} · ${esc(l.landlord?.phone || '')}`}</dd>
        <dt>Term</dt><dd>${fmtDate(l.start_date)} – ${fmtDate(l.end_date)} ${badge(l.status)} ${l.expiring ? badge('expiring', `${l.days_left} days left`) : ''}</dd>
        <dt>Rent</dt><dd class="num">${taka(l.monthly_rent)} per month, due on day ${l.due_day}</dd>
        <dt>Deposit</dt><dd class="num">${taka(l.deposit)}</dd>
      </dl></div></section>
    <section class="panel span-4"><div class="metric"><div class="label">Balance overdue</div><div class="value" style="color:${l.outstanding ? 'var(--danger)' : 'inherit'}">${taka(l.outstanding)}</div>
      <div class="sub">${l.next_charge ? `Next: ${taka(l.next_charge.balance)} for ${esc(l.next_charge.period_label)}, due ${fmtDate(l.next_charge.due_date)}` : 'No upcoming rent on this lease.'}</div>
      <div class="sub">${l.last_payment ? `Last payment ${taka(l.last_payment.amount)} on ${fmtDate(l.last_payment.paid_on)}` : 'No payments recorded yet.'}</div>
      ${l.status === 'active' ? `<button class="btn btn-primary" style="margin-top:14px;width:100%" id="pay-btn">${isLL ? 'Record a payment' : 'Report a payment'}</button>` : ''}</div></section></div>`;
  const pendingCount = payments.filter((p) => p.status === 'pending').length;
  const tabs = [['rent', 'Rent schedule'], ['payments', `Payments${pendingCount ? ` (${pendingCount} to confirm)` : ''}`], ['repairs', 'Repairs'], ['documents', 'Documents'], ...(isLL ? [['details', 'Lease details']] : [])];
  let body = '';
  if (tab === 'rent') body = chargesTable(charges, { isLL, lease: l });
  if (tab === 'payments') body = paymentsTable(payments, { isLL });
  if (tab === 'repairs') body = maintenance.length ? `<div class="panel"><ul class="timeline">${maintenance.map((m) => `<li style="grid-template-columns:1fr auto auto"><div><b>${esc(m.title)}</b><div class="small muted">${relTime(m.created_at)}${m.response ? ' · ' + esc(m.response) : ''}</div></div>${badge(m.priority)}${badge(m.status)}</li>`).join('')}</ul></div>` : `<div class="panel">${emptyState('No repair requests', 'Repair requests on this lease will appear here.', '<a class="btn btn-secondary" href="#/app/maintenance">Go to repairs</a>')}</div>`;
  if (tab === 'documents') body = docsPanel('lease', l.id, documents, `Visible to ${isLL ? `you and ${esc(l.tenant_name)}${l.tenant_id ? '' : ' (once their account is linked)'}` : `you and ${esc(l.landlord?.name)}`} only.`);
  if (tab === 'details') body = `<div class="panel"><div class="panel-body stack">
      <form id="lease-edit" class="stack" novalidate>
        <div class="grid-2">${field('Tenant name', `<input type="text" name="tenant_name" value="${esc(l.tenant_name)}">`)}${field('Unit or flat', `<input type="text" name="unit_label" value="${esc(l.unit_label || '')}">`, { optional: true })}</div>
        <div class="grid-3">${field('Mobile', `<input type="tel" name="tenant_phone" value="${esc(l.tenant_phone || '')}">`, { optional: true })}${field('Email', `<input type="email" name="tenant_email" value="${esc(l.tenant_email || '')}">`, { optional: true })}${field('Rent due day', `<input type="number" name="due_day" min="1" max="28" value="${l.due_day}">`)}</div>
        ${field('Notes', `<textarea name="notes" rows="3">${esc(l.notes || '')}</textarea>`, { optional: true })}
        <div><button class="btn btn-primary" type="submit">Save details</button></div></form>
      ${l.status === 'active' ? `<hr class="rule"><div class="btn-row"><button class="btn btn-secondary" id="renew">Renew lease</button><button class="btn btn-secondary" id="end">End lease</button><button class="btn btn-ghost" id="terminate" style="color:var(--danger)">Terminate early</button></div>
        <p class="small muted" style="margin:0">Ending a lease stops new rent charges after the end month. Past charges and payments are kept.</p>` : ''}
    </div></div>`;
  wsPage('leases', {
    title: isLL ? `${l.tenant_name}` : 'My lease', sub: `${esc(l.property?.title)}${l.unit_label ? ' · ' + esc(l.unit_label) : ''}`,
    actions: `<a class="btn btn-ghost" href="#/app/leases">${icon('chevronLeft')} All leases</a>`,
  }, `${summary}<div class="tabs" role="tablist">${tabs.map(([k, t]) => `<a role="tab" href="#/app/leases/${l.id}?tab=${k}" aria-selected="${tab === k}">${t}</a>`).join('')}</div>${body}`);

  document.getElementById('pay-btn')?.addEventListener('click', () => recordPaymentDrawer(l, charges));
  wireChargeActions(l, charges, isLL);
  wirePaymentActions(() => go(`#/app/leases/${l.id}?tab=payments&r=${Date.now()}`));
  wireDocs('lease', l.id, () => go(`#/app/leases/${l.id}?tab=documents&r=${Date.now()}`));
  const le = document.getElementById('lease-edit');
  if (le) le.onsubmit = (e) => { e.preventDefault(); busy(le.querySelector('[type=submit]'), async () => { await api(`/api/leases/${l.id}`, { method: 'PATCH', body: formValues(le) }); toast('Lease details saved'); }); };
  document.getElementById('renew')?.addEventListener('click', () => dialog({
    title: 'Renew lease', confirm: 'Renew',
    body: `<div class="stack">${field('New end date', `<input type="date" name="end_date" min="${l.end_date}" required>`)}${field('Monthly rent from the next new month (৳)', `<input type="number" name="monthly_rent" value="${l.monthly_rent}" min="0" step="500">`, { hint: 'Charges already created keep their amount.' })}</div>`,
    onConfirm: async (v) => { await api(`/api/leases/${l.id}`, { method: 'PATCH', body: { action: 'renew', ...v } }); toast('Lease renewed'); go(`#/app/leases/${l.id}?tab=rent&r=${Date.now()}`); },
  }).then(() => {}));
  for (const act of ['end', 'terminate']) document.getElementById(act)?.addEventListener('click', () => dialog({
    title: act === 'end' ? 'End this lease?' : 'Terminate this lease early?', danger: act === 'terminate', confirm: act === 'end' ? 'End lease' : 'Terminate',
    body: `<p>Rent charges after the end month that have no payments will be removed. Recorded payments and documents are kept.</p>${field('End date', `<input type="date" name="end_date" value="${state.meta.today}">`)}`,
    onConfirm: async (v) => { await api(`/api/leases/${l.id}`, { method: 'PATCH', body: { action: act, ...v } }); toast(act === 'end' ? 'Lease ended' : 'Lease terminated'); go(`#/app/leases/${l.id}?r=${Date.now()}`); },
  }));
});

function chargesTable(charges, { isLL, showLease = false }) {
  if (!charges.length) return `<div class="panel">${emptyState('No rent charges yet', 'Charges are created for each month of the lease.')}</div>`;
  return `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Month</th>${showLease ? '<th>Tenant / property</th>' : ''}<th>Due date</th><th class="num">Rent</th><th class="num">Received</th><th class="num">Balance</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${charges.map((c) => `<tr><td class="cell-title">${esc(c.period_label)}</td>
      ${showLease ? `<td data-label="Tenant"><a href="#/app/leases/${c.lease_id}">${esc(c.tenant_name)}</a><div class="cell-sub">${esc(c.property_title)}${c.unit_label ? ' · ' + esc(c.unit_label) : ''}</div></td>` : ''}
      <td data-label="Due">${fmtDate(c.due_date)}</td><td class="num" data-label="Rent">${taka(c.amount)}</td><td class="num" data-label="Received">${taka(c.paid)}${c.pending ? `<div class="cell-sub">+${taka(c.pending)} awaiting confirmation</div>` : ''}</td>
      <td class="num" data-label="Balance">${c.balance ? taka(c.balance) : '—'}</td>
      <td data-label="Status">${c.paid > 0 && c.balance > 0 && c.status !== 'paid' ? badge(c.status, c.status === 'overdue' ? `Overdue · part paid` : 'Part paid') : badge(c.status)}${c.status === 'overdue' ? `<div class="cell-sub">${c.days_overdue} days</div>` : ''}</td>
      <td class="actions-cell"><div class="row-actions">${c.status !== 'paid' && c.status !== 'waived' && c.balance > 0 ? `<button class="btn btn-secondary btn-sm" data-pay-charge="${c.id}" data-lease-id="${c.lease_id}">${isLL ? 'Record payment' : 'Report payment'}</button>` : ''}
        ${isLL && c.status !== 'paid' && !c.paid ? `<button class="btn btn-ghost btn-sm" data-waive="${c.id}" data-w="${c.waived ? 0 : 1}">${c.waived ? 'Undo waive' : 'Waive'}</button>` : ''}</div></td></tr>`).join('')}
  </tbody></table></div>`;
}
function wireChargeActions(lease, charges, isLL, reload) {
  app().querySelectorAll('[data-pay-charge]').forEach((b) => (b.onclick = () => {
    const c = charges.find((x) => x.id === Number(b.dataset.payCharge));
    recordPaymentDrawer(lease || { id: c.lease_id, tenant_name: c.tenant_name }, charges.filter((x) => x.lease_id === c.lease_id), c.id, reload);
  }));
  app().querySelectorAll('[data-waive]').forEach((b) => (b.onclick = async () => {
    const waive = b.dataset.w === '1';
    if (waive && !(await confirmDialog('Waive this month’s rent?', 'The charge will be marked as waived and will not count as owed. You can undo this.', 'Waive'))) return;
    await busy(b, async () => { await api(`/api/charges/${b.dataset.waive}/waive`, { method: 'POST', body: { waived: waive } }); toast(waive ? 'Rent waived' : 'Waiver removed'); reload ? reload() : go(location.hash.replace(/&r=\d+/, '') + `&r=${Date.now()}`); });
  }));
}
function paymentsTable(payments, { isLL, showLease = false }) {
  if (!payments.length) return `<div class="panel">${emptyState('No payments recorded', isLL ? 'Payments you record, or that your tenant reports, will appear here.' : 'Payments recorded by your landlord or reported by you will appear here.')}</div>`;
  return `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Date</th>${showLease ? '<th>Tenant</th>' : ''}<th>For</th><th class="num">Amount</th><th>Method</th><th>Reference</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${payments.map((p) => `<tr><td class="cell-title">${fmtDate(p.paid_on)}</td>${showLease ? `<td data-label="Tenant">${esc(p.tenant_name)}<div class="cell-sub">${esc(p.property_title)}</div></td>` : ''}<td data-label="For">${esc(p.period_label)}</td><td class="num" data-label="Amount">${taka(p.amount)}</td>
      <td data-label="Method">${METHOD[p.method] || esc(p.method)}</td><td data-label="Reference"><span class="small">${esc(p.reference || '—')}</span>${p.note ? `<div class="cell-sub">${esc(p.note)}</div>` : ''}</td><td data-label="Status">${badge(p.status)}</td>
      <td class="actions-cell"><div class="row-actions">${isLL && p.status === 'pending' ? `<button class="btn btn-primary btn-sm" data-confirm-pay="${p.id}">Confirm</button><button class="btn btn-ghost btn-sm" data-reject-pay="${p.id}">Not received</button>` : ''}</div></td></tr>`).join('')}
  </tbody></table></div>`;
}
function wirePaymentActions(reload) {
  app().querySelectorAll('[data-confirm-pay]').forEach((b) => (b.onclick = () => busy(b, async () => { await api(`/api/payments/${b.dataset.confirmPay}`, { method: 'PATCH', body: { status: 'confirmed' } }); toast('Payment confirmed'); reload(); })));
  app().querySelectorAll('[data-reject-pay]').forEach((b) => (b.onclick = () => dialog({
    title: 'Mark payment as not received?', danger: true, confirm: 'Mark not received',
    body: `<p>The tenant will be notified so they can check the transaction.</p>${field('Note to tenant', '<textarea name="note" rows="3" placeholder="e.g. I could not find this transaction ID in my bKash statement."></textarea>', { optional: true })}`,
    onConfirm: async (v) => { await api(`/api/payments/${b.dataset.rejectPay}`, { method: 'PATCH', body: { status: 'rejected', note: v.note } }); toast('Payment marked as not received'); reload(); },
  })));
}

/** Record (landlord) or report (tenant) a payment. */
async function recordPaymentDrawer(lease, charges, chargeId, reload) {
  const isLL = state.user.role === 'landlord';
  let leases = lease ? [lease] : null;
  if (!leases) leases = (await api('/api/leases')).items.filter((l) => l.status === 'active');
  if (!leases.length) return toast('There are no active leases to record a payment for.', 'error');
  const chargeOpts = async (leaseId) => {
    const ch = charges && lease ? charges : (await api(`/api/leases/${leaseId}`)).charges;
    return ch.filter((c) => c.balance > 0 && c.status !== 'waived' && c.status !== 'paid').sort((a, b) => a.due_date.localeCompare(b.due_date));
  };
  const first = await chargeOpts(leases[0].id);
  const sel = chargeId ? first.find((c) => c.id === chargeId) : first[0];
  const { el } = drawer({
    title: isLL ? 'Record a payment' : 'Report a payment', submit: isLL ? 'Record payment' : 'Send to landlord',
    body: `<div class="stack">
      ${leases.length > 1 ? field('Lease', `<select name="lease" id="pay-lease">${options(leases.map((l) => [l.id, `${l.tenant_name} — ${l.property?.title || ''}`]), leases[0].id)}</select>`) : `<p class="small muted" style="margin:0">${esc(lease?.tenant_name || leases[0].tenant_name)} · ${esc(leases[0].property?.title || '')}</p>`}
      ${field('Apply to', `<select name="charge_id" id="pay-charge">${options([['', 'Oldest unpaid month first'], ...first.map((c) => [c.id, `${c.period_label} — ${taka(c.balance - c.pending)} remaining${c.status === 'overdue' ? ' (overdue)' : ''}`])], sel?.id ?? '')}</select>`, { hint: 'If the amount covers several months, it is split across the oldest unpaid months.' })}
      <div class="grid-2">${field('Amount (৳)', `<input type="number" name="amount" min="1" step="1" value="${sel ? sel.balance - sel.pending : ''}" required inputmode="numeric">`)}${field('Date paid', `<input type="date" name="paid_on" max="${state.meta.today}" value="${state.meta.today}" required>`)}</div>
      ${field('Method', `<select name="method">${options(Object.entries(METHOD), isLL ? 'cash' : 'bkash')}</select>`)}
      ${field('Transaction ID or reference', '<input type="text" name="reference" placeholder="e.g. 9JK2LM4XQ1">', { optional: isLL, hint: isLL ? '' : 'Required for mobile banking and bank payments so your landlord can match it.' })}
      ${field('Note', '<input type="text" name="note">', { optional: true })}
      ${isLL ? '' : `<div class="notice small">${icon('info')}<span>Your landlord will confirm the payment after checking it. Until then it shows as “Awaiting confirmation”. PropNest records payments; it does not transfer money.</span></div>`}
    </div>`,
    onSubmit: async (v, { close }) => {
      const leaseId = v.lease || leases[0].id;
      const r = await api(`/api/leases/${leaseId}/payments`, { method: 'POST', body: v });
      close(); toast(r.status === 'pending' ? 'Payment sent to your landlord for confirmation' : 'Payment recorded');
      reload ? reload() : go(location.hash.split('&r=')[0] + (location.hash.includes('?') ? '&' : '?') + `r=${Date.now()}`);
    },
  });
  const ls = el.querySelector('#pay-lease');
  if (ls) ls.onchange = async () => {
    const opts = await chargeOpts(Number(ls.value));
    el.querySelector('#pay-charge').innerHTML = options([['', 'Oldest unpaid month first'], ...opts.map((c) => [c.id, `${c.period_label} — ${taka(c.balance - c.pending)} remaining`])], opts[0]?.id ?? '');
    el.querySelector('[name=amount]').value = opts[0] ? opts[0].balance - opts[0].pending : '';
  };
}

// ---------------------------------------------------------------------------
// Rent ledger (landlord)
on('/app/rent', async (_, q) => {
  if (!guard(['landlord'])) return;
  wsPage('rent', { title: 'Rent ledger' }, loading());
  const { charges, pending } = await api('/api/rent/ledger');
  const st = q.status || 'open';
  const months = [...new Set(charges.map((c) => c.period))].sort().reverse();
  const mth = q.month || '';
  const filtered = charges.filter((c) => (mth ? c.period === mth : true) && (st === 'all' ? true : st === 'open' ? ['overdue', 'due'].includes(c.status) || (c.status === 'upcoming' && c.pending) : st === 'pending' ? c.pending > 0 : c.status === st));
  const count = (k) => charges.filter((c) => (k === 'open' ? ['overdue', 'due'].includes(c.status) : k === 'pending' ? c.pending > 0 : k === 'all' ? true : c.status === k)).length;
  const totalOutstanding = charges.filter((c) => c.status === 'overdue').reduce((s, c) => s + c.balance, 0);
  wsPage('rent', {
    title: 'Rent ledger', sub: `Monthly rent across all leases. ${totalOutstanding ? `<b style="color:var(--danger)">${taka(totalOutstanding)} overdue.</b>` : 'No overdue rent.'}`,
    actions: `<button class="btn btn-primary" id="rec">${icon('plus')} Record a payment</button>`,
  }, `
    ${pending.length ? `<section class="attention" style="margin-bottom:20px"><div class="panel-head"><h2 style="font-size:17px">Payments reported by tenants</h2><span class="small muted">Check your bKash, Nagad or bank statement, then confirm.</span></div>${paymentsTable(pending.map((p) => ({ ...p })), { isLL: true, showLease: true }).replace('class="panel table-wrap"', 'class="table-wrap"')}</section>` : ''}
    <div class="toolbar">
      <div class="tabs" role="tablist" style="margin:0;border:0">${[['open', 'Due & overdue'], ['overdue', 'Overdue'], ['pending', 'Awaiting confirmation'], ['paid', 'Paid'], ['upcoming', 'Upcoming'], ['all', 'All']].map(([k, t]) => `<a role="tab" href="#/app/rent${qs({ status: k, month: mth })}" aria-selected="${st === k}">${t} <span class="muted">${count(k)}</span></a>`).join('')}</div>
      <label class="sr-only" for="mth">Month</label><select id="mth" style="margin-left:auto">${options(months.map((m) => [m, charges.find((c) => c.period === m).period_label]), mth, { blank: 'All months' })}</select>
    </div>
    ${filtered.length ? chargesTable(filtered, { isLL: true, showLease: true }) : `<div class="panel">${emptyState('Nothing in this view', st === 'open' ? 'No rent is currently due or overdue.' : 'Try a different filter or month.')}</div>`}`);
  document.getElementById('mth').onchange = (e) => go('#/app/rent' + qs({ status: st, month: e.target.value }));
  document.getElementById('rec').onclick = () => recordPaymentDrawer();
  wireChargeActions(null, charges, true);
  wirePaymentActions(() => go(`#/app/rent${qs({ status: st, month: mth, r: Date.now() })}`));
});

// ---------------------------------------------------------------------------
// Tenant overview & payments
async function tenantOverview() {
  const { leases, charges, payments } = await api('/api/tenant/rent');
  const active = leases.filter((l) => l.status === 'active');
  const name = firstName();
  if (!active.length) {
    const [saved, bookings, offers] = await Promise.all([api('/api/saved'), api('/api/bookings'), api('/api/offers')]);
    const apps = offers.sent;
    return wsPage('', { title: `${greet()}, ${name}`, sub: todayLong(), actions: '<a class="btn btn-primary" href="#/properties?purpose=rent">Find a home to rent</a>' },
      `<div class="notice" style="margin-bottom:20px">${icon('info')}<span>No active lease is linked to your account yet. Apply to rent from any rental listing: when the landlord accepts, your lease, rent schedule and reminders appear here. If your landlord adds your lease directly, they should use <b>${esc(state.user.email)}</b>.</span></div>
      ${apps.length ? `<section class="panel" style="margin-bottom:20px"><div class="panel-head"><h2>Your rental applications</h2><a class="btn btn-text small" href="#/app/offers">All</a></div><ul class="timeline">${apps.slice(0, 5).map((o) => `<li style="grid-template-columns:1fr auto auto"><div><a href="#/property/${o.property_id}"><b>${esc(o.property_title)}</b></a><div class="small muted">${taka(o.amount)}/month from ${fmtDate(o.move_in)} · ${relTime(o.updated_at)}${o.response_note ? ` · ${esc(o.response_note)}` : ''}</div></div>${badge(o.status === 'submitted' ? 'offer_submitted' : o.status)}${o.status === 'countered' ? '<a class="btn btn-primary btn-sm" href="#/app/offers">Respond</a>' : o.lease_id ? `<a class="btn btn-primary btn-sm" href="#/app/leases/${o.lease_id}">Open lease</a>` : '<span></span>'}</li>`).join('')}</ul></section>` : ''}
      <div class="ws-grid"><section class="panel span-8"><div class="panel-head"><h2>Saved properties</h2><a class="btn btn-text small" href="#/app/saved">All</a></div><div class="panel-body">${saved.items.length ? `<div class="listing-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">${saved.items.slice(0, 4).map(listingCard).join('')}</div>` : '<p class="muted">Save properties while you search to compare them here.</p>'}</div></section>
      <section class="panel span-4"><div class="panel-head"><h2>Legal requests</h2></div>${bookingsMini(bookings.items)}</section></div>`);
  }
  const l = active[0];
  const myCharges = charges.filter((c) => c.lease_id === l.id);
  const overdue = myCharges.filter((c) => c.status === 'overdue');
  const next = [...myCharges].reverse().find((c) => !['paid', 'waived', 'overdue'].includes(c.status));
  const maint = (await api('/api/maintenance')).items;
  wsPage('', {
    title: `${greet()}, ${name}`, sub: todayLong(),
    actions: `<button class="btn btn-secondary" id="repair">${icon('wrench')} Report a repair</button><button class="btn btn-primary" id="report">${icon('wallet')} Report a payment</button>`,
  }, `<div class="ws-grid">
    ${overdue.length ? `<section class="attention span-12"><div class="panel-head"><h2 style="font-size:17px">Overdue rent</h2></div><ul>${overdue.map((c) => `<li>${badge('overdue')}<div class="what"><b>${esc(c.period_label)}: ${taka(c.balance)} outstanding</b><div class="small muted">Was due ${fmtDate(c.due_date)} · ${c.days_overdue} days ago${c.pending ? ` · ${taka(c.pending)} awaiting landlord confirmation` : ''}</div></div><button class="btn btn-secondary btn-sm" data-pay-charge="${c.id}" data-lease-id="${l.id}">Report payment</button></li>`).join('')}</ul></section>` : ''}
    <section class="panel span-7"><div style="display:grid;grid-template-columns:200px 1fr;gap:0" class="home-card">
      ${img(l.property?.photos?.[0], l.property?.title || '', 'style="width:100%;height:100%;min-height:200px;object-fit:cover;border-radius:12px 0 0 12px"')}
      <div class="panel-body"><span class="eyebrow" style="margin-bottom:8px">Your home</span><h2 style="font-size:20px">${esc(l.property?.title)}</h2><p class="muted small" style="margin:4px 0 14px">${esc([l.unit_label, l.property?.address, l.property?.area].filter(Boolean).join(', '))}</p>
        <dl class="kv small"><dt>Lease</dt><dd>${fmtDate(l.start_date)} – ${fmtDate(l.end_date)} ${l.expiring ? badge('expiring', `${l.days_left} days left`) : ''}</dd><dt>Rent</dt><dd>${taka(l.monthly_rent)}, due on day ${l.due_day}</dd><dt>Landlord</dt><dd>${esc(l.landlord?.name)} · ${esc(l.landlord?.phone || '')}</dd></dl>
        <a class="btn btn-text small" style="margin-top:12px" href="#/app/leases/${l.id}?tab=documents">Lease documents ${icon('arrowRight')}</a></div></div></section>
    <section class="panel span-5"><div class="metric">
      ${next ? `<div class="label">Next rent</div><div class="value">${taka(next.balance)}</div><div class="sub">${esc(next.period_label)} · due <b>${fmtDate(next.due_date)}</b> ${badge(next.pending ? 'pending' : next.status)}</div>` : '<div class="label">Next rent</div><div class="value">—</div><div class="sub">No upcoming rent on this lease.</div>'}
      <hr class="rule" style="margin:16px 0"><div class="label">Overdue balance</div><div class="value" style="font-size:24px;color:${l.outstanding ? 'var(--danger)' : 'inherit'}">${taka(l.outstanding)}</div>
      <div class="sub">${l.last_payment ? `Last confirmed payment ${taka(l.last_payment.amount)} on ${fmtDate(l.last_payment.paid_on)}` : 'No confirmed payments yet.'}</div></div></section>
    <section class="panel span-7"><div class="panel-head"><h2>Recent payments</h2><a class="btn btn-text small" href="#/app/payments">Full history</a></div>
      ${payments.length ? `<ul class="timeline">${payments.slice(0, 5).map((p) => `<li><div class="date"><b>${Number(p.paid_on.slice(8))}</b><small>${fmtDate(p.paid_on).split(' ')[1]}</small></div><div><b>${taka(p.amount)}</b> · ${METHOD[p.method] || p.method}<div class="small muted">${esc(p.period_label)}</div></div>${badge(p.status)}</li>`).join('')}</ul>` : emptyState('No payments yet', 'Payments will appear here once recorded.')}</section>
    <section class="panel span-5"><div class="panel-head"><h2>Repairs</h2><a class="btn btn-text small" href="#/app/maintenance">All</a></div>
      ${maint.length ? `<ul class="timeline">${maint.slice(0, 4).map((m) => `<li style="grid-template-columns:1fr auto"><div><b>${esc(m.title)}</b><div class="small muted">${relTime(m.created_at)}${m.response ? ' · ' + esc(m.response) : ''}</div></div>${badge(m.status)}</li>`).join('')}</ul>` : emptyState('No repair requests', 'Report a problem in your home and follow its progress here.')}</section>
  </div>`);
  document.getElementById('report').onclick = () => recordPaymentDrawer(l, myCharges);
  document.getElementById('repair').onclick = () => maintenanceDrawer(active);
  wireChargeActions(l, myCharges, false);
}
export function bookingsMini(items) {
  return items.length ? `<ul class="timeline">${items.slice(0, 4).map((b) => `<li style="grid-template-columns:1fr auto"><div><a href="#/app/bookings?open=${b.id}"><b>${esc(b.topic)}</b></a><div class="small muted">${esc(state.user.role === 'lawyer' ? b.client_name : b.lawyer_name)} · ${b.kind === 'consultation' ? 'Consultation' : 'Document review'}</div></div>${badge(b.status)}</li>`).join('')}</ul>`
    : emptyState('No legal requests', 'Need an agreement checked? Find a property lawyer.', '<a class="btn btn-secondary btn-sm" href="#/lawyers">Find a lawyer</a>');
}

on('/app/payments', async () => {
  if (!guard(['tenant'])) return;
  wsPage('payments', { title: 'Rent & payments' }, loading());
  const { leases, charges, payments } = await api('/api/tenant/rent');
  const active = leases.filter((l) => l.status === 'active');
  wsPage('payments', {
    title: 'Rent & payments', sub: 'Your rent schedule, what is due and every payment recorded.',
    actions: active.length ? `<button class="btn btn-primary" id="report">${icon('wallet')} Report a payment</button>` : '',
  }, leases.length ? `<h2 style="font-size:18px;margin-bottom:12px">Rent schedule</h2>${chargesTable(charges, { isLL: false })}
      <h2 style="font-size:18px;margin:28px 0 12px">Payment history</h2>${paymentsTable(payments, { isLL: false })}`
    : `<div class="panel">${emptyState('No lease linked yet', 'When your landlord adds your lease using your account email, your rent schedule will appear here.')}</div>`);
  document.getElementById('report')?.addEventListener('click', () => recordPaymentDrawer(active[0], charges.filter((c) => c.lease_id === active[0].id)));
  wireChargeActions(active[0], charges, false);
});

// ---------------------------------------------------------------------------
// Maintenance (landlord + tenant)
async function maintenanceDrawer(tenantLeases) {
  const isTenant = state.user.role === 'tenant';
  let props = [], leases = tenantLeases;
  if (isTenant && !leases) leases = (await api('/api/leases')).items.filter((l) => l.status === 'active');
  if (!isTenant) props = (await api('/api/my/properties')).items;
  if (isTenant && !leases.length) return toast('You need an active lease to report a repair.', 'error');
  drawer({
    title: isTenant ? 'Report a repair' : 'New maintenance task', submit: isTenant ? 'Send to landlord' : 'Add task',
    body: `<div class="stack">
      ${isTenant ? (leases.length > 1 ? field('Home', `<select name="lease_id">${options(leases.map((l) => [l.id, l.property?.title]), leases[0].id)}</select>`) : `<input type="hidden" name="lease_id" value="${leases[0].id}">`) : field('Property', `<select name="property_id">${options(props.map((p) => [p.id, p.title]))}</select>`)}
      ${field('What needs fixing?', '<input type="text" name="title" placeholder="e.g. Kitchen sink leaking" required>')}
      ${field('Details', '<textarea name="description" rows="4" placeholder="Where is the problem, when did it start, and when can someone visit?"></textarea>', { optional: true })}
      <div class="field"><span class="label">Priority</span><div class="chips">${[['low', 'Low — can wait'], ['medium', 'Medium'], ['high', 'High — urgent or unsafe']].map(([v, t]) => `<label class="chip-check"><input type="radio" name="priority" value="${v}" ${v === 'medium' ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
    </div>`,
    onSubmit: async (v, { close }) => { await api('/api/maintenance', { method: 'POST', body: v }); close(); toast(isTenant ? 'Request sent to your landlord' : 'Task added'); go(`#/app/maintenance?r=${Date.now()}`); },
  });
}
on('/app/maintenance', async (_, q) => {
  if (!guard(['landlord', 'tenant'])) return;
  const isLL = state.user.role === 'landlord';
  wsPage('maintenance', { title: isLL ? 'Maintenance' : 'Repairs' }, loading());
  const { items } = await api('/api/maintenance');
  const st = q.status || 'open';
  const shown = items.filter((m) => (st === 'all' ? true : st === 'open' ? ['open', 'in_progress'].includes(m.status) : ['resolved', 'cancelled'].includes(m.status)));
  wsPage('maintenance', {
    title: isLL ? 'Maintenance' : 'Repairs', sub: isLL ? 'Repair requests from tenants and tasks you track yourself.' : 'Report problems in your home and follow their progress.',
    actions: `<button class="btn btn-primary" id="new-m">${icon('plus')} ${isLL ? 'New task' : 'Report a repair'}</button>`,
  }, `<div class="tabs" role="tablist">${[['open', 'Open'], ['closed', 'Closed'], ['all', 'All']].map(([k, t]) => `<a role="tab" href="#/app/maintenance?status=${k}" aria-selected="${st === k}">${t}</a>`).join('')}</div>
    ${shown.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Request</th><th>Property</th><th>Priority</th><th>Status</th><th>Reported</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${shown.map((m) => `<tr><td><div class="cell-title">${esc(m.title)}</div>${m.description ? `<div class="cell-sub" style="max-width:360px">${esc(m.description)}</div>` : ''}${m.response ? `<div class="cell-sub" style="max-width:360px"><b>Update:</b> ${esc(m.response)}</div>` : ''}</td>
        <td data-label="Property">${esc(m.property_title)}<div class="cell-sub">${esc([m.unit_label, isLL ? m.tenant_name : ''].filter(Boolean).join(' · '))}</div></td>
        <td data-label="Priority">${badge(m.priority)}</td><td data-label="Status">${badge(m.status)}</td><td data-label="Reported">${relTime(m.created_at)}<div class="cell-sub">${esc(m.reported_by_name || '')}</div></td>
        <td class="actions-cell"><div class="row-actions">${isLL && ['open', 'in_progress'].includes(m.status) ? `<button class="btn btn-secondary btn-sm" data-upd="${m.id}">Update</button>` : ''}${!isLL && m.status === 'open' ? `<button class="btn btn-ghost btn-sm" data-cancel-m="${m.id}">Cancel</button>` : ''}</div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="panel">${emptyState(st === 'open' ? 'No open requests' : 'Nothing here', isLL ? 'Requests from your tenants will appear here.' : 'If something in your home needs fixing, report it to your landlord here.')}</div>`}`);
  document.getElementById('new-m').onclick = () => maintenanceDrawer();
  app().querySelectorAll('[data-upd]').forEach((b) => (b.onclick = () => {
    const m = items.find((x) => x.id === Number(b.dataset.upd));
    dialog({
      title: m.title, confirm: 'Save update',
      body: `<div class="stack">${field('Status', `<select name="status">${options([['open', 'Open'], ['in_progress', 'In progress'], ['resolved', 'Resolved'], ['cancelled', 'Cancelled']], m.status)}</select>`)}${field('Message to tenant', `<textarea name="response" rows="3" placeholder="e.g. Plumber will visit on Saturday at 10am.">${esc(m.response || '')}</textarea>`, { optional: true })}</div>`,
      onConfirm: async (v) => { await api(`/api/maintenance/${m.id}`, { method: 'PATCH', body: v }); toast('Request updated'); go(`#/app/maintenance?status=${st}&r=${Date.now()}`); },
    });
  }));
  app().querySelectorAll('[data-cancel-m]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmDialog('Cancel this request?', 'Your landlord will see it as cancelled.', 'Cancel request', true))) return;
    busy(b, async () => { await api(`/api/maintenance/${b.dataset.cancelM}`, { method: 'PATCH', body: { status: 'cancelled' } }); toast('Request cancelled'); go(`#/app/maintenance?r=${Date.now()}`); });
  }));
});

// ---------------------------------------------------------------------------
// Income & expenses (landlord)
const ymd = (d) => d.toISOString().slice(0, 10);
function periodRange(key) {
  const t = new Date(state.meta.today + 'T00:00:00Z'); const y = t.getUTCFullYear(); const m = t.getUTCMonth();
  const start = (mm, yy = y) => new Date(Date.UTC(yy, mm, 1));
  if (key === 'this_month') return [ymd(start(m)), state.meta.today];
  if (key === 'last_month') return [ymd(start(m - 1)), ymd(new Date(Date.UTC(y, m, 0)))];
  if (key === '3m') return [ymd(start(m - 2)), state.meta.today];
  if (key === 'ytd') return [`${y}-01-01`, state.meta.today];
  return [ymd(start(m - 5)), state.meta.today];
}
on('/app/finances', async (_, q) => {
  if (!guard(['landlord'])) return;
  wsPage('finances', { title: 'Income & expenses' }, loading());
  const key = q.period || '6m';
  const [from, to] = q.from && q.to ? [q.from, q.to] : periodRange(key);
  const [rep, exps, overview, props] = await Promise.all([api(`/api/finance/report${qs({ from, to })}`), api('/api/expenses'), api('/api/landlord/overview'), api('/api/my/properties')]);
  const chart = incomeExpenseChart(overview.series, { id: 'fin-chart' });
  const inRange = exps.items.filter((e) => e.spent_on >= from && e.spent_on <= to);
  wsPage('finances', {
    title: 'Income & expenses', sub: `Built from the payments and expenses you have recorded · ${fmtDate(from)} – ${fmtDate(to)}`,
    actions: `<button class="btn btn-secondary" id="add-exp">${icon('plus')} Add expense</button><button class="btn btn-secondary" onclick="window.print()">Print</button>`,
  }, `<div class="toolbar"><div class="segmented" role="group" aria-label="Reporting period">${[['this_month', 'This month'], ['last_month', 'Last month'], ['3m', '3 months'], ['6m', '6 months'], ['ytd', 'This year']].map(([k, t]) => `<a href="#/app/finances?period=${k}" aria-current="${!q.from && key === k ? 'page' : 'false'}">${t}</a>`).join('')}</div>
      <form id="custom" class="btn-row" style="margin-left:auto"><label class="sr-only" for="cf">From</label><input id="cf" type="date" name="from" value="${from}"><span class="muted">to</span><label class="sr-only" for="ct">To</label><input id="ct" type="date" name="to" value="${to}"><button class="btn btn-secondary btn-sm" type="submit">Apply</button></form></div>
    <div class="ws-grid">
      <section class="panel span-12" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr))" id="totals">
        <div class="metric"><div class="label">Rent received</div><div class="value">${taka(rep.income)}</div><div class="sub">Confirmed payments</div></div>
        <div class="metric" style="border-left:1px solid var(--stone-200)"><div class="label">Expenses</div><div class="value">${taka(rep.expenses)}</div><div class="sub">${inRange.length} recorded</div></div>
        <div class="metric" style="border-left:1px solid var(--stone-200)"><div class="label">Net of recorded expenses</div><div class="value">${taka(rep.net)}</div></div>
        <div class="metric" style="border-left:1px solid var(--stone-200)"><div class="label">Collection rate</div><div class="value">${rep.collectionRate == null ? '—' : rep.collectionRate + '%'}</div><div class="sub">of ${taka(rep.charged)} rent due in period</div></div>
      </section>
      <section class="panel span-8"><div class="panel-head"><h2>Last 6 months</h2></div>${chart.html}</section>
      <section class="panel span-4"><div class="panel-head"><h2>Summary</h2><span class="ai-label">${icon('spark')} Assistant</span></div><div class="panel-body">
        <p class="small muted">A plain-language summary of the figures recorded for this period. The figures on this page are the source of truth.</p>
        <button class="btn btn-secondary" id="ai-sum">Summarise this period</button><div id="ai-out" style="margin-top:14px"></div></div></section>
      <section class="panel span-6"><div class="panel-head"><h2>By property</h2></div>${rep.byProperty.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Property</th><th class="num">Received</th><th class="num">Expenses</th><th class="num">Net</th></tr></thead><tbody>${rep.byProperty.map((r) => `<tr><td>${esc(r.title)}</td><td class="num">${taka(r.income)}</td><td class="num">${taka(r.expenses)}</td><td class="num"><b>${taka(r.net)}</b></td></tr>`).join('')}</tbody></table></div>` : emptyState('No activity in this period', 'Record payments and expenses to see a breakdown.')}</section>
      <section class="panel span-6"><div class="panel-head"><h2>Expenses by category</h2></div>${rep.byCategory.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Category</th><th class="num">Amount</th><th class="num">Share</th></tr></thead><tbody>${rep.byCategory.map((c) => `<tr><td>${esc(c.category)}</td><td class="num">${taka(c.amount)}</td><td class="num">${Math.round((c.amount / rep.expenses) * 100)}%</td></tr>`).join('')}</tbody></table></div>` : emptyState('No expenses in this period', 'Add expenses such as service charge, repairs or holding tax.')}</section>
      <section class="panel span-12"><div class="panel-head"><h2>Expense records</h2><span class="small muted">${inRange.length} in period</span></div>${inRange.length ? `<div class="table-wrap"><table class="data stack-sm-table"><thead><tr><th>Date</th><th>Category</th><th>Property</th><th>Note</th><th class="num">Amount</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${inRange.map((e) => `<tr><td class="cell-title">${fmtDate(e.spent_on)}</td><td data-label="Category">${esc(e.category)}</td><td data-label="Property">${esc(e.property_title || 'All / general')}</td><td data-label="Note">${esc(e.note || '')}</td><td class="num" data-label="Amount">${taka(e.amount)}</td><td class="actions-cell"><div class="row-actions"><button class="btn btn-ghost btn-sm" data-del-exp="${e.id}" aria-label="Delete expense">${icon('trash')}</button></div></td></tr>`).join('')}</tbody></table></div>` : emptyState('No expenses recorded', 'Expenses you add will be listed here.')}</section>
    </div>
    <style>@media (max-width: 900px){ #totals{ grid-template-columns:1fr 1fr !important; } }</style>`);
  chart.wire(app());
  document.getElementById('custom').onsubmit = (e) => { e.preventDefault(); const v = formValues(e.target); go('#/app/finances' + qs(v)); };
  document.getElementById('ai-sum').onclick = (e) => busy(e.currentTarget, async () => {
    const r = await api('/api/finance/summary', { method: 'POST', body: { from, to } });
    document.getElementById('ai-out').innerHTML = `<div class="ai-box">${esc(r.summary.text)}</div><p class="xsmall muted" style="margin:8px 0 0">${r.summary.source === 'ai' ? 'Written by AI from the recorded figures above. Check it against the figures.' : 'Generated from a template using the recorded figures above (AI is not configured on this server).'}</p>`;
  });
  document.getElementById('add-exp').onclick = () => drawer({
    title: 'Add expense', submit: 'Add expense',
    body: `<div class="stack">${field('Category', `<select name="category">${options(state.meta.expense_categories)}</select>`)}
      <div class="grid-2">${field('Amount (৳)', '<input type="number" name="amount" min="1" required>')}${field('Date', `<input type="date" name="spent_on" value="${state.meta.today}" max="${state.meta.today}" required>`)}</div>
      ${field('Property', `<select name="property_id">${options(props.items.map((p) => [p.id, p.title]), '', { blank: 'General / all properties' })}</select>`)}
      ${field('Note', '<input type="text" name="note">', { optional: true })}</div>`,
    onSubmit: async (v, { close }) => { await api('/api/expenses', { method: 'POST', body: v }); close(); toast('Expense added'); go(location.hash.split('&r=')[0] + (location.hash.includes('?') ? '&' : '?') + `r=${Date.now()}`); },
  });
  app().querySelectorAll('[data-del-exp]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmDialog('Delete this expense?', 'It will be removed from your reports. This cannot be undone.', 'Delete', true))) return;
    busy(b, async () => { await api(`/api/expenses/${b.dataset.delExp}`, { method: 'DELETE' }); toast('Expense deleted'); go(location.hash.split('&r=')[0] + (location.hash.includes('?') ? '&' : '?') + `r=${Date.now()}`); });
  }));
});

// ---------------------------------------------------------------------------
// Documents panel (lease / booking) — access shown next to the upload action
export function docsPanel(scope, scopeId, docs, accessText, { canUpload = true } = {}) {
  return `<div class="panel"><div class="panel-head"><h2>Documents</h2><span class="access">${icon('lock')} ${accessText}</span></div><div class="panel-body">
    ${docs.length ? docs.map((d) => `<div class="doc-row"><span class="ficon">${esc((d.filename.split('.').pop() || 'file').slice(0, 4).toUpperCase())}</span><div><b class="small">${esc(d.filename)}</b><div class="xsmall muted">Uploaded by ${esc(d.owner_name || 'you')} · ${relTime(d.created_at)}${d.size ? ` · ${Math.max(1, Math.round(d.size / 1024))} KB` : ''}</div></div>
      <div class="row-actions"><a class="btn btn-secondary btn-sm" href="/api/documents/${d.id}/download">${icon('download')} Download</a>${d.owner_id === state.user.id ? `<button class="btn btn-ghost btn-sm" data-del-doc="${d.id}" aria-label="Delete ${esc(d.filename)}">${icon('trash')}</button>` : ''}</div></div>`).join('') : '<p class="muted small" style="margin:0 0 12px">No documents shared yet.</p>'}
    ${canUpload ? `<div class="dropzone" style="padding:20px;margin-top:14px"><label class="btn btn-secondary btn-sm" style="cursor:pointer" for="doc-${scope}">${icon('upload')} Upload a document</label><input class="sr-only" type="file" id="doc-${scope}" data-doc-scope="${scope}" data-doc-id="${scopeId}" accept=".pdf,.doc,.docx,image/jpeg,image/png,image/webp">
      <p class="xsmall muted" style="margin:8px 0 0">PDF, Word or image, up to 10 MB. ${accessText}</p><div class="doc-progress small" aria-live="polite"></div></div>` : ''}
  </div></div>`;
}
export function wireDocs(scope, scopeId, reload) {
  const input = app().querySelector(`[data-doc-scope="${scope}"]`) || document.querySelector(`[data-doc-scope="${scope}"]`);
  if (input) input.onchange = async () => {
    const f = input.files[0]; if (!f) return;
    const prog = input.parentElement.querySelector('.doc-progress'); prog.textContent = `Uploading ${f.name}…`;
    try { await api('/api/documents', { method: 'POST', body: { scope, scope_id: scopeId, name: f.name, data: await fileToDataUrl(f) } }); toast('Document uploaded'); reload(); }
    catch (e) { prog.textContent = ''; toast(e.message, 'error'); }
  };
  document.querySelectorAll('[data-del-doc]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmDialog('Delete this document?', 'It will no longer be available to anyone with access to this record.', 'Delete', true))) return;
    busy(b, async () => { await api(`/api/documents/${b.dataset.delDoc}`, { method: 'DELETE' }); toast('Document deleted'); reload(); });
  }));
}

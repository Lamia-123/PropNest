// Workspace pages for buyers, sellers, agents, developers, lawyers and administrators, plus shared pages.
import {
  state, api, qs, esc, taka, takaShort, fmtDate, relTime, icon, img, badge, sampleBadge, toast, dialog, confirmDialog, drawer,
  field, options, wireLabels, on, go, formValues, fileToDataUrl, busy, label, initials, ROLE_LABEL,
} from './core.js';
import { wsPage, guard, loading, emptyState, bookingsMini, docsPanel, wireDocs, firstName } from './workspace.js';
import { listingCard, priceLine } from './public.js';

const app = () => document.getElementById('app');
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const todayLong = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const reload = () => { const [path, query = ''] = location.hash.split('?'); const params = new URLSearchParams(query); params.set('r', Date.now()); go(`${path}?${params}`); };

// ---------------------------------------------------------------------------
// Overviews
export async function overview(role) {
  const first = firstName();
  if (role === 'buyer') {
    const [saved, inq, bk, offers, views, deals] = await Promise.all([api('/api/saved'), api('/api/inquiries'), api('/api/bookings'), api('/api/offers'), api('/api/viewings'), api('/api/deals')]);
    const activeDeals = deals.items.filter((d) => d.status === 'in_progress');
    const attention = [
      ...offers.sent.filter((o) => o.status === 'countered').map((o) => `<li>${badge('countered')}<div class="what"><b>${esc(o.owner_name)}</b> countered at ${taka(o.counter_amount)}<div class="small muted">${esc(o.property_title)} · you offered ${taka(o.amount)}</div></div><a class="btn btn-primary btn-sm" href="#/app/offers?tab=sent">Respond</a></li>`),
      ...inq.sent.filter((i) => i.last_message && i.last_message.sender_id !== state.user.id && i.status !== 'closed').map((i) => `<li>${badge('replied', 'New reply')}<div class="what"><b>${esc(i.to_name)}</b> replied<div class="small muted">${esc(i.property_title)} · “${esc(i.last_message.body.slice(0, 90))}”</div></div><a class="btn btn-secondary btn-sm" href="#/app/inquiries/${i.id}">Open</a></li>`),
      ...views.outgoing.filter((v) => v.status === 'confirmed').map((v) => `<li>${badge('scheduled', 'Viewing confirmed')}<div class="what"><b>${fmtDate(v.view_date)} at ${esc(v.view_time)}</b><div class="small muted">${esc(v.property_title)}${v.owner_note ? ` · ${esc(v.owner_note)}` : ''}</div></div><a class="btn btn-secondary btn-sm" href="#/app/viewings">Details</a></li>`),
    ];
    return wsPage('', { title: `${greet()}, ${first}`, sub: todayLong(), actions: '<a class="btn btn-primary" href="#/properties?purpose=sale">Search properties</a>' }, `<div class="ws-grid">
      ${attention.length ? `<section class="attention span-12"><div class="panel-head"><h2 style="font-size:17px">Needs your attention</h2></div><ul>${attention.join('')}</ul></section>` : ''}
      ${activeDeals.map((d) => `<section class="panel span-12"><div class="panel-body deal-strip">
        <div><span class="eyebrow">Purchase in progress</span><h2 style="font-size:20px;margin-top:4px"><a href="#/app/deals/${d.id}">${esc(d.property.title)}</a></h2><div class="small muted">${taka(d.price)} (${takaShort(d.price)}) · from ${esc(d.seller.name)} · next: ${esc(d.steps.find((s) => !s.done)?.label || 'seller to confirm completion')}</div></div>
        <div><div class="progress"><span style="width:${Math.round((d.progress.done / d.progress.total) * 100)}%"></span></div><div class="xsmall muted">${d.progress.done} of ${d.progress.total} steps</div></div>
        <a class="btn btn-primary" href="#/app/deals/${d.id}">Open sale</a></div></section>`).join('')}
      <section class="panel span-8"><div class="panel-head"><h2>Saved properties</h2><a class="btn btn-text small" href="#/app/saved">All ${saved.items.length}</a></div><div class="panel-body">${saved.items.length ? `<div class="listing-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">${saved.items.slice(0, 4).map(listingCard).join('')}</div>` : emptyState('Nothing saved yet', 'Tap the heart on any listing to keep it here.')}</div></section>
      <div class="span-4 stack">
        <section class="panel"><div class="panel-head"><h2>Your offers</h2><a class="btn btn-text small" href="#/app/offers?tab=sent">All</a></div>${offers.sent.length ? `<ul class="timeline">${offers.sent.slice(0, 4).map((o) => `<li style="grid-template-columns:1fr auto"><div><a href="#/app/offers?tab=sent"><b>${esc(o.property_title)}</b></a><div class="small muted">${taka(o.amount)} · ${relTime(o.updated_at)}</div></div>${badge(o.status === 'submitted' ? 'offer_submitted' : o.status)}</li>`).join('')}</ul>` : emptyState('No offers yet', 'Make an offer from a property page after viewing it.')}</section>
        <section class="panel"><div class="panel-head"><h2>Messages</h2><a class="btn btn-text small" href="#/app/inquiries">All</a></div>${inq.sent.length ? `<ul class="timeline">${inq.sent.slice(0, 4).map((i) => `<li style="grid-template-columns:1fr auto"><div><a href="#/app/inquiries/${i.id}"><b>${esc(i.property_title)}</b></a><div class="small muted">with ${esc(i.to_name)} · ${relTime(i.updated_at)}</div></div>${badge(i.status)}</li>`).join('')}</ul>` : emptyState('No messages yet', 'Contact an owner or agent from any listing page.')}</section>
        <section class="panel"><div class="panel-head"><h2>Legal requests</h2></div>${bookingsMini(bk.items)}</section></div></div>`);
  }
  if (['seller', 'agent', 'developer'].includes(role)) {
    const [props, inq, subs, offers, views, deals] = await Promise.all([api('/api/my/properties'), api('/api/inquiries'), api('/api/subscriptions'), api('/api/offers'), api('/api/viewings'), api('/api/deals')]);
    const open = inq.received.filter((i) => i.status === 'open');
    const newOffers = offers.received.filter((o) => o.status === 'submitted');
    const viewReq = views.incoming.filter((v) => v.status === 'requested');
    const activeDeals = deals.items.filter((d) => d.status === 'in_progress');
    const live = props.items.filter((p) => p.status === 'published');
    const review = props.items.filter((p) => ['pending', 'rejected'].includes(p.status));
    const pkg = subs.items.find((s) => s.status === 'active' && s.kind !== 'featured_listing');
    return wsPage('', { title: `${greet()}, ${first}`, sub: `${todayLong()} · ${live.length} live listing${live.length === 1 ? '' : 's'}${pkg ? ` · ${esc(label(pkg.plan))} active until ${fmtDate(pkg.period_end)}` : ''}`, actions: `<a class="btn btn-primary" href="#/list-property">${icon('plus')} New listing</a>` }, `<div class="ws-grid">
      ${open.length || review.length || newOffers.length || viewReq.length ? `<section class="attention span-12"><div class="panel-head"><h2 style="font-size:17px">Needs attention</h2></div><ul>
        ${newOffers.map((o) => `<li>${badge('offer_submitted', o.kind === 'rental' ? 'New application' : 'New offer')}<div class="what"><b>${esc(o.buyer_name)}</b> offered ${taka(o.amount)}${o.kind === 'rental' ? '/month' : ` (${takaShort(o.amount)})`}<div class="small muted">${esc(o.property_title)} · listed at ${o.kind === 'rental' ? taka(o.list_price) : takaShort(o.list_price)} · ${relTime(o.created_at)}</div></div><a class="btn btn-primary btn-sm" href="#/app/offers">Review</a></li>`).join('')}
        ${viewReq.map((v) => `<li>${badge('requested', 'Viewing request')}<div class="what"><b>${esc(v.requester_name)}</b> wants to visit ${fmtDate(v.view_date)} at ${esc(v.view_time)}<div class="small muted">${esc(v.property_title)}${v.note ? ` · “${esc(v.note)}”` : ''}</div></div><a class="btn btn-secondary btn-sm" href="#/app/viewings">Respond</a></li>`).join('')}
        ${open.map((i) => `<li>${badge('open', 'New message')}<div class="what"><b>${esc(i.from_name)}</b> about ${esc(i.property_title)}<div class="small muted">“${esc((i.last_message?.body || i.message).slice(0, 110))}” · ${relTime(i.updated_at)}</div></div><a class="btn btn-secondary btn-sm" href="#/app/inquiries/${i.id}">Reply</a></li>`).join('')}
        ${review.map((p) => `<li>${badge(p.status === 'pending' ? 'listing_pending' : 'listing_rejected')}<div class="what"><b>${esc(p.title)}</b><div class="small muted">${p.status === 'pending' ? 'Waiting for review before it is published.' : esc(p.review_note || 'Changes requested by the review team.')}</div></div>${p.status === 'rejected' ? `<a class="btn btn-secondary btn-sm" href="#/list-property?edit=${p.id}">Edit</a>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${activeDeals.map((d) => `<section class="panel span-12"><div class="panel-body deal-strip">
        <div><span class="eyebrow">Sale in progress</span><h2 style="font-size:20px;margin-top:4px"><a href="#/app/deals/${d.id}">${esc(d.property.title)}</a></h2><div class="small muted">${taka(d.price)} (${takaShort(d.price)}) · buyer ${esc(d.buyer.name)} · next: ${esc(d.steps.find((s) => !s.done)?.label || 'confirm completion')}</div></div>
        <div><div class="progress"><span style="width:${Math.round((d.progress.done / d.progress.total) * 100)}%"></span></div><div class="xsmall muted">${d.progress.done} of ${d.progress.total} steps</div></div>
        <a class="btn btn-primary" href="#/app/deals/${d.id}">Open sale</a></div></section>`).join('')}
      <section class="panel span-12"><div class="panel-head"><h2>Listing performance</h2><a class="btn btn-text small" href="#/app/listings">Manage listings</a></div>
        ${props.items.length ? `<div class="table-wrap"><table class="data stack-sm-table"><thead><tr><th>Listing</th><th>Status</th><th class="num">Price</th><th class="num">Messages</th><th class="num">Offers</th><th class="num">Saves</th></tr></thead><tbody>${props.items.map((p) => `<tr><td><div class="prop-row">${img(p.photos[0], '')}<div><a class="cell-title" href="#/property/${p.id}">${esc(p.title)}</a><div class="cell-sub">${esc(p.area)} · ${esc(p.ref)}${p.featured ? ' · Featured' : ''}</div></div></div></td><td data-label="Status">${badge(p.status === 'pending' ? 'listing_pending' : p.status === 'rejected' ? 'listing_rejected' : p.status)}${p.deal?.status === 'in_progress' ? ' ' + badge('under_offer') : ''}</td><td class="num" data-label="Price">${p.purpose === 'rent' ? taka(p.price) + '/mo' : takaShort(p.price)}</td><td class="num" data-label="Messages">${p.inquiries}</td><td class="num" data-label="Offers">${p.open_offers ? `<a href="#/app/offers">${p.open_offers} open</a>` : '0'}</td><td class="num" data-label="Saves">${p.saves}</td></tr>`).join('')}</tbody></table></div>`
          : emptyState('No listings yet', 'Create your first listing to start receiving inquiries.', '<a class="btn btn-primary" href="#/list-property">Create listing</a>')}
        <p class="small muted" style="padding:12px 20px;margin:0;border-top:1px solid var(--stone-200)">Saves, messages and offers are counted on PropNest only. Page views are not tracked.</p></section>
    </div>`);
  }
  if (role === 'lawyer') {
    const [{ profile }, bk] = await Promise.all([api('/api/lawyer/profile'), api('/api/bookings')]);
    const req = bk.items.filter((b) => b.status === 'requested'); const sched = bk.items.filter((b) => b.status === 'scheduled').sort((a, b) => (a.preferred_date || '').localeCompare(b.preferred_date || ''));
    const credMsg = { not_submitted: 'Your profile is not listed in the directory yet. Complete your profile and submit credentials for review.', submitted: 'Credentials submitted. Your profile is listed as “Credentials submitted” while it waits for review.', under_review: 'Your credentials are being reviewed.', reviewed: 'Your credentials have been reviewed. Your profile shows “Credentials reviewed”.', rejected: `Your credentials could not be confirmed. ${profile.credential_note || ''}` }[profile.credential_status];
    return wsPage('', { title: `${greet()}, ${first}`, sub: todayLong() }, `<div class="ws-grid">
      <div class="notice ${['reviewed'].includes(profile.credential_status) ? '' : 'notice-warning'} span-12">${icon(profile.credential_status === 'reviewed' ? 'shield' : 'info')}<span>${badge(profile.credential_status === 'rejected' ? 'credential_rejected' : profile.credential_status)} ${esc(credMsg)} <a href="#/app/profile">Profile &amp; credentials</a></span></div>
      <section class="panel span-7"><div class="panel-head"><h2>New requests</h2><span class="small muted">${req.length} awaiting your response</span></div>${req.length ? `<ul class="timeline">${req.map((b) => `<li style="grid-template-columns:1fr auto"><div><a href="#/app/bookings?open=${b.id}"><b>${esc(b.topic)}</b></a><div class="small muted">${esc(b.client_name)} · ${b.kind === 'consultation' ? `Consultation, ${b.format === 'online' ? 'online' : 'in person'} · prefers ${fmtDate(b.preferred_date)} ${esc(b.preferred_time || '')}` : `Document review · ${b.doc_count} document${b.doc_count === 1 ? '' : 's'} shared`} · ${relTime(b.created_at)}</div></div><a class="btn btn-secondary btn-sm" href="#/app/bookings?open=${b.id}">Respond</a></li>`).join('')}</ul>` : emptyState('No new requests', 'New consultation and review requests will appear here.')}</section>
      <section class="panel span-5"><div class="panel-head"><h2>Scheduled</h2></div>${sched.length ? `<ul class="timeline">${sched.map((b) => `<li><div class="date"><b>${b.preferred_date ? Number(b.preferred_date.slice(8)) : '—'}</b><small>${b.preferred_date ? fmtDate(b.preferred_date).split(' ')[1] : ''}</small></div><div><b>${esc(b.client_name)}</b><div class="small muted">${esc(b.preferred_time || '')} · ${b.kind === 'consultation' ? (b.format === 'online' ? 'Online' : 'In person') : 'Document review'}</div></div>${badge('scheduled')}</li>`).join('')}</ul>` : emptyState('Nothing scheduled', 'Accepted requests appear here.')}</section></div>`);
  }
  if (role === 'admin') {
    const o = await api('/api/admin/overview');
    const queue = [
      ['Listings awaiting review', o.pending_listings, '#/app/review-listings', 'building'], ['Lawyer credentials to review', o.credential_queue, '#/app/lawyer-reviews', 'shield'],
      ['Open complaints', o.open_complaints, '#/app/complaints', 'flag'], ['Payments awaiting confirmation (plans & fees)', o.pending_payments, '#/app/subscriptions', 'receipt'],
      ['Sales in progress', o.deals_in_progress, '#/app/deals', 'file'], ['Open offers & applications', o.open_offers, '#/app/offers', 'wallet'], ['Upcoming viewings', o.upcoming_viewings, '#/app/viewings', 'calendar'],
    ];
    return wsPage('', { title: 'Operations overview', sub: todayLong() }, `<div class="ws-grid">
      <section class="panel span-7"><div class="panel-head"><h2>Work queues</h2></div><ul class="timeline">${queue.map(([t, n, h, ic]) => `<li style="grid-template-columns:auto 1fr auto auto">${icon(ic)}<div><b>${t}</b></div><span class="num" style="font:650 20px var(--font-display)">${n}</span><a class="btn btn-secondary btn-sm" href="${h}">Open</a></li>`).join('')}</ul></section>
      <section class="panel span-5"><div class="panel-head"><h2>Platform records</h2></div><div class="panel-body"><dl class="kv small">
        ${o.users_by_role.map((r) => `<dt>${ROLE_LABEL[r.role]}s</dt><dd class="num">${r.n}</dd>`).join('')}
        <dt>Active leases</dt><dd class="num">${o.active_leases}</dd><dt>Completed sales</dt><dd class="num">${o.deals_completed} · ${takaShort(o.sales_value)}</dd><dt>Open bookings</dt><dd class="num">${o.open_bookings}</dd>
        ${o.listings_by_status.map((s) => `<dt>Listings · ${label(s.status)}</dt><dd class="num">${s.n}</dd>`).join('')}</dl></div></section>
      <section class="panel span-12"><div class="panel-head"><h2>Recent activity</h2><a class="btn btn-text small" href="#/app/audit">Full log</a></div>${auditTable(o.recent)}</section></div>`);
  }
}
const auditTable = (rows) => `<div class="table-wrap"><table class="data stack-sm-table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record</th><th>Detail</th></tr></thead><tbody>${rows.map((a) => `<tr><td class="cell-title" style="white-space:nowrap">${relTime(a.created_at)}</td><td data-label="Who">${esc(a.actor_name || 'System')}${a.actor_role ? `<div class="cell-sub">${ROLE_LABEL[a.actor_role]}</div>` : ''}</td><td data-label="Action"><code class="small">${esc(a.action)}</code></td><td data-label="Record" class="small">${esc(a.target || '')}</td><td data-label="Detail" class="small muted" style="max-width:320px;overflow-wrap:anywhere">${esc(a.detail || '')}</td></tr>`).join('')}</tbody></table></div>`;

// ---------------------------------------------------------------------------
// Saved properties
on('/app/saved', async () => {
  if (!guard()) return;
  wsPage('saved', { title: 'Saved properties' }, loading());
  const { items } = await api('/api/saved');
  wsPage('saved', { title: 'Saved properties', sub: 'Listings you have saved while searching.' }, items.length ? `<div class="listing-grid">${items.map(listingCard).join('')}</div>` : `<div class="panel">${emptyState('Nothing saved yet', 'Use the heart button on a listing to save it here for later.', '<a class="btn btn-primary" href="#/properties">Search properties</a>')}</div>`);
});

// ---------------------------------------------------------------------------
// Legal requests (client & lawyer)
on('/app/bookings', async (_, q) => {
  if (!guard()) return;
  if (state.user.role === 'admin') return go('#/app/all-bookings');
  wsPage('bookings', { title: 'Legal requests' }, loading());
  const { items } = await api('/api/bookings');
  const isLawyer = state.user.role === 'lawyer';
  wsPage('bookings', {
    title: isLawyer ? 'Requests' : 'Legal requests', sub: isLawyer ? 'Consultation and document review requests from clients.' : 'Consultations and document reviews you have requested.',
    actions: isLawyer ? '' : '<a class="btn btn-primary" href="#/lawyers">Find a lawyer</a>',
  }, items.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Request</th><th>${isLawyer ? 'Client' : 'Lawyer'}</th><th>Type</th><th>When</th><th class="num">Fee</th><th>Status</th><th><span class="sr-only">Open</span></th></tr></thead><tbody>
    ${items.map((b) => `<tr><td><div class="cell-title">${esc(b.topic)}</div><div class="cell-sub">#${b.id} · ${relTime(b.created_at)}${b.doc_count ? ` · ${b.doc_count} document${b.doc_count > 1 ? 's' : ''}` : ''}</div></td><td data-label="${isLawyer ? 'Client' : 'Lawyer'}">${esc(isLawyer ? b.client_name : b.lawyer_name)}</td>
      <td data-label="Type">${b.kind === 'consultation' ? `Consultation<div class="cell-sub">${b.format === 'online' ? 'Online' : 'In person'}</div>` : 'Document review'}</td>
      <td data-label="When">${b.preferred_date ? `${fmtDate(b.preferred_date)}<div class="cell-sub">${esc(b.preferred_time || '')}${b.status === 'requested' ? ' (preferred)' : ''}</div>` : '—'}</td><td class="num" data-label="Fee">${b.fee ? taka(b.fee) : '—'}</td><td data-label="Status">${badge(b.status)}</td>
      <td class="actions-cell"><div class="row-actions"><button class="btn btn-secondary btn-sm" data-open="${b.id}">Open</button></div></td></tr>`).join('')}
  </tbody></table></div>` : `<div class="panel">${emptyState(isLawyer ? 'No requests yet' : 'No legal requests yet', isLawyer ? 'Requests appear once your profile is listed in the directory.' : 'Book a consultation or ask a lawyer to review an agreement.', isLawyer ? '<a class="btn btn-secondary" href="#/app/profile">Complete your profile</a>' : '<a class="btn btn-primary" href="#/lawyers">Find a lawyer</a>')}</div>`);
  const openB = async (id) => {
    const b = items.find((x) => x.id === id); if (!b) return;
    const { items: docs } = await api(`/api/documents${qs({ scope: 'booking', scope_id: b.id })}`);
    const other = isLawyer ? b.client_name : b.lawyer_name;
    const canUpload = ['requested', 'scheduled'].includes(b.status);
    const actions = isLawyer
      ? (b.status === 'requested' ? `<button class="btn btn-primary" data-act="scheduled">${b.kind === 'consultation' ? 'Confirm time' : 'Accept review'}</button><button class="btn btn-secondary" data-act="declined">Decline</button>` : b.status === 'scheduled' ? `<button class="btn btn-primary" data-act="completed">Mark completed</button><button class="btn btn-secondary" data-act="cancelled">Cancel</button>` : '')
      : (['requested', 'scheduled'].includes(b.status) ? '<button class="btn btn-secondary" data-act="cancelled">Cancel request</button>' : '');
    const { el, close } = drawer({ title: b.topic, wide: true, body: `<div class="stack">
      <div class="btn-row">${badge(b.status)}<span class="muted small">Request #${b.id} · ${b.kind === 'consultation' ? 'Consultation' : 'Document review'}</span></div>
      <dl class="kv small"><dt>${isLawyer ? 'Client' : 'Lawyer'}</dt><dd>${esc(other)}${isLawyer ? ` · ${esc(b.client_email)}` : ''}</dd>${b.kind === 'consultation' ? `<dt>Format</dt><dd>${b.format === 'online' ? 'Online' : 'In person'}</dd><dt>${b.status === 'requested' ? 'Preferred time' : 'Time'}</dt><dd>${fmtDate(b.preferred_date)} at ${esc(b.preferred_time || '—')}</dd>` : ''}<dt>Fee</dt><dd>${b.fee ? taka(b.fee) + ' — paid to the lawyer' : 'Agreed with the lawyer'}</dd></dl>
      ${b.details ? `<div><div class="label" style="margin-bottom:4px">Details</div><p style="white-space:pre-line;margin:0">${esc(b.details)}</p></div>` : ''}
      ${b.lawyer_note ? `<div class="notice">${icon('message')}<span><b>Note from ${esc(b.lawyer_name)}:</b> ${esc(b.lawyer_note)}</span></div>` : ''}
      ${docsPanel('booking', b.id, docs, `Visible to you and ${esc(other)} only`, { canUpload })}
      ${actions ? `<div class="btn-row">${actions}</div>` : ''}
      ${!isLawyer ? '<p class="xsmall muted" style="margin:0">Legal advice is provided by the lawyer you engage, within the scope you agree with them.</p>' : ''}</div>` });
    wireDocs('booking', b.id, async () => { close(); openB(b.id); });
    el.querySelectorAll('[data-act]').forEach((btn) => (btn.onclick = () => {
      const s = btn.dataset.act;
      const needsTime = s === 'scheduled' && b.kind === 'consultation';
      dialog({
        title: { scheduled: needsTime ? 'Confirm consultation time' : 'Accept this review', declined: 'Decline this request?', completed: 'Mark as completed?', cancelled: 'Cancel this request?' }[s],
        confirm: { scheduled: 'Confirm', declined: 'Decline', completed: 'Mark completed', cancelled: 'Cancel request' }[s], danger: ['declined', 'cancelled'].includes(s),
        body: `<div class="stack">${needsTime ? `<div class="grid-2">${field('Date', `<input type="date" name="date" value="${b.preferred_date || ''}" min="${state.meta.today}">`)}${field('Time', `<input type="time" name="time" value="${b.preferred_time || ''}">`)}</div>` : ''}
          ${field(isLawyer ? 'Message to client' : 'Message to lawyer', '<textarea name="note" rows="3"></textarea>', { optional: true, hint: s === 'scheduled' && b.format === 'online' ? 'Include the meeting link or call details.' : '' })}</div>`,
        onConfirm: async (v) => { await api(`/api/bookings/${b.id}`, { method: 'PATCH', body: { status: s, ...v } }); toast('Request updated'); close(); go(`#/app/bookings?r=${Date.now()}`); },
      });
    }));
  };
  app().querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openB(Number(b.dataset.open))));
  if (q.open) openB(Number(q.open));
});

// ---------------------------------------------------------------------------
// Lawyer profile & credentials
on('/app/profile', async () => {
  if (!guard(['lawyer'])) return;
  wsPage('profile', { title: 'Profile & credentials' }, loading());
  const { profile: p, documents } = await api('/api/lawyer/profile');
  const m = state.meta;
  const canSubmit = ['not_submitted', 'rejected'].includes(p.credential_status);
  wsPage('profile', { title: 'Profile & credentials', sub: 'What clients see in the directory, and the information PropNest reviews.', actions: p.headline ? `<a class="btn btn-secondary" href="#/lawyer/${state.user.id}">View public profile</a>` : '' }, `<div class="ws-grid">
    <form class="panel span-8" id="lp" novalidate><div class="panel-head"><h2>Professional profile</h2></div><div class="panel-body stack">
      ${field('Headline', `<input type="text" name="headline" value="${esc(p.headline || '')}" placeholder="e.g. Advocate, tenancy and rental agreements" required>`)}
      ${field('Professional background', `<textarea name="bio" rows="5">${esc(p.bio || '')}</textarea>`, { hint: 'Describe the property matters you handle. Do not promise outcomes.' })}
      <div class="grid-2">${field('Location', `<input type="text" name="location" value="${esc(p.location || '')}" placeholder="e.g. Dhanmondi, Dhaka">`)}${field('Years in practice', `<input type="number" name="years_practice" min="0" value="${esc(p.years_practice ?? '')}">`, { optional: true })}</div>
      <div class="field"><span class="label">Practice areas</span><div class="chips">${m.practice_areas.map((a) => `<label class="chip-check"><input type="checkbox" name="practice_areas" value="${esc(a)}" ${p.practice_areas.includes(a) ? 'checked' : ''}><span>${esc(a)}</span></label>`).join('')}</div></div>
      <div class="field"><span class="label">Consultation formats</span><div class="chips">${[['online', 'Online'], ['in_person', 'In person']].map(([v, t]) => `<label class="chip-check"><input type="checkbox" name="formats" value="${v}" ${p.formats.includes(v) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
      <div class="grid-2">${field('Consultation fee (৳)', `<input type="number" name="fee_consultation" min="0" value="${esc(p.fee_consultation ?? '')}">`)}${field('Document review fee (৳)', `<input type="number" name="fee_review" min="0" value="${esc(p.fee_review ?? '')}">`)}</div>
      <div class="grid-2">${field('Languages', `<input type="text" name="languages" value="${esc(p.languages.join(', '))}" placeholder="Bangla, English">`, { hint: 'Separate with commas' })}${field('Availability', `<input type="text" name="availability" value="${esc(p.availability || '')}" placeholder="e.g. Sun–Thu, 10:00–17:00">`)}</div>
      ${field('Bar Council enrolment number', `<input type="text" name="enrolment_no" value="${esc(p.enrolment_no || '')}">`, { hint: 'Reviewed by PropNest. Not shown publicly.' })}
    </div><div class="panel-foot"><button class="btn btn-primary" type="submit">Save profile</button></div></form>
    <div class="span-4 stack">
      <section class="panel"><div class="panel-head"><h2>Credential review</h2></div><div class="panel-body stack">
        <div>${badge(p.credential_status === 'rejected' ? 'credential_rejected' : p.credential_status)}</div>
        ${p.credential_note ? `<div class="notice notice-warning small">${icon('info')}<span>${esc(p.credential_note)}</span></div>` : ''}
        <ol class="small" style="margin:0;padding-left:18px;color:var(--ink-600)"><li>Complete your profile and enrolment number.</li><li>Upload your enrolment certificate or ID card.</li><li>Submit for review. Your profile is listed as “Credentials submitted” meanwhile.</li></ol>
        ${canSubmit ? '<button class="btn btn-primary" id="submit-cred">Submit for review</button>' : ''}
      </div></section>
      ${docsPanel('credential', state.user.id, documents.map((d) => ({ ...d, owner_id: state.user.id, owner_name: 'you' })), 'Visible to you and PropNest reviewers', { canUpload: canSubmit })}
    </div></div>`);
  const f = document.getElementById('lp');
  f.onsubmit = (e) => { e.preventDefault(); const v = formValues(f); v.languages = v.languages.split(',').map((s) => s.trim()).filter(Boolean); busy(f.querySelector('[type=submit]'), async () => { await api('/api/lawyer/profile', { method: 'PUT', body: v }); toast('Profile saved'); }); };
  document.getElementById('submit-cred')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { await api('/api/lawyer/submit-credentials', { method: 'POST', body: {} }); toast('Submitted for review'); reload(); }));
  wireDocs('credential', state.user.id, reload);
});

// ---------------------------------------------------------------------------
// Plans
on('/app/plan', async (_, q) => {
  if (!guard(['landlord', 'seller', 'agent', 'developer'])) return;
  wsPage('plan', { title: 'Plan' }, loading());
  const [{ items: subs }, props] = await Promise.all([api('/api/subscriptions'), api('/api/my/properties')]);
  const plans = state.meta.plans.filter((p) => p.role === state.user.role || p.kind === 'featured_listing');
  const published = props.items.filter((p) => p.status === 'published');
  wsPage('plan', { title: state.user.role === 'landlord' ? 'Plan' : state.user.role === 'seller' ? 'Featured listings' : 'Package', sub: 'Prices are shown before you choose. Paid plans start once payment is received by PropNest.' }, `
    <div class="ws-grid">${plans.map((p) => {
      const active = subs.find((s) => s.plan === p.id && ['active', 'pending_payment'].includes(s.status) && p.kind !== 'featured_listing');
      return `<section class="panel span-4" style="display:flex;flex-direction:column"><div class="panel-body" style="flex:1"><h3>${esc(p.name)}</h3><div style="font:650 28px var(--font-display);margin:10px 0" class="num">${p.price ? taka(p.price) : 'Free'} <span class="small muted" style="font:500 14px var(--font-ui)">${p.price ? 'per ' + esc(p.period) : ''}</span></div>
        <ul class="checklist" style="margin:12px 0 0">${p.features.map((x) => `<li>${icon('check')}<span class="small">${esc(x)}</span></li>`).join('')}</ul></div>
        <div class="panel-foot">${active ? badge(active.status) : p.kind === 'featured_listing' ? `<button class="btn btn-secondary" data-feature ${published.length ? '' : 'disabled'}>Feature a listing</button>${published.length ? '' : '<div class="xsmall muted" style="margin-top:6px">Needs a published listing.</div>'}` : `<button class="btn ${p.price ? 'btn-primary' : 'btn-secondary'}" data-plan="${p.id}">${p.price ? 'Choose plan' : 'Use free plan'}</button>`}</div></section>`;
    }).join('')}</div>
    <h2 style="font-size:18px;margin:32px 0 12px">History</h2>
    ${subs.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Item</th><th>Listing</th><th class="num">Amount</th><th>Period</th><th>Status</th></tr></thead><tbody>${subs.map((s) => `<tr><td class="cell-title">${esc(state.meta.plans.find((p) => p.id === s.plan)?.name || s.plan)}</td><td data-label="Listing">${esc(s.property_title || '—')}</td><td class="num" data-label="Amount">${s.amount ? taka(s.amount) : 'Free'}</td><td data-label="Period">${s.period_end ? `${fmtDate(s.period_start)} – ${fmtDate(s.period_end)}` : s.period_start ? `from ${fmtDate(s.period_start)}` : '—'}</td><td data-label="Status">${badge(s.status)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="panel">${emptyState('No plans or purchases yet', 'Your plan history will appear here.')}</div>`}`);
  const choose = (planId, extra = {}) => {
    const p = state.meta.plans.find((x) => x.id === planId);
    return dialog({
      title: `Confirm ${p.name}`, confirm: p.price ? `Request — ${taka(p.price)}` : 'Activate',
      body: `${extra.body || ''}<p>${p.price ? `You will be asked to pay <b>${taka(p.price)}</b> for ${esc(p.period)} through PropNest's payment instructions. The plan becomes active once payment is confirmed by our team.` : 'The free plan activates immediately.'}</p>`,
      onConfirm: async (v) => { const r = await api('/api/subscriptions', { method: 'POST', body: { plan: planId, ...v } }); toast(r.status === 'active' ? 'Plan active' : 'Request recorded — awaiting payment'); reload(); },
    });
  };
  app().querySelectorAll('[data-plan]').forEach((b) => (b.onclick = () => choose(b.dataset.plan)));
  const featureDialog = (pid) => choose('featured_listing', { body: field('Listing to feature', `<select name="property_id">${options(published.map((p) => [p.id, p.title]), pid)}</select>`) });
  app().querySelector('[data-feature]')?.addEventListener('click', () => featureDialog());
  if (q.feature) featureDialog(q.feature);
});

// ---------------------------------------------------------------------------
// Account & support
on('/app/account', async () => {
  if (!guard()) return;
  const u = state.user;
  wsPage('account', { title: 'Account', sub: `${ROLE_LABEL[u.role]} account · member since ${fmtDate(u.created_at.slice(0, 10))}` }, `<div class="ws-grid"><form class="panel span-7" id="acct" novalidate><div class="panel-head"><h2>Your details</h2></div><div class="panel-body stack">
    ${field('Full name', `<input type="text" name="name" value="${esc(u.name)}" autocomplete="name">`)}
    <div class="grid-2">${field('Email', `<input type="email" value="${esc(u.email)}" disabled>`, { hint: 'Contact support to change your email.' })}${field('Mobile number', `<input type="tel" name="phone" value="${esc(u.phone || '')}" autocomplete="tel">`, { optional: true })}</div>
    <h3 style="font-size:16px;margin-top:8px">Change password</h3>
    <div class="grid-2">${field('Current password', '<input type="password" name="current_password" autocomplete="current-password">')}${field('New password', '<input type="password" name="new_password" autocomplete="new-password" minlength="8">', { hint: 'At least 8 characters' })}</div>
  </div><div class="panel-foot"><button class="btn btn-primary" type="submit">Save changes</button></div></form></div>`);
  const f = document.getElementById('acct');
  f.onsubmit = (e) => { e.preventDefault(); busy(f.querySelector('[type=submit]'), async () => { const r = await api('/api/me', { method: 'PATCH', body: formValues(f) }); state.user = r.user; toast('Account updated'); f.current_password.value = ''; f.new_password.value = ''; }); };
});
on('/app/support', async () => {
  if (!guard()) return;
  wsPage('support', { title: 'Help & complaints' }, loading());
  const { items } = await api('/api/complaints');
  if (state.user.role === 'admin') return go('#/app/complaints');
  wsPage('support', { title: 'Help & complaints', sub: 'Report a problem with a listing, a booking, a payment record or another user.', actions: '<button class="btn btn-primary" id="new-c">New complaint</button>' },
    items.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Subject</th><th>Submitted</th><th>Status</th><th>Response</th></tr></thead><tbody>${items.map((c) => `<tr><td><div class="cell-title">${esc(c.subject)}</div><div class="cell-sub">${esc(c.related || '')}</div></td><td data-label="Submitted">${relTime(c.created_at)}</td><td data-label="Status">${badge(c.status)}</td><td data-label="Response" class="small">${esc(c.admin_note || '—')}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="panel">${emptyState('No complaints submitted', 'If something has gone wrong, tell us here and the PropNest team will follow up.')}</div>`);
  document.getElementById('new-c').onclick = () => drawer({
    title: 'New complaint', submit: 'Submit',
    body: `<div class="stack">${field('Subject', '<input type="text" name="subject" required>')}${field('What is it about?', '<input type="text" name="related" placeholder="e.g. listing PN-00012, request #4">', { optional: true })}${field('Describe the issue', '<textarea name="body" rows="6" required></textarea>')}</div>`,
    onSubmit: async (v, { close }) => { await api('/api/complaints', { method: 'POST', body: v }); close(); toast('Complaint submitted'); reload(); },
  });
});

// ---------------------------------------------------------------------------
// Admin
on('/app/review-listings', async (_, q) => {
  if (!guard(['admin'])) return;
  wsPage('review-listings', { title: 'Listing review' }, loading());
  const st = q.status ?? 'pending';
  const { items } = await api('/api/admin/properties' + qs({ status: st }));
  wsPage('review-listings', { title: 'Listing review', sub: 'Check new and edited listings for completeness and obvious problems before they are published. Review does not certify ownership.' }, `
    <div class="tabs" role="tablist">${[['pending', 'Awaiting review'], ['published', 'Published'], ['rejected', 'Changes requested'], ['', 'All']].map(([k, t]) => `<a role="tab" href="#/app/review-listings?status=${k}" aria-selected="${st === k}">${t}</a>`).join('')}</div>
    ${items.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Listing</th><th>Lister</th><th class="num">Price</th><th>Submitted</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${items.map((p) => `<tr><td><div class="prop-row">${img(p.photos[0], '')}<div><a class="cell-title" href="#/property/${p.id}">${esc(p.title)}</a><div class="cell-sub">${esc(p.ref)} · ${esc(p.type)} · ${esc(p.area)} · ${p.photos.length} photo${p.photos.length === 1 ? '' : 's'}${p.is_sample ? ' · sample' : ''}</div></div></div></td>
        <td data-label="Lister">${esc(p.owner?.name)}<div class="cell-sub">${ROLE_LABEL[p.owner?.role] || ''}</div></td><td class="num" data-label="Price">${taka(p.price)}${p.purpose === 'rent' ? '/mo' : ''}</td><td data-label="Submitted">${relTime(p.created_at)}</td><td data-label="Status">${badge(p.status === 'pending' ? 'listing_pending' : p.status === 'rejected' ? 'listing_rejected' : p.status)}${p.featured ? ' ' + badge('active', 'Featured') : ''}</td>
        <td class="actions-cell"><div class="row-actions">${p.status !== 'published' ? `<button class="btn btn-primary btn-sm" data-pub="${p.id}">Publish</button>` : ''}${p.status !== 'rejected' ? `<button class="btn btn-secondary btn-sm" data-rej="${p.id}">Request changes</button>` : ''}${p.status === 'published' ? `<button class="btn btn-ghost btn-sm" data-arch="${p.id}">Take down</button>` : ''}</div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="panel">${emptyState('Nothing to review', 'New listings and edits to published listings appear here.')}</div>`}`);
  const act = (id, status, note) => api(`/api/admin/properties/${id}`, { method: 'PATCH', body: { status, note } });
  app().querySelectorAll('[data-pub]').forEach((b) => (b.onclick = () => busy(b, async () => { await act(b.dataset.pub, 'published'); toast('Listing published'); reload(); })));
  app().querySelectorAll('[data-rej]').forEach((b) => (b.onclick = () => dialog({ title: 'Request changes', confirm: 'Send to lister', body: field('What needs to change?', '<textarea name="note" rows="4" required placeholder="e.g. The photos show a different building. Please upload photos of this property."></textarea>'), onConfirm: async (v) => { await act(b.dataset.rej, 'rejected', v.note); toast('Lister notified'); reload(); } })));
  app().querySelectorAll('[data-arch]').forEach((b) => (b.onclick = () => dialog({ title: 'Take down this listing?', danger: true, confirm: 'Take down', body: field('Reason (sent to the lister)', '<textarea name="note" rows="3"></textarea>', { optional: true }), onConfirm: async (v) => { await act(b.dataset.arch, 'archived', v.note); toast('Listing taken down'); reload(); } })));
});

on('/app/lawyer-reviews', async () => {
  if (!guard(['admin'])) return;
  wsPage('lawyer-reviews', { title: 'Lawyer credentials' }, loading());
  const { items } = await api('/api/admin/lawyers');
  wsPage('lawyer-reviews', { title: 'Lawyer credentials', sub: 'Compare each submitted enrolment number and document before marking credentials as reviewed.' }, items.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Lawyer</th><th>Enrolment no.</th><th>Documents</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${items.map((l) => `<tr><td><div class="cell-title">${esc(l.name)}</div><div class="cell-sub">${esc(l.email)} · ${esc(l.headline || 'No headline')}</div></td><td data-label="Enrolment"><code>${esc(l.enrolment_no || '—')}</code></td>
      <td data-label="Documents">${l.documents.length ? l.documents.map((d) => `<a class="small" href="/api/documents/${d.id}/download">${icon('file')} ${esc(d.filename)}</a>`).join('<br>') : '<span class="muted small">None</span>'}</td>
      <td data-label="Status">${badge(l.credential_status === 'rejected' ? 'credential_rejected' : l.credential_status)}${l.credential_note ? `<div class="cell-sub" style="max-width:240px">${esc(l.credential_note)}</div>` : ''}</td>
      <td class="actions-cell"><div class="row-actions">${l.credential_status === 'submitted' ? `<button class="btn btn-secondary btn-sm" data-cs="under_review" data-id="${l.id}">Start review</button>` : ''}${['submitted', 'under_review'].includes(l.credential_status) ? `<button class="btn btn-primary btn-sm" data-cs="reviewed" data-id="${l.id}">Mark reviewed</button><button class="btn btn-ghost btn-sm" data-cs="rejected" data-id="${l.id}">Not confirmed</button>` : ''}</div></td></tr>`).join('')}
  </tbody></table></div>` : `<div class="panel">${emptyState('No lawyer profiles', 'Lawyers who register will appear here.')}</div>`);
  app().querySelectorAll('[data-cs]').forEach((b) => (b.onclick = () => {
    const s = b.dataset.cs;
    dialog({
      title: { under_review: 'Start review', reviewed: 'Mark credentials as reviewed?', rejected: 'Credentials not confirmed' }[s], danger: s === 'rejected', confirm: 'Confirm',
      body: `${s === 'reviewed' ? '<p>Confirm that the enrolment number and documents match. The profile will show “Credentials reviewed”. This does not endorse the quality of the lawyer’s advice.</p>' : ''}${field(s === 'rejected' ? 'Reason (sent to the lawyer)' : 'Internal note', '<textarea name="note" rows="3"></textarea>', { optional: s !== 'rejected' })}`,
      onConfirm: async (v) => { await api(`/api/admin/lawyers/${b.dataset.id}`, { method: 'PATCH', body: { status: s, note: v.note } }); toast('Review status updated'); reload(); },
    });
  }));
});

on('/app/all-bookings', async () => {
  if (!guard(['admin'])) return;
  wsPage('all-bookings', { title: 'Bookings' }, loading());
  const { items } = await api('/api/bookings');
  wsPage('all-bookings', { title: 'Bookings', sub: 'Legal consultation and document review requests. Document contents are not visible here.' }, items.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>#</th><th>Client</th><th>Lawyer</th><th>Type</th><th>Date</th><th class="num">Fee</th><th>Status</th><th>Updated</th></tr></thead><tbody>
    ${items.map((b) => `<tr><td class="cell-title">#${b.id}</td><td data-label="Client">${esc(b.client_name)}</td><td data-label="Lawyer">${esc(b.lawyer_name)}</td><td data-label="Type">${b.kind === 'consultation' ? 'Consultation' : 'Document review'}</td><td data-label="Date">${b.preferred_date ? fmtDate(b.preferred_date) : '—'}</td><td class="num" data-label="Fee">${b.fee ? taka(b.fee) : '—'}</td><td data-label="Status">${badge(b.status)}</td><td data-label="Updated">${relTime(b.updated_at)}</td></tr>`).join('')}
  </tbody></table></div>` : `<div class="panel">${emptyState('No bookings yet', 'Requests made to lawyers appear here.')}</div>`);
});

on('/app/subscriptions', async () => {
  if (!guard(['admin'])) return;
  wsPage('subscriptions', { title: 'Plans & fees' }, loading());
  const { items } = await api('/api/admin/subscriptions');
  wsPage('subscriptions', { title: 'Plans & fees', sub: 'Subscriptions, packages and featured listings. Mark as paid when payment is received to activate.' }, items.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Customer</th><th>Item</th><th class="num">Amount</th><th>Period</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${items.map((s) => `<tr><td><div class="cell-title">${esc(s.user_name)}</div><div class="cell-sub">${ROLE_LABEL[s.user_role]}</div></td><td data-label="Item">${esc(state.meta.plans.find((p) => p.id === s.plan)?.name || s.plan)}${s.property_title ? `<div class="cell-sub">${esc(s.property_title)}</div>` : ''}</td><td class="num" data-label="Amount">${s.amount ? taka(s.amount) : 'Free'}</td>
      <td data-label="Period">${s.period_end ? `${fmtDate(s.period_start)} – ${fmtDate(s.period_end)}` : '—'}</td><td data-label="Status">${badge(s.status)}</td>
      <td class="actions-cell"><div class="row-actions">${s.status === 'pending_payment' ? `<button class="btn btn-primary btn-sm" data-sub="${s.id}" data-s="active">Mark paid</button><button class="btn btn-ghost btn-sm" data-sub="${s.id}" data-s="cancelled">Cancel</button>` : s.status === 'active' ? `<button class="btn btn-ghost btn-sm" data-sub="${s.id}" data-s="expired">End now</button>` : ''}</div></td></tr>`).join('')}
  </tbody></table></div>` : `<div class="panel">${emptyState('No plan records', 'Plan requests and featured listings appear here.')}</div>`);
  app().querySelectorAll('[data-sub]').forEach((b) => (b.onclick = async () => {
    if (b.dataset.s !== 'active' && !(await confirmDialog('Change this plan?', b.dataset.s === 'cancelled' ? 'The request will be cancelled and the customer notified.' : 'The plan will end today.', 'Confirm', true))) return;
    busy(b, async () => { await api(`/api/admin/subscriptions/${b.dataset.sub}`, { method: 'PATCH', body: { status: b.dataset.s } }); toast('Updated'); reload(); });
  }));
});

on('/app/complaints', async () => {
  if (!guard(['admin'])) return;
  wsPage('complaints', { title: 'Complaints' }, loading());
  const { items } = await api('/api/complaints');
  wsPage('complaints', { title: 'Complaints', sub: 'Issues reported by users.' }, items.length ? `<div class="panel">${items.map((c) => `<article style="padding:18px 20px;border-bottom:1px solid var(--stone-200);display:grid;grid-template-columns:1fr auto;gap:16px">
    <div><div class="btn-row" style="gap:8px"><b>${esc(c.subject)}</b>${badge(c.status)}</div><div class="small muted" style="margin:4px 0 8px">${esc(c.user_name)} (${ROLE_LABEL[c.user_role]}) · ${esc(c.user_email)} · ${relTime(c.created_at)}${c.related ? ' · ' + esc(c.related) : ''}</div><p style="margin:0">${esc(c.body)}</p>${c.admin_note ? `<p class="small" style="margin:8px 0 0"><b>Response:</b> ${esc(c.admin_note)}</p>` : ''}</div>
    <div class="row-actions">${c.status !== 'resolved' ? `<button class="btn btn-secondary btn-sm" data-cmp="${c.id}">Update</button>` : ''}</div></article>`).join('')}</div>` : `<div class="panel">${emptyState('No complaints', 'Complaints submitted by users appear here.')}</div>`);
  app().querySelectorAll('[data-cmp]').forEach((b) => (b.onclick = () => dialog({
    title: 'Update complaint', confirm: 'Save',
    body: `<div class="stack">${field('Status', `<select name="status">${options([['open', 'Open'], ['in_review', 'In review'], ['resolved', 'Resolved']], 'in_review')}</select>`)}${field('Response to user', '<textarea name="note" rows="4"></textarea>', { optional: true })}</div>`,
    onConfirm: async (v) => { await api(`/api/admin/complaints/${b.dataset.cmp}`, { method: 'PATCH', body: v }); toast('Complaint updated'); reload(); },
  })));
});

on('/app/users', async (_, q) => {
  if (!guard(['admin'])) return;
  wsPage('users', { title: 'Users' }, loading());
  const { items } = await api('/api/admin/users' + qs({ role: q.role, q: q.q }));
  wsPage('users', { title: 'Users', sub: `${items.length} account${items.length === 1 ? '' : 's'}` }, `
    <form class="toolbar" id="uf"><label class="sr-only" for="uq">Search users</label><input id="uq" type="search" name="q" value="${esc(q.q || '')}" placeholder="Name or email"><label class="sr-only" for="ur">Role</label><select id="ur" name="role">${options(Object.entries(ROLE_LABEL), q.role, { blank: 'All roles' })}</select><button class="btn btn-secondary btn-sm" type="submit">Filter</button></form>
    <div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Name</th><th>Role</th><th>Phone</th><th>Joined</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${items.map((u) => `<tr><td><div class="cell-title">${esc(u.name)}</div><div class="cell-sub">${esc(u.email)}</div></td><td data-label="Role">${ROLE_LABEL[u.role]}</td><td data-label="Phone">${esc(u.phone || '—')}</td><td data-label="Joined">${fmtDate(u.created_at.slice(0, 10))}</td><td data-label="Status">${badge(u.status)}</td>
        <td class="actions-cell"><div class="row-actions">${u.id !== state.user.id ? (u.status === 'active' ? `<button class="btn btn-ghost btn-sm" data-u="${u.id}" data-s="suspended">Suspend</button>` : `<button class="btn btn-secondary btn-sm" data-u="${u.id}" data-s="active">Reinstate</button>`) : '<span class="xsmall muted">You</span>'}</div></td></tr>`).join('')}
    </tbody></table></div>`);
  document.getElementById('uf').onsubmit = (e) => { e.preventDefault(); go('#/app/users' + qs(formValues(e.target))); };
  app().querySelectorAll('[data-u]').forEach((b) => (b.onclick = () => dialog({
    title: b.dataset.s === 'suspended' ? 'Suspend this account?' : 'Reinstate this account?', danger: b.dataset.s === 'suspended', confirm: b.dataset.s === 'suspended' ? 'Suspend' : 'Reinstate',
    body: `${b.dataset.s === 'suspended' ? '<p>The user will be signed out and unable to log in. Their records are kept.</p>' : ''}${field('Reason (recorded in the activity log)', '<input type="text" name="reason">', { optional: true })}`,
    onConfirm: async (v) => { await api(`/api/admin/users/${b.dataset.u}`, { method: 'PATCH', body: { status: b.dataset.s, reason: v.reason } }); toast('Account updated'); reload(); },
  })));
});

on('/app/audit', async () => {
  if (!guard(['admin'])) return;
  wsPage('audit', { title: 'Activity log' }, loading());
  const { items } = await api('/api/admin/audit');
  wsPage('audit', { title: 'Activity log', sub: 'The latest 300 recorded actions: sign-ups, listing and lease changes, payments, document access and administrative decisions.' }, `<div class="panel">${auditTable(items)}</div>`);
});

// Marketplace workflow: conversations, viewings, offers & rental applications, and sales (deals).
import {
  state, api, qs, esc, taka, takaShort, fmtDate, relTime, icon, img, badge, toast, dialog, confirmDialog,
  field, wireLabels, on, go, formValues, busy, label, initials, ROLE_LABEL,
} from './core.js';
import { wsPage, guard, loading, emptyState, docsPanel, wireDocs } from './workspace.js';

const app = () => document.getElementById('app');
const LISTERS = ['landlord', 'seller', 'agent', 'developer'];
// Re-render the current page (adds a throwaway r= parameter so the hash changes).
const reloadHash = () => {
  const [path, query = ''] = location.hash.split('?');
  const params = new URLSearchParams(query); params.set('r', Date.now());
  go(`${path}?${params}`);
};
const money = (n, kind) => (kind === 'rental' ? `${taka(n)}<small class="muted"> /month</small>` : `${taka(n)}<div class="cell-sub">${takaShort(n)}</div>`);
const plusDays = (n) => { const d = new Date((state.meta?.today || new Date().toISOString().slice(0, 10)) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const thumb = (src) => img(src, '', 'style="width:64px;height:48px;object-fit:cover;border-radius:6px;flex:none"');
const offerWord = (kind) => (kind === 'rental' ? 'application' : 'offer');
const tabs = (base, current, list) => `<div class="tabs" role="tablist">${list.map(([k, t, n]) => `<a role="tab" href="${base}?tab=${k}" aria-selected="${k === current}">${t} <span class="muted">${n}</span></a>`).join('')}</div>`;

// ---------------------------------------------------------------------------
// Dialogs shared by the listing page and the workspace
export function viewingDialog(p, done) {
  return dialog({
    title: 'Book a viewing', confirm: 'Send request',
    body: `<div class="stack"><p class="small muted" style="margin:0">${esc(p.owner?.name || 'The owner')} will confirm the time or suggest another one.</p>
      <div class="grid-2">${field('Date', `<input type="date" name="date" required min="${plusDays(0)}" value="${plusDays(2)}">`)}${field('Time', '<input type="time" name="time" required value="17:00">')}</div>
      ${field('Note for the owner', '<textarea name="note" rows="3" placeholder="For example: I will come with my family."></textarea>', { optional: true })}</div>`,
    onConfirm: async (v) => { await api('/api/viewings', { method: 'POST', body: { property_id: p.id, ...v } }); toast('Viewing requested'); done?.(); },
  });
}
export function offerDialog(p, done) {
  const rental = p.purpose === 'rent';
  return dialog({
    title: rental ? 'Apply to rent this property' : 'Make an offer', confirm: rental ? 'Send application' : 'Send offer',
    body: `<div class="stack">
      <p class="small muted" style="margin:0">${rental ? `Listed at ${taka(p.price)} per month.` : `Asking price ${taka(p.price)} (${takaShort(p.price)}).`} ${esc(p.owner?.name || 'The owner')} can accept, decline or reply with a counter-offer.</p>
      ${field(rental ? 'Monthly rent you offer (৳)' : 'Your offer (৳)', `<input type="number" name="amount" required min="1" step="1" value="${p.price}">`)}
      ${rental ? `<div class="grid-2">${field('Move-in date', `<input type="date" name="move_in" required min="${plusDays(0)}" value="${p.available_from && p.available_from > plusDays(0) ? p.available_from : plusDays(7)}">`)}${field('Lease length (months)', '<input type="number" name="lease_months" min="3" max="60" value="12">')}</div>` : ''}
      ${field(rental ? 'About you' : 'Message to the seller', `<textarea name="message" rows="3" placeholder="${rental ? 'Who will live there, your work, anything the landlord should know.' : 'Payment plan, conditions such as a title check, timing.'}"></textarea>`, { optional: true })}
      <p class="xsmall muted" style="margin:0">${rental ? 'If the landlord accepts, PropNest creates your lease and rent schedule. No money moves through PropNest.' : 'An accepted offer opens a sale page where you and the seller track each step to registration. No money moves through PropNest.'}</p></div>`,
    onConfirm: async (v) => { await api('/api/offers', { method: 'POST', body: { property_id: p.id, ...v } }); toast(rental ? 'Application sent' : 'Offer sent'); done?.(); },
  });
}

// ---------------------------------------------------------------------------
// The contact/actions panel on a listing page
export function propertyPanel(p, c) {
  const u = state.user;
  const back = encodeURIComponent('#/property/' + p.id);
  const rental = p.purpose === 'rent';
  if (!u) {
    return `<p class="small muted">Log in to message the ${p.owner?.role === 'agent' ? 'agent' : 'owner'}, book a viewing or ${rental ? 'apply to rent' : 'make an offer'}. Your contact details are shared only with the person who listed this property.</p>
      <a class="btn btn-primary" style="width:100%" href="#/login?next=${back}">Log in to contact</a><a class="btn btn-text" style="margin-top:10px;display:block;text-align:center" href="#/register?next=${back}">Create a free account</a>`;
  }
  if (c?.is_owner) {
    const rows = [
      [c.open_threads, 'open conversation', '#/app/inquiries'], [c.viewing_requests, 'viewing request', '#/app/viewings'], [c.open_offers, rental ? 'open application' : 'open offer', '#/app/offers'],
    ];
    return `<p class="small muted" style="margin-top:0">This is your listing.</p>
      <ul class="plain-list">${rows.map(([n, t, h]) => `<li><a href="${h}"><b class="num">${n}</b> ${t}${n === 1 ? '' : 's'}</a></li>`).join('')}</ul>
      ${c.deal ? `<a class="btn btn-primary" style="width:100%;margin-top:12px" href="#/app/deals/${c.deal.id}">${icon('file')} ${c.deal.status === 'in_progress' ? 'Open the sale in progress' : 'View the sale record'}</a>` : ''}
      <a class="btn btn-secondary" style="width:100%;margin-top:10px" href="#/app/offers">${rental ? 'Review applications' : 'Review offers'}</a>`;
  }
  if (u.role === 'admin') return '<p class="small muted">Administrators can review this listing from the Listing review page.</p>';
  const status = [];
  if (c?.deal) status.push(`<li>${badge('deal_' + c.deal.status)}<a href="#/app/deals/${c.deal.id}">${c.deal.status === 'completed' ? 'Your purchase record' : 'Open your sale page'}</a></li>`);
  if (c?.offer && !(c.deal && c.offer.status === 'accepted')) {
    const o = c.offer;
    status.push(`<li>${badge(o.status === 'submitted' ? 'offer_submitted' : o.status)}<a href="#/app/offers?tab=sent">Your ${offerWord(o.kind)}: ${taka(o.amount)}${o.status === 'countered' ? ` · counter ${taka(o.counter_amount)}` : ''}</a></li>`);
    if (o.kind === 'rental' && o.status === 'accepted' && o.lease_id) status.push(`<li>${badge('active', 'Lease created')}<a href="#/app/leases/${o.lease_id}">Open your lease</a></li>`);
  }
  if (c?.viewing) status.push(`<li>${badge(c.viewing.status === 'requested' ? 'requested' : 'scheduled', c.viewing.status === 'requested' ? 'Viewing requested' : 'Viewing confirmed')}<a href="#/app/viewings?tab=outgoing">${fmtDate(c.viewing.view_date)} at ${esc(c.viewing.view_time)}</a></li>`);
  if (c?.thread) status.push(`<li>${badge(c.thread.status)}<a href="#/app/inquiries/${c.thread.id}">Your conversation</a></li>`);
  const statusHtml = status.length ? `<ul class="plain-list status-list">${status.join('')}</ul><hr class="rule" style="margin:14px 0">` : '';
  if (p.status !== 'published') {
    return `${statusHtml}<div class="notice">${icon('info')}<span>This property has been ${p.status === 'sold' ? 'sold' : p.status === 'rented' ? 'let' : 'taken off the market'}. It no longer accepts messages, viewings or offers.</span></div>`;
  }
  const canOffer = u.role === c?.offer_role;
  const openOffer = c?.offer && ['submitted', 'countered'].includes(c.offer.status);
  const offerBtn = p.under_offer ? '' : canOffer
    ? (openOffer ? '' : `<button class="btn btn-secondary" style="flex:1" id="pp-offer" type="button">${icon(rental ? 'key' : 'wallet')} ${rental ? 'Apply to rent' : 'Make an offer'}</button>`)
    : '';
  const roleNote = !canOffer && !p.under_offer ? `<p class="xsmall muted" style="margin:10px 0 0">${rental ? 'Rental applications are made from a tenant account.' : 'Purchase offers are made from a buyer account.'} You can still message and book a viewing.</p>` : '';
  return `${statusHtml}
    ${p.under_offer ? `<div class="notice notice-warning" style="margin-bottom:12px">${icon('clock')}<span><b>Under offer.</b> The seller has accepted an offer and the sale is in progress. You can still message the ${p.owner?.role === 'agent' ? 'agent' : 'seller'}.</span></div>` : ''}
    <form id="inq-form" class="stack" novalidate>
      ${field(c?.thread && c.thread.status !== 'closed' ? 'Continue the conversation' : 'Message', `<textarea name="message" rows="4" required>${c?.thread ? '' : esc(rental ? `Hello, I am interested in this ${p.type.toLowerCase()} in ${p.area}. Is it still available, and when could I view it?` : `Hello, I am interested in this property in ${p.area}. Could you share more details and a time to view it?`)}</textarea>`)}
      ${c?.thread ? '' : field('Your phone number', `<input type="tel" name="phone" value="${esc(u.phone || '')}" autocomplete="tel">`, { optional: true, hint: 'Shared with the lister only.' })}
      <button class="btn btn-primary" type="submit">${icon('message')} Send message</button>
    </form>
    <div class="btn-row" style="margin-top:10px">${c?.viewing ? '' : `<button class="btn btn-secondary" style="flex:1" id="pp-view" type="button">${icon('calendar')} Book a viewing</button>`}${offerBtn}</div>
    ${roleNote}
    ${p.owner?.phone ? `<p class="small muted" style="margin:10px 0 0">Or call ${esc(p.owner.phone)}</p>` : ''}`;
}
export function wirePropertyPanel(p, root, refresh) {
  wireLabels(root);
  const f = root.querySelector('#inq-form');
  if (f) f.onsubmit = (e) => {
    e.preventDefault();
    const v = formValues(f);
    if (!v.message?.trim()) return toast('Write a message first.', 'error');
    busy(f.querySelector('[type=submit]'), async () => {
      const r = await api('/api/inquiries', { method: 'POST', body: { property_id: p.id, ...v } });
      toast('Message sent');
      go(`#/app/inquiries/${r.id}`);
    });
  };
  root.querySelector('#pp-view')?.addEventListener('click', () => viewingDialog(p, refresh));
  root.querySelector('#pp-offer')?.addEventListener('click', () => offerDialog(p, refresh));
}

// ---------------------------------------------------------------------------
// Conversations
on('/app/inquiries', async (_, q) => {
  if (!guard()) return;
  wsPage('inquiries', { title: 'Messages' }, loading());
  const data = await api('/api/inquiries');
  const lister = LISTERS.includes(state.user.role);
  const tab = q.tab || (lister && (data.received.length || !data.sent.length) ? 'received' : 'sent');
  const list = data[tab] || [];
  const title = ['agent', 'developer'].includes(state.user.role) ? 'Leads & messages' : 'Messages';
  wsPage('inquiries', { title, sub: tab === 'received' ? 'Conversations with people interested in your listings.' : 'Conversations with owners and agents about properties you are interested in.', actions: tab === 'sent' ? '<a class="btn btn-secondary" href="#/properties">Search properties</a>' : '' },
    `${lister || data.received.length ? tabs('#/app/inquiries', tab, [['received', 'About my listings', data.received.length], ['sent', 'Sent by me', data.sent.length]]) : ''}
    ${list.length ? `<div class="panel">${list.map((i) => {
      const other = tab === 'received' ? i.from_name : i.to_name;
      const last = i.last_message;
      const waiting = last && last.sender_id !== state.user.id && i.status !== 'closed';
      return `<a class="thread-row" href="#/app/inquiries/${i.id}">${thumb(i.property_photos[0])}
        <div style="min-width:0"><div class="btn-row" style="gap:8px"><b>${esc(other)}</b><span class="small muted">${esc(ROLE_LABEL[tab === 'received' ? i.from_role : i.to_role] || '')}</span>${waiting ? '<span class="badge badge-warning">Your reply</span>' : ''}</div>
          <div class="small" style="margin:2px 0">${esc(i.property_title)} <span class="muted">· ${esc(i.property_ref)}</span></div>
          <div class="small muted ellipsis">${last ? `${last.sender_id === state.user.id ? 'You: ' : ''}${esc(last.body)}` : ''}</div></div>
        <div style="text-align:right"><div class="xsmall muted">${relTime(i.updated_at)}</div><div style="margin-top:6px">${badge(i.status)}</div><div class="xsmall muted" style="margin-top:4px">${i.messages.length} message${i.messages.length === 1 ? '' : 's'}</div></div></a>`;
    }).join('')}</div>`
      : `<div class="panel">${emptyState(tab === 'received' ? 'No messages yet' : 'You have not contacted anyone yet', tab === 'received' ? 'When someone messages you about a listing, the conversation appears here.' : 'Use “Send message” on a listing page to ask about a property.', tab === 'sent' ? '<a class="btn btn-primary" href="#/properties">Search properties</a>' : '')}</div>`}`);
});

on('/app/inquiries/:id', async ({ id }) => {
  if (!guard()) return;
  wsPage('inquiries', { title: 'Conversation' }, loading());
  const d = await api(`/api/inquiries/${id}`);
  const t = d.thread; const me = state.user.id;
  const owner = d.viewer_is_owner;
  const other = owner ? t.from_name : t.to_name;
  const rental = t.property_purpose === 'rent';
  const o = d.offer; const v = d.viewing; const deal = d.deal;
  const progress = [
    ['Message', true, `${t.messages.length} message${t.messages.length === 1 ? '' : 's'}`],
    ['Viewing', !!v, v ? `${label(v.status)} · ${fmtDate(v.view_date)} ${v.view_time}` : 'Not booked'],
    [rental ? 'Application' : 'Offer', !!o, o ? `${label(o.status)} · ${taka(o.status === 'countered' ? o.counter_amount : o.amount)}` : 'None yet'],
    [rental ? 'Lease' : 'Sale', !!(deal || o?.lease_id), deal ? label(deal.status) : o?.lease_id ? 'Lease created' : 'Not started'],
  ];
  wsPage('inquiries', {
    title: other, sub: `About <a href="#/property/${t.property_id}">${esc(t.property_title)}</a> · ${esc(t.property_ref)}`,
    actions: `<a class="btn btn-ghost" href="#/app/inquiries?tab=${owner ? 'received' : 'sent'}">${icon('chevronLeft')} All messages</a>${t.status === 'closed' ? '<button class="btn btn-secondary" id="reopen">Reopen</button>' : '<button class="btn btn-secondary" id="close-thread">Close conversation</button>'}`,
  }, `<div class="ws-grid">
    <section class="panel span-8"><div class="panel-head"><h2>Conversation</h2>${badge(t.status)}</div>
      <div class="chat" id="chat">${t.messages.map((m) => `<div class="bubble ${m.sender_id === me ? 'mine' : ''}"><div class="who">${m.sender_id === me ? 'You' : esc(m.sender_name)} · <span title="${esc(m.created_at)}">${relTime(m.created_at)}</span></div>${esc(m.body)}</div>`).join('')}</div>
      <form id="msg-form" class="panel-body" style="border-top:1px solid var(--stone-200)" novalidate>
        ${field(`Message to ${other}`, '<textarea name="body" rows="3" required></textarea>')}
        <div class="btn-row" style="margin-top:10px;justify-content:flex-end"><button class="btn btn-primary" type="submit">${icon('message')} Send</button></div></form></section>
    <div class="span-4 stack">
      <section class="panel"><div class="panel-body" style="display:flex;gap:12px;align-items:center">${thumb(t.property_photos[0])}<div><a class="cell-title" href="#/property/${t.property_id}">${esc(t.property_title)}</a><div class="cell-sub">${rental ? taka(t.property_price) + ' /month' : takaShort(t.property_price)} · ${badge(t.property_status === 'published' ? 'published' : t.property_status, t.property_status === 'published' ? 'On the market' : null)}</div></div></div></section>
      <section class="panel"><div class="panel-head"><h2>${owner ? `${esc(t.from_name.split(' ')[0])}'s progress` : 'Your progress'}</h2></div>
        <ol class="flow-steps">${progress.map(([k, done, s]) => `<li class="${done ? 'done' : ''}"><span class="dot">${done ? icon('check') : ''}</span><div><b>${k}</b><div class="small muted">${esc(s)}</div></div></li>`).join('')}</ol>
        <div class="panel-body btn-row" style="border-top:1px solid var(--stone-200)">
          ${owner ? `${v ? '<a class="btn btn-secondary btn-sm" href="#/app/viewings">Viewings</a>' : ''}${o ? `<a class="btn btn-secondary btn-sm" href="#/app/offers">${rental ? 'Applications' : 'Offers'}</a>` : ''}`
            : `${!v && t.property_status === 'published' ? '<button class="btn btn-secondary btn-sm" id="book-v">Book a viewing</button>' : ''}${(!o || ['rejected', 'withdrawn'].includes(o.status)) && t.property_status === 'published' && state.user.role === (rental ? 'tenant' : 'buyer') ? `<button class="btn btn-secondary btn-sm" id="make-o">${rental ? 'Apply to rent' : 'Make an offer'}</button>` : ''}${o ? `<a class="btn btn-secondary btn-sm" href="#/app/offers?tab=sent">Your ${offerWord(o.kind)}</a>` : ''}`}
          ${deal ? `<a class="btn btn-primary btn-sm" href="#/app/deals/${deal.id}">Open sale</a>` : ''}${o?.lease_id ? `<a class="btn btn-primary btn-sm" href="#/app/leases/${o.lease_id}">Open lease</a>` : ''}</div></section>
      <p class="xsmall muted">Messages are visible only to you and ${esc(other)}. Do not send deposits before you have seen the property and its documents.</p></div></div>`);
  const chat = document.getElementById('chat'); chat.scrollTop = chat.scrollHeight;
  const f = document.getElementById('msg-form');
  f.onsubmit = (e) => {
    e.preventDefault(); const val = formValues(f);
    if (!val.body.trim()) return toast('Write a message first.', 'error');
    busy(f.querySelector('[type=submit]'), async () => { await api(`/api/inquiries/${t.id}/messages`, { method: 'POST', body: val }); reloadHash(); });
  };
  document.getElementById('close-thread')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { await api(`/api/inquiries/${t.id}`, { method: 'PATCH', body: { status: 'closed' } }); toast('Conversation closed'); reloadHash(); }));
  document.getElementById('reopen')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { await api(`/api/inquiries/${t.id}`, { method: 'PATCH', body: { status: 'open' } }); reloadHash(); }));
  const prop = { id: t.property_id, purpose: t.property_purpose, price: t.property_price, owner: { name: t.to_name } };
  document.getElementById('book-v')?.addEventListener('click', () => viewingDialog(prop, reloadHash));
  document.getElementById('make-o')?.addEventListener('click', () => offerDialog(prop, reloadHash));
});

// ---------------------------------------------------------------------------
// Viewings
on('/app/viewings', async (_, q) => {
  if (!guard()) return;
  wsPage('viewings', { title: 'Viewings' }, loading());
  const data = await api('/api/viewings');
  const admin = state.user.role === 'admin';
  const lister = LISTERS.includes(state.user.role) || admin;
  const tab = q.tab || (lister && (data.incoming.length || !data.outgoing.length) ? 'incoming' : 'outgoing');
  const list = data[tab] || [];
  const incoming = tab === 'incoming';
  wsPage('viewings', { title: 'Viewings', sub: admin ? 'All viewing requests on the platform.' : incoming ? 'Requests to visit your listings. Confirm, suggest another time or decline.' : 'Visits you have asked to make.' },
    `${lister && !admin ? tabs('#/app/viewings', tab, [['incoming', 'At my listings', data.incoming.length], ['outgoing', 'My visits', data.outgoing.length]]) : ''}
    ${list.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Property</th><th>${incoming ? 'Visitor' : 'Listed by'}</th><th>When</th><th>Notes</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${list.map((v) => `<tr><td><div class="prop-row">${thumb(v.property_photos[0])}<div><a class="cell-title" href="#/property/${v.property_id}">${esc(v.property_title)}</a><div class="cell-sub">${esc(v.property_area)} · ${esc(v.property_ref)}</div></div></div></td>
        <td data-label="${incoming ? 'Visitor' : 'Listed by'}">${incoming ? `${esc(v.requester_name)}<div class="cell-sub">${esc(v.requester_phone || v.requester_email)}</div>` : `${esc(v.owner_name)}<div class="cell-sub">${esc(ROLE_LABEL[v.owner_role])}${['confirmed'].includes(v.status) && v.owner_phone ? ' · ' + esc(v.owner_phone) : ''}</div>`}</td>
        <td data-label="When"><b>${fmtDate(v.view_date)}</b><div class="cell-sub">${esc(v.view_time)}${v.status === 'requested' ? ' (requested)' : ''}</div></td>
        <td data-label="Notes" class="small" style="max-width:260px">${v.note ? `“${esc(v.note)}”` : ''}${v.owner_note ? `<div class="cell-sub">Owner: ${esc(v.owner_note)}</div>` : ''}</td>
        <td data-label="Status">${badge(v.status === 'confirmed' ? 'scheduled' : v.status, { confirmed: 'Confirmed', completed: 'Visited' }[v.status])}</td>
        <td class="actions-cell"><div class="row-actions">${admin ? '' : incoming
          ? `${v.status === 'requested' ? `<button class="btn btn-primary btn-sm" data-v="confirm" data-id="${v.id}">Confirm</button>` : ''}${v.status === 'confirmed' ? `<button class="btn btn-secondary btn-sm" data-v="complete" data-id="${v.id}">Mark visited</button>` : ''}${['requested', 'confirmed'].includes(v.status) ? `<button class="btn btn-ghost btn-sm" data-v="decline" data-id="${v.id}">Decline</button>` : ''}`
          : `${['requested', 'confirmed'].includes(v.status) ? `<button class="btn btn-ghost btn-sm" data-v="cancel" data-id="${v.id}">Cancel</button>` : ''}${v.status === 'completed' ? `<a class="btn btn-secondary btn-sm" href="#/property/${v.property_id}">Next step</a>` : ''}`}</div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="panel">${emptyState(incoming ? 'No viewing requests' : 'No viewings booked', incoming ? 'When someone asks to visit one of your listings, it appears here.' : 'Use “Book a viewing” on a listing page to arrange a visit.', incoming ? '' : '<a class="btn btn-primary" href="#/properties">Search properties</a>')}</div>`}`);
  app().querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => {
    const v = list.find((x) => x.id === Number(b.dataset.id)); const act = b.dataset.v;
    dialog({
      title: { confirm: 'Confirm the viewing', decline: 'Decline this viewing?', complete: 'Mark as visited?', cancel: 'Cancel your viewing?' }[act],
      confirm: { confirm: 'Confirm viewing', decline: 'Decline', complete: 'Mark visited', cancel: 'Cancel viewing' }[act], danger: ['decline', 'cancel'].includes(act),
      body: `<div class="stack">${act === 'confirm' ? `<p class="small muted" style="margin:0">Keep the requested time or change it. ${esc(v.requester_name)} will be notified.</p><div class="grid-2">${field('Date', `<input type="date" name="date" value="${v.view_date}" min="${plusDays(0)}">`)}${field('Time', `<input type="time" name="time" value="${v.view_time}">`)}</div>` : ''}
        ${act === 'complete' ? '<p class="small muted" style="margin:0">The visitor can then make an offer or apply from the listing page.</p>' : ''}
        ${act !== 'complete' ? field(act === 'cancel' ? 'Note for the owner' : 'Note for the visitor', '<textarea name="note" rows="3"></textarea>', { optional: act !== 'decline', hint: act === 'confirm' ? 'For example: the gate number or who will meet them.' : '' }) : ''}</div>`,
      onConfirm: async (val) => { await api(`/api/viewings/${v.id}`, { method: 'PATCH', body: { action: act, ...val } }); toast('Viewing updated'); reloadHash(); },
    });
  }));
});

// ---------------------------------------------------------------------------
// Offers (purchases) and applications (rentals)
on('/app/offers', async (_, q) => {
  if (!guard()) return;
  wsPage('offers', { title: 'Offers' }, loading());
  const data = await api('/api/offers');
  const role = state.user.role; const admin = role === 'admin';
  const lister = LISTERS.includes(role) || admin;
  const tab = q.tab || (lister && (data.received.length || !data.sent.length) ? 'received' : 'sent');
  const list = data[tab] || [];
  const received = tab === 'received';
  const title = role === 'tenant' ? 'Rental applications' : role === 'landlord' ? 'Applications & offers' : 'Offers';
  wsPage('offers', {
    title, sub: admin ? 'Every offer and rental application on the platform (read only).' : received ? 'Offers and applications on your listings. Accept, counter or decline.' : role === 'tenant' ? 'Applications you have sent to landlords.' : 'Offers you have made on properties.',
  }, `${lister && !admin ? tabs('#/app/offers', tab, [['received', 'On my listings', data.received.length], ['sent', 'Made by me', data.sent.length]]) : ''}
    ${list.length ? `<div class="stack">${list.map((o) => offerCard(o, received, admin)).join('')}</div>`
      : `<div class="panel">${emptyState(received ? 'No offers yet' : role === 'tenant' ? 'No applications yet' : 'No offers yet', received ? 'Offers and rental applications on your listings will appear here.' : role === 'tenant' ? 'Use “Apply to rent” on a rental listing.' : 'Use “Make an offer” on a property for sale.', received ? '' : `<a class="btn btn-primary" href="#/properties?purpose=${role === 'tenant' ? 'rent' : 'sale'}">Search properties</a>`)}</div>`}`);
  app().querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => offerAction(list.find((x) => x.id === Number(b.dataset.id)), b.dataset.o)));
});

function offerCard(o, received, admin) {
  const rental = o.kind === 'rental';
  const pct = Math.round((o.amount / o.list_price) * 100);
  const open = ['submitted', 'countered'].includes(o.status);
  let actions = '';
  if (!admin && received && o.status === 'submitted') actions = `<button class="btn btn-primary btn-sm" data-o="accept" data-id="${o.id}">${icon('check')} Accept</button><button class="btn btn-secondary btn-sm" data-o="counter" data-id="${o.id}">Counter</button><button class="btn btn-ghost btn-sm" data-o="reject" data-id="${o.id}">Decline</button>`;
  if (!admin && received && o.status === 'countered') actions = `<span class="small muted">Waiting for ${esc(o.buyer_name.split(' ')[0])} to answer your counter.</span><button class="btn btn-ghost btn-sm" data-o="reject" data-id="${o.id}">Decline</button>`;
  if (!admin && !received && o.status === 'countered') actions = `<button class="btn btn-primary btn-sm" data-o="accept_counter" data-id="${o.id}">${icon('check')} Accept ${taka(o.counter_amount)}</button><button class="btn btn-ghost btn-sm" data-o="withdraw" data-id="${o.id}">Withdraw</button>`;
  if (!admin && !received && o.status === 'submitted') actions = `<span class="small muted">Waiting for ${esc(o.owner_name.split(' ')[0])}.</span><button class="btn btn-ghost btn-sm" data-o="withdraw" data-id="${o.id}">Withdraw</button>`;
  if (o.deal_id) actions = `<a class="btn btn-primary btn-sm" href="#/app/deals/${o.deal_id}">${icon('file')} ${o.deal_status === 'in_progress' ? 'Open sale' : 'Sale record'}</a>`;
  if (o.lease_id) actions = `<a class="btn btn-primary btn-sm" href="#/app/leases/${o.lease_id}">${icon('key')} Open lease</a>`;
  return `<article class="panel offer-card">
    <div class="oc-prop">${thumb(o.property_photos[0])}<div><a class="cell-title" href="#/property/${o.property_id}">${esc(o.property_title)}</a><div class="cell-sub">${esc(o.property_area)} · ${esc(o.property_ref)} · listed at ${taka(o.list_price)}${rental ? '/month' : ''}</div></div>
      <div class="oc-status">${badge(o.status === 'submitted' ? 'offer_submitted' : o.status, o.status === 'submitted' ? (rental ? 'New application' : 'New offer') : null)}${o.deal_status ? ' ' + badge('deal_' + o.deal_status) : ''}</div></div>
    <div class="oc-body">
      <dl class="kv small">
        <dt>${received || admin ? (rental ? 'Applicant' : 'Buyer') : 'To'}</dt><dd>${received || admin ? `<b>${esc(o.buyer_name)}</b> · ${esc(o.buyer_phone || o.buyer_email)}` : `${esc(o.owner_name)} (${esc(ROLE_LABEL[o.owner_role])})`}${admin ? ` → ${esc(o.owner_name)}` : ''}</dd>
        <dt>${rental ? 'Rent offered' : 'Amount offered'}</dt><dd class="num"><b>${taka(o.amount)}</b>${rental ? ' /month' : ` (${takaShort(o.amount)})`} <span class="muted">· ${pct}% of the listed price</span></dd>
        ${o.counter_amount && o.counter_amount !== o.amount ? `<dt>${o.status === 'accepted' ? 'Agreed' : 'Counter-offer'}</dt><dd class="num"><b>${taka(o.counter_amount)}</b>${rental ? ' /month' : ''}</dd>` : ''}
        ${rental ? `<dt>Move in</dt><dd>${fmtDate(o.move_in)} · ${o.lease_months} months</dd>` : ''}
        <dt>Sent</dt><dd>${relTime(o.created_at)}${o.updated_at !== o.created_at ? ` · updated ${relTime(o.updated_at)}` : ''}</dd>
      </dl>
      ${o.message ? `<p class="small" style="margin:10px 0 0;padding:10px 12px;background:var(--paper-50);border-radius:8px">“${esc(o.message)}”</p>` : ''}
      ${o.response_note ? `<p class="small muted" style="margin:8px 0 0">${icon('message')} ${esc(o.response_note)}</p>` : ''}
      ${o.status === 'accepted' && rental && !o.lease_id ? '<p class="small muted" style="margin:8px 0 0">Accepted. The owner will arrange the lease directly.</p>' : ''}
    </div>
    ${actions ? `<div class="oc-actions btn-row">${actions}</div>` : ''}
    ${open && received && !admin && o.status === 'submitted' ? `<p class="xsmall muted" style="margin:0;padding:0 20px 14px">${rental ? 'Accepting creates the lease and rent schedule for this tenant and marks the property as rented.' : 'Accepting opens a sale page with both parties. Other offers stay on file but cannot be accepted while the sale is in progress.'}</p>` : ''}
  </article>`;
}

function offerAction(o, act) {
  const rental = o.kind === 'rental';
  const word = offerWord(o.kind);
  const cfg = {
    accept: { title: rental ? 'Accept this application?' : 'Accept this offer?', confirm: rental ? 'Accept and create lease' : 'Accept and open sale',
      body: rental ? `<p>${esc(o.buyer_name)} becomes the tenant from <b>${fmtDate(o.move_in)}</b> for ${o.lease_months} months at <b>${taka(o.amount)}</b> a month. A deposit of ${taka(o.amount * 2)} is recorded; you can change lease details afterwards.</p>` : `<p>You accept <b>${taka(o.amount)}</b> (${takaShort(o.amount)}) from ${esc(o.buyer_name)}. A sale page opens where you both track the deposit, agreement, payment and registration.</p>` },
    counter: { title: 'Make a counter-offer', confirm: 'Send counter-offer',
      body: `<div class="stack">${field(rental ? 'Your monthly rent (৳)' : 'Your price (৳)', `<input type="number" name="amount" required min="1" value="${Math.round((o.amount + o.list_price) / 2)}">`, { hint: `They offered ${taka(o.amount)}; listed at ${taka(o.list_price)}.` })}${field('Message', '<textarea name="note" rows="3"></textarea>', { optional: true })}</div>` },
    reject: { title: `Decline this ${word}?`, confirm: 'Decline', danger: true, body: field('Reason (shared with them)', '<textarea name="note" rows="3"></textarea>', { optional: true }) },
    accept_counter: { title: 'Accept the counter-offer?', confirm: rental ? 'Accept and create lease' : 'Accept and open sale', body: `<p>You agree to <b>${taka(o.counter_amount)}</b>${rental ? ' a month' : ''}. ${rental ? 'Your lease and rent schedule are created straight away.' : 'A sale page opens where you and the seller track each step to registration.'}</p>` },
    withdraw: { title: `Withdraw your ${word}?`, confirm: 'Withdraw', danger: true, body: '<p>The owner will be notified. You can make a new one later while the property is on the market.</p>' },
  }[act];
  dialog({
    ...cfg,
    onConfirm: async (v) => {
      const r = await api(`/api/offers/${o.id}`, { method: 'PATCH', body: { action: act, ...v } });
      toast({ accept: 'Accepted', counter: 'Counter-offer sent', reject: 'Declined', accept_counter: 'Accepted', withdraw: 'Withdrawn' }[act]);
      if (r.deal_id) go(`#/app/deals/${r.deal_id}`); else if (r.lease_id) go(`#/app/leases/${r.lease_id}`); else reloadHash();
    },
  });
}

// ---------------------------------------------------------------------------
// Sales
const progressBar = (d) => `<div class="progress" role="img" aria-label="${d.progress.done} of ${d.progress.total} steps done"><span style="width:${Math.round((d.progress.done / d.progress.total) * 100)}%"></span></div>`;
on('/app/deals', async () => {
  if (!guard()) return;
  const role = state.user.role;
  const title = role === 'buyer' ? 'Purchases' : role === 'admin' ? 'Sales' : 'Sales';
  wsPage('deals', { title }, loading());
  const { items } = await api('/api/deals');
  wsPage('deals', { title, sub: role === 'admin' ? 'Every sale opened on PropNest after an offer was accepted.' : 'Sales opened when an offer is accepted. Track each step from booking money to registration.' },
    items.length ? `<div class="panel table-wrap"><table class="data stack-sm-table"><thead><tr><th>Property</th><th>${role === 'admin' ? 'Parties' : role === 'buyer' ? 'Seller' : 'Buyer'}</th><th class="num">Price</th><th>Progress</th><th>Status</th><th><span class="sr-only">Open</span></th></tr></thead><tbody>
      ${items.map((d) => `<tr><td><div class="prop-row">${thumb(d.property?.photos?.[0])}<div><a class="cell-title" href="#/app/deals/${d.id}">${esc(d.property?.title)}</a><div class="cell-sub">${esc(d.property?.area)} · ${esc(d.property?.ref)} · opened ${relTime(d.created_at)}</div></div></div></td>
        <td data-label="Parties">${role === 'admin' ? `${esc(d.seller.name)} → ${esc(d.buyer.name)}` : esc(d.viewer === 'buyer' ? d.seller.name : d.buyer.name)}</td>
        <td class="num" data-label="Price">${taka(d.price)}<div class="cell-sub">${takaShort(d.price)}</div></td>
        <td data-label="Progress" style="min-width:150px">${progressBar(d)}<div class="cell-sub">${d.progress.done} of ${d.progress.total} steps</div></td>
        <td data-label="Status">${badge('deal_' + d.status)}</td><td class="actions-cell"><a class="btn btn-secondary btn-sm" href="#/app/deals/${d.id}">Open</a></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="panel">${emptyState('No sales yet', role === 'buyer' ? 'When a seller accepts your offer, the sale appears here.' : 'When you accept an offer on one of your listings, the sale appears here.', role === 'buyer' ? '<a class="btn btn-primary" href="#/properties?purpose=sale">Properties for sale</a>' : '<a class="btn btn-secondary" href="#/app/offers">Offers</a>')}</div>`);
});

on('/app/deals/:id', async ({ id }) => {
  if (!guard()) return;
  wsPage('deals', { title: 'Sale' }, loading());
  const { deal: d, events, documents, offer, legal } = await api(`/api/deals/${id}`);
  const me = d.viewer; const open = d.status === 'in_progress';
  const other = me === 'seller' ? d.buyer : d.seller;
  const p = d.property;
  const canTick = (s) => open && me !== 'admin' && (s.who === 'both' || s.who === me);
  const whoLabel = { seller: 'Seller', buyer: 'Buyer', both: 'Either party' };
  const banner = d.status === 'completed'
    ? `<div class="notice notice-success span-12">${icon('check')}<span><b>Sale completed ${fmtDate(d.completed_at)}.</b> ${me === 'buyer' ? 'Congratulations on your new property.' : ''} The listing is marked sold and other open offers were closed.</span></div>`
    : d.status === 'cancelled' ? `<div class="notice notice-warning span-12">${icon('alert')}<span><b>Sale cancelled.</b> ${esc(d.cancel_reason || '')} The property went back on the market.</span></div>`
      : d.missing_required.length ? `<div class="notice span-12">${icon('info')}<span>Next: <b>${esc(d.steps.find((s) => !s.done)?.label || '')}</b>. ${me === 'seller' ? 'You can confirm completion once every required step is ticked.' : 'The seller confirms completion after registration.'}</span></div>`
        : `<div class="notice notice-success span-12">${icon('check')}<span>All required steps are done. ${me === 'seller' ? 'Confirm completion to mark the property sold.' : 'Waiting for the seller to confirm completion.'}</span></div>`;
  wsPage('deals', {
    title: p.title, sub: `${esc(p.area)} · ${esc(p.ref)} · ${me === 'admin' ? `${esc(d.seller.name)} selling to ${esc(d.buyer.name)}` : `${me === 'seller' ? 'Selling to' : 'Buying from'} ${esc(other.name)}`}`,
    actions: `<a class="btn btn-ghost" href="#/app/deals">${icon('chevronLeft')} All sales</a>${open && me === 'seller' ? `<button class="btn btn-primary" id="complete" ${d.missing_required.length ? 'aria-disabled="true"' : ''}>${icon('check')} Confirm sale completed</button>` : ''}${open && me !== 'admin' ? '<button class="btn btn-secondary" id="cancel-deal">Cancel sale</button>' : ''}`,
  }, `<div class="ws-grid">
    ${banner}
    <section class="panel span-4"><div class="metric"><div class="label">Agreed price</div><div class="value">${taka(d.price)}</div><div class="sub">${takaShort(d.price)} · listed at ${takaShort(p.price)}${offer ? ` · first offer ${takaShort(offer.amount)}` : ''}</div>
      <hr class="rule" style="margin:16px 0">${progressBar(d)}<div class="sub">${d.progress.done} of ${d.progress.total} steps · ${badge('deal_' + d.status)}</div></div></section>
    <section class="panel span-8"><div class="panel-head"><h2>Parties</h2></div><div class="panel-body parties">
      ${[['Seller', d.seller], ['Buyer', d.buyer]].map(([k, x]) => `<div style="display:flex;gap:12px;align-items:center"><div class="monogram" style="width:44px;height:44px">${initials(x.name)}</div><div><div class="xsmall muted">${k}${x.role === 'agent' ? ' (listing agent)' : x.role === 'developer' ? ' (developer)' : ''}</div><b>${esc(x.name)}</b><div class="small muted">${esc(x.phone || '')} · ${esc(x.email)}</div></div></div>`).join('')}
    </div></section>
    <section class="panel span-7"><div class="panel-head"><h2>Steps to completion</h2><span class="small muted">Required steps are marked</span></div>
      <ul class="deal-steps">${d.steps.map((s) => `<li class="${s.done ? 'done' : ''}">
        <label><input type="checkbox" data-step="${s.key}" ${s.done ? 'checked' : ''} ${canTick(s) ? '' : 'disabled'}><span><b>${esc(s.label)}</b>${s.required ? ' <span class="badge badge-neutral">Required</span>' : ''}
          <span class="small muted" style="display:block">${s.done ? `Done by ${esc(s.done_by || '')} · ${esc(s.done_at || '')}` : `${whoLabel[s.who]} ticks this`}${s.hint && !s.done ? ` · ${esc(s.hint)}` : ''}</span></span></label></li>`).join('')}</ul></section>
    <div class="span-5 stack">
      <section class="panel"><div class="panel-head"><h2>Legal help</h2></div><div class="panel-body">
        ${legal.length ? `<ul class="plain-list">${legal.map((b) => `<li>${badge(b.status)} <a href="#/app/bookings?open=${b.id}">${esc(b.topic)}</a><div class="xsmall muted">${esc(b.lawyer_name)}${b.preferred_date ? ` · ${fmtDate(b.preferred_date)} ${esc(b.preferred_time || '')}` : ''}</div></li>`).join('')}</ul>` : '<p class="small muted" style="margin-top:0">No lawyer requested for this property yet.</p>'}
        ${open && me !== 'admin' ? `<a class="btn btn-secondary btn-sm" style="margin-top:10px" href="#/lawyers?practice=${encodeURIComponent('Property purchase & title')}&property=${p.id}">${icon('scale')} Request a title check</a>` : ''}</div></section>
      ${me === 'admin' ? '' : docsPanel('deal', d.id, documents, `Visible to you and ${esc(other.name)} only`, { canUpload: open })}
    </div>
    <section class="panel span-12"><div class="panel-head"><h2>Timeline</h2></div>
      <ul class="timeline">${[...events].reverse().map((e) => `<li style="grid-template-columns:auto 1fr auto"><div class="monogram" style="width:32px;height:32px;font-size:12px">${initials(e.actor_name || 'PN')}</div><div><b class="small">${esc(e.actor_name || 'PropNest')}</b><div class="small">${esc(e.text)}</div></div><span class="xsmall muted">${relTime(e.created_at)}</span></li>`).join('')}</ul>
      ${open && me !== 'admin' ? `<form id="note-form" class="panel-body btn-row" style="border-top:1px solid var(--stone-200)" novalidate><label class="sr-only" for="note-text">Add a note</label><input id="note-text" name="text" type="text" placeholder="Add a note for ${esc(other.name)} (for example: registration booked for Sunday 11 am)" style="flex:1;min-width:220px"><button class="btn btn-secondary" type="submit">Add note</button></form>` : ''}
    </section></div>`);
  app().querySelectorAll('[data-step]').forEach((c) => (c.onchange = async () => {
    c.disabled = true;
    try { await api(`/api/deals/${d.id}/steps`, { method: 'POST', body: { key: c.dataset.step, done: c.checked } }); toast(c.checked ? 'Step completed' : 'Step reopened'); reloadHash(); }
    catch (e) { toast(e.message, 'error'); c.checked = !c.checked; c.disabled = false; }
  }));
  document.getElementById('note-form')?.addEventListener('submit', (e) => {
    e.preventDefault(); const v = formValues(e.target); if (!v.text.trim()) return;
    busy(e.target.querySelector('[type=submit]'), async () => { await api(`/api/deals/${d.id}/notes`, { method: 'POST', body: v }); reloadHash(); });
  });
  document.getElementById('complete')?.addEventListener('click', () => {
    if (d.missing_required.length) return toast(`Tick these first: ${d.missing_required.join('; ')}`, 'error');
    dialog({ title: 'Confirm the sale is complete?', confirm: 'Confirm completion', body: `<p>The property is marked <b>sold</b>, ${esc(d.buyer.name)} gets a purchase record, and any other open offers are closed with a notice.</p>`,
      onConfirm: async () => { await api(`/api/deals/${d.id}/complete`, { method: 'POST', body: {} }); toast('Sale completed'); reloadHash(); } });
  });
  document.getElementById('cancel-deal')?.addEventListener('click', () => dialog({
    title: 'Cancel this sale?', confirm: 'Cancel sale', danger: true, body: field('Reason', '<textarea name="reason" rows="3" required></textarea>', { hint: `Shared with ${other.name}. The property goes back on the market.` }),
    onConfirm: async (v) => { await api(`/api/deals/${d.id}/cancel`, { method: 'POST', body: v }); toast('Sale cancelled'); reloadHash(); },
  }));
  if (me !== 'admin') wireDocs('deal', d.id, reloadHash);
});

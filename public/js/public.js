// Public website: home, search, property dossier, listing flow, lawyers, auth, info pages.
import {
  state, api, qs, esc, taka, takaShort, fmtDate, icon, LOGO, img, badge, sampleBadge, toast, dialog, field, options, wireLabels,
  on, go, setTitle, formValues, fileToDataUrl, busy, initials, label, ROLE_LABEL, PLACEHOLDER,
} from './core.js';

const app = () => document.getElementById('app');
const HERO_IMG = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1800&q=72';
const RENT_IMG = 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=70';
const BUY_IMG = 'https://images.unsplash.com/photo-1460317442991-0ec209397118?auto=format&fit=crop&w=1200&q=70';
const AUTH_IMG = 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1400&q=70';
const LISTER = ['landlord', 'seller', 'agent', 'developer', 'admin'];

// ---------------------------------------------------------------------------
// Layout
function header(active) {
  const u = state.user;
  const nav = [['buy', '#/properties?purpose=sale', 'Buy'], ['rent', '#/properties?purpose=rent', 'Rent'], ['lawyers', '#/lawyers', 'Find a lawyer'], ['management', '#/management', 'Property management'], ['how', '#/how-it-works', 'How it works']];
  return `
  <div class="demo-strip"><div class="container"><strong>Demo build.</strong><span>Listings and profiles marked “Sample” are demonstration content.</span><span class="hide-sm">Try a role: <a href="#/login">demo accounts</a></span></div></div>
  <header class="site-header" id="site-header"><div class="container bar">
    <a class="wordmark" href="#/">${LOGO}PropNest</a>
    <nav class="main-nav" aria-label="Main">${nav.map(([k, h, t]) => `<a href="${h}" ${k === active ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    <div class="header-actions">
      ${u ? `<a class="btn btn-ghost hide-sm" href="#/app">${icon('layers')} Workspace</a>` : '<a class="btn btn-ghost" href="#/login">Log in</a>'}
      <a class="btn btn-primary" href="${u && !LISTER.includes(u.role) ? '#/app' : '#/list-property'}">${u && !LISTER.includes(u.role) ? 'Open workspace' : 'List a property'}</a>
      <button class="icon-btn menu-btn" id="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav">${icon('menu')}</button>
    </div></div>
    <nav class="mobile-nav container" id="mobile-nav" aria-label="Mobile" style="padding-bottom:14px">${u ? `<a class="btn btn-ghost" style="justify-content:flex-start;width:100%" href="#/app">${icon('layers')} My workspace</a>` : ''}${nav.map(([, h, t]) => `<a class="btn btn-ghost" style="justify-content:flex-start;width:100%" href="${h}">${t}</a>`).join('')}
      <div class="btn-row" style="margin-top:8px">${u ? '<a class="btn btn-secondary" style="flex:1" href="#/app">Workspace</a>' : '<a class="btn btn-secondary" style="flex:1" href="#/login">Log in</a>'}${!u || LISTER.includes(u.role) ? '<a class="btn btn-primary" style="flex:1" href="#/list-property">List a property</a>' : ''}</div></nav>
  </header>`;
}
function footer() {
  return `<footer class="site-footer"><div class="container">
    <div class="cols">
      <div><a class="wordmark" href="#/">${LOGO}PropNest</a><p style="margin-top:14px;max-width:32ch">Property search, rental management and access to property lawyers in Bangladesh.</p></div>
      <div><h4>Marketplace</h4><ul><li><a href="#/properties?purpose=rent">Homes for rent</a></li><li><a href="#/properties?purpose=sale">Property for sale</a></li><li><a href="#/list-property">List a property</a></li></ul></div>
      <div><h4>Property management</h4><ul><li><a href="#/management">For landlords</a></li><li><a href="#/management#plans">Plans and fees</a></li><li><a href="#/app">Tenant workspace</a></li></ul></div>
      <div><h4>Legal services</h4><ul><li><a href="#/lawyers">Find a lawyer</a></li><li><a href="#/how-it-works#credentials">Credential review</a></li><li><a href="#/register?role=lawyer">Join as a lawyer</a></li></ul></div>
      <div><h4>Help &amp; policies</h4><ul><li><a href="#/how-it-works">How it works</a></li><li><a href="#/how-it-works#listings">What listings tell you</a></li><li><a href="#/how-it-works#privacy">Documents &amp; privacy</a></li><li><a href="#/app/support">Report a problem</a></li></ul></div>
    </div>
    <div class="legal"><span>© ${new Date().getFullYear()} PropNest. Legal advice on PropNest is provided by the lawyer you engage, not by PropNest.</span><span>Amounts in Bangladeshi Taka (৳).</span></div>
  </div></footer>`;
}
export function publicPage(active, body) {
  app().innerHTML = `${header(active)}<main id="main">${body}</main>${footer()}`;
  const h = document.getElementById('site-header');
  const onScroll = () => h && h.classList.toggle('scrolled', window.scrollY > 8);
  window.onscroll = onScroll; onScroll();
  const mb = document.getElementById('menu-btn'); const mn = document.getElementById('mobile-nav');
  if (mb && mn) {
    const setOpen = (open) => { mn.classList.toggle('open', open); mb.setAttribute('aria-expanded', String(open)); mb.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); mb.innerHTML = icon(open ? 'x' : 'menu'); };
    mb.onclick = (e) => { e.stopPropagation(); setOpen(!mn.classList.contains('open')); };
    mn.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    mn.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setOpen(false); mb.focus(); } });
  }
  wireLabels(app());
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------------------
// Listing card
export function priceLine(p) {
  return p.purpose === 'rent' ? `${taka(p.price)} <small>/ month</small>` : `${takaShort(p.price)}`;
}
export function factsLine(p) {
  return `<div class="facts">${p.beds ? `<span>${icon('bed')}${p.beds} bed</span>` : ''}${p.baths ? `<span>${icon('bath')}${p.baths} bath</span>` : ''}${p.size_sqft ? `<span>${icon('ruler')}${p.size_sqft.toLocaleString('en-IN')} sq ft</span>` : ''}<span>${esc(p.type)}</span></div>`;
}
export function listingCard(p) {
  const avail = p.purpose === 'rent' && p.available_from && p.available_from > (state.meta?.today || '') ? `Available ${fmtDate(p.available_from, { year: false })}` : '';
  return `<article class="lcard">
    <div class="media">${img(p.photos[0], `${p.title}, ${p.area}`)}
      <div class="tags"><span class="badge badge-dark">${p.purpose === 'rent' ? 'For rent' : 'For sale'}</span>${p.featured ? '<span class="badge badge-neutral">Featured</span>' : ''}</div>
    </div>
    <button class="save" data-save="${p.id}" aria-pressed="${p.saved}" aria-label="${p.saved ? 'Remove from saved' : 'Save property'}">${icon('heart')}</button>
    <div class="body">
      <div class="price num">${priceLine(p)}</div>
      <h3 class="title"><a class="cover-link" href="#/property/${p.id}" aria-label="${esc(p.title)}"></a>${esc(p.title)}</h3>
      <div class="loc">${icon('pin')}${esc(p.area)}, ${esc(p.city)} ${p.is_sample ? sampleBadge() : ''} ${avail ? `<span class="muted">· ${avail}</span>` : ''}</div>
      ${factsLine(p)}
    </div></article>`;
}
const skeletonCards = (n) => Array.from({ length: n }, () => `<div><div class="skel" style="aspect-ratio:4/3"></div><div class="skel" style="height:22px;width:40%;margin-top:14px"></div><div class="skel" style="height:16px;width:80%;margin-top:8px"></div><div class="skel" style="height:14px;width:60%;margin-top:8px"></div></div>`).join('');

// ---------------------------------------------------------------------------
// Home
on('/', async () => {
  setTitle('');
  const m = state.meta;
  publicPage('', `
  <section class="hero"><div class="container">
    <div class="hero-grid">
      <div class="hero-copy">
        <span class="eyebrow">Property, management &amp; legal services</span>
        <h1>A better way to move, manage, and make property decisions.</h1>
        <p class="lede">Search homes to rent or buy across Bangladesh, keep tenant, lease and rent records in one workspace, and book a property lawyer before you sign.</p>
        <div class="btn-row"><a class="btn btn-primary" href="#/properties">Explore properties ${icon('arrowRight')}</a><a class="btn btn-secondary" href="#/list-property">List your property</a></div>
      </div>
      <figure class="hero-figure">${img(HERO_IMG, 'Residential apartment building facade')}<figcaption>Illustrative photograph</figcaption></figure>
    </div>
    <form class="hero-search searchbar" id="hero-search" role="search" aria-label="Property search">
      <div class="seg-cell"><span class="label xsmall muted">I want to</span><div class="segmented" role="group" aria-label="Purpose">
        <button type="button" data-purpose="rent" aria-pressed="true">Rent</button><button type="button" data-purpose="sale" aria-pressed="false">Buy</button></div></div>
      <div class="cell"><label for="hs-area">Location</label><select id="hs-area" name="area">${options(m.areas, '', { blank: 'Any area' })}</select></div>
      <div class="cell"><label for="hs-type">Property type</label><select id="hs-type" name="type">${options(m.types, '', { blank: 'Any type' })}</select></div>
      <div class="cell"><label for="hs-max">Budget up to</label><select id="hs-max" name="max"></select></div>
      <div class="go"><button class="btn btn-primary" type="submit">${icon('search')} Search</button></div>
    </form>
  </div></section>

  <section class="section"><div class="container">
    <div class="section-head"><div><span class="eyebrow">Start here</span><h2>What brings you to PropNest?</h2></div></div>
    <div class="purpose-grid">
      <a class="purpose p-rent" href="#/properties?purpose=rent"><div class="ph">${img(RENT_IMG, '')}</div><span class="num-label">01</span><h3>Rent a home ${icon('arrowRight')}</h3><p>Flats, studios and family apartments with rent, size and availability shown up front.</p></a>
      <a class="purpose p-buy" href="#/properties?purpose=sale"><div class="ph">${img(BUY_IMG, '')}</div><span class="num-label">02</span><h3>Buy a property ${icon('arrowRight')}</h3><p>Apartments, houses and land from owners, agents and developers.</p></a>
      <div class="p-side">
        <a class="purpose" href="#/list-property"><span class="num-label">03</span><h3>List a property ${icon('arrowRight')}</h3><p>A guided listing in six short steps, reviewed before it goes live.</p></a>
        <a class="purpose" href="#/lawyers"><span class="num-label">04</span><h3>Get legal support ${icon('arrowRight')}</h3><p>Book a consultation or a document review with a property lawyer.</p></a>
      </div>
    </div>
  </div></section>

  <section class="section"><div class="container">
    <div class="section-head"><div><span class="eyebrow">On the market</span><h2>Featured properties</h2></div><a class="btn btn-secondary" href="#/properties">View all properties ${icon('arrowRight')}</a></div>
    <div class="listing-grid" id="featured">${skeletonCards(6)}</div>
  </div></section>

  <section class="section"><div class="container">
    <div class="section-head"><div><span class="eyebrow">One platform</span><h2>Discover, manage and get legal support — without starting over each time.</h2></div></div>
    <div class="flow">
      <div><span class="step">DISCOVER</span><h3>Find and compare</h3><p>Filter by area, budget, type, bedrooms and facilities. Save listings and contact owners or agents, with every inquiry kept in your workspace.</p></div>
      <div><span class="step">MANAGE</span><h3>Run the tenancy</h3><p>Once a home is let, landlords record the lease, and PropNest creates the monthly rent schedule, tracks payments and sends reminders to both sides.</p></div>
      <div><span class="step">GET ADVICE</span><h3>Check before you sign</h3><p>Share an agreement or title document with a lawyer you choose, only for that request, and keep the review on record.</p></div>
    </div>
  </div></section>

  <section class="band"><div class="container split">
    <div>
      <span class="eyebrow">For property owners and landlords</span>
      <h2>Know who has paid, what is due and what needs fixing.</h2>
      <ul class="checklist">
        <li>${icon('check')}<span><b>Tenant and lease records</b> — dates, deposit, rent and due day for every unit.</span></li>
        <li>${icon('check')}<span><b>Rent ledger</b> — monthly charges created automatically; record cash, bKash, Nagad or bank payments.</span></li>
        <li>${icon('check')}<span><b>Reminders</b> — tenants are reminded before the due date; you are told when rent is overdue.</span></li>
        <li>${icon('check')}<span><b>Maintenance</b> — tenants report issues; you track them to resolution.</span></li>
        <li>${icon('check')}<span><b>Income and expenses</b> — reports built from what you record.</span></li>
      </ul>
      <a class="btn btn-primary" href="#/management">See property management</a>
    </div>
    <div class="preview-frame" aria-label="Preview of the landlord rent ledger">
      <div class="pf-top"><i></i><i></i><i></i><span style="margin-left:8px">Rent ledger · sample data</span></div>
      <div class="pf-body"><div class="pf-side"><span>Overview</span><span>Properties</span><span>Tenants &amp; leases</span><span class="on">Rent ledger</span><span>Maintenance</span><span>Finances</span></div>
      <div class="pf-main"><b style="font-size:15px">December rent</b>
        <table><thead><tr><th>Tenant</th><th>Due</th><th style="text-align:right">Amount</th><th>Status</th></tr></thead><tbody>
          <tr><td>Flat 5B</td><td>5 Dec</td><td class="num" style="text-align:right">৳28,000</td><td>${badge('overdue')}</td></tr>
          <tr><td>Flat 3A</td><td>10 Dec</td><td class="num" style="text-align:right">৳16,000</td><td>${badge('pending')}</td></tr>
          <tr><td>7th floor</td><td>5 Dec</td><td class="num" style="text-align:right">৳35,000</td><td>${badge('paid')}</td></tr>
        </tbody></table></div></div>
    </div>
  </div></section>

  <section class="section"><div class="container split rev">
    <div class="lawyer-preview" id="lawyer-preview"><div class="skel" style="height:120px"></div><div class="skel" style="height:120px"></div></div>
    <div>
      <span class="eyebrow">Legal support</span>
      <h2>Talk to a property lawyer before you sign or buy.</h2>
      <p class="measure muted" style="margin-top:14px">Search lawyers by practice area and consultation format, request a consultation, or share a rental agreement or title document for review. You see the fee before you send a request.</p>
      <div class="notice" style="margin:20px 0 24px">${icon('info')}<span>Legal advice is provided by the lawyer you engage. PropNest reviews submitted credentials before showing a “Credentials reviewed” status; it does not guarantee advice or outcomes.</span></div>
      <a class="btn btn-primary" href="#/lawyers">Find a lawyer</a>
    </div>
  </div></section>

  <section class="section"><div class="container split">
    <div>
      <span class="eyebrow">Practical AI assistance</span>
      <h2>Help with the paperwork, not the decisions.</h2>
      <p class="measure muted" style="margin-top:14px">When you list a property, PropNest can draft a description from the facts you enter. Landlords can get a plain-language summary of the income and expenses they have recorded. You review and edit everything before it is used.</p>
      <p class="small muted">AI does not value property, verify ownership or give legal advice.</p>
    </div>
    <div class="ai-demo">
      <div class="ai-in"><span class="tag">2 bed</span><span class="tag">2 bath</span><span class="tag">950 sq ft</span><span class="tag">Mirpur</span><span class="tag">Gas connection</span><span class="tag">৳16,000 / month</span></div>
      <div class="ai-out"><span class="ai-label">${icon('spark')} Draft description</span><p style="margin-top:8px">A practical 2-bedroom flat for rent in Mirpur, Dhaka, with approximately 950 sq ft of space and 2 bathrooms. Facilities include a piped gas connection.</p></div>
      <div class="ai-note">Review the draft for accuracy before publishing.</div>
    </div>
  </div></section>

  <section class="section"><div class="container">
    <div class="section-head"><div><span class="eyebrow">Trust and transparency</span><h2>What PropNest checks — and what it does not.</h2></div><a class="btn btn-text" href="#/how-it-works">Read how it works ${icon('arrowRight')}</a></div>
    <div class="trust-grid">
      <div><h3>Listings are reviewed, not certified</h3><p>New listings are checked for completeness and obvious problems before they go live. A listing on PropNest does not establish ownership, title or legal status.</p></div>
      <div><h3>Lawyer credentials</h3><p>Lawyers submit their enrolment details and documents. Profiles show whether credentials are submitted, under review or reviewed.</p></div>
      <div><h3>Documents stay scoped</h3><p>A document shared on a request is visible to you and that lawyer only. Lease documents are visible to the landlord and tenant on that lease.</p></div>
      <div><h3>Fees before you confirm</h3><p>Consultation and review fees, plans and featured-listing prices are shown before you send a request or choose a plan.</p></div>
    </div>
  </div></section>`);

  // search form
  const form = document.getElementById('hero-search');
  let purpose = 'rent';
  const budgets = () => (purpose === 'rent' ? [[15000, '৳15,000'], [25000, '৳25,000'], [40000, '৳40,000'], [80000, '৳80,000'], [200000, '৳2 lakh']] : [[5000000, '৳50 lakh'], [10000000, '৳1 crore'], [20000000, '৳2 crore'], [50000000, '৳5 crore']]);
  const fillBudget = () => { form.max.innerHTML = options(budgets(), '', { blank: 'Any budget' }); };
  fillBudget();
  form.querySelectorAll('[data-purpose]').forEach((b) => (b.onclick = () => {
    purpose = b.dataset.purpose; form.querySelectorAll('[data-purpose]').forEach((x) => x.setAttribute('aria-pressed', x === b)); fillBudget();
  }));
  form.onsubmit = (e) => { e.preventDefault(); const v = formValues(form); go('#/properties' + qs({ purpose, area: v.area, type: v.type, max: v.max })); };

  const [feat, lawyers] = await Promise.all([api('/api/properties/featured'), api('/api/lawyers?reviewed=1')]);
  const fEl = document.getElementById('featured');
  if (fEl) fEl.innerHTML = feat.items.length ? feat.items.map(listingCard).join('') : '<p class="muted">No published listings yet.</p>';
  const lEl = document.getElementById('lawyer-preview');
  if (lEl) lEl.innerHTML = lawyers.items.slice(0, 2).map(lawyerRow).join('') || '<p class="muted">Lawyer profiles will appear here once credentials are reviewed.</p>';
});

// ---------------------------------------------------------------------------
// Search / results
on('/properties', async (_, q, qa) => {
  const m = state.meta;
  const purpose = q.purpose || '';
  setTitle(purpose === 'rent' ? 'Homes for rent' : purpose === 'sale' ? 'Property for sale' : 'Search properties');
  const view = localStorage.getItem('pn_view') || 'grid';
  const facilities = qa.getAll('facility');
  publicPage(purpose === 'rent' ? 'rent' : purpose === 'sale' ? 'buy' : '', `
  <div class="page-head"><div class="container">
    <div class="crumbs"><a href="#/">Home</a> / Properties</div>
    <div style="display:flex;justify-content:space-between;align-items:end;gap:16px;flex-wrap:wrap">
      <div><h1>${purpose === 'rent' ? 'Homes and spaces for rent' : purpose === 'sale' ? 'Property for sale' : 'All properties'}</h1><p class="muted" id="result-count" style="margin:8px 0 0">Searching…</p></div>
      <form id="kw" role="search" style="display:flex;gap:8px;min-width:min(420px,100%)"><label class="sr-only" for="kw-q">Search by keyword or reference</label><input id="kw-q" type="search" name="q" value="${esc(q.q || '')}" placeholder="Keyword, road or listing ref (PN-…)"><button class="btn btn-secondary" type="submit">Search</button></form>
    </div>
  </div></div>
  <div class="container results-layout">
    <form class="filters" id="filters" aria-label="Filters">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h2 style="font-size:18px">Filters</h2><div class="btn-row"><button type="button" class="btn btn-text" id="reset">Reset</button><button type="button" class="btn btn-secondary btn-sm filter-toggle" data-close-filters>Show results</button></div></div>
      <fieldset><legend>Purpose</legend><div class="segmented" role="group">${[['', 'Any'], ['rent', 'Rent'], ['sale', 'Buy']].map(([v, t]) => `<button type="button" data-set-purpose="${v}" aria-pressed="${purpose === v}">${t}</button>`).join('')}</div></fieldset>
      <fieldset><legend>Location</legend><select name="area" aria-label="Area">${options(m.areas, q.area, { blank: 'Any area' })}</select></fieldset>
      <fieldset><legend>Property type</legend><select name="type" aria-label="Property type">${options(m.types, q.type, { blank: 'Any type' })}</select></fieldset>
      <fieldset><legend>Budget (৳${purpose === 'rent' ? ' per month' : ''})</legend><div class="range"><input type="number" name="min" min="0" step="1000" placeholder="Min" value="${esc(q.min || '')}" aria-label="Minimum price"><input type="number" name="max" min="0" step="1000" placeholder="Max" value="${esc(q.max || '')}" aria-label="Maximum price"></div></fieldset>
      <fieldset><legend>Bedrooms</legend><div class="segmented" role="group">${['', '1', '2', '3', '4'].map((b) => `<button type="button" data-beds="${b}" aria-pressed="${(q.beds || '') === b}">${b ? b + '+' : 'Any'}</button>`).join('')}</div></fieldset>
      <fieldset><legend>Bathrooms</legend><select name="baths" aria-label="Minimum bathrooms">${options([['1', '1+'], ['2', '2+'], ['3', '3+']], q.baths, { blank: 'Any' })}</select></fieldset>
      <fieldset><legend>Size (minimum sq ft)</legend><input type="number" name="minsize" min="0" step="50" value="${esc(q.minsize || '')}" aria-label="Minimum size"></fieldset>
      <fieldset><legend>Furnishing</legend><select name="furnishing" aria-label="Furnishing">${options([['unfurnished', 'Unfurnished'], ['semi-furnished', 'Semi-furnished'], ['furnished', 'Furnished']], q.furnishing, { blank: 'Any' })}</select></fieldset>
      <fieldset><legend>Availability</legend><label class="check"><input type="checkbox" name="available" value="now" data-single ${q.available === 'now' ? 'checked' : ''}> Available now</label></fieldset>
      <fieldset><legend>Facilities</legend>${m.facilities.map((f) => `<label class="check"><input type="checkbox" name="facility" value="${esc(f)}" ${facilities.includes(f) ? 'checked' : ''}> ${esc(f)}</label>`).join('')}</fieldset>
    </form>
    <div>
      <div class="results-toolbar">
        <div class="btn-row"><button class="btn btn-secondary btn-sm filter-toggle" id="open-filters">${icon('filter')} Filters <span id="fcount"></span></button><div class="applied" id="applied"></div></div>
        <div class="btn-row">
          <label class="sr-only" for="sort">Sort</label>
          <select id="sort" style="width:auto;min-height:38px;font-size:14px">${options([['', 'Featured first'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['size_desc', 'Largest first']], q.sort)}</select>
          <div class="segmented" role="group" aria-label="Layout"><button type="button" data-view="grid" aria-pressed="${view === 'grid'}" aria-label="Grid view">${icon('grid')}</button><button type="button" data-view="list" aria-pressed="${view === 'list'}" aria-label="List view">${icon('list')}</button></div>
        </div>
      </div>
      <div class="results-grid ${view}" id="results">${skeletonCards(4)}</div>
      <nav class="pagination" id="pages" aria-label="Pagination"></nav>
    </div>
  </div>`);

  const f = document.getElementById('filters');
  const current = () => ({ ...formValues(f), purpose: f.dataset.purpose ?? purpose, beds: f.dataset.beds ?? (q.beds || ''), q: document.getElementById('kw-q').value, sort: document.getElementById('sort').value, available: f.available.checked ? 'now' : '' });
  const apply = (extra = {}) => go('#/properties' + qs({ ...current(), page: '', ...extra }));
  f.onchange = () => apply();
  f.querySelectorAll('[data-set-purpose]').forEach((b) => (b.onclick = () => { f.dataset.purpose = b.dataset.setPurpose; apply(); }));
  f.querySelectorAll('[data-beds]').forEach((b) => (b.onclick = () => { f.dataset.beds = b.dataset.beds; apply(); }));
  document.getElementById('sort').onchange = () => apply();
  document.getElementById('kw').onsubmit = (e) => { e.preventDefault(); apply(); };
  document.getElementById('reset').onclick = () => go('#/properties' + qs({ purpose }));
  document.getElementById('open-filters').onclick = () => f.classList.add('open');
  f.querySelector('[data-close-filters]').onclick = () => f.classList.remove('open');
  document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => {
    localStorage.setItem('pn_view', b.dataset.view);
    document.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    document.getElementById('results').className = `results-grid ${b.dataset.view}`;
  }));

  // applied filter summary
  const applied = [];
  if (q.area) applied.push(q.area); if (q.type) applied.push(q.type); if (q.min || q.max) applied.push(`${q.min ? taka(q.min) : '৳0'} – ${q.max ? taka(q.max) : 'any'}`);
  if (q.beds) applied.push(`${q.beds}+ bed`); if (q.baths) applied.push(`${q.baths}+ bath`); if (q.furnishing) applied.push(label(q.furnishing)); if (q.available) applied.push('Available now');
  facilities.forEach((x) => applied.push(x));
  document.getElementById('applied').innerHTML = applied.map((a) => `<span class="badge badge-neutral">${esc(a)}</span>`).join('');
  document.getElementById('fcount').textContent = applied.length ? `(${applied.length})` : '';

  const data = await api('/api/properties' + location.hash.slice(location.hash.indexOf('?') >= 0 ? location.hash.indexOf('?') : location.hash.length));
  document.getElementById('result-count').textContent = `${data.total} ${data.total === 1 ? 'property' : 'properties'}${q.area ? ' in ' + q.area : ''}`;
  const r = document.getElementById('results');
  r.innerHTML = data.items.length ? data.items.map(listingCard).join('')
    : `<div class="empty" style="grid-column:1/-1"><h3>No properties match these filters</h3><p>Try widening the budget, choosing a nearby area, or removing a facility filter.</p><button class="btn btn-secondary" id="empty-reset">Clear filters</button></div>`;
  document.getElementById('empty-reset')?.addEventListener('click', () => go('#/properties' + qs({ purpose })));
  const pg = document.getElementById('pages');
  if (data.pages > 1) pg.innerHTML = Array.from({ length: data.pages }, (_, i) => i + 1).map((n) => n === data.page ? `<span aria-current="page">${n}</span>` : `<a href="#/properties${qs({ ...q, page: n })}">${n}</a>`).join('');
});

// ---------------------------------------------------------------------------
// Property dossier
on('/property/:id', async ({ id }) => {
  const { property: p, context, similar } = await api(`/api/properties/${id}`);
  setTitle(p.title);
  const photos = p.photos.length ? p.photos : [PLACEHOLDER];
  const isOwner = state.user && state.user.id === p.owner_id;
  const perMonth = p.purpose === 'rent' ? '<small>per month</small>' : '<small>asking price</small>';
  const gallery = photos.length === 1 ? `<div class="gallery single"><button data-photo="0" class="lead" aria-label="View photo 1 of 1">${img(photos[0], `${p.title} — photo 1`)}</button></div>`
    : `<div class="gallery">${photos.slice(0, 3).map((ph, i) => `<button data-photo="${i}" class="${i === 0 ? 'lead' : ''}" aria-label="View photo ${i + 1} of ${photos.length}">${img(ph, `${p.title} — photo ${i + 1}`)}${i === 2 || (i === photos.length - 1 && i > 0) ? `<span class="more">${icon('expand')} View all ${photos.length} photos</span>` : ''}</button>`).join('')}</div>`;
  const statusNote = ['sold', 'rented'].includes(p.status) ? `<div class="notice" style="margin-top:16px">${icon('info')}<span>This property has been <b>${p.status === 'sold' ? 'sold' : 'let'}</b> and is kept here for reference.</span></div>`
    : p.status !== 'published' ? `<div class="notice notice-warning" style="margin-top:16px">${icon('info')}<span>Only you can see this page. Status: <b>${esc(label(p.status))}</b>${p.review_note ? ` — ${esc(p.review_note)}` : ''}.</span></div>` : '';

  publicPage(p.purpose === 'rent' ? 'rent' : 'buy', `
  <div class="container">
    <div class="crumbs small muted" style="padding-top:24px"><a href="#/">Home</a> / <a href="#/properties?purpose=${p.purpose}">${p.purpose === 'rent' ? 'Rent' : 'Buy'}</a> / <a href="#/properties?purpose=${p.purpose}&area=${encodeURIComponent(p.area)}">${esc(p.area)}</a></div>
    ${statusNote}
    <div class="dossier-head">
      <div><h1 style="font-size:clamp(28px,3.4vw,40px);max-width:24ch">${esc(p.title)}</h1>
        <div class="meta">${icon('pin')}<span>${esc([p.address, p.area, p.city].filter(Boolean).join(', '))}</span><span>·</span><span>Ref ${esc(p.ref)}</span>${p.is_sample ? sampleBadge() : ''}${p.status === 'published' ? `<span class="badge badge-dark">${p.purpose === 'rent' ? 'For rent' : 'For sale'}</span>` : badge(p.status)}${p.under_offer ? badge('under_offer') : ''}</div></div>
      <div><div class="price-big num">${p.purpose === 'rent' ? taka(p.price) : takaShort(p.price)}${perMonth}</div>
        <div class="btn-row" style="justify-content:flex-end;margin-top:14px">${!isOwner ? `<button class="btn btn-secondary btn-sm" data-save="${p.id}" aria-pressed="${p.saved}">${icon('heart')} <span>${p.saved ? 'Saved' : 'Save'}</span></button>` : `<a class="btn btn-secondary btn-sm" href="#/list-property?edit=${p.id}">${icon('edit')} Edit listing</a>`}<button class="btn btn-secondary btn-sm" id="share">${icon('share')} Share</button></div></div>
    </div>
    ${gallery}
    <div class="dossier">
      <div>
        <section><h2 class="sr-only">Key facts</h2>
          <dl class="keyfacts">
            <div><dt>Bedrooms</dt><dd>${p.beds ?? '—'}</dd></div><div><dt>Bathrooms</dt><dd>${p.baths ?? '—'}</dd></div>
            <div><dt>Size</dt><dd class="num">${p.size_sqft ? p.size_sqft.toLocaleString('en-IN') + ' sq ft' : '—'}</dd></div><div><dt>Type</dt><dd>${esc(p.type)}</dd></div>
          </dl></section>
        <section><h2>Overview</h2><div class="measure" style="white-space:pre-line;color:var(--ink-800)">${esc(p.description || 'The owner has not added a description yet.')}</div></section>
        ${p.facilities.length ? `<section><h2>Facilities</h2><ul class="amenities">${p.facilities.map((x) => `<li>${icon('check')}${esc(x)}</li>`).join('')}</ul></section>` : ''}
        <section><h2>Property details</h2>
          <dl class="kv">
            <dt>Purpose</dt><dd>${p.purpose === 'rent' ? 'For rent' : 'For sale'}</dd>
            <dt>Price</dt><dd class="num">${taka(p.price)}${p.purpose === 'rent' ? ' per month' : ''}</dd>
            <dt>Furnishing</dt><dd>${esc(label(p.furnishing))}</dd>
            <dt>Available from</dt><dd>${p.available_from ? fmtDate(p.available_from) : 'Ask the owner or agent'}</dd>
            <dt>Location</dt><dd>${esc([p.address, p.area, p.city].filter(Boolean).join(', '))}</dd>
            <dt>Listed by</dt><dd>${esc(p.owner?.name)} <span class="muted">(${esc(ROLE_LABEL[p.owner?.role] || '')})</span></dd>
            <dt>Listing reference</dt><dd>${esc(p.ref)}</dd>
          </dl></section>
        <section><h2>About this listing</h2>
          <details class="disclosure"><summary>${icon('info')} What this listing does and does not tell you</summary><div>
            <p>The details, photos and price on this page were supplied by the ${esc((ROLE_LABEL[p.owner?.role] || 'lister').toLowerCase())} who listed it. PropNest reviews new listings for completeness and obvious problems before publishing them.</p>
            <p>A listing on PropNest does not by itself establish legal ownership, title, approvals or the property's authenticity. Before paying a deposit or signing an agreement, ask to see the relevant documents and consider an independent legal review.</p>
            <p style="margin:0"><a href="#/lawyers?practice=${encodeURIComponent(p.purpose === 'sale' ? 'Property purchase & title' : 'Rental agreements')}">Find a lawyer for a ${p.purpose === 'sale' ? 'title check' : 'rental agreement review'} ${icon('arrowRight')}</a></p>
          </div></details></section>
        ${photos.length > 3 ? `<section><h2>More photos</h2><div class="thumbs" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${photos.slice(3).map((ph, i) => `<figure><button data-photo="${i + 3}" style="all:unset;cursor:zoom-in;display:block;width:100%;height:100%" aria-label="View photo ${i + 4}">${img(ph, `${p.title} — photo ${i + 4}`)}</button></figure>`).join('')}</div></section>` : ''}
      </div>
      <aside class="aside-card">
        <div class="panel inquiry-panel" id="inquiry">
          <div class="price-big num">${p.purpose === 'rent' ? taka(p.price) : takaShort(p.price)}</div>
          <div class="muted small" style="margin-top:4px">${p.purpose === 'rent' ? 'per month' : 'asking price'} · ${p.available_from ? 'available ' + fmtDate(p.available_from) : 'availability on request'}</div>
          <hr class="rule" style="margin:18px 0">
          <div style="display:flex;gap:12px;align-items:center"><div class="monogram" style="width:44px;height:44px;font-size:15px">${initials(p.owner?.name)}</div><div><b>${esc(p.owner?.name)}</b><div class="small muted">${esc(ROLE_LABEL[p.owner?.role] || '')}</div></div></div>
          <div id="inq-body" style="margin-top:16px"></div>
        </div>
      </aside>
    </div>
    ${similar.length ? `<section class="section" style="padding-top:72px"><div class="section-head"><h2>Similar properties</h2></div><div class="listing-grid">${similar.map(listingCard).join('')}</div></section>` : ''}
  </div>
  <div class="mobile-cta"><a class="btn btn-primary" style="flex:1" href="#inquiry" onclick="event.preventDefault();document.getElementById('inquiry').scrollIntoView({behavior:'smooth'})">${context?.is_owner ? 'Manage this listing' : `Contact ${p.owner?.role === 'agent' ? 'agent' : 'owner'}`}</a></div>`);

  // Contact / viewing / offer panel (depends on who is looking)
  const ib = document.getElementById('inq-body');
  const { propertyPanel, wirePropertyPanel } = await import('./market.js');
  const refreshPanel = async () => { const fresh = await api(`/api/properties/${p.id}`); ib.innerHTML = propertyPanel(fresh.property, fresh.context); wirePropertyPanel(fresh.property, ib, refreshPanel); };
  ib.innerHTML = propertyPanel(p, context);
  wirePropertyPanel(p, ib, refreshPanel);
  document.querySelectorAll('[data-photo]').forEach((b) => (b.onclick = () => lightbox(photos, Number(b.dataset.photo), p.title)));
  document.getElementById('share').onclick = async () => {
    const url = location.href;
    try { if (navigator.share) await navigator.share({ title: p.title, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch { /* cancelled */ }
  };
});

function lightbox(photos, start, title) {
  let i = start;
  const el = document.createElement('div');
  el.className = 'lightbox'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Photo viewer');
  const draw = () => { el.innerHTML = `<header><span>${i + 1} / ${photos.length}</span><button data-x aria-label="Close photo viewer">${icon('x')}</button></header>
    <div class="stage">${img(photos[i], `${title} — photo ${i + 1}`)}</div>
    <footer><button data-prev aria-label="Previous photo" ${photos.length < 2 ? 'disabled' : ''}>${icon('chevronLeft')}</button><span class="small" style="opacity:.7">Use arrow keys to move between photos</span><button data-next aria-label="Next photo" ${photos.length < 2 ? 'disabled' : ''}>${icon('chevronRight')}</button></footer>`;
    el.querySelector('[data-x]').onclick = close; el.querySelector('[data-prev]').onclick = () => move(-1); el.querySelector('[data-next]').onclick = () => move(1); };
  const move = (d) => { i = (i + d + photos.length) % photos.length; draw(); el.querySelector(d < 0 ? '[data-prev]' : '[data-next]')?.focus(); };
  const key = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); };
  let sx = null;
  el.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) move(dx < 0 ? 1 : -1); sx = null; });
  function close() { el.remove(); document.removeEventListener('keydown', key); document.body.style.overflow = ''; }
  document.addEventListener('keydown', key);
  document.body.style.overflow = 'hidden';
  draw(); document.body.append(el); el.querySelector('[data-x]').focus();
}

// ---------------------------------------------------------------------------
// List a property — 6-step guided flow (also used for editing)
const STEPS = ['Purpose & type', 'Location', 'Price & availability', 'Features', 'Description & photos', 'Preview & submit'];
on('/list-property', async (_, q) => {
  if (!state.user) return go(`#/login?next=${encodeURIComponent('#/list-property')}&reason=list`);
  if (!LISTER.includes(state.user.role)) {
    setTitle('List a property');
    return publicPage('', `<div class="container" style="padding:80px 24px"><span class="eyebrow">List a property</span><h1>Listing needs an owner, agent or developer account.</h1>
      <p class="muted measure" style="margin-top:12px">You are signed in as a ${esc(ROLE_LABEL[state.user.role].toLowerCase())}. Landlords, sellers, agents and developers can list properties. Create a separate account with one of those types to list.</p>
      <div class="btn-row" style="margin-top:20px"><a class="btn btn-primary" href="#/app">Back to your workspace</a></div></div>`);
  }
  const m = state.meta;
  const editing = q.edit ? (await api(`/api/properties/${q.edit}`)).property : null;
  const d = editing ? { ...editing } : { purpose: q.purpose || 'rent', type: 'Apartment', city: 'Dhaka', furnishing: 'unfurnished', facilities: [], photos: [], publish: true };
  let step = 0;
  setTitle(editing ? 'Edit listing' : 'List a property');
  publicPage('', `<div class="container">
    <div class="page-head" style="border:0;padding-bottom:0"><div class="crumbs"><a href="#/">Home</a> / ${editing ? 'Edit listing' : 'List a property'}</div>
      <h1>${editing ? 'Edit your listing' : 'List a property'}</h1><p class="muted measure" style="margin-top:8px">${editing ? 'Changes to a published listing are reviewed again before they appear.' : 'Six short steps. New listings are reviewed before they are published — usually within one working day.'}</p></div>
    <div class="wizard"><ol class="steps" id="steps" aria-label="Progress"></ol><div class="panel wizard-card"><form id="wz" novalidate></form></div></div></div>`);
  const stepsEl = document.getElementById('steps'); const form = document.getElementById('wz');

  const save = () => { Object.assign(d, formValues(form)); if (form.querySelector('[name=facilities]') == null) return; };
  const validate = () => {
    const err = (msg) => { throw new Error(msg); };
    if (step === 1 && !d.area) err('Choose the area where the property is located.');
    if (step === 2 && !(Number(d.price) > 0)) err('Enter the price in BDT.');
    if (step === 4 && !d.title?.trim()) err('Add a short listing title.');
  };
  const draw = () => {
    stepsEl.innerHTML = STEPS.map((s, i) => `<li class="${i < step ? 'done' : i === step ? 'current' : ''}" ${i === step ? 'aria-current="step"' : ''}>${s}</li>`).join('');
    const body = [
      () => `<h2 style="font-size:22px">What are you listing?</h2><p class="muted small" style="margin-top:6px">Choose whether this property is for rent or for sale.</p>
        <div class="stack" style="margin-top:20px">
          <div class="field"><span class="label">Listing purpose</span><div class="chips">${[['rent', 'For rent'], ['sale', 'For sale']].map(([v, t]) => `<label class="chip-check"><input type="radio" name="purpose" value="${v}" ${d.purpose === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
          <div class="field"><span class="label">Property type</span><div class="chips">${m.types.map((t) => `<label class="chip-check"><input type="radio" name="type" value="${esc(t)}" ${d.type === t ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></div>
          ${state.user.role === 'landlord' && !editing ? `<label class="check"><input type="checkbox" name="publish" data-single ${d.publish !== false ? 'checked' : ''}> Publish on the marketplace <span class="muted small">— untick to add it for rent management only</span></label>` : ''}
        </div>`,
      () => `<h2 style="font-size:22px">Where is it?</h2><p class="muted small" style="margin-top:6px">The area is shown publicly. The road or house details you add are shown on the listing page.</p>
        <div class="stack" style="margin-top:20px"><div class="grid-2">${field('Area', `<select name="area" required>${options(m.areas, d.area, { blank: 'Choose an area' })}</select>`)}${field('City', `<input type="text" name="city" value="${esc(d.city || 'Dhaka')}">`)}</div>
        ${field('Road, block or building', `<input type="text" name="address" value="${esc(d.address || '')}" placeholder="e.g. Block D, Road 8">`, { optional: true, hint: 'Avoid flat numbers if you prefer to share them after an inquiry.' })}</div>`,
      () => `<h2 style="font-size:22px">Price and availability</h2>
        <div class="stack" style="margin-top:20px"><div class="grid-2">${field(d.purpose === 'rent' ? 'Monthly rent (৳)' : 'Asking price (৳)', `<input type="number" name="price" min="0" step="500" value="${esc(d.price || '')}" required inputmode="numeric">`, { hint: d.purpose === 'rent' ? 'Excluding service charge and utilities.' : 'Enter the full amount, e.g. 9800000 for ৳98 lakh.' })}
        ${field('Available from', `<input type="date" name="available_from" value="${esc(d.available_from || '')}">`, { optional: true })}</div>
        <p class="small muted" id="price-preview"></p></div>`,
      () => `<h2 style="font-size:22px">Size, rooms and facilities</h2>
        <div class="stack" style="margin-top:20px"><div class="grid-3">${field('Size (sq ft)', `<input type="number" name="size_sqft" min="0" value="${esc(d.size_sqft || '')}">`, { optional: true })}${field('Bedrooms', `<input type="number" name="beds" min="0" max="20" value="${esc(d.beds ?? '')}">`, { optional: true })}${field('Bathrooms', `<input type="number" name="baths" min="0" max="20" value="${esc(d.baths ?? '')}">`, { optional: true })}</div>
        ${field('Furnishing', `<select name="furnishing">${options([['unfurnished', 'Unfurnished'], ['semi-furnished', 'Semi-furnished'], ['furnished', 'Furnished']], d.furnishing)}</select>`)}
        <div class="field"><span class="label">Facilities</span><div class="chips">${m.facilities.map((f) => `<label class="chip-check"><input type="checkbox" name="facilities" value="${esc(f)}" ${d.facilities.includes(f) ? 'checked' : ''}><span>${esc(f)}</span></label>`).join('')}</div></div></div>`,
      () => `<h2 style="font-size:22px">Description and photos</h2>
        <div class="stack" style="margin-top:20px">
          ${field('Listing title', `<input type="text" name="title" maxlength="140" value="${esc(d.title || '')}" placeholder="e.g. 2-bedroom apartment for rent in Bashundhara R/A" required>`)}
          <div class="field"><div style="display:flex;justify-content:space-between;align-items:end;gap:10px;flex-wrap:wrap"><label for="desc">Description</label><button type="button" class="btn btn-secondary btn-sm" id="ai-draft">${icon('spark')} Draft from the details I entered</button></div>
            <textarea id="desc" name="description" rows="7" placeholder="Describe the layout, light, building and neighbourhood.">${esc(d.description || '')}</textarea>
            <span class="hint" id="ai-hint">${m.ai.available ? 'The draft uses only the facts from earlier steps. Review it for accuracy before publishing.' : 'Drafts are generated from a template on this server. Review and edit before publishing.'}</span></div>
          <div class="field"><span class="label">Photos <span class="opt">(up to 12 — JPG, PNG or WebP, 6 MB each)</span></span>
            <div class="dropzone" id="drop">${icon('upload')}<p style="margin:8px 0 12px">Drag photos here, or</p><label class="btn btn-secondary btn-sm" for="photo-input" style="cursor:pointer">Choose photos</label><input id="photo-input" type="file" accept="image/jpeg,image/png,image/webp" multiple class="sr-only"><p class="small muted" style="margin:10px 0 0">The first photo is used as the cover. Landscape photos in daylight work best.</p></div>
            <div class="thumbs" id="thumbs"></div></div>
        </div>`,
      () => `<h2 style="font-size:22px">Preview</h2><p class="muted small" style="margin-top:6px">This is how your listing card will appear in search results.</p>
        <div style="display:grid;grid-template-columns:minmax(0,340px) 1fr;gap:28px;margin-top:20px;align-items:start" class="preview-grid">
          <div>${listingCard({ ...d, id: 0, price: Number(d.price), beds: Number(d.beds) || null, baths: Number(d.baths) || null, size_sqft: Number(d.size_sqft) || null, saved: false, featured: false, is_sample: false })}</div>
          <dl class="kv small"><dt>Purpose</dt><dd>${d.purpose === 'rent' ? 'For rent' : 'For sale'}</dd><dt>Type</dt><dd>${esc(d.type)}</dd><dt>Location</dt><dd>${esc([d.address, d.area, d.city].filter(Boolean).join(', '))}</dd>
          <dt>Price</dt><dd>${taka(d.price)}${d.purpose === 'rent' ? ' / month' : ''}</dd><dt>Facilities</dt><dd>${esc(d.facilities.join(', ') || '—')}</dd><dt>Photos</dt><dd>${d.photos.length}</dd></dl>
        </div>
        <div class="notice" style="margin-top:24px">${icon('info')}<span>${d.publish === false ? 'This property will be private — used for rent management only and not shown on the marketplace.' : 'After you submit, the listing is reviewed before publication. You confirm that the details are accurate and that you are entitled to list this property.'}</span></div>`,
    ][step]();
    form.innerHTML = `${body}<div class="form-error" id="wz-err" hidden style="margin-top:16px"></div>
      <div class="wizard-nav"><button type="button" class="btn btn-secondary" id="back" ${step === 0 ? 'style="visibility:hidden"' : ''}>${icon('chevronLeft')} Back</button>
      <button type="submit" class="btn btn-primary">${step === STEPS.length - 1 ? (editing ? 'Save changes' : d.publish === false ? 'Add property' : 'Submit for review') : 'Continue'} ${step < STEPS.length - 1 ? icon('chevronRight') : ''}</button></div>`;
    wireLabels(form);
    form.querySelector('#back').onclick = () => { save(); step--; draw(); };
    if (step === 2) {
      const pp = form.querySelector('#price-preview'); const pi = form.querySelector('[name=price]');
      const up = () => { pp.textContent = Number(pi.value) > 0 ? `Shown as ${d.purpose === 'rent' ? taka(pi.value) + ' per month' : takaShort(Number(pi.value))}` : ''; };
      pi.oninput = up; up();
    }
    if (step === 4) wirePhotos();
    form.querySelector('input,select,textarea')?.focus();
  };
  const drawThumbs = () => {
    const t = form.querySelector('#thumbs'); if (!t) return;
    t.innerHTML = d.photos.map((u, i) => `<figure>${img(u, `Photo ${i + 1}`)}${i === 0 ? '<figcaption>Cover</figcaption>' : ''}<button type="button" data-rm="${i}" aria-label="Remove photo ${i + 1}">${icon('x')}</button></figure>`).join('');
    t.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { d.photos.splice(Number(b.dataset.rm), 1); drawThumbs(); }));
  };
  const wirePhotos = () => {
    drawThumbs();
    const input = form.querySelector('#photo-input'); const drop = form.querySelector('#drop');
    const upload = async (files) => {
      for (const f of [...files].slice(0, 12 - d.photos.length)) {
        const ph = document.createElement('figure'); ph.innerHTML = '<div class="skel" style="width:100%;height:100%"></div><figcaption>Uploading…</figcaption>'; form.querySelector('#thumbs').append(ph);
        try { const { url } = await api('/api/uploads/photo', { method: 'POST', body: { data: await fileToDataUrl(f) } }); d.photos.push(url); }
        catch (e) { toast(`${f.name}: ${e.message}`, 'error'); }
        drawThumbs();
      }
    };
    input.onchange = () => upload(input.files);
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', (e) => upload(e.dataTransfer.files));
    form.querySelector('#ai-draft').onclick = (e) => busy(e.currentTarget, async () => {
      save();
      const r = await api('/api/ai/description', { method: 'POST', body: d });
      const ta = form.querySelector('#desc');
      if (ta.value.trim() && !(await dialog({ title: 'Replace your description?', body: '<p>The draft will replace the text you have written. You can edit it afterwards.</p>', confirm: 'Replace' }))) return;
      ta.value = r.text; d.description = r.text;
      form.querySelector('#ai-hint').innerHTML = `${icon('spark')} ${r.source === 'ai' ? 'AI-drafted from your details' : 'Template draft from your details'} — check every statement before publishing.`;
    });
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const errBox = form.querySelector('#wz-err'); errBox.hidden = true;
    try {
      const facilitiesBefore = d.facilities; save();
      if (step !== 3) d.facilities = facilitiesBefore; // facilities only collected on step 4
      validate();
      if (step < STEPS.length - 1) { step++; draw(); window.scrollTo({ top: 0 }); return; }
      const btn = form.querySelector('[type=submit]');
      await busy(btn, async () => {
        const body = { ...d, publish: d.publish !== false };
        const r = editing ? await api(`/api/properties/${editing.id}`, { method: 'PATCH', body }) : await api('/api/properties', { method: 'POST', body });
        toast(editing ? 'Listing updated' : r.property.status === 'draft' ? 'Property added' : 'Listing submitted for review');
        go(state.user.role === 'landlord' ? '#/app/properties' : '#/app/listings');
      });
    } catch (err) { errBox.textContent = err.message; errBox.hidden = false; }
  };
  draw();
});

// ---------------------------------------------------------------------------
// Lawyers
export function lawyerRow(l, propertyId) {
  const href = `#/lawyer/${l.id}${propertyId ? `?property=${encodeURIComponent(propertyId)}` : ''}`;
  return `<article class="lawyer-row">
    <div class="monogram" aria-hidden="true">${initials(l.name)}</div>
    <div><h3><a href="${href}">${esc(l.name)}</a></h3><p class="muted" style="margin:4px 0 8px">${esc(l.headline || '')}</p>
      <div class="btn-row small">${badge(l.credential_status)}${l.is_sample ? sampleBadge() : ''}<span class="muted">${icon('pin')} ${esc(l.location || '—')}</span><span class="muted">${l.formats.map((f) => (f === 'online' ? 'Online' : 'In person')).join(' · ')}</span></div>
      <div class="tags-line">${l.practice_areas.map((p) => `<span class="tag">${esc(p)}</span>`).join('')}</div></div>
    <div style="text-align:right"><div class="small muted">Consultation from</div><div style="font:600 18px var(--font-display)" class="num">${l.fee_consultation ? taka(l.fee_consultation) : 'On request'}</div><a class="btn btn-secondary btn-sm" style="margin-top:10px" href="${href}">View profile</a></div>
  </article>`;
}
on('/lawyers', async (_, q) => {
  setTitle('Find a property lawyer');
  const m = state.meta;
  publicPage('lawyers', `
  <div class="page-head"><div class="container"><div class="crumbs"><a href="#/">Home</a> / Legal services</div>
    <h1>Property-related legal support</h1><p class="muted measure" style="margin-top:10px">Lawyers who advise on rental agreements, purchases, title, registration and inheritance. Request a consultation or a document review — the fee is shown before you send.</p></div></div>
  <div class="container results-layout">
    <form class="filters" id="lf" aria-label="Lawyer filters">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h2 style="font-size:18px">Filters</h2><div class="btn-row"><a class="btn btn-text" href="#/lawyers">Reset</a><button type="button" class="btn btn-secondary btn-sm filter-toggle" data-close-filters>Show results</button></div></div>
      <fieldset><legend>Name or keyword</legend><input type="search" name="q" value="${esc(q.q || '')}" aria-label="Name or keyword"></fieldset>
      <fieldset><legend>Practice area</legend>${m.practice_areas.map((p) => `<label class="check"><input type="radio" name="practice" value="${esc(p)}" ${q.practice === p ? 'checked' : ''}> ${esc(p)}</label>`).join('')}<label class="check"><input type="radio" name="practice" value="" ${!q.practice ? 'checked' : ''}> Any</label></fieldset>
      <fieldset><legend>Consultation format</legend><select name="format" aria-label="Consultation format">${options([['online', 'Online'], ['in_person', 'In person']], q.format, { blank: 'Any' })}</select></fieldset>
      <fieldset><legend>Location</legend><input type="text" name="location" value="${esc(q.location || '')}" placeholder="e.g. Dhanmondi" aria-label="Location"></fieldset>
      <fieldset><legend>Review status</legend><label class="check"><input type="checkbox" name="reviewed" value="1" data-single ${q.reviewed === '1' ? 'checked' : ''}> Credentials reviewed only</label>
        <p class="small muted" style="margin:0"><a href="#/how-it-works#credentials">What credential review means</a></p></fieldset>
    </form>
    <div><div class="results-toolbar"><p class="muted" id="lcount" style="margin:0">Loading…</p><button class="btn btn-secondary btn-sm filter-toggle" id="open-lf">${icon('filter')} Filters</button></div><div id="lawyers"><div class="skel" style="height:120px"></div></div></div>
  </div>`);
  const f = document.getElementById('lf');
  const apply = () => { const v = formValues(f); go('#/lawyers' + qs({ ...v, reviewed: f.reviewed.checked ? '1' : '', property: q.property || '' })); };
  f.onchange = apply; f.onsubmit = (e) => { e.preventDefault(); apply(); };
  document.getElementById('open-lf').onclick = () => f.classList.add('open');
  f.querySelector('[data-close-filters]').onclick = () => f.classList.remove('open');
  const data = await api('/api/lawyers' + qs(q));
  document.getElementById('lcount').textContent = `${data.items.length} ${data.items.length === 1 ? 'lawyer' : 'lawyers'}`;
  document.getElementById('lawyers').innerHTML = data.items.length ? data.items.map((l) => lawyerRow(l, q.property)).join('') : '<div class="empty"><h3>No lawyers match these filters</h3><p>Try a different practice area or allow both consultation formats.</p><a class="btn btn-secondary" href="#/lawyers">Clear filters</a></div>';
});

on('/lawyer/:id', async ({ id }, q) => {
  const { lawyer: l } = await api(`/api/lawyers/${id}`);
  setTitle(l.name);
  const reviewText = {
    reviewed: `PropNest reviewed this lawyer's Bar Council enrolment details and supporting documents${l.reviewed_at ? ` on ${fmtDate(l.reviewed_at.slice(0, 10))}` : ''}. This confirms the information matched what was submitted at the time; it does not assess the quality of advice or guarantee any outcome.`,
    submitted: 'This lawyer has submitted credentials and is waiting for review. Until review is complete, PropNest has not confirmed their enrolment details.',
    under_review: 'PropNest is reviewing the credentials this lawyer submitted. Until review is complete, their enrolment details have not been confirmed.',
  }[l.credential_status] || '';
  publicPage('lawyers', `<div class="container">
    <div class="crumbs small muted" style="padding-top:24px"><a href="#/lawyers">Legal services</a> / ${esc(l.name)}</div>
    <div class="dossier" style="margin-top:24px">
      <div>
        <section style="display:flex;gap:24px;align-items:start;flex-wrap:wrap"><div class="monogram lg" aria-hidden="true">${initials(l.name)}</div>
          <div style="flex:1;min-width:240px"><h1 style="font-size:clamp(28px,3.4vw,40px)">${esc(l.name)}</h1><p class="muted" style="font-size:18px;margin:6px 0 12px">${esc(l.headline || '')}</p>
          <div class="btn-row">${badge(l.credential_status)}${l.is_sample ? sampleBadge() : ''}<span class="muted small">${icon('pin')} ${esc(l.location || '—')}</span>${l.years_practice ? `<span class="muted small">${l.years_practice} years in practice</span>` : ''}</div></div></section>
        <section><h2>Credential review</h2><div class="notice ${l.credential_status === 'reviewed' ? '' : 'notice-warning'}">${icon(l.credential_status === 'reviewed' ? 'shield' : 'info')}<span>${esc(reviewText)}</span></div></section>
        <section><h2>Professional background</h2><p class="measure" style="white-space:pre-line">${esc(l.bio || 'Not provided.')}</p></section>
        <section><h2>Practice areas</h2><div class="tags-line">${l.practice_areas.map((p) => `<span class="tag" style="font-size:14px;padding:6px 10px">${esc(p)}</span>`).join('')}</div></section>
        <section><h2>Services and fees</h2>
          <div class="table-wrap panel"><table class="data"><thead><tr><th>Service</th><th>Format</th><th class="num">Fee</th></tr></thead><tbody>
            <tr><td><div class="cell-title">Consultation</div><div class="cell-sub">A conversation about your situation, usually 30–45 minutes.</div></td><td>${l.formats.map((f) => (f === 'online' ? 'Online' : 'In person')).join(', ')}</td><td class="num">${l.fee_consultation ? taka(l.fee_consultation) : 'On request'}</td></tr>
            <tr><td><div class="cell-title">Document review</div><div class="cell-sub">Written comments on an agreement or property document you share.</div></td><td>Online</td><td class="num">${l.fee_review ? taka(l.fee_review) : 'On request'}</td></tr>
          </tbody></table></div>
          <p class="small muted" style="margin-top:10px">Fees are set by the lawyer and paid to them directly. Languages: ${esc(l.languages.join(', ') || '—')}. Availability: ${esc(l.availability || 'ask in your request')}.</p></section>
      </div>
      <aside class="aside-card"><div class="panel inquiry-panel" id="book"></div></aside>
    </div></div>`);
  bookingPanel(l, Number(q.property) || null);
});

function bookingPanel(l, propertyId) {
  const el = document.getElementById('book');
  if (!state.user) { el.innerHTML = `<h3>Request legal help</h3><p class="small muted" style="margin:8px 0 16px">Log in to request a consultation or share a document for review.</p><a class="btn btn-primary" style="width:100%" href="#/login?next=${encodeURIComponent(location.hash)}">Log in to continue</a>`; return; }
  if (['lawyer', 'admin'].includes(state.user.role)) { el.innerHTML = '<p class="small muted">Requests are made from client accounts.</p>'; return; }
  const s = { kind: 'consultation', format: l.formats[0], step: 0 };
  const minDate = state.meta.today;
  const draw = () => {
    const fee = s.kind === 'consultation' ? l.fee_consultation : l.fee_review;
    if (s.step === 0) {
      el.innerHTML = `<h3>Request legal help</h3>
        <div class="tabs" role="tablist" style="margin-top:12px">${[['consultation', 'Consultation'], ['document_review', 'Document review']].map(([k, t]) => `<button role="tab" aria-selected="${s.kind === k}" data-kind="${k}">${t}</button>`).join('')}</div>
        <form id="bk" class="stack" novalidate>
          ${s.kind === 'consultation' ? `<div class="field"><span class="label">Format</span><div class="chips">${l.formats.map((f) => `<label class="chip-check"><input type="radio" name="format" value="${f}" ${s.format === f ? 'checked' : ''}><span>${f === 'online' ? 'Online' : 'In person'}</span></label>`).join('')}</div></div>
          <div class="grid-2">${field('Preferred date', `<input type="date" name="preferred_date" min="${minDate}" value="${esc(s.preferred_date || '')}" required>`)}${field('Time', `<input type="time" name="preferred_time" value="${esc(s.preferred_time || '11:00')}" step="900" required>`)}</div>`
            : '<p class="small muted" style="margin:0">After sending the request you can upload the document. It will be visible to you and this lawyer only.</p>'}
          ${field('Subject', `<input type="text" name="topic" value="${esc(s.topic || '')}" placeholder="${s.kind === 'consultation' ? 'e.g. Deposit terms in my rental agreement' : 'e.g. Review of a 2-year rental agreement'}" required>`)}
          ${field('Details', `<textarea name="details" rows="4" placeholder="Share what you need help with. Avoid including ID numbers here.">${esc(s.details || '')}</textarea>`, { optional: true })}
          <div class="form-error" hidden></div>
          <button class="btn btn-primary" type="submit">Review request</button>
          <p class="small muted" style="margin:0">Fee: <b>${fee ? taka(fee) : 'agreed with the lawyer'}</b>, paid to the lawyer. Nothing is charged by PropNest for sending a request.</p>
        </form>`;
      wireLabels(el);
      el.querySelectorAll('[data-kind]').forEach((b) => (b.onclick = () => { Object.assign(s, formValues(el.querySelector('#bk')), { kind: b.dataset.kind }); draw(); }));
      el.querySelector('#bk').onsubmit = (e) => {
        e.preventDefault(); Object.assign(s, formValues(e.target));
        const err = e.target.querySelector('.form-error');
        const problem = !s.topic?.trim() ? 'Add a short subject for your request.' : s.kind === 'consultation' && (!s.preferred_date || s.preferred_date < minDate) ? 'Choose a preferred date from today onward.' : '';
        if (problem) { err.textContent = problem; err.hidden = false; return; }
        s.step = 1; draw();
      };
    } else {
      el.innerHTML = `<h3>Check and send</h3>
        <dl class="kv small" style="margin:16px 0">
          <dt>Lawyer</dt><dd>${esc(l.name)}</dd><dt>Request</dt><dd>${s.kind === 'consultation' ? 'Consultation' : 'Document review'}</dd>
          ${s.kind === 'consultation' ? `<dt>Format</dt><dd>${s.format === 'online' ? 'Online' : 'In person'}</dd><dt>Preferred</dt><dd>${fmtDate(s.preferred_date)}, ${esc(s.preferred_time)}</dd>` : ''}
          <dt>Subject</dt><dd>${esc(s.topic)}</dd><dt>Fee</dt><dd>${(s.kind === 'consultation' ? l.fee_consultation : l.fee_review) ? taka(s.kind === 'consultation' ? l.fee_consultation : l.fee_review) : 'Agreed with the lawyer'}</dd></dl>
        <div class="notice small" style="margin-bottom:16px">${icon('lock')}<span>Your request and any documents you share are visible to you and ${esc(l.name)} only. The lawyer confirms the time or declines.</span></div>
        <div class="btn-row"><button class="btn btn-secondary" id="bk-back">Edit</button><button class="btn btn-primary" id="bk-send" style="flex:1">Send request</button></div>`;
      el.querySelector('#bk-back').onclick = () => { s.step = 0; draw(); };
      el.querySelector('#bk-send').onclick = (e) => busy(e.currentTarget, async () => {
        const r = await api('/api/bookings', { method: 'POST', body: { lawyer_id: l.id, property_id: propertyId, ...s } });
        toast('Request sent');
        go(`#/app/bookings?open=${r.id}`);
      });
    }
  };
  draw();
}

// ---------------------------------------------------------------------------
// Auth
const DEMO = [['landlord', 'Landlord'], ['tenant', 'Tenant'], ['tenant2', 'Tenant 2'], ['buyer', 'Buyer'], ['seller', 'Seller'], ['agent', 'Agent'], ['developer', 'Developer'], ['lawyer', 'Lawyer'], ['admin', 'Admin']];
function authShell(inner) {
  app().innerHTML = `<header class="site-header scrolled"><div class="container bar"><a class="wordmark" href="#/">${LOGO}PropNest</a><div class="header-actions"><a class="btn btn-ghost" href="#/">Back to site</a></div></div></header>
    <main id="main" class="auth"><div class="auth-art">${img(AUTH_IMG, '')}<div class="caption"><span class="eyebrow" style="color:#e2b48e">PropNest</span><h2>Your listings, tenancy and legal requests — in one workspace.</h2></div></div><div class="auth-form"><div>${inner}</div></div></main>`;
  wireLabels(app());
}
const afterAuth = (next) => go(next && next.startsWith('#/') ? next : '#/app');

on('/login', async (_, q) => {
  if (state.user) return afterAuth(q.next);
  setTitle('Log in');
  authShell(`<h1 style="font-size:32px">Log in</h1><p class="muted" style="margin:8px 0 24px">${q.reason === 'list' ? 'Log in with an owner, agent or developer account to list a property.' : 'Welcome back.'}</p>
    <form id="login" class="stack" novalidate>
      ${field('Email', '<input type="email" name="email" autocomplete="email" required>')}
      ${field('Password', '<input type="password" name="password" autocomplete="current-password" required>')}
      <div class="form-error" hidden></div>
      <button class="btn btn-primary" type="submit">Log in</button>
      <p class="small muted" style="margin:0">New to PropNest? <a href="#/register${q.next ? '?next=' + encodeURIComponent(q.next) : ''}">Create an account</a></p>
    </form>
    <div class="demo-accounts"><b class="small">Demo accounts</b><p class="small muted" style="margin:4px 0 0">Password for each: <code>propnest123</code>. Choose a role to fill the form.</p>
      <div class="list">${DEMO.map(([k, t]) => `<button type="button" class="btn btn-secondary btn-sm" data-demo="${k}">${t}</button>`).join('')}</div></div>`);
  const f = document.getElementById('login');
  document.querySelectorAll('[data-demo]').forEach((b) => (b.onclick = () => { f.email.value = `${b.dataset.demo}@propnest.demo`; f.password.value = 'propnest123'; f.querySelector('[type=submit]').focus(); }));
  f.onsubmit = async (e) => {
    e.preventDefault(); const err = f.querySelector('.form-error'); err.hidden = true;
    const btn = f.querySelector('[type=submit]'); btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
    try { const r = await api('/api/auth/login', { method: 'POST', body: formValues(f) }); state.user = r.user; afterAuth(q.next); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; btn.removeAttribute('aria-busy'); btn.disabled = false; }
  };
});

const ROLE_HELP = {
  tenant: 'Rent a home, pay and track rent, report repairs', landlord: 'Manage properties, tenants, leases and rent', buyer: 'Search, save and inquire about property',
  seller: 'List a property you own for sale', agent: 'Manage listings and leads for clients', developer: 'Promote project units to buyers and tenants', lawyer: 'Offer consultations and document reviews',
};
on('/register', async (_, q) => {
  if (state.user) return afterAuth(q.next);
  setTitle('Create an account');
  const pre = q.role && ROLE_HELP[q.role] ? q.role : 'tenant';
  authShell(`<h1 style="font-size:32px">Create an account</h1><p class="muted" style="margin:8px 0 24px">Choose how you will use PropNest. Each account type has its own workspace.</p>
    <form id="reg" class="stack" novalidate>
      <fieldset style="border:0;padding:0;margin:0"><legend class="label" style="margin-bottom:8px">Account type</legend><div class="role-grid">${Object.entries(ROLE_HELP).map(([r, h]) => `<label class="role-opt"><input type="radio" name="role" value="${r}" ${r === pre ? 'checked' : ''}><span><b>${ROLE_LABEL[r]}</b><small>${h}</small></span></label>`).join('')}</div></fieldset>
      ${field('Full name', '<input type="text" name="name" autocomplete="name" required>')}
      <div class="grid-2">${field('Email', '<input type="email" name="email" autocomplete="email" required>')}${field('Mobile number', '<input type="tel" name="phone" autocomplete="tel" placeholder="01XXX-XXXXXX">', { optional: true })}</div>
      ${field('Password', '<input type="password" name="password" autocomplete="new-password" minlength="8" required>', { hint: 'At least 8 characters.' })}
      <div class="form-error" hidden></div>
      <button class="btn btn-primary" type="submit">Create account</button>
      <p class="small muted" style="margin:0">Already registered? <a href="#/login">Log in</a></p>
    </form>`);
  const f = document.getElementById('reg');
  f.onsubmit = async (e) => {
    e.preventDefault(); const err = f.querySelector('.form-error'); err.hidden = true;
    const btn = f.querySelector('[type=submit]'); btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
    try { const r = await api('/api/auth/register', { method: 'POST', body: formValues(f) }); state.user = r.user; toast('Account created'); afterAuth(q.next); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; btn.removeAttribute('aria-busy'); btn.disabled = false; }
  };
});

// ---------------------------------------------------------------------------
// Info pages
on('/management', async () => {
  setTitle('Property management for landlords');
  const plans = state.meta.plans;
  publicPage('management', `
  <div class="container"><div class="page-head" style="border:0"><span class="eyebrow">Property management</span><h1 style="max-width:20ch">Rent records that keep themselves up to date.</h1>
    <p class="muted measure" style="margin-top:14px;font-size:17px">Add a property and its lease once. PropNest creates the monthly rent schedule, reminds the tenant before each due date, flags overdue rent, and keeps payments, repairs and documents together.</p>
    <div class="btn-row" style="margin-top:22px"><a class="btn btn-primary" href="${state.user?.role === 'landlord' ? '#/app' : '#/register?role=landlord'}">${state.user?.role === 'landlord' ? 'Open your workspace' : 'Start as a landlord'}</a><a class="btn btn-secondary" href="#/login">Try the demo landlord</a></div></div></div>
  <div class="container"><div class="flow">
    <div><span class="step">STEP 1</span><h3>Record the lease</h3><p>Tenant, unit, start and end dates, monthly rent, deposit and due day. Invite the tenant by email so they see the same records.</p></div>
    <div><span class="step">STEP 2</span><h3>Track every month</h3><p>Each month appears in the rent ledger as upcoming, due, paid, part-paid or overdue. Record cash, bKash, Nagad, Rocket, bank or cheque payments.</p></div>
    <div><span class="step">STEP 3</span><h3>Stay ahead</h3><p>Tenants get a reminder three days before rent is due. You get notified when rent is overdue and when a lease is ending within 30 days.</p></div>
  </div></div>
  <section class="band"><div class="container split">
    <div><span class="eyebrow">For tenants</span><h2>Tenants see what is due — and can report a payment.</h2>
      <p class="muted measure" style="margin-top:14px">When a tenant pays by mobile banking, they record the transaction ID in their workspace. The landlord confirms it, and the ledger updates for both. Tenants can also submit and follow repair requests.</p></div>
    <ul class="checklist" style="margin:0">
      <li>${icon('check')}<span>Current home, lease dates and landlord contact</span></li><li>${icon('check')}<span>Next payment, outstanding balance and full payment history</span></li>
      <li>${icon('check')}<span>Repair requests with status updates</span></li><li>${icon('check')}<span>Lease documents shared only between landlord and tenant</span></li></ul>
  </div></section>
  <section class="section" id="plans"><div class="container">
    <div class="section-head"><div><span class="eyebrow">Plans and fees</span><h2>Clear prices, shown before you choose.</h2><p>Paid plans are activated once payment is received. You can stay on the free plan.</p></div></div>
    <div class="panel table-wrap"><table class="data"><thead><tr><th>Plan</th><th>For</th><th>Includes</th><th class="num">Price</th></tr></thead><tbody>
      ${plans.map((p) => `<tr><td class="cell-title">${esc(p.name)}</td><td>${esc(p.role ? ROLE_LABEL[p.role] + 's' : 'Any listing')}</td><td class="small">${p.features.map(esc).join(' · ')}</td><td class="num"><b>${p.price ? taka(p.price) : 'Free'}</b><div class="cell-sub">${p.price ? 'per ' + esc(p.period) : ''}</div></td></tr>`).join('')}
    </tbody></table></div>
    <p class="small muted" style="margin-top:12px">Lawyer consultation and review fees are set by each lawyer and shown on their profile.</p>
  </div></section>`);
});

on('/how-it-works', async () => {
  setTitle('How PropNest works');
  publicPage('how', `<div class="container" style="max-width:920px">
    <div class="page-head" style="border:0"><span class="eyebrow">Trust &amp; transparency</span><h1>How PropNest works — and its limits.</h1><p class="muted" style="margin-top:12px;font-size:17px">What we check, what we do not, and who can see your information.</p></div>
    <div class="stack" style="gap:0">
      ${[
        ['listings', 'What a listing tells you', 'Listing details, photos and prices are supplied by the owner, agent or developer who lists the property. Before a listing is published, PropNest reviews it for completeness and obvious problems such as missing prices, unrelated photos or duplicate listings.', 'A listing on PropNest does not by itself establish ownership, title, approvals or that the property is authentic. Ask to see documents before paying a deposit or signing, and consider an independent legal review. Listings marked “Featured” are paid placements, not a verification label.'],
        ['credentials', 'Lawyer credential review', 'Lawyers submit their Bar Council enrolment number and supporting documents. A PropNest administrator compares the submitted information and documents before showing “Credentials reviewed” on a profile. Profiles waiting for review are labelled “Credentials submitted” or “Credentials under review”.', 'Credential review confirms that submitted information matched at the time of review. It does not assess the quality of legal advice or guarantee the outcome of any matter. Legal advice is provided by the lawyer you engage.'],
        ['privacy', 'Documents and privacy', 'A document you share on a legal request is visible only to you and the lawyer on that request. A lease document is visible only to the landlord and tenant on that lease. Lawyer credential documents are visible to that lawyer and PropNest administrators. Downloads are logged.', 'Avoid putting national ID numbers or bank details in messages. Delete a document you uploaded at any time from your workspace.'],
        ['rent', 'Rent tracking and reminders', 'For each active lease, PropNest creates a monthly rent charge on the due day. Payments recorded by the landlord are confirmed immediately; payments reported by a tenant stay “Awaiting confirmation” until the landlord confirms them. Tenants are reminded three days before the due date; landlords and tenants are notified when rent is overdue.', 'PropNest records payments; it does not process or hold rent money.'],
        ['ai', 'AI assistance', 'AI can draft a property description from the facts you enter and summarise the income and expenses you have recorded. Summaries use your recorded figures; the figures themselves are shown alongside.', 'AI output can be wrong. Review it before use. AI on PropNest does not value property, verify ownership, or give legal or financial advice.'],
        ['fees', 'Fees', 'Searching, saving, inquiring and basic rent management are free. Paid plans, packages and featured listings show their price and period before you choose them. Lawyer fees are set by lawyers and shown before you send a request.', ''],
      ].map(([id, h, a, b]) => `<section id="${id}" style="padding:32px 0;border-top:1px solid var(--stone-200);display:grid;grid-template-columns:240px 1fr;gap:32px" class="how-row"><h2 style="font-size:22px">${h}</h2><div><p>${a}</p>${b ? `<div class="notice">${icon('info')}<span>${b}</span></div>` : ''}</div></section>`).join('')}
    </div></div>
    <style>@media (max-width: 767px){ .how-row{ grid-template-columns:1fr !important; gap:12px !important; } }</style>`);
});

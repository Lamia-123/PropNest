// PropNest HTTP server — no framework, Node built-ins only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db, one, all, run, tx, audit, UPLOAD_DIR } from './db.js';
import {
  today, ensureCharges, ensureAllCharges, chargesFor, leaseSummary, recordPayment,
  runReminders, notify, periodLabel, addMonths, monthOf,
} from './rent.js';
import { draftDescription, summarizeFinances, aiStatus } from './ai.js';
import { hashPassword, checkPassword } from './auth.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(here, '..', 'public');
const PHOTO_DIR = path.join(UPLOAD_DIR, 'photos');
const DOC_DIR = path.join(UPLOAD_DIR, 'docs');
fs.mkdirSync(PHOTO_DIR, { recursive: true });
fs.mkdirSync(DOC_DIR, { recursive: true });
const PORT = Number(process.env.PORT || 3000);

// Seed on first run so the site is explorable immediately.
if (!one('SELECT id FROM users LIMIT 1')) {
  const { seed } = await import('./seed.js');
  seed();
}

// ---------------------------------------------------------------------------
// Constants
export const ROLES = ['tenant', 'landlord', 'buyer', 'seller', 'agent', 'developer', 'lawyer', 'admin'];
const LISTER_ROLES = ['landlord', 'seller', 'agent', 'developer', 'admin'];
const PROPERTY_TYPES = ['Apartment', 'House', 'Duplex', 'Studio', 'Commercial space', 'Office', 'Land', 'Shop'];
const FACILITIES = ['Lift', 'Generator backup', 'Gas connection', 'Parking', 'Security guard', 'CCTV', 'Rooftop access', 'Balcony', 'Water reserve', 'Intercom', 'Gym', 'Prayer room'];
const AREAS = ['Gulshan', 'Banani', 'Baridhara', 'Bashundhara R/A', 'Dhanmondi', 'Mohammadpur', 'Mirpur', 'Uttara', 'Badda', 'Rampura', 'Khilgaon', 'Motijheel', 'Tejgaon', 'Lalmatia', 'Shyamoli', 'Aftabnagar', 'Chattogram — Khulshi', 'Chattogram — Nasirabad', 'Sylhet — Zindabazar'];
const PRACTICE_AREAS = ['Rental agreements', 'Property purchase & title', 'Land registration & mutation', 'Tenancy disputes', 'Inheritance & partition', 'Developer agreements', 'Commercial leases'];
const EXPENSE_CATEGORIES = ['Repairs & maintenance', 'Utilities', 'Service charge', 'Holding tax', 'Insurance', 'Staff (guard/caretaker)', 'Cleaning', 'Other'];
const PAYMENT_METHODS = ['cash', 'bkash', 'nagad', 'rocket', 'bank_transfer', 'cheque'];
// Plan catalogue. Prices are configuration for this build, displayed to users before they confirm.
const PLANS = [
  { id: 'landlord_free', role: 'landlord', kind: 'subscription', name: 'Landlord Basic', price: 0, period: 'month', features: ['Up to 2 properties', 'Tenant & lease records', 'Rent ledger and reminders', 'Maintenance tracking'] },
  { id: 'landlord_pro', role: 'landlord', kind: 'subscription', name: 'Landlord Pro', price: 499, period: 'month', features: ['Unlimited properties', 'Everything in Basic', 'Financial reports with AI summary', 'Document storage per lease'] },
  { id: 'agent_package', role: 'agent', kind: 'package', name: 'Agent package', price: 1999, period: 'month', features: ['Up to 40 active listings', 'Lead inbox', '2 featured listings per month'] },
  { id: 'developer_package', role: 'developer', kind: 'package', name: 'Developer package', price: 4999, period: 'month', features: ['Project & unit listings', 'Lead inbox', '5 featured listings per month'] },
  { id: 'featured_listing', role: null, kind: 'featured_listing', name: 'Featured listing (14 days)', price: 300, period: '14 days', features: ['Shown in the featured section and first in results', 'Marked “Featured” — not a verification label'] },
];

// ---------------------------------------------------------------------------
// HTTP helpers
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (msg) => { throw new HttpError(400, msg); };
const forbid = (msg = 'You do not have access to this.') => { throw new HttpError(403, msg); };
const notFound = (msg = 'Not found.') => { throw new HttpError(404, msg); };

function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(data);
}

async function readBody(req, limit = 15 * 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw new HttpError(413, 'Upload too large.'); chunks.push(c); }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { bad('Invalid JSON body.'); }
}

const S = (v, max = 2000) => (v == null ? '' : String(v).trim().slice(0, max));
const N = (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? Math.round(n) : null; };
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
const oneOf = (v, list, field) => { if (!list.includes(v)) bad(`Choose a valid ${field}.`); return v; };
const J = (v, d = []) => { try { return JSON.parse(v); } catch { return d; } };
const req_ = (v, msg) => { if (v === '' || v == null) bad(msg); return v; };

// ---------------------------------------------------------------------------
// Auth
function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}
function sessionUser(req) {
  const token = parseCookies(req).pn_session;
  if (!token) return null;
  const row = one(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > datetime('now')`, token);
  if (!row || row.status !== 'active') return null;
  return row;
}
function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  run(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+14 days'))`, token, userId);
  return `pn_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${14 * 86400}`;
}
const publicUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, status: u.status, created_at: u.created_at });

function need(ctx, ...roles) {
  if (!ctx.user) throw new HttpError(401, 'Please log in to continue.');
  if (roles.length && !roles.includes(ctx.user.role)) forbid('This action is not available for your account type.');
  return ctx.user;
}
const isAdmin = (u) => u?.role === 'admin';

function linkTenantLeases(user) {
  if (user.role === 'tenant') run('UPDATE leases SET tenant_id = ? WHERE tenant_id IS NULL AND tenant_email = ?', user.id, user.email);
}

// ---------------------------------------------------------------------------
// Serializers
function propertyOut(p, viewer) {
  if (!p) return null;
  const owner = one('SELECT id, name, role, phone FROM users WHERE id = ?', p.owner_id);
  return {
    ...p, facilities: J(p.facilities), photos: J(p.photos), featured: !!p.featured, is_sample: !!p.is_sample,
    owner: owner && { id: owner.id, name: owner.name, role: owner.role, phone: viewer ? owner.phone : null },
    saved: viewer ? !!one('SELECT 1 FROM saved WHERE user_id = ? AND property_id = ?', viewer.id, p.id) : false,
    under_offer: p.status === 'published' && !!one("SELECT 1 FROM deals WHERE property_id = ? AND status = 'in_progress'", p.id),
  };
}
function lawyerOut(row) {
  return {
    id: row.user_id ?? row.id, name: row.name, headline: row.headline, bio: row.bio, location: row.location,
    practice_areas: J(row.practice_areas), languages: J(row.languages), formats: J(row.formats),
    years_practice: row.years_practice, fee_consultation: row.fee_consultation, fee_review: row.fee_review,
    availability: row.availability, credential_status: row.credential_status, reviewed_at: row.reviewed_at,
    is_sample: !!row.is_sample,
  };
}
function leaseOut(l) {
  const p = one('SELECT id, title, area, city, address, photos FROM properties WHERE id = ?', l.property_id);
  const landlord = one('SELECT id, name, phone, email FROM users WHERE id = ?', l.landlord_id);
  return { ...l, property: p && { ...p, photos: J(p.photos) }, landlord, ...leaseSummary(l) };
}

function canSeeLease(user, l) { return l && (isAdmin(user) || l.landlord_id === user.id || l.tenant_id === user.id); }

// ---------------------------------------------------------------------------
// Uploads (base64 data URLs in JSON bodies)
function decodeDataUrl(dataUrl, allowed, maxBytes) {
  const m = /^data:([\w/+.-]+);base64,(.+)$/s.exec(dataUrl || '');
  if (!m) bad('File could not be read.');
  const mime = m[1].toLowerCase();
  if (!allowed[mime]) bad('This file type is not supported.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > maxBytes) bad(`File is larger than ${Math.round(maxBytes / 1048576)} MB.`);
  return { mime, buf, ext: allowed[mime] };
}
const IMG_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const DOC_TYPES = { ...IMG_TYPES, 'application/pdf': 'pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/msword': 'doc' };

// ---------------------------------------------------------------------------
// Routing
const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler });
};

// --- meta ------------------------------------------------------------------
route('GET', '/api/meta', async () => ({
  roles: ROLES.filter((r) => r !== 'admin'), types: PROPERTY_TYPES, facilities: FACILITIES, areas: AREAS,
  practice_areas: PRACTICE_AREAS, expense_categories: EXPENSE_CATEGORIES, payment_methods: PAYMENT_METHODS,
  plans: PLANS, ai: await aiStatus(), today: today(),
}));

// --- auth ------------------------------------------------------------------
route('POST', '/api/auth/register', async (ctx) => {
  const b = ctx.body;
  const name = req_(S(b.name, 120), 'Enter your full name.');
  const email = req_(S(b.email, 200).toLowerCase(), 'Enter your email address.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('Enter a valid email address.');
  const password = String(b.password || '');
  if (password.length < 8) bad('Use at least 8 characters for your password.');
  const role = oneOf(b.role, ROLES.filter((r) => r !== 'admin'), 'account type');
  if (one('SELECT id FROM users WHERE email = ?', email)) bad('An account with this email already exists. Try logging in.');
  const r = run('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?,?,?,?,?)', name, email, S(b.phone, 30) || null, hashPassword(password), role);
  const id = Number(r.lastInsertRowid);
  if (role === 'lawyer') run('INSERT INTO lawyer_profiles (user_id) VALUES (?)', id);
  const user = one('SELECT * FROM users WHERE id = ?', id);
  linkTenantLeases(user);
  audit(id, 'user.register', `user:${id}`, role);
  ctx.setCookie = startSession(ctx.res, id);
  return { user: publicUser(user) };
});

route('POST', '/api/auth/login', async (ctx) => {
  const email = S(ctx.body.email, 200).toLowerCase();
  const u = one('SELECT * FROM users WHERE email = ?', email);
  if (!u || !checkPassword(String(ctx.body.password || ''), u.password_hash)) throw new HttpError(401, 'Email or password is incorrect.');
  if (u.status !== 'active') forbid('This account is suspended. Contact support.');
  linkTenantLeases(u);
  ctx.setCookie = startSession(ctx.res, u.id);
  return { user: publicUser(u) };
});

route('POST', '/api/auth/logout', async (ctx) => {
  const token = parseCookies(ctx.req).pn_session;
  if (token) run('DELETE FROM sessions WHERE token = ?', token);
  ctx.setCookie = 'pn_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0';
  return { ok: true };
});

route('GET', '/api/me', async (ctx) => {
  if (!ctx.user) return { user: null };
  linkTenantLeases(ctx.user);
  const unread = one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0', ctx.user.id).n;
  return { user: publicUser(ctx.user), unread };
});

route('PATCH', '/api/me', async (ctx) => {
  const u = need(ctx);
  const name = req_(S(ctx.body.name, 120), 'Enter your full name.');
  run('UPDATE users SET name = ?, phone = ? WHERE id = ?', name, S(ctx.body.phone, 30) || null, u.id);
  if (ctx.body.new_password) {
    if (!checkPassword(String(ctx.body.current_password || ''), u.password_hash)) bad('Current password is incorrect.');
    if (String(ctx.body.new_password).length < 8) bad('Use at least 8 characters for your new password.');
    run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(String(ctx.body.new_password)), u.id);
  }
  return { user: publicUser(one('SELECT * FROM users WHERE id = ?', u.id)) };
});

// --- properties (public) -----------------------------------------------------
route('GET', '/api/properties', async (ctx) => {
  const q = ctx.query;
  const where = ["p.status = 'published'"]; const params = [];
  if (q.purpose === 'rent' || q.purpose === 'sale') { where.push('p.purpose = ?'); params.push(q.purpose); }
  if (q.type) { where.push('p.type = ?'); params.push(q.type); }
  if (q.area) { where.push('p.area = ?'); params.push(q.area); }
  if (q.q) { where.push('(p.title LIKE ? OR p.area LIKE ? OR p.address LIKE ? OR p.ref LIKE ?)'); const like = `%${q.q}%`; params.push(like, like, like, like); }
  if (N(q.min) != null) { where.push('p.price >= ?'); params.push(N(q.min)); }
  if (N(q.max) != null) { where.push('p.price <= ?'); params.push(N(q.max)); }
  if (N(q.beds) != null) { where.push('p.beds >= ?'); params.push(N(q.beds)); }
  if (N(q.baths) != null) { where.push('p.baths >= ?'); params.push(N(q.baths)); }
  if (N(q.minsize) != null) { where.push('p.size_sqft >= ?'); params.push(N(q.minsize)); }
  if (q.furnishing) { where.push('p.furnishing = ?'); params.push(q.furnishing); }
  if (q.available === 'now') { where.push("(p.available_from IS NULL OR p.available_from <= ?)"); params.push(today()); }
  for (const f of [].concat(q.facility || []).filter(Boolean)) { where.push('p.facilities LIKE ?'); params.push(`%"${f}"%`); }
  const order = { price_asc: 'p.price ASC', price_desc: 'p.price DESC', size_desc: 'p.size_sqft DESC' }[q.sort] || 'p.featured DESC, p.created_at DESC';
  const per = 12; const page = Math.max(1, N(q.page) || 1);
  const w = where.join(' AND ');
  const total = one(`SELECT COUNT(*) AS n FROM properties p WHERE ${w}`, ...params).n;
  const rows = all(`SELECT p.* FROM properties p WHERE ${w} ORDER BY ${order}, p.id DESC LIMIT ? OFFSET ?`, ...params, per, (page - 1) * per);
  return { total, page, pages: Math.max(1, Math.ceil(total / per)), items: rows.map((p) => propertyOut(p, ctx.user)) };
});

route('GET', '/api/properties/featured', async (ctx) => {
  const rows = all("SELECT * FROM properties WHERE status = 'published' ORDER BY featured DESC, created_at DESC, id DESC LIMIT 6");
  return { items: rows.map((p) => propertyOut(p, ctx.user)) };
});

route('GET', '/api/properties/:id', async (ctx) => {
  const p = one('SELECT * FROM properties WHERE id = ?', N(ctx.params.id));
  if (!p) notFound('This listing could not be found.');
  // Sold and let properties stay viewable (marked as such); drafts and reviews only for the owner and admins.
  if (!['published', 'rented', 'sold'].includes(p.status) && !(ctx.user && (ctx.user.id === p.owner_id || isAdmin(ctx.user)))) notFound('This listing is not available.');
  const similar = all("SELECT * FROM properties WHERE status = 'published' AND id != ? AND purpose = ? AND (area = ? OR type = ?) ORDER BY featured DESC, id DESC LIMIT 3", p.id, p.purpose, p.area, p.type);
  return { property: propertyOut(p, ctx.user), context: viewerContext(p, ctx.user), similar: similar.map((s) => propertyOut(s, ctx.user)) };
});

// --- listings (owners) -----------------------------------------------------
function propertyInput(b) {
  const purpose = oneOf(b.purpose, ['rent', 'sale'], 'listing purpose');
  const type = oneOf(b.type, PROPERTY_TYPES, 'property type');
  const area = req_(S(b.area, 80), 'Choose the area.');
  const price = N(b.price); if (!price || price <= 0) bad('Enter the price in BDT.');
  const furnishing = oneOf(b.furnishing || 'unfurnished', ['unfurnished', 'semi-furnished', 'furnished'], 'furnishing option');
  const facilities = [].concat(b.facilities || []).filter((f) => FACILITIES.includes(f));
  const photos = [].concat(b.photos || []).filter((u) => typeof u === 'string' && (u.startsWith('/uploads/photos/') || /^https:\/\/images\.unsplash\.com\//.test(u))).slice(0, 12);
  if (b.available_from && !isDate(b.available_from)) bad('Enter the availability date as YYYY-MM-DD.');
  return {
    title: req_(S(b.title, 140), 'Add a short listing title.'), purpose, type, area, city: S(b.city, 60) || 'Dhaka',
    address: S(b.address, 200) || null, price, size_sqft: N(b.size_sqft), beds: N(b.beds), baths: N(b.baths), furnishing,
    available_from: b.available_from || null, facilities: JSON.stringify(facilities), description: S(b.description, 4000) || null,
    photos: JSON.stringify(photos),
  };
}

route('GET', '/api/my/properties', async (ctx) => {
  const u = need(ctx, ...LISTER_ROLES);
  const rows = all('SELECT * FROM properties WHERE owner_id = ? ORDER BY created_at DESC, id DESC', u.id);
  return {
    items: rows.map((p) => ({
      ...propertyOut(p, u),
      inquiries: one('SELECT COUNT(*) AS n FROM inquiries WHERE property_id = ?', p.id).n,
      open_inquiries: one("SELECT COUNT(*) AS n FROM inquiries WHERE property_id = ? AND status = 'open'", p.id).n,
      saves: one('SELECT COUNT(*) AS n FROM saved WHERE property_id = ?', p.id).n,
      active_leases: one("SELECT COUNT(*) AS n FROM leases WHERE property_id = ? AND status = 'active'", p.id).n,
      open_offers: one("SELECT COUNT(*) AS n FROM offers WHERE property_id = ? AND status IN ('submitted','countered')", p.id).n,
      viewing_requests: one("SELECT COUNT(*) AS n FROM viewings WHERE property_id = ? AND status = 'requested'", p.id).n,
      deal: one("SELECT id, status FROM deals WHERE property_id = ? ORDER BY CASE status WHEN 'in_progress' THEN 0 WHEN 'completed' THEN 1 ELSE 2 END, id DESC LIMIT 1", p.id) || null,
    })),
  };
});

route('POST', '/api/properties', async (ctx) => {
  const u = need(ctx, ...LISTER_ROLES);
  const d = propertyInput(ctx.body);
  // Management-only properties (not publicly listed) are saved as draft.
  const status = ctx.body.publish === false ? 'draft' : (isAdmin(u) ? 'published' : 'pending');
  const r = run(`INSERT INTO properties (owner_id, title, purpose, type, area, city, address, price, size_sqft, beds, baths, furnishing, available_from, facilities, description, photos, status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, u.id, d.title, d.purpose, d.type, d.area, d.city, d.address, d.price, d.size_sqft, d.beds, d.baths, d.furnishing, d.available_from, d.facilities, d.description, d.photos, status);
  const id = Number(r.lastInsertRowid);
  run('UPDATE properties SET ref = ? WHERE id = ?', `PN-${String(id).padStart(5, '0')}`, id);
  audit(u.id, 'property.create', `property:${id}`, status);
  return { property: propertyOut(one('SELECT * FROM properties WHERE id = ?', id), u) };
});

route('PATCH', '/api/properties/:id', async (ctx) => {
  const u = need(ctx, ...LISTER_ROLES);
  const p = one('SELECT * FROM properties WHERE id = ?', N(ctx.params.id));
  if (!p) notFound();
  if (p.owner_id !== u.id && !isAdmin(u)) forbid();
  const b = ctx.body;
  if (b.action) {
    // Lifecycle actions available to the owner
    const map = { archive: 'archived', mark_rented: 'rented', mark_sold: 'sold', submit: isAdmin(u) ? 'published' : 'pending', make_private: 'draft' };
    const next = map[b.action] || bad('Unknown action.');
    if (b.action === 'submit' && p.status === 'published') bad('This listing is already published.');
    run('UPDATE properties SET status = ? WHERE id = ?', next, p.id);
    audit(u.id, `property.${b.action}`, `property:${p.id}`);
  } else {
    const d = propertyInput({ ...propertyOut(p), ...b });
    // Edits to a published listing go back to review (except by admins)
    const status = p.status === 'published' && !isAdmin(u) ? 'pending' : p.status;
    run(`UPDATE properties SET title=?, purpose=?, type=?, area=?, city=?, address=?, price=?, size_sqft=?, beds=?, baths=?, furnishing=?, available_from=?, facilities=?, description=?, photos=?, status=? WHERE id = ?`,
      d.title, d.purpose, d.type, d.area, d.city, d.address, d.price, d.size_sqft, d.beds, d.baths, d.furnishing, d.available_from, d.facilities, d.description, d.photos, status, p.id);
    audit(u.id, 'property.update', `property:${p.id}`);
  }
  return { property: propertyOut(one('SELECT * FROM properties WHERE id = ?', p.id), u) };
});

route('POST', '/api/uploads/photo', async (ctx) => {
  need(ctx, ...LISTER_ROLES);
  const { buf, ext } = decodeDataUrl(ctx.body.data, IMG_TYPES, 6 * 1024 * 1024);
  const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(PHOTO_DIR, name), buf);
  return { url: `/uploads/photos/${name}` };
});

route('POST', '/api/ai/description', async (ctx) => {
  need(ctx, ...LISTER_ROLES);
  const b = ctx.body;
  return draftDescription({
    purpose: b.purpose, type: S(b.type, 40), area: S(b.area, 80), city: S(b.city, 60), size_sqft: N(b.size_sqft), beds: N(b.beds), baths: N(b.baths),
    furnishing: S(b.furnishing, 20), price: N(b.price), available_from: S(b.available_from, 10), facilities: [].concat(b.facilities || []).filter((f) => FACILITIES.includes(f)),
    notes: S(b.notes, 800),
  });
});

// --- saved & inquiries -------------------------------------------------------
route('GET', '/api/saved', async (ctx) => {
  const u = need(ctx);
  return { items: all("SELECT p.* FROM saved s JOIN properties p ON p.id = s.property_id WHERE s.user_id = ? AND p.status IN ('published','rented','sold') ORDER BY s.created_at DESC", u.id).map((p) => propertyOut(p, u)) };
});
route('POST', '/api/saved/:id', async (ctx) => {
  const u = need(ctx);
  const id = N(ctx.params.id);
  if (!one("SELECT id FROM properties WHERE id = ? AND status = 'published'", id)) notFound();
  if (one('SELECT 1 FROM saved WHERE user_id = ? AND property_id = ?', u.id, id)) { run('DELETE FROM saved WHERE user_id = ? AND property_id = ?', u.id, id); return { saved: false }; }
  run('INSERT INTO saved (user_id, property_id) VALUES (?, ?)', u.id, id);
  return { saved: true };
});

// --- marketplace workflow: conversations, viewings, offers, sales -------------
const taka = (n) => `৳${Number(n || 0).toLocaleString('en-IN')}`;
const TIME_RE = /^\d{2}:\d{2}$/;
// Steps of a sale in Bangladesh, tracked once an offer is accepted.
const SALE_STEPS = [
  { key: 'deposit', label: 'Booking money (earnest deposit) received', who: 'seller', required: true },
  { key: 'title_check', label: 'Title deed, khatian (record of rights) and tax receipts checked', who: 'buyer', required: false, hint: 'A property lawyer can check these for you. Request a document review from the Lawyers page.' },
  { key: 'agreement', label: 'Sale agreement (bainanama) signed by both parties', who: 'both', required: true },
  { key: 'payment', label: 'Full payment received by the seller', who: 'seller', required: true },
  { key: 'registration', label: 'Sale deed registered at the Sub-Registry office', who: 'both', required: true },
  { key: 'handover', label: 'Keys and original documents handed over', who: 'buyer', required: false },
  { key: 'mutation', label: 'Mutation (namjari) applied for in the buyer’s name', who: 'buyer', required: false },
];
const activeDeal = (propertyId) => one("SELECT * FROM deals WHERE property_id = ? AND status = 'in_progress'", propertyId);
function dealEvent(dealId, actorId, text) {
  run('INSERT INTO deal_events (deal_id, actor_id, text) VALUES (?,?,?)', dealId, actorId, text);
  run("UPDATE deals SET updated_at = datetime('now') WHERE id = ?", dealId);
}
function addMonthsToDate(date, months) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// What the logged-in viewer has going on with a property (shown on the listing page).
function viewerContext(p, u) {
  if (!u) return null;
  if (u.id === p.owner_id) {
    return {
      is_owner: true,
      open_offers: one("SELECT COUNT(*) AS n FROM offers WHERE property_id = ? AND status IN ('submitted','countered')", p.id).n,
      viewing_requests: one("SELECT COUNT(*) AS n FROM viewings WHERE property_id = ? AND status = 'requested'", p.id).n,
      open_threads: one("SELECT COUNT(*) AS n FROM inquiries WHERE property_id = ? AND status != 'closed'", p.id).n,
      deal: one("SELECT id, status, buyer_id FROM deals WHERE property_id = ? ORDER BY CASE status WHEN 'in_progress' THEN 0 WHEN 'completed' THEN 1 ELSE 2 END, id DESC LIMIT 1", p.id) || null,
    };
  }
  const offer = one('SELECT * FROM offers WHERE property_id = ? AND buyer_id = ? ORDER BY id DESC LIMIT 1', p.id, u.id) || null;
  return {
    is_owner: false,
    thread: one('SELECT id, status FROM inquiries WHERE property_id = ? AND from_user_id = ? ORDER BY id DESC LIMIT 1', p.id, u.id) || null,
    viewing: one("SELECT * FROM viewings WHERE property_id = ? AND requester_id = ? AND status IN ('requested','confirmed') ORDER BY id DESC LIMIT 1", p.id, u.id) || null,
    offer,
    deal: one('SELECT id, status FROM deals WHERE property_id = ? AND buyer_id = ? ORDER BY id DESC LIMIT 1', p.id, u.id) || null,
    offer_role: p.purpose === 'sale' ? 'buyer' : 'tenant',
  };
}

// Conversations ----------------------------------------------------------------
const THREAD_BASE = `SELECT i.*, p.title AS property_title, p.ref AS property_ref, p.photos AS property_photos, p.purpose AS property_purpose, p.price AS property_price, p.status AS property_status,
    fu.name AS from_name, fu.email AS from_email, fu.role AS from_role, tu.name AS to_name, tu.role AS to_role
  FROM inquiries i JOIN properties p ON p.id = i.property_id JOIN users fu ON fu.id = i.from_user_id JOIN users tu ON tu.id = i.to_user_id`;
function threadOut(r) {
  const messages = all('SELECT m.id, m.sender_id, m.body, m.created_at, u.name AS sender_name FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.inquiry_id = ? ORDER BY m.created_at, m.id', r.id);
  return { ...r, property_photos: J(r.property_photos), messages, last_message: messages[messages.length - 1] || null };
}
const isParticipant = (u, i) => i && (i.from_user_id === u.id || i.to_user_id === u.id);

route('POST', '/api/inquiries', async (ctx) => {
  const u = need(ctx);
  if (isAdmin(u)) bad('Admins cannot send inquiries.');
  const p = one("SELECT * FROM properties WHERE id = ? AND status = 'published'", N(ctx.body.property_id));
  if (!p) notFound('This listing is not available.');
  if (p.owner_id === u.id) bad('This is your own listing.');
  const message = req_(S(ctx.body.message, 2000), 'Write a short message to the owner or agent.');
  // One conversation per person and listing: a new message continues the open thread.
  const existing = one("SELECT * FROM inquiries WHERE property_id = ? AND from_user_id = ? AND status != 'closed' ORDER BY id DESC LIMIT 1", p.id, u.id);
  const id = tx(() => {
    let tid = existing?.id;
    if (tid) run("UPDATE inquiries SET status = 'open', updated_at = datetime('now') WHERE id = ?", tid);
    else tid = Number(run('INSERT INTO inquiries (property_id, from_user_id, to_user_id, message, phone) VALUES (?,?,?,?,?)', p.id, u.id, p.owner_id, message, S(ctx.body.phone, 30) || u.phone || null).lastInsertRowid);
    run('INSERT INTO messages (inquiry_id, sender_id, body) VALUES (?,?,?)', tid, u.id, message);
    return tid;
  });
  notify(p.owner_id, 'inquiry', `New message about ${p.title}`, `${u.name}: ${message.slice(0, 140)}`, `#/app/inquiries/${id}`);
  audit(u.id, existing ? 'inquiry.message' : 'inquiry.create', `inquiry:${id}`, `property:${p.id}`);
  return { id };
});
route('GET', '/api/inquiries', async (ctx) => {
  const u = need(ctx);
  return {
    received: all(`${THREAD_BASE} WHERE i.to_user_id = ? ORDER BY i.updated_at DESC, i.id DESC`, u.id).map(threadOut),
    sent: all(`${THREAD_BASE} WHERE i.from_user_id = ? ORDER BY i.updated_at DESC, i.id DESC`, u.id).map(threadOut),
  };
});
route('GET', '/api/inquiries/:id', async (ctx) => {
  const u = need(ctx);
  const i = one(`${THREAD_BASE} WHERE i.id = ?`, N(ctx.params.id));
  if (!i || !(isParticipant(u, i) || isAdmin(u))) notFound();
  const p = one('SELECT * FROM properties WHERE id = ?', i.property_id);
  return {
    thread: threadOut(i), viewer_is_owner: i.to_user_id === u.id,
    // The enquirer's offer and viewing on this listing, so both sides see the full picture.
    offer: one('SELECT * FROM offers WHERE property_id = ? AND buyer_id = ? ORDER BY id DESC LIMIT 1', p.id, i.from_user_id) || null,
    viewing: one("SELECT * FROM viewings WHERE property_id = ? AND requester_id = ? ORDER BY id DESC LIMIT 1", p.id, i.from_user_id) || null,
    deal: one('SELECT id, status FROM deals WHERE property_id = ? AND buyer_id = ? ORDER BY id DESC LIMIT 1', p.id, i.from_user_id) || null,
  };
});
route('POST', '/api/inquiries/:id/messages', async (ctx) => {
  const u = need(ctx);
  const i = one('SELECT i.*, p.title FROM inquiries i JOIN properties p ON p.id = i.property_id WHERE i.id = ?', N(ctx.params.id));
  if (!isParticipant(u, i)) notFound();
  const body = req_(S(ctx.body.body, 2000), 'Write a message.');
  const fromOwner = u.id === i.to_user_id;
  run('INSERT INTO messages (inquiry_id, sender_id, body) VALUES (?,?,?)', i.id, u.id, body);
  run("UPDATE inquiries SET status = ?, updated_at = datetime('now') WHERE id = ?", fromOwner ? 'replied' : 'open', i.id);
  notify(fromOwner ? i.from_user_id : i.to_user_id, fromOwner ? 'inquiry_reply' : 'inquiry', `${u.name} replied about ${i.title}`, body.slice(0, 160), `#/app/inquiries/${i.id}`);
  return { ok: true };
});
route('PATCH', '/api/inquiries/:id', async (ctx) => {
  const u = need(ctx);
  const i = one('SELECT * FROM inquiries WHERE id = ?', N(ctx.params.id));
  if (!isParticipant(u, i)) notFound();
  const reply = S(ctx.body.reply, 2000);
  if (reply) run('INSERT INTO messages (inquiry_id, sender_id, body) VALUES (?,?,?)', i.id, u.id, reply);
  const status = ctx.body.status ? oneOf(ctx.body.status, ['open', 'closed'], 'status') : (reply && u.id === i.to_user_id ? 'replied' : i.status);
  run("UPDATE inquiries SET status = ?, updated_at = datetime('now') WHERE id = ?", status, i.id);
  if (reply) notify(u.id === i.to_user_id ? i.from_user_id : i.to_user_id, 'inquiry_reply', 'New reply to your conversation', reply.slice(0, 160), `#/app/inquiries/${i.id}`);
  return { ok: true };
});

// Viewings -------------------------------------------------------------------
const VIEWING_BASE = `SELECT v.*, p.title AS property_title, p.ref AS property_ref, p.area AS property_area, p.address AS property_address, p.photos AS property_photos, p.purpose AS property_purpose,
    ru.name AS requester_name, ru.phone AS requester_phone, ru.email AS requester_email, ou.name AS owner_name, ou.phone AS owner_phone, ou.role AS owner_role
  FROM viewings v JOIN properties p ON p.id = v.property_id JOIN users ru ON ru.id = v.requester_id JOIN users ou ON ou.id = v.owner_id`;
const VIEWING_ORDER = "ORDER BY CASE v.status WHEN 'requested' THEN 0 WHEN 'confirmed' THEN 1 ELSE 2 END, v.view_date, v.view_time";
const viewingFix = (r) => ({ ...r, property_photos: J(r.property_photos) });

route('POST', '/api/viewings', async (ctx) => {
  const u = need(ctx);
  if (isAdmin(u)) bad('Admins cannot request viewings.');
  const b = ctx.body;
  const p = one("SELECT * FROM properties WHERE id = ? AND status = 'published'", N(b.property_id));
  if (!p) notFound('This listing is not available.');
  if (p.owner_id === u.id) bad('This is your own listing.');
  if (!isDate(b.date) || b.date < today()) bad('Choose a viewing date from today onward.');
  if (!TIME_RE.test(b.time || '')) bad('Choose a time for the viewing.');
  if (one("SELECT id FROM viewings WHERE property_id = ? AND requester_id = ? AND status IN ('requested','confirmed')", p.id, u.id)) bad('You already have a viewing booked for this property. Cancel it first to choose another time.');
  const r = run('INSERT INTO viewings (property_id, requester_id, owner_id, view_date, view_time, note) VALUES (?,?,?,?,?,?)', p.id, u.id, p.owner_id, b.date, b.time, S(b.note, 500) || null);
  const id = Number(r.lastInsertRowid);
  notify(p.owner_id, 'viewing', `Viewing request: ${p.title}`, `${u.name} would like to visit on ${b.date} at ${b.time}.`, '#/app/viewings');
  audit(u.id, 'viewing.request', `viewing:${id}`, `property:${p.id}`);
  return { id };
});
route('GET', '/api/viewings', async (ctx) => {
  const u = need(ctx);
  if (isAdmin(u)) return { incoming: all(`${VIEWING_BASE} ${VIEWING_ORDER}`).map(viewingFix), outgoing: [] };
  return {
    incoming: all(`${VIEWING_BASE} WHERE v.owner_id = ? ${VIEWING_ORDER}`, u.id).map(viewingFix),
    outgoing: all(`${VIEWING_BASE} WHERE v.requester_id = ? ${VIEWING_ORDER}`, u.id).map(viewingFix),
  };
});
route('PATCH', '/api/viewings/:id', async (ctx) => {
  const u = need(ctx);
  const v = one('SELECT v.*, p.title FROM viewings v JOIN properties p ON p.id = v.property_id WHERE v.id = ?', N(ctx.params.id));
  if (!v || !(v.owner_id === u.id || v.requester_id === u.id)) notFound();
  const action = ctx.body.action; const note = S(ctx.body.note, 500) || null;
  const isOwner = v.owner_id === u.id;
  const rules = isOwner
    ? { confirm: [['requested', 'confirmed'], 'confirmed'], decline: [['requested', 'confirmed'], 'declined'], complete: [['confirmed'], 'completed'] }
    : { cancel: [['requested', 'confirmed'], 'cancelled'] };
  const rule = rules[action];
  if (!rule || !rule[0].includes(v.status)) bad('This change is not available for this viewing.');
  let date = v.view_date, time = v.view_time;
  if (action === 'confirm') {
    if (ctx.body.date) { if (!isDate(ctx.body.date) || ctx.body.date < today()) bad('Choose a date from today onward.'); date = ctx.body.date; }
    if (ctx.body.time) { if (!TIME_RE.test(ctx.body.time)) bad('Enter a valid time.'); time = ctx.body.time; }
  }
  if (action === 'decline' && !note) bad('Add a short note for the visitor.');
  run(`UPDATE viewings SET status = ?, view_date = ?, view_time = ?, owner_note = CASE WHEN ? THEN COALESCE(?, owner_note) ELSE owner_note END, updated_at = datetime('now') WHERE id = ?`,
    rule[1], date, time, isOwner ? 1 : 0, note, v.id);
  const text = { confirmed: `Confirmed for ${date} at ${time}.`, declined: 'The owner could not arrange this viewing.', completed: 'Marked as visited.', cancelled: `${u.name} cancelled the viewing.` }[rule[1]];
  notify(isOwner ? v.requester_id : v.owner_id, 'viewing_update', `Viewing ${rule[1]}: ${v.title}`, note ? `${text} ${note}` : text, '#/app/viewings');
  audit(u.id, `viewing.${rule[1]}`, `viewing:${v.id}`);
  return { ok: true };
});

// Offers (purchase) and applications (rental) -----------------------------------
const OFFER_BASE = `SELECT o.*, p.title AS property_title, p.ref AS property_ref, p.area AS property_area, p.photos AS property_photos, p.price AS list_price, p.purpose AS property_purpose, p.status AS property_status,
    bu.name AS buyer_name, bu.email AS buyer_email, bu.phone AS buyer_phone, ou.name AS owner_name, ou.role AS owner_role, ou.phone AS owner_phone,
    (SELECT d.id FROM deals d WHERE d.offer_id = o.id ORDER BY d.id DESC LIMIT 1) AS deal_id,
    (SELECT d.status FROM deals d WHERE d.offer_id = o.id ORDER BY d.id DESC LIMIT 1) AS deal_status
  FROM offers o JOIN properties p ON p.id = o.property_id JOIN users bu ON bu.id = o.buyer_id JOIN users ou ON ou.id = o.owner_id`;
const OFFER_ORDER = "ORDER BY CASE o.status WHEN 'submitted' THEN 0 WHEN 'countered' THEN 1 WHEN 'accepted' THEN 2 ELSE 3 END, o.updated_at DESC, o.id DESC";
const offerFix = (r) => ({ ...r, property_photos: J(r.property_photos) });

route('POST', '/api/offers', async (ctx) => {
  const u = need(ctx, 'buyer', 'tenant');
  const b = ctx.body;
  const p = one("SELECT * FROM properties WHERE id = ? AND status = 'published'", N(b.property_id));
  if (!p) notFound('This listing is not available.');
  if (p.owner_id === u.id) bad('This is your own listing.');
  const kind = p.purpose === 'sale' ? 'purchase' : 'rental';
  if (kind === 'purchase' && u.role !== 'buyer') bad('Purchase offers are made from a buyer account.');
  if (kind === 'rental' && u.role !== 'tenant') bad('Rental applications are made from a tenant account.');
  if (activeDeal(p.id)) bad('This property is under offer: a sale is already in progress.');
  if (one("SELECT id FROM offers WHERE property_id = ? AND buyer_id = ? AND status IN ('submitted','countered')", p.id, u.id)) bad('You already have an open offer on this property. Withdraw it to make a new one.');
  const amount = N(b.amount); if (!amount || amount <= 0) bad(kind === 'purchase' ? 'Enter your offer amount in BDT.' : 'Enter the monthly rent you are offering.');
  let moveIn = null, months = null;
  if (kind === 'rental') {
    if (!isDate(b.move_in) || b.move_in < today()) bad('Choose a move-in date from today onward.');
    moveIn = b.move_in;
    months = N(b.lease_months) || 12; if (months < 3 || months > 60) bad('Lease length must be between 3 and 60 months.');
  }
  const r = run('INSERT INTO offers (property_id, buyer_id, owner_id, kind, amount, message, move_in, lease_months) VALUES (?,?,?,?,?,?,?,?)',
    p.id, u.id, p.owner_id, kind, amount, S(b.message, 2000) || null, moveIn, months);
  const id = Number(r.lastInsertRowid);
  notify(p.owner_id, 'offer', kind === 'purchase' ? `New offer: ${taka(amount)} for ${p.title}` : `New rental application: ${p.title}`,
    kind === 'purchase' ? `${u.name} offered ${taka(amount)} (listed at ${taka(p.price)}).` : `${u.name} applied at ${taka(amount)}/month from ${moveIn} for ${months} months.`, '#/app/offers');
  audit(u.id, kind === 'purchase' ? 'offer.submit' : 'application.submit', `offer:${id}`, `property:${p.id} ${amount}`);
  return { id };
});
route('GET', '/api/offers', async (ctx) => {
  const u = need(ctx);
  if (isAdmin(u)) return { received: all(`${OFFER_BASE} ${OFFER_ORDER}`).map(offerFix), sent: [] };
  return {
    received: all(`${OFFER_BASE} WHERE o.owner_id = ? ${OFFER_ORDER}`, u.id).map(offerFix),
    sent: all(`${OFFER_BASE} WHERE o.buyer_id = ? ${OFFER_ORDER}`, u.id).map(offerFix),
  };
});

// Accepting an offer: a purchase opens a sale (deal); a rental application creates the lease.
function acceptOffer(o, actor, finalAmount, note) {
  const p = one('SELECT * FROM properties WHERE id = ?', o.property_id);
  if (p.status !== 'published') bad('This property is no longer on the market.');
  const owner = one('SELECT * FROM users WHERE id = ?', o.owner_id);
  const buyer = one('SELECT * FROM users WHERE id = ?', o.buyer_id);
  if (o.kind === 'purchase') {
    if (activeDeal(p.id)) bad('Another sale is already in progress for this property. Cancel it before accepting a different offer.');
    const dealId = tx(() => {
      run("UPDATE offers SET status = 'accepted', counter_amount = CASE WHEN ? != amount THEN ? ELSE counter_amount END, response_note = COALESCE(?, response_note), updated_at = datetime('now') WHERE id = ?", finalAmount, finalAmount, note, o.id);
      const id = Number(run('INSERT INTO deals (property_id, offer_id, seller_id, buyer_id, price) VALUES (?,?,?,?,?)', p.id, o.id, o.owner_id, o.buyer_id, finalAmount).lastInsertRowid);
      dealEvent(id, actor.id, `Offer accepted at ${taka(finalAmount)}. Sale opened.`);
      return id;
    });
    const other = actor.id === o.owner_id ? o.buyer_id : o.owner_id;
    notify(other, 'offer_accepted', `Offer accepted: ${p.title}`, `The sale at ${taka(finalAmount)} is now in progress. Track each step on the sale page.`, `#/app/deals/${dealId}`);
    // Others who made offers learn the property is under offer.
    for (const x of all("SELECT DISTINCT buyer_id FROM offers WHERE property_id = ? AND id != ? AND status IN ('submitted','countered')", p.id, o.id)) {
      notify(x.buyer_id, 'offer_update', `Under offer: ${p.title}`, 'The seller accepted another offer. Your offer stays open in case that sale does not go ahead.', '#/app/offers');
    }
    audit(actor.id, 'offer.accept', `offer:${o.id}`, `deal:${dealId} ${finalAmount}`);
    return { deal_id: dealId };
  }
  // Rental application
  const start = o.move_in && o.move_in > today() ? o.move_in : today();
  const end = addMonthsToDate(start, o.lease_months || 12);
  let leaseId = null;
  const rejected = tx(() => {
    if (owner.role === 'landlord') {
      leaseId = Number(run(`INSERT INTO leases (property_id, landlord_id, tenant_id, tenant_name, tenant_email, tenant_phone, start_date, end_date, monthly_rent, deposit, due_day, notes)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, p.id, owner.id, buyer.id, buyer.name, buyer.email, buyer.phone, start, end, finalAmount, finalAmount * 2, 5, `Created from rental application #${o.id}.`).lastInsertRowid);
    }
    run("UPDATE offers SET status = 'accepted', counter_amount = CASE WHEN ? != amount THEN ? ELSE counter_amount END, response_note = COALESCE(?, response_note), lease_id = ?, updated_at = datetime('now') WHERE id = ?", finalAmount, finalAmount, note, leaseId, o.id);
    run("UPDATE properties SET status = 'rented' WHERE id = ?", p.id);
    const others = all("SELECT id, buyer_id FROM offers WHERE property_id = ? AND id != ? AND status IN ('submitted','countered')", p.id, o.id);
    run("UPDATE offers SET status = 'rejected', response_note = 'Another application was accepted.', updated_at = datetime('now') WHERE property_id = ? AND id != ? AND status IN ('submitted','countered')", p.id, o.id);
    run("UPDATE viewings SET status = 'cancelled', owner_note = 'The property has been let.', updated_at = datetime('now') WHERE property_id = ? AND status IN ('requested','confirmed')", p.id);
    return others;
  });
  if (leaseId) { ensureCharges(one('SELECT * FROM leases WHERE id = ?', leaseId)); runReminders(); }
  notify(buyer.id, 'application_accepted', `Application accepted: ${p.title}`,
    leaseId ? `Your lease runs ${start} to ${end} at ${taka(finalAmount)}/month. Rent is due on the 5th; your first charge is in your rent page.` : `${owner.name} will contact you to sign the lease.`, leaseId ? `#/app/leases/${leaseId}` : '#/app/offers');
  if (actor.id !== owner.id) notify(owner.id, 'application_accepted', `${buyer.name} accepted your terms`, `${p.title} is now let.`, leaseId ? `#/app/leases/${leaseId}` : '#/app/offers');
  for (const x of rejected) notify(x.buyer_id, 'offer_update', `Application closed: ${p.title}`, 'The property has been let to another applicant.', '#/app/offers');
  audit(actor.id, 'application.accept', `offer:${o.id}`, leaseId ? `lease:${leaseId}` : 'no lease (owner is not a landlord account)');
  return { lease_id: leaseId };
}

route('PATCH', '/api/offers/:id', async (ctx) => {
  const u = need(ctx);
  const o = one('SELECT o.*, p.title FROM offers o JOIN properties p ON p.id = o.property_id WHERE o.id = ?', N(ctx.params.id));
  if (!o || !(o.owner_id === u.id || o.buyer_id === u.id)) notFound();
  const action = ctx.body.action; const note = S(ctx.body.note, 1000) || null;
  const open = ['submitted', 'countered'].includes(o.status);
  const word = o.kind === 'purchase' ? 'offer' : 'application';
  if (o.owner_id === u.id) {
    if (action === 'accept') { if (o.status !== 'submitted') bad(`Only a new ${word} can be accepted. Wait for the buyer to answer your counter-offer.`); return { ok: true, ...acceptOffer(o, u, o.amount, note) }; }
    if (action === 'counter') {
      if (o.status !== 'submitted') bad('You can counter a new offer only.');
      const amt = N(ctx.body.amount); if (!amt || amt <= 0) bad('Enter your counter amount.');
      run("UPDATE offers SET status = 'countered', counter_amount = ?, response_note = ?, updated_at = datetime('now') WHERE id = ?", amt, note, o.id);
      notify(o.buyer_id, 'offer_countered', `Counter-offer: ${o.title}`, `The owner proposed ${taka(amt)}${o.kind === 'rental' ? '/month' : ''}.${note ? ' ' + note : ''}`, '#/app/offers');
      audit(u.id, 'offer.counter', `offer:${o.id}`, String(amt));
      return { ok: true };
    }
    if (action === 'reject') {
      if (!open) bad(`This ${word} is already closed.`);
      run("UPDATE offers SET status = 'rejected', response_note = ?, updated_at = datetime('now') WHERE id = ?", note, o.id);
      notify(o.buyer_id, 'offer_rejected', `${o.kind === 'purchase' ? 'Offer' : 'Application'} declined: ${o.title}`, note || 'The owner declined.', '#/app/offers');
      audit(u.id, 'offer.reject', `offer:${o.id}`);
      return { ok: true };
    }
  } else {
    if (action === 'accept_counter') { if (o.status !== 'countered') bad('There is no counter-offer to accept.'); return { ok: true, ...acceptOffer(o, u, o.counter_amount, null) }; }
    if (action === 'withdraw') {
      if (!open) bad(`This ${word} is already closed.`);
      run("UPDATE offers SET status = 'withdrawn', response_note = COALESCE(?, response_note), updated_at = datetime('now') WHERE id = ?", note, o.id);
      notify(o.owner_id, 'offer_withdrawn', `${o.kind === 'purchase' ? 'Offer' : 'Application'} withdrawn: ${o.title}`, `${u.name} withdrew.`, '#/app/offers');
      audit(u.id, 'offer.withdraw', `offer:${o.id}`);
      return { ok: true };
    }
  }
  bad('This action is not available.');
});

// Sales (deals) ---------------------------------------------------------------
function dealOut(d, u) {
  const p = one('SELECT id, title, ref, area, city, address, photos, type, size_sqft, price, status FROM properties WHERE id = ?', d.property_id);
  const seller = one('SELECT id, name, email, phone, role FROM users WHERE id = ?', d.seller_id);
  const buyer = one('SELECT id, name, email, phone, role FROM users WHERE id = ?', d.buyer_id);
  const done = J(d.steps, {});
  const steps = SALE_STEPS.map((s) => ({ ...s, done: !!done[s.key], done_at: done[s.key]?.at || null, done_by: done[s.key]?.by_name || null }));
  return {
    ...d, steps, property: p && { ...p, photos: J(p.photos) }, seller, buyer,
    progress: { done: steps.filter((s) => s.done).length, total: steps.length },
    missing_required: steps.filter((s) => s.required && !s.done).map((s) => s.label),
    viewer: u.id === d.seller_id ? 'seller' : u.id === d.buyer_id ? 'buyer' : 'admin',
  };
}
function dealFor(ctx, { write = false } = {}) {
  const u = need(ctx);
  const d = one('SELECT * FROM deals WHERE id = ?', N(ctx.params.id));
  if (!d || !(d.seller_id === u.id || d.buyer_id === u.id || (isAdmin(u) && !write))) notFound();
  return { u, d };
}
route('GET', '/api/deals', async (ctx) => {
  const u = need(ctx);
  const rows = isAdmin(u) ? all("SELECT * FROM deals ORDER BY CASE status WHEN 'in_progress' THEN 0 ELSE 1 END, updated_at DESC")
    : all("SELECT * FROM deals WHERE seller_id = ? OR buyer_id = ? ORDER BY CASE status WHEN 'in_progress' THEN 0 ELSE 1 END, updated_at DESC", u.id, u.id);
  return { items: rows.map((d) => dealOut(d, u)) };
});
route('GET', '/api/deals/:id', async (ctx) => {
  const { u, d } = dealFor(ctx);
  return {
    deal: dealOut(d, u),
    events: all('SELECT e.*, u.name AS actor_name FROM deal_events e LEFT JOIN users u ON u.id = e.actor_id WHERE e.deal_id = ? ORDER BY e.created_at, e.id', d.id),
    documents: all("SELECT dc.id, dc.owner_id, dc.filename, dc.mime, dc.size, dc.created_at, u.name AS owner_name FROM documents dc JOIN users u ON u.id = dc.owner_id WHERE scope = 'deal' AND scope_id = ? ORDER BY dc.created_at DESC", d.id),
    offer: d.offer_id ? one('SELECT * FROM offers WHERE id = ?', d.offer_id) : null,
    legal: all(`SELECT b.id, b.kind, b.status, b.topic, b.preferred_date, b.preferred_time, lu.name AS lawyer_name, b.lawyer_id FROM bookings b JOIN users lu ON lu.id = b.lawyer_id
      WHERE b.property_id = ? AND b.client_id IN (?, ?) ORDER BY b.created_at DESC`, d.property_id, d.buyer_id, d.seller_id),
  };
});
route('POST', '/api/deals/:id/steps', async (ctx) => {
  const { u, d } = dealFor(ctx, { write: true });
  if (d.status !== 'in_progress') bad('This sale is closed.');
  const step = SALE_STEPS.find((s) => s.key === ctx.body.key) || bad('Unknown step.');
  const side = u.id === d.seller_id ? 'seller' : 'buyer';
  if (step.who !== 'both' && step.who !== side) bad(`Only the ${step.who} can update this step.`);
  const steps = J(d.steps, {});
  if (ctx.body.done) steps[step.key] = { at: new Date().toISOString().slice(0, 16).replace('T', ' '), by: u.id, by_name: u.name };
  else delete steps[step.key];
  run('UPDATE deals SET steps = ? WHERE id = ?', JSON.stringify(steps), d.id);
  dealEvent(d.id, u.id, `${ctx.body.done ? 'Completed' : 'Reopened'}: ${step.label}`);
  notify(side === 'seller' ? d.buyer_id : d.seller_id, 'deal_update', `Sale update: ${step.label}`, `${u.name} marked this step ${ctx.body.done ? 'done' : 'not done'}.`, `#/app/deals/${d.id}`);
  audit(u.id, 'deal.step', `deal:${d.id}`, `${step.key}=${!!ctx.body.done}`);
  return { ok: true };
});
route('POST', '/api/deals/:id/notes', async (ctx) => {
  const { u, d } = dealFor(ctx, { write: true });
  const text = req_(S(ctx.body.text, 1000), 'Write a note.');
  dealEvent(d.id, u.id, text);
  notify(u.id === d.seller_id ? d.buyer_id : d.seller_id, 'deal_update', 'New note on your sale', text.slice(0, 160), `#/app/deals/${d.id}`);
  return { ok: true };
});
route('POST', '/api/deals/:id/complete', async (ctx) => {
  const { u, d } = dealFor(ctx, { write: true });
  if (u.id !== d.seller_id) bad('The seller confirms completion once the deed is registered.');
  if (d.status !== 'in_progress') bad('This sale is already closed.');
  const out = dealOut(d, u);
  if (out.missing_required.length) bad(`Complete these steps first: ${out.missing_required.join('; ')}.`);
  const p = one('SELECT * FROM properties WHERE id = ?', d.property_id);
  const others = tx(() => {
    run("UPDATE deals SET status = 'completed', completed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?", d.id);
    run("UPDATE properties SET status = 'sold' WHERE id = ?", d.property_id);
    const o = all("SELECT id, buyer_id FROM offers WHERE property_id = ? AND status IN ('submitted','countered')", d.property_id);
    run("UPDATE offers SET status = 'rejected', response_note = 'The property has been sold.', updated_at = datetime('now') WHERE property_id = ? AND status IN ('submitted','countered')", d.property_id);
    run("UPDATE viewings SET status = 'cancelled', owner_note = 'The property has been sold.', updated_at = datetime('now') WHERE property_id = ? AND status IN ('requested','confirmed')", d.property_id);
    run("UPDATE inquiries SET status = 'closed', updated_at = datetime('now') WHERE property_id = ? AND from_user_id != ? AND status != 'closed'", d.property_id, d.buyer_id);
    dealEvent(d.id, u.id, `Sale completed at ${taka(d.price)}. Property marked sold.`);
    return o;
  });
  notify(d.buyer_id, 'deal_completed', `Purchase completed: ${p.title}`, `Congratulations. The sale at ${taka(d.price)} is complete and the property is recorded in your purchases.`, `#/app/deals/${d.id}`);
  for (const x of others) notify(x.buyer_id, 'offer_update', `Sold: ${p.title}`, 'This property has been sold, so your offer was closed.', '#/app/offers');
  audit(u.id, 'deal.complete', `deal:${d.id}`, `property:${d.property_id} ${d.price}`);
  return { ok: true };
});
route('POST', '/api/deals/:id/cancel', async (ctx) => {
  const { u, d } = dealFor(ctx, { write: true });
  if (d.status !== 'in_progress') bad('This sale is already closed.');
  const reason = req_(S(ctx.body.reason, 500), 'Give a reason for cancelling the sale.');
  const bySeller = u.id === d.seller_id;
  tx(() => {
    run("UPDATE deals SET status = 'cancelled', cancel_reason = ?, updated_at = datetime('now') WHERE id = ?", reason, d.id);
    if (d.offer_id) run("UPDATE offers SET status = ?, response_note = ?, updated_at = datetime('now') WHERE id = ?", bySeller ? 'rejected' : 'withdrawn', `Sale cancelled: ${reason}`, d.offer_id);
    dealEvent(d.id, u.id, `Sale cancelled by the ${bySeller ? 'seller' : 'buyer'}: ${reason}`);
  });
  const p = one('SELECT title FROM properties WHERE id = ?', d.property_id);
  notify(bySeller ? d.buyer_id : d.seller_id, 'deal_cancelled', `Sale cancelled: ${p.title}`, reason, `#/app/deals/${d.id}`);
  audit(u.id, 'deal.cancel', `deal:${d.id}`, reason);
  return { ok: true };
});

// --- rental management --------------------------------------------------------
route('GET', '/api/leases', async (ctx) => {
  const u = need(ctx);
  ensureAllCharges();
  const rows = isAdmin(u) ? all('SELECT * FROM leases ORDER BY status, end_date')
    : all("SELECT * FROM leases WHERE landlord_id = ? OR tenant_id = ? ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, end_date", u.id, u.id);
  return { items: rows.map(leaseOut) };
});

route('POST', '/api/leases', async (ctx) => {
  const u = need(ctx, 'landlord');
  const b = ctx.body;
  const p = one('SELECT * FROM properties WHERE id = ? AND owner_id = ?', N(b.property_id), u.id);
  if (!p) bad('Choose one of your properties.');
  if (!isDate(b.start_date) || !isDate(b.end_date)) bad('Enter lease start and end dates.');
  if (b.end_date <= b.start_date) bad('The lease end date must be after the start date.');
  const rent = N(b.monthly_rent); if (!rent || rent <= 0) bad('Enter the monthly rent.');
  const dueDay = N(b.due_day) || 5; if (dueDay < 1 || dueDay > 28) bad('Rent due day must be between 1 and 28.');
  const email = S(b.tenant_email, 200).toLowerCase() || null;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('Enter a valid tenant email, or leave it empty.');
  const tenant = email ? one("SELECT id FROM users WHERE email = ? AND role = 'tenant'", email) : null;
  const id = tx(() => {
    const r = run(`INSERT INTO leases (property_id, landlord_id, tenant_id, tenant_name, tenant_email, tenant_phone, unit_label, start_date, end_date, monthly_rent, deposit, due_day, notes)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, p.id, u.id, tenant?.id ?? null, req_(S(b.tenant_name, 120), 'Enter the tenant’s name.'), email, S(b.tenant_phone, 30) || null,
      S(b.unit_label, 40) || null, b.start_date, b.end_date, rent, N(b.deposit) || 0, dueDay, S(b.notes, 1000) || null);
    const leaseId = Number(r.lastInsertRowid);
    if (b.mark_rented && p.purpose === 'rent' && p.status === 'published') run("UPDATE properties SET status = 'rented' WHERE id = ?", p.id);
    return leaseId;
  });
  const lease = one('SELECT * FROM leases WHERE id = ?', id);
  ensureCharges(lease);
  if (tenant) notify(tenant.id, 'lease', 'A lease was added to your account', `${p.title} — ${u.name} added your lease from ${b.start_date} to ${b.end_date}.`, '#/app');
  audit(u.id, 'lease.create', `lease:${id}`, `property:${p.id}`);
  runReminders();
  return { lease: leaseOut(lease) };
});

route('GET', '/api/leases/:id', async (ctx) => {
  const u = need(ctx);
  const l = one('SELECT * FROM leases WHERE id = ?', N(ctx.params.id));
  if (!canSeeLease(u, l)) notFound();
  ensureCharges(l);
  const payments = all(`SELECT pay.*, c.period, ru.name AS recorded_by_name FROM payments pay LEFT JOIN rent_charges c ON c.id = pay.charge_id
    LEFT JOIN users ru ON ru.id = pay.recorded_by WHERE pay.lease_id = ? ORDER BY pay.paid_on DESC, pay.id DESC`, l.id)
    .map((p) => ({ ...p, period_label: p.period ? periodLabel(p.period) : 'Advance / unallocated' }));
  const maint = all('SELECT * FROM maintenance WHERE lease_id = ? ORDER BY created_at DESC', l.id);
  const docs = all("SELECT d.id, d.owner_id, d.filename, d.mime, d.size, d.created_at, u.name AS owner_name FROM documents d JOIN users u ON u.id = d.owner_id WHERE scope = 'lease' AND scope_id = ? ORDER BY d.created_at DESC", l.id);
  return { lease: leaseOut(l), charges: chargesFor([l.id]), payments, maintenance: maint, documents: docs, viewer_is_landlord: l.landlord_id === u.id };
});

route('PATCH', '/api/leases/:id', async (ctx) => {
  const u = need(ctx, 'landlord');
  const l = one('SELECT * FROM leases WHERE id = ? AND landlord_id = ?', N(ctx.params.id), u.id);
  if (!l) notFound();
  const b = ctx.body;
  if (b.action === 'end' || b.action === 'terminate') {
    const end = isDate(b.end_date) ? b.end_date : today();
    run('UPDATE leases SET status = ?, end_date = ? WHERE id = ?', b.action === 'end' ? 'ended' : 'terminated', end, l.id);
    // Remove future, untouched charges after the end month
    run(`DELETE FROM rent_charges WHERE lease_id = ? AND period > ? AND id NOT IN (SELECT charge_id FROM payments WHERE charge_id IS NOT NULL)`, l.id, monthOf(end));
    audit(u.id, `lease.${b.action}`, `lease:${l.id}`);
  } else if (b.action === 'renew') {
    if (!isDate(b.end_date) || b.end_date <= l.end_date) bad('Choose a new end date after the current one.');
    const rent = N(b.monthly_rent) || l.monthly_rent;
    run("UPDATE leases SET end_date = ?, monthly_rent = ?, status = 'active' WHERE id = ?", b.end_date, rent, l.id);
    // New rent applies to charges not yet generated
    ensureCharges(one('SELECT * FROM leases WHERE id = ?', l.id));
    audit(u.id, 'lease.renew', `lease:${l.id}`, `${b.end_date} @ ${rent}`);
  } else {
    run('UPDATE leases SET tenant_name = ?, tenant_phone = ?, tenant_email = ?, unit_label = ?, notes = ?, due_day = ? WHERE id = ?',
      req_(S(b.tenant_name ?? l.tenant_name, 120), 'Enter the tenant’s name.'), S(b.tenant_phone ?? l.tenant_phone, 30) || null,
      (S(b.tenant_email ?? l.tenant_email, 200).toLowerCase() || null), S(b.unit_label ?? l.unit_label, 40) || null, S(b.notes ?? l.notes, 1000) || null,
      Math.min(28, Math.max(1, N(b.due_day) || l.due_day)), l.id);
    const updated = one('SELECT * FROM leases WHERE id = ?', l.id);
    if (updated.tenant_email && !updated.tenant_id) {
      const t = one("SELECT id FROM users WHERE email = ? AND role = 'tenant'", updated.tenant_email);
      if (t) run('UPDATE leases SET tenant_id = ? WHERE id = ?', t.id, l.id);
    }
  }
  return { lease: leaseOut(one('SELECT * FROM leases WHERE id = ?', l.id)) };
});

route('POST', '/api/leases/:id/payments', async (ctx) => {
  const u = need(ctx, 'landlord', 'tenant');
  const l = one('SELECT * FROM leases WHERE id = ?', N(ctx.params.id));
  if (!l || !(l.landlord_id === u.id || l.tenant_id === u.id)) notFound();
  const b = ctx.body;
  const amount = N(b.amount); if (!amount || amount <= 0) bad('Enter the amount paid.');
  const paidOn = isDate(b.paid_on) ? b.paid_on : today();
  if (paidOn > today()) bad('The payment date cannot be in the future.');
  const method = oneOf(b.method || 'cash', PAYMENT_METHODS, 'payment method');
  let chargeId = N(b.charge_id);
  if (chargeId && !one('SELECT id FROM rent_charges WHERE id = ? AND lease_id = ?', chargeId, l.id)) bad('That rent period does not belong to this lease.');
  const byTenant = u.id === l.tenant_id && u.id !== l.landlord_id;
  if (byTenant && !S(b.reference, 80) && method !== 'cash') bad('Add the transaction ID so your landlord can match the payment.');
  const ids = recordPayment({ leaseId: l.id, chargeId, amount, paidOn, method, reference: S(b.reference, 80), note: S(b.note, 300), status: byTenant ? 'pending' : 'confirmed', recordedBy: u.id });
  const prop = one('SELECT title FROM properties WHERE id = ?', l.property_id);
  if (byTenant) notify(l.landlord_id, 'payment_reported', `${l.tenant_name} reported a payment`, `৳${amount.toLocaleString('en-IN')} via ${method.replace('_', ' ')} for ${prop.title}. Confirm it in the rent ledger.`, `#/app/leases/${l.id}`);
  else notify(l.tenant_id, 'payment_recorded', 'Payment recorded', `Your landlord recorded ৳${amount.toLocaleString('en-IN')} received on ${paidOn}.`, '#/app/payments');
  audit(u.id, byTenant ? 'payment.report' : 'payment.record', `lease:${l.id}`, `${amount} ${method} ids=${ids.join(',')}`);
  return { ok: true, status: byTenant ? 'pending' : 'confirmed' };
});

route('PATCH', '/api/payments/:id', async (ctx) => {
  const u = need(ctx, 'landlord');
  const p = one('SELECT pay.*, l.landlord_id, l.tenant_id FROM payments pay JOIN leases l ON l.id = pay.lease_id WHERE pay.id = ?', N(ctx.params.id));
  if (!p || p.landlord_id !== u.id) notFound();
  const status = oneOf(ctx.body.status, ['confirmed', 'rejected'], 'status');
  if (p.status !== 'pending' && !(ctx.body.status === 'rejected' && p.status === 'confirmed')) bad('Only pending payments can be confirmed or rejected.');
  run('UPDATE payments SET status = ?, note = COALESCE(?, note) WHERE id = ?', status, S(ctx.body.note, 300) || null, p.id);
  notify(p.tenant_id, 'payment_' + status, status === 'confirmed' ? 'Payment confirmed' : 'Payment not confirmed',
    status === 'confirmed' ? `Your payment of ৳${p.amount.toLocaleString('en-IN')} was confirmed.` : `Your landlord could not match the payment of ৳${p.amount.toLocaleString('en-IN')}. ${S(ctx.body.note, 300)}`, '#/app/payments');
  audit(u.id, `payment.${status}`, `payment:${p.id}`);
  return { ok: true };
});

route('POST', '/api/charges/:id/waive', async (ctx) => {
  const u = need(ctx, 'landlord');
  const c = one('SELECT c.*, l.landlord_id FROM rent_charges c JOIN leases l ON l.id = c.lease_id WHERE c.id = ?', N(ctx.params.id));
  if (!c || c.landlord_id !== u.id) notFound();
  run('UPDATE rent_charges SET waived = ? WHERE id = ?', ctx.body.waived ? 1 : 0, c.id);
  audit(u.id, ctx.body.waived ? 'charge.waive' : 'charge.unwaive', `charge:${c.id}`);
  return { ok: true };
});

// Landlord-wide rent ledger
route('GET', '/api/rent/ledger', async (ctx) => {
  const u = need(ctx, 'landlord');
  ensureAllCharges();
  const leases = all('SELECT l.*, p.title AS property_title FROM leases l JOIN properties p ON p.id = l.property_id WHERE l.landlord_id = ?', u.id);
  const byId = Object.fromEntries(leases.map((l) => [l.id, l]));
  const t = today();
  const charges = chargesFor(leases.map((l) => l.id))
    .filter((c) => c.due_date <= addMonths(monthOf(t), 1) + '-31')
    .map((c) => ({ ...c, tenant_name: byId[c.lease_id].tenant_name, property_title: byId[c.lease_id].property_title, unit_label: byId[c.lease_id].unit_label, lease_status: byId[c.lease_id].status }));
  const pending = all(`SELECT pay.*, l.tenant_name, p.title AS property_title, c.period FROM payments pay JOIN leases l ON l.id = pay.lease_id JOIN properties p ON p.id = l.property_id
    LEFT JOIN rent_charges c ON c.id = pay.charge_id WHERE l.landlord_id = ? AND pay.status = 'pending' ORDER BY pay.created_at`, u.id)
    .map((p) => ({ ...p, period_label: p.period ? periodLabel(p.period) : 'Unallocated' }));
  return { charges, pending };
});

// Landlord overview (dashboard)
route('GET', '/api/landlord/overview', async (ctx) => {
  const u = need(ctx, 'landlord');
  ensureAllCharges();
  const t = today();
  const props = all('SELECT * FROM properties WHERE owner_id = ? ORDER BY created_at DESC', u.id);
  const leases = all('SELECT * FROM leases WHERE landlord_id = ?', u.id);
  const active = leases.filter((l) => l.status === 'active');
  const charges = chargesFor(leases.map((l) => l.id));
  const leaseById = Object.fromEntries(leases.map((l) => [l.id, l]));
  const propById = Object.fromEntries(props.map((p) => [p.id, p]));
  const cm = monthOf(t);
  const thisMonth = charges.filter((c) => c.period === cm);
  const overdue = charges.filter((c) => c.status === 'overdue').map((c) => ({ ...c, tenant_name: leaseById[c.lease_id].tenant_name, property_title: propById[leaseById[c.lease_id].property_id]?.title, lease_id: c.lease_id }));
  const upcoming = charges.filter((c) => c.status === 'due' || (c.status === 'upcoming' && c.due_date <= addMonths(cm, 1) + '-31'))
    .sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 8)
    .map((c) => ({ ...c, tenant_name: leaseById[c.lease_id].tenant_name, property_title: propById[leaseById[c.lease_id].property_id]?.title }));
  const expiring = active.map(leaseOut).filter((l) => l.expiring).sort((a, b) => a.end_date.localeCompare(b.end_date));
  const maintenanceOpen = all("SELECT m.*, p.title AS property_title FROM maintenance m JOIN properties p ON p.id = m.property_id WHERE m.landlord_id = ? AND m.status IN ('open','in_progress') ORDER BY CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, m.created_at", u.id);
  const pendingPayments = one("SELECT COUNT(*) AS n FROM payments pay JOIN leases l ON l.id = pay.lease_id WHERE l.landlord_id = ? AND pay.status = 'pending'", u.id).n;
  // 6-month income vs expense series (recorded data)
  const months = Array.from({ length: 6 }, (_, i) => addMonths(cm, i - 5));
  const series = months.map((m) => ({
    month: m, label: periodLabel(m).slice(0, 3) + ' ' + m.slice(2, 4),
    income: one(`SELECT COALESCE(SUM(pay.amount),0) AS s FROM payments pay JOIN leases l ON l.id = pay.lease_id WHERE l.landlord_id = ? AND pay.status = 'confirmed' AND substr(pay.paid_on,1,7) = ?`, u.id, m).s,
    expenses: one('SELECT COALESCE(SUM(amount),0) AS s FROM expenses WHERE landlord_id = ? AND substr(spent_on,1,7) = ?', u.id, m).s,
  }));
  const units = props.filter((p) => p.purpose === 'rent');
  return {
    today: t,
    counts: { properties: props.length, rental_properties: units.length, active_leases: active.length, occupied_properties: new Set(active.map((l) => l.property_id)).size, pending_payments: pendingPayments },
    this_month: {
      label: periodLabel(cm),
      charged: thisMonth.filter((c) => !c.waived).reduce((s, c) => s + c.amount, 0),
      collected: thisMonth.reduce((s, c) => s + c.paid, 0),
      by_status: ['paid', 'due', 'upcoming', 'overdue', 'waived'].map((s) => ({ status: s, count: thisMonth.filter((c) => c.status === s).length })),
    },
    outstanding: overdue.reduce((s, c) => s + c.balance, 0),
    overdue, upcoming, expiring, maintenance: maintenanceOpen, series,
  };
});

// Tenant: payments page needs all charges for my leases
route('GET', '/api/tenant/rent', async (ctx) => {
  const u = need(ctx, 'tenant');
  linkTenantLeases(u);
  const leases = all('SELECT * FROM leases WHERE tenant_id = ? ORDER BY status, end_date DESC', u.id);
  leases.forEach(ensureCharges);
  const charges = chargesFor(leases.map((l) => l.id));
  const payments = leases.length ? all(`SELECT pay.*, c.period FROM payments pay LEFT JOIN rent_charges c ON c.id = pay.charge_id WHERE pay.lease_id IN (${leases.map(() => '?').join(',')}) ORDER BY pay.paid_on DESC, pay.id DESC`, ...leases.map((l) => l.id))
    .map((p) => ({ ...p, period_label: p.period ? periodLabel(p.period) : 'Advance / unallocated' })) : [];
  return { leases: leases.map(leaseOut), charges, payments };
});

// Expenses
route('GET', '/api/expenses', async (ctx) => {
  const u = need(ctx, 'landlord');
  return { items: all('SELECT e.*, p.title AS property_title FROM expenses e LEFT JOIN properties p ON p.id = e.property_id WHERE e.landlord_id = ? ORDER BY spent_on DESC, e.id DESC', u.id) };
});
route('POST', '/api/expenses', async (ctx) => {
  const u = need(ctx, 'landlord');
  const b = ctx.body;
  const amount = N(b.amount); if (!amount || amount <= 0) bad('Enter the expense amount.');
  if (!isDate(b.spent_on)) bad('Enter the date of the expense.');
  const pid = N(b.property_id);
  if (pid && !one('SELECT id FROM properties WHERE id = ? AND owner_id = ?', pid, u.id)) bad('Choose one of your properties.');
  run('INSERT INTO expenses (landlord_id, property_id, category, amount, spent_on, note) VALUES (?,?,?,?,?,?)', u.id, pid, oneOf(b.category, EXPENSE_CATEGORIES, 'category'), amount, b.spent_on, S(b.note, 300) || null);
  return { ok: true };
});
route('DELETE', '/api/expenses/:id', async (ctx) => {
  const u = need(ctx, 'landlord');
  const r = run('DELETE FROM expenses WHERE id = ? AND landlord_id = ?', N(ctx.params.id), u.id);
  if (!r.changes) notFound();
  return { ok: true };
});

function financeReport(u, from, to) {
  if (!isDate(from) || !isDate(to) || from > to) bad('Choose a valid reporting period.');
  const income = one(`SELECT COALESCE(SUM(pay.amount),0) AS s FROM payments pay JOIN leases l ON l.id = pay.lease_id WHERE l.landlord_id = ? AND pay.status='confirmed' AND pay.paid_on BETWEEN ? AND ?`, u.id, from, to).s;
  const expenses = one('SELECT COALESCE(SUM(amount),0) AS s FROM expenses WHERE landlord_id = ? AND spent_on BETWEEN ? AND ?', u.id, from, to).s;
  const byProperty = all(`SELECT p.id, p.title,
      COALESCE((SELECT SUM(pay.amount) FROM payments pay JOIN leases l ON l.id = pay.lease_id WHERE l.property_id = p.id AND pay.status='confirmed' AND pay.paid_on BETWEEN ? AND ?),0) AS income,
      COALESCE((SELECT SUM(e.amount) FROM expenses e WHERE e.property_id = p.id AND e.spent_on BETWEEN ? AND ?),0) AS expenses
    FROM properties p WHERE p.owner_id = ?`, from, to, from, to, u.id).filter((r) => r.income || r.expenses).map((r) => ({ ...r, net: r.income - r.expenses }));
  const byCategory = all('SELECT category, SUM(amount) AS amount FROM expenses WHERE landlord_id = ? AND spent_on BETWEEN ? AND ? GROUP BY category ORDER BY amount DESC', u.id, from, to);
  const leases = all('SELECT id FROM leases WHERE landlord_id = ?', u.id).map((l) => l.id);
  const charges = chargesFor(leases).filter((c) => c.due_date >= from && c.due_date <= to && !c.waived);
  const charged = charges.reduce((s, c) => s + c.amount, 0);
  const collectedOnCharges = charges.reduce((s, c) => s + Math.min(c.paid, c.amount), 0);
  const outstanding = chargesFor(leases).filter((c) => c.status === 'overdue').reduce((s, c) => s + c.balance, 0);
  return {
    period: { from, to }, income, expenses, net: income - expenses, charged, outstanding,
    collectionRate: charged ? Math.round((collectedOnCharges / charged) * 100) : null, byProperty, byCategory,
  };
}
route('GET', '/api/finance/report', async (ctx) => financeReport(need(ctx, 'landlord'), ctx.query.from, ctx.query.to));
route('POST', '/api/finance/summary', async (ctx) => {
  const u = need(ctx, 'landlord');
  const rep = financeReport(u, ctx.body.from, ctx.body.to);
  return { report: rep, summary: await summarizeFinances(rep) };
});

// Maintenance
route('GET', '/api/maintenance', async (ctx) => {
  const u = need(ctx, 'landlord', 'tenant', 'admin');
  const base = `SELECT m.*, p.title AS property_title, l.tenant_name, l.unit_label, ru.name AS reported_by_name FROM maintenance m JOIN properties p ON p.id = m.property_id
    LEFT JOIN leases l ON l.id = m.lease_id LEFT JOIN users ru ON ru.id = m.reported_by`;
  const order = `ORDER BY CASE m.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, CASE m.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, m.created_at DESC`;
  if (u.role === 'landlord') return { items: all(`${base} WHERE m.landlord_id = ? ${order}`, u.id) };
  if (u.role === 'tenant') return { items: all(`${base} WHERE l.tenant_id = ? ${order}`, u.id) };
  return { items: all(`${base} ${order}`) };
});
route('POST', '/api/maintenance', async (ctx) => {
  const u = need(ctx, 'landlord', 'tenant');
  const b = ctx.body;
  let lease = null, propertyId, landlordId;
  if (u.role === 'tenant') {
    lease = one("SELECT * FROM leases WHERE id = ? AND tenant_id = ? AND status = 'active'", N(b.lease_id), u.id);
    if (!lease) bad('Choose your active lease.');
    propertyId = lease.property_id; landlordId = lease.landlord_id;
  } else {
    const p = one('SELECT * FROM properties WHERE id = ? AND owner_id = ?', N(b.property_id), u.id);
    if (!p) bad('Choose one of your properties.');
    propertyId = p.id; landlordId = u.id;
    if (N(b.lease_id)) lease = one('SELECT * FROM leases WHERE id = ? AND landlord_id = ?', N(b.lease_id), u.id);
  }
  const title = req_(S(b.title, 140), 'Describe the problem in a few words.');
  const priority = oneOf(b.priority || 'medium', ['low', 'medium', 'high'], 'priority');
  const r = run('INSERT INTO maintenance (lease_id, property_id, landlord_id, reported_by, title, description, priority) VALUES (?,?,?,?,?,?,?)', lease?.id ?? null, propertyId, landlordId, u.id, title, S(b.description, 2000) || null, priority);
  if (u.role === 'tenant') notify(landlordId, 'maintenance', `Maintenance request: ${title}`, `${lease.tenant_name} reported a ${priority}-priority issue.`, '#/app/maintenance');
  return { id: Number(r.lastInsertRowid) };
});
route('PATCH', '/api/maintenance/:id', async (ctx) => {
  const u = need(ctx, 'landlord', 'tenant');
  const m = one('SELECT m.*, l.tenant_id FROM maintenance m LEFT JOIN leases l ON l.id = m.lease_id WHERE m.id = ?', N(ctx.params.id));
  if (!m) notFound();
  if (u.role === 'tenant') {
    if (m.tenant_id !== u.id) notFound();
    if (ctx.body.status !== 'cancelled' || m.status !== 'open') bad('You can cancel a request while it is still open.');
    run("UPDATE maintenance SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?", m.id);
    return { ok: true };
  }
  if (m.landlord_id !== u.id) notFound();
  const status = oneOf(ctx.body.status || m.status, ['open', 'in_progress', 'resolved', 'cancelled'], 'status');
  run("UPDATE maintenance SET status = ?, response = COALESCE(?, response), updated_at = datetime('now') WHERE id = ?", status, S(ctx.body.response, 1000) || null, m.id);
  if (m.tenant_id) notify(m.tenant_id, 'maintenance_update', `Maintenance update: ${m.title}`, `Status: ${status.replace('_', ' ')}${ctx.body.response ? ' — ' + S(ctx.body.response, 200) : ''}`, '#/app/maintenance');
  return { ok: true };
});

// Notifications
route('GET', '/api/notifications', async (ctx) => {
  const u = need(ctx);
  return { items: all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50', u.id) };
});
route('POST', '/api/notifications/read', async (ctx) => {
  const u = need(ctx);
  if (ctx.body.id) run('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?', N(ctx.body.id), u.id);
  else run('UPDATE notifications SET read = 1 WHERE user_id = ?', u.id);
  return { ok: true };
});

// --- documents (access-controlled) ------------------------------------------
function docAccess(u, scope, scopeId) {
  if (isAdmin(u) && scope === 'credential') return true;
  if (scope === 'lease') { const l = one('SELECT * FROM leases WHERE id = ?', scopeId); return !!l && (l.landlord_id === u.id || l.tenant_id === u.id); }
  if (scope === 'booking') { const b = one('SELECT * FROM bookings WHERE id = ?', scopeId); return !!b && (b.client_id === u.id || b.lawyer_id === u.id); }
  if (scope === 'credential') return scopeId === u.id;
  if (scope === 'deal') { const d = one('SELECT * FROM deals WHERE id = ?', scopeId); return !!d && (d.seller_id === u.id || d.buyer_id === u.id || isAdmin(u)); }
  return false;
}
route('POST', '/api/documents', async (ctx) => {
  const u = need(ctx);
  const scope = oneOf(ctx.body.scope, ['lease', 'booking', 'credential', 'deal'], 'document scope');
  const scopeId = N(ctx.body.scope_id);
  if (!docAccess(u, scope, scopeId) || (scope === 'deal' && isAdmin(u))) forbid();
  if (scope === 'deal' && one('SELECT status FROM deals WHERE id = ?', scopeId).status !== 'in_progress') bad('Documents can only be added while the sale is in progress.');
  if (scope === 'booking') {
    const bk = one('SELECT status FROM bookings WHERE id = ?', scopeId);
    if (['declined', 'cancelled', 'completed'].includes(bk.status)) bad('Documents can only be shared on open requests.');
  }
  const { mime, buf, ext } = decodeDataUrl(ctx.body.data, DOC_TYPES, 10 * 1024 * 1024);
  const stored = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(DOC_DIR, stored), buf);
  const filename = S(ctx.body.name, 160).replace(/[\\/:*?"<>|]/g, '_') || `document.${ext}`;
  const r = run('INSERT INTO documents (owner_id, scope, scope_id, filename, stored_name, mime, size) VALUES (?,?,?,?,?,?,?)', u.id, scope, scopeId, filename, stored, mime, buf.length);
  audit(u.id, 'document.upload', `${scope}:${scopeId}`, filename);
  if (scope === 'booking') {
    const bk = one('SELECT * FROM bookings WHERE id = ?', scopeId);
    notify(u.id === bk.client_id ? bk.lawyer_id : bk.client_id, 'document', 'Document shared with you', `${filename} was shared on request #${bk.id}.`, '#/app/bookings');
  }
  if (scope === 'deal') {
    const d = one('SELECT * FROM deals WHERE id = ?', scopeId);
    dealEvent(d.id, u.id, `Added document: ${filename}`);
    notify(u.id === d.seller_id ? d.buyer_id : d.seller_id, 'document', 'Document added to your sale', filename, `#/app/deals/${d.id}`);
  }
  return { id: Number(r.lastInsertRowid) };
});
route('GET', '/api/documents', async (ctx) => {
  const u = need(ctx);
  const scope = ctx.query.scope; const scopeId = N(ctx.query.scope_id);
  if (!docAccess(u, scope, scopeId)) forbid();
  return { items: all('SELECT d.id, d.filename, d.mime, d.size, d.created_at, d.owner_id, u.name AS owner_name FROM documents d JOIN users u ON u.id = d.owner_id WHERE scope = ? AND scope_id = ? ORDER BY d.created_at DESC', scope, scopeId) };
});
route('GET', '/api/documents/:id/download', async (ctx) => {
  const u = need(ctx);
  const d = one('SELECT * FROM documents WHERE id = ?', N(ctx.params.id));
  if (!d || !docAccess(u, d.scope, d.scope_id)) notFound();
  audit(u.id, 'document.download', `document:${d.id}`);
  const file = path.join(DOC_DIR, d.stored_name);
  if (!fs.existsSync(file)) notFound('The file is no longer available.');
  ctx.res.writeHead(200, { 'Content-Type': d.mime || 'application/octet-stream', 'Content-Disposition': `attachment; filename="${encodeURIComponent(d.filename)}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(file).pipe(ctx.res);
  return ctx.handled;
});
route('DELETE', '/api/documents/:id', async (ctx) => {
  const u = need(ctx);
  const d = one('SELECT * FROM documents WHERE id = ? AND owner_id = ?', N(ctx.params.id), u.id);
  if (!d) notFound();
  run('DELETE FROM documents WHERE id = ?', d.id);
  fs.rmSync(path.join(DOC_DIR, d.stored_name), { force: true });
  audit(u.id, 'document.delete', `document:${d.id}`);
  return { ok: true };
});

// --- lawyers & bookings -------------------------------------------------------
const LISTED_STATUSES = "('submitted','under_review','reviewed')";
route('GET', '/api/lawyers', async (ctx) => {
  const q = ctx.query; const where = [`lp.credential_status IN ${LISTED_STATUSES}`, "u.status = 'active'", 'lp.headline IS NOT NULL']; const params = [];
  if (q.practice) { where.push('lp.practice_areas LIKE ?'); params.push(`%"${q.practice}"%`); }
  if (q.format) { where.push('lp.formats LIKE ?'); params.push(`%"${q.format}"%`); }
  if (q.location) { where.push('lp.location LIKE ?'); params.push(`%${q.location}%`); }
  if (q.reviewed === '1') where.push("lp.credential_status = 'reviewed'");
  if (q.q) { where.push('(u.name LIKE ? OR lp.headline LIKE ?)'); params.push(`%${q.q}%`, `%${q.q}%`); }
  const rows = all(`SELECT u.name, lp.* FROM lawyer_profiles lp JOIN users u ON u.id = lp.user_id WHERE ${where.join(' AND ')} ORDER BY CASE lp.credential_status WHEN 'reviewed' THEN 0 ELSE 1 END, u.name`, ...params);
  return { items: rows.map(lawyerOut) };
});
route('GET', '/api/lawyers/:id', async (ctx) => {
  const row = one(`SELECT u.name, lp.* FROM lawyer_profiles lp JOIN users u ON u.id = lp.user_id WHERE lp.user_id = ? AND u.status = 'active'`, N(ctx.params.id));
  if (!row || !(['submitted', 'under_review', 'reviewed'].includes(row.credential_status) || ctx.user?.id === row.user_id)) notFound('This profile is not available.');
  return { lawyer: lawyerOut(row) };
});

route('GET', '/api/lawyer/profile', async (ctx) => {
  const u = need(ctx, 'lawyer');
  const row = one('SELECT u.name, lp.* FROM lawyer_profiles lp JOIN users u ON u.id = lp.user_id WHERE lp.user_id = ?', u.id);
  const docs = all("SELECT id, filename, mime, size, created_at FROM documents WHERE scope = 'credential' AND scope_id = ?", u.id);
  return { profile: { ...lawyerOut(row), enrolment_no: row.enrolment_no, credential_note: row.credential_note }, documents: docs };
});
route('PUT', '/api/lawyer/profile', async (ctx) => {
  const u = need(ctx, 'lawyer');
  const b = ctx.body;
  const formats = [].concat(b.formats || []).filter((f) => ['online', 'in_person'].includes(f));
  if (!formats.length) bad('Choose at least one consultation format.');
  run(`UPDATE lawyer_profiles SET headline=?, bio=?, location=?, practice_areas=?, languages=?, formats=?, years_practice=?, enrolment_no=?, fee_consultation=?, fee_review=?, availability=? WHERE user_id = ?`,
    req_(S(b.headline, 140), 'Add a professional headline.'), S(b.bio, 3000) || null, S(b.location, 120) || null,
    JSON.stringify([].concat(b.practice_areas || []).filter((p) => PRACTICE_AREAS.includes(p))),
    JSON.stringify([].concat(b.languages || []).map((l) => S(l, 30)).filter(Boolean).slice(0, 6)), JSON.stringify(formats),
    N(b.years_practice), S(b.enrolment_no, 60) || null, N(b.fee_consultation), N(b.fee_review), S(b.availability, 300) || null, u.id);
  return { ok: true };
});
route('POST', '/api/lawyer/submit-credentials', async (ctx) => {
  const u = need(ctx, 'lawyer');
  const lp = one('SELECT * FROM lawyer_profiles WHERE user_id = ?', u.id);
  if (!lp.headline || !lp.enrolment_no) bad('Complete your headline and Bar Council enrolment number first.');
  if (!one("SELECT id FROM documents WHERE scope = 'credential' AND scope_id = ?", u.id)) bad('Upload at least one credential document (for example, your Bar Council enrolment certificate).');
  if (['submitted', 'under_review', 'reviewed'].includes(lp.credential_status)) bad('Your credentials are already submitted.');
  run("UPDATE lawyer_profiles SET credential_status = 'submitted', credential_note = NULL WHERE user_id = ?", u.id);
  audit(u.id, 'lawyer.submit_credentials', `user:${u.id}`);
  for (const a of all("SELECT id FROM users WHERE role = 'admin'")) notify(a.id, 'credential_review', 'Credentials submitted for review', `${u.name} submitted credentials.`, '#/app/lawyer-reviews');
  return { ok: true };
});

route('POST', '/api/bookings', async (ctx) => {
  const u = need(ctx);
  if (u.role === 'lawyer' || u.role === 'admin') bad('Bookings are made by clients.');
  const b = ctx.body;
  const lp = one(`SELECT lp.*, u.name FROM lawyer_profiles lp JOIN users u ON u.id = lp.user_id WHERE lp.user_id = ? AND lp.credential_status IN ${LISTED_STATUSES}`, N(b.lawyer_id));
  if (!lp) bad('This lawyer is not accepting requests.');
  const kind = oneOf(b.kind, ['consultation', 'document_review'], 'request type');
  const format = kind === 'document_review' ? 'online' : oneOf(b.format, J(lp.formats), 'consultation format');
  if (kind === 'consultation') {
    if (!isDate(b.preferred_date) || b.preferred_date < today()) bad('Choose a preferred date from today onward.');
    if (!/^\d{2}:\d{2}$/.test(b.preferred_time || '')) bad('Choose a preferred time.');
  }
  const fee = kind === 'consultation' ? lp.fee_consultation : lp.fee_review;
  // Optional link to the property the legal work is about (for example, a title check during a sale).
  let propertyId = N(b.property_id);
  if (propertyId && !one("SELECT id FROM properties WHERE id = ? AND (status IN ('published','rented','sold') OR owner_id = ?)", propertyId, u.id)) propertyId = null;
  const r = run('INSERT INTO bookings (lawyer_id, client_id, kind, format, preferred_date, preferred_time, topic, details, fee, property_id) VALUES (?,?,?,?,?,?,?,?,?,?)',
    lp.user_id, u.id, kind, format, b.preferred_date || null, b.preferred_time || null, req_(S(b.topic, 160), 'Add a short subject for your request.'), S(b.details, 3000) || null, fee ?? null, propertyId);
  if (propertyId) { const d = one("SELECT id FROM deals WHERE property_id = ? AND status = 'in_progress' AND (buyer_id = ? OR seller_id = ?)", propertyId, u.id, u.id); if (d) dealEvent(d.id, u.id, `Requested ${kind === 'consultation' ? 'a consultation' : 'a document review'} from ${lp.name}.`); }
  const id = Number(r.lastInsertRowid);
  notify(lp.user_id, 'booking', kind === 'consultation' ? 'New consultation request' : 'New document review request', `${u.name}: ${S(b.topic, 120)}`, '#/app/bookings');
  audit(u.id, 'booking.create', `booking:${id}`, kind);
  return { id };
});
route('GET', '/api/bookings', async (ctx) => {
  const u = need(ctx);
  const base = `SELECT b.*, cu.name AS client_name, cu.email AS client_email, lu.name AS lawyer_name, pp.title AS property_title, pp.ref AS property_ref,
      (SELECT COUNT(*) FROM documents d WHERE d.scope='booking' AND d.scope_id=b.id) AS doc_count
    FROM bookings b JOIN users cu ON cu.id = b.client_id JOIN users lu ON lu.id = b.lawyer_id LEFT JOIN properties pp ON pp.id = b.property_id`;
  const order = "ORDER BY CASE b.status WHEN 'requested' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END, b.created_at DESC";
  if (isAdmin(u)) return { items: all(`${base} ${order}`) };
  if (u.role === 'lawyer') return { items: all(`${base} WHERE b.lawyer_id = ? ${order}`, u.id) };
  return { items: all(`${base} WHERE b.client_id = ? ${order}`, u.id) };
});
route('PATCH', '/api/bookings/:id', async (ctx) => {
  const u = need(ctx);
  const b = one('SELECT * FROM bookings WHERE id = ?', N(ctx.params.id));
  if (!b || !(b.client_id === u.id || b.lawyer_id === u.id)) notFound();
  const status = ctx.body.status;
  const allowed = b.lawyer_id === u.id
    ? { requested: ['scheduled', 'declined'], scheduled: ['completed', 'cancelled'] }
    : { requested: ['cancelled'], scheduled: ['cancelled'] };
  if (!(allowed[b.status] || []).includes(status)) bad('This status change is not available.');
  let date = b.preferred_date, time = b.preferred_time;
  if (status === 'scheduled' && b.kind === 'consultation') {
    if (ctx.body.date) { if (!isDate(ctx.body.date)) bad('Enter a valid date.'); date = ctx.body.date; }
    if (ctx.body.time) { if (!/^\d{2}:\d{2}$/.test(ctx.body.time)) bad('Enter a valid time.'); time = ctx.body.time; }
  }
  run("UPDATE bookings SET status = ?, preferred_date = ?, preferred_time = ?, lawyer_note = COALESCE(?, lawyer_note), updated_at = datetime('now') WHERE id = ?", status, date, time, S(ctx.body.note, 1000) || null, b.id);
  const other = u.id === b.lawyer_id ? b.client_id : b.lawyer_id;
  notify(other, 'booking_update', `Request #${b.id} ${status}`, S(ctx.body.note, 200) || b.topic, '#/app/bookings');
  audit(u.id, `booking.${status}`, `booking:${b.id}`);
  return { ok: true };
});

// --- plans & complaints -----------------------------------------------------
route('GET', '/api/subscriptions', async (ctx) => {
  const u = need(ctx);
  return { items: all('SELECT s.*, p.title AS property_title FROM subscriptions s LEFT JOIN properties p ON p.id = s.property_id WHERE s.user_id = ? ORDER BY s.created_at DESC', u.id) };
});
route('POST', '/api/subscriptions', async (ctx) => {
  const u = need(ctx);
  const plan = PLANS.find((p) => p.id === ctx.body.plan) || bad('Choose a plan.');
  if (plan.role && plan.role !== u.role) bad('This plan is not available for your account type.');
  let pid = null;
  if (plan.kind === 'featured_listing') {
    const p = one("SELECT id, status FROM properties WHERE id = ? AND owner_id = ?", N(ctx.body.property_id), u.id);
    if (!p) bad('Choose one of your listings.');
    if (p.status !== 'published') bad('Only published listings can be featured.');
    pid = p.id;
  }
  if (one("SELECT id FROM subscriptions WHERE user_id = ? AND plan = ? AND status IN ('pending_payment','active') AND (property_id IS ? )", u.id, plan.id, pid)) bad('You already have this plan active or awaiting payment.');
  const status = plan.price === 0 ? 'active' : 'pending_payment';
  const start = today();
  run('INSERT INTO subscriptions (user_id, plan, kind, amount, property_id, period_start, status) VALUES (?,?,?,?,?,?,?)', u.id, plan.id, plan.kind, plan.price, pid, start, status);
  audit(u.id, 'subscription.request', plan.id, pid ? `property:${pid}` : null);
  return { ok: true, status };
});
route('POST', '/api/complaints', async (ctx) => {
  const u = need(ctx);
  const r = run('INSERT INTO complaints (user_id, subject, body, related) VALUES (?,?,?,?)', u.id, req_(S(ctx.body.subject, 140), 'Add a subject.'), req_(S(ctx.body.body, 3000), 'Describe the issue.'), S(ctx.body.related, 140) || null);
  for (const a of all("SELECT id FROM users WHERE role = 'admin'")) notify(a.id, 'complaint', 'New complaint', S(ctx.body.subject, 140), '#/app/complaints');
  return { id: Number(r.lastInsertRowid) };
});
route('GET', '/api/complaints', async (ctx) => {
  const u = need(ctx);
  if (isAdmin(u)) return { items: all('SELECT c.*, u.name AS user_name, u.email AS user_email, u.role AS user_role FROM complaints c JOIN users u ON u.id = c.user_id ORDER BY CASE c.status WHEN \'open\' THEN 0 WHEN \'in_review\' THEN 1 ELSE 2 END, c.created_at DESC') };
  return { items: all('SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC', u.id) };
});

// --- admin ------------------------------------------------------------------
route('GET', '/api/admin/overview', async (ctx) => {
  need(ctx, 'admin');
  return {
    users_by_role: all('SELECT role, COUNT(*) AS n FROM users GROUP BY role ORDER BY n DESC'),
    listings_by_status: all('SELECT status, COUNT(*) AS n FROM properties GROUP BY status'),
    pending_listings: one("SELECT COUNT(*) AS n FROM properties WHERE status = 'pending'").n,
    credential_queue: one("SELECT COUNT(*) AS n FROM lawyer_profiles WHERE credential_status IN ('submitted','under_review')").n,
    open_complaints: one("SELECT COUNT(*) AS n FROM complaints WHERE status != 'resolved'").n,
    open_bookings: one("SELECT COUNT(*) AS n FROM bookings WHERE status IN ('requested','scheduled')").n,
    pending_payments: one("SELECT COUNT(*) AS n FROM subscriptions WHERE status = 'pending_payment'").n,
    active_leases: one("SELECT COUNT(*) AS n FROM leases WHERE status = 'active'").n,
    open_offers: one("SELECT COUNT(*) AS n FROM offers WHERE status IN ('submitted','countered')").n,
    deals_in_progress: one("SELECT COUNT(*) AS n FROM deals WHERE status = 'in_progress'").n,
    deals_completed: one("SELECT COUNT(*) AS n FROM deals WHERE status = 'completed'").n,
    sales_value: one("SELECT COALESCE(SUM(price),0) AS s FROM deals WHERE status = 'completed'").s,
    upcoming_viewings: one("SELECT COUNT(*) AS n FROM viewings WHERE status IN ('requested','confirmed')").n,
    recent: all('SELECT a.*, u.name AS actor_name FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 12'),
  };
});
route('GET', '/api/admin/users', async (ctx) => {
  need(ctx, 'admin');
  const q = ctx.query; const where = ['1=1']; const params = [];
  if (q.role) { where.push('role = ?'); params.push(q.role); }
  if (q.q) { where.push('(name LIKE ? OR email LIKE ?)'); params.push(`%${q.q}%`, `%${q.q}%`); }
  return { items: all(`SELECT id, name, email, phone, role, status, created_at FROM users WHERE ${where.join(' AND ')} ORDER BY created_at DESC, id DESC`, ...params) };
});
route('PATCH', '/api/admin/users/:id', async (ctx) => {
  const a = need(ctx, 'admin');
  const id = N(ctx.params.id);
  if (id === a.id) bad('You cannot change your own account status.');
  const status = oneOf(ctx.body.status, ['active', 'suspended'], 'status');
  run('UPDATE users SET status = ? WHERE id = ?', status, id);
  if (status === 'suspended') run('DELETE FROM sessions WHERE user_id = ?', id);
  audit(a.id, `user.${status}`, `user:${id}`, S(ctx.body.reason, 300));
  return { ok: true };
});
route('GET', '/api/admin/properties', async (ctx) => {
  need(ctx, 'admin');
  const st = ctx.query.status;
  const rows = st ? all('SELECT * FROM properties WHERE status = ? ORDER BY created_at DESC, id DESC', st) : all('SELECT * FROM properties ORDER BY created_at DESC, id DESC');
  return { items: rows.map((p) => propertyOut(p, ctx.user)) };
});
route('PATCH', '/api/admin/properties/:id', async (ctx) => {
  const a = need(ctx, 'admin');
  const p = one('SELECT * FROM properties WHERE id = ?', N(ctx.params.id));
  if (!p) notFound();
  if (ctx.body.featured != null) run('UPDATE properties SET featured = ? WHERE id = ?', ctx.body.featured ? 1 : 0, p.id);
  if (ctx.body.status) {
    const status = oneOf(ctx.body.status, ['published', 'rejected', 'archived', 'pending'], 'status');
    if (status === 'rejected' && !S(ctx.body.note)) bad('Add a note explaining what needs to change.');
    run('UPDATE properties SET status = ?, review_note = ? WHERE id = ?', status, S(ctx.body.note, 500) || null, p.id);
    notify(p.owner_id, 'listing_review', status === 'published' ? 'Listing published' : `Listing ${status}`, `${p.title}${ctx.body.note ? ' — ' + S(ctx.body.note, 200) : ''}`, '#/app/listings');
  }
  audit(a.id, 'admin.property', `property:${p.id}`, JSON.stringify(ctx.body));
  return { ok: true };
});
route('GET', '/api/admin/lawyers', async (ctx) => {
  need(ctx, 'admin');
  const rows = all(`SELECT u.name, u.email, lp.* FROM lawyer_profiles lp JOIN users u ON u.id = lp.user_id ORDER BY CASE lp.credential_status WHEN 'submitted' THEN 0 WHEN 'under_review' THEN 1 ELSE 2 END, u.name`);
  return { items: rows.map((r) => ({ ...lawyerOut(r), email: r.email, enrolment_no: r.enrolment_no, credential_note: r.credential_note,
    documents: all("SELECT id, filename, size, created_at FROM documents WHERE scope='credential' AND scope_id = ?", r.user_id) })) };
});
route('PATCH', '/api/admin/lawyers/:id', async (ctx) => {
  const a = need(ctx, 'admin');
  const id = N(ctx.params.id);
  const lp = one('SELECT * FROM lawyer_profiles WHERE user_id = ?', id);
  if (!lp) notFound();
  const status = oneOf(ctx.body.status, ['under_review', 'reviewed', 'rejected'], 'status');
  if (status === 'rejected' && !S(ctx.body.note)) bad('Add a note explaining why the credentials could not be confirmed.');
  run(`UPDATE lawyer_profiles SET credential_status = ?, credential_note = ?, reviewed_at = CASE WHEN ? = 'reviewed' THEN datetime('now') ELSE reviewed_at END WHERE user_id = ?`, status, S(ctx.body.note, 500) || null, status, id);
  notify(id, 'credential_review', { under_review: 'Credentials under review', reviewed: 'Credentials reviewed', rejected: 'Credentials not confirmed' }[status], S(ctx.body.note, 200) || null, '#/app/profile');
  audit(a.id, `lawyer.${status}`, `user:${id}`, S(ctx.body.note, 300));
  return { ok: true };
});
route('GET', '/api/admin/subscriptions', async (ctx) => {
  need(ctx, 'admin');
  return { items: all('SELECT s.*, u.name AS user_name, u.role AS user_role, p.title AS property_title FROM subscriptions s JOIN users u ON u.id = s.user_id LEFT JOIN properties p ON p.id = s.property_id ORDER BY CASE s.status WHEN \'pending_payment\' THEN 0 ELSE 1 END, s.created_at DESC') };
});
route('PATCH', '/api/admin/subscriptions/:id', async (ctx) => {
  const a = need(ctx, 'admin');
  const s = one('SELECT * FROM subscriptions WHERE id = ?', N(ctx.params.id));
  if (!s) notFound();
  const status = oneOf(ctx.body.status, ['active', 'cancelled', 'expired'], 'status');
  const days = s.kind === 'featured_listing' ? 14 : 30;
  run(`UPDATE subscriptions SET status = ?, period_start = CASE WHEN ? = 'active' THEN date('now') ELSE period_start END,
       period_end = CASE WHEN ? = 'active' THEN date('now', '+${days} days') ELSE period_end END WHERE id = ?`, status, status, status, s.id);
  if (s.kind === 'featured_listing' && s.property_id) run('UPDATE properties SET featured = ? WHERE id = ?', status === 'active' ? 1 : 0, s.property_id);
  notify(s.user_id, 'subscription', status === 'active' ? 'Payment received — plan active' : `Plan ${status}`, PLANS.find((p) => p.id === s.plan)?.name, '#/app/plan');
  audit(a.id, `subscription.${status}`, `subscription:${s.id}`);
  return { ok: true };
});
route('PATCH', '/api/admin/complaints/:id', async (ctx) => {
  const a = need(ctx, 'admin');
  const c = one('SELECT * FROM complaints WHERE id = ?', N(ctx.params.id));
  if (!c) notFound();
  const status = oneOf(ctx.body.status, ['open', 'in_review', 'resolved'], 'status');
  run("UPDATE complaints SET status = ?, admin_note = COALESCE(?, admin_note), updated_at = datetime('now') WHERE id = ?", status, S(ctx.body.note, 1000) || null, c.id);
  notify(c.user_id, 'complaint_update', `Complaint ${status.replace('_', ' ')}`, S(ctx.body.note, 200) || c.subject, '#/app/support');
  audit(a.id, `complaint.${status}`, `complaint:${c.id}`);
  return { ok: true };
});
route('GET', '/api/admin/audit', async (ctx) => {
  need(ctx, 'admin');
  return { items: all('SELECT a.*, u.name AS actor_name, u.role AS actor_role FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 300') };
});

// ---------------------------------------------------------------------------
// Static files
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.json': 'application/json' };
function serveStatic(req, res, pathname) {
  let base = PUBLIC_DIR, rel = pathname;
  if (pathname.startsWith('/uploads/photos/')) { base = PHOTO_DIR; rel = pathname.slice('/uploads/photos'.length); }
  const file = path.normalize(path.join(base, decodeURIComponent(rel)));
  if (!file.startsWith(base)) { res.writeHead(403); return res.end(); }
  let target = file;
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    if (base !== PUBLIC_DIR || path.extname(pathname)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    target = path.join(PUBLIC_DIR, 'index.html');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream', 'Cache-Control': target.endsWith('.html') ? 'no-cache' : 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(target).pipe(res);
}

// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/api/')) return serveStatic(req, res, url.pathname);
  const ctx = { req, res, user: sessionUser(req), params: {}, query: {}, handled: Symbol('handled') };
  for (const [k, v] of url.searchParams) ctx.query[k] = ctx.query[k] === undefined ? v : [].concat(ctx.query[k], v);
  try {
    // Basic CSRF defence for state-changing requests: require same-origin JSON.
    if (req.method !== 'GET') {
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== req.headers.host) forbid('Cross-origin request blocked.');
      ctx.body = await readBody(req);
    }
    const r = routes.find((r) => r.method === req.method && r.re.test(url.pathname));
    if (!r) notFound('Unknown endpoint.');
    const m = r.re.exec(url.pathname); r.keys.forEach((k, i) => { ctx.params[k] = m[i + 1]; });
    const out = await r.handler(ctx);
    if (out === ctx.handled) return;
    send(res, 200, out, ctx.setCookie ? { 'Set-Cookie': ctx.setCookie } : {});
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message });
    console.error(err);
    send(res, 500, { error: 'Something went wrong on our side. Please try again.' });
  }
});

runReminders();
setInterval(() => { try { runReminders(); } catch (e) { console.error('[reminders]', e); } }, 60 * 60 * 1000).unref();
run("DELETE FROM sessions WHERE expires_at <= datetime('now')");

server.listen(PORT, () => {
  console.log(`PropNest running at http://localhost:${PORT}`);
});

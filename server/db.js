// SQLite storage using Node's built-in driver (node:sqlite, Node >= 22.13).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(here, '..', 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'propnest.db');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('tenant','landlord','buyer','seller','agent','developer','lawyer','admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS properties (
  id INTEGER PRIMARY KEY,
  ref TEXT UNIQUE,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('rent','sale')),
  type TEXT NOT NULL,
  area TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Dhaka',
  address TEXT,
  price INTEGER NOT NULL,
  size_sqft INTEGER,
  beds INTEGER,
  baths INTEGER,
  furnishing TEXT DEFAULT 'unfurnished',
  available_from TEXT,
  facilities TEXT NOT NULL DEFAULT '[]',
  description TEXT,
  photos TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft','pending','published','rejected','rented','sold','archived')),
  review_note TEXT,
  featured INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS saved (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, property_id)
);

CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  phone TEXT,
  reply TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','replied','closed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Rental management ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS leases (
  id INTEGER PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  landlord_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tenant_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  tenant_name TEXT NOT NULL,
  tenant_email TEXT COLLATE NOCASE,
  tenant_phone TEXT,
  unit_label TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  monthly_rent INTEGER NOT NULL,
  deposit INTEGER NOT NULL DEFAULT 0,
  due_day INTEGER NOT NULL DEFAULT 5 CHECK (due_day BETWEEN 1 AND 28),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended','terminated')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rent_charges (
  id INTEGER PRIMARY KEY,
  lease_id INTEGER NOT NULL REFERENCES leases(id) ON DELETE CASCADE,
  period TEXT NOT NULL,           -- YYYY-MM
  due_date TEXT NOT NULL,         -- YYYY-MM-DD
  amount INTEGER NOT NULL,
  waived INTEGER NOT NULL DEFAULT 0,
  UNIQUE (lease_id, period)
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY,
  lease_id INTEGER NOT NULL REFERENCES leases(id) ON DELETE CASCADE,
  charge_id INTEGER REFERENCES rent_charges(id) ON DELETE SET NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  paid_on TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash',
  reference TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','pending','rejected')),
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY,
  landlord_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  spent_on TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS maintenance (
  id INTEGER PRIMARY KEY,
  lease_id INTEGER REFERENCES leases(id) ON DELETE SET NULL,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  landlord_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','cancelled')),
  response TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  dedupe_key TEXT UNIQUE,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Legal services ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lawyer_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  headline TEXT,
  bio TEXT,
  location TEXT,
  practice_areas TEXT NOT NULL DEFAULT '[]',
  languages TEXT NOT NULL DEFAULT '[]',
  formats TEXT NOT NULL DEFAULT '["online"]',
  years_practice INTEGER,
  enrolment_no TEXT,
  fee_consultation INTEGER,
  fee_review INTEGER,
  availability TEXT,
  credential_status TEXT NOT NULL DEFAULT 'not_submitted'
    CHECK (credential_status IN ('not_submitted','submitted','under_review','reviewed','rejected')),
  credential_note TEXT,
  reviewed_at TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY,
  lawyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('consultation','document_review')),
  format TEXT NOT NULL DEFAULT 'online' CHECK (format IN ('online','in_person')),
  preferred_date TEXT,
  preferred_time TEXT,
  topic TEXT NOT NULL,
  details TEXT,
  fee INTEGER,
  status TEXT NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested','scheduled','declined','completed','cancelled')),
  lawyer_note TEXT,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Files: access is derived from what they are attached to (booking or lease),
-- plus the uploader. Credential files are visible to the lawyer and admins.
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('booking','lease','credential','deal')),
  scope_id INTEGER NOT NULL,
  filename TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  mime TEXT,
  size INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Plans, fees, complaints, audit ------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'subscription' CHECK (kind IN ('subscription','featured_listing','package','service_fee')),
  amount INTEGER NOT NULL DEFAULT 0,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  period_start TEXT,
  period_end TEXT,
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','active','expired','cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  related TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_review','resolved')),
  admin_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);


-- Buyer <-> seller/agent workflow -------------------------------------------
-- Conversation messages on an inquiry thread
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  inquiry_id INTEGER NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS viewings (
  id INTEGER PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  view_date TEXT NOT NULL,
  view_time TEXT NOT NULL,
  note TEXT,
  owner_note TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','declined','cancelled','completed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Purchase offers and rental applications
CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('purchase','rental')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  counter_amount INTEGER,
  message TEXT,
  move_in TEXT,
  lease_months INTEGER,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','countered','accepted','rejected','withdrawn')),
  response_note TEXT,
  lease_id INTEGER REFERENCES leases(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- A sale in progress after an offer is accepted
CREATE TABLE IF NOT EXISTS deals (
  id INTEGER PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  offer_id INTEGER REFERENCES offers(id) ON DELETE SET NULL,
  seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  price INTEGER NOT NULL,
  steps TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','completed','cancelled')),
  cancel_reason TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS deal_events (
  id INTEGER PRIMARY KEY,
  deal_id INTEGER NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_msg_inq ON messages(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_offer_prop ON offers(property_id, status);
CREATE INDEX IF NOT EXISTS idx_deal_prop ON deals(property_id, status);
CREATE INDEX IF NOT EXISTS idx_view_prop ON viewings(property_id);
CREATE INDEX IF NOT EXISTS idx_prop_status ON properties(status, purpose);
CREATE INDEX IF NOT EXISTS idx_lease_landlord ON leases(landlord_id);
CREATE INDEX IF NOT EXISTS idx_lease_tenant ON leases(tenant_id);
CREATE INDEX IF NOT EXISTS idx_charge_lease ON rent_charges(lease_id);
CREATE INDEX IF NOT EXISTS idx_pay_lease ON payments(lease_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, read);
`);

// Migrations for databases created by earlier versions ------------------------
{
  // documents.scope gained 'deal' (CHECK constraints need a table rebuild in SQLite)
  const docSql = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'documents'").get()?.sql || '';
  if (!docSql.includes("'deal'")) {
    db.exec(`PRAGMA foreign_keys = OFF; BEGIN;
      CREATE TABLE documents_new (id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        scope TEXT NOT NULL CHECK (scope IN ('booking','lease','credential','deal')), scope_id INTEGER NOT NULL, filename TEXT NOT NULL,
        stored_name TEXT NOT NULL, mime TEXT, size INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')));
      INSERT INTO documents_new SELECT id, owner_id, scope, scope_id, filename, stored_name, mime, size, created_at FROM documents;
      DROP TABLE documents; ALTER TABLE documents_new RENAME TO documents;
      COMMIT; PRAGMA foreign_keys = ON;`);
  }
  const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  if (!cols('bookings').includes('property_id')) db.exec('ALTER TABLE bookings ADD COLUMN property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL');
  // Older inquiries stored one message + one reply; move them into the thread table (once).
  if (db.prepare('PRAGMA user_version').get().user_version < 2) db.exec(`INSERT INTO messages (inquiry_id, sender_id, body, created_at)
      SELECT id, from_user_id, message, created_at FROM inquiries i WHERE NOT EXISTS (SELECT 1 FROM messages m WHERE m.inquiry_id = i.id);
    INSERT INTO messages (inquiry_id, sender_id, body, created_at)
      SELECT id, to_user_id, reply, updated_at FROM inquiries i WHERE reply IS NOT NULL AND (SELECT COUNT(*) FROM messages m WHERE m.inquiry_id = i.id) = 1;`);
  db.exec('PRAGMA user_version = 2');
}

// Small helpers ---------------------------------------------------------------
export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

export function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

export function audit(actorId, action, target, detail) {
  run('INSERT INTO audit_log (actor_id, action, target, detail) VALUES (?,?,?,?)',
    actorId ?? null, action, target ?? null, detail ? String(detail).slice(0, 500) : null);
}

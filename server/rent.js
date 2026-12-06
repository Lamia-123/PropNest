// Rent tracking: monthly charge generation, payment allocation, status, reminders.
import { db, one, all, run, tx } from './db.js';

const pad = (n) => String(n).padStart(2, '0');
export function today() {
  if (process.env.PROPNEST_TODAY) return process.env.PROPNEST_TODAY; // for demos/tests
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const monthOf = (date) => date.slice(0, 7);
export function addMonths(ym, n) {
  let [y, m] = ym.split('-').map(Number);
  m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1;
  return `${y}-${pad(m)}`;
}
export function daysBetween(a, b) { // b - a, in days
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const periodLabel = (ym) => `${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;
const dateLabel = (d) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const taka = (n) => '৳' + Number(n).toLocaleString('en-IN');

/** Create monthly charges for a lease from its start month up to next month (bounded by end date). */
export function ensureCharges(lease) {
  if (lease.status !== 'active' && lease.status !== 'ended') return;
  const first = monthOf(lease.start_date);
  const last = [monthOf(lease.end_date), addMonths(monthOf(today()), 1)].sort()[0];
  const ins = db.prepare('INSERT OR IGNORE INTO rent_charges (lease_id, period, due_date, amount) VALUES (?,?,?,?)');
  for (let ym = first; ym <= last; ym = addMonths(ym, 1)) {
    let due = `${ym}-${pad(lease.due_day)}`;
    if (ym === first && due < lease.start_date) due = lease.start_date;
    ins.run(lease.id, ym, due, lease.monthly_rent);
  }
}
export function ensureAllCharges() {
  for (const l of all("SELECT * FROM leases WHERE status = 'active'")) ensureCharges(l);
}

export function chargeStatus(c, t = today()) {
  const paid = c.paid || 0;
  if (c.waived) return 'waived';
  if (paid >= c.amount) return 'paid';
  if (c.due_date < t) return 'overdue';
  if (daysBetween(t, c.due_date) <= 7) return 'due';
  return 'upcoming';
}

/** Charges for a set of leases with confirmed/pending paid sums and computed status. */
export function chargesFor(leaseIds) {
  if (!leaseIds.length) return [];
  const q = `SELECT c.*,
      COALESCE((SELECT SUM(amount) FROM payments p WHERE p.charge_id = c.id AND p.status = 'confirmed'),0) AS paid,
      COALESCE((SELECT SUM(amount) FROM payments p WHERE p.charge_id = c.id AND p.status = 'pending'),0) AS pending
    FROM rent_charges c WHERE c.lease_id IN (${leaseIds.map(() => '?').join(',')})
    ORDER BY c.due_date DESC`;
  const t = today();
  return all(q, ...leaseIds).map((c) => ({
    ...c, status: chargeStatus(c, t), balance: c.waived ? 0 : Math.max(0, c.amount - c.paid),
    period_label: periodLabel(c.period),
    days_overdue: c.due_date < t ? daysBetween(c.due_date, t) : 0,
  }));
}

export function leaseSummary(lease) {
  const charges = chargesFor([lease.id]);
  const t = today();
  const outstanding = charges.filter((c) => c.status === 'overdue').reduce((s, c) => s + c.balance, 0);
  const next = [...charges].reverse().find((c) => c.status === 'due' || c.status === 'upcoming');
  const lastPay = one("SELECT * FROM payments WHERE lease_id = ? AND status = 'confirmed' ORDER BY paid_on DESC, id DESC LIMIT 1", lease.id);
  let rent_state = 'current';
  if (charges.some((c) => c.status === 'overdue')) rent_state = 'overdue';
  else if (charges.some((c) => c.status === 'due')) rent_state = 'due';
  const days_left = daysBetween(t, lease.end_date);
  return {
    outstanding, rent_state, next_charge: next || null, last_payment: lastPay || null,
    days_left, expiring: lease.status === 'active' && days_left >= 0 && days_left <= 60,
    collected_total: charges.reduce((s, c) => s + c.paid, 0),
  };
}

/**
 * Record a payment. If chargeId is given the whole amount goes to it; otherwise the amount is
 * allocated to the oldest charges with a balance (splitting into several payment rows).
 * Any remainder beyond all open charges is stored unallocated (advance / credit).
 */
export function recordPayment({ leaseId, chargeId, amount, paidOn, method, reference, note, status, recordedBy }) {
  return tx(() => {
    const ids = [];
    const insert = (cid, amt) => {
      const r = run(`INSERT INTO payments (lease_id, charge_id, amount, paid_on, method, reference, note, status, recorded_by)
        VALUES (?,?,?,?,?,?,?,?,?)`, leaseId, cid, amt, paidOn, method, reference || null, note || null, status, recordedBy);
      ids.push(Number(r.lastInsertRowid));
    };
    if (chargeId) { insert(chargeId, amount); return ids; }
    let left = amount;
    const open = chargesFor([leaseId]).filter((c) => !c.waived && c.balance - c.pending > 0)
      .sort((a, b) => a.due_date.localeCompare(b.due_date));
    for (const c of open) {
      if (left <= 0) break;
      const take = Math.min(left, c.balance - c.pending);
      insert(c.id, take); left -= take;
    }
    if (left > 0) insert(null, left);
    return ids;
  });
}

export function notify(userId, kind, title, body, link, dedupeKey) {
  if (!userId) return;
  run('INSERT OR IGNORE INTO notifications (user_id, kind, title, body, link, dedupe_key) VALUES (?,?,?,?,?,?)',
    userId, kind, title, body || null, link || null, dedupeKey || null);
}

/** Automated reminders: rent due within 3 days, overdue (day 1 and day 7), lease ending within 30 days. */
export function runReminders() {
  ensureAllCharges();
  const t = today();
  const leases = all("SELECT l.*, p.title AS property_title FROM leases l JOIN properties p ON p.id = l.property_id WHERE l.status = 'active'");
  let sent = 0;
  for (const l of leases) {
    for (const c of chargesFor([l.id])) {
      if (c.status === 'due' && daysBetween(t, c.due_date) <= 3) {
        notify(l.tenant_id, 'rent_due', `Rent due on ${dateLabel(c.due_date)}`,
          `${taka(c.balance)} for ${c.period_label} at ${l.property_title}.`, '#/app/payments', `due:${c.id}`);
        sent++;
      }
      if (c.status === 'overdue') {
        const key = c.days_overdue >= 7 ? `overdue7:${c.id}` : `overdue:${c.id}`;
        const title = `Rent overdue — ${c.period_label}`;
        notify(l.tenant_id, 'rent_overdue', title, `${taka(c.balance)} was due on ${dateLabel(c.due_date)} for ${l.property_title}.`, '#/app/payments', key);
        notify(l.landlord_id, 'rent_overdue', `${l.tenant_name}: ${c.period_label} rent overdue`,
          `${taka(c.balance)} outstanding at ${l.property_title} (due ${dateLabel(c.due_date)}).`, `#/app/leases/${l.id}`, `ll-${key}`);
        sent++;
      }
    }
    const left = daysBetween(t, l.end_date);
    if (left >= 0 && left <= 30) {
      const msg = `The lease at ${l.property_title} ends on ${dateLabel(l.end_date)} ${l.end_date.slice(0, 4)}.`;
      notify(l.tenant_id, 'lease_ending', 'Lease ending soon', msg, '#/app', `exp:${l.id}`);
      notify(l.landlord_id, 'lease_ending', `Lease ending soon — ${l.tenant_name}`, msg, `#/app/leases/${l.id}`, `ll-exp:${l.id}`);
    }
  }
  return sent;
}

// Demo data so every role's workspace can be explored. All seeded listings and lawyer
// profiles are flagged is_sample = 1 and shown with a "Sample" label in the interface.
import { db, one, run, all } from './db.js';
import { hashPassword } from './auth.js';
import { today, addMonths, monthOf, ensureCharges, recordPayment, chargesFor, runReminders } from './rent.js';

const PASSWORD = 'propnest123';
const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=70`;
const PHOTOS = {
  living: img('photo-1502672260266-1c1ef2d93688'),
  living2: img('photo-1522708323590-d24dbb6b0267'),
  living3: img('photo-1493809842364-78817add7ffb'),
  interior: img('photo-1560448204-e02f11c3d0e2'),
  kitchen: img('photo-1484154218962-a197022b5858'),
  kitchen2: img('photo-1556911220-bff31c812dba'),
  bedroom: img('photo-1505691938895-1758d7feb511'),
  room: img('photo-1507089947368-19c1da9775ae'),
  room2: img('photo-1554995207-c18c203602cb'),
  building: img('photo-1545324418-cc1a3fa10c00'),
  building2: img('photo-1460317442991-0ec209397118'),
  building3: img('photo-1486406146926-c627a92ad1ab'),
  house: img('photo-1512917774080-9991f1c4c750'),
  house2: img('photo-1570129477492-45c003edd2be'),
  office: img('photo-1497366216548-37526070297c'),
};

function shiftDate(date, days) {
  const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function seed() {
  const t = today();
  const cm = monthOf(t);
  const pw = hashPassword(PASSWORD);
  const user = (name, email, role, phone) => Number(run('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?,?,?,?,?)', name, email, phone, pw, role).lastInsertRowid);

  const admin = user('PropNest Admin', 'admin@propnest.demo', 'admin', '01700-000000');
  const landlord = user('Farhana Rahman', 'landlord@propnest.demo', 'landlord', '01711-000001');
  const tenant = user('Tanvir Hasan', 'tenant@propnest.demo', 'tenant', '01711-000002');
  const tenant2 = user('Nusrat Jahan', 'tenant2@propnest.demo', 'tenant', '01711-000003');
  const tenant3 = user('Rafiq Ahmed', 'tenant3@propnest.demo', 'tenant', '01711-000012');
  const buyer = user('Arif Chowdhury', 'buyer@propnest.demo', 'buyer', '01711-000004');
  const seller = user('Shahana Akter', 'seller@propnest.demo', 'seller', '01711-000005');
  const agent = user('Imran Kabir', 'agent@propnest.demo', 'agent', '01711-000006');
  const developer = user('Greenline Developments (demo)', 'developer@propnest.demo', 'developer', '01711-000007');
  const lawyer = user('Adv. Sabrina Karim', 'lawyer@propnest.demo', 'lawyer', '01711-000008');
  const lawyer2 = user('Adv. Mahmudul Hoque', 'lawyer2@propnest.demo', 'lawyer', '01711-000009');
  const lawyer3 = user('Adv. Rumana Siddiqui', 'lawyer3@propnest.demo', 'lawyer', '01711-000010');

  const prop = (owner, d, status = 'published') => {
    const id = Number(run(`INSERT INTO properties (owner_id, title, purpose, type, area, city, address, price, size_sqft, beds, baths, furnishing, available_from, facilities, description, photos, status, featured, is_sample, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1, datetime('now', ?))`, owner, d.title, d.purpose, d.type, d.area, d.city || 'Dhaka', d.address || null, d.price, d.size || null, d.beds ?? null, d.baths ?? null,
      d.furnishing || 'unfurnished', d.available || null, JSON.stringify(d.facilities || []), d.description, JSON.stringify(d.photos), status, d.featured ? 1 : 0, `-${d.age || 3} days`).lastInsertRowid);
    run('UPDATE properties SET ref = ? WHERE id = ?', `PN-${String(id).padStart(5, '0')}`, id);
    return id;
  };

  // Landlord's rental portfolio
  const pBash = prop(landlord, { title: '3-bedroom apartment in Bashundhara R/A', purpose: 'rent', type: 'Apartment', area: 'Bashundhara R/A', address: 'Block D, Road 8', price: 28000, size: 1450, beds: 3, baths: 3, furnishing: 'semi-furnished',
    facilities: ['Lift', 'Generator backup', 'Gas connection', 'Parking', 'Security guard', 'Balcony'], photos: [PHOTOS.living, PHOTOS.kitchen, PHOTOS.bedroom, PHOTOS.building],
    description: 'A bright 3-bedroom apartment on the fifth floor of a residential building in Block D. The living and dining area opens onto a south-facing balcony, and the kitchen has a piped gas connection.\n\nThe building has a lift, generator backup for common areas and one car parking space included with the flat.', age: 120 }, 'rented');
  const pMirpur = prop(landlord, { title: '2-bedroom flat near Mirpur 10', purpose: 'rent', type: 'Apartment', area: 'Mirpur', address: 'Section 10, Block C', price: 16000, size: 950, beds: 2, baths: 2,
    facilities: ['Gas connection', 'Water reserve', 'Security guard'], photos: [PHOTOS.living3, PHOTOS.room, PHOTOS.kitchen2], description: 'A practical 2-bedroom flat a short walk from the Mirpur 10 roundabout. Two bathrooms, a separate dining space and a covered balcony.', age: 200 }, 'rented');
  const pDhan = prop(landlord, { title: 'Family apartment on Road 9A, Dhanmondi', purpose: 'rent', type: 'Apartment', area: 'Dhanmondi', address: 'Road 9A', price: 35000, size: 1700, beds: 3, baths: 3, furnishing: 'unfurnished',
    facilities: ['Lift', 'Generator backup', 'Parking', 'CCTV', 'Intercom'], photos: [PHOTOS.interior, PHOTOS.bedroom, PHOTOS.building2], description: 'A spacious family apartment with three bedrooms, a drawing room and a separate family living area.', age: 260 }, 'rented');
  const pUttara = prop(landlord, { title: 'Studio apartment in Uttara Sector 7', purpose: 'rent', type: 'Studio', area: 'Uttara', address: 'Sector 7, Road 15', price: 12000, size: 520, beds: 1, baths: 1, furnishing: 'furnished', available: shiftDate(t, 10),
    facilities: ['Lift', 'Generator backup', 'Gas connection', 'Security guard'], photos: [PHOTOS.room2, PHOTOS.kitchen2], description: 'A compact furnished studio suited to a single professional. Includes bed, wardrobe, sofa and a small kitchenette.', featured: true, age: 6 });

  // Marketplace inventory
  const pGulshan = prop(agent, { title: '4-bedroom apartment for sale in Gulshan 2', purpose: 'sale', type: 'Apartment', area: 'Gulshan', address: 'Road 71', price: 42000000, size: 2600, beds: 4, baths: 4, furnishing: 'unfurnished',
    facilities: ['Lift', 'Generator backup', 'Parking', 'Security guard', 'CCTV', 'Gym', 'Rooftop access'], photos: [PHOTOS.living2, PHOTOS.kitchen, PHOTOS.bedroom, PHOTOS.building3], description: 'A 4-bedroom apartment on a mid-level floor with two car parks. The listing agent can arrange a viewing and share the documents the seller has provided.', featured: true, age: 2 });
  prop(agent, { title: 'Office floor in Tejgaon commercial area', purpose: 'rent', type: 'Office', area: 'Tejgaon', price: 180000, size: 3200, baths: 4, facilities: ['Lift', 'Generator backup', 'Parking', 'CCTV'], photos: [PHOTOS.office, PHOTOS.building3], description: 'An open-plan office floor with two washrooms on each side, suitable for a team of 40–50.', age: 9 });
  const pAftab = prop(developer, { title: 'New 3-bedroom units — Aftabnagar (handover next year)', purpose: 'sale', type: 'Apartment', area: 'Aftabnagar', price: 9800000, size: 1350, beds: 3, baths: 3,
    facilities: ['Lift', 'Generator backup', 'Gas connection', 'Parking', 'Prayer room'], photos: [PHOTOS.building2, PHOTOS.living3, PHOTOS.kitchen2], description: 'Three-bedroom units in a 10-storey residential project under construction. Payment schedule and specifications are available from the developer on request.', featured: true, age: 4 });
  const pBaridhara = prop(seller, { title: 'Duplex house with garden in Baridhara DOHS', purpose: 'sale', type: 'Duplex', area: 'Baridhara', price: 65000000, size: 3800, beds: 5, baths: 5, furnishing: 'semi-furnished',
    facilities: ['Parking', 'Security guard', 'Balcony', 'Water reserve'], photos: [PHOTOS.house, PHOTOS.living, PHOTOS.house2], description: 'A two-storey family house with a small front garden and covered parking for two cars.', age: 12 });
  prop(agent, { title: '2-bedroom apartment in Mohammadpur', purpose: 'rent', type: 'Apartment', area: 'Mohammadpur', price: 18500, size: 1000, beds: 2, baths: 2, available: t,
    facilities: ['Lift', 'Gas connection', 'Security guard'], photos: [PHOTOS.living3, PHOTOS.bedroom], description: 'A well-kept 2-bedroom apartment near Tajmahal Road with a lift and gas connection.', age: 1 });
  prop(agent, { title: 'Ground-floor shop on Khilgaon main road', purpose: 'rent', type: 'Shop', area: 'Khilgaon', price: 45000, size: 450, baths: 1, facilities: ['CCTV'], photos: [PHOTOS.building3], description: 'Street-facing retail space with a roller shutter and one washroom.', age: 15 });
  prop(seller, { title: '3-bedroom apartment for sale in Lalmatia', purpose: 'sale', type: 'Apartment', area: 'Lalmatia', price: 14500000, size: 1500, beds: 3, baths: 3, facilities: ['Lift', 'Generator backup', 'Parking'], photos: [PHOTOS.interior, PHOTOS.room], description: 'A third-floor apartment in a 12-year-old building with one car park.', age: 20 });
  // Awaiting admin review
  prop(seller, { title: '5 katha residential plot in Purbachal', purpose: 'sale', type: 'Land', area: 'Badda', price: 38000000, size: 3600, photos: [PHOTOS.house2], description: 'A residential plot. Title documents are with the seller and can be reviewed by a lawyer of the buyer’s choice.', age: 0 }, 'pending');

  // Leases -------------------------------------------------------------------
  const lease = (d) => {
    const id = Number(run(`INSERT INTO leases (property_id, landlord_id, tenant_id, tenant_name, tenant_email, tenant_phone, unit_label, start_date, end_date, monthly_rent, deposit, due_day, notes)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, d.property, landlord, d.tenant ?? null, d.name, d.email ?? null, d.phone ?? null, d.unit ?? null, d.start, d.end, d.rent, d.deposit, d.due ?? 5, d.notes ?? null).lastInsertRowid);
    ensureCharges(one('SELECT * FROM leases WHERE id = ?', id));
    return id;
  };
  const startA = addMonths(cm, -9) + '-01';
  const lA = lease({ property: pBash, tenant, name: 'Tanvir Hasan', email: 'tenant@propnest.demo', phone: '01711-000002', unit: 'Flat 5B', start: startA, end: shiftDate(addMonths(cm, 2) + '-01', -1), rent: 28000, deposit: 56000 });
  const lB = lease({ property: pMirpur, tenant: tenant2, name: 'Nusrat Jahan', email: 'tenant2@propnest.demo', phone: '01711-000003', unit: 'Flat 3A', start: addMonths(cm, -5) + '-01', end: shiftDate(addMonths(cm, 7) + '-01', -1), rent: 16000, deposit: 32000, due: 10 });
  const lC = lease({ property: pDhan, name: 'Kamrul Islam', phone: '01811-000011', unit: '7th floor', start: addMonths(cm, -14) + '-01', end: shiftDate(addMonths(cm, 10) + '-01', -1), rent: 35000, deposit: 70000, notes: 'Tenant prefers bank transfer.' });

  const pay = (leaseId, method, sameMonthDay, opts = {}) => {
    for (const c of chargesFor([leaseId]).sort((a, b) => a.due_date.localeCompare(b.due_date))) {
      if (c.period >= cm && !opts.includeCurrent) continue;
      if (opts.skip?.includes(c.period)) continue;
      const day = Math.min(28, Number(c.due_date.slice(8)) + (sameMonthDay ?? 0));
      const paidOn = `${c.period}-${String(day).padStart(2, '0')}`;
      if (paidOn > t) continue;
      recordPayment({ leaseId, chargeId: c.id, amount: opts.partial?.[c.period] ?? c.amount, paidOn, method, reference: method === 'cash' ? null : `TX${c.id}${leaseId}`, status: 'confirmed', recordedBy: landlord });
    }
  };
  // Lease A: last month unpaid (overdue), current month partly paid
  pay(lA, 'bkash', 1, { skip: [addMonths(cm, -1)] });
  const curA = chargesFor([lA]).find((c) => c.period === cm);
  if (curA && curA.due_date <= t) recordPayment({ leaseId: lA, chargeId: curA.id, amount: 10000, paidOn: t, method: 'bkash', reference: 'TXPART1', status: 'confirmed', recordedBy: landlord });
  // Lease B: paid up; tenant has reported the current month (pending confirmation)
  pay(lB, 'nagad', 0);
  const curB = chargesFor([lB]).find((c) => c.period === cm);
  if (curB) recordPayment({ leaseId: lB, chargeId: curB.id, amount: 16000, paidOn: t, method: 'nagad', reference: 'NG7731942', note: 'Paid from my Nagad account', status: 'pending', recordedBy: tenant2 });
  // Lease C: paid on time each month, by bank transfer
  pay(lC, 'bank_transfer', 0, { includeCurrent: true });

  // Expenses over the last 6 months
  const exp = (pid, category, amount, monthsAgo, day, note) => run('INSERT INTO expenses (landlord_id, property_id, category, amount, spent_on, note) VALUES (?,?,?,?,?,?)', landlord, pid, category, amount, `${addMonths(cm, -monthsAgo)}-${String(day).padStart(2, '0')}`, note);
  for (let m = 5; m >= 0; m--) {
    if (`${addMonths(cm, -m)}-03` <= t) exp(pBash, 'Service charge', 3500, m, 3, 'Monthly building service charge');
    if (`${addMonths(cm, -m)}-03` <= t) exp(pDhan, 'Service charge', 4500, m, 3, 'Monthly building service charge');
    if (`${addMonths(cm, -m)}-01` <= t) exp(null, 'Staff (guard/caretaker)', 6000, m, 1, 'Caretaker salary share');
  }
  exp(pMirpur, 'Repairs & maintenance', 8500, 4, 14, 'Bathroom pipe replacement');
  exp(pBash, 'Holding tax', 12400, 3, 20, 'Half-yearly holding tax');
  exp(pDhan, 'Repairs & maintenance', 22000, 2, 8, 'Repainting before renewal');
  exp(pBash, 'Utilities', 1800, 1, 11, 'Common-area electricity');

  // Maintenance
  const mnt = (leaseId, pid, by, title, desc, priority, status, daysAgo, response) => run(`INSERT INTO maintenance (lease_id, property_id, landlord_id, reported_by, title, description, priority, status, response, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?, datetime('now', ?), datetime('now', ?))`, leaseId, pid, landlord, by, title, desc, priority, status, response ?? null, `-${daysAgo} days`, `-${Math.max(0, daysAgo - 1)} days`);
  mnt(lA, pBash, tenant, 'Kitchen sink leaking', 'Water drips from the pipe under the kitchen sink, worse when the tap is fully open.', 'high', 'open', 2);
  mnt(lB, pMirpur, tenant2, 'Bedroom ceiling fan not working', 'The fan in the second bedroom stopped working. Regulator seems fine.', 'medium', 'in_progress', 6, 'Electrician scheduled for Saturday morning.');
  mnt(lC, pDhan, landlord, 'Repaint stairwell walls', null, 'low', 'resolved', 40, 'Completed.');
  mnt(lA, pBash, tenant, 'Main door lock is stiff', 'The key turns with difficulty.', 'low', 'resolved', 75, 'Lock lubricated and adjusted.');

  // Lawyer profiles
  const lawyerProfile = (uid, d) => run(`INSERT INTO lawyer_profiles (user_id, headline, bio, location, practice_areas, languages, formats, years_practice, enrolment_no, fee_consultation, fee_review, availability, credential_status, reviewed_at, is_sample)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`, uid, d.headline, d.bio, d.location, JSON.stringify(d.areas), JSON.stringify(d.languages), JSON.stringify(d.formats), d.years, d.enrol, d.fee_c, d.fee_r, d.availability, d.status, d.status === 'reviewed' ? shiftDate(t, -30) : null);
  lawyerProfile(lawyer, { headline: 'Advocate, tenancy and rental agreements', location: 'Dhanmondi, Dhaka', areas: ['Rental agreements', 'Tenancy disputes', 'Commercial leases'], languages: ['Bangla', 'English'], formats: ['online', 'in_person'], years: 9, enrol: 'Demo-ENR-1042', fee_c: 2000, fee_r: 3500,
    bio: 'Advises landlords and tenants on drafting and reviewing rental agreements, deposit terms and notice periods, and represents clients in tenancy disputes.', availability: 'Sunday–Thursday, 10:00–17:00', status: 'reviewed' });
  lawyerProfile(lawyer2, { headline: 'Property purchase, title and registration', location: 'Motijheel, Dhaka', areas: ['Property purchase & title', 'Land registration & mutation', 'Developer agreements'], languages: ['Bangla', 'English'], formats: ['in_person', 'online'], years: 14, enrol: 'Demo-ENR-0788', fee_c: 3000, fee_r: 6000,
    bio: 'Works with buyers on title searches, sale deeds, mutation and developer agreements for apartments and land.', availability: 'Saturday–Wednesday, 11:00–18:00', status: 'reviewed' });
  lawyerProfile(lawyer3, { headline: 'Inheritance, partition and family property', location: 'Uttara, Dhaka', areas: ['Inheritance & partition', 'Land registration & mutation'], languages: ['Bangla'], formats: ['online'], years: 5, enrol: 'Demo-ENR-2210', fee_c: 1500, fee_r: 2500,
    bio: 'Assists families with succession certificates, partition of inherited property and related mutation.', availability: 'Weekday evenings, online', status: 'submitted' });
  run("INSERT INTO documents (owner_id, scope, scope_id, filename, stored_name, mime, size) VALUES (?, 'credential', ?, 'enrolment-certificate (sample).pdf', 'missing-sample.pdf', 'application/pdf', 0)", lawyer3, lawyer3);

  // Bookings
  run(`INSERT INTO bookings (lawyer_id, client_id, kind, format, topic, details, fee, status, created_at) VALUES (?,?,?,?,?,?,?,?, datetime('now','-1 day'))`,
    lawyer, tenant, 'document_review', 'online', 'Review of lease renewal terms', 'My lease ends in two months and the landlord has proposed new terms. I would like a review of the renewal clause and the deposit terms.', 3500, 'requested');
  run(`INSERT INTO bookings (lawyer_id, client_id, kind, format, preferred_date, preferred_time, topic, details, fee, status, lawyer_note, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?, datetime('now','-4 days'))`,
    lawyer2, buyer, 'consultation', 'in_person', shiftDate(t, 3), '15:00', 'Checking title before buying a Gulshan apartment', 'Seller has shared the sale deed and mutation papers.', 3000, 'scheduled', 'Please bring copies of all documents the seller has shared.');
  run("UPDATE bookings SET property_id = ? WHERE client_id = ? AND lawyer_id = ?", pGulshan, buyer, lawyer2);
  run(`INSERT INTO bookings (lawyer_id, client_id, kind, format, preferred_date, preferred_time, topic, fee, status, created_at) VALUES (?,?,?,?,?,?,?,?,?, datetime('now','-20 days'))`,
    lawyer, landlord, 'consultation', 'online', shiftDate(t, -15), '11:00', 'Standard rental agreement template', 2000, 'completed');

  // Conversations, viewings, offers and a sale in progress ------------------------
  const thread = (pid, from, to, msgs, status) => {
    const id = Number(run(`INSERT INTO inquiries (property_id, from_user_id, to_user_id, message, phone, status, created_at, updated_at) VALUES (?,?,?,?,?,?, datetime('now', ?), datetime('now', ?))`,
      pid, from, to, msgs[0][1], null, status, `-${msgs[0][0]} hours`, `-${msgs[msgs.length - 1][0]} hours`).lastInsertRowid);
    msgs.forEach(([hoursAgo, body, sender]) => run(`INSERT INTO messages (inquiry_id, sender_id, body, created_at) VALUES (?,?,?, datetime('now', ?))`, id, sender ?? from, body, `-${hoursAgo} hours`));
    return id;
  };
  // Buyer <-> agent on the Gulshan apartment: messages, a visit, an offer, a counter-offer, then a sale in progress
  thread(pGulshan, buyer, agent, [
    [200, 'Is the price negotiable, and can I view the apartment this weekend?'],
    [196, 'Yes, Saturday after 4 pm works. The seller is open to reasonable offers.', agent],
    [150, 'Thanks for the visit. I will send an offer today.'],
    [60, 'The seller accepted. I have opened the sale on PropNest so we can track each step.', agent],
  ], 'replied');
  run(`INSERT INTO viewings (property_id, requester_id, owner_id, view_date, view_time, note, status, created_at) VALUES (?,?,?,?,?,?, 'completed', datetime('now','-8 days'))`,
    pGulshan, buyer, agent, shiftDate(t, -6), '16:30', 'I will come with my wife.');
  const offerG = Number(run(`INSERT INTO offers (property_id, buyer_id, owner_id, kind, amount, counter_amount, message, status, response_note, created_at, updated_at)
    VALUES (?,?,?,'purchase',?,?,?,'accepted',?, datetime('now','-6 days'), datetime('now','-3 days'))`, pGulshan, buyer, agent, 40000000, 41000000,
    'Offer subject to a satisfactory title check by my lawyer.', 'The seller can accept ৳4.10 crore.').lastInsertRowid);
  const dealG = Number(run(`INSERT INTO deals (property_id, offer_id, seller_id, buyer_id, price, steps, created_at, updated_at) VALUES (?,?,?,?,?,?, datetime('now','-3 days'), datetime('now','-1 days'))`,
    pGulshan, offerG, agent, buyer, 41000000, JSON.stringify({ deposit: { at: shiftDate(t, -2) + ' 12:10', by: agent, by_name: 'Imran Kabir' } })).lastInsertRowid);
  const ev = (actor, text, hoursAgo) => run(`INSERT INTO deal_events (deal_id, actor_id, text, created_at) VALUES (?,?,?, datetime('now', ?))`, dealG, actor, text, `-${hoursAgo} hours`);
  ev(buyer, 'Offer accepted at ৳4,10,00,000. Sale opened.', 72);
  ev(agent, 'Completed: Booking money (earnest deposit) received', 48);
  ev(buyer, 'Requested a consultation from Adv. Mahmudul Hoque.', 30);

  // Seller's duplex: a viewing request waiting for the seller
  run(`INSERT INTO viewings (property_id, requester_id, owner_id, view_date, view_time, note, created_at) VALUES (?,?,?,?,?,?, datetime('now','-5 hours'))`,
    pBaridhara, buyer, seller, shiftDate(t, 2), '11:00', 'Interested for my parents. Is the garden shared with neighbours?');
  // Developer project: an offer waiting for a response
  run(`INSERT INTO offers (property_id, buyer_id, owner_id, kind, amount, message, created_at, updated_at) VALUES (?,?,?,'purchase',?,?, datetime('now','-1 day'), datetime('now','-1 day'))`,
    pAftab, buyer, developer, 9300000, 'Can pay 30% at booking and the rest in instalments until handover.');
  // A tenant without a lease has applied for the landlord's studio (accepting it creates the lease)
  thread(pUttara, tenant3, landlord, [[30, 'Is the studio available for a 1-year lease? I work nearby in Sector 7.'], [26, 'Yes. Please send an application through PropNest and I will review it.', landlord]], 'replied');
  run(`INSERT INTO offers (property_id, buyer_id, owner_id, kind, amount, message, move_in, lease_months, created_at, updated_at) VALUES (?,?,?,'rental',?,?,?,?, datetime('now','-20 hours'), datetime('now','-20 hours'))`,
    pUttara, tenant3, landlord, 12000, 'Single professional, non-smoker. Can pay two months deposit.', shiftDate(t, 10), 12);
  thread(pUttara, buyer, landlord, [[50, 'Is the studio available for a 1-year lease from next month?']], 'open');
  run('INSERT INTO saved (user_id, property_id) VALUES (?,?), (?,?), (?,?)', buyer, pGulshan, buyer, pUttara, buyer, pBaridhara);

  // Plans, complaints
  run(`INSERT INTO subscriptions (user_id, plan, kind, amount, period_start, period_end, status) VALUES (?, 'agent_package', 'package', 1999, ?, ?, 'active')`, agent, shiftDate(t, -10), shiftDate(t, 20));
  run(`INSERT INTO subscriptions (user_id, plan, kind, amount, period_start, status) VALUES (?, 'landlord_pro', 'subscription', 499, ?, 'pending_payment')`, landlord, t);
  run(`INSERT INTO complaints (user_id, subject, body, related) VALUES (?,?,?,?)`, buyer, 'Listing photos do not match the flat', 'The photos on a Mohammadpur listing look different from the flat I visited.', 'Mohammadpur 2-bedroom listing');

  run("INSERT INTO audit_log (actor_id, action, target, detail) VALUES (?, 'system.seed', 'database', 'Demo data created')", admin);
  runReminders();
  console.log(`Seeded demo data. Password for all demo accounts: ${PASSWORD}`);
}

if (process.argv[1]?.endsWith('seed.js') || process.argv.includes('--seed')) {
  if (process.argv.includes('--reset')) {
    db.exec('PRAGMA foreign_keys = OFF');
    for (const tname of ['deal_events', 'deals', 'offers', 'viewings', 'messages', 'audit_log', 'complaints', 'subscriptions', 'documents', 'bookings', 'lawyer_profiles', 'notifications', 'maintenance', 'expenses', 'payments', 'rent_charges', 'leases', 'inquiries', 'saved', 'properties', 'sessions', 'users']) db.exec(`DELETE FROM ${tname}`);
    db.exec('PRAGMA foreign_keys = ON');
  }
  if (one('SELECT id FROM users LIMIT 1')) console.log('Database already has data. Run `npm run seed` to reset it.');
  else seed();
}

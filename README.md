# PropNest

A property marketplace, rental-management workspace and legal-services platform for Bangladesh, built to the design spec in `PropNest_Website_Appearance_Description.md`.

## Run it on your computer

1. Install **Node.js 22.13 or newer** (the current LTS from [nodejs.org](https://nodejs.org) works).
2. Download this project: **Code → Download ZIP** on GitHub and unzip it, or
   ```bash
   git clone https://github.com/nadim-srabon/PropNest.git
   cd PropNest
   ```
3. Start it — no `npm install` needed:
   ```bash
   npm start
   ```
4. Open **http://localhost:3000**.

The database (`data/propnest.db`) is created and filled with demo data on first start. Other commands:

```bash
npm run seed         # wipe the database and reload demo data
npm run dev          # restart automatically when files change
PORT=4000 npm start  # use another port (PowerShell: $env:PORT=4000; npm start)
```

## Host it for free

**Render (recommended).** This repo includes a `render.yaml` blueprint.

1. Sign in at [render.com](https://render.com) with GitHub.
2. Choose **New + → Blueprint** and select this repository.
3. Click **Apply**. The site will be live at `https://propnest-xxxx.onrender.com` after a few minutes.

The free plan sleeps after about 15 minutes without visits, so the first visit after that takes about a minute. Its disk is temporary: the database and uploads reset to the demo data on each restart. That suits a demo. For permanent data, use a paid plan with a persistent disk mounted at `/opt/render/project/src/data`.

**Other hosts.** The included `Dockerfile` works on any host that runs containers (Railway, Fly.io, Koyeb and others). The app listens on the `PORT` environment variable.

### Demo accounts

All accounts use the password **`propnest123`**. The login page has one-click buttons for them.

| Email | Role | Good to try |
|---|---|---|
| landlord@propnest.demo | Landlord | Overview, rent ledger, lease 1 (overdue rent), finances |
| tenant@propnest.demo | Tenant | Overdue rent, report a payment, repairs |
| tenant2@propnest.demo | Tenant | A payment waiting for landlord confirmation |
| tenant3@propnest.demo | Tenant (no lease yet) | A rental application waiting for the landlord |
| buyer@propnest.demo | Buyer | Messages, viewings, offers, a purchase in progress (Gulshan) |
| seller@propnest.demo | Seller | A viewing request; Lalmatia flat untouched for a live demo |
| agent@propnest.demo | Agent | The Gulshan sale in progress with the buyer, leads |
| developer@propnest.demo | Developer | An offer on the Aftabnagar project waiting for a response |
| lawyer@propnest.demo | Lawyer | Incoming requests, profile and credentials |
| admin@propnest.demo | Admin | Listing review, credential review, plans, complaints, audit log |

### Demo: a complete sale, step by step

Use two browser windows (or one normal and one private window) so both people stay logged in.

1. **Buyer** (`buyer@`): open *Buy*, then the **3-bedroom apartment for sale in Lalmatia**. Click **Send message**.
2. **Seller** (`seller@`): the message shows on the Overview. Open it from **Messages** and reply.
3. **Buyer**: on the listing, click **Book a viewing**. **Seller**: go to **Viewings**, then **Confirm**. After the visit, click **Mark visited**.
4. **Buyer**: on the listing, click **Make an offer**, for example ৳1,38,00,000.
5. **Seller**: go to **Offers**, then **Counter**, for example ৳1,42,00,000. (Or click **Accept**.)
6. **Buyer**: the counter-offer is flagged on the Overview. In **My offers**, click **Accept**. A **sale page** opens for both people. The listing now shows *Under offer*.
7. Both people tick their steps on the sale page:
   - seller: booking money;
   - buyer: title check;
   - either: sale agreement;
   - seller: full payment;
   - either: deed registration.

   Either person can also:
   - upload documents (only the two of them can see these);
   - add notes;
   - request a title check from a lawyer. The request is linked to the property.
8. **Seller**: click **Confirm sale completed**. The property is marked **Sold**, the buyer gets a record in **Purchases**, other open offers are closed, and both people are notified.
9. **Admin** (`admin@`): **Sales**, **Offers** and **Activity log** show the whole sale.

**Through an agent.** The Gulshan apartment is listed by the agent (`agent@`). It already has a sale in progress with the buyer, so you can see the same flow at the halfway point.

**Renting.** Log in as `landlord@` and open **Applications & offers**. Accept Rafiq Ahmed's application for the Uttara studio. PropNest creates the lease and rent schedule, and the studio is marked rented. `tenant3@` then sees the home and the rent due. Any tenant can apply from a rental listing with **Apply to rent**.

## What's in it

**Role-based access.** Eight account types, each with its own workspace and navigation. Every API endpoint checks the role server-side and checks who owns the record. A tenant sees only their own leases, and documents are visible only to the people on that lease or booking.

**Rent tracking**
- A lease (tenant, unit, dates, rent, deposit, due day) creates a **monthly rent charge** from the start month. More charges are added each month automatically.
- Each charge is shown as *Upcoming → Due soon → Paid / Part paid / Overdue / Waived*.
- Landlords record payments (cash, bKash, Nagad, Rocket, bank transfer or cheque). A payment can go to one month, or be split across the oldest unpaid months.
- Tenants report payments with a transaction ID. These show as *Awaiting confirmation* until the landlord confirms or rejects them.
- **Automated reminders** run at startup and every hour:
  - the tenant is reminded 3 days before rent is due;
  - both sides are notified when rent is overdue (on day 1 and again on day 7);
  - both sides are notified when a lease ends within 30 days.
- Leases can be renewed (with a new rent), ended or terminated.
- Also included: maintenance requests, expenses, income and expense reports, and lease documents.

**Marketplace.** Search with filters, property detail pages, saved properties, and a six-step listing flow (with photo upload) that goes to admin review before publishing.

**Buying and renting.** Every step is stored in the database:
- **messages** between the interested person and the owner or agent;
- **viewing requests**: the owner can confirm, move, decline or mark them visited;
- **offers** (buyers) and **rental applications** (tenants): the owner can accept, counter or decline.

When an offer is accepted, a **sale** opens. It has a checklist (booking money, title check, agreement, payment, registration, handover, mutation), shared documents, notes and a timeline. When the seller confirms completion, the property is marked sold. When a rental application is accepted, the lease and rent schedule are created automatically.

**Legal services.** Lawyer directory, credential submission and review, consultation and document-review booking, and document sharing limited to the client and that lawyer.

**Admin.** Listing review, lawyer credential review, bookings, plans and fees (activated once marked paid), complaints, user suspension, and an audit log.

## AI features (optional)

Description drafting and the finance summary use Claude when the SDK is installed and credentials are available:

```bash
npm install                  # installs the optional @anthropic-ai/sdk
ant auth login               # or set ANTHROPIC_API_KEY
```

Without these, both features fall back to a template and say so in the interface. Set `PROPNEST_AI=off` to always use the template.

## Structure

```
server/   server.js (HTTP + API + auth), db.js (schema), rent.js (charges, allocation, reminders),
          ai.js, auth.js, seed.js
public/   index.html, css/app.css (design tokens & components), js/ (core, public site, workspaces, charts)
data/     SQLite database and uploads (created at runtime)
```

## Notes and limits

- Sample listings use hot-linked Unsplash photos. If they fail to load, a placeholder is shown instead. They are marked "Sample" and are not real inventory.
- PropNest records payments but does not move money. Plan payments are marked paid by an admin.
- Set `PROPNEST_TODAY=YYYY-MM-DD` to simulate a different date when testing rent states.

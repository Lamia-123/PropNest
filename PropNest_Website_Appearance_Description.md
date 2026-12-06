# PropNest — Website Appearance & UI Direction
## Design specification for the AI website-building agent

> **Purpose:** This document defines the visual identity, information architecture, page composition, interaction design, and quality bar for the PropNest website. Follow it as the design source of truth.
>
> **Project:** PropNest — an AI-integrated real-estate marketplace, property-management workspace, and legal-services platform for Bangladesh.
>
> **Important:** Functional requirements and backend behavior are defined elsewhere. This document focuses on how the product should look, feel, communicate, and respond visually. Do not invent product capabilities, statistics, trust claims, or data simply to fill the interface.

---

# 1. The design ambition

Build PropNest as a credible, premium property platform with the visual confidence of a serious real-estate company and the clarity of a well-designed professional software product.

It must not look like a generic AI-generated SaaS landing page. Avoid the familiar formula of a gradient hero, centered headline, three feature cards, floating blobs, and repeated rounded rectangles.

The experience should feel:

- **Editorial:** strong hierarchy, considered typography, deliberate spacing, clear content sections.
- **Architectural:** property photography, floor plans, location context, materials, grids, and precise alignment.
- **Professional:** restrained color, credible information, consistent data presentation, clear status labels.
- **Useful:** interfaces organized around real user tasks rather than decorative feature showcases.
- **Distinctive:** a recognizable visual language that remains consistent across the marketplace, management workspace, and legal services.
- **Human:** welcoming and easy to understand without becoming playful, childish, or overly casual.

The site should feel like a product that could be used by landlords, tenants, property buyers, agents, developers, and legal professionals in Bangladesh.

## 1.1 Reference direction: the PKI project

Use the user's `pki_secure_communication` website as a reference for **information quality and professional presentation**, not as a layout to copy.

The repository describes a monochrome visual system, self-hosted Inter and Plus Jakarta Sans typography, a live security-status bar, report-ID lookup, patient console with signature status, evidence gallery, PKI/SOC information, a tamper lab, and a detailed operator console. Its strength is that it presents real system information in purposeful, structured interfaces rather than relying on generic promotional sections.

Translate those strengths to PropNest:

| Reference quality | PropNest interpretation |
|---|---|
| Monochrome, disciplined appearance | Restrained architectural palette with warm neutrals and one strong accent |
| Live security status bar | Clear, contextual property, payment, lease, booking, and verification statuses |
| Report-ID lookup | Property search, listing reference, or document request lookup where supported |
| Patient console | Role-specific landlord, tenant, agent, buyer, and lawyer workspaces |
| PKI/SOC page | Trust & verification information explaining what PropNest checks and what it does not guarantee |
| Evidence gallery | Carefully curated property imagery, documents, and listing information |
| Tamper lab | Interactive product demonstrations only where they accurately represent implemented capabilities |
| Detailed IT console | Information-dense but readable administrative workspace |

Do not copy the PKI site's exact colors, page structure, or healthcare/security terminology. PropNest needs its own real-estate identity.

---

# 2. Brand identity and art direction

## 2.1 Brand personality

**Brand attributes:** grounded, informed, dependable, modern, locally aware, quietly premium.

PropNest should not look luxurious in a way that excludes ordinary renters or first-time buyers. It should feel trustworthy and well-organized, with a premium editorial finish.

**Visual metaphor:** a well-designed architecture and property journal combined with a practical property operations desk.

## 2.2 Recommended visual concept: “Urban Editorial”

Use an editorial real-estate aesthetic:

- Warm paper-like page backgrounds.
- Deep ink typography.
- Forest/architectural green for important actions and selected states.
- Muted stone and warm grey for secondary surfaces.
- Restrained clay or brass accents for small highlights.
- Large, well-cropped property photographs.
- Fine rules, structured grids, and clean section boundaries.
- A combination of editorial display typography and highly legible interface typography.

Avoid making the entire site dark. The main public experience should be light, calm, and image-led. Management interfaces can use a slightly denser, more neutral workspace treatment.

## 2.3 Color system

Use these as the initial design tokens. Keep the palette restrained; color should communicate hierarchy and state, not decorate every component.

| Token | Hex | Use |
|---|---|---|
| `ink-950` | `#17211D` | Main text, dark navigation, strong headings |
| `ink-800` | `#293630` | Secondary dark surfaces and headings |
| `forest-800` | `#244C3B` | Primary brand action, selected navigation |
| `forest-700` | `#32634D` | Hover and active brand states |
| `forest-100` | `#E8EFE9` | Selected filters, subtle success-tinted surfaces |
| `paper-50` | `#FAF9F6` | Main page background |
| `paper-100` | `#F2F0EA` | Alternate sections and subtle panels |
| `stone-200` | `#E3E1D9` | Borders and dividers |
| `stone-500` | `#85877F` | Secondary labels and muted metadata |
| `clay-700` | `#98664D` | Occasional editorial accent, not primary actions |
| `white` | `#FFFFFF` | Cards, forms, and image overlays |
| `success` | `#2F7652` | Confirmed/paid/completed states |
| `warning` | `#A66B24` | Pending/attention states |
| `danger` | `#B4473D` | Overdue/rejected/destructive states |
| `info` | `#426B86` | Informational states |

### Color rules

- No full-page gradients.
- No purple-to-blue gradient hero.
- No neon colors.
- Do not use green for every heading, icon, border, and background.
- Use the forest accent primarily for meaningful actions, active navigation, and selected states.
- Status colors must always be accompanied by text or an icon; never communicate status through color alone.
- Keep text contrast high and verify accessibility.
- Use borders and tonal differences instead of shadows to separate most sections.

## 2.4 Typography

Use a deliberate two-font system:

- **Display / editorial headings:** `Plus Jakarta Sans` or a similarly distinctive, well-rendered sans-serif.
- **Interface / body / data:** `Inter`.

If local font files are available, prefer self-hosted fonts. Otherwise use a reliable font-loading strategy with sensible system fallbacks.

Typography rules:

- Large headings should be confident, not oversized for its own sake.
- Use sentence case. Avoid excessive all-caps headings.
- Use compact uppercase eyebrow labels only for small section identifiers.
- Body copy should be comfortably readable.
- Metadata should be smaller but not faint.
- Numeric information such as rent, price, area, dates, and payment amounts should use tabular numerals where possible.
- Keep line lengths controlled. Do not stretch paragraphs across the full desktop viewport.

Suggested scale (adjust responsively):

| Role | Desktop size | Weight |
|---|---:|---:|
| Hero display | 56–68 px | 600–700 |
| Page title | 38–48 px | 600–700 |
| Section heading | 28–34 px | 600 |
| Card / panel heading | 18–22 px | 600 |
| Body | 15–17 px | 400–450 |
| Supporting text | 13–14 px | 400 |
| Eyebrow / metadata | 11–12 px | 600 |

Do not make every section heading the same size. Establish a real hierarchy.

## 2.5 Shape, borders, and elevation

- Prefer square-ish geometry with modest corner radii.
- Buttons: 8–10 px radius.
- Inputs: 8 px radius.
- Standard content panels: 10–14 px radius.
- Property imagery: 8–12 px radius, or edge-to-edge within a listing composition.
- Avoid pill-shaped containers everywhere.
- Avoid giant rounded cards nested inside other giant rounded cards.
- Use 1 px borders in `stone-200` for most separation.
- Use shadows sparingly: menus, popovers, dialogs, and floating controls only.
- Avoid glassmorphism as a default surface treatment.

---

# 3. Layout system

## 3.1 Grid and spacing

Use a consistent spacing scale based on 4 px:

`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96`

Desktop:

- Maximum content width: approximately 1280–1360 px.
- Center the main content with generous side margins.
- Use a 12-column grid for editorial and marketplace layouts.
- Keep gutters consistent, approximately 24 px on wide screens.
- Use full-width image bands selectively, not for every section.

Tablet:

- Reduce outer margins.
- Use 8-column or 2-column compositions.
- Preserve readable spacing and avoid squeezing desktop cards into tiny widths.

Mobile:

- Single-column content by default.
- 16–20 px page gutters.
- Sticky controls only when they help the current task.
- Filters should open in a drawer or full-screen sheet.
- Avoid horizontal overflow and tiny tap targets.

## 3.2 Page rhythm

A page should not be a stack of identical cards. Alternate between meaningful composition types:

- Wide editorial hero.
- Split text-and-image section.
- Dense filter and results workspace.
- Image-led property grid.
- Data table or timeline.
- Full-width information band.
- Compact trust/verification panel.
- Testimonial or proof section only when real content exists.
- Clear footer with structured navigation.

Use whitespace to separate ideas. Do not fill every empty area with a decorative card.

## 3.3 Navigation

Public website navigation should be calm and compact.

Suggested desktop header:

- Left: PropNest wordmark.
- Center/right: Buy, Rent, Find a Lawyer, Property Management, How It Works.
- Right: Log in and a visually clear primary action such as “List a property”.
- Header may become sticky after scrolling, with a subtle border or background change.

Do not place every possible feature in the top navigation. Use a clear hierarchy and a considered “More” menu if necessary.

For signed-in workspaces, switch to a product navigation model:

- Persistent left sidebar on desktop.
- Main content area with page title and contextual actions.
- Top utility row for search, notifications, profile, and role context.
- On mobile, use a compact header and navigation drawer/bottom navigation as appropriate.

The public marketing navigation and the signed-in workspace navigation should not look identical.

---

# 4. Imagery and visual assets

Photography is one of the most important parts of a real-estate platform. Use it deliberately.

## 4.1 Property imagery

Use authentic-looking architectural and residential photography:

- Apartments and family homes in Bangladesh.
- Realistic Dhaka urban settings where appropriate.
- Natural daylight, realistic materials, believable room proportions.
- Exterior, living room, bedroom, kitchen, bathroom, balcony, and building details.
- A range of property sizes and price levels.
- Avoid images that look like impossible luxury mansions if the listing is meant to represent an ordinary local rental.

Do not use generic abstract 3D blobs, random AI illustrations, or unrelated city skylines as substitutes for property imagery.

If actual listing images are not available during development:

- Use clearly temporary, high-quality stock placeholders.
- Keep the image aspect ratio and crop realistic.
- Do not imply placeholder properties are real inventory.
- Do not invent owner names, exact addresses, prices, ratings, or availability.
- Make it easy to replace placeholder assets with real listing photos.

## 4.2 Image treatment

- Main listing image: wide landscape, approximately 4:3 or 16:10 depending on composition.
- Listing thumbnails: consistent aspect ratio.
- Property detail gallery: one large image with smaller supporting images, not five equal tiny boxes.
- Use subtle image hover zoom only on interactive images.
- Use dark overlays only when text must sit on the image.
- Never put long paragraphs over photographs.

## 4.3 Supporting visuals

Use diagrams and illustrations only when they explain something:

- A simple lease timeline.
- A property inquiry process.
- A lawyer appointment process.
- A clear explanation of platform verification.
- A rental income/expense visualization.

Keep diagrams restrained and functional. No decorative illustrations just to fill space.

---

# 5. Public website: page-by-page appearance

## 5.1 Homepage

### Goal

Communicate what PropNest does quickly, then lead visitors into property discovery, listing a property, or finding legal help.

### Hero composition

Do not use a centered gradient hero.

Use an editorial split composition:

- Main content aligned to the left.
- A concise eyebrow such as `PROPERTY, MANAGEMENT & LEGAL SERVICES`.
- A strong headline, for example: **“A better way to move, manage, and make property decisions.”**
- A short supporting paragraph explaining the connected marketplace, rental management, and legal support.
- Primary action: `Explore properties`.
- Secondary action: `List your property`.
- On the right, use a large, high-quality property photograph or a carefully composed architectural image.
- Integrate a compact search panel into the hero's lower edge or directly beneath the hero. It should look like a real search tool, not a floating generic SaaS card.

The hero should feel like a real-estate editorial cover, not a software template.

### Homepage sections

1. **Property discovery**
   - Show a search interface with location, purpose (Rent/Buy), property type, and budget.
   - Make the search interface the most obvious next action.
   - Show a small number of curated listing examples only if real or explicitly sample data is available.

2. **Explore by purpose**
   - Rent a home.
   - Buy a property.
   - List a property.
   - Find professional legal support.
   - Use different compositions or image crops; do not create four identical icon cards.

3. **Featured properties**
   - A clear editorial section title and a “View all properties” link.
   - Use image-led listing cards with price, location, type, area, beds/baths where available.
   - Listing cards should feel like real property catalogue entries.

4. **One platform, connected workflows**
   - Explain the three product areas: discover, manage, and get legal support.
   - Use a horizontal process, layered editorial sections, or a split layout.
   - Avoid generic “feature card” repetition.

5. **For property owners and landlords**
   - Show the value of tenant records, lease tracking, rent status, reminders, maintenance, and financial visibility.
   - Use a cropped, realistic preview of a management workspace if the dashboard exists.

6. **Legal support**
   - Introduce lawyer discovery, credential review, consultation booking, and document review.
   - Use professional imagery or a profile preview.
   - Include a clear statement that legal advice is provided by the engaged legal professional.

7. **AI assistance**
   - Present AI as practical assistance for drafting property descriptions and summarizing recorded rental income/expenses.
   - Use a small, believable interface preview.
   - Do not describe AI as a lawyer, property authenticator, valuation authority, or decision-maker.

8. **Trust and transparency**
   - Explain what lawyer credential review means.
   - Explain that a platform verification label does not guarantee property authenticity.
   - Explain fees and service scope clearly.
   - Do not use fake trust badges, fake partner logos, or invented user counts.

9. **Footer**
   - Structured columns for Marketplace, Property Management, Legal Services, Company, Help, and Policies.
   - Include contact and social links only when actual destinations exist.

### Homepage quality bar

The homepage should have a distinctive first screen, but it must also reward scrolling with real information. Do not make it a one-screen marketing page with generic feature cards.

## 5.2 Property search / listing results

This is a core product page. It should look like a serious property search tool.

### Layout

Desktop:

- Page title and result count at the top.
- Search controls in a horizontal row or compact search bar.
- Filters in a left sidebar or a well-organized expandable filter panel.
- Results in a 2-column grid or a list/grid toggle.
- Optional map view only if map functionality and useful location data exist.

### Filters

Use clear grouped filters:

- Location.
- Rent / Buy.
- Property type.
- Budget range.
- Bedrooms.
- Bathrooms.
- Size / area.
- Furnishing.
- Availability.
- Relevant facilities.

Do not expose every filter as a separate colorful chip. Use a well-designed filter panel with clear selected states and a reset action.

### Listing cards

Each card should prioritize:

1. Property photograph.
2. Price (prominent).
3. Rent or sale status.
4. Location.
5. Short property title.
6. Key facts: bedrooms, bathrooms, area, property type.
7. Availability or listing status where supported.
8. Save/favorite action.

Use consistent image proportions and aligned metadata. Cards should not become tall collections of random badges.

Hover behavior:

- Slight image zoom or subtle border change.
- Save action becomes more visible.
- Entire card is clickable, with clear keyboard focus.
- Do not animate the card with a large lift or bounce.

### Empty and loading states

- Use a clear, helpful empty state with a way to change filters.
- Use skeletons that match the real listing layout.
- Never use a generic spinner as the only feedback for a long wait.

## 5.3 Property detail page

This page should feel like a professional property dossier.

### Top section

- Breadcrumb navigation.
- Property title.
- Location.
- Listing reference if available.
- Price shown prominently.
- Rent/Sale and availability status.
- Save/share actions.

### Photo gallery

- One large lead image.
- A small supporting image column or grid.
- A clear “View all photos” action.
- Consistent image treatment.
- Mobile: swipeable gallery with visible position indicator.

### Main content layout

Use a wide content column and a narrower inquiry panel on desktop.

Main column:

- Overview.
- Key facts.
- Description.
- Facilities and amenities.
- Location context.
- Property details.
- Additional photos.
- Important listing information.

Side panel:

- Price.
- Owner/agent contact or inquiry action.
- Availability information.
- Clear next step.
- Do not invent response times, guarantees, or verification claims.

### Trust and safety presentation

Place a concise, expandable information panel near relevant listing details:

- Explain what information is supplied by the listing owner/agent.
- Explain any checks actually performed by the platform.
- Clearly state that a platform listing or profile status does not by itself guarantee legal ownership, title, or property authenticity.
- Provide a route to seek legal review where appropriate.

Avoid an oversized “100% verified” badge.

## 5.4 List a property

The property listing flow should feel like a guided professional form, not a giant form dumped onto one page.

Appearance:

- Clear progress indicator.
- One logical group of questions per step.
- Helpful examples and short field descriptions.
- Large photo upload area with preview thumbnails.
- Clear required/optional labels.
- Summary/review step before submission.
- Save-and-continue-later visual affordance only if the function exists.

Suggested visual stages:

1. Listing purpose and property type.
2. Location and address details.
3. Price and availability.
4. Property features and facilities.
5. Description and photos.
6. Preview and submit.

Use a persistent progress summary on desktop only if it does not crowd the form.

## 5.5 Lawyer directory

The lawyer directory should look professional and trustworthy, not like a generic social network.

### Directory layout

- Clear page heading: property-related legal support.
- Search by location, practice area, and consultation format where supported.
- Filters for area of practice, availability, location, and consultation options.
- Lawyer results with strong information hierarchy.

### Lawyer profile cards

Show only supported information:

- Professional name.
- Profile photograph if supplied.
- Areas of practice.
- Professional background.
- Consultation options.
- Availability.
- Platform credential-review status.
- Profile details action.

Verification presentation must be precise:

- Use a status such as `Credentials reviewed` only when the review has actually been completed.
- Provide an explanation of what the platform reviewed.
- Do not imply that PropNest guarantees the quality of legal advice or the outcome of a case.

### Lawyer detail page

Use a professional profile layout:

- Profile identity and review status.
- Professional background.
- Practice areas.
- Consultation options and availability.
- Appointment request panel.
- Document review service information.
- Clear service scope and fee information where available.

## 5.6 Legal consultation and document review

The booking interface should communicate clarity and confidentiality.

- Present appointment type, date, time, and consultation format in a clean sequence.
- Show a clear booking summary before confirmation.
- Use neutral, calm visual language.
- Explain document access and sharing permissions near the upload/share action.
- Use a secure-document visual treatment: file name, type, upload state, access scope, and review status.
- Do not expose sensitive document contents in public pages or generic dashboard previews.
- Use explicit states: Draft, Submitted, Awaiting response, Scheduled, Completed, Cancelled, or other states actually supported by the system.

Do not use padlock icons as decoration everywhere. Show privacy information where users need to make a decision.

---

# 6. Signed-in workspace design

The signed-in product should feel like a real operational application. It should be more information-dense than the public site while remaining calm and readable.

## 6.1 Shared workspace shell

Desktop:

- Fixed or sticky left sidebar, approximately 240–260 px.
- Main content area with generous padding.
- Top utility bar for global search, notifications, and account menu.
- Page title with contextual actions.
- Optional breadcrumb for deeper pages.

Sidebar:

- PropNest mark.
- Current user/role context.
- Role-specific navigation.
- Clearly highlighted active item.
- Help/support and profile/settings near the bottom.

Avoid a sidebar full of colorful icon tiles. Use one consistent icon family, restrained icon sizes, and clear text labels.

## 6.2 Dashboard design principles

Do not start every dashboard with four identical KPI cards.

Instead:

- Put the most urgent or useful information first.
- Use one or two key summary metrics where they matter.
- Follow with a table, timeline, activity feed, or task list.
- Use charts only when they help users understand trends.
- Include clear date ranges and units.
- Give every chart a title, labels, and a short interpretation if useful.
- Avoid fake metrics and fabricated chart data in the real product.

## 6.3 Landlord workspace

Suggested visual hierarchy:

1. Page heading and date/context.
2. Important attention panel: overdue rent, upcoming lease events, or open maintenance requests, only when applicable.
3. Rental portfolio overview.
4. Tenant and lease table.
5. Rent collection/status timeline.
6. Maintenance request list.
7. Income and expense reporting.

### Landlord components

- Property portfolio rows with thumbnail, location, occupancy/availability, and actions.
- Tenant table with tenant, property, lease period, and rent status.
- Rent status badges with text.
- Upcoming reminder timeline.
- Maintenance requests with priority, date, property, and status.
- Financial chart with readable axes and selected date range.

Make the workspace useful at a glance. Do not decorate every row with a card.

## 6.4 Tenant workspace

Suggested areas:

- Current rental summary.
- Lease information and important dates.
- Rent status and payment history.
- Upcoming rent reminder.
- Maintenance request submission and tracking.
- Shared documents, with access clearly scoped.
- Contact/inquiry history.

A tenant should immediately understand: where they live, what is due, what is upcoming, and what needs attention.

## 6.5 Buyer / seller workspace

Depending on the supported implementation:

- Saved properties.
- Recent inquiries.
- Viewing/appointment requests.
- Listing management for sellers.
- Inquiry status and communication history.
- Relevant document or legal-service requests.

Do not create empty dashboard sections for features that have not been implemented.

## 6.6 Agent / developer workspace

- Listing portfolio.
- Listing status and performance information where available.
- Inquiries and lead management.
- Property creation/editing.
- Featured listing or package information.
- Team/agency identity only if supported.

Keep tables and filters efficient. This is a working environment, not a marketing page.

## 6.7 Lawyer workspace

- Profile and professional information.
- Credential submission/review status.
- Consultation requests.
- Appointment calendar or schedule view if supported.
- Document review requests.
- Secure document access.
- Request status and response actions.

Make pending requests visually distinct without using alarming colors for ordinary work.

## 6.8 Admin workspace

The admin area should follow the same disciplined approach as the user's PKI operator console.

Use a clear operational layout with:

- Overview and system activity.
- User management.
- Property listing review/management.
- Lawyer credential review queue.
- Booking management.
- Subscription and paid listing records.
- Complaints.
- Reports and audit-relevant activity where supported.

### Admin interface style

- Information-dense tables with aligned columns.
- Search, filters, and clear bulk/single-row actions.
- Status labels with text and consistent color semantics.
- Side panels or dialogs for reviewing a record.
- Clear confirmation before destructive actions.
- Empty states that explain what belongs in the section.
- No oversized decorative KPI cards.
- No invented security or compliance claims.

---

# 7. AI features: make them feel useful, not magical

AI should be presented as a practical assistant integrated into real workflows.

## 7.1 Property description assistant

Visual treatment:

- A clear writing workspace.
- Inputs for property facts supplied by the user.
- A visible generated draft area.
- Actions such as regenerate, edit, copy, and insert only if implemented.
- A small note that the user should review the generated description for accuracy.

Do not use a giant glowing AI orb or a full-screen chatbot as the default interface.

## 7.2 Rental financial summary

- Show the underlying income and expense records.
- Provide a selected reporting period.
- Display totals and a readable breakdown.
- Separate recorded amounts from AI-generated explanations.
- Allow the user to inspect the data behind the summary where supported.
- Never present estimated or generated numbers as verified financial records.

## 7.3 AI language and claims

Prefer:

- “Draft a property description.”
- “Summarize recorded rental activity.”
- “Get help organizing your information.”

Avoid:

- “AI guarantees the best price.”
- “AI verifies property ownership.”
- “AI lawyer.”
- “100% accurate legal analysis.”
- Any claim that is not supported by the actual system.

---

# 8. Interaction design and motion

Interactions should make the interface feel responsive and carefully built. They should not compete with the content.

## 8.1 Motion principles

- Use short, purposeful transitions, typically 150–250 ms.
- Use easing that feels natural.
- Animate opacity, color, and small positional changes.
- Use subtle image zoom on listing hover.
- Use smooth but restrained drawer and modal transitions.
- Avoid parallax-heavy sections.
- Avoid constant floating, pulsing, spinning, or bouncing elements.
- Respect `prefers-reduced-motion`.

## 8.2 Interactions worth implementing visually

- Sticky navigation that changes subtly on scroll.
- Search panel with clear focus and selected states.
- Filter drawer with applied-filter count.
- Sort menu with a clear selected option.
- Listing image gallery with keyboard and touch support.
- Save/favorite control with a clear state change.
- Tabs for property details or workspace sections where appropriate.
- Expandable property facts and trust explanations.
- Step-by-step listing form with progress.
- Calendar/date picker for booking.
- Appointment summary before confirmation.
- Upload progress and file status.
- Table sorting and filtering.
- Toast notifications for completed actions.
- Confirmation dialogs for destructive actions.
- Skeleton loading states.
- Empty, error, success, and disabled states for every major workflow.

Do not create controls that look interactive but do nothing. Do not add interactions just to claim the site is interactive.

## 8.3 Micro-interaction details

Buttons:
- Clear hover, active, focus, disabled, and loading states.
- Primary buttons use forest green with white text.
- Secondary buttons use neutral backgrounds or borders.
- Destructive buttons use danger styling only for destructive actions.

Inputs:
- Labels remain visible; do not rely on placeholders as labels.
- Clear focus ring.
- Inline validation close to the field.
- Error text explains how to fix the issue.

Tables:
- Row hover should be subtle.
- Keep action menus aligned.
- Use sticky headers for long tables where useful.
- Preserve readable density.

Dialogs:
- Clear title and purpose.
- One obvious primary action.
- Secondary/cancel action.
- Escape key and focus management.
- Do not use dialogs for information that belongs directly on the page.

---

# 9. Data visualization

Charts should look like part of a professional property-management product.

Use:

- Restrained chart colors.
- Clear axes, units, and date labels.
- Tooltips with exact values.
- Legends only when needed.
- A sensible default period.
- Empty states when there is insufficient data.

Suggested chart types:

- Monthly rental income: line or bar chart.
- Income vs expense: grouped bars or a simple comparison.
- Rent collection status: compact segmented bar or a small chart.
- Maintenance status: simple breakdown.
- Portfolio occupancy: clear count or proportion.

Avoid:
- 3D charts.
- Donut charts for every metric.
- Unlabeled charts.
- Decorative charts with invented values.
- Gradients under every line.
- Excessive chart colors.

---

# 10. Trust, privacy, and legal clarity as visual design

Trust is a core part of PropNest's product identity. Do not treat it as a row of generic shield icons.

Use clear explanations at the point where users need them.

## 10.1 Lawyer credential review

Explain:

- Whether the profile is awaiting review, under review, approved/reviewed, or rejected.
- What credentials or information the platform reviewed, if known.
- What the platform's review does and does not establish.

Never imply that a reviewed profile guarantees professional outcomes.

## 10.2 Property listing trust

Explain the source and limits of listing information. A listing appearing on PropNest does not alone establish ownership, title, legal status, or authenticity.

## 10.3 Document privacy

Near document upload and sharing:

- Identify who can access the document.
- Show the sharing/review status.
- Use clear access labels.
- Avoid showing sensitive content in broad dashboards.
- Make the action and its consequences understandable.

## 10.4 Fees and subscriptions

- Show prices and billing periods clearly.
- Distinguish free and paid services.
- Explain applicable fees before a user confirms.
- Avoid hidden-fee visual patterns or ambiguous CTA labels.

---

# 11. Responsive behavior

Responsive design is not simply shrinking desktop components.

## Desktop (1200 px and above)

- Use full editorial layouts.
- Use multi-column property results.
- Use persistent workspace sidebar.
- Show detailed tables and side panels.

## Tablet (768–1199 px)

- Reduce grid columns.
- Collapse or reposition filters.
- Sidebar may become collapsible.
- Keep important actions visible.
- Avoid clipping table content; use responsive column priorities or horizontal scrolling where appropriate.

## Mobile (below 768 px)

- Single-column content.
- Compact header and navigation.
- Search and filters in a drawer/sheet.
- Property cards become full-width.
- Property detail inquiry action can use a sticky bottom action area if it does not obstruct content.
- Forms use full-width controls.
- Tables become carefully designed stacked rows or scrollable tables.
- Dialogs become full-screen sheets when needed.
- Touch targets should be at least 44 × 44 px.
- Do not hide critical status, price, or action information on mobile.

Test at narrow widths, not only at a standard phone preset.

---

# 12. Accessibility and usability

Treat accessibility as part of visual quality.

- Semantic heading order.
- Keyboard navigation for all interactive controls.
- Visible focus indicators.
- Sufficient contrast.
- Form labels and clear error messages.
- Alt text for meaningful property images.
- Decorative images hidden from assistive technology.
- Do not communicate status using color alone.
- Respect reduced-motion preferences.
- Ensure controls have accessible names.
- Make dialogs and menus keyboard-accessible.
- Do not use tiny low-contrast metadata.

---

# 13. Content and writing style

Use concise, specific, plain English.

The product serves a Bangladesh market, so use locally understandable property terminology and realistic examples where sample content is needed.

Good content:
- “2-bedroom apartment for rent in Bashundhara R/A”
- “Rent due on 5 December”
- “Agreement review requested”
- “Credentials under review”
- “3 maintenance requests need attention”

Avoid:
- “Revolutionizing the future of real estate with AI.”
- “Unlock next-generation property experiences.”
- “Seamless solutions for modern living.”
- Fake testimonials.
- Fake user counts.
- Fake review scores.
- Fake partner logos.
- Fake verification guarantees.
- Placeholder Latin text in finished pages.

Use BDT / ৳ for Bangladeshi currency where appropriate. Format dates and addresses consistently. Do not fabricate exact listing information in production UI.

---

# 14. Components and design-system consistency

Create reusable components with consistent visual behavior.

Core public components:
- Public header and footer.
- Primary, secondary, text, and destructive buttons.
- Search bar and filter controls.
- Property listing card.
- Property image gallery.
- Price display.
- Property facts row.
- Status badge.
- Lawyer profile card.
- Trust explanation panel.
- Testimonial component only when real testimonials exist.
- Empty state.
- Pagination.

Core workspace components:
- Workspace shell and sidebar.
- Page heading/action row.
- Summary metric.
- Data table.
- Filter toolbar.
- Status badge.
- Timeline.
- Activity feed.
- Chart panel.
- File/document row.
- Appointment card.
- Notification item.
- Confirmation dialog.
- Toast.
- Loading skeleton.
- Empty/error state.

### Component consistency rules

- One button system across the product.
- One status-color mapping across all roles.
- One spacing scale.
- One typography system.
- One icon family and consistent stroke weight.
- Consistent table density.
- Consistent form labels and validation.
- Consistent responsive breakpoints.
- Do not create a new visual style for every page.

---

# 15. What to avoid — strict anti-pattern list

The following should be treated as design defects unless there is a strong, specific reason:

1. Generic purple/blue gradient backgrounds.
2. A centered hero with a huge heading and two buttons as the entire visual concept.
3. Repeated rows of three identical rounded feature cards.
4. Excessive glassmorphism and blur.
5. Random blobs, floating circles, and abstract AI decorations.
6. Overuse of pill-shaped buttons and tags.
7. Huge border radii on every panel.
8. Heavy shadows on every card.
9. Emojis used as the primary icon system.
10. Random icon colors.
11. Fake statistics and fake social proof.
12. Fake reviews and testimonials.
13. Fake “verified” or “secure” claims.
14. Overly large empty hero sections.
15. Excessive animations that slow down task completion.
16. Charts with no labels or meaningful data.
17. Dashboards made entirely of KPI cards.
18. The same layout copied across every page.
19. Text placed over busy images without contrast protection.
20. Tiny, low-contrast metadata.
21. Placeholder content left in the final interface.
22. Desktop-only layouts.
23. Controls with no visible interaction state.
24. A generic chatbot bubble covering important content.
25. Decorative sections that do not explain the product or help users complete a task.

---

# 16. Build sequence for the AI agent

Implement the appearance in this order. Do not start by generating every page independently.

## Phase 1 — Design foundation

1. Establish the color tokens.
2. Establish typography and font loading.
3. Define spacing, grid, radii, borders, and shadows.
4. Build buttons, inputs, badges, tabs, dialogs, tables, and cards.
5. Build responsive navigation.
6. Confirm the visual system is consistent before building all pages.

## Phase 2 — Public marketplace

1. Homepage.
2. Property search/results.
3. Property detail.
4. Listing creation flow.
5. Lawyer directory.
6. Lawyer profile.
7. Consultation/document review screens.
8. Footer and supporting pages.

## Phase 3 — Role-based workspaces

1. Shared workspace shell.
2. Landlord dashboard.
3. Tenant dashboard.
4. Buyer/seller workspace.
5. Agent/developer workspace.
6. Lawyer workspace.
7. Admin workspace.

Only create role-specific screens that correspond to the actual product scope.

## Phase 4 — Interaction and polish

1. Add hover, focus, active, disabled, loading, and error states.
2. Add responsive behavior.
3. Add purposeful transitions.
4. Add skeleton and empty states.
5. Check accessibility.
6. Review every page for generic AI-template patterns.
7. Check that all content and UI claims are grounded in the project.

---

# 17. Final visual quality checklist

Before considering the website visually complete, verify all of the following.

### Identity
- [ ] PropNest has a recognizable visual identity.
- [ ] The site does not look like a generic AI SaaS template.
- [ ] The palette is restrained and consistent.
- [ ] Typography has a clear hierarchy.
- [ ] Photography feels relevant to real estate in Bangladesh.

### Public experience
- [ ] The homepage explains the three connected product areas.
- [ ] Property search is easy to find and use.
- [ ] Listing cards prioritize useful property information.
- [ ] Property detail pages feel like professional property dossiers.
- [ ] Lawyer profiles communicate professional information and review status precisely.
- [ ] Trust and legal limitations are explained clearly.

### Workspace experience
- [ ] Each role sees a workspace appropriate to its tasks.
- [ ] Tables, timelines, and charts are used where they make sense.
- [ ] Important alerts and statuses are easy to identify.
- [ ] The admin area is information-dense but readable.
- [ ] No fabricated dashboard data is presented as real.

### Interaction
- [ ] Buttons, inputs, menus, filters, and tabs have complete states.
- [ ] Loading, empty, error, and success states are designed.
- [ ] Motion is subtle and purposeful.
- [ ] Keyboard focus is visible.
- [ ] Mobile interactions are comfortable.

### Craft
- [ ] No random gradients or decorative blobs.
- [ ] No endless repeated feature cards.
- [ ] No excessive rounded rectangles or shadows.
- [ ] No fake testimonials, numbers, or trust badges.
- [ ] No horizontal overflow on mobile.
- [ ] No dead-looking controls.
- [ ] Spacing and alignment are consistent across pages.

---

# 18. Instruction to the AI website-building agent

Treat this document as the **visual design authority** for PropNest.

Do not interpret “modern” as “add gradients, rounded cards, and animations.” Modern design here means clarity, strong composition, deliberate typography, useful information density, excellent imagery, consistent components, and polished interaction states.

Before implementing a page, decide:

1. What is the user's primary task on this page?
2. What information must be visible first?
3. Which layout best communicates that information?
4. Which parts deserve imagery, a table, a timeline, a chart, or a form?
5. What does the page look like in loading, empty, error, and completed states?
6. How does the composition adapt to mobile?

Do not force every page into the same template. The marketplace should be image-led and editorial. The property detail page should feel like a dossier. The management workspace should be structured and operational. The lawyer directory should feel professional and trustworthy. The admin console should be dense, precise, and efficient.

Use the PKI project as inspiration for **clarity, information architecture, and professional system presentation**. Build PropNest's own identity around property, architecture, management, and legal trust.

**The final result should look intentionally art-directed by a product design team — not assembled from a default AI landing-page template.**

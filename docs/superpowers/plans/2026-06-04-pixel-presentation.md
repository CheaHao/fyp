# ValueTrack PIXEL 2026 Presentation Plan

> **Format:** Video recording (≤15 min) | Mix of slides + screen recording demo
> **Platform:** YouTube (Unlisted or Public)
> **Goal:** Score maximum across all rubrics — especially Entrepreneurship (10%) — by delivering a data-driven, visually compelling narrative that proves ValueTrack is pre-commercialization ready.

**Judging Priority:**
- Solution (35pts) — demo must be impressive and technically credible
- Entrepreneurship (10%) — must convince judges the product is literally ready for pre-commercialization
- Content & Clarity (10pts) — slides must be clean, structured, and easy to follow
- Problem Statement (10pts) — needs research-backed evidence, not just vague pain points

---

## Time Budget

| # | Section | Format | Time |
|---|---|---|---|
| 1 | Front Page | Slide | 0:20 |
| 2 | Introduction | Slides | 1:00 |
| 3 | Problem Statement | Slides | 1:30 |
| 4 | Objectives | Slide | 0:30 |
| 5 | Proposed Solution | Slides | 1:00 |
| 6 | System Module & Architecture | Slides | 2:00 |
| 7 | Impact & Benefits | Slides | 1:00 |
| 8 | Entrepreneurship Opportunities | Slides | 2:30 |
| 9 | Project Demonstration | Screen Recording | 5:00 |
| | **Total** | | **~14:50** |

---

## Demo Scope (Section 9)

- **Mobile view** → consumer-facing features only
- **Web view** → admin features only
- **Web consumer view** → intentionally NOT shown

---

## Section-by-Section Plan

---

### Section 1: Front Page (0:20) — 1 Slide

**Purpose:** Mandatory info, quick and clean.

**Slide content:**
- Title: **ValueTrack: Smart Purchase and Savings Assistant**
- Student: Cheng Chea Hao | 163336 | cheahaocheng@gmail.com
- Supervisor: Dr. Zarul Fitri Zaaba
- Project: CAT404 Software Engineering Major Project | USM 2025/2026
- ValueTrack logo/brand mark

**Delivery note:** Just show it briefly (no narration needed beyond reading it).

---

### Section 2: Introduction (1:00) — 2 Slides

**Purpose:** Hook the judges with scale and urgency before getting to the problem.

**Slide 2A — The Malaysian Grocery Context:**
- Visual: Market size callout — **US$14.5B (2023) → US$18.6B (2028)**
- Stat: 75.4% of Malaysian grocery market dominated by large supermarket chains (Aeon, Lotus, Mydin)
- Stat: **69.1% decline** in food purchasing power between 1980–2024 (DOSM)
- Stat: Food & Beverages = **RM876/month (15.7%)** of average household expenditure

**Slide 2B — The Gap in a Glance:**
- Visual: 3-column comparison (simple icon + label)
  - Column 1: "Price Comparison Apps" — ✅ price now, ❌ history, ❌ prediction, ❌ analytics
  - Column 2: "Aid Apps (MyKasih)" — ❌ price, ✅ aid info only, ❌ analytics
  - Column 3: "ValueTrack" — ✅ all three
- One-liner: *"No single platform connects pricing intelligence, government aid guidance, and spending analytics — until now."*

**Delivery note:** Keep energy high, state the market is massive, the problem is real.

---

### Section 3: Problem Statement (1:30) — 3 Slides

**Purpose:** Evidence-backed problem framing. Must demonstrate thorough understanding to score 9-10.

**Slide 3A — Consumers Struggle to Make Smart Purchases:**
- 77% of Malaysians compare prices for F&B products (Vodus survey, 19,697 respondents)
- Study: Consumers face cognitive overload comparing prices across multiple stores
- Local apps (PriceCatcher, Hargapedia) only show current price — no historical trends, no predictions
- No app helps users know *when* to buy, only *where* to buy cheapest today

**Slide 3B — Government Aid is Underutilized:**
- RM15 billion allocated for STR & SARA programs in Budget 2026 (PricewaterhouseCoopers)
- MyKasih only tells users which stores accept aid and which categories are eligible
- No guidance on: which specific products to buy, how to stretch the balance, which store has better value for eligible items
- Result: Aid recipients miss out on maximizing their welfare benefit

**Slide 3C — The Competitor Gap Matrix:**
- Table comparing: PriceCatcher | Hargapedia | MyKasih | Trolley (UK) | ValueTrack
- Rows: Price Comparison | Price History | Price Prediction | Aid Guidance | Spending Analytics
- All competitors have at least 2 ❌ rows — ValueTrack is the only ✅ across all
- Tagline under table: *"Spending analytics is missing from every single existing solution worldwide."*

**Delivery note:** Spend time on Slide 3C — it's your strongest differentiator evidence.

---

### Section 4: Objectives (0:30) — 1 Slide

**Purpose:** Crisp, clear, maps directly to features shown later.

**Slide content (3 objectives):**
1. Develop a **Pricing Platform** with price comparison, price history, and ML-based price prediction
2. Develop a **MyKasih/SARA Spending Guide** that assists users with budget allocation for government aid
3. Develop a **Grocery Spending Analytics Dashboard** based on past grocery expenses

**Delivery note:** Read them cleanly and move on — this slide is a signpost, not a focus point.

---

### Section 5: Proposed Solution (1:00) — 2 Slides

**Purpose:** Position ValueTrack as the unified answer to all 3 problem gaps.

**Slide 5A — The 3-Pillar Solution:**
- Visual: Three large icons/pillars side by side
  - Pillar 1: **Pricing Intelligence** — Compare, track history, predict future prices, get alerts
  - Pillar 2: **Aid Smart Guide** — Eligible items, spending guidance, partner store locator
  - Pillar 3: **Spending Analytics** — Visualize, analyze, get recommendations
- Subtitle: *"One platform. Three pillars. Built specifically for Malaysian consumers."*

**Slide 5B — Who Uses It:**
- Visual: Two user roles with icons
  - **Consumer (Mobile + Web):** All 5 functional modules
  - **Admin (Web only):** System health, eligibility management
- Supported supermarkets: Aeon, Lotus's, Mydin (with logos)
- Data sources: OpenDOSM (govt data), MySARA, Web scraping

---

### Section 6: System Module & Architecture (2:00) — 3 Slides

**Purpose:** Demonstrate technical depth and implementation quality (feeds Solution 35pts rubric).

**Slide 6A — 6 Modules Overview:**
- Visual: Card grid (2×3)
  1. Profile Management — Register, Login, Password Reset
  2. Price Management — Compare, History, Prediction (Prophet+ETS), Alerts
  3. Cart Management — Virtual cart, Smart basket cross-store comparison, Store locator
  4. Financial Aid Management — Eligible items, SARA spending guide, Partner store map
  5. Spending Analytics — Charts, Analysis, Recommendations
  6. Admin Management (Web only) — API health, Aid eligibility CRUD, Partner store CRUD

**Slide 6B — System Architecture:**
- Visual: Architecture diagram
  - Client layer: React Native (Mobile) + Next.js (Web)
  - API layer: NestJS REST API
  - Worker layer: NestJS Worker + BullMQ + Redis
  - ML layer: Python (Prophet + ETS/statsmodels) — forecast service
  - Database: PostgreSQL 17
  - External: Scrapy web scraper (Aeon, Lotus, Mydin), OpenDOSM API, MySARA, OpenStreetMap
- Highlight: Monorepo structure (apps/api, apps/worker, apps/forecast, apps/mobile)

**Slide 6C — Data Pipeline:**
- Visual: Timeline/flow
  - Scrapy scrapes → Aeon, Lotus, Mydin product prices daily
  - OpenDOSM API → historical CPI and commodity data
  - Prophet + ETS models → price predictions written to `price_predictions` table
  - BullMQ job queue → coordinates async forecast jobs
  - NestJS API → serves data to mobile + web
- Note: Emphasize this is real production-grade infrastructure, not a demo mockup

---

### Section 7: Impact & Benefits (1:00) — 2 Slides

**Purpose:** Articulate real-world contribution — needed for Impacts & Benefits (10pts) and feeds Entrepreneurship section.

**Slide 7A — Direct Consumer Benefits:**
- Save time: No more visiting multiple store websites to compare
- Save money: Know the cheapest store for your full cart, not just individual items
- Plan smarter: Price predictions show when to buy or wait
- Maximize aid: SARA recipients get guided spending, not just a product list
- Track spending: First app in Malaysia with post-purchase analytics

**Slide 7B — Societal & SDG Alignment:**
- SDG 1 (No Poverty): Helps low-income households maximize government aid
- SDG 2 (Zero Hunger): Supports access to affordable, nutritious groceries
- SDG 10 (Reduced Inequalities): Levels the playing field for aid recipients
- SDG 12 (Responsible Consumption): Promotes mindful, data-driven spending
- Stat: 82-respondent survey confirmed demand — 79.3% said price is the #1 factor in grocery decisions

---

### Section 8: Entrepreneurship Opportunities (2:30) — 4 Slides ⭐ KEY SECTION

**Purpose:** This is the 10% rubric. Excellent = "ready to be extended for pre-commercialization." Must feel like a startup pitch, not an academic exercise.

**Slide 8A — The Market Opportunity:**
- Headline: **"A RM-billion problem, a US$18.6B market, and no integrated solution."**
- Market: Malaysian grocery retail US$14.5B (2023) → US$18.6B by 2028
- Addressable users: 77% of Malaysians actively compare prices = millions of potential users
- Aid recipients: Millions of Malaysians receive SARA/STR annually (RM15B budget)
- Trend: Growing smartphone penetration + digital-first grocery behavior post-COVID
- Timing: Inflation environment makes savings tools high priority purchases

**Slide 8B — Revenue Models:**
- Visual: 3-4 revenue stream cards

  | Model | Description | Target |
  |---|---|---|
  | **Freemium (B2C)** | Free: price compare + basic history. Premium (RM4.99/mo): predictions, alerts, full analytics | Individual consumers |
  | **B2B Retail Analytics** | Sell anonymized price sensitivity & basket data to retailers and FMCG brands | Aeon, Lotus, Mydin, CPG brands |
  | **Government Partnership** | Integrate directly with SARA/MyKasih as the official aid utilization platform | KPDN, Ministry of Economy |
  | **Affiliate/Commission** | Partner with supermarkets — commission per cart conversion from app | Retailers |

**Slide 8C — Pre-Commercialization Readiness:**
- Headline: *"Not a concept. A working product."*
- What's built and working:
  - ✅ Cross-platform app (iOS, Android, Web)
  - ✅ Real-time scraping from 3 major retailers (Aeon, Lotus, Mydin)
  - ✅ ML price prediction deployed (Prophet + ETS)
  - ✅ SARA aid spending guide functional
  - ✅ Spending analytics dashboard live
  - ✅ Admin management portal
  - ✅ JWT auth, role-based access, production Docker setup
- What comes next (commercialization steps):
  - App Store & Google Play submission
  - Expand scraping to Giant, Tesco, 99 Speedmart
  - Government API integration (MySARA official)
  - Premium subscription rollout

**Slide 8D — Competitive Moat & Scalability:**
- Moat: First-mover with all three pillars integrated; ML prediction and spending analytics are hard to replicate quickly
- Scalability: Scraper-first architecture means adding new retailers = adding one new scraper; ML models retrain on new data automatically
- Geographic expansion: Model replicable for Indonesia, Thailand (similar aid program structures)
- Data flywheel: More users → more spending data → better recommendations → more users
- Closing line: *"ValueTrack is production-ready, commercially viable, and positioned at the intersection of consumer empowerment and government digital transformation."*

---

### Section 9: Project Demonstration (5:00) — Screen Recording

**Purpose:** The largest single criterion (Solution, 35pts). Must feel polished, purposeful, and fast-paced.

**Narration approach:** Brief verbal context before each feature, then show it live. No awkward silences.

#### Part A: Mobile — Consumer View (3:00)

| Timestamp | Feature | What to Show | Duration |
|---|---|---|---|
| 0:00 | Login | Quick login with credentials, smooth onboarding | 0:15 |
| 0:15 | Home / Search | Search for a product (e.g., "cooking oil"), see results across Aeon, Lotus, Mydin | 0:30 |
| 0:45 | Price History + Prediction | Open a product, show price history chart, scroll to ML prediction graph — narrate *"ValueTrack predicts this price will rise in the next 4 weeks"* | 0:40 |
| 1:25 | Price Alert | Quickly show setting a price drop alert | 0:20 |
| 1:45 | Cart + Smart Basket | Add multiple items to cart, go to cart comparison — show which store is cheapest for the full basket | 0:45 |
| 2:30 | SARA Aid Guide | Navigate to Aid tab, show eligible items list, open spending guide, enter balance → show recommended products | 0:30 |
| 3:00 | END Part A | — | — |

#### Part B: Web — Admin View (2:00)

| Timestamp | Feature | What to Show | Duration |
|---|---|---|---|
| 0:00 | Admin Login | Login to web admin portal | 0:15 |
| 0:15 | API Health Dashboard | Show health monitoring — scraper status, API endpoints, system status | 0:30 |
| 0:45 | Aid Item Eligibility | Show managing SARA-eligible product list — toggle eligibility | 0:30 |
| 1:15 | Partner Store Mgmt | Show managing eligible supermarkets list | 0:30 |
| 1:45 | Closing shot | Brief overview of admin portal in action | 0:15 |
| 2:00 | END Part B | — | — |

**Recording tips:**
- Use a clean phone (no notification banners) for mobile recording
- Pre-load the app with demo data so loading is instant
- Record at 1080p or higher
- Keep narration energetic — don't let silence run more than 2 seconds
- Cut any loading spinners in editing if they're long

---

## Slide Design Notes

- **Theme:** Clean, modern, dark or light with accent color (suggest deep blue/teal for trustworthiness — financial app context)
- **Font:** One sans-serif throughout (e.g., Inter, Poppins)
- **Data callouts:** Put key stats in large, bold text — judges read slides at a glance
- **No walls of text:** Max 5 bullet points per slide, each ≤15 words
- **Competitor table:** Use ✅ / ❌ clearly — most impactful visual in the whole deck
- **Architecture diagram:** Draw it properly — boxes, arrows, layers labeled clearly
- **Entrepreneurship slides:** Must look and feel like a startup pitch deck, not an academic report

---

## Narration Tone

- Introduction → Serious, data-driven, Malaysia-context awareness
- Problem → Empathetic ("Malaysians face this daily...")
- Solution → Confident, clear ("ValueTrack solves this by...")
- Architecture → Technical but accessible ("The backend is built with...")
- Entrepreneurship → Pitch energy ("This is a RM-billion opportunity...")
- Demo → Conversational, guide the judges through the screen

---

## Checklist Before Recording

- [ ] All slides finalized and reviewed
- [ ] Demo data loaded and ready (no empty states)
- [ ] Mobile screen recording tool ready (no notification popups)
- [ ] Web admin logged in and ready
- [ ] Run through once end-to-end to verify timing ≤15 min
- [ ] Upload to YouTube as Unlisted before submission deadline

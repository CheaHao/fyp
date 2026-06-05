# ValueTrack PIXEL 2026 — Full Presentation Script

> **Reading pace:** ~140 words/minute | **Total narration:** ~2,000 words | **Total time:** ~14:50
> **Format:** Word-for-word script. Slide cues are marked [SLIDE X]. Demo cues are marked [SHOW: ...].
> **Tone:** Pitch energy throughout — think startup founder presenting at Demo Day, not a student reading a report. Short sentences. Rhetorical questions. Let numbers land. Pause after big statements.

---

## Section 1: Front Page (0:20)

[SLIDE 1 — Front Page]

> "My name is Cheng Chea Hao. And this is **ValueTrack** — the smart purchase and savings assistant built for every Malaysian who has ever wondered: am I paying too much for my groceries?"

---

## Section 2: Introduction (1:00)

[SLIDE 2A — Malaysian Grocery Context]

> "Here's a number that should bother everyone.
>
> In 2011, the purchasing power for home groceries stood at **95.1%**. By 2024, it had fallen to just **67.9%**. That is a collapse of more than 27 percentage points — in 13 years.
>
> Malaysians are spending more. Getting less. And the gap keeps widening.
>
> Today, the average household spends **RM876 every single month** on food — 15.7% of total average monthly spending — in a grocery market worth **US$14.5 billion**, growing to **US$18.6 billion by 2028**.
>
> Prices keep rising. Purchasing power keeps falling. And Malaysians are left trying to stretch every ringgit further than the month before.
>
> So what are they doing about it? They're comparing prices. Manually. Across multiple stores. Every week."

[SLIDE 2B — The Gap in a Glance]

> "And here's the painful part — the apps they're using to do that were not built to actually help them.
>
> There are apps for price comparison. Apps for government aid. Apps for budgeting. But not one of them does all three — and not one of them tells you what to do with the data.
>
> That's the gap. **ValueTrack is the solution.**"

---

## Section 3: Problem Statement (1:30)

[SLIDE 3A — Consumers Struggle]

> "Let me put a face on this problem.
>
> **77% of Malaysians** — that's 77 out of every 100 people — actively compare prices every time they buy groceries. That's nearly 8 in 10 people. Not occasionally. Every. Single. Time.
>
> Why? Because price is the number one factor in grocery decisions for **79.3%** of shoppers. Not quality. Not convenience. Price.
>
> But here's what the available apps actually give them: today's price. That's it.
>
> No history. No trends. No prediction. Just a number with zero context. Is RM9.90 for cooking oil cheap or expensive right now? Was it RM7 last month? Will it drop next week? No app in Malaysia can answer that.
>
> Consumers are flying blind — and they know it."

[SLIDE 3B — Government Aid Underutilized]

> "Now compound that with the second problem.
>
> The Malaysian government allocates **RM15 billion** every year through welfare programs like Sumbangan Asas Rahmah. Millions of households depend on this aid to buy their groceries.
>
> But what does the aid app actually tell them? Which stores accept it. Which categories are eligible. That's all.
>
> No guidance on which store has the best prices for those eligible items. No help deciding how to allocate a limited balance. No smart recommendations. Just a list.
>
> **Billions of ringgit are being spent without any guidance on how to spend them well.** That's not aid utilization — that's wasted potential."

[SLIDE 3C — Competitor Gap Matrix]

> "We looked at every competing solution. Local apps. International apps. Six platforms in total.
>
> The result?
>
> Price history — missing from every Malaysian app. Price prediction — missing from every Malaysian app. Spending analytics — missing from **every single app on this list. Worldwide.**
>
> Look at this table. PriceCatcher. Hargapedia. MyKasih. Trolley from the UK. Grocer from New Zealand. Not one of them tracks how you spend after you shop.
>
> The post-purchase analytics gap is the **biggest untapped feature in the global grocery app market.** And ValueTrack is the first to fill it."

---

## Section 4: Objectives (0:30)

[SLIDE 4 — Objectives]

> "So we built ValueTrack around three precise objectives.
>
> **First** — a Pricing Platform with real-time comparison, price history, and machine-learning price prediction.
>
> **Second** — a SARA and MyKasih Spending Guide that tells aid recipients exactly how to get the most value from their balance.
>
> **Third** — a Grocery Spending Analytics Dashboard — the first of its kind in Malaysia.
>
> One gap each. One objective each. Zero overlap with what exists today."

---

## Section 5: Proposed Solution (1:00)

[SLIDE 5A — Three Pillars]

> "ValueTrack is built on three pillars — and each one directly kills a market gap.
>
> **Pricing Intelligence.** Compare prices live across Aeon, Lotus's, and Mydin. See exactly how prices have moved over time. And get ML-powered predictions on where prices are going — so you know whether to buy today or wait.
>
> **Aid Smart Guide.** Built specifically for SARA and MyKasih recipients. Not just a list of eligible items — a full spending plan based on your actual balance, with store-level price comparison built in.
>
> **Spending Analytics.** The feature no one else built. Track your grocery spend over time. See exactly where your money goes. Get personalised recommendations to do better next month.
>
> Three pillars. Three market gaps. One platform."

[SLIDE 5B — Who Uses It]

> "Two types of users. **Consumers** — on mobile and web, with access to everything. And **Administrators** — on the web portal, managing the data that powers it all. Clean separation. Purpose-built for each role."

---

## Section 6: System Module & Architecture (~4:00)

[SLIDE 6A — 6 Modules]

> "Under the hood, ValueTrack runs six tightly integrated modules.
>
> **Profile Management** — secure login, registration, and password recovery. Authentication is handled with a JWT access and refresh token pattern, enforced across the entire API through NestJS route guards.
>
> **Price Management** — the core engine. Product search powered by PostgreSQL full-text search, cross-store price comparison, price history charts, ML-based price prediction, and automated price drop alerts — all served from a single, consistent API layer.
>
> **Cart Management** — a virtual basket that calculates total cart cost across every supported store simultaneously. The comparison query aggregates current prices per store in a single database call — no N+1 problems, no round trips.
>
> **Financial Aid Management** — eligible items filtered against the aid rules database, a balance-aware spending guide, and a partner store locator backed by geocoordinates from OpenStreetMap.
>
> **Spending Analytics** — purchase history visualized as charts, spending breakdowns by category and by supermarket, trend analysis, and budget recommendations generated from aggregated transaction data.
>
> **Admin Management** — restricted to the web portal. Real-time health monitoring of all system components, and full CRUD control over aid eligibility rules and partner store records."

[SLIDE 6B — System Architecture]

> "The architecture is built around a clean separation of concerns across four distinct layers.
>
> The **client layer** has two surfaces — a React Native Expo mobile app for consumers, and a Next.js web application for both consumers and admins. Both share TypeScript interface definitions from the monorepo, which means API contract changes propagate instantly across every surface — no drift between what the API sends and what the frontend expects.
>
> The **API layer** is a NestJS application following a modular architecture. Every feature — pricing, cart, aid, analytics — is a self-contained NestJS module with its own controller, service, and repository. Cross-cutting concerns like authentication, response transformation, and error handling are handled by global guards, interceptors, and exception filters — not scattered across business logic.
>
> The **worker layer** is a separate NestJS application connected to the API through a **BullMQ job queue backed by Redis**. This is a deliberate design decision: heavy workloads like triggering forecast jobs, processing scraper results, and sending price alert notifications are fully decoupled from the request-response cycle. The API stays lightweight. Long-running jobs cannot block it.
>
> The **data layer** is PostgreSQL 17. Drizzle ORM provides type-safe schema definitions, migrations, and queries in TypeScript — the schema file is the single source of truth for the entire database structure. And for product search, we use PostgreSQL's built-in full-text search with tsvector and tsquery — no external search engine required."

[SLIDE 6C — Data Acquisition Pipeline]

> "Data is what makes ValueTrack useful — and the acquisition pipeline is what makes data reliable.
>
> Pricing data comes from **Scrapy web scrapers** running on a daily schedule, targeting Aeon, Lotus's, and Mydin. Each spider iterates through product categories, extracts names, prices, and package sizes using CSS selectors, and passes every item through a normalization pipeline before writing to the database. Duplicates are detected and deduplicated at the pipeline stage — the database only ever receives clean, validated records.
>
> Store location data is scraped on a weekly cadence. Raw addresses are geocoded into latitude and longitude coordinates, enabling the distance-based store discovery and map features in the app.
>
> Historical price context comes from a second source entirely — the **OpenDOSM API**, the Open Data Portal of Malaysia's Department of Statistics. This gives us authoritative, government-collected Consumer Price Index data and commodity price trends going back years. We combine this with our scraped retail prices to give users a picture of price movement that no supermarket website would ever show you.
>
> Aid eligibility rules come from the **MySARA portal**, synchronized periodically and managed in real time by administrators through the web portal."

[SLIDE 6D — ML Architecture & Security]

> "Now the machine learning layer — because price prediction is not simple.
>
> We use an **ensemble of two models**: Facebook's **Prophet** and **ETS — Exponential Smoothing State Space** from statsmodels. The reason for both is deliberate. Prophet is strong at capturing long-term trends, weekly seasonality, and the effect of public holidays on pricing — and in Malaysia, public holidays matter for grocery demand. ETS handles shorter-term price volatility that Prophet can sometimes smooth over. Together, the ensemble produces more robust predictions than either model alone.
>
> The forecast service is implemented as an **independent Python microservice**. Python was chosen specifically for its ML ecosystem — Prophet, statsmodels, NumPy, Pandas. This service listens on the BullMQ queue, runs inference when a job arrives, and writes predictions to the price_predictions table. The NestJS API simply reads from that table — it has no dependency on the Python runtime at all. The two services are fully decoupled.
>
> On the security side — JWT access tokens protect every API endpoint. Role-based guards distinguish Consumer from Admin at the controller level. Custom decorators extract the authenticated user from the token context cleanly, without touching business logic. And every service is containerized in Docker with strict environment variable isolation — no secrets in the codebase.
>
> This is a system architected for correctness, separation of concerns, and operational resilience — not just to pass tests."

---

## Section 7: Impact & Benefits (1:00)

[SLIDE 7A — Consumer Benefits]

> "What does this actually change for people?
>
> The average Malaysian household spends **RM876 a month** on groceries. Research shows that price-aware shoppers — people who compare, plan, and track — save between 10 and 15% on their grocery bills. For that household, that is **RM88 to RM131 back every month**. Over a year: more than **RM1,000 saved** — just from shopping smarter.
>
> For SARA recipients with a fixed monthly balance, the impact is even more direct. Without guidance, that balance gets spent on whatever is on the shelf. With ValueTrack's spending guide, every ringgit is allocated to the highest-value eligible item at the cheapest participating store. The balance goes further. The family eats better.
>
> And the analytics dashboard compounds both effects over time. Month one, you see where your money went. Month two, you adjust. By month six, you are not just spending less — you are spending intentionally.
>
> Multiply that across millions of Malaysian households — and this is not a convenience feature. **This is a tool that fights the cost-of-living crisis from the ground up.**"

[SLIDE 7B — SDG Alignment]

> "And beyond the individual — ValueTrack contributes to four UN Sustainable Development Goals.
>
> SDG 1 and 2: helping low-income households access affordable food and maximize aid. SDG 10: reducing inequality by giving everyone access to the same pricing intelligence. SDG 12: driving responsible, data-informed consumption.
>
> This is not just a grocery app. **This is financial empowerment infrastructure for Malaysia.**"

---

## Section 8: Entrepreneurship Opportunities (2:30) ⭐

[SLIDE 8A — Market Opportunity]

> "Now — why does this matter beyond the classroom?
>
> The Malaysian grocery retail market is worth **US$14.5 billion today**. By 2028, it hits **US$18.6 billion**. That is the arena we're entering.
>
> **77% of Malaysians** are already primed to use a tool like this — they're comparing prices manually right now. We are not creating demand. We are capturing demand that already exists.
>
> Layer on top of that: millions of aid recipients sitting on a **RM15 billion annual budget** with no smart guidance on how to spend it. That's a second underserved user base, handed to us by the government.
>
> Inflation isn't going away. Digital adoption is accelerating. The window to own this space is open — right now."

[SLIDE 8B — Revenue Models]

> "Five revenue streams. All unlocked by what ValueTrack already does.
>
> **Freemium B2C.** Free tier: price comparison, basic search. Premium at **RM4.99 a month**: ML predictions, price alerts, full analytics. In a market where 77% of users are already motivated to save money, a RM4.99 savings tool is an easy sell.
>
> **B2B Retail Analytics.** Every time a user builds a cart, compares stores, or logs a purchase — that's behavioural data. Basket composition. Price sensitivity. Brand preferences. That data is worth money to Aeon, Lotus's, Mydin, and every FMCG brand selling through them.
>
> **B2B In-App Advertising.** ValueTrack has a highly targeted, purchase-intent audience — people actively comparing grocery prices. That is premium ad inventory. Retailers and FMCG brands can reach users at the exact moment they are deciding what to buy — through targeted push notifications promoting deals, or sponsored placements on the app launch screen. Right user. Right moment. That's what makes it valuable.
>
> **Government Partnership.** The biggest opportunity. Become the official digital spending guidance layer for SARA and MyKasih. The infrastructure is already built. The government already wants recipients to spend aid wisely. We connect those two things.
>
> **Affiliate Commission.** Partner with supermarkets. ValueTrack drives cart decisions — supermarkets pay per conversion. Simple, scalable, and already done successfully by Trolley in the UK.
>
> Five streams. Zero of them require building something new."

[SLIDE 8C — Pre-Commercialization Readiness]

> "Let me be direct about where we stand.
>
> **ValueTrack is not a concept. It is a working product.**
>
> Cross-platform — Android, iOS, web. Live scraping from three major retailers. ML price predictions deployed and running. SARA spending guide functional. Spending analytics live. Admin portal operational. JWT authentication. Role-based access. Production Docker infrastructure.
>
> This is not a demo built for a presentation. This is a system built for real users.
>
> What comes next is execution, not invention. **App Store and Google Play submission. Expanding scrapers to Giant and 99 Speedmart. Official MySARA API integration. Premium tier rollout.**
>
> The foundation is done. The roadmap is clear. The only thing left is to ship."

[SLIDE 8D — Competitive Moat & Scalability]

> "Why can't someone just copy this?
>
> Three reasons.
>
> **The data flywheel.** Every spending log a user adds makes the recommendation engine smarter. Better recommendations bring more users. More users generate more data. It compounds — and competitors start from zero.
>
> **ML depth.** Our price predictions are trained on scraped retail data combined with official Malaysian government CPI data from OpenDOSM. Replicating that pipeline takes months. Getting it accurate takes longer.
>
> **Architecture scalability.** Adding a new retailer is one new Scrapy spider. Expanding to a new city is extending the location layer. The core platform doesn't change. We can be in Jakarta or Bangkok with the same codebase — ASEAN governments all run similar aid structures.
>
> ValueTrack is not just ready to commercialize. **It is built to scale.**"

---

## Section 9: Project Demonstration (5:00)

> "Enough talking. Let me show you."

---

### Part A: Mobile — Consumer View (3:00)

[SHOW: App home screen on mobile]

> "This is ValueTrack on mobile. I'm a consumer. I need to do my grocery shopping this week — and I want to be smart about it."

[SHOW: Search "cooking oil" → results from Aeon, Lotus's, Mydin appear side by side]

> "I'll start with something every household buys — cooking oil. One search. ValueTrack pulls live prices from Aeon, Lotus's, and Mydin simultaneously. No browser tabs. No manual checking. I can already see which store is cheapest today."

[SHOW: Tap into a product → price history chart appears → scroll down to ML prediction section]

> "But cheapest today doesn't always mean it's the right time to buy. I tap in — and here's the price history. This product has been fluctuating over the past few weeks.
>
> And scrolling down — ValueTrack's machine learning model gives me a price prediction. It's projecting the price will rise over the next four weeks. That tells me: don't wait. Buy now.
>
> That's not just information. That's a decision."

[SHOW: Set price drop alert — fill in target price, confirm]

> "But say I'm not convinced and I'd rather wait. I set a price drop alert at my target price. The moment it hits — I get notified. I don't have to remember to come back and check."

[SHOW: Navigate to Cart → items already in cart → go to Compare screen showing total cost per store]

> "Now here's where it gets interesting. I've been adding items throughout my shopping list — not just cooking oil, but rice, milk, eggs, several categories. ValueTrack has been calculating the total cost of this entire basket at every store.
>
> Here's the comparison. Lotus's is the cheapest for my full cart today — by a meaningful margin. One screen. I know exactly where to go.
>
> That's the smart basket. Not cheapest item by item — cheapest for everything I actually need."

[SHOW: Navigate to Aid tab → eligible items listed → tap Spending Guide → enter RM150 balance → smart plan appears with products and stores]

> "One more thing. I have a RM150 SARA balance to use this month. I open the Aid Guide.
>
> Every item eligible under the SARA program is already flagged. I don't need to guess or cross-reference a government list. I enter my balance — RM150 — and ValueTrack generates a spending plan. Here are the specific products I should buy, from which store, to get the most out of every ringgit of aid.
>
> This is the feature that doesn't exist anywhere else."

---

### Part B: Web — Admin View (2:00)

[SHOW: Switch to web browser → admin portal login page → log in]

> "Everything the consumer just experienced relies on clean, up-to-date data behind the scenes. That's where the admin portal comes in — web only, role-restricted."

[SHOW: API Health Dashboard — scraper status, API health, forecast worker all visible]

> "This is the health dashboard. At a glance — scraper status, API health, forecast worker, all system components. If anything breaks, admins see it here before any consumer feels it. The team doesn't wait for a user complaint. They know first."

[SHOW: Aid Item Eligibility page → toggle eligibility on/off for a product]

> "SARA eligibility rules change — new product categories get added, some get removed. Admins handle that here. One toggle. The change propagates instantly across the entire platform. The next consumer who opens the Aid Guide on their phone sees the updated list — no app update required, no delay."

[SHOW: Partner Store Eligibility page → list of supermarkets → edit one]

> "Same for partner stores. A new supermarket joins the SARA program — admins add it here. It appears immediately in the store locator on mobile.
>
> Consumer side. Admin side. Mobile. Web. Data pipeline. ML forecasting. Everything you've seen — it's one connected system, and it's running."

---

## Closing (last 10 seconds of demo)

> "ValueTrack. Shop smarter. Spend better. Built for Malaysia."

---

## Script Timing Reference

| Section | Word Count | Est. Time |
|---|---|---|
| Front Page | 35 | 0:20 |
| Introduction | 160 | 1:05 |
| Problem Statement | 245 | 1:35 |
| Objectives | 75 | 0:30 |
| Proposed Solution | 150 | 1:05 |
| System Module & Architecture | 285 | 2:00 |
| Impact & Benefits | 140 | 1:00 |
| Entrepreneurship | 450 | 3:00 |
| Demo narration | 290 | 2:00 + 3:00 visual |
| **Total** | **~1,830** | **~14:35** |

---

## Delivery Notes

- **"69.1%"** — say it, then pause a full second. Let it land before explaining it.
- **"That's the gap. ValueTrack is the solution."** — slow down, clear tone, slight pause before the next section.
- **Competitor matrix** — say "look at this table" and then go silent for 4–5 seconds. Let judges read it themselves.
- **"ValueTrack is not a concept. It is a working product."** — punch each sentence. Don't rush past this.
- **"Shop smarter. Spend better. Built for Malaysia."** — say it like a tagline. Clean stop.
- **Demo sections** — narrate like you're showing someone in person. Quick, confident. "Watch this." "Here." "Done."
- **Never fill silence with "um."** If you need a moment, pause. Silence reads as confidence.

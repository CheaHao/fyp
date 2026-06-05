# ValueTrack — PIXEL 2026 Presentation Script (Voiceover)

**Total runtime:** 15:00 · **Tool:** Remotion · **Voiceover:** recorded in post
**Pacing target:** about 150 words per minute. Lines are written to be read calmly; pause on each new on screen stat.

Legend: **[BEAT]** = on screen moment to sync to · *(pause)* = breath/hold.

---

## §1 — Front Page · 0:00–0:20

*(No voiceover. Logo animates in over the dark canvas; soft cinematic music swells. Hold on the ValueTrack lockup on its white chip, the tagline "Smart Purchase & Savings Assistant", and the student and supervisor bar.)*

---

## §2 — Introduction · 0:20–1:10

> **[BEAT: minus 69.1%]**
> "Between 1980 and 2024, Malaysians lost almost seventy percent of their food purchasing power. Almost seven in every ten ringgit, gone to inflation.
>
> **[BEAT: 95.1% to 67.9% bars]**
> And groceries bought for the home were hit the hardest. In just thirteen years, their real value fell from ninety five percent down to sixty eight. According to the Department of Statistics Malaysia, the squeeze is accelerating.
>
> **[BEAT: 77%]**
> So Malaysians fight back. Seventy seven percent now compare prices on every single grocery trip.
>
> **[BEAT: "But they're flying blind"]**
> But they're flying blind. Every app they use shows only today's price. Nothing more."

---

## §3 — Problem Statement · 1:10–2:40

> **[BEAT: RM 15 BILLION plus MyKasih]**
> "Start with government aid. Fifteen billion ringgit, allocated for STR and SARA in Budget 2026 alone. Yet not a single platform tells recipients where to spend it wisely.
>
> **[BEAT: The Pricing Gap, phone showing only today's price]**
> Then the pricing gap. Pick up any product and every app gives you one number, today's price. No history. No prediction. No way to know if it's a good deal or a rip off.
>
> **[BEAT: The Analytics Gap, locked dashboard]**
> And the deepest gap of all, spending analytics. Seeing what you actually spent, and being told how to spend less next month. It has never been built by any grocery platform. Anywhere.
>
> **[BEAT: Three gap cards flip red to green]**
> Three gaps. The aid gap. The pricing gap. The analytics gap. No platform closes all three.
>
> **[BEAT: "ValueTrack did it."]**
> ValueTrack did it."

---

## §4 — Objectives · 2:40–3:35

> **[BEAT: 01, forecast chart]**
> "Three gaps became three objectives. First, a pricing platform. Real time comparison, thirty day history, and Prophet machine learning predictions, so you know what to buy, where, and when.
>
> **[BEAT: 02, SARA balance allocation]**
> Second, an aid smart guide. Built for SARA and MyKasih recipients, with balance aware spending plans that stretch every single ringgit.
>
> **[BEAT: 03, donut plus trend]**
> And third, spending analytics. Post purchase insights, category breakdowns, monthly trends, and personalized savings. The first of its kind in Malaysia."

---

## §5 — Proposed Solution · 3:35–5:05

> **[BEAT: "Three gaps. Closed."]**
> "Here's how ValueTrack closes them.
>
> **[BEAT: Pricing Intelligence, phone plus checklist]**
> Pricing Intelligence. Search any product and compare Aeon, Lotus's and Mydin side by side, with thirty day history, Prophet ML predictions, drop alerts, and a smart basket that finds the cheapest store for your whole cart.
>
> **[BEAT: Aid Smart Guide]**
> The Aid Smart Guide. Purpose built for SARA and MyKasih, with balance aware plans, eligible item filtering, and a partner store map.
>
> **[BEAT: Spending Analytics]**
> And Spending Analytics. A monthly dashboard, category and store breakdowns, trend analysis, and recommendations tuned to how you actually shop.
>
> **[BEAT: Consumer plus Staff Portal roles]**
> One platform, with role based access. Consumers get the full experience on mobile and web. And a web only staff portal with three escalating tiers, Staff, Manager, and Admin, each unlocking more control.
>
> **[BEAT: Supported Retailers scene with logos]**
> Prices come from every major store, supported at launch across Aeon, Lotus's, Mydin, and Jaya Grocer."

---

## §6 — System Modules & Architecture · 5:05–7:10

> **[BEAT: System map, six modules around hub]**
> "Under the hood, ValueTrack is six modules working as one integrated system.
>
> **[BEAT: Module detail scenes 1 to 3]**
> Profile handles registration, JWT access and refresh tokens, role based guards, and bcrypt hashing. Price runs full text search, cross store comparison, Prophet forecasting, and alerts. Cart powers the smart basket solver and store locator. Financial Aid drives SARA and MyKasih eligibility, the balance planner, and partner map. Analytics records spending and generates recommendations. And Admin handles health monitoring, aid management, job control, and user management.
>
> **[BEAT: Architecture stack, Client / API / Worker / Data]**
> This is production grade, not a prototype. A React Native mobile app and a Next.js web app sit on top of a NestJS API with PostgreSQL and Drizzle, secured by JWT. Behind it, a decoupled worker layer runs BullMQ on Redis, with a Python Prophet microservice for forecasting.
>
> **[BEAT: Pipeline, Data Sources to BullMQ to PostgreSQL to Prophet to API]**
> And the data pipeline runs itself. Official OpenDOSM PriceCatcher data and supermarket websites feed into BullMQ. Jobs normalize prices into PostgreSQL, Prophet forecasts the trends, and the NestJS API serves it all to mobile and web.
>
> **[BEAT: "Zero manual intervention. Fully automated."]**
> Zero manual intervention. Fully automated."

---

## §7 — Impact & Benefits · 7:10–8:40

> **[BEAT: Saves Time]**
> "What does this change? It saves time, one search returns live prices across three supermarkets at once.
>
> **[BEAT: Saves Money]**
> It saves money, the smart basket finds the cheapest store for your entire cart, fifty to a hundred ringgit a month.
>
> **[BEAT: Smarter Planning]**
> It plans smarter, Prophet predictions tell you whether to buy now or wait.
>
> **[BEAT: Maximizes Aid]**
> It maximizes aid, a balance aware plan that stretches every ringgit of SARA and MyKasih support.
>
> **[BEAT: Post Purchase Intelligence]**
> And it delivers post purchase intelligence, the first grocery spending analytics tool in Malaysia.
>
> **[BEAT: 4.4 / 5 UAT]**
> We tested it with real users. ValueTrack scored four point four out of five, with ninety two percent rating features four or five.
>
> **[BEAT: SDG 1 plus SDG 2]**
> And the impact reaches further. SDG 1, No Poverty, helping aid recipients spend wisely. And SDG 2, Zero Hunger, surfacing the best price for every essential. Two global goals. One Malaysian platform."

---

## §8 — Entrepreneurship Opportunity · 8:40–10:40

> **[BEAT: Opportunity, three cards]**
> "The opportunity opens from every angle. Seventy seven percent already compare prices, that's ready demand for subscriptions. An eighteen point six billion dollar grocery market by 2028, room for B2B and ads. And fifteen billion ringgit in annual government aid, a channel for a B2G contract.
>
> **[BEAT: RM 4.99 pricing]**
> Every competitor is free, because none of them do what we do. For four ringgit ninety nine a month, less than a Starbucks, Premium unlocks ML predictions, the smart basket, the full aid planner, and spending analytics. It saves the average household fifty to a hundred ringgit.
>
> **[BEAT: Business Model Canvas]**
> The full business model is mapped, partners like Aeon, Lotus's, KPDNHEP and OpenDOSM; value built on saving money, maximizing aid, and smarter spending; four revenue streams against a lean, cloud based cost base.
>
> **[BEAT: Four revenue streams build the MRR bar, then hold]**
> Those four streams: subscriptions at roughly fifty thousand ringgit a month; in app ads at twenty five thousand; a government partnership worth twenty thousand; and B2B analytics at six thousand. Around one hundred thousand ringgit in monthly recurring revenue.
>
> **[BEAT: Moats, Data Flywheel / ML Depth / Architecture Scale]**
> And why can't someone just copy this? A data flywheel that compounds with every user. An ML pipeline built on years of dual source data. And an architecture ready to scale across the region. The advantage grows over time."

---

## §9 — Project Demonstration · 10:40–14:40

> **[BEAT: "Enough talking. Here is the platform."]**
> "Enough talking. Here is the platform.
>
> **[BEAT: 1 · Landing]**
> It opens to a clean home, trending products, twenty one categories, all live.
>
> **[BEAT: 2 · Search]**
> Search 'Maggi', and PostgreSQL full text search returns ranked results in under a second.
>
> **[BEAT: 3 · Product]**
> Open a product, and every supermarket's price sits side by side, with the cheapest store highlighted instantly, beside a thirty day history and a Prophet forecast.
>
> **[BEAT: 4 · Add plus Alert]**
> Add it to the cart, and set a price drop alert in two taps. The system watches the price for you.
>
> **[BEAT: 5 · Cart]**
> The cart holds three items across multiple supermarkets, ready to compare.
>
> **[BEAT: 6 · Smart Basket]**
> One tap compares the whole basket, and the smart basket finds your cheapest combination across every store.
>
> **[BEAT: 7 · Record Spending]**
> Record the spending, and it flows straight into analytics.
>
> **[BEAT: 8 · Analytics]**
> The dashboard shows the monthly total, a category breakdown, and a personalized insight on how to save more, the first tool of its kind anywhere.
>
> **[BEAT: 9 · Aid Guide]**
> And the Aid Guide: select SARA, and the MyKasih basket builder filters every eligible item by your balance.
>
> **[BEAT: Transition to Admin]**
> Now, the engine behind it all.
>
> **[BEAT: Admin Dashboard]**
> The admin dashboard monitors API health in real time, PostgreSQL active, Redis active, four BullMQ queues running.
>
> **[BEAT: Jobs & Queues]**
> And the pipeline runs on its own, OpenDOSM PriceCatcher and supermarket data ingested automatically. The system runs itself.
>
> **[BEAT: closing lockup]**
> One platform. Every role. Built for Malaysia."

---

## §10 — Outro · 14:40–15:00

> **[BEAT: ValueTrack logo plus tagline]**
> "ValueTrack. Shop smarter, spend better, built for Malaysia, and ready for what's next."

*(Music resolves and fades. Hold on logo and credits bar to 15:00.)*

---

### Production notes
- **Numbers spoken in words** in the script (for example "four ringgit ninety nine") so the read sounds natural. The on screen figures stay numeric.
- **Sync points** marked **[BEAT]** correspond to the animation entrances in each composition; record with the rendered video as reference, then place the audio.
- **Tone:** confident, warm, unhurried for §2 and §3 (the problem), brighter and faster for §5 and §9 (the product), assured for §8 (the business).
- **Citations:** the DOSM source line is on screen in §2; no need to read the full citation aloud. "According to the Department of Statistics Malaysia" is enough.
- **Theme:** the video uses a dark, modern tech look with electric orange accents and spring driven entrance animations throughout.

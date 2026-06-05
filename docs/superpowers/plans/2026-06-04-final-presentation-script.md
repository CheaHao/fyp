# ValueTrack — Final Presentation Script
# (Final of ValueTrack Presentation.pdf — 21 slides)

> **Reading pace:** ~140 words/minute | **Total time target:** ≤15 minutes
> **Format:** Word-for-word narration per slide. Slide cues marked [SLIDE X — Title].
> **Note on image slides:** Pages 4–8 are image-only. Narration is written to match their logical position in the flow — adjust if slide content differs.
> **Entrepreneurship** has no dedicated slide — delivered verbally across slides 21 and into the demo transition. Add a slide if time permits.
> **Tone:** Pitch energy throughout. Short sentences. Let numbers breathe. Confident delivery.

---

## Required Sections Coverage

| Video Guideline Section | Slides |
|---|---|
| Front Page | 1 |
| Introduction | 2–3 |
| Problem Statement | 2–3, 4–9 |
| Objectives | 10 |
| Proposed Solution | 11–13 |
| System Module & Architecture | 14–20 |
| Impact & Benefits | 21 |
| Entrepreneurship Opportunities | Verbal — during slide 21 |
| Project Demonstration | Screen recording after slide 21 |

---

## SLIDE 1 — Cover: ValueTrack (0:20)

> "My name is Cheng Chea Hao. This is **ValueTrack** — a smart purchase and savings assistant designed to help Malaysians shop smarter, spend better, and get more from every ringgit."

---

## SLIDE 2 — Inflation: The Vanishing Ringgit (0:45)

> "Let me start with the problem.
>
> In 2011, the purchasing power for home groceries stood at **95.1%**. By 2024, it had fallen to just **67.9%**. That's a collapse of more than 27 percentage points — in just 13 years.
>
> The ringgit buys less food today than it did a decade ago. And it's getting worse every year.
>
> This is not an abstract economic trend. This is felt at the supermarket counter, every single week, by millions of Malaysian households."

---

## SLIDE 3 — F&B: The Unavoidable Expenditure (0:40)

> "And here's what makes this particularly painful — food is not optional.
>
> Food and Beverages is the **third largest monthly expenditure** for Malaysian households. You cannot cut it out. You cannot defer it. Unlike a holiday or a luxury purchase, groceries happen every week whether you're ready or not.
>
> So Malaysians face a problem with no easy exit: costs are rising, purchasing power is falling, and the spending cannot stop.
>
> The question is — are they equipped to manage it? Right now, the answer is no."

---

## SLIDE 4 — [Image: Existing Solutions / Competitor Apps] (0:35)

> "So what tools exist today to help?
>
> There are apps. PriceCatcher, developed by the government. Hargapedia, a popular price comparison platform. MyKasih, which manages government financial aid. And international platforms like Trolley from the UK.
>
> On the surface, it looks like the problem is being addressed. But when you look closer — the picture is very different."

---

## SLIDE 5 — [Image: Competitor Features / Limitations] (0:35)

> "Every one of these apps solves part of the problem — but only part.
>
> Price comparison apps tell you what something costs today. But they cannot tell you whether that price is high or low compared to last month. They cannot tell you whether the price is about to drop next week.
>
> And government aid apps like MyKasih tell recipients which stores accept the aid and which product categories are eligible. But they give zero guidance on how to actually spend that balance wisely."

---

## SLIDE 6 — [Image: Comparison Table / Market Gaps] (0:40)

> "When we lay it all out side by side — local and international — one gap stands out above all others.
>
> **Not a single app — anywhere in the world — provides grocery spending analytics.**
>
> No platform helps users track how they've been spending after they shop. No platform tells them where their grocery budget actually goes. The entire market is focused on the pre-purchase decision. The post-purchase insight doesn't exist.
>
> That is the biggest untapped opportunity in this space."

---

## SLIDE 7 — [Image: Solution Overview / App Preview] (0:30)

> "ValueTrack is built to close all three gaps — in one platform.
>
> Pricing intelligence. Government aid guidance. And spending analytics — the feature the entire market is missing.
>
> Available on mobile for consumers, and on web for both consumers and administrators."

---

## SLIDE 8 — [Image: Feature Highlights / App Screenshots] (0:30)

> "These are not concepts. Everything you're about to see is built, deployed, and working.
>
> Price comparison across Aeon, Lotus's, and Mydin. Price history and machine-learning predictions. A smart basket that calculates total cart cost across every store. A SARA and MyKasih spending guide. And a full spending analytics dashboard — category breakdowns, trends, and recommendations."

---

## SLIDE 9 — Spending Analytics Gap (0:35)

> "Let me be specific about that analytics gap — because it matters.
>
> Existing applications in the market **lack category-level spending history and analytics** — and that directly limits informed purchasing decisions.
>
> When you don't know that 40% of your grocery budget goes to meat, or that you consistently overspend at one particular store — you cannot improve. You repeat the same pattern every month.
>
> ValueTrack breaks that cycle."

---

## SLIDE 10 — System Objectives (0:35)

> "ValueTrack is built around three precise objectives.
>
> **First** — a Pricing Platform with price comparison, price history, and machine-learning price prediction.
>
> **Second** — a MyKasih and SARA Spending Guide that assists aid recipients with budget allocation.
>
> **Third** — a Grocery Spending Analytics Dashboard based on past purchase behaviour.
>
> One gap each. One objective each. Zero overlap with anything that currently exists."

---

## SLIDE 11 — Main Stakeholders (0:25)

> "Two groups of users.
>
> **Malaysian consumers** — especially budget-conscious households who need to manage grocery costs and government aid effectively. This is the primary user base.
>
> And **administrators** — staff and managers who maintain data integrity, manage aid eligibility rules, and keep the system running reliably behind the scenes."

---

## SLIDE 12 — System Architecture (0:40)

> "The architecture supports both mobile and web — with full feature access on both platforms, and administrative controls restricted to the web.
>
> The backend is a **NestJS REST API** connected to **PostgreSQL 17**. Async workloads — forecasting, scraping orchestration, price alert notifications — are handled by a separate **NestJS Worker** using BullMQ and Redis, fully decoupled from the API so heavy jobs never block the user experience.
>
> The machine learning layer is a standalone **Python microservice** running Prophet and ETS ensemble models — isolated from the API entirely."

---

## SLIDE 13 — Cross-Platform Support (0:40)

> "On the client side — **React Native Expo** for mobile, **Next.js** for web. Both share TypeScript interfaces from the monorepo, which means the API contract is always consistent across platforms.
>
> The web platform serves both consumer-facing features and the administrative portal. The mobile app covers all consumer modules.
>
> Role-based access enforced by JWT guards ensures consumers and admins each see exactly what they're supposed to — nothing more.
>
> All components are containerized. The entire system deploys with a single Docker Compose command."

---

## SLIDES 14–20 — System Decomposition (2:00 total, ~17 seconds each)

> "ValueTrack is structured across six functional modules. Let me walk through each one."

---

**[SLIDE 14 — System Decomposition: Overview]**

> "The system decomposition shows six modules across web and mobile. Profile Management handles authentication. Price Management is the core pricing engine. Cart Management enables smart basket comparison. Financial Aid Management serves SARA recipients. Spending Analytics provides post-purchase intelligence. And Administrative Management handles system oversight — web only."

---

**[SLIDE 15 — System Decomposition: Price Management]**

> "Price Management is the core of the platform. It powers product search using PostgreSQL full-text search, cross-store price comparison, full price history charts, and machine-learning price predictions using a Prophet and ETS ensemble model. Price drop alerts notify users automatically when a target price is hit."

---

**[SLIDE 16 — System Decomposition: Cart Management]**

> "Cart Management lets users build a virtual shopping list and compare the total cost of that entire basket across every supported store simultaneously — in a single database call. Not item by item. The full cart. Users see exactly which store is cheapest for their specific list."

---

**[SLIDE 17 — System Decomposition: Financial Aid Management]**

> "Financial Aid Management is built specifically for SARA and MyKasih recipients. Eligible items are filtered from the product database against current aid rules. Users enter their available balance, and the system generates a smart spending plan — which products to buy, from which store, to maximize every ringgit of aid."

---

**[SLIDE 18 — System Decomposition: Spending Analytics]**

> "Spending Analytics is the feature that doesn't exist anywhere else. Users log purchases and the dashboard visualizes their grocery spending over time — by month, by category, by store. Trend analysis and personalized recommendations help users make better decisions next time."

---

**[SLIDE 19 — System Decomposition: Profile Management]**

> "Profile Management handles secure registration, login, and password recovery using a JWT access and refresh token pattern. Role-based guards distinguish Consumer from Admin at the controller level — not buried in business logic."

---

**[SLIDE 20 — System Decomposition: Administrative Management]**

> "Administrative Management is web-only, restricted by role guards. Admins monitor the health of every system component in real time — scraper status, API health, forecast worker. They also manage SARA aid eligibility rules and partner store records. One update here propagates instantly across every consumer-facing surface."

---

## SLIDE 21 — Sustainable Development Goals (1:30)

> "ValueTrack contributes to two United Nations Sustainable Development Goals directly.
>
> **SDG 1 — No Poverty.** By assisting the utilization of government financial aid, ValueTrack helps programs like MyKasih achieve greater impact in supporting low-income households. An aid recipient who knows exactly what to buy and where gets more value from the same ringgit.
>
> **SDG 2 — Zero Hunger.** Price comparison and spending guidance features help households maintain access to food under rising grocery costs. When budgets are tight, making every purchase count matters.
>
> But the impact of ValueTrack extends beyond individual families.

---

### Entrepreneurship — Delivered Verbally Here (1:30)

> "Let me talk about what this means commercially — because ValueTrack is not just a functional system. It is a commercially viable product.
>
> The Malaysian grocery retail market is worth **US$14.5 billion today**, growing to **US$18.6 billion by 2028**. **77% of Malaysians** already compare prices actively — that is a massive, motivated user base.
>
> ValueTrack has five revenue streams. A **freemium B2C model** at RM4.99 per month for premium features — ML predictions, alerts, full analytics. **B2B retail analytics** — selling anonymized basket and behaviour data to retailers and FMCG brands. **In-app advertising** — targeted push notifications and sponsored splash screens to a purchase-intent audience at decision time. A **government partnership** — becoming the official digital guidance layer for SARA and MyKasih. And an **affiliate commission model** with supermarkets on a cost-per-conversion basis.
>
> The infrastructure is built. The product is working. The next steps are App Store submission, scraper expansion to Giant and 99 Speedmart, and premium tier rollout.
>
> ValueTrack is production-ready. It is built to scale."

---

## Project Demonstration — Screen Recording (5:00)

> "Let me show you."

---

### Part A: Mobile — Consumer View (3:00)

[SHOW: App home screen on mobile]

> "This is ValueTrack on mobile. I'm a consumer planning my weekly grocery shopping."

[SHOW: Search "cooking oil" → results from Aeon, Lotus's, Mydin appear side by side]

> "I search for cooking oil. One search — live prices from Aeon, Lotus's, and Mydin, side by side. No browser tabs. No manual checking."

[SHOW: Tap product → price history chart → scroll to ML prediction]

> "Cheapest today doesn't mean it's the right time to buy. I tap in — here's the price history. And below that, the machine learning prediction. It's projecting the price will rise over the next four weeks. That tells me: buy now. That's a decision."

[SHOW: Set price drop alert → confirm]

> "If I want to wait anyway — I set a price drop alert. The moment it hits my target, I'm notified. I don't have to remember to check."

[SHOW: Navigate to Cart → items already added → Cart Compare screen showing totals per store]

> "Now the smart basket. I've built my full grocery list — multiple categories. ValueTrack calculates the total cost at every store simultaneously. Lotus's wins today. One screen. I know where to go."

[SHOW: Aid tab → eligible items listed → Spending Guide → enter RM150 → plan appears]

> "And I have a RM150 SARA balance. I open the Aid Guide. Every eligible item is already flagged. I enter my balance — and ValueTrack generates a spending plan. Exactly which products. Exactly which store. Maximum value from every ringgit of aid.
>
> This is the feature that doesn't exist anywhere else."

---

### Part B: Web — Admin View (2:00)

[SHOW: Web admin login → portal dashboard]

> "Everything the consumer just experienced depends on clean, up-to-date data. That's what the admin portal manages — web only, role-restricted."

[SHOW: API Health Dashboard — all components visible]

> "The health dashboard. Every system component at a glance — scraper status, API health, forecast worker. The team sees a problem before any user feels it."

[SHOW: Aid Item Eligibility page → toggle a product]

> "SARA eligibility rules change regularly. One toggle here — the update propagates instantly. Every consumer sees the updated list in real time. No app update. No delay."

[SHOW: Partner Store management page → edit a store]

> "Same for partner stores. A new supermarket joins the program — one action here, live everywhere on mobile.
>
> Consumer side. Admin side. Mobile. Web. Data pipeline. Machine learning. One connected system — built, running, and ready."

---

## Closing

> "ValueTrack. Shop smarter. Spend better. Built for Malaysia."

---

## Script Timing Reference

| Slide(s) | Content | Est. Time |
|---|---|---|
| 1 | Cover | 0:20 |
| 2 | Inflation / purchasing power | 0:45 |
| 3 | F&B unavoidable expenditure | 0:40 |
| 4–6 | Existing solutions + market gap | 1:50 |
| 7–8 | Solution overview | 1:00 |
| 9 | Spending analytics gap | 0:35 |
| 10 | Objectives | 0:35 |
| 11 | Stakeholders | 0:25 |
| 12–13 | Architecture | 1:20 |
| 14–20 | System decomposition (7 slides) | 2:00 |
| 21 | SDG + Entrepreneurship (verbal) | 3:00 |
| Demo | Screen recording | 5:00 |
| **Total** | | **~17:50 → trim to 15:00** |

---

## Trimming to 15 Minutes

At your speaking pace (~190 wpm), the above runs ~14:30. If it runs over, trim in this order:

1. **Slides 4–6** — cut one of the three to 15 seconds (image slides can be quick)
2. **System Decomposition (14–20)** — reduce from ~17s to ~12s per slide, skip minor detail
3. **Entrepreneurship verbal section** — trim to the 3 revenue streams you want to emphasize most (B2C, B2B ads, Government)
4. **Demo** — cut the price alert setup (saves ~20s)

---

## Delivery Notes

- **Slide 2** — pause after "67.9%". Let it land.
- **Slide 9** — say "breaks that cycle" with a beat of silence after. Clean transition.
- **Slides 14–20** — move briskly. These are visual — your narration is the glue, not the content.
- **Entrepreneurship** — shift to pitch energy here even though there's no new slide. Treat it like you just walked into an investor meeting.
- **Demo** — conversational. Narrate like you're showing a friend. No silence longer than 2 seconds.
- **Never say "um" or "as you can see."** Pause instead.

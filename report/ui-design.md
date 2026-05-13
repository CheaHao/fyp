# User Interface Design

## Overview

ValueTrack is a React Native mobile application built with Expo, targeting both iOS and Android. The UI is implemented using a combination of NativeWind (Tailwind CSS for React Native) and a custom design system defined in `apps/mobile/lib/theme.ts`. The application supports both light and dark modes, adapting automatically to the device's system colour scheme.

---

## Design System

### Colour Palette

The primary brand colour is a green scale (`#2B8A3E` in light mode, `#40C057` in dark mode), chosen to convey freshness and value. The full token set includes:

| Token | Light Mode | Dark Mode |
|---|---|---|
| `primary` | `#2B8A3E` | `#40C057` |
| `background` | `#FFFFFF` | `#0F172A` |
| `surface` | `#F9FAFB` | `#1E293B` |
| `text` | `#111827` | `#F9FAFB` |
| `textSecondary` | `#6B7280` | `#9CA3AF` |
| `priceDown` | `#059669` | `#34D399` |
| `priceUp` | `#DC2626` | `#F87171` |
| `destructive` | `#DC2626` | `#F87171` |

Price movement is communicated through a dedicated semantic colour pair: green for price decreases and red for increases, making cost changes immediately scannable.

### Typography

A structured type scale is defined with named roles:

| Role | Size | Weight |
|---|---|---|
| `h1` | 28px / 700 | Page titles |
| `h2` | 22px / 600 | Section headings |
| `h3` | 18px / 600 | Card headings |
| `body` | 16px / 400 | General content |
| `bodySemibold` | 16px / 600 | Emphasis |
| `caption` | 13px / 400 | Supporting text |
| `small` | 11px / 400 | Metadata, timestamps |
| `price` | 20px / 700 | Price display |
| `tabLabel` | 11px / 500 | Bottom tab labels |

### Spacing and Radius

Spacing follows an 8-point scale (`xs: 4`, `sm: 8`, `md: 12`, `lg: 16`, `xl: 20`, `2xl: 24`, `3xl: 32`, `4xl: 48`). Border radii range from `sm: 6` to `full: 999`, with cards typically using `lg: 12` to `xl: 16` and pill-shaped badges using `full`.

### Shadows

Three shadow levels (`sm`, `md`, `lg`) are defined for iOS-style elevation, with matching Android `elevation` values. Cards use `md` or `lg` shadows to create a layered, depth-aware layout.

### Reusable UI Components

A shared component library lives in `apps/mobile/components/ui/`:

- **Button** — primary, outline, and ghost variants with loading state and optional icon
- **Input** — labelled text field with inline error display
- **Card** — surface container with optional padding and elevation
- **Badge** — status indicator with `success`, `default`, and other variants
- **ProductCard** — image, name, category, price, and aid-eligibility badge
- **SearchBar** — styled search input with clear affordance
- **PriceText** — formatted Malaysian Ringgit display in `sm`, `md`, and `lg` sizes
- **Skeleton** — loading placeholder with configurable dimensions
- **EmptyState** — icon, title, description, and optional action button
- **Avatar** — initials-based user avatar
- **Divider** — horizontal separator

---

## Navigation Structure

The app uses Expo Router with a file-based routing structure. Navigation is split into two stacks:

### Authentication Stack (`/(auth)`)

Presented when the user is not signed in. Contains:

- **Login** — email and password form with Zod validation, "Forgot password" link, and a link to registration
- **Register** — account creation form
- **Forgot Password** — email entry to trigger a reset
- **Reset Password** — new password entry via a deep-link token
- **Onboarding** — post-registration preference setup (dietary tags, search radius, location consent)

### Main Tab Stack (`/(tabs)`)

A bottom tab bar with five visible tabs:

| Tab | Icon | Description |
|---|---|---|
| Home | House | Featured products carousel and category browser |
| Aid | Heart | Government aid programme listings |
| Analytics | Bar chart | Spending analytics and history |
| Alerts | Bell | Price alert rules (with unread badge) |
| Profile | User | Account info, preferences, and sign-out |

Additional screens are accessible via stack navigation from within tabs:

- `/product/[id]` — product detail
- `/cart/[id]` — cart management
- `/cart/compare/[id]` — price comparison
- `/carts` — cart list (hidden tab)
- `/search` — product search (hidden tab)
- `/alerts/[id]` and `/alerts/create` — alert detail and creation
- `/aid/[id]` — aid programme detail
- `/stores/map` and `/stores/[id]` — store locator
- `/spending/[id]` — spending transaction detail
- `/notifications` — notification inbox
- `/preferences` — user preferences

---

## Screen-by-Screen Design

### Home Screen

The home screen is a scrollable feed with a custom header. The header contains the ValueTrack logo on the left and icon buttons for the cart (with item count badge) and notifications (with unread count badge) on the right.

Below the header, a tappable `SearchBar` navigates to the full search screen. The main content is divided into two sections:

**Trending Products Carousel** — A horizontally scrollable `FlatList` of `RecentPurchaseCard` components. Each card is approximately 68% of the screen width and features a large product image (or emoji fallback), product name, category chip, and price. Cards auto-scroll every 3 seconds and include pagination dots. Aid-eligible products display a pink "MyKasih" badge overlaid on the image.

**Categories Browser** — An alphabetically grouped list of product categories, rendered inside a rounded card with a "View all" action. Each letter group is its own sub-card with a circular letter badge. Individual category rows show the category name, optional parent name, and a circular arrow icon. A skeleton loading state is shown while categories are fetching.

### Search Screen

A full-screen search interface with a `SearchBar` and a filter toggle button. Tapping the filter button opens a `SearchFilterPanel` slide-up panel where the user can select a category and an aid programme. Active filter count and labels are shown below the search bar.

Results are displayed in a two-column grid of `ProductCard` components with infinite scroll pagination. An empty state is shown when fewer than two characters have been typed and no filters are active.

### Product Detail Screen

A scrollable detail view for a single product. Key sections:

- **Product header card** — product image (with fallback icon), name, brand, category, current price range across all supermarkets, last-updated timestamp, and a disclaimer notice
- **Prices Across Supermarkets** — an accordion list sorted by lowest price. Each row shows the supermarket name, a proportional price bar (green for best, fading toward neutral for more expensive), the lowest price, and a "BEST" badge on the cheapest option. Expanding a row reveals nearby stores within 15 km, each showing store name, address, and distance
- **30-Day Price History** — an SVG line chart with gridlines, Y-axis price labels, and X-axis date labels. High and low values for the period are displayed below the chart
- **Price Predictions** — forecast cards for 7, 14, and 30-day horizons, each showing predicted price and a trend icon (up, down, or stable)
- **Add to Cart** — a sticky bottom button that adds the product to the user's active cart

### Cart Screen

A `SectionList` view divided into two sections: available items and unavailable items. The screen automatically requests location permission on mount and checks product availability within the configured radius.

Available items are rendered using `CartItemRow` components with quantity controls. Unavailable items are shown in a red-tinted section with a warning header, a radius info banner, and per-item delete buttons. A "Remove All" action clears all unavailable items at once.

A sticky bottom bar contains the "Compare Prices" button, which is disabled while availability is being checked or unavailable items remain.

### Price Comparison Screen

The most complex screen in the app. After fetching the user's location, it calls the cart comparison API and presents up to three option cards:

- **Cheapest** (green accent) — lowest total cost
- **Nearest** (indigo accent) — closest stores
- **Fewest Stops** (sky blue accent) — minimum number of stores to visit

Each option card shows the strategy title, subtitle, total cost, total distance, and trade-off indicators (e.g. "+RM 2.50" or "+3 km" relative to the optimal option). Within each card, stores are listed as accordions. Expanding a store reveals the individual product assignments with prices.

Tapping a product row opens a bottom-sheet modal showing that product's price across all supermarkets in the comparison.

A sticky footer shows the selected option summary and a "Record Spending" button that saves the purchase to the spending history and clears the cart.

### Aid Screen

Lists government aid programmes. The SARA (Sumbangan Asas Rahmah) programme is promoted as a hero card at the top with a wallet icon, programme name, and description. Other programmes are listed as standard cards with a heart icon and chevron.

The aid programme detail screen (`/aid/[id]`) renders the `SaraSummary` component, which shows:

- An accordion list of eligible supermarkets with logos and "Eligible" badges
- A "Map" button to open the store locator
- The **MyKasih Basket Builder** — a filter form (supermarket, category, dietary tags, budget) that calls an AI recommendation endpoint and returns a suggested basket with total cost, remaining budget, and an "Add All to Cart" button

### Analytics Screen

A tabbed screen with three views: **Analytics**, **History**, and **Tips**.

**Analytics tab** — A horizontal month selector scrolls up to six months. The selected month shows:
- A summary card with total spend, month-over-month comparison (percentage change with up/down arrow)
- A weekly spending trend SVG line chart with interactive data points
- A pie chart of spending by category (top 5 + "Others")
- A category breakdown list with percentage bars; tapping a category opens a bottom sheet with individual transactions
- A supermarket breakdown list; tapping a supermarket opens a bottom sheet with store-level transaction history

**History tab** — Transactions grouped by date, each showing store name, supermarket logo, total amount, and item list. Tapping a transaction opens an inline editor to correct quantities and unit prices.

**Tips tab** — AI-generated savings recommendations (cheaper store, price drop timing, cheaper alternatives, optimal cart store) rendered as `RecommendationCard` components with a "Generated at" timestamp and a refresh button.

### Alerts Screen

A `FlatList` of `AlertRuleCard` components. Each card shows:
- Product image or placeholder icon
- Product name and alert condition (e.g. "Notify me below RM 5.90")
- Active/Paused badge and cooldown duration
- Creation date
- A toggle switch to enable or disable the alert
- Edit and delete actions in a footer row

An empty state with a "Create Alert" button is shown when no rules exist.

### Notifications Screen

A `FlatList` of notification cards. Unread notifications have a green left border and a "NEW" badge. Each card shows the notification title, body, metadata chips (supermarket names, price direction and value), and a relative timestamp. A "Mark as read" button appears on unread items. A "Read all" header action marks all notifications read at once.

### Profile Screen

A simple scrollable screen with a centred avatar (initials-based), display name, and email. Below a divider, two card groups contain menu items:

- **Preferences** — navigates to the preferences screen
- **Store Locator** — navigates to the map view
- **Sign Out** — triggers a confirmation alert before logging out

### Preferences Screen

Mirrors the onboarding screen's layout. Dietary preference options are rendered as toggleable cards with a checkbox, label, and description. Search radius is selectable via preset chips (5, 10, 20 km) or a free-text numeric input. Changes are saved with a "Save Changes" button.

---

## Interaction Patterns

**Pull-to-refresh** is implemented on all list screens using `RefreshControl`.

**Skeleton loading** is used on the home screen's category section to prevent layout shift during data fetching.

**Empty states** use a consistent `EmptyState` component with an icon, title, description, and optional action button.

**Confirmation dialogs** (`Alert.alert`) are used before destructive actions: deleting alert rules, removing cart items, and signing out.

**Optimistic UI** is not used; mutations await server confirmation before updating the UI.

**Accessibility** — interactive elements use `accessibilityRole` and `accessibilityLabel` props. `hitSlop` is applied to small touch targets to meet minimum tap area requirements.

**Keyboard handling** — forms use `KeyboardAvoidingView` with platform-appropriate behaviour (`padding` on iOS, no adjustment on Android).

---

## Responsive Behaviour

Layout dimensions are derived from `Dimensions.get('window').width` to adapt to different screen sizes. The product carousel card width is set to 68% of the screen width, and the search results grid calculates column width dynamically based on available space minus padding and gap. The safe area insets from `react-native-safe-area-context` are respected on all screens with fixed bottom bars.

---

## Narrative Description

ValueTrack's user interface is designed around a single guiding principle: make price information easy to act on. Every screen is oriented toward helping the user either discover a price, compare it, or understand how their spending relates to it. The visual language reinforces this by using green as the primary brand colour — a colour associated with savings and positive financial outcomes — and by reserving red exclusively for price increases and destructive actions, so the meaning of colour is never ambiguous.

The design system is built as a set of named tokens rather than hard-coded values. Colours, spacing, typography, and shadows are all defined centrally in a theme file and consumed through a `useTheme` hook. This means the entire application adapts to the device's light or dark mode preference without any per-screen logic. In dark mode, backgrounds shift to a deep slate palette and the primary green lightens slightly to maintain contrast, while price-movement colours shift to softer emerald and rose tones that are easier on the eyes in low-light conditions. The result is a UI that feels native to both modes rather than simply inverting colours.

The authentication flow is intentionally minimal. The login screen presents the ValueTrack logo, a tagline, and two form fields. Validation errors appear inline beneath each field rather than in a separate alert, keeping the user's attention on the form. After registration, new users are guided through an onboarding screen that collects dietary preferences, a search radius, and location consent. These preferences directly influence which products are surfaced and how availability is checked, so collecting them upfront avoids a confusing first experience. Users who prefer to skip can do so and configure preferences later from the profile screen.

Once authenticated, the user lands on the home screen, which serves as a discovery surface. The custom header keeps the logo prominent while surfacing two frequently needed actions — the cart and notifications — as icon buttons with live count badges. The search bar below the header is tappable but not editable in place; tapping it navigates to the dedicated search screen, which keeps the home screen uncluttered. The trending products carousel occupies the upper portion of the scrollable content. Cards are wide enough to feel immersive — roughly two-thirds of the screen width — and auto-scroll at a gentle pace, pausing when the user interacts. Each card shows a product image or an emoji fallback derived from the product name, the price, and a category label. Products that qualify for the MyKasih government aid programme carry a pink badge, making eligibility visible at a glance without requiring the user to navigate away. Below the carousel, categories are grouped alphabetically into letter-indexed sub-cards. This structure makes it easy to jump to a known category without scrolling through a flat list, and the skeleton loading state ensures the layout does not shift when data arrives.

The search screen is where most product discovery happens. The filter panel slides up from the bottom and allows the user to narrow results by category or by aid programme eligibility. The active filter state is summarised in a single line below the search bar, so the user always knows what constraints are applied. Results render in a two-column grid that loads more items as the user scrolls, keeping the initial load fast while making the full catalogue accessible.

The product detail screen is the most information-dense view in the application. It is structured as a vertical sequence of cards, each addressing a different question a price-conscious shopper might have. The first card answers "what does this product cost right now and where?" by showing the price range across all supermarkets and, on expansion, the specific stores within 15 kilometres. The price bar visualisation within each supermarket row gives an immediate sense of relative cost without requiring the user to mentally compare numbers — the longest green bar is the cheapest option, and a "BEST" badge removes any remaining ambiguity. The second card answers "how has the price moved recently?" through a 30-day line chart. The third answers "where is the price likely to go?" through short-term forecast cards. This layered structure means a user who only wants the current price can read the first card and stop, while a user making a more considered purchase decision can continue reading.

The cart and price comparison screens form the core transactional flow. The cart screen is notable for its automatic availability check: as soon as the user's location is resolved, the app silently queries which cart items are stocked at nearby stores and separates unavailable items into a visually distinct red section. This prevents the user from arriving at the comparison screen only to discover that some items cannot be fulfilled. The comparison screen itself presents the results of a server-side optimisation as three named strategies. Rather than showing raw data and asking the user to interpret it, the screen names each strategy — Cheapest, Nearest, Fewest Stops — and shows the trade-offs between them in plain terms. A user who chooses "Nearest" can see exactly how much more they will spend compared to "Cheapest", and vice versa. The accordion structure within each option card lets the user drill into which specific items are assigned to which store, and a bottom-sheet modal provides a per-product price comparison across all supermarkets in the result set. Once the user selects a strategy and taps "Record Spending", the purchase is logged to their spending history and the cart is cleared in a single action.

The aid screen reflects the application's social purpose. The SARA programme is given a hero treatment at the top of the screen because it is the most widely relevant aid programme for the target user base. The MyKasih Basket Builder embedded within the programme detail screen is a particularly considered feature: it takes the user's budget, dietary preferences, and preferred supermarket as inputs and returns a curated basket of eligible products that fits within the budget. The user can then add the entire basket to their cart with a single tap, reducing the friction between discovering aid eligibility and acting on it.

The analytics screen is designed for reflection rather than real-time decision-making. The month selector at the top makes it easy to compare spending across periods. The pie chart and category breakdown give a high-level view of where money is going, while the weekly trend chart reveals patterns within a month — for example, whether spending spikes at the start of the month when groceries are restocked. The history tab provides a chronological record that doubles as a correction interface: tapping a transaction opens an editor where the user can fix quantities or unit prices if they were recorded incorrectly. The tips tab surfaces AI-generated recommendations that are specific to the user's actual spending patterns, such as identifying a cheaper supermarket for their most frequently purchased items.

The alerts and notifications screens work together to close the loop between price monitoring and action. Alert rules are created with a target price and direction, and the card design makes the condition immediately readable. The toggle switch on each card allows the user to pause an alert without deleting it, which is useful for items that are temporarily out of budget consideration. When an alert fires, the notification appears in the notifications screen with colour-coded chips showing the direction of the price movement and the observed price relative to the target. Unread notifications are visually distinguished by a green left border and a "NEW" badge, and the "Read all" action in the header allows the user to clear the badge count without opening each notification individually.

Throughout the application, the interaction model is conservative and predictable. Destructive actions always require confirmation. Loading states are communicated through activity indicators or skeleton placeholders rather than leaving the screen blank. Empty states explain why content is absent and offer a direct path to creating it. Forms validate inline and surface errors close to the relevant field. These choices reflect a design philosophy that prioritises clarity and trust over novelty, which is appropriate for an application that handles financial information and purchasing decisions.

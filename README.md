# Shopizo — Modern E-Commerce Platform with AI Customer Support

> **“Discover More. Shop Smarter.”**

Shopizo is a full-stack, responsive modern e-commerce web platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, **PostgreSQL**, and an integrated **AI Customer Support Concierge (“Shopizo Assistant”)**.

---

## 🌟 Key Features

### 1. Brand Identity & Design
- **Original Visual Identity**: Vibrant modern color palette, micro-animations, glassmorphism, responsive navigation.
- **Mobile-First Responsive Layout**: Optimized across mobile phones, tablets, and desktop displays.
- **Homepage Showcase**:
  - Live announcement bar with coupon promos and free express delivery meter.
  - Dynamic Hero banner with call-to-actions and showcase products.
  - Curated category cards for 7 departments (Electronics, Fashion, Footwear, Home & Kitchen, Beauty, Accessories, Books).
  - Filterable featured catalog with Hot Deals, Trending, and Top-Rated ★4.8+ tabs.
  - Verified buyer customer reviews and trust badges.
  - Newsletter subscription with instant promo code delivery.

### 2. Product Catalogue & Smart Search
- **Faceted Search & Filter**:
  - Search by keywords, brand, or tags with live autocomplete dropdown suggestions.
  - Filter by category, price range (Min/Max ₹), customer rating (★4.5+, ★4.0+, ★3.5+), brand, and stock status.
  - Sort by Price: Low to High, Price: High to Low, Rating, Popularity, and Newest.
  - Pagination controls.
- **Product Details**:
  - Image gallery with interactive thumbnail switcher.
  - Variant selectors (Color, Size, Material).
  - Real-time stock status indicator.
  - Full technical specifications table.
  - Verified customer reviews with star ratings and timestamps.
  - Related product recommendations.

### 3. Shopping Cart & Multi-Step Checkout
- **Authoritative Server Validation**: Never trusts client-submitted prices or stock quantities; all prices and totals are calculated strictly on the server from the database.
- **Free Express Shipping Progress Meter**: Visual meter indicating how much more is needed to unlock free express shipping (Free on orders above ₹999).
- **Active Coupon Engine**:
  - `SHOPIZO10`: 10% off on orders above ₹999 (Max ₹500)
  - `WELCOME500`: Flat ₹500 off on orders above ₹2,499
  - `SUPERDEAL20`: 20% festive discount up to ₹1,000 on orders above ₹1,500
- **Checkout & Payments**:
  - Saved delivery address selector with default badge or new address form.
  - Online payment through **Razorpay** (UPI, cards, netbanking, wallets) or Cash on Delivery (COD). Shopizo never sees card or bank details.
  - Online orders hold their stock for 30 minutes while the customer pays; unpaid orders are cancelled automatically and their stock and coupon released.
  - Payments are confirmed server-side (signature check plus fetching the payment from Razorpay) and by signed webhooks; cancelling a paid order refunds it through Razorpay.
  - Automatic inventory decrement and order creation with unique `#SHP-2026-XXXXXXXX` references.
  - Confetti celebration confirmation screen with live shipment tracking links.

### 4. Order Management & Tracking
- **Order Lifecycle States**:
  - `PENDING` → `CONFIRMED` → `PROCESSING` → `SHIPPED` → `OUT_FOR_DELIVERY` → `DELIVERED`
  - Cancellations (`CANCELLED`) and Returns (`RETURN_REQUESTED` / `RETURNED` / `REFUNDED`).
- **Live Shipment Stepper**: Visual progress tracker with carrier (`Shopizo Express`), AWB tracking numbers, and chronological event logs.
- **Self-Service Actions**:
  - Cancel order with reason selection (available before dispatch).
  - Request return within the 7-day delivery window.

### 5. AI Customer Support Assistant (“Shopizo Assistant”)
- **Floating 24/7 Concierge Widget**: Accessible from every page with unread badge and quick suggested questions.
- **Natural-Language Catalog Search**:
  - Understands requests like *"Find wireless headphones under ₹2,000"* or *"Recommend running shoes"*.
  - Queries the live Prisma database and embeds interactive product cards with prices, ratings, and view links.
- **Live Order Tracking**:
  - Understands *"Where is my order #SHP-2025-9821?"*.
  - Verifies account ownership and embeds live shipment timeline cards directly inside chat.
- **Self-Service Returns & Cancellations**:
  - Checks eligibility rules against policy and executes cancellations or returns with customer confirmation.
- **Store Policy Knowledge Base**:
  - Instant answers on delivery charges, return windows, warranty terms, and active coupons.
- **How the assistant works** (`src/lib/ai/llmAgent.ts`):
  - The LLM chooses tools (`search_products`, `list_my_orders`, `get_order_tracking`, `propose_order_action`, `create_support_ticket`, `get_store_policy`) and writes the reply; results render as cards.
  - Tools enforce sign-in and order ownership themselves, so a prompt cannot reach another customer's data.
  - The model can never cancel or return an order: it can only propose one. The customer presses **Confirm** in the chat, which calls the authenticated `/api/orders/[id]/cancel` or `/return` endpoint.
  - Without `GROQ_API_KEY`, or if Groq errors or times out (20 s), the rule-based router in `agent.ts` answers instead.
- **Human-Agent Escalation**:
  - *"Talk to human support"* creates a formal support ticket with a unique reference (e.g. `TCK-XXXX`), assigns priority, and routes it to the staff dashboard.

### 6. Customer Support Agent Desk (`/support-dashboard`)
- Restricted to `STAFF` and `ADMIN` roles.
- Ticket triage queue filtered by status (`OPEN`, `IN_PROGRESS`, `WAITING_ON_CUSTOMER`, `RESOLVED`, `CLOSED`) and priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`).
- Full conversation history with customer order context sidebar.
- Dual-mode messaging: Public customer replies and private internal staff notes.
- One-click status updates and ticket reopen capabilities.

### 7. Administrative Console (`/admin`)
- Restricted to `ADMIN` role.
- Real-time business metrics: Gross sales, total orders, customer accounts, and open support tickets.
- 7-day revenue trend chart and inventory low-stock alerts.
- Product catalog CRUD: Add new products with image URLs, manage prices, and adjust inventory.
- Order fulfillment: Dispatch orders, update statuses, and trigger automated shipment tracking events.
- Promo coupon manager: Create custom discount codes and monitor usage counts.

---

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router), React 19, TypeScript |
| **Styling** | Tailwind CSS v4, Lucide React Icons |
| **Database & ORM** | PostgreSQL 17 (Docker for local dev) with Prisma ORM 7 and versioned migrations |
| **Authentication** | JWT cookie-based session management, bcryptjs password hashing |
| **AI Integration** | Groq SDK tool-calling agent (`openai/gpt-oss-120b`, override with `GROQ_MODEL`), with a keyword-based fallback when no key is set or the API is unavailable |
| **Analytics Charts** | Recharts Responsive Bar Charts |
| **Notifications** | Sonner toast notifications |

---

## 🔐 Demo Accounts

Quick-login buttons are available on `/login`:

| Role | Email | Password | Access Level |
|---|---|---|---|
| **Demo Customer** | `rahul.sharma@example.com` | `password123` | Browsing, shopping cart, checkout, order tracking, wishlist |
| **Support Lead** | `support@shopizo.com` | `staff123` | Support Agent Desk (`/support-dashboard`) |
| **Administrator** | `admin@shopizo.com` | `admin123` | Full Admin Console (`/admin`) & Support Desk |

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: v20.19 or higher (v24.x tested)
- **Docker Desktop** (runs the local PostgreSQL database)

### 2. Installation
```bash
cd shopizo
npm install          # also generates the Prisma client into src/generated/prisma
cp .env.example .env # then set JWT_SECRET and (optionally) GROQ_API_KEY
```

### 3. Database
```bash
npm run db:up      # start PostgreSQL 17 in Docker on localhost:5434
npm run db:deploy  # apply the migrations in prisma/migrations
npm run db:seed    # demo catalogue, users, orders and tickets (wipes existing data first)
```
Other commands: `npm run db:down` (stop the container; data is kept in a Docker volume), `npm run db:studio` (browse data), and `npm run db:migrate -- --name <change>` after editing `prisma/schema.prisma` (creates a new migration).

The database URL lives in `.env` and is read by `prisma.config.ts` (Prisma 7). The app connects through the `@prisma/adapter-pg` driver adapter with a connection pool (`DATABASE_POOL_MAX`, default 10).

### 4. Running the Application
```bash
npm run dev   # http://localhost:3000 (or the next free port)
```

### 5. Online Payments (Razorpay)
Without Razorpay keys the store offers Cash on Delivery only. To take online payments:

1. In the [Razorpay Dashboard](https://dashboard.razorpay.com), switch to **Test Mode** and generate API keys. Put them in `.env` as `RAZORPAY_KEY_ID` (`rzp_test_...`) and `RAZORPAY_KEY_SECRET`, then restart.
2. Pay with Razorpay's [test cards and UPI IDs](https://razorpay.com/docs/payments/payments/test-card-details/) (e.g. UPI `success@razorpay`).
3. For deployment, add a webhook (Dashboard → Webhooks) to `https://<your-domain>/api/payments/razorpay/webhook` with events `payment.captured`, `payment.authorized`, `payment.failed` and `order.paid`, and set `RAZORPAY_WEBHOOK_SECRET` to its secret. This confirms payments even when a customer closes the tab mid-payment. Webhooks can't reach `localhost`; locally, payments are confirmed by the browser and by the sweep below.
4. Set `CRON_SECRET` and have a scheduler call `POST /api/cron/payments` with `Authorization: Bearer <CRON_SECRET>` every 5 minutes. It cancels unpaid orders past their 30-minute window (checking with Razorpay first) and retries any refund Razorpay refused. Checkout also runs it, but the scheduler keeps stock moving on quiet days.

Use `rzp_live_` keys only in production; the server refuses to start with live keys anywhere else.

### 6. Tests
```bash
npm test            # unit + integration tests (needs the Docker database running)
npm run test:evals  # live AI assistant evals (needs GROQ_API_KEY; uses your Groq quota)
```
Each test run creates its own temporary `shopizo_test_*` database on the Docker server, applies the migrations, and drops it afterwards; the development database is never touched. Set `TEST_DATABASE_SERVER_URL` to use another Postgres server (e.g. in CI).

---

## 📂 Project Structure

```
shopizo/
├── prisma/
│   ├── schema.prisma       # Database models: User, Order, Product, Ticket, etc.
│   ├── migrations/         # Versioned SQL migrations (prisma migrate)
│   └── seed.ts             # Realistic demo catalog & order lifecycle seed
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Homepage (Hero, collections, deals, reviews)
│   │   ├── layout.tsx                  # Root layout, providers, assistant widget
│   │   ├── products/                   # Catalog browsing, faceted search, details
│   │   │   ├── page.tsx                # Catalog with search & sidebar filters
│   │   │   └── [slug]/page.tsx         # Product detail, variants, gallery, reviews
│   │   ├── cart/page.tsx               # Cart drawer, quantity controls, free shipping meter
│   │   ├── checkout/                   # Checkout flow & test card simulator
│   │   │   ├── page.tsx                # Multi-step checkout
│   │   │   └── confirmation/page.tsx   # Order confirmed screen with tracking links
│   │   ├── orders/                     # Customer order history & tracking
│   │   │   ├── page.tsx                # Order history list
│   │   │   └── [id]/page.tsx           # Order tracking stepper & cancellation/return
│   │   ├── account/page.tsx            # Customer profile & addresses
│   │   ├── wishlist/page.tsx           # Saved products
│   │   ├── login/page.tsx              # Login with demo quick-fill
│   │   ├── register/page.tsx           # Signup
│   │   ├── support-dashboard/page.tsx  # Staff Support Desk for ticket triage
│   │   ├── admin/page.tsx              # Administrator console & analytics
│   │   └── api/                        # Next.js API Routes (Auth, Products, Cart, Orders, AI, Admin)
│   ├── components/
│   │   ├── layout/                     # Navbar, AnnouncementBar, Footer
│   │   ├── support/                    # ShopizoAssistant floating AI concierge
│   │   └── ui/                         # ProductCard, Badges, Modals
│   ├── context/                        # React Contexts: Auth, Cart, Wishlist
│   └── lib/
│       ├── prisma.ts                   # Prisma client singleton
│       ├── auth.ts                     # JWT & bcrypt authentication
│       ├── utils.ts                    # Formatters (INR Currency, Dates, Classnames)
│       └── ai/                         # AI Knowledge Base, Tools, and Agent Orchestrator
└── tests/
    └── verify-app.js                   # Automated test suite (23/23 tests passed)
```

---

## 🛡️ Security & Reliability
- **Strict Server Re-computation**: Subtotals, shipping thresholds, coupon deductions, and totals are computed authoritative on the server.
- **Cardholder Data Privacy**: Card details in test mode are never persisted in plain text or raw storage.
- **Access Control**: Role-based routing enforces authorization for Customer (`CUSTOMER`), Staff (`STAFF`), and Administrator (`ADMIN`) endpoints.

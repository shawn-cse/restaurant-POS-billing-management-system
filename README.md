# UrbanBite — Restaurant POS & Billing Management System

**UrbanBite (`Dhaka` branch · `Rd no. 324 Dhaka`)** is a full-stack, offline-first restaurant POS, billing, self-ordering, kitchen display (KDS), live customer display, inventory & recipe tracking, unified AM/PM attendance scheduling, marketing, and accounting management system.

**Tech Stack:** Next.js 16 · React 19 · TypeScript · NestJS 12 · Prisma 6 · SQLite · pnpm

---

## Application Links (Local Development / Self-Hosted)

| Screen / Portal | URL | Audience & Purpose |
| :--- | :--- | :--- |
| **Homepage** | [http://localhost:3000/](http://localhost:3000/) | Restaurant landing portal, Customer Self-Order QR & direct Staff Login |
| **Staff Login** | [http://localhost:3000/login](http://localhost:3000/login) | Role-based login (`admin`, `cashier1`, `kitchen1`, `waiter1`) + Self-Order QR |
| **Customer Self-Order (QR / Link)** | [http://localhost:3000/customer/order](http://localhost:3000/customer/order) | Guest ordering without login: photo-rich menu across 7 categories, Dine-in available table or Takeaway, Cash or Online Pay — routed straight to Kitchen (`/order` redirects here) |
| **Customer Display Board** | [http://localhost:3000/customer-display](http://localhost:3000/customer-display) | Live Preparing (with order ID, customer/table & live prep countdown timer) / Ready to Collect status board & Self-Order QR |
| **POS Terminal** | [http://localhost:3000/pos](http://localhost:3000/pos) | Cashier & waiter billing: photo menu cards, send unpaid bill directly to Kitchen, add more food/regenerate bill anytime, collect payment via Cash / Card / Bank |
| **Orders Sheet** | [http://localhost:3000/orders](http://localhost:3000/orders) | Fast compact spreadsheet queue (newest first), payment status & CSV export |
| **Kitchen Display (KDS)** | [http://localhost:3000/kds](http://localhost:3000/kds) | Live Main Kitchen ticket board with editable **Prep Timer** synced live to Customer Display |
| **Tables & Reservations** | [http://localhost:3000/tables](http://localhost:3000/tables) | Live floor map, 1-click Mark Available, occupied/reserved table lock & reservation bookings |
| **Inventory & Recipes** | [http://localhost:3000/inventory](http://localhost:3000/inventory) | Recipe-linked automatic stock deduction per dish, Shopping List, Purchase Orders, Suppliers & Waste logs |
| **Attendance & Team** | [http://localhost:3000/attendance](http://localhost:3000/attendance) | Unified Weekly Office Schedule (Sat–Fri + AM/PM hours), Excel-style attendance sheet, leave & payroll |
| **Customers** | [http://localhost:3000/customers](http://localhost:3000/customers) | Phone-indexed customers (auto-updates latest name) & order history |
| **Feedback & Complaints** | [http://localhost:3000/feedback](http://localhost:3000/feedback) | Excel-style Admin sheet for food ratings & complaints (`Review` / `Solved`) with document attachments |
| **Marketing** | [http://localhost:3000/marketing](http://localhost:3000/marketing) | Coupons (`URBAN10`, `SEAFOOD150`, `THAI20`), Happy Hour & Campaigns |
| **Reports & Accounting** | [http://localhost:3000/reports](http://localhost:3000/reports) | Streamlined daily sales, category/item analytics, food cost, Excel/PDF/CSV exports & live Accounting |
| **Backend API** | [http://localhost:4001/api/v1](http://localhost:4001/api/v1) | NestJS REST API & WebSockets |

---

## Staff Role Accounts

| Role | Access Scope | Username | Email | Password |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Admin** | Full access: Dashboard, POS, Orders, Tables, Inventory, Team, Accounting, Reports & Settings | `admin` | `admin@gmail.com` | `abc123` |
| **Cashier** | POS Billing, Orders, Open Bills, Tables, Customers, Discounts & Sales Summary | `cashier1` | `cashier1@gmail.com` | `abc123` |
| **Kitchen Staff** | Kitchen Display (KDS), Prep Timer Management & Production Recording | `kitchen1` | `kitchen1@gmail.com` | `abc123` |
| **Waiter** | POS Order Taking, Tables (mark available), Reservations & Bill Printing | `waiter1` | `waiter1@gmail.com` | `abc123` |

---

## Menu Categories & Order Flow

- **7 Curated Categories (with food photography):** *Thai Cuisine*, *Deshi Khabar*, *Italian Kitchen*, *Korean Specials*, *Seafood Specials*, *Cakes & Pastries*, and *Drinks & Beverages* (38 dishes total, each linked to Kitchen recipes and inventory stock).
- **Direct Kitchen & Flexible Billing:**
  - Customer self-orders (`/customer/order`) generate a short **6-character alphanumeric Order ID** (e.g. `UB4K82`) and go straight to Kitchen (`/kds`).
  - Staff POS orders (`/pos`) go directly to Kitchen with an open **Unpaid** bill — items can be added and bills reprinted/regenerated anytime, then settled via Cash, Card, or Bank Transfer.
  - Kitchen staff set/update the live **Prep Timer** (`10m` / `15m` / `20m` / `30m` or custom minutes) shown in real time on `/customer-display`.

---

## Smart Automated Runner (Windows)

The easiest way to run the project is via the Windows runner (`run-project.bat` / `run-project.ps1`):

```powershell
.\run-project.bat
```

Or run PowerShell directly with optional flags:

```powershell
.\run-project.ps1
```

### How the Smart Runner Works
- **First Run:** Checks Node.js (`>=24.15.0` or `26+`) & `pnpm`, verifies internet access, downloads dependencies (`pnpm install`), initializes `apps/backend/.env` and `apps/backend/data/urbanbite.db`, seeds the **UrbanBite (`Dhaka`)** menu, recipes, accounts, operations, marketing, and reports data, builds all workspace packages, starts the servers, and automatically opens **`http://localhost:3000/login`** in your default browser.
- **2nd+ Run (Fast & Offline-Ready):** Detects whether dependencies and builds are already cached and unchanged — **skips re-downloading resources (`pnpm install`) and skips unnecessary rebuilds**, validates `[ONLINE]` / `[OFFLINE]` connectivity cleanly, checks port ownership before starting, prints all direct links, and opens your default browser automatically.
- **Offline Protection:** If required packages are missing while offline, throws a clear actionable message to connect to the internet before running setup; once installed, offline startups and builds work without internet access.

### Runner Options
| Option | Effect |
| :--- | :--- |
| `.\run-project.bat -Order` | Opens the Customer Self-Order portal (`http://localhost:3000/customer/order`) in the browser |
| `.\run-project.bat -Prod` | Runs using pre-built Next.js & NestJS production builds instead of dev watch mode |
| `.\run-project.bat -ForceInstall` | Forces `pnpm install` even if the lockfile hash matches |
| `.\run-project.bat -ForceBuild` | Forces a full `pnpm build` before starting |
| `.\run-project.bat -NoBrowser` | Starts servers without opening a browser tab |
| `.\run-project.bat -DryRun` | Runs connectivity, dependency, database, and build checks without starting servers |

---

## Manual Setup & CLI Commands

### Prerequisites (Windows)
```powershell
winget install -e --id OpenJS.NodeJS.LTS
npm install -g pnpm
node -v
pnpm -v
```

### First-Time Setup & Run
```powershell
pnpm install
pnpm build
pnpm dev
```

### Tests & Verification
```powershell
pnpm test
pnpm --filter @urbanbite/web typecheck
pnpm --filter @urbanbite/backend typecheck
```

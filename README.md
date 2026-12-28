# UrbanBite — Restaurant POS & Billing Management System

**UrbanBite** (`Road No 123, Dhaka`) is a full-stack, offline-first restaurant POS, billing, self-ordering, kitchen display (KDS), customer display, inventory & recipe tracking, HR/attendance scheduling, marketing/loyalty, and online payment management system.

**Tech Stack:** Next.js 16 · React 19 · TypeScript · NestJS 12 · Prisma 6 · SQLite · SSLCommerz · pnpm

---

## Application Links (Local Development / Self-Hosted)

| Screen / Portal | URL | Audience & Purpose |
| :--- | :--- | :--- |
| **Homepage** | [http://localhost:3000/](http://localhost:3000/) | Restaurant landing portal, Staff & Admin sign-in, Customer Self-Order QR & links |
| **Staff Login** | [http://localhost:3000/login](http://localhost:3000/login) | Role-based login + quick access to Self-Order QR & Customer Display |
| **Customer Self-Order (QR / Link)** | [http://localhost:3000/customer/order](http://localhost:3000/customer/order) | Guest ordering without login: Dine-in available table select or Takeaway, Cash or Online Pay (`/order` redirects here) |
| **Customer Display Board** | [http://localhost:3000/customer-display](http://localhost:3000/customer-display) | Live Preparing / Ready to Collect order status board, Self-Order QR & POS cart mirror |
| **POS Terminal** | [http://localhost:3000/pos](http://localhost:3000/pos) | Cashier & waiter billing, open QR/cash bills, phone-based customer lookup, loyalty points to Taka redemption |
| **Orders Sheet** | [http://localhost:3000/orders](http://localhost:3000/orders) | Fast compact spreadsheet queue (newest first), self-order approval, payment status & CSV export |
| **Kitchen Display (KDS)** | [http://localhost:3000/kds](http://localhost:3000/kds) | Live Main Kitchen ticket board synced with Orders & Customer Display |
| **Tables & Reservations** | [http://localhost:3000/tables](http://localhost:3000/tables) | Live floor map, 1-click Mark Available, occupied/reserved table lock & reservation bookings |
| **Inventory & Recipes** | [http://localhost:3000/inventory](http://localhost:3000/inventory) | Recipe-linked stock deduction per food order, Shopping List, Purchase Orders, Suppliers & Waste logs |
| **Team & Attendance** | [http://localhost:3000/attendance](http://localhost:3000/attendance) | Weekly Office Schedule (Sat–Fri + office hours), clock-in/out punctuality, leave & payroll |
| **Customers** | [http://localhost:3000/customers](http://localhost:3000/customers) | Phone-indexed customers (auto-updates latest name), order history & Loyalty Points → Taka balance |
| **Feedback & Complaints** | [http://localhost:3000/feedback](http://localhost:3000/feedback) | Excel-style Admin sheet for customer feedback, complaints, food ratings & uploaded documents (Mark Solved) |
| **Marketing & Loyalty** | [http://localhost:3000/marketing](http://localhost:3000/marketing) | Coupons (`URBAN10`, `SEAFOOD150`), Happy Hour, Campaigns & Loyalty Points conversion |
| **Payment Gateways** | [http://localhost:3000/settings/payment-gateways](http://localhost:3000/settings/payment-gateways) | Enable/disable SSLCommerz online payment for self-orders (cash/bank counter settlements always active) |
| **Backend API** | [http://localhost:4001/api/v1](http://localhost:4001/api/v1) | NestJS REST API & WebSockets |

---

## Staff Role Accounts

| Role | Access Scope | Username | Email | Password |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Admin** | Full access: Dashboard, POS, Orders, Tables, Inventory, Team, Accounting, Reports & Settings | `admin` | `admin@gmail.com` | `abc123` |
| **Cashier** | POS Billing, Orders, Open Bills, Tables, Customers, Discounts & Sales Summary | `cashier1` | `cashier1@gmail.com` | `abc123` |
| **Kitchen Staff** | Kitchen Display (KDS), Order Acceptance & Production Recording | `kitchen1` | `kitchen1@gmail.com` | `abc123` |
| **Waiter** | POS Order Taking, Tables (mark available), Reservations & Bill Printing | `waiter1` | `waiter1@gmail.com` | `abc123` |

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
- **First Run:** Checks Node.js (`>=24.15.0` or `26+`) & `pnpm`, verifies internet access, downloads dependencies (`pnpm install`), initializes `apps/backend/.env` and `apps/backend/data/urbanbite.db`, seeds the **UrbanBite** menu, recipes, accounts, operations, marketing, and reports data, builds all workspace packages, starts the servers, and automatically opens **`http://localhost:3000/login`** in your default browser.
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
pnpm dev
pnpm test
pnpm --filter @urbanbite/web typecheck
pnpm --filter @urbanbite/backend typecheck
```

---

## Payment Gateway Setup (SSLCommerz)

- SSLCommerz is pre-configured during database initialization (`storeId`: `pos6b19658728c1e`) and can be enabled or disabled from **Settings → Online Payment** (`http://localhost:3000/settings/payment-gateways`).
- When SSLCommerz is completed by a customer on `/customer/order`, the callback validates `val_id` server-to-server, settles the bill (`Paid`), and moves the order cleanly to Admin **Orders → New (to accept)** to send to the kitchen — with instant **Pay Cash at Counter** fallback if online payment is disabled or unavailable.

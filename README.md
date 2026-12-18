# UrbanBite — Restaurant POS & Billing Management System

**UrbanBite** (`Road No 123, Dhaka`) is a full-stack, offline-first restaurant POS, billing, self-ordering, kitchen display (KDS), customer display, marketing/loyalty, and online payment management system.

**Tech Stack:** Next.js 16 · React 19 · TypeScript · NestJS 12 · Prisma 6 · SQLite · SSLCommerz · pnpm

---

## Application Links (Local Development / Self-Hosted)

| Screen / Portal | URL | Audience & Purpose |
| :--- | :--- | :--- |
| **Homepage** | [http://localhost:3000/](http://localhost:3000/) | Restaurant landing portal, staff sign-in, Customer Self-Order QR & links |
| **Staff Login** | [http://localhost:3000/login](http://localhost:3000/login) | Role-based login + quick access to Self-Order QR & Customer Display |
| **Customer Self-Order (QR / Link)** | [http://localhost:3000/order](http://localhost:3000/order) | Guest ordering without login: Dine-in table select or Takeaway, Cash or Online Pay |
| **Customer Display Board** | [http://localhost:3000/customer-display](http://localhost:3000/customer-display) | Live Preparing / Ready order status board, Self-Order QR, POS cart & payment mirror |
| **POS Terminal** | [http://localhost:3000/pos](http://localhost:3000/pos) | Cashier & waiter billing, open QR/cash bills, phone-based customer lookup, split/partial pay |
| **Kitchen Display (KDS)** | [http://localhost:3000/kds](http://localhost:3000/kds) | Live kitchen ticket board (Main Kitchen, incoming acceptance, Paid / Pay Cash status) |
| **Customers** | [http://localhost:3000/customers](http://localhost:3000/customers) | Customer profiles identified by phone number (auto-updates latest name), order history & points |
| **Marketing & Loyalty** | [http://localhost:3000/marketing](http://localhost:3000/marketing) | Coupons (sample: `URBAN10`), Happy Hour rules, Campaigns & Loyalty Points settings |
| **Payment Gateways** | [http://localhost:3000/settings/payment-gateways](http://localhost:3000/settings/payment-gateways) | Configure SSLCommerz Sandbox / Live credentials, test connection, review online payments |
| **Backend API** | [http://localhost:4001/api/v1](http://localhost:4001/api/v1) | NestJS REST API & WebSockets |

---

## Demo Login Accounts

| Role | Portal | Username | Email | Password |
| :--- | :--- | :--- | :--- | :--- |
| **Owner** | Dashboard, POS & Settings | `admin` | `admin@gmail.com` | `abc123` |
| **Cashier** | POS, Open Bills & Billing | `cashier1` | `cashier1@gmail.com` | `abc123` |
| **Kitchen Staff** | Kitchen Display (KDS) | `kitchen1` | `kitchen1@gmail.com` | `abc123` |
| **Waiter** | Tables & Orders | `waiter1` | `waiter1@gmail.com` | `abc123` |

---

## Smart Automated Runner (Windows)

The easiest way to run the project is via the smart Windows runner (`run-project.bat` / `run-project.ps1`):

```powershell
.\run-project.bat
```

Or run PowerShell directly with optional flags:

```powershell
.\run-project.ps1
```

### How the Smart Runner Works
- **First Run:** Checks Node.js (`>=24.15.0` or `26+`) & `pnpm`, verifies internet access, downloads dependencies (`pnpm install`), initializes `apps/backend/.env` and `apps/backend/data/urbanbite.db`, seeds the **UrbanBite** menu & accounts, builds all workspace packages, starts the servers, and automatically opens **`http://localhost:3000/login`** in your default browser.
- **2nd+ Run (Fast & Offline-Ready):** Detects whether dependencies and builds are already cached and unchanged — **skips re-downloading resources (`pnpm install`) and skips unnecessary rebuilds**, validates `[ONLINE]` / `[OFFLINE]` connectivity cleanly, checks port ownership before starting, prints all direct links, and opens your default browser automatically.
- **Offline Protection:** If required packages are missing while offline, throws a clear actionable message to connect to the internet before running setup; once installed, offline startups and builds work without internet access.

### Runner Options
| Option | Effect |
| :--- | :--- |
| `.\run-project.bat -Order` | Opens the Customer Self-Order portal (`http://localhost:3000/order`) in the browser |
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

### Reopen / Run Tests
```powershell
pnpm dev
pnpm test
pnpm --filter @urbanbite/web typecheck
pnpm --filter @urbanbite/backend typecheck
```

---

## Payment Gateway Setup (SSLCommerz Sandbox)

- SSLCommerz Sandbox is pre-configured in **Test (`TEST`) Mode** during database seeding (`storeId`: `pos6b19658728c1e`) and can be managed from **Settings → Payment Gateways** (`http://localhost:3000/settings/payment-gateways`).
- Self-orders and POS checkout links validate server-side via SSLCommerz API and provide automatic **Pay Cash at Counter / Waiter** fallback if the online payment gateway is unavailable or declined.

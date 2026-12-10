# Urban Bite — Restaurant POS & Management System

Urban Bite is a web-based restaurant POS, billing, and management system. Staff manage tables, orders, payments, and kitchen tickets (KDS); guests order via QR or kiosk; and owners manage menus, inventory, payroll, and reports.

**Tech Stack:** Next.js · React · TypeScript · NestJS · Prisma · SQLite · pnpm

## Demo Login

Open the [UrbanBite homepage](http://localhost:3000) and choose **Customer sign in** or **Staff sign in** in the upper-right corner. The same homepage is available through [`/home`](http://localhost:3000/home) and [`/urbanbite`](http://localhost:3000/urbanbite).

| Role | Portal | Username | Email | Password |
| :--- | :--- | :--- | :--- | :--- |
| Owner | Dashboard & POS | `admin` | `admin@gmail.com` | `abc123` |
| Cashier | POS & Billing | `cashier1` | `cashier1@gmail.com` | `abc123` |
| Kitchen Staff | Kitchen Display (KDS) | `kitchen1` | `kitchen1@gmail.com` | `abc123` |
| Waiter | Tables & Orders | `waiter1` | `waiter1@gmail.com` | `abc123` |
| Customer | [Delivery storefront](http://localhost:3000/shop/demo-branch) | `customer1` | `customer1@example.com` | `abc123` |

The demo customer signs in from the delivery storefront using either the username or email. The backend creates this account on startup in local development. Enable **Open storefront** for the demo branch in **Online Orders** to browse its pictured menu and test ordering.

## Prerequisites (Windows)

Install Node.js 24 LTS (or Node.js 26+) using Windows Package Manager:

```powershell
winget install -e --id OpenJS.NodeJS.LTS
```

Reopen your terminal and install pnpm globally:

```powershell
npm install -g pnpm
```

Verify the installed Node.js version:

```powershell
node -v
```

Verify the installed pnpm version:

```powershell
pnpm -v
```

## First Time Project Run

Install all dependencies, build shared types, and generate Prisma Client:

```powershell
pnpm install
```

Start both the backend API server and the frontend development server (automatically creates `apps/backend/.env`, initializes `apps/backend/data/urbanbite.db`, applies migrations, and seeds starter accounts and menu):

```powershell
pnpm dev
```

Open the application in your browser: [http://localhost:3000](http://localhost:3000)

## Customer delivery storefront

Customers select **Order food** on the homepage, visit `/shop` to choose a branch, or open a branch's direct `/shop/<branchId>` link. They can browse the published menu, create a delivery account, check their postal code, and review the server-calculated total before paying through SSLCOMMERZ. **Customer sign in** also provides access to existing orders when a branch has paused ordering.

Add or edit dishes in **Menu** for the branch. Active dishes in active categories marked **Show on website** appear automatically in the branch's customer menu. Use **Online Orders → Open customer menu** to preview it. The basket stays in the current browser tab across refreshes and uses current menu prices and options. Customers can resume an unpaid checkout from **My orders**.

1. Run `pnpm dev` to apply the migrations locally. Set `STOREFRONT_RESTAURANT_ID`, `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, and `SSLCOMMERZ_MODE=sandbox` in `apps/backend/.env`. The demo restaurant ID is `demo-restaurant`. Keep the store password server-side.
2. For local sandbox testing, set `PUBLIC_BASE_URL=http://localhost:3000`. Browser returns and server-side payment checks work locally. For a link customers can open, set `PUBLIC_BASE_URL` to the public HTTPS origin of the Next.js server and make `/api/v1/storefront/ssl/return` and `/api/v1/storefront/ssl/ipn` reachable. Set the merchant IPN URL to `/api/v1/storefront/ssl/ipn` on that origin. Keep the backend private behind your proxies and set `TRUST_PROXY` to their hop count. Public deployments should set `COOKIE_SECURE=true`, disable demo bootstrapping, and rotate or deactivate any existing demo staff credentials.
3. In the dashboard, open **Online Orders**, add active **Delivery zones** with Bangladesh postal codes, and select **Open storefront**. Share the customer menu link shown in that section. The default is staff confirmation. An admin can enable automatic confirmation for verified payments when stock is available.
4. Create riders with the existing **Delivery Staff** role and assign them to the branch. Staff assign paid, confirmed orders in **Online Orders**. Riders use `/rider` to record pickup, delivery, or a failed attempt. Customers see the latest kitchen and rider status in **My orders**.
5. For live transactions, use live credentials and set `SSLCOMMERZ_MODE=live`. Register the backend's public outbound IP with SSLCOMMERZ for the refund API. Allow sandbox checkouts and refunds to settle before switching credentials or mode. [SSLCOMMERZ integration guide](https://developer.sslcommerz.com/doc/v4/)

Verified payments enter the POS sales ledger. Confirmation sends kitchen tickets and deducts tracked recipe, direct, and combo inventory. Before any kitchen ticket reaches **Preparing**, customers and authorized staff can cancel for a full refund. If confirmation had already deducted stock, cancellation restores the original consumption. After preparation begins, self-service cancellation and storefront refunds close. An unpaid checkout expires after 30 minutes. If payment is later verified for a closed checkout, it is queued for a refund.

The refund worker checks SSLCOMMERZ for settlement. If a request needs review, staff can confirm the full refund in the merchant dashboard and attach its refund reference in **Online Orders**. The **Storefront sales and refunds** report shows gross payments, settled refunds, and net by date.

## Reopen the Project

Start the backend API and frontend development servers (existing database records are preserved):

```powershell
pnpm dev
```

Open the application in your browser: [http://localhost:3000](http://localhost:3000)

## Rebuild the Project

Stop any running server with `Ctrl + C`, then sync dependencies and database setup:

```powershell
pnpm install
```

Compile the production builds for both the server and client:

```powershell
pnpm build
```

Start the servers again after rebuilding:

```powershell
pnpm dev
```

Open the application in your browser: [http://localhost:3000](http://localhost:3000)

## Automated Project Runner (Windows)

Run the full setup, build, and startup automatically (installs missing prerequisites, installs dependencies, builds the project, retries once on failure, and starts the servers):

```powershell
.\run-project.bat
```

Or run the PowerShell script directly:

```powershell
.\run-project.ps1
```

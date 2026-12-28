# UrbanBite — Restaurant POS & Billing Management System

**UrbanBite (`Dhaka` · `Rd no. 324 Dhaka`)** is a full-stack restaurant POS, billing, self-ordering, kitchen display (KDS), live customer display, inventory, attendance, marketing, and accounting system.

**Tech Stack:** Next.js 16 · React 19 · TypeScript · NestJS 12 · Prisma 6 · SQLite · SSLCommerz · pnpm

---

## Application Links

| Screen / Portal | URL |
| :--- | :--- |
| **Homepage** | [http://localhost:3000/](http://localhost:3000/) |
| **Staff Login** | [http://localhost:3000/login](http://localhost:3000/login) |
| **Customer Self-Order (QR / Link)** | [http://localhost:3000/customer/order](http://localhost:3000/customer/order) |
| **Customer Display** | [http://localhost:3000/customer-display](http://localhost:3000/customer-display) |
| **POS Terminal** | [http://localhost:3000/pos](http://localhost:3000/pos) |
| **Orders Sheet** | [http://localhost:3000/orders](http://localhost:3000/orders) |
| **Kitchen Display (KDS)** | [http://localhost:3000/kds](http://localhost:3000/kds) |
| **Backend API** | [http://localhost:4001/api/v1](http://localhost:4001/api/v1) |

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

```powershell
.\run-project.bat
```

Or run PowerShell directly:

```powershell
.\run-project.ps1
```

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

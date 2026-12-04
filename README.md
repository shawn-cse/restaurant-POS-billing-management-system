# Urban Bite — Restaurant POS & Management System

Urban Bite is a web-based restaurant POS, billing, and management system. Staff manage tables, orders, payments, and kitchen tickets (KDS); guests order via QR or kiosk; and owners manage menus, inventory, payroll, and reports.

**Tech Stack:** Next.js · React · TypeScript · NestJS · Prisma · SQLite · pnpm

## Demo Login

| Role | Portal | Username | Email | Password |
| :--- | :--- | :--- | :--- | :--- |
| Owner | Dashboard & POS | `admin` | `admin@gmail.com` | `abc123` |
| Cashier | POS & Billing | `cashier1` | `cashier1@gmail.com` | `abc123` |
| Kitchen Staff | Kitchen Display (KDS) | `kitchen1` | `kitchen1@gmail.com` | `abc123` |
| Waiter | Tables & Orders | `waiter1` | `waiter1@gmail.com` | `abc123` |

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

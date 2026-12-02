# Urban Bite — Restaurant POS & Management System

Urban Bite is a web-based restaurant POS, billing, and management system. Cashiers and servers manage tables, dine-in/takeaway orders, and payments; kitchen staff track tickets on the Kitchen Display System (KDS); guests order via QR tables or self-service kiosks; and owners manage menus, inventory, staff, payroll, and reports.

**Tech Stack:** Next.js · React · TypeScript · NestJS · Prisma · SQLite · pnpm

## Demo Login

| Role | Portal | Username | Email | Password |
| :--- | :--- | :--- | :--- | :--- |
| Owner | Dashboard & POS (`/login`) | `admin` | `admin@gmail.com` | `abc123` |

*(Seeded via `pnpm --filter @urbanbite/backend prisma:seed`, or register a new owner account at `/signup` on first run.)*

## Prerequisites (Windows)

Install **Node.js 24 LTS** in PowerShell, then reopen your terminal and install **pnpm**:

```powershell
winget install -e --id OpenJS.NodeJS.LTS
```

```powershell
npm install -g pnpm
node -v
pnpm -v
```

*(No administrator privileges, Docker, or separate database installation required.)*

## First Run

Open the project folder in VS Code and run:

```powershell
pnpm install
pnpm dev
```

- Automatically creates `apps/backend/.env`, generates Prisma Client, initializes the local SQLite database at `apps/backend/data/urbanbite.db`, and applies migrations.
- *(Optional)* In another terminal, run `pnpm --filter @urbanbite/backend prisma:seed` to load the demo owner account, tables, menu, and sample orders.
- Open `http://localhost:3000` (backend API runs on `http://localhost:4001`).

## Reopen or Rebuild

To reopen or rebuild after changes, stop any running server (`Ctrl + C`) and run (all saved data persists in `apps/backend/data/urbanbite.db`):

```powershell
pnpm install
pnpm build
pnpm dev
```

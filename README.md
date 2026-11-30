# UrbanBite — Restaurant POS & Management System

Self-hosted restaurant POS and management platform for dine-in orders, takeaway, tables, kitchen display (KDS), inventory, accounting, and staff operations.

---

## Demo Credentials

| Role | Username | Email | Password | Access |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Admin** | `admin` | `admin@gmail.com` | `abc123` | Full dashboard access |

---

## Prerequisites

Open the terminal in VS Code and run:

1. **Install Node.js 22 LTS:**
   ```bash
   winget install -e --id OpenJS.NodeJS.LTS
   ```
   *(Or download from [nodejs.org](https://nodejs.org/), then restart VS Code.)*

2. **Enable `pnpm`:**
   ```bash
   corepack enable
   corepack prepare pnpm@11.10.0 --activate
   ```

3. **Verify installation:**
   ```bash
   node -v
   pnpm -v
   ```

---

## Quick Start

Open the project folder in VS Code and run:

```bash
pnpm install
pnpm dev
```

`pnpm dev` automatically creates `apps/backend/.env`, initializes the SQLite database, applies migrations, seeds demo data, and starts:
- **Web UI:** [http://localhost:3000](http://localhost:3000)
- **Backend API:** [http://localhost:4001/api](http://localhost:4001/api)

---

## Commands

| Command | Purpose |
| :--- | :--- |
| `pnpm dev` | Start backend & frontend in development mode |
| `pnpm build` | Build all apps and packages |
| `pnpm typecheck` | Run TypeScript typechecking |
| `pnpm test` | Run unit test suites |

---

## Data & Backups

- **Database:** `apps/backend/data/urbanbite.db`
- **Uploads:** `apps/backend/data/uploads/`
- **Pre-restore backups:** `apps/backend/data/backups/`
- **Legacy PostgreSQL migrations backup:** `apps/backend/prisma/migrations_postgres_backup/`

# UrbanBite — Restaurant POS & Management System

UrbanBite is a self-hosted, web-based restaurant POS and management platform for dine-in orders, takeaway, table management, kitchen display (KDS), inventory, accounting, and staff operations.

---

## Demo Credentials

| Role | Username | Email | Password | Access |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Admin** | `admin` | `admin@gmail.com` | `abc123` | Full dashboard access |

---

## Prerequisites

- **Node.js 22 LTS**
- **pnpm** (`corepack enable`)

No Docker, WSL, or separate database server is required — UrbanBite uses an embedded **SQLite** database stored persistently in `apps/backend/data/urbanbite.db`.

---

## Quick Start

```bash
pnpm install
pnpm dev
```

On startup, `pnpm dev` automatically:
1. Creates `apps/backend/.env` with a generated `JWT_SECRET` and SQLite configuration (if not already present).
2. Creates local data folders (`apps/backend/data/{uploads,backups,state}`).
3. Runs SQLite database migrations (`prisma migrate deploy`).
4. Seeds roles, permissions, default restaurant/branch, demo data, and the `admin` account.
5. Starts the backend API (`http://localhost:4001`) and Next.js frontend (`http://localhost:3000`).

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## Useful Commands

- **Run tests:** `pnpm test`
- **Typecheck:** `pnpm typecheck`
- **Build all apps:** `pnpm build`

---

## Data & Backups

- **Database file:** `apps/backend/data/urbanbite.db` (persisted across restarts in WAL mode)
- **Uploaded images:** `apps/backend/data/uploads/`
- **Pre-restore safety backups:** `apps/backend/data/backups/`
- **Original PostgreSQL migrations backup:** `apps/backend/prisma/migrations_postgres_backup/`

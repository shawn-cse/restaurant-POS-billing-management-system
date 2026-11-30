# UrbanBite — Restaurant POS & Management System

UrbanBite is a self-hosted, web-based restaurant POS and management platform for dine-in orders, takeaway, table management, kitchen display (KDS), inventory, accounting, and staff operations.

---

## Demo Credentials

| Role | Username | Email | Password | Access |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Admin** | `admin` | `admin@gmail.com` | `abc123` | Full dashboard access |

---

## Docker Setup

1. Install **VS Code**.
2. Install **WSL**:
   ```powershell
   wsl --install
   ```
3. **Restart your computer.**
4. Install **Docker Desktop**:
   ```powershell
   winget install -e --id Docker.DockerDesktop
   ```
5. **Launch Docker Desktop.**

---

## Start / Open Project

Open project in VS Code and run:

```powershell
Copy-Item .env.example .env
```

Build and start containers:

```powershell
docker compose up -d --build
```

Open **[http://localhost:9000](http://localhost:9000)** *(or double-click `START-URBAN-BITE.bat` on Windows)*.

---

## Close / Stop Project

```powershell
docker compose down
```

---

## Essential Links

- **Web UI (Docker):** [http://localhost:9000](http://localhost:9000) (`UrbanBite_Restaurant_Web`)

---

## Setup Without Docker (Local Development)

### Prerequisites
- **Node.js 22+** and **pnpm** (`corepack enable`)
- **PostgreSQL 16** running locally on port `5432` (with an empty database, e.g. `urbanbite_restaurant`)

### Steps

1. **Configure backend environment:**
   ```powershell
   Copy-Item apps/backend/.env.example apps/backend/.env
   ```
   In `apps/backend/.env`, set your PostgreSQL `DATABASE_URL`, a 32+ character `JWT_SECRET`, and `CORS_ORIGIN="http://localhost:3000"`.

2. **Install dependencies, build shared types, and set up the database:**
   ```powershell
   pnpm install
   pnpm --filter @urbanbite/types build
   pnpm --filter @urbanbite/backend exec prisma generate
   pnpm --filter @urbanbite/backend exec prisma migrate deploy
   ```

3. **Start backend and frontend:**
   ```powershell
   pnpm dev
   ```
   Open **[http://localhost:3000](http://localhost:3000)** and sign in with `admin` / `abc123`.

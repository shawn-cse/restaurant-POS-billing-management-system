# UrbanBite — Restaurant POS & Management System

UrbanBite is a self-hosted, web-based restaurant POS and management platform for dine-in orders, takeaway, table management, kitchen display (KDS), inventory, accounting, and staff operations.

---

## Demo Credentials

| Role | Username | Email | Password | Access |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Admin** | `admin` | `admin@gmail.com` | `abc123` | Full dashboard access |

---

## Prerequisites (Windows)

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

## Docker Setup

- **Web UI:** [http://localhost:9000](http://localhost:9000) (`UrbanBite_Restaurant_Web`)
- **Backend API:** Port `4000` (`UrbanBite_Restaurant_Backend`)
- **PostgreSQL:** Port `5432` (`UrbanBite_Restaurant_Postgres`)

### Start / Open Project

Open project in VS Code and run:

```powershell
Copy-Item .env.example .env
```

Build and start containers:

```powershell
docker compose up -d --build
```

Open **[http://localhost:9000](http://localhost:9000)** *(or double-click `START-URBAN-BITE.bat` on Windows)*.

### Close / Stop Project

```powershell
docker compose down
```

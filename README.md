# UrbanBite — Restaurant POS & Management System

UrbanBite is a self-hosted, web-based restaurant point-of-sale (POS) and management platform for dine-in orders, takeaway, table management, kitchen display (KDS), inventory, accounting, and staff operations.

---

## Demo Credentials

| Role | Username | Email | Password | Access |
| :--- | :--- | :--- | :--- | :--- |
| **Owner / Admin** | `admin` | `admin@gmail.com` | `abc123` | Full dashboard access |

---

## Docker Setup

Containers run under project group **`urbanbite_restaurant`**:
- **Frontend Web UI:** `UrbanBite_Restaurant_Web` → [http://localhost:9000](http://localhost:9000)
- **Backend API:** `UrbanBite_Restaurant_Backend` → Port `4000`
- **Database:** `UrbanBite_Restaurant_Postgres` → Port `5432`

### Start / Open Project

Run in PowerShell from the project root (creates `.env` automatically on first run, builds images, runs database migrations, and seeds initial data):

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --build
```

👉 Open **[http://localhost:9000](http://localhost:9000)** *(or double-click `START-URBAN-BITE.bat` on Windows)*.

### Close / Stop Project

Stops containers safely while preserving your database and uploaded files:

```powershell
docker compose down
```

---

## Local Network Access (Wi-Fi)

To access POS from waiter tablets or phones on your restaurant's Wi-Fi:

1. In `.env`, set your PC's local IP address:
   ```ini
   FRONTEND_ORIGIN=http://192.168.1.50:9000
   ```
2. Apply changes:
   ```powershell
   docker compose up -d --build
   ```
3. Open `http://<HOST_IP>:9000` on any device connected to the same Wi-Fi.

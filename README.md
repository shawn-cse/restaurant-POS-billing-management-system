# UrbanBite

Self-hosted restaurant POS and management app for orders, tables, kitchen displays, inventory, accounting, and staff.

## First-time setup

Install Node.js 26 LTS, then restart VS Code or open a new terminal so Node.js is on PATH. On Windows, you can run `winget install --exact --id OpenJS.NodeJS.LTS`. [Node.js downloads](https://nodejs.org/en/download/)

Clone the repository if you need a copy. If you already have it, open the project folder and skip these two commands.

```sh
git clone https://github.com/shawn-cse/restaurant-POS-billing-management-system.git
cd restaurant-POS-billing-management-system
```

Run these commands from the project root.

```sh
npm install --global pnpm@12.23.0
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm dev
```

The first start creates `apps/backend/.env`, applies the SQLite migrations, and creates the demo data. SQLite runs locally with the app.

| Open | Address |
| --- | --- |
| Web app | [http://localhost:3000](http://localhost:3000) |
| API documentation | [http://localhost:4001/api/docs](http://localhost:4001/api/docs) |

Sign in with **`admin`** or **`admin@gmail.com`** and password **`abc123`**.

## Reopen the project

Open the project folder in VS Code and run this from the project root.

```sh
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Press `Ctrl+C` in the terminal to stop both apps. If you pulled changes to the dependencies or lockfile, run `pnpm install --frozen-lockfile` before starting.

## Development commands

| Command | Purpose |
| --- | --- |
| `pnpm build` | Build both apps and the shared types |
| `pnpm typecheck` | Check TypeScript across the workspace |
| `pnpm test` | Run the unit tests |
| `pnpm lint` | Run both apps' linters. The backend linter applies automatic fixes. |
| `pnpm --filter @urbanbite/backend prisma:migrate --name <name>` | Create and apply a migration after editing the Prisma schema |

Local data lives in `apps/backend/data/`. The database is `urbanbite.db` and uploads and pre-restore backups are in `uploads/` and `backups/`.

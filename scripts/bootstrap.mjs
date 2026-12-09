import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { parseEnv } from 'node:util';

const root = process.cwd();
const backendDir = join(root, 'apps', 'backend');
const dataDir = join(backendDir, 'data');

if (!existsSync(join(root, 'node_modules'))) {
  throw new Error('Dependencies not installed. Run "pnpm install" first.');
}

for (const sub of ['', 'uploads', 'state', 'backups']) {
  mkdirSync(sub ? join(dataDir, sub) : dataDir, { recursive: true });
}

const envPath = join(backendDir, '.env');
const defaultDatabaseUrl = 'file:../data/urbanbite.db';
const generateSecret = () => randomBytes(32).toString('hex');

if (!existsSync(envPath)) {
  const defaultEnv = [
    `DATABASE_URL="${defaultDatabaseUrl}"`,
    `JWT_SECRET="${generateSecret()}"`,
    'JWT_EXPIRES_IN="12h"',
    'PORT=4001',
    'CORS_ORIGIN="http://localhost:3000"',
    'UPLOADS_DIR="./data/uploads"',
    'JWT_SECRET_STATE_FILE="./data/state/jwt-secret"',
    '',
  ].join('\n');
  writeFileSync(envPath, defaultEnv, 'utf8');
  console.log('[urbanbite] Created apps/backend/.env for SQLite');
} else {
  let content = readFileSync(envPath, 'utf8');
  if (
    content.includes('REPLACE_WITH_AT_LEAST_32_RANDOM_CHARACTERS') ||
    content.includes('change-me-in-production')
  ) {
    content = content
      .replace(
        /REPLACE_WITH_AT_LEAST_32_RANDOM_CHARACTERS/g,
        generateSecret(),
      )
      .replace(/change-me-in-production/g, generateSecret());
    writeFileSync(envPath, content, 'utf8');
  }
}

const localEnv = parseEnv(readFileSync(envPath, 'utf8'));
const databaseUrl = process.env.DATABASE_URL ?? localEnv.DATABASE_URL;
const databasePath = join(dataDir, 'urbanbite.db');
// Prisma's SQLite migration engine on Windows requires the file to exist.
if (databaseUrl === defaultDatabaseUrl && !existsSync(databasePath)) {
  closeSync(openSync(databasePath, 'a'));
}

const typesDist = resolve(root, 'packages', 'types', 'dist', 'index.js');
if (!existsSync(typesDist)) {
  execSync('pnpm --filter @urbanbite/types build', {
    cwd: root,
    stdio: 'inherit',
  });
}

execSync('pnpm --filter @urbanbite/backend prisma:generate', {
  cwd: root,
  stdio: 'inherit',
});
execSync('pnpm --filter @urbanbite/backend prisma:deploy', {
  cwd: root,
  stdio: 'inherit',
});

let hasUsers = true;
try {
  execSync(
    'node -e "const{PrismaClient}=require(\'@prisma/client\');const p=new PrismaClient();p.user.count().then(c=>{process.exit(c===0?10:0)}).catch(()=>process.exit(1)).finally(()=>p.$disconnect())"',
    { cwd: backendDir, stdio: 'ignore' },
  );
} catch (err) {
  if (err && typeof err === 'object' && err.status === 10) {
    hasUsers = false;
  }
}

const demoBootstrapDisabled = process.env.NODE_ENV === 'production' ||
  (process.env.DISABLE_DEMO_BOOTSTRAP ?? localEnv.DISABLE_DEMO_BOOTSTRAP) === 'true';
if (!hasUsers && !demoBootstrapDisabled) {
  console.log('[urbanbite] Empty database detected — seeding starter accounts and menu...');
  execSync('pnpm --filter @urbanbite/backend prisma:seed', {
    cwd: root,
    stdio: 'inherit',
  });
}

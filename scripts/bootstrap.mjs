import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const backendDir = join(root, 'apps', 'backend');
const dataDir = join(backendDir, 'data');

for (const sub of ['', 'uploads', 'state', 'backups']) {
  mkdirSync(sub ? join(dataDir, sub) : dataDir, { recursive: true });
}

const envPath = join(backendDir, '.env');
const generateSecret = () => randomBytes(32).toString('hex');

if (!existsSync(envPath)) {
  const defaultEnv = [
    'DATABASE_URL="file:../data/urbanbite.db"',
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

const typesDist = resolve(root, 'packages', 'types', 'dist', 'index.js');
if (!existsSync(typesDist)) {
  execSync('pnpm --filter @urbanbite/types build', {
    cwd: root,
    stdio: 'inherit',
  });
}

const prismaClientIndex = resolve(
  root,
  'node_modules',
  '.pnpm',
);
if (!existsSync(prismaClientIndex)) {
  throw new Error('Dependencies not installed. Run "pnpm install" first.');
}

// Generate Prisma Client if missing or stale, then apply SQLite migrations.
execSync('pnpm --filter @urbanbite/backend exec prisma generate', {
  cwd: root,
  stdio: 'inherit',
});
execSync('pnpm --filter @urbanbite/backend exec prisma migrate deploy', {
  cwd: root,
  stdio: 'inherit',
});

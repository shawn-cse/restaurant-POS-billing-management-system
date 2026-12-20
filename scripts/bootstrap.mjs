import { execSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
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

const databaseUrl =
  process.env.DATABASE_URL ?? parseEnv(readFileSync(envPath, 'utf8')).DATABASE_URL;
const databasePath = join(dataDir, 'urbanbite.db');
let freshDbCreated = false;
// Prisma's SQLite migration engine on Windows requires the file to exist.
if (databaseUrl === defaultDatabaseUrl && !existsSync(databasePath)) {
  closeSync(openSync(databasePath, 'a'));
  freshDbCreated = true;
}

const typesDist = resolve(root, 'packages', 'types', 'dist', 'index.js');
if (!existsSync(typesDist)) {
  execSync('pnpm --filter @urbanbite/types build', {
    cwd: root,
    stdio: 'inherit',
  });
}

function computePrismaStamp() {
  const hash = createHash('sha256');
  const schemaPath = join(backendDir, 'prisma', 'schema.prisma');
  if (existsSync(schemaPath)) {
    hash.update(readFileSync(schemaPath));
  }
  const migrationsDir = join(backendDir, 'prisma', 'migrations');
  if (existsSync(migrationsDir)) {
    const entries = readdirSync(migrationsDir).sort();
    hash.update(entries.join(','));
  }
  hash.update(databaseUrl ?? '');
  return hash.digest('hex');
}

function resolvePrismaClientEntry() {
  const direct = [
    join(root, 'node_modules', '.prisma', 'client', 'index.js'),
    join(backendDir, 'node_modules', '.prisma', 'client', 'index.js'),
  ].find((p) => existsSync(p));
  if (direct) return direct;
  try {
    const backendReq = createRequire(join(backendDir, 'package.json'));
    const prismaPkgPath = backendReq.resolve('@prisma/client/package.json');
    const prismaReq = createRequire(prismaPkgPath);
    const resolved = prismaReq.resolve('.prisma/client/index.js');
    if (existsSync(resolved)) return resolved;
  } catch {
    /* fallback scan for strict pnpm layout */
  }
  const pnpmDir = join(root, 'node_modules', '.pnpm');
  if (existsSync(pnpmDir)) {
    for (const entry of readdirSync(pnpmDir)) {
      if (entry.startsWith('@prisma+client')) {
        const candidate = join(pnpmDir, entry, 'node_modules', '.prisma', 'client', 'index.js');
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

const stampPath = join(dataDir, 'state', 'bootstrap-stamp.json');
const prismaClientEntry = resolvePrismaClientEntry();

const currentStamp = computePrismaStamp();
let previousStamp = null;
if (existsSync(stampPath)) {
  try {
    previousStamp = JSON.parse(readFileSync(stampPath, 'utf8')).prismaStamp ?? null;
  } catch {
    previousStamp = null;
  }
}

const needsPrismaGenerate = !prismaClientEntry || previousStamp !== currentStamp;
const needsPrismaDeploy = freshDbCreated || previousStamp !== currentStamp;

if (needsPrismaGenerate) {
  try {
    execSync('pnpm --filter @urbanbite/backend prisma:generate', {
      cwd: root,
      stdio: 'inherit',
    });
  } catch (err) {
    // On Windows, running Node processes or AV can hold query_engine-windows.dll.node
    // locked during rename; if an existing client already resolves, keep going.
    if (resolvePrismaClientEntry()) {
      console.warn(
        '[urbanbite] Could not overwrite locked Prisma engine DLL; using existing generated client.',
      );
    } else {
      throw err;
    }
  }
}
if (needsPrismaDeploy) {
  execSync('pnpm --filter @urbanbite/backend prisma:deploy', {
    cwd: root,
    stdio: 'inherit',
  });
  execSync('pnpm --filter @urbanbite/backend exec prisma db push --skip-generate', {
    cwd: root,
    stdio: 'inherit',
  });
}

let hasUsers = true;
if (freshDbCreated || needsPrismaDeploy) {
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
}

if (!hasUsers) {
  console.log('[urbanbite] Empty database detected — seeding starter accounts and menu...');
  execSync('pnpm --filter @urbanbite/backend prisma:seed', {
    cwd: root,
    stdio: 'inherit',
  });
}

writeFileSync(
  stampPath,
  JSON.stringify({ prismaStamp: currentStamp, updatedAt: new Date().toISOString() }, null, 2),
  'utf8',
);

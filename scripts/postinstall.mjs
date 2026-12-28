import { execSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const root = process.cwd();
const backendDir = join(root, 'apps', 'backend');

function hasGeneratedPrismaClient() {
  const direct = [
    join(root, 'node_modules', '.prisma', 'client', 'index.js'),
    join(backendDir, 'node_modules', '.prisma', 'client', 'index.js'),
  ].find((p) => existsSync(p));
  if (direct) return true;
  try {
    const req = createRequire(join(backendDir, 'package.json'));
    const prismaPkg = req.resolve('@prisma/client/package.json');
    const resolved = createRequire(prismaPkg).resolve('.prisma/client/index.js');
    if (existsSync(resolved)) return true;
  } catch {}
  const pnpmDir = join(root, 'node_modules', '.pnpm');
  if (existsSync(pnpmDir)) {
    for (const entry of readdirSync(pnpmDir)) {
      if (entry.startsWith('@prisma+client')) {
        if (existsSync(join(pnpmDir, entry, 'node_modules', '.prisma', 'client', 'index.js'))) {
          return true;
        }
      }
    }
  }
  return false;
}

execSync('pnpm --filter @urbanbite/types build', { cwd: root, stdio: 'inherit' });

try {
  execSync('pnpm --filter @urbanbite/backend prisma:generate', { cwd: root, stdio: 'inherit' });
} catch (err) {
  if (hasGeneratedPrismaClient()) {
    console.warn('[urbanbite] Prisma DLL is locked by a running process; using existing generated client.');
  } else {
    throw err;
  }
}

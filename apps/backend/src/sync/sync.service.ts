import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface SyncChange {
  seq?: string;
  tbl: string;
  pk: Record<string, unknown>;
  pkKey: string;
  op: 'U' | 'D';
  row: Record<string, unknown> | null;
  ts: string;
}

export interface ApplyResult {
  applied: number;
  skipped: number;
  conflicts: { tbl: string; pk: string; error: string }[];
}

const MAX_CONFLICTS_KEPT = 50;

/**
 * Two-way sync service adapted for standalone SQLite.
 */
@Injectable()
export class SyncService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(SyncService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const envKey = process.env.SYNC_API_KEY?.trim();
    await this.prisma.syncState.upsert({
      where: { id: 1 },
      update: envKey
        ? { role: 'server', enabled: true, apiKey: envKey }
        : {},
      create: {
        id: 1,
        enabled: Boolean(envKey),
        role: envKey ? 'server' : 'client',
        apiKey: envKey ?? null,
      },
    });
    if (envKey) {
      this.log.warn(
        'SYNC_API_KEY is set, but trigger-based multi-node database sync requires PostgreSQL and is inactive in SQLite mode.',
      );
    }
  }

  onModuleDestroy() {
    // No background timer needed in standalone SQLite mode.
  }

  async state() {
    return this.prisma.syncState.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
  }

  async publicStatus() {
    const s = await this.state();
    const pending = await this.prisma.syncChange.count({
      where: { seq: { gt: s.lastPushSeq } },
    });
    return {
      enabled: s.enabled,
      role: s.role,
      serverUrl: s.serverUrl,
      hasKey: !!s.apiKey,
      lastSyncAt: s.lastSyncAt,
      lastError: s.lastError,
      pendingChanges: s.role === 'client' ? pending : 0,
      conflicts: Array.isArray(s.conflicts)
        ? s.conflicts.slice(0, MAX_CONFLICTS_KEPT)
        : [],
    };
  }

  async schemaVersion(): Promise<string> {
    const r = await this.prisma.$queryRawUnsafe<{ m: string | null }[]>(
      `SELECT max(migration_name) AS m FROM _prisma_migrations WHERE finished_at IS NOT NULL`,
    );
    return r[0]?.m ?? 'sqlite-initial';
  }

  /** Newest change per row; keeps log order of the winners. */
  static compact(changes: SyncChange[]): SyncChange[] {
    const latest = new Map<string, SyncChange>();
    for (const c of changes) {
      const k = `${c.tbl}\u0000${c.pkKey}`;
      const prev = latest.get(k);
      if (!prev || Date.parse(c.ts) >= Date.parse(prev.ts)) latest.set(k, c);
    }
    return [...latest.values()];
  }

  async testConnection(_serverUrl: string, _apiKey: string) {
    throw new BadRequestException(
      'Multi-device trigger sync is not supported in standalone SQLite mode. Use Settings → Backup to export/restore data.',
    );
  }

  async enable(_serverUrl: string, _apiKey: string, _mode: 'adopt' | 'merge') {
    throw new BadRequestException(
      'Multi-device trigger sync is not supported in standalone SQLite mode. Use Settings → Backup to export/restore data.',
    );
  }

  async disable() {
    await this.prisma.syncState.updateMany({
      where: { id: 1, role: 'client' },
      data: { enabled: false, lastError: null },
    });
    const s = await this.state();
    if (s.role === 'client') {
      await this.prisma.syncChange.deleteMany();
    }
  }

  async pull(_since: bigint, _device: string) {
    return {
      changes: [] as SyncChange[],
      nextSeq: '0',
      hasMore: false,
    };
  }

  async push(_device: string, _changes: SyncChange[]): Promise<ApplyResult> {
    throw new BadRequestException(
      'Multi-device trigger sync is not supported in standalone SQLite mode.',
    );
  }

  async runOnce() {
    return { pulled: 0, pushed: 0, conflicts: 0 };
  }
}

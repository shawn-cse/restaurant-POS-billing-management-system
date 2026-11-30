import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy {
  // SQLite allows one writer at a time; serializing interactive and batch
  // transactions prevents DEFERRED read->write SQLITE_BUSY errors while
  // preserving atomic financial and inventory guarantees.
  private txTail: Promise<void> = Promise.resolve();
  private readonly txDepth = new AsyncLocalStorage<boolean>();

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    if (this.txDepth.getStore()) {
      return fn();
    }
    const prev = this.txTail;
    let release!: () => void;
    this.txTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    return prev.then(() =>
      this.txDepth.run(true, fn).finally(() => {
        release();
      }),
    );
  }

  override $transaction: PrismaClient['$transaction'] = ((
    arg: unknown,
    options?: unknown,
  ) =>
    this.runSerialized(() =>
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
      super.$transaction(arg as any, options as any),
    )) as PrismaClient['$transaction'];

  async onModuleInit() {
    await this.$connect();
    await this.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
    await this.$queryRawUnsafe('PRAGMA busy_timeout = 10000;');
    await this.$queryRawUnsafe('PRAGMA foreign_keys = ON;');
    await this.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

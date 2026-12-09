import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DEMO_STOREFRONT_ACCOUNT_ID,
  localDemoStorefrontEnabled,
} from '../../prisma/demo-storefront';

export const STOREFRONT_COOKIE = 'urbanbite_storefront';
export const SESSION_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const DUMMY_PASSWORD_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEe.9rxYMhhd/pDXtUATEXlWgZ238Pmxi5e';
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const validToken = (token?: string): token is string =>
  !!token && /^[A-Za-z0-9_-]{43}$/.test(token);
const accountFields = {
  id: true,
  name: true,
  username: true,
  email: true,
  customerId: true,
  branchId: true,
} as const;

@Injectable()
export class StorefrontAuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(
    branchId: string,
    name: string,
    email: string,
    password: string,
    username?: string,
  ) {
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      const account = await this.prisma.storefrontAccount.create({
        data: {
          branch: { connect: { id: branchId } },
          customer: {
            create: { branchId, name, email, marketingOptOut: true },
          },
          email,
          name,
          username,
          passwordHash,
        },
        select: accountFields,
      });
      return { account, token: await this.issue(account.id) };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'That email or username is already registered. Sign in to continue.',
        );
      throw error;
    }
  }

  async login(branchId: string, identifier: string, password: string) {
    const found = await this.prisma.storefrontAccount.findUnique({
      where: identifier.includes('@')
        ? { branchId_email: { branchId, email: identifier } }
        : { branchId_username: { branchId, username: identifier } },
      select: { ...accountFields, passwordHash: true },
    });
    const matched = await bcrypt.compare(
      password,
      found?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!found || !matched || this.demoDisabled(found.id))
      throw new UnauthorizedException(
        'Username, email or password is incorrect',
      );
    const { id, name, username, email, customerId } = found;
    const account = { id, name, username, email, branchId, customerId };
    return { account, token: await this.issue(account.id) };
  }

  async require(branchId: string, token?: string) {
    if (!validToken(token))
      throw new UnauthorizedException('Sign in to continue');
    const session = await this.prisma.storefrontSession.findFirst({
      where: {
        tokenHash: hashToken(token),
        expiresAt: { gt: new Date() },
        account: { branchId },
      },
      select: { account: { select: accountFields } },
    });
    if (!session || this.demoDisabled(session.account.id))
      throw new UnauthorizedException('Sign in to continue');
    return session.account;
  }

  async logout(token?: string) {
    if (validToken(token))
      await this.prisma.storefrontSession.deleteMany({
        where: { tokenHash: hashToken(token) },
      });
  }

  @Cron('0 4 * * *')
  async clearExpired() {
    await this.prisma.storefrontSession.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
  }

  private async issue(accountId: string) {
    const token = randomBytes(32).toString('base64url');
    await this.prisma.storefrontSession.create({
      data: {
        tokenHash: hashToken(token),
        accountId,
        expiresAt: new Date(Date.now() + SESSION_AGE_MS),
      },
    });
    return token;
  }

  private demoDisabled(accountId: string) {
    return (
      accountId === DEMO_STOREFRONT_ACCOUNT_ID && !localDemoStorefrontEnabled()
    );
  }
}

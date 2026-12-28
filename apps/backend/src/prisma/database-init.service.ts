import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  STAFF_ROLES,
} from '@urbanbite/types';
import { decryptSecret, encryptSecret } from '../integration-hub/secret-box';
import { syncCuratedMenuAndInventory } from './curated-menu';
import { PrismaService } from './prisma.service';
import { seedOperationsData } from './seed-operations-data';

@Injectable()
export class DatabaseInitService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DatabaseInitService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    try {
      this.logger.log('Checking and initializing database defaults...');
      await this.initDatabase();
      this.logger.log(
        'Database initialization complete. Admin login ready: admin / admin@gmail.com / abc123',
      );
    } catch (err) {
      this.logger.error('Error during database initialization:', err);
    }
  }

  private async initDatabase() {
    // 1. Permissions
    for (const permission of PERMISSIONS) {
      await this.prisma.permission.upsert({
        where: { key: permission.key },
        update: { label: permission.label, category: permission.category },
        create: permission,
      });
    }
    const allPermissions = await this.prisma.permission.findMany();
    const permissionByKey = new Map(allPermissions.map((p) => [p.key, p]));

    // 2. Restaurant — UrbanBite
    const restaurant = await this.prisma.restaurant.upsert({
      where: { id: 'demo-restaurant' },
      update: {},
      create: {
        id: 'demo-restaurant',
        name: 'UrbanBite',
        currency: 'BDT',
        timezone: 'Asia/Dhaka',
      },
    });
    await this.prisma.restaurant.updateMany({
      where: { name: { in: ['Urban Bite', 'UrbanBite (Demo Data)'] } },
      data: { name: 'UrbanBite' },
    });
    await this.prisma.restaurant.updateMany({
      where: { currency: 'INR' },
      data: { currency: 'BDT' },
    });

    // 3. Branch — Dhaka / Rd no. 324 Dhaka
    const branch = await this.prisma.branch.upsert({
      where: { id: 'demo-branch' },
      update: {},
      create: {
        id: 'demo-branch',
        restaurantId: restaurant.id,
        name: 'Dhaka',
        address: 'Rd no. 324 Dhaka',
        country: 'BD',
      },
    });
    await this.prisma.branch.updateMany({
      where: { id: 'demo-branch', name: 'Main Branch' },
      data: { name: 'Dhaka' },
    });
    await this.prisma.branch.updateMany({
      where: {
        OR: [
          { address: '123 Demo Street' },
          { address: 'Road No 123, Dhaka' },
          { address: null },
          { address: '' },
        ],
      },
      data: { address: 'Rd no. 324 Dhaka' },
    });
    await this.prisma.branch.updateMany({
      where: { country: 'IN' },
      data: { country: 'BD' },
    });

    // 4. Roles & Permissions
    const roleByName = new Map<string, string>();
    for (const roleName of STAFF_ROLES) {
      const role = await this.prisma.role.upsert({
        where: {
          restaurantId_name: { restaurantId: restaurant.id, name: roleName },
        },
        update: {
          label: roleName
            .replace(/_/g, ' ')
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase()),
        },
        create: {
          restaurantId: restaurant.id,
          name: roleName,
          label: roleName
            .replace(/_/g, ' ')
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase()),
        },
      });
      roleByName.set(roleName, role.id);

      const grantedKeys = DEFAULT_ROLE_PERMISSIONS[roleName];
      await this.prisma.rolePermission.deleteMany({
        where: { roleId: role.id },
      });
      await this.prisma.rolePermission.createMany({
        data: grantedKeys
          .map((key) => permissionByKey.get(key))
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
          .map((permission) => ({
            roleId: role.id,
            permissionId: permission.id,
          })),
      });
    }

    const bartenderRole = await this.prisma.role.findFirst({
      where: { restaurantId: restaurant.id, name: 'BARTENDER' },
      include: { _count: { select: { users: true } } },
    });
    if (bartenderRole && bartenderRole._count.users === 0) {
      await this.prisma.role.delete({ where: { id: bartenderRole.id } });
    }

    // 5. Admin + 3 Staff Accounts
    const passwordHash = await bcrypt.hash('abc123', 12);
    const ownerRoleId = roleByName.get('OWNER')!;
    const existingAdmin = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: 'admin' },
          { email: 'admin@gmail.com' },
          { restaurantId: restaurant.id, email: 'admin@gmail.com' },
        ],
      },
    });
    const owner = existingAdmin
      ? await this.prisma.user.update({
          where: { id: existingAdmin.id },
          data: {
            username: 'admin',
            email: 'admin@gmail.com',
            passwordHash,
            isActive: true,
            roleId: ownerRoleId,
          },
        })
      : await this.prisma.user.create({
          data: {
            restaurantId: restaurant.id,
            roleId: ownerRoleId,
            name: 'Admin',
            username: 'admin',
            email: 'admin@gmail.com',
            passwordHash,
            isActive: true,
          },
        });

    await this.prisma.userBranch.upsert({
      where: { userId_branchId: { userId: owner.id, branchId: branch.id } },
      update: {},
      create: { userId: owner.id, branchId: branch.id },
    });

    const demoStaffAccounts = [
      { name: 'Cashier 1', username: 'cashier1', email: 'cashier1@gmail.com', roleName: 'CASHIER' },
      { name: 'Kitchen 1', username: 'kitchen1', email: 'kitchen1@gmail.com', roleName: 'KITCHEN_STAFF' },
      { name: 'Waiter 1', username: 'waiter1', email: 'waiter1@gmail.com', roleName: 'WAITER' },
    ];
    for (const staff of demoStaffAccounts) {
      const roleId = roleByName.get(staff.roleName);
      if (!roleId) continue;
      const existingStaff = await this.prisma.user.findFirst({
        where: { restaurantId: restaurant.id, email: staff.email },
      });
      if (!existingStaff) {
        const createdStaff = await this.prisma.user.create({
          data: {
            restaurantId: restaurant.id,
            roleId,
            name: staff.name,
            username: staff.username,
            email: staff.email,
            passwordHash,
            isActive: true,
          },
        });
        await this.prisma.userBranch.upsert({
          where: { userId_branchId: { userId: createdStaff.id, branchId: branch.id } },
          update: {},
          create: { userId: createdStaff.id, branchId: branch.id },
        });
      }
    }

    // 6. Floor & Tables
    const floor = await this.prisma.floor.upsert({
      where: { id: 'demo-floor' },
      update: {},
      create: { id: 'demo-floor', branchId: branch.id, name: 'Ground Floor' },
    });
    for (let i = 1; i <= 8; i++) {
      await this.prisma.table.upsert({
        where: { floorId_number: { floorId: floor.id, number: String(i) } },
        update: {},
        create: {
          floorId: floor.id,
          number: String(i),
          name: `Table ${i}`,
          capacity: i % 3 === 0 ? 6 : 4,
          posX: ((i - 1) % 4) * 120 + 20,
          posY: Math.floor((i - 1) / 4) * 120 + 20,
        },
      });
    }

    // 7. Kitchen Station (no Bar)
    const mainKitchen = await this.prisma.kitchenStation.upsert({
      where: { id: 'demo-station-main' },
      update: {},
      create: { id: 'demo-station-main', branchId: branch.id, name: 'Main Kitchen' },
    });
    const barStations = await this.prisma.kitchenStation.findMany({
      where: { branchId: branch.id, OR: [{ id: 'demo-station-bar' }, { name: 'Bar' }] },
    });
    for (const barStation of barStations) {
      await this.prisma.menuItem.updateMany({
        where: { stationId: barStation.id },
        data: { stationId: mainKitchen.id },
      });
      await this.prisma.kot.updateMany({
        where: { stationId: barStation.id },
        data: { stationId: mainKitchen.id },
      });
      await this.prisma.kitchenStation.delete({ where: { id: barStation.id } });
    }

    // 8. Sync 7 Curated Categories, 38 Items with Local Photos, & Aligned Inventory
    await syncCuratedMenuAndInventory(
      this.prisma,
      branch.id,
      mainKitchen.id,
      owner.id,
    );

    // 9. SSLCommerz Sandbox config — seed or repair if missing/undecryptable on fresh clone
    if (process.env.JWT_SECRET || process.env.INTEGRATION_SECRET_KEY) {
      const gwCtx = `${restaurant.id}:gw:sslcommerz:TEST`;
      const existingGw = await this.prisma.paymentGatewayConnection.findFirst({
        where: { restaurantId: restaurant.id, provider: 'sslcommerz' },
      });
      let needsCredSync = !existingGw || !existingGw.testCredentialsEnc;
      if (existingGw?.testCredentialsEnc) {
        try {
          decryptSecret(existingGw.testCredentialsEnc, gwCtx);
        } catch {
          needsCredSync = true;
        }
      }
      if (needsCredSync) {
        const creds = {
          storeId: process.env.SSLCOMMERZ_STORE_ID || 'pos6b19658728c1e',
          storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD || 'mgU9EQaviche',
        };
        const enc = encryptSecret(JSON.stringify(creds), gwCtx);
        if (existingGw) {
          await this.prisma.paymentGatewayConnection.update({
            where: { id: existingGw.id },
            data: {
              enabled: true,
              mode: 'TEST',
              testCredentialsEnc: enc,
              testKeys: ['storeId', 'storePassword'],
            },
          });
        } else {
          await this.prisma.paymentGatewayConnection.create({
            data: {
              restaurantId: restaurant.id,
              provider: 'sslcommerz',
              country: 'BD',
              enabled: true,
              mode: 'TEST',
              testCredentialsEnc: enc,
              testKeys: ['storeId', 'storePassword'],
              liveKeys: [],
            },
          });
        }
      }
    }

    // 10. Seed Operations, Customers, Attendance, Marketing, Accounting & Active Orders
    const staffUsers = await this.prisma.user.findMany({
      where: { restaurantId: restaurant.id, id: { not: owner.id } },
      select: { id: true, username: true },
    });
    await seedOperationsData(this.prisma, {
      branchId: branch.id,
      ownerId: owner.id,
      staffUsers,
    });
  }
}

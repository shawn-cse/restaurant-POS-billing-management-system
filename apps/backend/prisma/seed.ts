import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  STAFF_ROLES,
} from '@urbanbite/types';
import { syncCuratedMenuAndInventory } from '../src/prisma/curated-menu';
import { seedOperationsData } from '../src/prisma/seed-operations-data';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding permissions...');
  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      update: { label: permission.label, category: permission.category },
      create: permission,
    });
  }
  const allPermissions = await prisma.permission.findMany();
  const permissionByKey = new Map(allPermissions.map((p) => [p.key, p]));

  console.log('Creating UrbanBite restaurant + Dhaka branch...');
  const restaurant = await prisma.restaurant.upsert({
    where: { id: 'demo-restaurant' },
    update: { name: 'UrbanBite', currency: 'BDT', timezone: 'Asia/Dhaka' },
    create: {
      id: 'demo-restaurant',
      name: 'UrbanBite',
      currency: 'BDT',
      timezone: 'Asia/Dhaka',
    },
  });

  const branch = await prisma.branch.upsert({
    where: { id: 'demo-branch' },
    update: { name: 'Dhaka', address: 'Rd no. 324 Dhaka', country: 'BD' },
    create: {
      id: 'demo-branch',
      restaurantId: restaurant.id,
      name: 'Dhaka',
      address: 'Rd no. 324 Dhaka',
      country: 'BD',
    },
  });

  console.log('Seeding roles...');
  const roleByName = new Map<string, string>();
  for (const roleName of STAFF_ROLES) {
    const role = await prisma.role.upsert({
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
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: grantedKeys
        .map((key) => permissionByKey.get(key))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map((permission) => ({
          roleId: role.id,
          permissionId: permission.id,
        })),
    });
  }

  console.log(
    'Creating owner + staff accounts (admin / cashier1 / kitchen1 / waiter1)...',
  );
  const passwordHash = await bcrypt.hash('abc123', 12);
  const ownerRoleId = roleByName.get('OWNER')!;

  const owner = await prisma.user.upsert({
    where: {
      restaurantId_email: {
        restaurantId: restaurant.id,
        email: 'admin@gmail.com',
      },
    },
    update: {
      username: 'admin',
      email: 'admin@gmail.com',
      passwordHash,
      pinHash: null,
    },
    create: {
      restaurantId: restaurant.id,
      roleId: ownerRoleId,
      name: 'Admin',
      username: 'admin',
      email: 'admin@gmail.com',
      passwordHash,
      pinHash: null,
    },
  });

  await prisma.userBranch.upsert({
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
    const user = await prisma.user.upsert({
      where: {
        restaurantId_email: {
          restaurantId: restaurant.id,
          email: staff.email,
        },
      },
      update: {
        username: staff.username,
        email: staff.email,
        roleId,
        passwordHash,
        pinHash: null,
      },
      create: {
        restaurantId: restaurant.id,
        roleId,
        name: staff.name,
        username: staff.username,
        email: staff.email,
        passwordHash,
        pinHash: null,
      },
    });
    await prisma.userBranch.upsert({
      where: { userId_branchId: { userId: user.id, branchId: branch.id } },
      update: {},
      create: { userId: user.id, branchId: branch.id },
    });
  }

  console.log('Seeding floor + tables...');
  const floor = await prisma.floor.upsert({
    where: { id: 'demo-floor' },
    update: {},
    create: { id: 'demo-floor', branchId: branch.id, name: 'Ground Floor' },
  });

  for (let i = 1; i <= 8; i++) {
    await prisma.table.upsert({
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

  console.log('Syncing curated 7-category menu with photos & inventory...');
  const mainKitchen = await prisma.kitchenStation.upsert({
    where: { id: 'demo-station-main' },
    update: {},
    create: { id: 'demo-station-main', branchId: branch.id, name: 'Main Kitchen' },
  });
  await syncCuratedMenuAndInventory(prisma, branch.id, mainKitchen.id, owner.id);

  console.log('Seeding inventory, recipes, attendance, operations, marketing & accounting...');
  const staffUsers = await prisma.user.findMany({
    where: { restaurantId: restaurant.id, id: { not: owner.id } },
    select: { id: true, username: true },
  });
  await seedOperationsData(prisma, {
    branchId: branch.id,
    ownerId: owner.id,
    staffUsers,
  });

  console.log('Seed complete.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

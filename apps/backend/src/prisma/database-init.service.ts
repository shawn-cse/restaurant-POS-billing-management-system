import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  STAFF_ROLES,
} from '@urbanbite/types';
import { encryptSecret } from '../integration-hub/secret-box';
import { PrismaService } from './prisma.service';
import { seedOperationsData } from './seed-operations-data';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function priceLine(
  quantity: number,
  unitPriceInclusive: number,
  taxRatePercent: number,
) {
  const lineTotal = round2(unitPriceInclusive * quantity);
  const rate = taxRatePercent / 100;
  const taxAmount = rate > 0 ? round2(lineTotal - lineTotal / (1 + rate)) : 0;
  return { lineTotal, taxAmount };
}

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

    // 2. Restaurant — always UrbanBite by default; only upgrade old placeholder
    // names so an admin's own custom restaurant name is never overwritten on restart.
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

    // 3. Branch — Road No 123, Dhaka by default; only upgrade old placeholder
    // addresses so an admin's own edits are preserved across restarts.
    const branch = await this.prisma.branch.upsert({
      where: { id: 'demo-branch' },
      update: {},
      create: {
        id: 'demo-branch',
        restaurantId: restaurant.id,
        name: 'Main Branch',
        address: 'Road No 123, Dhaka',
        country: 'BD',
      },
    });
    await this.prisma.branch.updateMany({
      where: {
        OR: [{ address: '123 Demo Street' }, { address: null }, { address: '' }],
      },
      data: { address: 'Road No 123, Dhaka' },
    });
    await this.prisma.branch.updateMany({
      where: { country: 'IN' },
      data: { country: 'BD' },
    });

    // 4. Roles & Permissions (no BARTENDER role)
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

    // Remove legacy BARTENDER role if unused
    const bartenderRole = await this.prisma.role.findFirst({
      where: { restaurantId: restaurant.id, name: 'BARTENDER' },
      include: { _count: { select: { users: true } } },
    });
    if (bartenderRole && bartenderRole._count.users === 0) {
      await this.prisma.role.delete({ where: { id: bartenderRole.id } });
    }

    // 5. Default Admin User: username: admin, email: admin@gmail.com, password: abc123
    const passwordHash = await bcrypt.hash('abc123', 12);
    const ownerRoleId = roleByName.get('OWNER')!;

    const existingAdmin = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: 'admin' },
          { email: 'admin@gmail.com' },
          {
            restaurantId: restaurant.id,
            email: 'admin@gmail.com',
          },
        ],
      },
    });

    let owner;
    if (existingAdmin) {
      owner = await this.prisma.user.update({
        where: { id: existingAdmin.id },
        data: {
          username: 'admin',
          email: 'admin@gmail.com',
          passwordHash,
          isActive: true,
          roleId: ownerRoleId,
        },
      });
    } else {
      owner = await this.prisma.user.create({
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
    }

    await this.prisma.userBranch.upsert({
      where: { userId_branchId: { userId: owner.id, branchId: branch.id } },
      update: {},
      create: { userId: owner.id, branchId: branch.id },
    });

    // Ensure default staff accounts exist
    const demoStaffAccounts: {
      name: string;
      username: string;
      email: string;
      roleName: string;
    }[] = [
      {
        name: 'Cashier 1',
        username: 'cashier1',
        email: 'cashier1@gmail.com',
        roleName: 'CASHIER',
      },
      {
        name: 'Kitchen 1',
        username: 'kitchen1',
        email: 'kitchen1@gmail.com',
        roleName: 'KITCHEN_STAFF',
      },
      {
        name: 'Waiter 1',
        username: 'waiter1',
        email: 'waiter1@gmail.com',
        roleName: 'WAITER',
      },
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
          where: {
            userId_branchId: { userId: createdStaff.id, branchId: branch.id },
          },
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

    // 7. Kitchen Station (no Bar — remove any existing Bar station cleanly)
    const mainKitchen = await this.prisma.kitchenStation.upsert({
      where: { id: 'demo-station-main' },
      update: {},
      create: {
        id: 'demo-station-main',
        branchId: branch.id,
        name: 'Main Kitchen',
      },
    });

    const barStations = await this.prisma.kitchenStation.findMany({
      where: {
        branchId: branch.id,
        OR: [{ id: 'demo-station-bar' }, { name: 'Bar' }],
      },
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

    // Remove legacy bar mocktail item if never ordered
    const mojito = await this.prisma.menuItem.findUnique({
      where: { id: 'demo-item-mojito' },
      include: { _count: { select: { orderItems: true } } },
    });
    if (mojito && mojito._count.orderItems === 0) {
      await this.prisma.menuItem.delete({ where: { id: mojito.id } });
    }

    // Rename legacy Drinks category to Fresh Juices & Drinks if untouched
    await this.prisma.menuCategory.updateMany({
      where: { id: 'demo-cat-drinks', name: 'Drinks' },
      data: { name: 'Fresh Juices & Drinks' },
    });

    // 8. Menu Categories & Items (only seed missing catalog items once)
    const needsExpandedMenu =
      (await this.prisma.menuItem.count({
        where: { branchId: branch.id, id: 'demo-item-tom-yum' },
      })) === 0;

    if (needsExpandedMenu) {
      const starters = await this.prisma.menuCategory.upsert({
        where: { id: 'demo-cat-starters' },
        update: {},
        create: {
          id: 'demo-cat-starters',
          branchId: branch.id,
          name: 'Starters',
          sortOrder: 0,
        },
      });
      const thai = await this.prisma.menuCategory.upsert({
        where: { id: 'demo-cat-thai' },
        update: {},
        create: {
          id: 'demo-cat-thai',
          branchId: branch.id,
          name: 'Thai Cuisine',
          sortOrder: 1,
        },
      });
      const seafood = await this.prisma.menuCategory.upsert({
        where: { id: 'demo-cat-seafood' },
        update: {},
        create: {
          id: 'demo-cat-seafood',
          branchId: branch.id,
          name: 'Seafood Specials',
          sortOrder: 2,
        },
      });
      const mains = await this.prisma.menuCategory.upsert({
        where: { id: 'demo-cat-mains' },
        update: {},
        create: {
          id: 'demo-cat-mains',
          branchId: branch.id,
          name: 'Main Course',
          sortOrder: 3,
        },
      });
      const fruits = await this.prisma.menuCategory.upsert({
        where: { id: 'demo-cat-fruits' },
        update: {},
        create: {
          id: 'demo-cat-fruits',
          branchId: branch.id,
          name: 'Fresh Fruits & Bowls',
          sortOrder: 4,
        },
      });
      const sides = await this.prisma.menuCategory.upsert({
        where: { id: 'demo-cat-sides' },
        update: {},
        create: {
          id: 'demo-cat-sides',
          branchId: branch.id,
          name: 'Sides & Breads',
          sortOrder: 5,
        },
      });
      const desserts = await this.prisma.menuCategory.upsert({
        where: { id: 'demo-cat-desserts' },
        update: {},
        create: {
          id: 'demo-cat-desserts',
          branchId: branch.id,
          name: 'Desserts',
          sortOrder: 6,
        },
      });
      const drinks = await this.prisma.menuCategory.upsert({
        where: { id: 'demo-cat-drinks' },
        update: {},
        create: {
          id: 'demo-cat-drinks',
          branchId: branch.id,
          name: 'Fresh Juices & Drinks',
          sortOrder: 7,
        },
      });

      const crustGroup = await this.prisma.modifierGroup.upsert({
        where: { id: 'demo-mg-crust' },
        update: {},
        create: {
          id: 'demo-mg-crust',
          branchId: branch.id,
          name: 'Crust Type',
          minSelect: 1,
          maxSelect: 1,
          isRequired: true,
          modifiers: {
            connectOrCreate: [
              {
                where: { id: 'demo-mod-thin' },
                create: {
                  id: 'demo-mod-thin',
                  name: 'Thin Crust',
                  priceAdjustment: 0,
                  isDefault: true,
                },
              },
              {
                where: { id: 'demo-mod-thick' },
                create: {
                  id: 'demo-mod-thick',
                  name: 'Thick Crust',
                  priceAdjustment: 0,
                },
              },
              {
                where: { id: 'demo-mod-cheese' },
                create: {
                  id: 'demo-mod-cheese',
                  name: 'Extra Cheese',
                  priceAdjustment: 60,
                },
              },
            ],
          },
        },
      });

      const spiceGroup = await this.prisma.modifierGroup.upsert({
        where: { id: 'demo-mg-spice' },
        update: {},
        create: {
          id: 'demo-mg-spice',
          branchId: branch.id,
          name: 'Spice Level',
          minSelect: 1,
          maxSelect: 1,
          isRequired: true,
          modifiers: {
            connectOrCreate: [
              {
                where: { id: 'demo-mod-mild' },
                create: { id: 'demo-mod-mild', name: 'Mild', priceAdjustment: 0 },
              },
              {
                where: { id: 'demo-mod-medium' },
                create: {
                  id: 'demo-mod-medium',
                  name: 'Medium',
                  priceAdjustment: 0,
                  isDefault: true,
                },
              },
              {
                where: { id: 'demo-mod-spicy' },
                create: { id: 'demo-mod-spicy', name: 'Spicy', priceAdjustment: 0 },
              },
            ],
          },
        },
      });

      const portionGroup = await this.prisma.modifierGroup.upsert({
        where: { id: 'demo-mg-portion' },
        update: {},
        create: {
          id: 'demo-mg-portion',
          branchId: branch.id,
          name: 'Portion Size',
          minSelect: 1,
          maxSelect: 1,
          isRequired: true,
          modifiers: {
            connectOrCreate: [
              {
                where: { id: 'demo-mod-regular' },
                create: {
                  id: 'demo-mod-regular',
                  name: 'Regular',
                  priceAdjustment: 0,
                  isDefault: true,
                },
              },
              {
                where: { id: 'demo-mod-large' },
                create: {
                  id: 'demo-mod-large',
                  name: 'Large',
                  priceAdjustment: 160,
                },
              },
            ],
          },
        },
      });

      const drinkGroup = await this.prisma.modifierGroup.upsert({
        where: { id: 'demo-mg-drink' },
        update: {},
        create: {
          id: 'demo-mg-drink',
          branchId: branch.id,
          name: 'Ice & Sweetness',
          minSelect: 0,
          maxSelect: 2,
          isRequired: false,
          modifiers: {
            connectOrCreate: [
              {
                where: { id: 'demo-mod-less-ice' },
                create: {
                  id: 'demo-mod-less-ice',
                  name: 'Less Ice',
                  priceAdjustment: 0,
                },
              },
              {
                where: { id: 'demo-mod-no-ice' },
                create: {
                  id: 'demo-mod-no-ice',
                  name: 'No Ice',
                  priceAdjustment: 0,
                },
              },
              {
                where: { id: 'demo-mod-mint' },
                create: {
                  id: 'demo-mod-mint',
                  name: 'Extra Mint & Lime',
                  priceAdjustment: 20,
                },
              },
            ],
          },
        },
      });

      const catalog: {
        id: string;
        name: string;
        description: string;
        categoryId: string;
        stationId: string;
        price: number;
        taxRatePercent: number;
        isVeg: boolean;
        modifierGroupIds?: string[];
      }[] = [
        {
          id: 'demo-item-paneer-tikka',
          name: 'Paneer Tikka',
          description: 'Char-grilled cottage cheese marinated in spiced yogurt',
          categoryId: starters.id,
          stationId: mainKitchen.id,
          price: 280,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-chicken-65',
          name: 'Chicken 65',
          description: 'Crispy spiced boneless chicken tossed with curry leaves',
          categoryId: starters.id,
          stationId: mainKitchen.id,
          price: 320,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-spring-rolls',
          name: 'Crispy Spring Rolls',
          description: 'Golden vegetable spring rolls served with sweet chili dip',
          categoryId: starters.id,
          stationId: mainKitchen.id,
          price: 210,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-thai-satay',
          name: 'Thai Chicken Satay',
          description: 'Grilled marinated chicken skewers with roasted peanut sauce',
          categoryId: starters.id,
          stationId: mainKitchen.id,
          price: 340,
          taxRatePercent: 5,
          isVeg: false,
        },
        {
          id: 'demo-item-tom-yum',
          name: 'Thai Tom Yum Goong Soup',
          description: 'Hot & sour lemongrass broth with tiger prawns and mushrooms',
          categoryId: thai.id,
          stationId: mainKitchen.id,
          price: 390,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-thai-green-curry',
          name: 'Thai Green Curry Chicken',
          description: 'Creamy coconut green curry with sweet basil & bamboo shoots',
          categoryId: thai.id,
          stationId: mainKitchen.id,
          price: 460,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-thai-red-prawns',
          name: 'Thai Red Curry Prawns',
          description: 'Juicy prawns simmered in aromatic Thai red curry paste',
          categoryId: thai.id,
          stationId: mainKitchen.id,
          price: 540,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-pad-thai',
          name: 'Pad Thai Noodles',
          description: 'Wok-tossed rice noodles with tamarind, tofu, peanuts & lime',
          categoryId: thai.id,
          stationId: mainKitchen.id,
          price: 420,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-thai-basil-beef',
          name: 'Thai Basil Beef (Pad Kra Pao)',
          description: 'Stir-fried minced beef with holy basil, garlic & chili',
          categoryId: thai.id,
          stationId: mainKitchen.id,
          price: 490,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-som-tum',
          name: 'Thai Green Papaya Salad (Som Tum)',
          description: 'Crunchy shredded papaya tossed with lime, chili & peanuts',
          categoryId: thai.id,
          stationId: mainKitchen.id,
          price: 290,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-calamari',
          name: 'Crispy Calamari Rings',
          description: 'Lightly battered squid rings with garlic aioli',
          categoryId: seafood.id,
          stationId: mainKitchen.id,
          price: 380,
          taxRatePercent: 5,
          isVeg: false,
        },
        {
          id: 'demo-item-grilled-salmon',
          name: 'Grilled Salmon Fillet',
          description: 'Herb-crusted Atlantic salmon with lemon butter & veggies',
          categoryId: seafood.id,
          stationId: mainKitchen.id,
          price: 780,
          taxRatePercent: 5,
          isVeg: false,
        },
        {
          id: 'demo-item-garlic-prawns',
          name: 'Garlic Butter Tiger Prawns',
          description: 'Pan-seared jumbo prawns glazed with roasted garlic butter',
          categoryId: seafood.id,
          stationId: mainKitchen.id,
          price: 690,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-grilled-pomfret',
          name: 'Grilled Pomfret Masala',
          description: 'Whole marinated pomfret char-grilled with coastal spices',
          categoryId: seafood.id,
          stationId: mainKitchen.id,
          price: 620,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-seafood-platter',
          name: 'UrbanBite Seafood Platter',
          description: 'Grilled fish, tiger prawns, calamari & herb rice for sharing',
          categoryId: seafood.id,
          stationId: mainKitchen.id,
          price: 950,
          taxRatePercent: 5,
          isVeg: false,
        },
        {
          id: 'demo-item-chili-crab',
          name: 'Sweet & Chili Crab',
          description: 'Wok-fried crab in rich tangy chili garlic sauce',
          categoryId: seafood.id,
          stationId: mainKitchen.id,
          price: 740,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-margherita',
          name: 'Margherita Pizza',
          description: 'Wood-fired classic mozzarella, basil & San Marzano tomato',
          categoryId: mains.id,
          stationId: mainKitchen.id,
          price: 420,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [crustGroup.id],
        },
        {
          id: 'demo-item-pepperoni-pizza',
          name: 'Pepperoni Pizza',
          description: 'Loaded beef pepperoni with melted mozzarella',
          categoryId: mains.id,
          stationId: mainKitchen.id,
          price: 520,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [crustGroup.id],
        },
        {
          id: 'demo-item-butter-chicken',
          name: 'Butter Chicken',
          description: 'Tender tandoori chicken in velvety spiced tomato gravy',
          categoryId: mains.id,
          stationId: mainKitchen.id,
          price: 480,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [portionGroup.id, spiceGroup.id],
        },
        {
          id: 'demo-item-chicken-biryani',
          name: 'Chicken Biryani',
          description: 'Fragrant basmati rice slow-cooked with spiced chicken',
          categoryId: mains.id,
          stationId: mainKitchen.id,
          price: 390,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [portionGroup.id, spiceGroup.id],
        },
        {
          id: 'demo-item-beef-kacchi',
          name: 'Dhaka Kacchi Biryani',
          description: 'Traditional Dhaka-style spiced kacchi biryani with saffron',
          categoryId: mains.id,
          stationId: mainKitchen.id,
          price: 460,
          taxRatePercent: 5,
          isVeg: false,
          modifierGroupIds: [portionGroup.id],
        },
        {
          id: 'demo-item-paneer-masala',
          name: 'Paneer Butter Masala',
          description: 'Cottage cheese cubes in rich creamy tomato cashew curry',
          categoryId: mains.id,
          stationId: mainKitchen.id,
          price: 360,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [spiceGroup.id],
        },
        {
          id: 'demo-item-fruit-platter',
          name: 'Tropical Seasonal Fruit Platter',
          description: 'Chilled mango, papaya, watermelon, pineapple & dragon fruit',
          categoryId: fruits.id,
          stationId: mainKitchen.id,
          price: 260,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-mango-sticky-rice',
          name: 'Thai Mango & Sticky Rice',
          description: 'Sweet ripe mango slices with warm coconut sticky rice',
          categoryId: fruits.id,
          stationId: mainKitchen.id,
          price: 290,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-watermelon-bowl',
          name: 'Fresh Watermelon & Mint Bowl',
          description: 'Chilled seedless watermelon cubes with fresh garden mint',
          categoryId: fruits.id,
          stationId: mainKitchen.id,
          price: 180,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-pineapple-cup',
          name: 'Fresh Pineapple & Lime Cup',
          description: 'Sweet golden pineapple tossed with fresh lime zest',
          categoryId: fruits.id,
          stationId: mainKitchen.id,
          price: 170,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-dragonfruit-bowl',
          name: 'Dragon Fruit & Chia Smoothie Bowl',
          description: 'Vibrant pink pitaya blend topped with banana, mango & chia',
          categoryId: fruits.id,
          stationId: mainKitchen.id,
          price: 320,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-papaya-honey-bowl',
          name: 'Fresh Papaya & Honey Bowl',
          description: 'Ripe sweet papaya drizzled with wildflower honey & lime',
          categoryId: fruits.id,
          stationId: mainKitchen.id,
          price: 190,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-berry-banana-salad',
          name: 'Mixed Fruit & Berry Salad',
          description: 'Fresh strawberries, blueberries, banana, apple & grapes',
          categoryId: fruits.id,
          stationId: mainKitchen.id,
          price: 280,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-garlic-naan',
          name: 'Garlic Naan',
          description: 'Tandoor-baked flatbread brushed with garlic butter',
          categoryId: sides.id,
          stationId: mainKitchen.id,
          price: 85,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-butter-roti',
          name: 'Butter Roti',
          description: 'Whole-wheat flatbread finished with melted butter',
          categoryId: sides.id,
          stationId: mainKitchen.id,
          price: 55,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-jasmine-rice',
          name: 'Steamed Jasmine Rice',
          description: 'Fragrant Thai jasmine rice, ideal with curries',
          categoryId: sides.id,
          stationId: mainKitchen.id,
          price: 140,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-french-fries',
          name: 'French Fries',
          description: 'Crispy golden potato fries with sea salt',
          categoryId: sides.id,
          stationId: mainKitchen.id,
          price: 160,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-lava-cake',
          name: 'Chocolate Lava Cake',
          description: 'Warm dark chocolate cake with molten center',
          categoryId: desserts.id,
          stationId: mainKitchen.id,
          price: 260,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-gulab-jamun',
          name: 'Gulab Jamun (2 pcs)',
          description: 'Soft milk-solid dumplings soaked in cardamom syrup',
          categoryId: desserts.id,
          stationId: mainKitchen.id,
          price: 140,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-caramel-pudding',
          name: 'Caramel Custard Pudding',
          description: 'Silky baked vanilla custard with golden caramel glaze',
          categoryId: desserts.id,
          stationId: mainKitchen.id,
          price: 180,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-fresh-mango-juice',
          name: 'Fresh Mango Juice',
          description: 'Cold-pressed ripe mango juice, zero added preservatives',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 180,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [drinkGroup.id],
        },
        {
          id: 'demo-item-fresh-watermelon-juice',
          name: 'Fresh Watermelon Juice',
          description: 'Chilled freshly pressed watermelon juice with mint',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 160,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [drinkGroup.id],
        },
        {
          id: 'demo-item-fresh-pineapple-juice',
          name: 'Fresh Pineapple Juice',
          description: 'Refreshing sweet pineapple juice pressed to order',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 170,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [drinkGroup.id],
        },
        {
          id: 'demo-item-orange-carrot-juice',
          name: 'Fresh Orange & Carrot Juice',
          description: 'Vitamin-rich citrus & carrot blend',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 210,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [drinkGroup.id],
        },
        {
          id: 'demo-item-lemon-mint',
          name: 'Fresh Lemon Mint Cooler',
          description: 'Zesty freshly squeezed lime with crushed mint',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 140,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [drinkGroup.id],
        },
        {
          id: 'demo-item-thai-iced-tea',
          name: 'Thai Iced Milk Tea',
          description: 'Authentic spiced Thai tea topped with creamy milk',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 190,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [drinkGroup.id],
        },
        {
          id: 'demo-item-mango-lassi',
          name: 'Mango Lassi',
          description: 'Thick chilled yogurt smoothie blended with sweet mango',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 180,
          taxRatePercent: 5,
          isVeg: true,
        },
        {
          id: 'demo-item-iced-americano',
          name: 'Iced Americano',
          description: 'Double-shot espresso poured over chilled water & ice',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 190,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [drinkGroup.id],
        },
        {
          id: 'demo-item-cola',
          name: 'Coca-Cola',
          description: 'Chilled 250ml glass bottle',
          categoryId: drinks.id,
          stationId: mainKitchen.id,
          price: 90,
          taxRatePercent: 5,
          isVeg: true,
          modifierGroupIds: [drinkGroup.id],
        },
      ];

      for (const item of catalog) {
        await this.prisma.menuItem.upsert({
          where: { id: item.id },
          update: {
            categoryId: item.categoryId,
            stationId: item.stationId,
            description: item.description,
          },
          create: {
            id: item.id,
            branchId: branch.id,
            categoryId: item.categoryId,
            stationId: item.stationId,
            name: item.name,
            description: item.description,
            price: item.price,
            taxRatePercent: item.taxRatePercent,
            isVeg: item.isVeg,
            ...(item.modifierGroupIds?.length
              ? {
                  modifierGroups: {
                    create: item.modifierGroupIds.map((modifierGroupId) => ({
                      modifierGroupId,
                    })),
                  },
                }
              : {}),
          },
        });
      }

      // Seed initial sample orders if none exist
      const existingOrderCount = await this.prisma.order.count({
        where: { branchId: branch.id },
      });
      if (existingOrderCount === 0) {
        const itemById = new Map(catalog.map((i) => [i.id, i]));
        const demoOrders = [
          {
            id: 'demo-order-takeaway-1',
            orderNumber: 'UB-1001',
            paid: false,
            lines: [
              { itemId: 'demo-item-chicken-65', quantity: 1 },
              { itemId: 'demo-item-cola', quantity: 2 },
            ],
          },
          {
            id: 'demo-order-takeaway-2',
            orderNumber: 'UB-1002',
            paid: true,
            lines: [
              { itemId: 'demo-item-butter-chicken', quantity: 1 },
              { itemId: 'demo-item-cola', quantity: 1 },
            ],
          },
        ];

        for (const demoOrder of demoOrders) {
          const lines = demoOrder.lines.map((line) => {
            const item = itemById.get(line.itemId)!;
            const priced = priceLine(
              line.quantity,
              item.price,
              item.taxRatePercent,
            );
            return { item, quantity: line.quantity, priced };
          });
          const subtotal = round2(
            lines.reduce((sum, l) => sum + l.priced.lineTotal, 0),
          );
          const taxAmount = round2(
            lines.reduce((sum, l) => sum + l.priced.taxAmount, 0),
          );
          const itemStatus = demoOrder.paid ? 'SERVED' : 'NEW';

          const order = await this.prisma.order.upsert({
            where: { id: demoOrder.id },
            update: {},
            create: {
              id: demoOrder.id,
              branchId: branch.id,
              orderNumber: demoOrder.orderNumber,
              type: 'TAKEAWAY',
              status: demoOrder.paid ? 'PAID' : 'OPEN',
              createdById: owner.id,
              subtotal,
              taxAmount,
              totalAmount: subtotal,
              billedAt: demoOrder.paid ? new Date() : null,
              ...(demoOrder.paid
                ? { payments: { create: [{ method: 'CASH', amount: subtotal }] } }
                : {}),
            },
          });

          const itemsByStation = new Map<string | null, { id: string }[]>();
          for (const [idx, line] of lines.entries()) {
            const orderItem = await this.prisma.orderItem.upsert({
              where: { id: `${demoOrder.id}-item-${idx}` },
              update: {},
              create: {
                id: `${demoOrder.id}-item-${idx}`,
                orderId: order.id,
                menuItemId: line.item.id,
                nameSnapshot: line.item.name,
                unitPriceSnapshot: line.item.price,
                taxRateSnapshot: line.item.taxRatePercent,
                quantity: line.quantity,
                lineTotal: line.priced.lineTotal,
                status: itemStatus,
              },
            });
            const bucket = itemsByStation.get(line.item.stationId) ?? [];
            bucket.push({ id: orderItem.id });
            itemsByStation.set(line.item.stationId, bucket);
          }

          let ticketSeq = 1;
          for (const [stationId, items] of itemsByStation) {
            const kot = await this.prisma.kot.upsert({
              where: { id: `${demoOrder.id}-kot-${ticketSeq}` },
              update: {},
              create: {
                id: `${demoOrder.id}-kot-${ticketSeq}`,
                orderId: order.id,
                stationId: stationId ?? undefined,
                ticketNumber: `${demoOrder.orderNumber}-${ticketSeq}`,
                status: itemStatus,
                ...(demoOrder.paid
                  ? {
                      acceptedAt: new Date(),
                      readyAt: new Date(),
                      servedAt: new Date(),
                    }
                  : {}),
              },
            });
            ticketSeq += 1;
            for (const item of items) {
              await this.prisma.kotItem.upsert({
                where: { id: `${kot.id}-${item.id}` },
                update: {},
                create: {
                  id: `${kot.id}-${item.id}`,
                  kotId: kot.id,
                  orderItemId: item.id,
                  status: itemStatus,
                },
              });
            }
          }
        }
      }
    }

    // 9. Seed sample coupon if none exist
    if (
      (await this.prisma.coupon.count({ where: { branchId: branch.id } })) === 0
    ) {
      await this.prisma.coupon.create({
        data: {
          branchId: branch.id,
          code: 'URBAN10',
          kind: 'PERCENT',
          value: 10,
          minOrderAmount: 300,
          isActive: true,
        },
      });
    }

    // 10. Seed SSLCommerz Sandbox connection if none exists for demo-restaurant
    const existingGw = await this.prisma.paymentGatewayConnection.findFirst({
      where: { restaurantId: restaurant.id },
    });
    if (!existingGw && (process.env.JWT_SECRET || process.env.INTEGRATION_SECRET_KEY)) {
      const creds = {
        storeId: process.env.SSLCOMMERZ_STORE_ID || 'pos6b19658728c1e',
        storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD || 'mgU9EQaviche',
      };
      const enc = encryptSecret(
        JSON.stringify(creds),
        `${restaurant.id}:gw:sslcommerz:TEST`,
      );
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

    // 11. Align inventory, recipes, customers, attendance, operations, marketing & accounting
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

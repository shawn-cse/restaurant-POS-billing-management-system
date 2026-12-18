import type { IngredientUnit, PrismaClient } from '@prisma/client';

export interface SeedOpsContext {
  branchId: string;
  ownerId: string;
  staffUsers: { id: string; username: string | null }[];
}

interface IngredientSeed {
  key: string;
  name: string;
  sku: string;
  unit: IngredientUnit;
  openingStock: number;
  reorderLevel: number;
  parLevel: number;
  costPerUnit: number;
  category: string;
  storageLocation: string;
}

const INGREDIENTS: IngredientSeed[] = [
  { key: 'prawns', name: 'Tiger Prawns', sku: 'ING-SF-01', unit: 'KG', openingStock: 45, reorderLevel: 8, parLevel: 40, costPerUnit: 950, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'salmon', name: 'Norwegian Salmon Fillet', sku: 'ING-SF-02', unit: 'KG', openingStock: 25, reorderLevel: 5, parLevel: 25, costPerUnit: 1850, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'crab', name: 'Mud Crab', sku: 'ING-SF-03', unit: 'KG', openingStock: 30, reorderLevel: 6, parLevel: 30, costPerUnit: 1100, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'calamari', name: 'Squid Rings', sku: 'ING-SF-04', unit: 'KG', openingStock: 28, reorderLevel: 5, parLevel: 25, costPerUnit: 780, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'pomfret', name: 'Silver Pomfret', sku: 'ING-SF-05', unit: 'KG', openingStock: 32, reorderLevel: 6, parLevel: 30, costPerUnit: 1200, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'dory', name: 'Dory Fish Fillet', sku: 'ING-SF-06', unit: 'KG', openingStock: 30, reorderLevel: 5, parLevel: 25, costPerUnit: 650, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'chicken', name: 'Boneless Chicken', sku: 'ING-MT-01', unit: 'KG', openingStock: 85, reorderLevel: 15, parLevel: 80, costPerUnit: 360, category: 'Meat & Poultry', storageLocation: 'Walk-in Chiller' },
  { key: 'beef', name: 'Beef Tenderloin', sku: 'ING-MT-02', unit: 'KG', openingStock: 60, reorderLevel: 12, parLevel: 60, costPerUnit: 820, category: 'Meat & Poultry', storageLocation: 'Walk-in Chiller' },
  { key: 'mutton', name: 'Mutton Kacchi Cut', sku: 'ING-MT-03', unit: 'KG', openingStock: 40, reorderLevel: 8, parLevel: 40, costPerUnit: 1050, category: 'Meat & Poultry', storageLocation: 'Walk-in Chiller' },
  { key: 'pepperoni', name: 'Beef Pepperoni', sku: 'ING-MT-04', unit: 'KG', openingStock: 18, reorderLevel: 4, parLevel: 18, costPerUnit: 980, category: 'Meat & Poultry', storageLocation: 'Walk-in Chiller' },
  { key: 'paneer', name: 'Fresh Paneer', sku: 'ING-DY-01', unit: 'KG', openingStock: 35, reorderLevel: 6, parLevel: 30, costPerUnit: 580, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'mozzarella', name: 'Mozzarella Cheese', sku: 'ING-DY-02', unit: 'KG', openingStock: 30, reorderLevel: 6, parLevel: 28, costPerUnit: 890, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'butter', name: 'Cooking Butter', sku: 'ING-DY-03', unit: 'KG', openingStock: 25, reorderLevel: 5, parLevel: 24, costPerUnit: 720, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'cream', name: 'Fresh Cooking Cream', sku: 'ING-DY-04', unit: 'L', openingStock: 36, reorderLevel: 6, parLevel: 30, costPerUnit: 460, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'yogurt', name: 'Plain Yogurt', sku: 'ING-DY-05', unit: 'KG', openingStock: 40, reorderLevel: 8, parLevel: 35, costPerUnit: 180, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'jasmine_rice', name: 'Thai Jasmine Rice', sku: 'ING-DG-01', unit: 'KG', openingStock: 120, reorderLevel: 20, parLevel: 100, costPerUnit: 145, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'basmati', name: 'Aged Basmati Rice', sku: 'ING-DG-02', unit: 'KG', openingStock: 140, reorderLevel: 25, parLevel: 120, costPerUnit: 185, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'rice_noodles', name: 'Flat Rice Noodles', sku: 'ING-DG-03', unit: 'KG', openingStock: 65, reorderLevel: 10, parLevel: 60, costPerUnit: 240, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'flour', name: 'Refined Flour & Pizza Dough', sku: 'ING-DG-04', unit: 'KG', openingStock: 110, reorderLevel: 20, parLevel: 100, costPerUnit: 75, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'coconut_milk', name: 'Coconut Milk', sku: 'ING-SC-01', unit: 'L', openingStock: 60, reorderLevel: 10, parLevel: 50, costPerUnit: 320, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'thai_paste', name: 'Thai Curry & Tom Yum Paste', sku: 'ING-SC-02', unit: 'KG', openingStock: 35, reorderLevel: 6, parLevel: 30, costPerUnit: 680, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'tomato_puree', name: 'Tomato Makhani Base', sku: 'ING-SC-03', unit: 'KG', openingStock: 55, reorderLevel: 10, parLevel: 50, costPerUnit: 190, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'cooking_oil', name: 'Sunflower Cooking Oil', sku: 'ING-SC-04', unit: 'L', openingStock: 120, reorderLevel: 20, parLevel: 100, costPerUnit: 210, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'mango', name: 'Fresh Ripe Mango', sku: 'ING-FR-01', unit: 'KG', openingStock: 80, reorderLevel: 15, parLevel: 75, costPerUnit: 220, category: 'Fresh Fruits', storageLocation: 'Fruit Chiller' },
  { key: 'watermelon', name: 'Fresh Watermelon', sku: 'ING-FR-02', unit: 'KG', openingStock: 95, reorderLevel: 15, parLevel: 80, costPerUnit: 95, category: 'Fresh Fruits', storageLocation: 'Fruit Chiller' },
  { key: 'pineapple', name: 'Fresh Pineapple', sku: 'ING-FR-03', unit: 'KG', openingStock: 60, reorderLevel: 12, parLevel: 55, costPerUnit: 110, category: 'Fresh Fruits', storageLocation: 'Fruit Chiller' },
  { key: 'papaya_dragon', name: 'Dragon Fruit & Green Papaya', sku: 'ING-FR-04', unit: 'KG', openingStock: 55, reorderLevel: 10, parLevel: 50, costPerUnit: 260, category: 'Fresh Fruits', storageLocation: 'Fruit Chiller' },
  { key: 'mixed_fruit', name: 'Seasonal Fruit Assortment', sku: 'ING-FR-05', unit: 'KG', openingStock: 75, reorderLevel: 12, parLevel: 70, costPerUnit: 240, category: 'Fresh Fruits', storageLocation: 'Fruit Chiller' },
  { key: 'lemon_herbs', name: 'Lemon, Mint & Fresh Herbs', sku: 'ING-VG-01', unit: 'KG', openingStock: 45, reorderLevel: 8, parLevel: 40, costPerUnit: 180, category: 'Produce', storageLocation: 'Fruit Chiller' },
  { key: 'potato_veg', name: 'Potato & Stir-fry Vegetables', sku: 'ING-VG-02', unit: 'KG', openingStock: 100, reorderLevel: 18, parLevel: 90, costPerUnit: 85, category: 'Produce', storageLocation: 'Dry Pantry' },
  { key: 'dessert_base', name: 'Chocolate, Khoya & Custard Base', sku: 'ING-DS-01', unit: 'KG', openingStock: 35, reorderLevel: 6, parLevel: 30, costPerUnit: 490, category: 'Desserts', storageLocation: 'Walk-in Chiller' },
  { key: 'beverage_pack', name: 'Chilled Soda, Tea & Coffee Beans', sku: 'ING-BV-01', unit: 'PIECE', openingStock: 320, reorderLevel: 40, parLevel: 300, costPerUnit: 35, category: 'Beverages', storageLocation: 'Beverage Cooler' },
];

// Recipes aligned with all 45 seeded menu items (quantities in the ingredient's stock unit)
const ITEM_RECIPES: Record<string, { ing: string; qty: number }[]> = {
  'demo-item-paneer-tikka': [{ ing: 'paneer', qty: 0.2 }, { ing: 'yogurt', qty: 0.06 }, { ing: 'lemon_herbs', qty: 0.03 }],
  'demo-item-chicken-65': [{ ing: 'chicken', qty: 0.22 }, { ing: 'cooking_oil', qty: 0.05 }, { ing: 'lemon_herbs', qty: 0.02 }],
  'demo-item-spring-rolls': [{ ing: 'flour', qty: 0.1 }, { ing: 'potato_veg', qty: 0.15 }, { ing: 'cooking_oil', qty: 0.04 }],
  'demo-item-thai-satay': [{ ing: 'chicken', qty: 0.2 }, { ing: 'thai_paste', qty: 0.03 }, { ing: 'coconut_milk', qty: 0.05 }],
  'demo-item-tom-yum': [{ ing: 'prawns', qty: 0.18 }, { ing: 'thai_paste', qty: 0.04 }, { ing: 'lemon_herbs', qty: 0.04 }],
  'demo-item-thai-green-curry': [{ ing: 'chicken', qty: 0.22 }, { ing: 'coconut_milk', qty: 0.18 }, { ing: 'thai_paste', qty: 0.05 }],
  'demo-item-thai-red-prawns': [{ ing: 'prawns', qty: 0.22 }, { ing: 'coconut_milk', qty: 0.18 }, { ing: 'thai_paste', qty: 0.05 }],
  'demo-item-pad-thai': [{ ing: 'rice_noodles', qty: 0.18 }, { ing: 'chicken', qty: 0.12 }, { ing: 'potato_veg', qty: 0.08 }],
  'demo-item-thai-basil-beef': [{ ing: 'beef', qty: 0.22 }, { ing: 'lemon_herbs', qty: 0.04 }, { ing: 'cooking_oil', qty: 0.03 }],
  'demo-item-som-tum': [{ ing: 'papaya_dragon', qty: 0.22 }, { ing: 'lemon_herbs', qty: 0.03 }, { ing: 'thai_paste', qty: 0.02 }],
  'demo-item-calamari': [{ ing: 'calamari', qty: 0.24 }, { ing: 'flour', qty: 0.06 }, { ing: 'cooking_oil', qty: 0.05 }],
  'demo-item-grilled-salmon': [{ ing: 'salmon', qty: 0.24 }, { ing: 'butter', qty: 0.03 }, { ing: 'lemon_herbs', qty: 0.03 }],
  'demo-item-garlic-prawns': [{ ing: 'prawns', qty: 0.25 }, { ing: 'butter', qty: 0.04 }, { ing: 'lemon_herbs', qty: 0.03 }],
  'demo-item-grilled-pomfret': [{ ing: 'pomfret', qty: 0.35 }, { ing: 'lemon_herbs', qty: 0.04 }, { ing: 'cooking_oil', qty: 0.03 }],
  'demo-item-seafood-platter': [{ ing: 'prawns', qty: 0.18 }, { ing: 'calamari', qty: 0.15 }, { ing: 'dory', qty: 0.2 }, { ing: 'butter', qty: 0.04 }],
  'demo-item-chili-crab': [{ ing: 'crab', qty: 0.45 }, { ing: 'thai_paste', qty: 0.05 }, { ing: 'tomato_puree', qty: 0.08 }],
  'demo-item-margherita': [{ ing: 'flour', qty: 0.22 }, { ing: 'mozzarella', qty: 0.14 }, { ing: 'tomato_puree', qty: 0.08 }],
  'demo-item-pepperoni-pizza': [{ ing: 'flour', qty: 0.22 }, { ing: 'mozzarella', qty: 0.14 }, { ing: 'pepperoni', qty: 0.1 }],
  'demo-item-butter-chicken': [{ ing: 'chicken', qty: 0.24 }, { ing: 'butter', qty: 0.04 }, { ing: 'tomato_puree', qty: 0.12 }, { ing: 'cream', qty: 0.05 }],
  'demo-item-chicken-biryani': [{ ing: 'basmati', qty: 0.22 }, { ing: 'chicken', qty: 0.22 }, { ing: 'yogurt', qty: 0.05 }],
  'demo-item-beef-kacchi': [{ ing: 'basmati', qty: 0.24 }, { ing: 'mutton', qty: 0.24 }, { ing: 'butter', qty: 0.03 }],
  'demo-item-paneer-masala': [{ ing: 'paneer', qty: 0.22 }, { ing: 'butter', qty: 0.03 }, { ing: 'tomato_puree', qty: 0.12 }],
  'demo-item-fruit-platter': [{ ing: 'mixed_fruit', qty: 0.35 }, { ing: 'watermelon', qty: 0.15 }, { ing: 'mango', qty: 0.15 }],
  'demo-item-mango-sticky-rice': [{ ing: 'mango', qty: 0.22 }, { ing: 'jasmine_rice', qty: 0.16 }, { ing: 'coconut_milk', qty: 0.1 }],
  'demo-item-watermelon-bowl': [{ ing: 'watermelon', qty: 0.4 }, { ing: 'lemon_herbs', qty: 0.02 }],
  'demo-item-pineapple-cup': [{ ing: 'pineapple', qty: 0.32 }],
  'demo-item-dragonfruit-bowl': [{ ing: 'papaya_dragon', qty: 0.28 }, { ing: 'mixed_fruit', qty: 0.1 }],
  'demo-item-papaya-honey-bowl': [{ ing: 'papaya_dragon', qty: 0.3 }, { ing: 'lemon_herbs', qty: 0.02 }],
  'demo-item-berry-banana-salad': [{ ing: 'mixed_fruit', qty: 0.32 }, { ing: 'yogurt', qty: 0.06 }],
  'demo-item-garlic-naan': [{ ing: 'flour', qty: 0.14 }, { ing: 'butter', qty: 0.02 }, { ing: 'yogurt', qty: 0.02 }],
  'demo-item-butter-roti': [{ ing: 'flour', qty: 0.12 }, { ing: 'butter', qty: 0.02 }],
  'demo-item-jasmine-rice': [{ ing: 'jasmine_rice', qty: 0.2 }],
  'demo-item-french-fries': [{ ing: 'potato_veg', qty: 0.25 }, { ing: 'cooking_oil', qty: 0.05 }],
  'demo-item-lava-cake': [{ ing: 'dessert_base', qty: 0.18 }, { ing: 'butter', qty: 0.02 }],
  'demo-item-gulab-jamun': [{ ing: 'dessert_base', qty: 0.16 }],
  'demo-item-caramel-pudding': [{ ing: 'dessert_base', qty: 0.15 }, { ing: 'cream', qty: 0.05 }],
  'demo-item-fresh-mango-juice': [{ ing: 'mango', qty: 0.32 }, { ing: 'lemon_herbs', qty: 0.01 }],
  'demo-item-fresh-watermelon-juice': [{ ing: 'watermelon', qty: 0.45 }, { ing: 'lemon_herbs', qty: 0.02 }],
  'demo-item-fresh-pineapple-juice': [{ ing: 'pineapple', qty: 0.38 }, { ing: 'lemon_herbs', qty: 0.01 }],
  'demo-item-orange-carrot-juice': [{ ing: 'mixed_fruit', qty: 0.25 }, { ing: 'potato_veg', qty: 0.12 }],
  'demo-item-lemon-mint': [{ ing: 'lemon_herbs', qty: 0.1 }, { ing: 'beverage_pack', qty: 1 }],
  'demo-item-thai-iced-tea': [{ ing: 'beverage_pack', qty: 1 }, { ing: 'cream', qty: 0.06 }],
  'demo-item-mango-lassi': [{ ing: 'mango', qty: 0.2 }, { ing: 'yogurt', qty: 0.18 }],
  'demo-item-iced-americano': [{ ing: 'beverage_pack', qty: 1 }],
  'demo-item-cola': [{ ing: 'beverage_pack', qty: 1 }],
};

/**
 * Seeds aligned ingredients, opening stock, per-item recipes, customers,
 * marketing promos, attendance, operations, expenses/budgets, and clean order numbers.
 * Safe and idempotent to run repeatedly on existing databases.
 */
export async function seedOperationsData(prisma: PrismaClient, ctx: SeedOpsContext) {
  const { branchId, ownerId, staffUsers } = ctx;

  // 1. Clean legacy DEMO order numbers and failed test gateway logs
  await prisma.order.updateMany({
    where: { branchId, orderNumber: 'TA-DEMO-0001' },
    data: { orderNumber: 'UB-1001' },
  });
  await prisma.order.updateMany({
    where: { branchId, orderNumber: 'TA-DEMO-0002' },
    data: { orderNumber: 'UB-1002' },
  });
  await prisma.kot.updateMany({
    where: { ticketNumber: 'TA-DEMO-0001-1' },
    data: { ticketNumber: 'UB-1001-1' },
  });
  await prisma.kot.updateMany({
    where: { ticketNumber: 'TA-DEMO-0002-1' },
    data: { ticketNumber: 'UB-1002-1' },
  });
  await prisma.gatewayPayment.deleteMany({
    where: { status: 'FAILED' },
  });

  // 2. Suppliers
  const supplierSpecs = [
    {
      id: 'seed-sup-seafood',
      name: 'Bay Seafood Suppliers',
      contactName: 'Kamrul Hasan',
      phone: '01711889900',
      address: 'Kawran Bazar Fish Market, Dhaka',
    },
    {
      id: 'seed-sup-fresh',
      name: 'Dhaka Fresh Farms & Produce',
      contactName: 'Mizanur Rahman',
      phone: '01812776655',
      address: 'Uttara Sector 7, Dhaka',
    },
    {
      id: 'seed-sup-pantry',
      name: 'Karwan Bazar Wholesale',
      contactName: 'Tariq Traders',
      phone: '01913445566',
      address: 'Tejgaon, Dhaka',
    },
  ];
  for (const s of supplierSpecs) {
    await prisma.supplier.upsert({
      where: { id: s.id },
      update: { name: s.name, contactName: s.contactName, phone: s.phone, address: s.address },
      create: { ...s, branchId, isActive: true },
    });
  }

  // 3. Ingredients + initial OPENING ledger entry (only once per ingredient so live order consumption persists)
  const ingredientIdByKey = new Map<string, string>();
  for (const spec of INGREDIENTS) {
    const ing = await prisma.ingredient.upsert({
      where: { branchId_name: { branchId, name: spec.name } },
      update: {
        sku: spec.sku,
        category: spec.category,
        storageLocation: spec.storageLocation,
        reorderLevel: spec.reorderLevel,
        parLevel: spec.parLevel,
        costPerUnit: spec.costPerUnit,
      },
      create: {
        branchId,
        name: spec.name,
        sku: spec.sku,
        unit: spec.unit,
        currentStock: spec.openingStock,
        reorderLevel: spec.reorderLevel,
        parLevel: spec.parLevel,
        costPerUnit: spec.costPerUnit,
        category: spec.category,
        storageLocation: spec.storageLocation,
        isActive: true,
      },
    });
    ingredientIdByKey.set(spec.key, ing.id);

    const existingMoves = await prisma.stockMovement.count({
      where: { ingredientId: ing.id },
    });
    if (existingMoves === 0) {
      await prisma.ingredient.update({
        where: { id: ing.id },
        data: { currentStock: spec.openingStock },
      });
      await prisma.stockMovement.create({
        data: {
          branchId,
          ingredientId: ing.id,
          type: 'OPENING',
          quantity: spec.openingStock,
          note: 'Initial kitchen opening stock',
          createdById: ownerId,
        },
      });
    }
  }

  // 4. Link every seeded menu item to its RecipeIngredient rows + set inventoryTracking = RECIPE
  for (const [menuItemId, recipe] of Object.entries(ITEM_RECIPES)) {
    const menuExists = await prisma.menuItem.findFirst({
      where: { id: menuItemId, branchId },
      select: { id: true, inventoryTracking: true },
    });
    if (!menuExists) continue;

    if (menuExists.inventoryTracking !== 'RECIPE') {
      await prisma.menuItem.update({
        where: { id: menuItemId },
        data: { inventoryTracking: 'RECIPE' },
      });
    }

    for (const line of recipe) {
      const ingId = ingredientIdByKey.get(line.ing);
      if (!ingId) continue;
      await prisma.recipeIngredient.upsert({
        where: {
          menuItemId_ingredientId: { menuItemId, ingredientId: ingId },
        },
        update: { quantity: line.qty },
        create: {
          menuItemId,
          ingredientId: ingId,
          quantity: line.qty,
        },
      });
    }
  }

  // 5. Preserved Customers (identified by phone)
  const customerSeeds = [
    { name: 'Sean', phone: '8123', loyaltyPoints: 120 },
    { name: 'Nadia Rahman', phone: '01711223344', loyaltyPoints: 245 },
    { name: 'Tariqul Islam', phone: '01819334455', loyaltyPoints: 90 },
    { name: 'Farhana Kabir', phone: '01912445566', loyaltyPoints: 175 },
    { name: 'Imran Hossain', phone: '01611556677', loyaltyPoints: 65 },
    { name: 'Sadia Chowdhury', phone: '01755667788', loyaltyPoints: 310 },
  ];
  const customerIds: string[] = [];
  for (const c of customerSeeds) {
    const found = await prisma.customer.findFirst({
      where: { branchId, phone: c.phone },
    });
    if (found) {
      customerIds.push(found.id);
    } else {
      const created = await prisma.customer.create({
        data: {
          branchId,
          name: c.name,
          phone: c.phone,
          loyaltyPoints: c.loyaltyPoints,
        },
      });
      customerIds.push(created.id);
    }
  }

  // 6. Seed Paid Historical Orders for Reports, Customers & Accounting (idempotent)
  const historicalOrders: {
    id: string;
    orderNumber: string;
    daysAgo: number;
    method: 'CASH' | 'CARD' | 'BANK_TRANSFER';
    customerIdx: number;
    items: { menuItemId: string; name: string; price: number; qty: number }[];
  }[] = [
    {
      id: 'seed-paid-order-1',
      orderNumber: 'UB-0995',
      daysAgo: 1,
      method: 'CASH',
      customerIdx: 1,
      items: [
        { menuItemId: 'demo-item-tom-yum', name: 'Thai Tom Yum Goong Soup', price: 390, qty: 2 },
        { menuItemId: 'demo-item-pad-thai', name: 'Pad Thai Noodles', price: 420, qty: 2 },
        { menuItemId: 'demo-item-fresh-mango-juice', name: 'Fresh Mango Juice', price: 180, qty: 2 },
      ],
    },
    {
      id: 'seed-paid-order-2',
      orderNumber: 'UB-0996',
      daysAgo: 1,
      method: 'CARD',
      customerIdx: 2,
      items: [
        { menuItemId: 'demo-item-seafood-platter', name: 'Crispy Seafood Platter', price: 1250, qty: 1 },
        { menuItemId: 'demo-item-garlic-prawns', name: 'Butter Garlic Prawns', price: 620, qty: 1 },
        { menuItemId: 'demo-item-lemon-mint', name: 'Fresh Lemon Mint Cooler', price: 130, qty: 2 },
      ],
    },
    {
      id: 'seed-paid-order-3',
      orderNumber: 'UB-0997',
      daysAgo: 0,
      method: 'BANK_TRANSFER',
      customerIdx: 5,
      items: [
        { menuItemId: 'demo-item-beef-kacchi', name: 'Old Dhaka Beef Kacchi Biryani', price: 480, qty: 2 },
        { menuItemId: 'demo-item-mango-lassi', name: 'Fresh Mango Lassi', price: 180, qty: 2 },
        { menuItemId: 'demo-item-mango-sticky-rice', name: 'Thai Mango Sticky Rice', price: 290, qty: 1 },
      ],
    },
    {
      id: 'seed-paid-order-4',
      orderNumber: 'UB-0998',
      daysAgo: 0,
      method: 'CASH',
      customerIdx: 0,
      items: [
        { menuItemId: 'demo-item-thai-green-curry', name: 'Thai Green Curry Chicken', price: 460, qty: 1 },
        { menuItemId: 'demo-item-jasmine-rice', name: 'Steamed Jasmine Rice', price: 140, qty: 1 },
        { menuItemId: 'demo-item-watermelon-bowl', name: 'Chilled Watermelon Mint Bowl', price: 170, qty: 1 },
      ],
    },
  ];

  for (const h of historicalOrders) {
    const exists = await prisma.order.findUnique({ where: { id: h.id } });
    if (exists) continue;
    const when = new Date(Date.now() - h.daysAgo * 86_400_000 - 3_600_000);
    const total = h.items.reduce((s, i) => s + i.price * i.qty, 0);
    const tax = Number((total - total / 1.05).toFixed(2));
    const custId = customerIds[h.customerIdx];

    await prisma.order.create({
      data: {
        id: h.id,
        branchId,
        orderNumber: h.orderNumber,
        type: 'DINE_IN',
        status: 'PAID',
        channel: 'STAFF',
        customerId: custId,
        createdById: ownerId,
        subtotal: total,
        taxAmount: tax,
        totalAmount: total,
        billedAt: when,
        createdAt: when,
        items: {
          create: h.items.map((i) => ({
            menuItemId: i.menuItemId,
            nameSnapshot: i.name,
            unitPriceSnapshot: i.price,
            taxRateSnapshot: 5,
            quantity: i.qty,
            lineTotal: i.price * i.qty,
            status: 'SERVED',
          })),
        },
        payments: {
          create: [{ method: h.method, amount: total, createdAt: when }],
        },
      },
    });
  }

  // 7. Marketing extras (second coupon, happy hour, campaign)
  await prisma.coupon.upsert({
    where: { branchId_code: { branchId, code: 'SEAFOOD150' } },
    update: {},
    create: {
      branchId,
      code: 'SEAFOOD150',
      kind: 'FLAT',
      value: 150,
      minOrderAmount: 1000,
      isActive: true,
    },
  });
  if ((await prisma.promotion.count({ where: { branchId } })) === 0) {
    await prisma.promotion.create({
      data: {
        branchId,
        name: 'Afternoon Fresh Juice Hour',
        kind: 'PERCENT',
        value: 15,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        startMinute: 14 * 60,
        endMinute: 17 * 60,
        isActive: true,
      },
    });
  }
  if ((await prisma.campaign.count({ where: { branchId } })) === 0) {
    await prisma.campaign.create({
      data: {
        branchId,
        name: 'Weekend Thai & Seafood Special',
        channel: 'WHATSAPP',
        segment: 'ALL',
        message: 'Enjoy 10% off at UrbanBite (Road No 123, Dhaka) with code URBAN10 on orders above Tk. 300!',
      },
    });
  }

  // 8. Attendance, Shifts & StaffPay
  const allStaff = [{ id: ownerId, username: 'admin' }, ...staffUsers];
  const salaryByRole: Record<string, number> = {
    admin: 45000,
    cashier1: 22000,
    kitchen1: 25000,
    waiter1: 18000,
  };
  for (const u of allStaff) {
    await prisma.staffPay.upsert({
      where: { userId: u.id },
      update: {},
      create: {
        userId: u.id,
        payType: 'MONTHLY',
        rate: salaryByRole[u.username ?? ''] ?? 20000,
      },
    });
  }

  const startOfToday = new Date();
  startOfToday.setHours(9, 0, 0, 0);
  const endOfToday = new Date();
  endOfToday.setHours(21, 0, 0, 0);

  if ((await prisma.shift.count({ where: { branchId } })) === 0) {
    for (const u of allStaff) {
      await prisma.shift.create({
        data: {
          branchId,
          userId: u.id,
          startsAt: startOfToday,
          endsAt: endOfToday,
          note: 'Regular Day Shift',
        },
      });
    }
  }
  if ((await prisma.attendance.count({ where: { branchId } })) === 0) {
    const checkInTime = new Date(Date.now() - 4 * 3_600_000);
    for (const u of staffUsers) {
      await prisma.attendance.create({
        data: {
          branchId,
          userId: u.id,
          clockInAt: checkInTime,
          note: 'Checked in for counter & kitchen service',
        },
      });
    }
  }

  // 9. Operations (Equipment & SOP Documents)
  if ((await prisma.equipment.count({ where: { branchId } })) === 0) {
    const nextMonth = new Date(Date.now() + 25 * 86_400_000);
    const lastMonth = new Date(Date.now() - 15 * 86_400_000);
    await prisma.equipment.createMany({
      data: [
        { branchId, name: 'Commercial 4-Burner Wok Range', location: 'Main Kitchen', serviceIntervalDays: 60, lastServicedAt: lastMonth, nextDueAt: nextMonth, isActive: true },
        { branchId, name: 'Walk-in Seafood & Meat Chiller', location: 'Cold Storage', serviceIntervalDays: 45, lastServicedAt: lastMonth, nextDueAt: nextMonth, isActive: true },
        { branchId, name: 'Fresh Fruit Juicer & Blender Station', location: 'Juice Counter', serviceIntervalDays: 30, lastServicedAt: lastMonth, nextDueAt: new Date(Date.now() + 10 * 86_400_000), isActive: true },
        { branchId, name: 'Epson 80mm POS & KOT Printer', location: 'Cashier Desk', serviceIntervalDays: 90, lastServicedAt: lastMonth, nextDueAt: nextMonth, isActive: true },
      ],
    });
  }
  if ((await prisma.document.count({ where: { branchId } })) === 0) {
    await prisma.document.createMany({
      data: [
        {
          branchId,
          title: 'Daily Kitchen Opening & Hygiene Checklist',
          category: 'SOP',
          body: '1. Verify chiller temperature (2-4C seafood, 0-2C meat).\n2. Inspect fresh fruit bowls and juice prep station.\n3. Confirm POS, KDS, and Customer Display screen connectivity.',
        },
        {
          branchId,
          title: 'Seafood & Thai Curry Prep Standard',
          category: 'RECIPE',
          body: 'All seafood items deduct live weight per portion from Bay Seafood chiller inventory automatically when ordered.',
        },
      ],
    });
  }

  // 10. Accounting (Expenses, Budgets & Bank Transactions)
  if ((await prisma.expense.count({ where: { branchId } })) === 0) {
    const yesterday = new Date(Date.now() - 86_400_000);
    const today = new Date();
    await prisma.expense.createMany({
      data: [
        { branchId, spentOn: yesterday, category: 'Ingredients & Seafood', amount: 12500, note: 'Tiger prawns, salmon & pomfret restock', paidFromCash: false, createdById: ownerId },
        { branchId, spentOn: today, category: 'Fresh Fruits & Produce', amount: 3400, note: 'Mango, watermelon, pineapple & herbs', paidFromCash: true, createdById: ownerId },
        { branchId, spentOn: yesterday, category: 'Utilities & Gas', amount: 4200, note: 'Kitchen cylinder gas & electricity', paidFromCash: false, createdById: ownerId },
      ],
    });
  }
  const monthKey = new Date().toISOString().slice(0, 7);
  for (const b of [
    { category: 'Ingredients & Seafood', amount: 180000 },
    { category: 'Fresh Fruits & Produce', amount: 45000 },
    { category: 'Utilities & Gas', amount: 28000 },
  ]) {
    await prisma.budget.upsert({
      where: { branchId_month_category: { branchId, month: monthKey, category: b.category } },
      update: {},
      create: { branchId, month: monthKey, category: b.category, amount: b.amount },
    });
  }
  if ((await prisma.bankTransaction.count({ where: { branchId } })) === 0) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    await prisma.bankTransaction.createMany({
      data: [
        { branchId, postedOn: today, description: 'SSLCommerz & Card Counter Settlement', reference: 'STL-101', amount: 8450, status: 'UNMATCHED' },
        { branchId, postedOn: today, description: 'Bay Seafood Suppliers Transfer', reference: 'PAY-204', amount: -12500, status: 'UNMATCHED' },
      ],
    });
  }
}

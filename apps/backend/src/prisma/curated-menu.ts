import type { IngredientUnit, PrismaClient, SpiceLevel } from '@prisma/client';

export interface CuratedIngredientSpec {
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

export interface CuratedMenuItemSpec {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  halfPrice?: number;
  isVeg: boolean;
  spiceLevel: SpiceLevel;
  prepTimeMinutes: number;
  recipe: { ing: string; qty: number }[];
}

export const CURATED_CATEGORIES: { id: string; name: string; sortOrder: number }[] = [
  { id: 'ub-cat-thai', name: 'Thai Cuisine', sortOrder: 0 },
  { id: 'ub-cat-deshi', name: 'Deshi Khabar', sortOrder: 1 },
  { id: 'ub-cat-italian', name: 'Italian Kitchen', sortOrder: 2 },
  { id: 'ub-cat-korean', name: 'Korean Specials', sortOrder: 3 },
  { id: 'ub-cat-seafood', name: 'Seafood Specials', sortOrder: 4 },
  { id: 'ub-cat-cakes', name: 'Cakes & Pastries', sortOrder: 5 },
  { id: 'ub-cat-drinks', name: 'Drinks & Beverages', sortOrder: 6 },
];

export const CURATED_INGREDIENTS: CuratedIngredientSpec[] = [
  { key: 'prawns', name: 'Tiger Prawns', sku: 'ING-SF-01', unit: 'KG', openingStock: 42, reorderLevel: 8, parLevel: 40, costPerUnit: 950, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'salmon', name: 'Norwegian Salmon Fillet', sku: 'ING-SF-02', unit: 'KG', openingStock: 26, reorderLevel: 5, parLevel: 25, costPerUnit: 1850, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'crab', name: 'Mud Crab', sku: 'ING-SF-03', unit: 'KG', openingStock: 28, reorderLevel: 6, parLevel: 28, costPerUnit: 1100, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'calamari', name: 'Squid Rings', sku: 'ING-SF-04', unit: 'KG', openingStock: 24, reorderLevel: 5, parLevel: 24, costPerUnit: 780, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'ilish', name: 'Padma Hilsa (Ilish)', sku: 'ING-SF-05', unit: 'KG', openingStock: 30, reorderLevel: 6, parLevel: 30, costPerUnit: 1400, category: 'Seafood', storageLocation: 'Cold Storage' },
  { key: 'chicken', name: 'Boneless Chicken', sku: 'ING-MT-01', unit: 'KG', openingStock: 88, reorderLevel: 15, parLevel: 80, costPerUnit: 360, category: 'Meat & Poultry', storageLocation: 'Walk-in Chiller' },
  { key: 'beef', name: 'Beef Tenderloin', sku: 'ING-MT-02', unit: 'KG', openingStock: 62, reorderLevel: 12, parLevel: 60, costPerUnit: 820, category: 'Meat & Poultry', storageLocation: 'Walk-in Chiller' },
  { key: 'mutton', name: 'Mutton Kacchi Cut', sku: 'ING-MT-03', unit: 'KG', openingStock: 40, reorderLevel: 8, parLevel: 40, costPerUnit: 1050, category: 'Meat & Poultry', storageLocation: 'Walk-in Chiller' },
  { key: 'pepperoni', name: 'Beef Pepperoni', sku: 'ING-MT-04', unit: 'KG', openingStock: 18, reorderLevel: 4, parLevel: 18, costPerUnit: 980, category: 'Meat & Poultry', storageLocation: 'Walk-in Chiller' },
  { key: 'mozzarella', name: 'Mozzarella Cheese', sku: 'ING-DY-02', unit: 'KG', openingStock: 4, reorderLevel: 6, parLevel: 28, costPerUnit: 890, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'butter', name: 'Cultured Cooking Butter', sku: 'ING-DY-03', unit: 'KG', openingStock: 26, reorderLevel: 5, parLevel: 25, costPerUnit: 740, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'cream', name: 'Heavy Whipping Cream', sku: 'ING-DY-04', unit: 'L', openingStock: 34, reorderLevel: 6, parLevel: 30, costPerUnit: 480, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'yogurt', name: 'Sweet Curd & Yogurt', sku: 'ING-DY-05', unit: 'KG', openingStock: 38, reorderLevel: 8, parLevel: 35, costPerUnit: 180, category: 'Dairy', storageLocation: 'Walk-in Chiller' },
  { key: 'jasmine_rice', name: 'Thai Jasmine Rice', sku: 'ING-DG-01', unit: 'KG', openingStock: 120, reorderLevel: 20, parLevel: 100, costPerUnit: 145, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'basmati', name: 'Aged Basmati & Chinigura Rice', sku: 'ING-DG-02', unit: 'KG', openingStock: 145, reorderLevel: 25, parLevel: 120, costPerUnit: 185, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'rice_noodles', name: 'Flat Rice Noodles & Rice Cake', sku: 'ING-DG-03', unit: 'KG', openingStock: 65, reorderLevel: 10, parLevel: 60, costPerUnit: 250, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'pasta', name: 'Italian Durum Pasta & Lasagna Sheets', sku: 'ING-DG-05', unit: 'KG', openingStock: 50, reorderLevel: 10, parLevel: 45, costPerUnit: 310, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'flour', name: 'Artisan Baking & Dough Flour', sku: 'ING-DG-04', unit: 'KG', openingStock: 115, reorderLevel: 20, parLevel: 100, costPerUnit: 85, category: 'Dry Goods', storageLocation: 'Dry Pantry' },
  { key: 'coconut_milk', name: 'Coconut Milk', sku: 'ING-SC-01', unit: 'L', openingStock: 58, reorderLevel: 10, parLevel: 50, costPerUnit: 320, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'thai_paste', name: 'Thai Curry & Tom Yum Paste', sku: 'ING-SC-02', unit: 'KG', openingStock: 4, reorderLevel: 6, parLevel: 30, costPerUnit: 680, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'gochujang', name: 'Korean Gochujang & Kimchi Base', sku: 'ING-SC-05', unit: 'KG', openingStock: 3, reorderLevel: 5, parLevel: 22, costPerUnit: 790, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'tomato_puree', name: 'San Marzano Tomato Marinara', sku: 'ING-SC-03', unit: 'KG', openingStock: 55, reorderLevel: 10, parLevel: 50, costPerUnit: 210, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'mustard_oil', name: 'Deshi Mustard Oil & Ghee', sku: 'ING-SC-06', unit: 'L', openingStock: 45, reorderLevel: 8, parLevel: 40, costPerUnit: 390, category: 'Sauces & Spices', storageLocation: 'Dry Pantry' },
  { key: 'chocolate', name: 'Belgian Dark Chocolate & Pastry Cocoa', sku: 'ING-BK-01', unit: 'KG', openingStock: 28, reorderLevel: 6, parLevel: 25, costPerUnit: 1150, category: 'Bakery', storageLocation: 'Pastry Chiller' },
  { key: 'mascarpone', name: 'Mascarpone & Cream Cheese', sku: 'ING-BK-02', unit: 'KG', openingStock: 22, reorderLevel: 5, parLevel: 20, costPerUnit: 1280, category: 'Bakery', storageLocation: 'Pastry Chiller' },
  { key: 'mango', name: 'Fresh Mango & Watermelon Pulp', sku: 'ING-BV-02', unit: 'KG', openingStock: 72, reorderLevel: 15, parLevel: 70, costPerUnit: 190, category: 'Beverages', storageLocation: 'Beverage Cooler' },
  { key: 'herbs_veg', name: 'Lemongrass, Mint & Fresh Greens', sku: 'ING-VG-01', unit: 'KG', openingStock: 48, reorderLevel: 8, parLevel: 40, costPerUnit: 180, category: 'Produce', storageLocation: 'Walk-in Chiller' },
  { key: 'coffee_soda', name: 'Espresso Roast, Thai Tea & Soft Drinks', sku: 'ING-BV-01', unit: 'PIECE', openingStock: 310, reorderLevel: 40, parLevel: 300, costPerUnit: 38, category: 'Beverages', storageLocation: 'Beverage Cooler' },
];

export const CURATED_MENU_ITEMS: CuratedMenuItemSpec[] = [
  // Thai Cuisine (6)
  {
    id: 'demo-item-tom-yum',
    categoryId: 'ub-cat-thai',
    name: 'Thai Tom Yum Goong Soup',
    description: 'Hot and sour Thai prawn soup with lemongrass, galangal, lime leaf & mushrooms',
    imageUrl: '/images/menu/tom-yum-soup.jpg',
    price: 390,
    isVeg: false,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 14,
    recipe: [{ ing: 'prawns', qty: 0.16 }, { ing: 'thai_paste', qty: 0.04 }, { ing: 'herbs_veg', qty: 0.04 }],
  },
  {
    id: 'demo-item-thai-green-curry',
    categoryId: 'ub-cat-thai',
    name: 'Thai Green Curry Chicken',
    description: 'Creamy coconut green curry simmered with chicken, bamboo shoots & Thai sweet basil',
    imageUrl: '/images/menu/thai-green-curry.jpg',
    price: 460,
    isVeg: false,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 16,
    recipe: [{ ing: 'chicken', qty: 0.22 }, { ing: 'coconut_milk', qty: 0.18 }, { ing: 'thai_paste', qty: 0.05 }],
  },
  {
    id: 'demo-item-thai-red-prawns',
    categoryId: 'ub-cat-thai',
    name: 'Thai Red Curry Prawns',
    description: 'Tiger prawns cooked in aromatic red chili curry paste with creamy coconut milk',
    imageUrl: '/images/menu/thai-red-curry-prawns.jpg',
    price: 540,
    isVeg: false,
    spiceLevel: 'HOT',
    prepTimeMinutes: 16,
    recipe: [{ ing: 'prawns', qty: 0.22 }, { ing: 'coconut_milk', qty: 0.18 }, { ing: 'thai_paste', qty: 0.05 }],
  },
  {
    id: 'demo-item-pad-thai',
    categoryId: 'ub-cat-thai',
    name: 'Pad Thai Noodles',
    description: 'Classic stir-fried rice noodles with chicken, roasted peanuts, bean sprouts & tamarind glaze',
    imageUrl: '/images/menu/pad-thai.jpg',
    price: 420,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 14,
    recipe: [{ ing: 'rice_noodles', qty: 0.18 }, { ing: 'chicken', qty: 0.14 }, { ing: 'herbs_veg', qty: 0.05 }],
  },
  {
    id: 'demo-item-thai-basil-beef',
    categoryId: 'ub-cat-thai',
    name: 'Thai Basil Beef (Pad Kra Pao)',
    description: 'Wok-tossed minced tenderloin with holy basil, garlic & Thai chili served over rice',
    imageUrl: '/images/menu/thai-basil-beef.jpg',
    price: 490,
    isVeg: false,
    spiceLevel: 'HOT',
    prepTimeMinutes: 15,
    recipe: [{ ing: 'beef', qty: 0.22 }, { ing: 'jasmine_rice', qty: 0.15 }, { ing: 'herbs_veg', qty: 0.04 }],
  },
  {
    id: 'demo-item-spring-rolls',
    categoryId: 'ub-cat-thai',
    name: 'Thai Crispy Spring Rolls',
    description: 'Golden hand-rolled vegetable & glass noodle rolls served with sweet chili dip',
    imageUrl: '/images/menu/thai-spring-rolls.jpg',
    price: 240,
    isVeg: true,
    spiceLevel: 'MILD',
    prepTimeMinutes: 10,
    recipe: [{ ing: 'flour', qty: 0.1 }, { ing: 'herbs_veg', qty: 0.14 }, { ing: 'mustard_oil', qty: 0.03 }],
  },

  // Deshi Khabar (6)
  {
    id: 'demo-item-beef-kacchi',
    categoryId: 'ub-cat-deshi',
    name: 'Old Dhaka Kacchi Biryani',
    description: 'Slow-cooked marinated tender mutton layered with fragrant saffron chinigura & basmati rice',
    imageUrl: '/images/menu/beef-kacchi-biryani.jpg',
    price: 480,
    halfPrice: 280,
    isVeg: false,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 18,
    recipe: [{ ing: 'basmati', qty: 0.24 }, { ing: 'mutton', qty: 0.24 }, { ing: 'mustard_oil', qty: 0.04 }],
  },
  {
    id: 'ub-item-chicken-roast',
    categoryId: 'ub-cat-deshi',
    name: 'Biye Bari Chicken Roast & Polao',
    description: 'Rich ghee-roasted Deshi chicken served alongside aromatic chinigura polao rice',
    imageUrl: '/images/menu/chicken-roast-polao.jpg',
    price: 420,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 16,
    recipe: [{ ing: 'chicken', qty: 0.26 }, { ing: 'basmati', qty: 0.2 }, { ing: 'yogurt', qty: 0.06 }],
  },
  {
    id: 'ub-item-bhuna-khichuri',
    categoryId: 'ub-cat-deshi',
    name: 'Beef Bhuna Khichuri',
    description: 'Comforting moong dal khichuri slow-cooked in mustard oil with spiced beef bhuna',
    imageUrl: '/images/menu/bhuna-khichuri.jpg',
    price: 440,
    isVeg: false,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 15,
    recipe: [{ ing: 'beef', qty: 0.22 }, { ing: 'basmati', qty: 0.2 }, { ing: 'mustard_oil', qty: 0.04 }],
  },
  {
    id: 'ub-item-shorshe-ilish',
    categoryId: 'ub-cat-deshi',
    name: 'Shorshe Ilish & Steamed Rice',
    description: 'Padma Hilsa simmered in tangy mustard paste & green chilies with plain steamed rice',
    imageUrl: '/images/menu/shorshe-ilish.jpg',
    price: 640,
    isVeg: false,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 16,
    recipe: [{ ing: 'ilish', qty: 0.28 }, { ing: 'mustard_oil', qty: 0.05 }, { ing: 'basmati', qty: 0.18 }],
  },
  {
    id: 'ub-item-mutton-tehari',
    categoryId: 'ub-cat-deshi',
    name: 'Old Town Mutton Tehari',
    description: 'Classic Dhaka-style mustard oil mutton tehari bursting with green chili aroma',
    imageUrl: '/images/menu/mutton-tehari.jpg',
    price: 460,
    isVeg: false,
    spiceLevel: 'HOT',
    prepTimeMinutes: 15,
    recipe: [{ ing: 'mutton', qty: 0.22 }, { ing: 'basmati', qty: 0.2 }, { ing: 'mustard_oil', qty: 0.04 }],
  },
  {
    id: 'ub-item-tandoori-naan',
    categoryId: 'ub-cat-deshi',
    name: 'Tandoori Chicken & Butter Naan',
    description: 'Charcoal-grilled spiced chicken quarter served with warm garlic butter naan',
    imageUrl: '/images/menu/tandoori-butter-naan.jpg',
    price: 360,
    isVeg: false,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 16,
    recipe: [{ ing: 'chicken', qty: 0.24 }, { ing: 'flour', qty: 0.14 }, { ing: 'butter', qty: 0.03 }],
  },

  // Italian Kitchen (5)
  {
    id: 'demo-item-margherita',
    categoryId: 'ub-cat-italian',
    name: 'Margherita Stone-Baked Pizza',
    description: 'Hand-stretched thin dough topped with San Marzano marinara, fresh mozzarella & basil',
    imageUrl: '/images/menu/margherita-pizza.jpg',
    price: 490,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 15,
    recipe: [{ ing: 'flour', qty: 0.22 }, { ing: 'mozzarella', qty: 0.14 }, { ing: 'tomato_puree', qty: 0.08 }],
  },
  {
    id: 'demo-item-pepperoni-pizza',
    categoryId: 'ub-cat-italian',
    name: 'Classic Beef Pepperoni Pizza',
    description: 'Loaded with crispy smoked beef pepperoni slices & melted mozzarella cheese',
    imageUrl: '/images/menu/pepperoni-pizza.jpg',
    price: 620,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 16,
    recipe: [{ ing: 'flour', qty: 0.22 }, { ing: 'mozzarella', qty: 0.15 }, { ing: 'pepperoni', qty: 0.1 }],
  },
  {
    id: 'ub-item-chicken-alfredo',
    categoryId: 'ub-cat-italian',
    name: 'Creamy Chicken Alfredo Pasta',
    description: 'Fettuccine tossed in rich garlic parmesan cream sauce with herb-grilled chicken',
    imageUrl: '/images/menu/chicken-alfredo-pasta.jpg',
    price: 480,
    isVeg: false,
    spiceLevel: 'NONE',
    prepTimeMinutes: 14,
    recipe: [{ ing: 'pasta', qty: 0.18 }, { ing: 'chicken', qty: 0.16 }, { ing: 'cream', qty: 0.12 }],
  },
  {
    id: 'ub-item-spaghetti-bolognese',
    categoryId: 'ub-cat-italian',
    name: 'Spaghetti Beef Bolognese',
    description: 'Slow-simmered minced beef tomato ragu tossed over al dente spaghetti',
    imageUrl: '/images/menu/spaghetti-bolognese.jpg',
    price: 460,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 15,
    recipe: [{ ing: 'pasta', qty: 0.18 }, { ing: 'beef', qty: 0.16 }, { ing: 'tomato_puree', qty: 0.12 }],
  },
  {
    id: 'ub-item-beef-lasagna',
    categoryId: 'ub-cat-italian',
    name: 'Baked Classic Beef Lasagna',
    description: 'Oven-baked layered pasta sheets with rich beef bolognese, bechamel & golden mozzarella',
    imageUrl: '/images/menu/beef-lasagna.jpg',
    price: 540,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 18,
    recipe: [{ ing: 'pasta', qty: 0.18 }, { ing: 'beef', qty: 0.18 }, { ing: 'mozzarella', qty: 0.12 }],
  },

  // Korean Specials (5)
  {
    id: 'ub-item-korean-chicken',
    categoryId: 'ub-cat-korean',
    name: 'Korean Yangnyeom Fried Chicken',
    description: 'Double-fried crispy chicken wings glazed in sweet & spicy garlic gochujang sauce',
    imageUrl: '/images/menu/korean-fried-chicken.jpg',
    price: 450,
    isVeg: false,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 15,
    recipe: [{ ing: 'chicken', qty: 0.25 }, { ing: 'gochujang', qty: 0.05 }, { ing: 'flour', qty: 0.08 }],
  },
  {
    id: 'ub-item-tteokbokki',
    categoryId: 'ub-cat-korean',
    name: 'Spicy Cheesy Tteokbokki',
    description: 'Chewy Korean rice cakes simmered in fiery gochujang sauce topped with melted mozzarella',
    imageUrl: '/images/menu/spicy-tteokbokki.jpg',
    price: 380,
    isVeg: true,
    spiceLevel: 'HOT',
    prepTimeMinutes: 12,
    recipe: [{ ing: 'rice_noodles', qty: 0.22 }, { ing: 'gochujang', qty: 0.06 }, { ing: 'mozzarella', qty: 0.06 }],
  },
  {
    id: 'ub-item-beef-bulgogi',
    categoryId: 'ub-cat-korean',
    name: 'Beef Bulgogi Rice Bowl',
    description: 'Tender soy-pear marinated sliced beef grilled with scallions & sesame over jasmine rice',
    imageUrl: '/images/menu/beef-bulgogi-bowl.jpg',
    price: 520,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 14,
    recipe: [{ ing: 'beef', qty: 0.22 }, { ing: 'jasmine_rice', qty: 0.18 }, { ing: 'herbs_veg', qty: 0.04 }],
  },
  {
    id: 'ub-item-kimchi-rice',
    categoryId: 'ub-cat-korean',
    name: 'Kimchi Fried Rice & Egg',
    description: 'Smoky wok-fried rice with fermented napa kimchi, gochujang & sunny-side fried egg',
    imageUrl: '/images/menu/kimchi-fried-rice.jpg',
    price: 360,
    isVeg: true,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 12,
    recipe: [{ ing: 'jasmine_rice', qty: 0.22 }, { ing: 'gochujang', qty: 0.06 }, { ing: 'herbs_veg', qty: 0.05 }],
  },
  {
    id: 'ub-item-bibimbap',
    categoryId: 'ub-cat-korean',
    name: 'Classic Chicken Bibimbap Bowl',
    description: 'Warm rice bowl crowned with seasoned chicken, sauteed greens, carrot & spicy bibim sauce',
    imageUrl: '/images/menu/bibimbap-bowl.svg',
    price: 460,
    isVeg: false,
    spiceLevel: 'MEDIUM',
    prepTimeMinutes: 14,
    recipe: [{ ing: 'jasmine_rice', qty: 0.18 }, { ing: 'chicken', qty: 0.16 }, { ing: 'herbs_veg', qty: 0.12 }],
  },

  // Seafood Specials (5)
  {
    id: 'demo-item-seafood-platter',
    categoryId: 'ub-cat-seafood',
    name: 'UrbanBite Seafood Platter',
    description: 'Grand platter of grilled tiger prawns, crispy calamari, dory fillet & herb butter rice',
    imageUrl: '/images/menu/seafood-platter.jpg',
    price: 1180,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 20,
    recipe: [{ ing: 'prawns', qty: 0.18 }, { ing: 'calamari', qty: 0.16 }, { ing: 'salmon', qty: 0.14 }],
  },
  {
    id: 'demo-item-garlic-prawns',
    categoryId: 'ub-cat-seafood',
    name: 'Butter Garlic Tiger Prawns',
    description: 'Juicy jumbo prawns seared in cultured garlic herb butter & fresh lemon zest',
    imageUrl: '/images/menu/butter-garlic-prawns.jpg',
    price: 680,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 14,
    recipe: [{ ing: 'prawns', qty: 0.25 }, { ing: 'butter', qty: 0.04 }, { ing: 'herbs_veg', qty: 0.03 }],
  },
  {
    id: 'demo-item-grilled-salmon',
    categoryId: 'ub-cat-seafood',
    name: 'Grilled Norwegian Salmon',
    description: 'Pan-seared salmon fillet with lemon herb butter glaze & seasonal greens',
    imageUrl: '/images/menu/grilled-salmon.jpg',
    price: 890,
    isVeg: false,
    spiceLevel: 'NONE',
    prepTimeMinutes: 16,
    recipe: [{ ing: 'salmon', qty: 0.24 }, { ing: 'butter', qty: 0.03 }, { ing: 'herbs_veg', qty: 0.05 }],
  },
  {
    id: 'demo-item-calamari',
    categoryId: 'ub-cat-seafood',
    name: 'Crispy Golden Calamari',
    description: 'Lightly battered tender squid rings fried crisp and paired with garlic tartar sauce',
    imageUrl: '/images/menu/crispy-calamari.jpg',
    price: 380,
    isVeg: false,
    spiceLevel: 'MILD',
    prepTimeMinutes: 11,
    recipe: [{ ing: 'calamari', qty: 0.24 }, { ing: 'flour', qty: 0.06 }, { ing: 'mustard_oil', qty: 0.04 }],
  },
  {
    id: 'demo-item-chili-crab',
    categoryId: 'ub-cat-seafood',
    name: 'Sweet & Chili Mud Crab',
    description: 'Whole mud crab wok-glazed in signature Dhaka-Thai sweet & spicy chili sauce',
    imageUrl: '/images/menu/sweet-chili-crab.jpg',
    price: 790,
    isVeg: false,
    spiceLevel: 'HOT',
    prepTimeMinutes: 18,
    recipe: [{ ing: 'crab', qty: 0.45 }, { ing: 'thai_paste', qty: 0.04 }, { ing: 'tomato_puree', qty: 0.08 }],
  },

  // Cakes & Pastries (5)
  {
    id: 'ub-item-choco-fudge',
    categoryId: 'ub-cat-cakes',
    name: 'Belgian Chocolate Fudge Cake',
    description: 'Rich triple-layer dark Belgian chocolate sponge finished in glossy ganache',
    imageUrl: '/images/menu/chocolate-fudge-cake.jpg',
    price: 290,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 5,
    recipe: [{ ing: 'chocolate', qty: 0.12 }, { ing: 'flour', qty: 0.08 }, { ing: 'cream', qty: 0.06 }],
  },
  {
    id: 'ub-item-tiramisu',
    categoryId: 'ub-cat-cakes',
    name: 'Classic Espresso Tiramisu',
    description: 'Italian savoiardi ladyfingers layered with espresso & whipped mascarpone mousse',
    imageUrl: '/images/menu/classic-tiramisu.jpg',
    price: 320,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 5,
    recipe: [{ ing: 'mascarpone', qty: 0.12 }, { ing: 'cream', qty: 0.06 }, { ing: 'chocolate', qty: 0.02 }],
  },
  {
    id: 'ub-item-red-velvet',
    categoryId: 'ub-cat-cakes',
    name: 'Red Velvet Cream Pastry',
    description: 'Velvety cocoa sponge frosted with silky vanilla cream cheese icing',
    imageUrl: '/images/menu/red-velvet-pastry.jpg',
    price: 260,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 5,
    recipe: [{ ing: 'flour', qty: 0.08 }, { ing: 'mascarpone', qty: 0.08 }, { ing: 'butter', qty: 0.03 }],
  },
  {
    id: 'ub-item-croissant',
    categoryId: 'ub-cat-cakes',
    name: 'French Butter Croissant',
    description: 'Flaky golden laminated puff pastry baked fresh with cultured French butter',
    imageUrl: '/images/menu/butter-croissant.jpg',
    price: 190,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 6,
    recipe: [{ ing: 'flour', qty: 0.1 }, { ing: 'butter', qty: 0.06 }],
  },
  {
    id: 'ub-item-cheesecake',
    categoryId: 'ub-cat-cakes',
    name: 'Salted Caramel Cheesecake',
    description: 'Creamy baked cheesecake topped with house-made salted butterscotch caramel',
    imageUrl: '/images/menu/caramel-cheesecake.jpg',
    price: 340,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 5,
    recipe: [{ ing: 'mascarpone', qty: 0.14 }, { ing: 'cream', qty: 0.05 }, { ing: 'butter', qty: 0.03 }],
  },

  // Drinks & Beverages (6)
  {
    id: 'demo-item-mango-lassi',
    categoryId: 'ub-cat-drinks',
    name: 'Fresh Mango Lassi',
    description: 'Thick sweet yogurt blended with ripe Rajshahi mango pulp & cardamom',
    imageUrl: '/images/menu/mango-lassi.jpg',
    price: 180,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 5,
    recipe: [{ ing: 'mango', qty: 0.22 }, { ing: 'yogurt', qty: 0.18 }],
  },
  {
    id: 'demo-item-thai-iced-tea',
    categoryId: 'ub-cat-drinks',
    name: 'Thai Iced Milk Tea',
    description: 'Bold brewed Thai Cha Yen sweetened over ice with creamy condensed milk',
    imageUrl: '/images/menu/thai-iced-tea.jpg',
    price: 190,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 5,
    recipe: [{ ing: 'coffee_soda', qty: 1 }, { ing: 'cream', qty: 0.06 }],
  },
  {
    id: 'demo-item-iced-americano',
    categoryId: 'ub-cat-drinks',
    name: 'Iced Caramel Latte',
    description: 'Double-shot chilled espresso poured over cold milk and silky caramel drizzle',
    imageUrl: '/images/menu/iced-caramel-latte.jpg',
    price: 220,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 6,
    recipe: [{ ing: 'coffee_soda', qty: 1 }, { ing: 'cream', qty: 0.05 }],
  },
  {
    id: 'demo-item-lemon-mint',
    categoryId: 'ub-cat-drinks',
    name: 'Mint Lemonade Cooler',
    description: 'Zesty fresh squeezed lemon blended crisp with garden mint leaves & sparkling chill',
    imageUrl: '/images/menu/mint-lemonade.jpg',
    price: 140,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 4,
    recipe: [{ ing: 'herbs_veg', qty: 0.08 }, { ing: 'coffee_soda', qty: 1 }],
  },
  {
    id: 'demo-item-fresh-watermelon-juice',
    categoryId: 'ub-cat-drinks',
    name: 'Fresh Watermelon Juice',
    description: 'Chilled cold-pressed sweet watermelon juice with zero added sugar',
    imageUrl: '/images/menu/watermelon-juice.jpg',
    price: 160,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 5,
    recipe: [{ ing: 'mango', qty: 0.32 }, { ing: 'herbs_veg', qty: 0.02 }],
  },
  {
    id: 'demo-item-cola',
    categoryId: 'ub-cat-drinks',
    name: 'Chilled Soft Drink',
    description: 'Ice-cold classic sparkling soft drink served with fresh lime wedge',
    imageUrl: '/images/menu/chilled-soft-drink.jpg',
    price: 80,
    isVeg: true,
    spiceLevel: 'NONE',
    prepTimeMinutes: 2,
    recipe: [{ ing: 'coffee_soda', qty: 1 }],
  },
];

export async function syncCuratedMenuAndInventory(
  prisma: PrismaClient,
  branchId: string,
  stationId: string,
  ownerId: string,
) {
  // 1. Deactivate/remove obsolete old categories (Starters, Main Course, Fruits, Sides, Desserts) cleanly
  const curatedCatIds = new Set(CURATED_CATEGORIES.map((c) => c.id));
  const curatedItemIds = new Set(CURATED_MENU_ITEMS.map((i) => i.id));

  const oldCats = await prisma.menuCategory.findMany({
    where: { branchId },
    select: { id: true, name: true },
  });
  for (const cat of oldCats) {
    if (!curatedCatIds.has(cat.id)) {
      const remaining = await prisma.menuItem.count({ where: { categoryId: cat.id } });
      if (remaining === 0) {
        await prisma.menuCategory.delete({ where: { id: cat.id } }).catch(() => undefined);
      } else {
        await prisma.menuCategory.update({
          where: { id: cat.id },
          data: { isActive: false, showOnWebsite: false },
        });
      }
    }
  }

  // Upsert the 7 clean categories
  for (const cat of CURATED_CATEGORIES) {
    await prisma.menuCategory.upsert({
      where: { id: cat.id },
      update: { name: cat.name, sortOrder: cat.sortOrder, isActive: true, showOnWebsite: true },
      create: {
        id: cat.id,
        branchId,
        name: cat.name,
        sortOrder: cat.sortOrder,
        isActive: true,
        showOnWebsite: true,
      },
    });
  }

  // Deactivate legacy items not in CURATED_MENU_ITEMS (or delete if never ordered)
  const existingItems = await prisma.menuItem.findMany({
    where: { branchId },
    select: { id: true, _count: { select: { orderItems: true } } },
  });
  for (const oldItem of existingItems) {
    if (!curatedItemIds.has(oldItem.id)) {
      if (oldItem._count.orderItems === 0) {
        await prisma.menuItem.delete({ where: { id: oldItem.id } }).catch(() => undefined);
      } else {
        await prisma.menuItem.update({
          where: { id: oldItem.id },
          data: { isActive: false },
        });
      }
    }
  }

  // Also ensure old placeholder ingredients not in CURATED_INGREDIENTS stay clean or usable
  const ingredientIdByKey = new Map<string, string>();
  const ingredientCostByKey = new Map<string, number>();
  for (const spec of CURATED_INGREDIENTS) {
    ingredientCostByKey.set(spec.key, spec.costPerUnit);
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

    const moves = await prisma.stockMovement.count({ where: { ingredientId: ing.id } });
    if (moves === 0) {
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

  // Upsert all 38 curated menu items WITH real local food photos & computed recipe costPrice
  for (const [idx, item] of CURATED_MENU_ITEMS.entries()) {
    const computedCost = Number(
      item.recipe
        .reduce((s, r) => s + r.qty * (ingredientCostByKey.get(r.ing) ?? 0), 0)
        .toFixed(2),
    );
    await prisma.menuItem.upsert({
      where: { id: item.id },
      update: {
        categoryId: item.categoryId,
        stationId,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        price: item.price,
        halfPrice: item.halfPrice ?? null,
        isVeg: item.isVeg,
        spiceLevel: item.spiceLevel,
        prepTimeMinutes: item.prepTimeMinutes,
        isActive: true,
        inventoryTracking: 'RECIPE',
        costPrice: computedCost > 0 ? computedCost : undefined,
        sortOrder: idx,
      },
      create: {
        id: item.id,
        branchId,
        categoryId: item.categoryId,
        stationId,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        price: item.price,
        halfPrice: item.halfPrice ?? null,
        taxRatePercent: 5,
        isVeg: item.isVeg,
        spiceLevel: item.spiceLevel,
        prepTimeMinutes: item.prepTimeMinutes,
        isActive: true,
        inventoryTracking: 'RECIPE',
        costPrice: computedCost > 0 ? computedCost : 100,
        sortOrder: idx,
      },
    });

    // Replace RecipeIngredient rows cleanly so each item aligns 100% with curated inventory
    await prisma.recipeIngredient.deleteMany({ where: { menuItemId: item.id } });
    for (const line of item.recipe) {
      const ingId = ingredientIdByKey.get(line.ing);
      if (!ingId) continue;
      await prisma.recipeIngredient.create({
        data: {
          menuItemId: item.id,
          ingredientId: ingId,
          quantity: line.qty,
        },
      });
    }
  }

  return ingredientIdByKey;
}

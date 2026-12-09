ALTER TABLE "storefront_accounts" ADD COLUMN "username" TEXT;
CREATE UNIQUE INDEX "storefront_accounts_branchId_username_key" ON "storefront_accounts"("branchId", "username");

UPDATE "menu_items"
SET "imageUrl" = '/demo-menu/' || "id" || '.webp'
WHERE "branchId" = 'demo-branch'
  AND "imageUrl" IS NULL
  AND "id" IN (
    'demo-item-paneer-tikka',
    'demo-item-chicken-65',
    'demo-item-spring-rolls',
    'demo-item-calamari',
    'demo-item-margherita',
    'demo-item-pepperoni-pizza',
    'demo-item-butter-chicken',
    'demo-item-chicken-biryani',
    'demo-item-paneer-masala',
    'demo-item-grilled-salmon',
    'demo-item-garlic-naan',
    'demo-item-butter-roti',
    'demo-item-french-fries',
    'demo-item-lava-cake',
    'demo-item-gulab-jamun',
    'demo-item-mojito',
    'demo-item-cola',
    'demo-item-mango-lassi',
    'demo-item-iced-americano'
  );

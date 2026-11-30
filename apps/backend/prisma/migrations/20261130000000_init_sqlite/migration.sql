-- CreateTable
CREATE TABLE "restaurants" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "legalName" TEXT,
    "logoUrl" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'BDT',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Dhaka',
    "upiVpa" TEXT,
    "upiPayeeName" TEXT,
    "loyaltyPointValue" DECIMAL NOT NULL DEFAULT 1,
    "loyaltyEarnPerCurrency" INTEGER NOT NULL DEFAULT 100,
    "referralEnabled" BOOLEAN NOT NULL DEFAULT false,
    "manufacturingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "requireTableSession" BOOLEAN NOT NULL DEFAULT true,
    "nfcTablesEnabled" BOOLEAN NOT NULL DEFAULT false,
    "autoTableSessions" BOOLEAN NOT NULL DEFAULT false,
    "referralSharerPoints" INTEGER NOT NULL DEFAULT 15,
    "referralReferredPoints" INTEGER NOT NULL DEFAULT 10,
    "referralMinPurchase" DECIMAL NOT NULL DEFAULT 200,
    "onlineMinOrderAmount" DECIMAL NOT NULL DEFAULT 0,
    "onlinePriceAdjustKind" TEXT NOT NULL DEFAULT 'PERCENT',
    "onlinePriceAdjustValue" DECIMAL NOT NULL DEFAULT 0,
    "maxManualDiscountPercent" DECIMAL NOT NULL DEFAULT 100,
    "requireDiscountReason" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "branches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "gstNumber" TEXT,
    "country" TEXT NOT NULL DEFAULT 'BD',
    "taxRegime" TEXT NOT NULL DEFAULT 'INDIA_GST',
    "taxMode" TEXT NOT NULL DEFAULT 'INCLUSIVE',
    "taxLabel" TEXT,
    "taxId" TEXT,
    "autoConfirmOrders" BOOLEAN NOT NULL DEFAULT false,
    "autoConfirmReservations" BOOLEAN NOT NULL DEFAULT false,
    "kioskToken" TEXT,
    "kioskDineInEnabled" BOOLEAN NOT NULL DEFAULT true,
    "kioskTakeawayEnabled" BOOLEAN NOT NULL DEFAULT true,
    "printerPaperWidthMm" INTEGER NOT NULL DEFAULT 80,
    "printerCodepage" TEXT NOT NULL DEFAULT 'CP858',
    "printerColumns" INTEGER,
    "printerConnection" TEXT NOT NULL DEFAULT 'USB',
    "printerHost" TEXT,
    "printerPort" INTEGER NOT NULL DEFAULT 9100,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "branches_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "category" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "departments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "departments_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_permission_overrides" (
    "userId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "effect" TEXT NOT NULL,
    "reason" TEXT,
    "expiresAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("userId", "permissionId"),
    CONSTRAINT "user_permission_overrides_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_permission_overrides_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "roles_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    PRIMARY KEY ("roleId", "permissionId"),
    CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "departmentId" TEXT,
    "name" TEXT NOT NULL,
    "username" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "pinHash" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "dashboardPrefs" JSONB,
    "twoFactorSecret" TEXT,
    "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false,
    "twoFactorRecoveryHashes" JSONB NOT NULL DEFAULT [],
    "sessionsValidFrom" DATETIME,
    "twoFactorLastStep" INTEGER,
    "riderOnline" BOOLEAN NOT NULL DEFAULT false,
    "riderLat" REAL,
    "riderLng" REAL,
    "riderLocationAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "users_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "users_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "users_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_api_keys" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "lastFour" TEXT NOT NULL,
    "lastUsedAt" DATETIME,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_api_keys_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "integration_api_keys" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "branchId" TEXT,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "lastFour" TEXT NOT NULL,
    "scopes" JSONB NOT NULL DEFAULT [],
    "createdById" TEXT NOT NULL,
    "lastUsedAt" DATETIME,
    "revokedAt" DATETIME,
    "expiresAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "integration_api_keys_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "integration_api_keys_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "integration_api_keys_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_branches" (
    "userId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,

    PRIMARY KEY ("userId", "branchId"),
    CONSTRAINT "user_branches_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_branches_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "recipientUserId" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" TEXT,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "notifications_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "backups" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "sizeBytes" INTEGER,
    "s3KeyDb" TEXT,
    "s3KeyUploads" TEXT,
    "sha256" TEXT,
    "triggeredById" TEXT,
    "failureReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" DATETIME,
    CONSTRAINT "backups_triggeredById_fkey" FOREIGN KEY ("triggeredById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "backup_config" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'singleton',
    "endpoint" TEXT NOT NULL,
    "bucket" TEXT NOT NULL,
    "accessKeyId" TEXT NOT NULL,
    "secretAccessKey" TEXT NOT NULL,
    "region" TEXT NOT NULL DEFAULT 'auto',
    "intervalDays" INTEGER NOT NULL DEFAULT 3,
    "retainCount" INTEGER NOT NULL DEFAULT 2,
    "updatedById" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "floors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "floors_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tables" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "floorId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "name" TEXT,
    "capacity" INTEGER NOT NULL DEFAULT 2,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "statusSince" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "posX" REAL NOT NULL DEFAULT 0,
    "posY" REAL NOT NULL DEFAULT 0,
    "width" REAL NOT NULL DEFAULT 80,
    "height" REAL NOT NULL DEFAULT 80,
    "rotation" REAL NOT NULL DEFAULT 0,
    "shape" TEXT NOT NULL DEFAULT 'square',
    "color" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "assignedWaiterId" TEXT,
    "notes" TEXT,
    "qrToken" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "tables_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "floors" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tables_assignedWaiterId_fkey" FOREIGN KEY ("assignedWaiterId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "menu_categories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "showOnWebsite" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "menu_categories_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "kitchen_stations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "printerName" TEXT,
    CONSTRAINT "kitchen_stations_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ingredients" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "unit" TEXT NOT NULL,
    "reorderLevel" DECIMAL NOT NULL DEFAULT 0,
    "currentStock" DECIMAL NOT NULL DEFAULT 0,
    "costPerUnit" DECIMAL NOT NULL DEFAULT 0,
    "kind" TEXT NOT NULL DEFAULT 'PURCHASED',
    "costMethod" TEXT NOT NULL DEFAULT 'AVERAGE',
    "purchaseQuantity" DECIMAL,
    "purchaseUnit" TEXT,
    "purchasePrice" DECIMAL,
    "yieldPercent" DECIMAL NOT NULL DEFAULT 100,
    "conversions" JSONB NOT NULL DEFAULT [],
    "version" INTEGER NOT NULL DEFAULT 1,
    "category" TEXT,
    "storageLocation" TEXT,
    "wasteApprovalQty" DECIMAL,
    "parLevel" DECIMAL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ingredients_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "recipe_ingredients" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "menuItemId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "unit" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "recipe_ingredients_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "recipe_ingredients_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "menu_item_costings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "batchOutputQty" DECIMAL NOT NULL DEFAULT 1,
    "overheads" JSONB NOT NULL DEFAULT [],
    "halfPortionRatio" DECIMAL NOT NULL DEFAULT 0.5,
    "targetMarginPercent" DECIMAL,
    "targetMarkupPercent" DECIMAL,
    "alertDropPoints" DECIMAL NOT NULL DEFAULT 5,
    "baselineCost" DECIMAL,
    "baselineAt" DATETIME,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "menu_item_costings_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "menu_item_costings_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "modifier_ingredients" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "modifierId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "unit" TEXT,
    CONSTRAINT "modifier_ingredients_modifierId_fkey" FOREIGN KEY ("modifierId") REFERENCES "modifiers" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "modifier_ingredients_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "preparations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "outputIngredientId" TEXT NOT NULL,
    "batchOutputQty" DECIMAL NOT NULL,
    "overheads" JSONB NOT NULL DEFAULT [],
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "preparations_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "preparations_outputIngredientId_fkey" FOREIGN KEY ("outputIngredientId") REFERENCES "ingredients" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "preparation_lines" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "preparationId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "unit" TEXT,
    CONSTRAINT "preparation_lines_preparationId_fkey" FOREIGN KEY ("preparationId") REFERENCES "preparations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "preparation_lines_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_runs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "preparationId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "batches" DECIMAL NOT NULL,
    "outputQty" DECIMAL NOT NULL,
    "ingredientCost" DECIMAL NOT NULL,
    "overheadCost" DECIMAL NOT NULL,
    "totalCost" DECIMAL NOT NULL,
    "unitCost" DECIMAL NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "production_runs_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "production_runs_preparationId_fkey" FOREIGN KEY ("preparationId") REFERENCES "preparations" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "gstNumber" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "suppliers_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "poNumber" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "expectedDate" DATETIME,
    "notes" TEXT,
    "totalAmount" DECIMAL NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "purchase_orders_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "purchase_orders_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "purchase_orders_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "purchase_order_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purchaseOrderId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantityOrdered" DECIMAL NOT NULL,
    "unitCost" DECIMAL NOT NULL,
    "quantityReceived" DECIMAL NOT NULL DEFAULT 0,
    CONSTRAINT "purchase_order_items_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "purchase_order_items_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "goods_receipts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "purchaseOrderId" TEXT,
    "supplierId" TEXT NOT NULL,
    "grnNumber" TEXT NOT NULL,
    "notes" TEXT,
    "receivedById" TEXT NOT NULL,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "goods_receipts_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "goods_receipts_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "goods_receipts_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "goods_receipts_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "goods_receipt_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "goodsReceiptId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "purchaseOrderItemId" TEXT,
    "quantity" DECIMAL NOT NULL,
    "unitCost" DECIMAL NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "expiryDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "goods_receipt_items_goodsReceiptId_fkey" FOREIGN KEY ("goodsReceiptId") REFERENCES "goods_receipts" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "goods_receipt_items_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "goods_receipt_items_purchaseOrderItemId_fkey" FOREIGN KEY ("purchaseOrderItemId") REFERENCES "purchase_order_items" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "purchase_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "requestNumber" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "requestedById" TEXT NOT NULL,
    "approvedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "purchase_requests_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "purchase_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "purchase_requests_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "purchase_request_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purchaseRequestId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantityRequested" DECIMAL NOT NULL,
    "notes" TEXT,
    CONSTRAINT "purchase_request_items_purchaseRequestId_fkey" FOREIGN KEY ("purchaseRequestId") REFERENCES "purchase_requests" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "purchase_request_items_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "supplier_quotations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "quotationNumber" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "validUntil" DATETIME,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "supplier_quotations_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "supplier_quotations_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "supplier_quotations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "supplier_quotation_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "supplierQuotationId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantityQuoted" DECIMAL NOT NULL,
    "unitPrice" DECIMAL NOT NULL,
    CONSTRAINT "supplier_quotation_items_supplierQuotationId_fkey" FOREIGN KEY ("supplierQuotationId") REFERENCES "supplier_quotations" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "supplier_quotation_items_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "supplier_invoices" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "purchaseOrderId" TEXT,
    "goodsReceiptId" TEXT,
    "invoiceNumber" TEXT NOT NULL,
    "invoiceDate" DATETIME NOT NULL,
    "dueDate" DATETIME,
    "totalAmount" DECIMAL NOT NULL,
    "amountPaid" DECIMAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "notes" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "supplier_invoices_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "supplier_invoices_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "supplier_invoices_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "supplier_invoices_goodsReceiptId_fkey" FOREIGN KEY ("goodsReceiptId") REFERENCES "goods_receipts" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "supplier_invoices_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "supplier_payments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "supplierInvoiceId" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "reference" TEXT,
    "paidAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "supplier_payments_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "supplier_payments_supplierInvoiceId_fkey" FOREIGN KEY ("supplierInvoiceId") REFERENCES "supplier_invoices" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "supplier_payments_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_batches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "goodsReceiptItemId" TEXT,
    "batchNumber" TEXT NOT NULL,
    "quantityReceived" DECIMAL NOT NULL,
    "quantityRemaining" DECIMAL NOT NULL,
    "unitCost" DECIMAL NOT NULL,
    "expiryDate" DATETIME,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_batches_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_batches_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stock_batches_goodsReceiptItemId_fkey" FOREIGN KEY ("goodsReceiptItemId") REFERENCES "goods_receipt_items" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "batchId" TEXT,
    "type" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "note" TEXT,
    "orderId" TEXT,
    "productionEntryId" TEXT,
    "wasteEntryId" TEXT,
    "deviceId" TEXT,
    "locationId" TEXT,
    "journalEntryId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_movements_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_movements_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stock_movements_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "stock_batches" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "stock_movements_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "waste_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "batchId" TEXT,
    "quantity" DECIMAL NOT NULL,
    "reason" TEXT NOT NULL,
    "unitCostAtWaste" DECIMAL NOT NULL,
    "notes" TEXT,
    "entryId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "waste_logs_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "waste_logs_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "waste_logs_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "stock_batches" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "waste_logs_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "waste_entries" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "waste_logs_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "menu_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "stationId" TEXT,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "description" TEXT,
    "imageUrl" TEXT,
    "price" DECIMAL NOT NULL,
    "taxRatePercent" DECIMAL NOT NULL DEFAULT 0,
    "costPrice" DECIMAL,
    "prepTimeMinutes" INTEGER,
    "calories" INTEGER,
    "isVeg" BOOLEAN NOT NULL DEFAULT true,
    "isVegan" BOOLEAN NOT NULL DEFAULT false,
    "isJain" BOOLEAN NOT NULL DEFAULT false,
    "isHalal" BOOLEAN NOT NULL DEFAULT false,
    "isGlutenFree" BOOLEAN NOT NULL DEFAULT false,
    "spiceLevel" TEXT NOT NULL DEFAULT 'NONE',
    "allergens" JSONB NOT NULL DEFAULT [],
    "availableFrom" TEXT,
    "availableTo" TEXT,
    "isSeasonal" BOOLEAN NOT NULL DEFAULT false,
    "seasonStart" DATETIME,
    "seasonEnd" DATETIME,
    "barcode" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isCombo" BOOLEAN NOT NULL DEFAULT false,
    "inventoryTracking" TEXT NOT NULL DEFAULT 'NONE',
    "stockIngredientId" TEXT,
    "stockQuantityPerSale" DECIMAL NOT NULL DEFAULT 1,
    "halfPrice" DECIMAL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "menu_items_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "menu_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "menu_categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "menu_items_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "kitchen_stations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "menu_items_stockIngredientId_fkey" FOREIGN KEY ("stockIngredientId") REFERENCES "ingredients" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "modifier_groups" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minSelect" INTEGER NOT NULL DEFAULT 0,
    "maxSelect" INTEGER NOT NULL DEFAULT 1,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "modifier_groups_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "modifiers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceAdjustment" DECIMAL NOT NULL DEFAULT 0,
    "taxRatePercent" DECIMAL,
    "kitchenNote" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "modifiers_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "modifier_groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "menu_item_modifier_groups" (
    "menuItemId" TEXT NOT NULL,
    "modifierGroupId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY ("menuItemId", "modifierGroupId"),
    CONSTRAINT "menu_item_modifier_groups_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "menu_item_modifier_groups_modifierGroupId_fkey" FOREIGN KEY ("modifierGroupId") REFERENCES "modifier_groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "birthday" DATETIME,
    "anniversary" DATETIME,
    "allergies" TEXT,
    "notes" TEXT,
    "loyaltyPoints" INTEGER NOT NULL DEFAULT 0,
    "referralCode" TEXT,
    "marketingOptOut" BOOLEAN NOT NULL DEFAULT false,
    "walletBalance" DECIMAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customers_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "customer_addresses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "label" TEXT,
    "line1" TEXT NOT NULL,
    "street" TEXT,
    "landmark" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "instructions" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "customer_addresses_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "gift_cards" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "initialValue" DECIMAL NOT NULL,
    "balance" DECIMAL NOT NULL,
    "customerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "gift_cards_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "gift_cards_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "gift_card_redemptions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "giftCardId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "gift_card_redemptions_giftCardId_fkey" FOREIGN KEY ("giftCardId") REFERENCES "gift_cards" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "gift_card_redemptions_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "combo_components" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "comboItemId" TEXT NOT NULL,
    "componentItemId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "combo_components_comboItemId_fkey" FOREIGN KEY ("comboItemId") REFERENCES "menu_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "combo_components_componentItemId_fkey" FOREIGN KEY ("componentItemId") REFERENCES "menu_items" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'DINE_IN',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "channel" TEXT NOT NULL DEFAULT 'STAFF',
    "acceptance" TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
    "payIntent" TEXT,
    "heldForPayment" BOOLEAN NOT NULL DEFAULT false,
    "tableId" TEXT,
    "guestCount" INTEGER,
    "guestName" TEXT,
    "customerId" TEXT,
    "createdById" TEXT NOT NULL,
    "subtotal" DECIMAL NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL NOT NULL DEFAULT 0,
    "tipAmount" DECIMAL NOT NULL DEFAULT 0,
    "requestedRedeemPoints" INTEGER NOT NULL DEFAULT 0,
    "loyaltyPointsRedeemed" INTEGER NOT NULL DEFAULT 0,
    "loyaltyDiscountAmount" DECIMAL NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL NOT NULL DEFAULT 0,
    "notes" TEXT,
    "cancelReason" TEXT,
    "cancelledAt" DATETIME,
    "cancelledById" TEXT,
    "cancelSource" TEXT,
    "acceptedAt" DATETIME,
    "acceptedById" TEXT,
    "discountType" TEXT,
    "discountValue" DECIMAL,
    "discountReason" TEXT,
    "clientRequestId" TEXT,
    "integrationKeyId" TEXT,
    "clientRequestHash" TEXT,
    "deliveryZoneId" TEXT,
    "deliveryFee" DECIMAL NOT NULL DEFAULT 0,
    "deliveryAddress" TEXT,
    "deliveryPincode" TEXT,
    "deliveryPhone" TEXT,
    "deliveryLat" REAL,
    "deliveryLng" REAL,
    "deliveryPlace" TEXT,
    "deliveryStatus" TEXT,
    "driverId" TEXT,
    "deliveryEtaAt" DATETIME,
    "assignedAt" DATETIME,
    "pickedUpAt" DATETIME,
    "deliveredAt" DATETIME,
    "deliveryFailedReason" TEXT,
    "scheduledFor" DATETIME,
    "externalSource" TEXT,
    "externalOrderId" TEXT,
    "externalCustomerRef" TEXT,
    "couponCode" TEXT,
    "promotionName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "billedAt" DATETIME,
    CONSTRAINT "orders_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "orders_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "tables" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "orders_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "orders_integrationKeyId_fkey" FOREIGN KEY ("integrationKeyId") REFERENCES "integration_api_keys" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "orders_deliveryZoneId_fkey" FOREIGN KEY ("deliveryZoneId") REFERENCES "delivery_zones" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "orders_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "nameSnapshot" TEXT NOT NULL,
    "unitPriceSnapshot" DECIMAL NOT NULL,
    "taxRateSnapshot" DECIMAL NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "lineTotal" DECIMAL NOT NULL,
    "kitchenNote" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "portion" TEXT,
    "portionRatio" DECIMAL NOT NULL DEFAULT 1,
    CONSTRAINT "order_items_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "order_items_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "order_item_costs" (
    "orderItemId" TEXT NOT NULL PRIMARY KEY,
    "unitCost" DECIMAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_item_costs_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "order_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "order_item_modifiers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderItemId" TEXT NOT NULL,
    "modifierId" TEXT NOT NULL,
    "nameSnapshot" TEXT NOT NULL,
    "priceAdjSnapshot" DECIMAL NOT NULL,
    CONSTRAINT "order_item_modifiers_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "order_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "order_item_modifiers_modifierId_fkey" FOREIGN KEY ("modifierId") REFERENCES "modifiers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "kots" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "stationId" TEXT,
    "ticketNumber" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "isPriority" BOOLEAN NOT NULL DEFAULT false,
    "printedCount" INTEGER NOT NULL DEFAULT 0,
    "printedAt" DATETIME,
    "lastPrintError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" DATETIME,
    "readyAt" DATETIME,
    "servedAt" DATETIME,
    "acceptedById" TEXT,
    "rejectedAt" DATETIME,
    "rejectedById" TEXT,
    "rejectReason" TEXT,
    CONSTRAINT "kots_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "kots_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "kitchen_stations" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "kot_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kotId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    CONSTRAINT "kot_items_kotId_fkey" FOREIGN KEY ("kotId") REFERENCES "kots" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "kot_items_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "order_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "reservations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "guestCount" INTEGER NOT NULL,
    "reservedAt" DATETIME NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 90,
    "tableId" TEXT,
    "specialRequests" TEXT,
    "deposit" DECIMAL,
    "status" TEXT NOT NULL DEFAULT 'RESERVED',
    "channel" TEXT NOT NULL DEFAULT 'STAFF',
    "reminderSentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "reservations_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "reservations_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "tables" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "waitlist_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "phone" TEXT,
    "partySize" INTEGER NOT NULL,
    "quotedWaitMinutes" INTEGER,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "tableId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seatedAt" DATETIME,
    CONSTRAINT "waitlist_entries_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "waitlist_entries_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "tables" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "reference" TEXT,
    "tendered" DECIMAL,
    "changeGiven" DECIMAL,
    "createdById" TEXT,
    "clientRequestId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "refunds" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "reason" TEXT,
    "method" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clientRequestId" TEXT,
    CONSTRAINT "refunds_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "refunds_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "order_item_stock_returns" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderItemId" TEXT NOT NULL,
    "refundId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_item_stock_returns_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "order_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "order_item_stock_returns_refundId_fkey" FOREIGN KEY ("refundId") REFERENCES "refunds" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "download_stats" (
    "channel" TEXT NOT NULL PRIMARY KEY,
    "count" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "attendance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clockInAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clockOutAt" DATETIME,
    "note" TEXT,
    "breakMinutes" INTEGER NOT NULL DEFAULT 0,
    "clockInKey" TEXT,
    "clockOutKey" TEXT,
    CONSTRAINT "attendance_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "delivery_zones" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fee" DECIMAL NOT NULL DEFAULT 0,
    "minOrderAmount" DECIMAL NOT NULL DEFAULT 0,
    "etaMinutes" INTEGER NOT NULL DEFAULT 45,
    "pincodes" JSONB NOT NULL DEFAULT [],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "delivery_zones_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "table_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" DATETIME,
    CONSTRAINT "table_requests_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "tables" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "shifts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "endsAt" DATETIME NOT NULL,
    "note" TEXT,
    CONSTRAINT "shifts_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "shifts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'ANNUAL',
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decidedById" TEXT,
    "decidedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "leave_requests_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "leave_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "leave_requests_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "staff_pay" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "payType" TEXT NOT NULL DEFAULT 'MONTHLY',
    "rate" DECIMAL NOT NULL DEFAULT 0,
    "overtimeAfterHours" DECIMAL,
    "overtimeMultiplier" DECIMAL NOT NULL DEFAULT 1.5,
    "lateGraceMinutes" INTEGER,
    "deductAbsence" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "staff_pay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "payroll_runs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "periodStart" DATETIME NOT NULL,
    "periodEnd" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "tipPool" DECIMAL NOT NULL DEFAULT 0,
    "totalNet" DECIMAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalizedAt" DATETIME,
    "paidAt" DATETIME,
    "paidById" TEXT,
    "paymentMethod" TEXT,
    "paymentRef" TEXT,
    CONSTRAINT "payroll_runs_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "payroll_lines" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "hoursWorked" DECIMAL NOT NULL,
    "basePay" DECIMAL NOT NULL,
    "tipShare" DECIMAL NOT NULL DEFAULT 0,
    "unpaidLeaveDeduction" DECIMAL NOT NULL DEFAULT 0,
    "allowances" DECIMAL NOT NULL DEFAULT 0,
    "bonus" DECIMAL NOT NULL DEFAULT 0,
    "advanceRecovery" DECIMAL NOT NULL DEFAULT 0,
    "otherDeductions" DECIMAL NOT NULL DEFAULT 0,
    "adjustmentNote" TEXT,
    "netPay" DECIMAL NOT NULL,
    "overtimeHours" DECIMAL NOT NULL DEFAULT 0,
    "overtimePay" DECIMAL NOT NULL DEFAULT 0,
    "lateMinutes" INTEGER NOT NULL DEFAULT 0,
    "lateDeduction" DECIMAL NOT NULL DEFAULT 0,
    "absentDays" INTEGER NOT NULL DEFAULT 0,
    "absenceDeduction" DECIMAL NOT NULL DEFAULT 0,
    "calcInputs" JSONB,
    CONSTRAINT "payroll_lines_runId_fkey" FOREIGN KEY ("runId") REFERENCES "payroll_runs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payroll_lines_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "spentOn" DATETIME NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "note" TEXT,
    "paidFromCash" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clientRequestId" TEXT,
    CONSTRAINT "expenses_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "expenses_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cash_closings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "businessDate" DATETIME NOT NULL,
    "openingFloat" DECIMAL NOT NULL DEFAULT 0,
    "cashSales" DECIMAL NOT NULL,
    "cashExpenses" DECIMAL NOT NULL DEFAULT 0,
    "expectedCash" DECIMAL NOT NULL,
    "countedCash" DECIMAL NOT NULL,
    "variance" DECIMAL NOT NULL,
    "note" TEXT,
    "closedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cash_closings_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "coupons" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" DECIMAL NOT NULL,
    "minOrderAmount" DECIMAL NOT NULL DEFAULT 0,
    "maxDiscount" DECIMAL,
    "validFrom" DATETIME,
    "validUntil" DATETIME,
    "usageLimit" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "coupons_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" DECIMAL NOT NULL,
    "daysOfWeek" JSONB NOT NULL DEFAULT [],
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "promotions_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "segment" TEXT NOT NULL DEFAULT 'ALL',
    "message" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSentAt" DATETIME,
    "lastSentCount" INTEGER,
    CONSTRAINT "campaigns_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "equipment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "serviceIntervalDays" INTEGER,
    "lastServicedAt" DATETIME,
    "nextDueAt" DATETIME,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "equipment_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "service_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "equipmentId" TEXT NOT NULL,
    "servicedAt" DATETIME NOT NULL,
    "cost" DECIMAL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "service_logs_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "equipment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'SOP',
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "documents_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "webhook_endpoints" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "events" JSONB NOT NULL DEFAULT [],
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "webhook_endpoints_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "webhook_deliveries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "endpointId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastStatusCode" INTEGER,
    "lastError" TEXT,
    "nextAttemptAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" DATETIME,
    CONSTRAINT "webhook_deliveries_endpointId_fkey" FOREIGN KEY ("endpointId") REFERENCES "webhook_endpoints" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "budgets_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "bank_transactions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "postedOn" DATETIME NOT NULL,
    "description" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT '',
    "amount" DECIMAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'UNMATCHED',
    "expenseId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "bank_transactions_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "fromBranchId" TEXT NOT NULL,
    "toBranchId" TEXT NOT NULL,
    "fromBranchName" TEXT NOT NULL,
    "toBranchName" TEXT NOT NULL,
    "ingredientName" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "unitCost" DECIMAL NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "document_files" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BLOB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "document_files_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "documents" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "report_schedules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "reportKey" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'xlsx',
    "recipients" JSONB NOT NULL DEFAULT [],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSentAt" DATETIME,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "report_schedules_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "verifactu_settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "environment" TEXT NOT NULL DEFAULT 'TEST',
    "seriesPrefix" TEXT NOT NULL DEFAULT 'T1',
    "nextNumber" INTEGER NOT NULL DEFAULT 1,
    "nextRefundNumber" INTEGER NOT NULL DEFAULT 1,
    "installationNumber" TEXT NOT NULL,
    "certEncrypted" BLOB,
    "certPasswordEncrypted" BLOB,
    "certSubject" TEXT,
    "certExpiresAt" DATETIME,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "verifactu_settings_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "verifactu_records" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "issuerNif" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "invoiceType" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "issueDate" TEXT NOT NULL,
    "taxTotalCents" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "generatedAt" TEXT NOT NULL,
    "previousHash" TEXT,
    "hash" TEXT NOT NULL,
    "xml" TEXT NOT NULL,
    "qrUrl" TEXT,
    "environment" TEXT NOT NULL,
    "orderId" TEXT,
    "refundId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "csv" TEXT,
    "errorCode" TEXT,
    "errorText" TEXT,
    "responseXml" TEXT,
    "submittedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "verifactu_records_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sync_state" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "role" TEXT NOT NULL DEFAULT 'client',
    "deviceId" TEXT NOT NULL,
    "serverUrl" TEXT,
    "apiKey" TEXT,
    "seeded" BOOLEAN NOT NULL DEFAULT false,
    "lastPullSeq" BIGINT NOT NULL DEFAULT 0,
    "lastPushSeq" BIGINT NOT NULL DEFAULT 0,
    "lastSyncAt" DATETIME,
    "lastError" TEXT,
    "conflicts" JSONB NOT NULL DEFAULT []
);

-- CreateTable
CREATE TABLE "sync_changes" (
    "seq" BIGINT NOT NULL PRIMARY KEY,
    "tbl" TEXT NOT NULL,
    "pk" JSONB NOT NULL,
    "pkKey" TEXT NOT NULL,
    "op" TEXT NOT NULL,
    "row" JSONB,
    "ts" DATETIME NOT NULL,
    "origin" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "integration_connections" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'PENDING_CONFIGURATION',
    "externalAccountId" TEXT,
    "credentialsEnc" TEXT,
    "config" JSONB,
    "lastSyncAt" DATETIME,
    "lastSuccessAt" DATETIME,
    "lastError" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "integration_connections_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "integration_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "integration_logs_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "integration_connections" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "referrals" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "referrerId" TEXT NOT NULL,
    "referredId" TEXT NOT NULL,
    "sharedItemId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "referrerPoints" INTEGER,
    "referredPoints" INTEGER,
    "qualifyingOrderId" TEXT,
    "rewardedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "referrals_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "referrals_referredId_fkey" FOREIGN KEY ("referredId") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "points_ledger" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "referralId" TEXT,
    "orderId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "points_ledger_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "device_tokens" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "appVersion" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "device_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "payment_gateway_catalog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "countries" JSONB NOT NULL DEFAULT [],
    "integration" TEXT NOT NULL,
    "docsUrl" TEXT NOT NULL,
    "adapter" TEXT,
    "notes" TEXT,
    "sources" JSONB NOT NULL DEFAULT [],
    "researchedAt" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "payment_gateway_catalog_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "payment_gateway_connections" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "mode" TEXT NOT NULL DEFAULT 'TEST',
    "liveConfirmedAt" DATETIME,
    "liveConfirmedById" TEXT,
    "testCredentialsEnc" TEXT,
    "liveCredentialsEnc" TEXT,
    "testKeys" JSONB NOT NULL DEFAULT [],
    "liveKeys" JSONB NOT NULL DEFAULT [],
    "lastError" TEXT,
    "lastTestedAt" DATETIME,
    "lastTestOk" BOOLEAN,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "payment_gateway_connections_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "gateway_payments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "providerRef" TEXT,
    "providerPaymentId" TEXT,
    "checkoutUrl" TEXT,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "appliedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "gateway_payments_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "gateway_webhook_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "gateway_refunds" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "gatewayPaymentId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "providerRefundId" TEXT,
    "refundId" TEXT,
    "reason" TEXT,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "gateway_refunds_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "entryNo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "producedAt" DATETIME NOT NULL,
    "shift" TEXT,
    "location" TEXT,
    "batchRef" TEXT,
    "notes" TEXT,
    "responsibleId" TEXT,
    "idempotencyKey" TEXT,
    "deviceId" TEXT,
    "costed" BOOLEAN NOT NULL DEFAULT false,
    "ingredientCost" DECIMAL,
    "additionalCost" DECIMAL,
    "totalCost" DECIMAL,
    "unitCost" DECIMAL,
    "manufacturedOn" DATETIME,
    "expiryDate" DATETIME,
    "priceMenuItemId" TEXT,
    "proposedPrice" DECIMAL,
    "expectedPrice" DECIMAL,
    "priceChangeId" TEXT,
    "menuItemId" TEXT,
    "sellingPriceAtPost" DECIMAL,
    "qualityResult" TEXT,
    "qualityGrade" TEXT,
    "qualityNotes" TEXT,
    "qualityById" TEXT,
    "qualityAt" DATETIME,
    "recipeKind" TEXT,
    "recipeId" TEXT,
    "recipeName" TEXT,
    "recipeSnapshot" JSONB,
    "sourcePoId" TEXT,
    "sourcePoNumber" TEXT,
    "sourceSupplier" TEXT,
    "allocationMethod" TEXT,
    "correctsEntryId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "postedById" TEXT,
    "postedAt" DATETIME,
    "voidedById" TEXT,
    "voidedAt" DATETIME,
    "voidReason" TEXT,
    CONSTRAINT "production_entries_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "production_entries_correctsEntryId_fkey" FOREIGN KEY ("correctsEntryId") REFERENCES "production_entries" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_lines" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entryId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "enteredQuantity" DECIMAL NOT NULL,
    "enteredUnit" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "unitRate" DECIMAL,
    "lineCost" DECIMAL,
    "rejectedQuantity" DECIMAL NOT NULL DEFAULT 0,
    "locationId" TEXT,
    "locationName" TEXT,
    "lotNumber" TEXT,
    "expectedQuantity" DECIMAL,
    "directToIngredientId" TEXT,
    "allocationPercent" DECIMAL,
    "allocatedCost" DECIMAL,
    "goodUnitCost" DECIMAL,
    CONSTRAINT "production_lines_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "production_entries" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "production_lines_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "waste_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "enteredQuantity" DECIMAL NOT NULL,
    "enteredUnit" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "reason" TEXT NOT NULL,
    "shift" TEXT,
    "location" TEXT,
    "note" TEXT,
    "occurredAt" DATETIME NOT NULL,
    "includedInProduction" BOOLEAN NOT NULL DEFAULT false,
    "productionEntryId" TEXT,
    "photoUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'POSTED',
    "idempotencyKey" TEXT,
    "deviceId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedById" TEXT,
    "approvedAt" DATETIME,
    "decisionNote" TEXT,
    "reversedById" TEXT,
    "reversedAt" DATETIME,
    "reverseReason" TEXT,
    CONSTRAINT "waste_entries_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "waste_entries_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "floor_layouts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "floorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "tables" JSONB NOT NULL DEFAULT [],
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "floor_layouts_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "floors" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pos_devices" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "restaurantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "platform" TEXT,
    "appVersion" TEXT,
    "enrolledAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSyncAt" DATETIME,
    "pendingCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "revokedAt" DATETIME,
    "revokedById" TEXT,
    CONSTRAINT "pos_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "phone_till_closings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "deviceName" TEXT NOT NULL,
    "businessDate" DATETIME NOT NULL,
    "openingFloat" DECIMAL NOT NULL DEFAULT 0,
    "cashSales" DECIMAL NOT NULL,
    "cashRefunds" DECIMAL NOT NULL DEFAULT 0,
    "cashExpenses" DECIMAL NOT NULL DEFAULT 0,
    "expectedCash" DECIMAL NOT NULL,
    "countedCash" DECIMAL NOT NULL,
    "variance" DECIMAL NOT NULL,
    "netSales" DECIMAL NOT NULL DEFAULT 0,
    "closedByName" TEXT,
    "closedAt" DATETIME NOT NULL,
    "syncedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "phone_till_closings_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_takes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "takenAt" DATETIME NOT NULL,
    "area" TEXT,
    "note" TEXT,
    "idempotencyKey" TEXT,
    "deviceId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lines" JSONB NOT NULL,
    CONSTRAINT "stock_takes_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_locations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_locations_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_levels" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ingredientId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "stock_levels_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_levels_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "stock_locations" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "location_transfers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "fromLocationId" TEXT,
    "toLocationId" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "note" TEXT,
    "idempotencyKey" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "public_order_keys" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "buzzers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "number" TEXT,
    "tableId" TEXT,
    "driver" TEXT NOT NULL DEFAULT 'SIMULATED',
    "webhookUrl" TEXT,
    "webhookSecret" TEXT,
    "deviceToken" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSeenAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "buzzers_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "buzzer_calls" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "buzzerId" TEXT NOT NULL,
    "orderId" TEXT,
    "tableId" TEXT,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" DATETIME,
    "ackedAt" DATETIME,
    "expiresAt" DATETIME NOT NULL,
    CONSTRAINT "buzzer_calls_buzzerId_fkey" FOREIGN KEY ("buzzerId") REFERENCES "buzzers" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "display_terminals" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "idleSeconds" INTEGER NOT NULL DEFAULT 45,
    "thankYouSeconds" INTEGER NOT NULL DEFAULT 8,
    "adSlideSeconds" INTEGER NOT NULL DEFAULT 10,
    "adFit" TEXT NOT NULL DEFAULT 'contain',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "state" JSONB,
    "stateAt" DATETIME,
    "lastSeenAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "display_terminals_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "display_ads" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "terminalId" TEXT,
    "kind" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "durationSec" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "startsOn" DATETIME,
    "endsOn" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "display_ads_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "production_costs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entryId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "amount" DECIMAL NOT NULL,
    "included" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "production_costs_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "production_entries" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "menu_price_changes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "oldPrice" DECIMAL NOT NULL,
    "newPrice" DECIMAL NOT NULL,
    "changedById" TEXT NOT NULL,
    "changedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL DEFAULT 'STOCK_JOURNAL',
    "productionEntryId" TEXT,
    "unitCostAtChange" DECIMAL
);

-- CreateTable
CREATE TABLE "table_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "codeHash" TEXT NOT NULL,
    "openedById" TEXT,
    "openedVia" TEXT NOT NULL DEFAULT 'STAFF',
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "closedAt" DATETIME,
    "closedReason" TEXT,
    "failedTries" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "joinSecret" TEXT
);

-- CreateTable
CREATE TABLE "table_session_grants" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "table_session_grants_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "table_sessions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "order_ratings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "nfc_tags" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "publicRef" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "label" TEXT,
    "mode" TEXT NOT NULL DEFAULT 'SECURE',
    "status" TEXT NOT NULL DEFAULT 'PROVISIONING',
    "uid" TEXT,
    "keyVersion" INTEGER NOT NULL DEFAULT 1,
    "metaKeySealed" TEXT,
    "fileKeySealed" TEXT,
    "lastCounter" INTEGER NOT NULL DEFAULT -1,
    "lastAuthAt" DATETIME,
    "disabledAt" DATETIME,
    "disabledReason" TEXT,
    "replacesId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "nfc_tags_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "nfc_tags_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "tables" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "nfc_taps" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tagId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "counter" INTEGER,
    "result" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "nfc_taps_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "nfc_tags" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "table_accesses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tableId" TEXT NOT NULL,
    "tagId" TEXT,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "lastUsedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "table_accesses_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "tables" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "product_recipes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "outputIngredientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "baseOutputQty" DECIMAL NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "product_recipes_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "product_recipes_outputIngredientId_fkey" FOREIGN KEY ("outputIngredientId") REFERENCES "ingredients" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "product_recipe_lines" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recipeId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "unit" TEXT NOT NULL,
    CONSTRAINT "product_recipe_lines_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "product_recipes" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "product_recipe_lines_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "delivery_assignments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "fromDriverId" TEXT,
    "toDriverId" TEXT,
    "reason" TEXT,
    "assignedById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "delivery_assignments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "delivery_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_journal_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "entryNo" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "occurredAt" DATETIME NOT NULL,
    "reason" TEXT,
    "notes" TEXT,
    "idempotencyKey" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "postedById" TEXT,
    "postedAt" DATETIME,
    "voidedById" TEXT,
    "voidedAt" DATETIME,
    "voidReason" TEXT,
    CONSTRAINT "stock_journal_entries_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stock_journal_lines" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entryId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "direction" TEXT NOT NULL,
    "enteredQuantity" DECIMAL NOT NULL,
    "enteredUnit" TEXT NOT NULL,
    "quantity" DECIMAL NOT NULL,
    "fromLocationId" TEXT,
    "fromLocationName" TEXT,
    "toLocationId" TEXT,
    "toLocationName" TEXT,
    "wasteReason" TEXT,
    "note" TEXT,
    "unitCost" DECIMAL,
    "wasteEntryId" TEXT,
    CONSTRAINT "stock_journal_lines_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "stock_journal_entries" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_journal_lines_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ingredients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "branches_kioskToken_key" ON "branches"("kioskToken");

-- CreateIndex
CREATE INDEX "branches_restaurantId_idx" ON "branches"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE UNIQUE INDEX "departments_restaurantId_name_key" ON "departments"("restaurantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "roles_restaurantId_name_key" ON "roles"("restaurantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "users_restaurantId_idx" ON "users"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "users_restaurantId_email_key" ON "users"("restaurantId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "staff_api_keys_tokenHash_key" ON "staff_api_keys"("tokenHash");

-- CreateIndex
CREATE INDEX "staff_api_keys_userId_idx" ON "staff_api_keys"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "integration_api_keys_tokenHash_key" ON "integration_api_keys"("tokenHash");

-- CreateIndex
CREATE INDEX "integration_api_keys_restaurantId_idx" ON "integration_api_keys"("restaurantId");

-- CreateIndex
CREATE INDEX "integration_api_keys_branchId_idx" ON "integration_api_keys"("branchId");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs"("entity", "entityId");

-- CreateIndex
CREATE INDEX "notifications_branchId_recipientUserId_readAt_idx" ON "notifications"("branchId", "recipientUserId", "readAt");

-- CreateIndex
CREATE INDEX "backups_status_createdAt_idx" ON "backups"("status", "createdAt");

-- CreateIndex
CREATE INDEX "floors_branchId_idx" ON "floors"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "tables_qrToken_key" ON "tables"("qrToken");

-- CreateIndex
CREATE INDEX "tables_floorId_idx" ON "tables"("floorId");

-- CreateIndex
CREATE UNIQUE INDEX "tables_floorId_number_key" ON "tables"("floorId", "number");

-- CreateIndex
CREATE INDEX "menu_categories_branchId_idx" ON "menu_categories"("branchId");

-- CreateIndex
CREATE INDEX "kitchen_stations_branchId_idx" ON "kitchen_stations"("branchId");

-- CreateIndex
CREATE INDEX "ingredients_branchId_idx" ON "ingredients"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "ingredients_branchId_name_key" ON "ingredients"("branchId", "name");

-- CreateIndex
CREATE INDEX "recipe_ingredients_menuItemId_idx" ON "recipe_ingredients"("menuItemId");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_ingredients_menuItemId_ingredientId_key" ON "recipe_ingredients"("menuItemId", "ingredientId");

-- CreateIndex
CREATE UNIQUE INDEX "menu_item_costings_menuItemId_key" ON "menu_item_costings"("menuItemId");

-- CreateIndex
CREATE INDEX "menu_item_costings_branchId_idx" ON "menu_item_costings"("branchId");

-- CreateIndex
CREATE INDEX "modifier_ingredients_modifierId_idx" ON "modifier_ingredients"("modifierId");

-- CreateIndex
CREATE UNIQUE INDEX "modifier_ingredients_modifierId_ingredientId_key" ON "modifier_ingredients"("modifierId", "ingredientId");

-- CreateIndex
CREATE UNIQUE INDEX "preparations_outputIngredientId_key" ON "preparations"("outputIngredientId");

-- CreateIndex
CREATE INDEX "preparations_branchId_idx" ON "preparations"("branchId");

-- CreateIndex
CREATE INDEX "preparation_lines_preparationId_idx" ON "preparation_lines"("preparationId");

-- CreateIndex
CREATE UNIQUE INDEX "preparation_lines_preparationId_ingredientId_key" ON "preparation_lines"("preparationId", "ingredientId");

-- CreateIndex
CREATE INDEX "production_runs_preparationId_createdAt_idx" ON "production_runs"("preparationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "production_runs_branchId_idempotencyKey_key" ON "production_runs"("branchId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "suppliers_branchId_idx" ON "suppliers"("branchId");

-- CreateIndex
CREATE INDEX "purchase_orders_branchId_status_idx" ON "purchase_orders"("branchId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_branchId_poNumber_key" ON "purchase_orders"("branchId", "poNumber");

-- CreateIndex
CREATE INDEX "purchase_order_items_purchaseOrderId_idx" ON "purchase_order_items"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "goods_receipts_branchId_idx" ON "goods_receipts"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "goods_receipts_branchId_grnNumber_key" ON "goods_receipts"("branchId", "grnNumber");

-- CreateIndex
CREATE INDEX "goods_receipt_items_goodsReceiptId_idx" ON "goods_receipt_items"("goodsReceiptId");

-- CreateIndex
CREATE INDEX "purchase_requests_branchId_status_idx" ON "purchase_requests"("branchId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_requests_branchId_requestNumber_key" ON "purchase_requests"("branchId", "requestNumber");

-- CreateIndex
CREATE INDEX "purchase_request_items_purchaseRequestId_idx" ON "purchase_request_items"("purchaseRequestId");

-- CreateIndex
CREATE INDEX "supplier_quotations_branchId_supplierId_idx" ON "supplier_quotations"("branchId", "supplierId");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_quotations_branchId_quotationNumber_key" ON "supplier_quotations"("branchId", "quotationNumber");

-- CreateIndex
CREATE INDEX "supplier_quotation_items_supplierQuotationId_idx" ON "supplier_quotation_items"("supplierQuotationId");

-- CreateIndex
CREATE INDEX "supplier_invoices_branchId_supplierId_status_idx" ON "supplier_invoices"("branchId", "supplierId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_invoices_branchId_invoiceNumber_key" ON "supplier_invoices"("branchId", "invoiceNumber");

-- CreateIndex
CREATE INDEX "supplier_payments_branchId_supplierInvoiceId_idx" ON "supplier_payments"("branchId", "supplierInvoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_batches_goodsReceiptItemId_key" ON "stock_batches"("goodsReceiptItemId");

-- CreateIndex
CREATE INDEX "stock_batches_branchId_ingredientId_receivedAt_idx" ON "stock_batches"("branchId", "ingredientId", "receivedAt");

-- CreateIndex
CREATE INDEX "stock_movements_branchId_ingredientId_createdAt_idx" ON "stock_movements"("branchId", "ingredientId", "createdAt");

-- CreateIndex
CREATE INDEX "stock_movements_orderId_idx" ON "stock_movements"("orderId");

-- CreateIndex
CREATE INDEX "stock_movements_productionEntryId_idx" ON "stock_movements"("productionEntryId");

-- CreateIndex
CREATE INDEX "stock_movements_wasteEntryId_idx" ON "stock_movements"("wasteEntryId");

-- CreateIndex
CREATE INDEX "stock_movements_journalEntryId_idx" ON "stock_movements"("journalEntryId");

-- CreateIndex
CREATE INDEX "stock_movements_branchId_createdAt_idx" ON "stock_movements"("branchId", "createdAt");

-- CreateIndex
CREATE INDEX "waste_logs_branchId_ingredientId_createdAt_idx" ON "waste_logs"("branchId", "ingredientId", "createdAt");

-- CreateIndex
CREATE INDEX "menu_items_branchId_categoryId_idx" ON "menu_items"("branchId", "categoryId");

-- CreateIndex
CREATE INDEX "modifier_groups_branchId_idx" ON "modifier_groups"("branchId");

-- CreateIndex
CREATE INDEX "modifiers_groupId_idx" ON "modifiers"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "customers_referralCode_key" ON "customers"("referralCode");

-- CreateIndex
CREATE INDEX "customers_branchId_phone_idx" ON "customers"("branchId", "phone");

-- CreateIndex
CREATE INDEX "customer_addresses_customerId_idx" ON "customer_addresses"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "gift_cards_code_key" ON "gift_cards"("code");

-- CreateIndex
CREATE INDEX "gift_cards_branchId_idx" ON "gift_cards"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "combo_components_comboItemId_componentItemId_key" ON "combo_components"("comboItemId", "componentItemId");

-- CreateIndex
CREATE INDEX "orders_branchId_status_idx" ON "orders"("branchId", "status");

-- CreateIndex
CREATE INDEX "orders_branchId_deliveryStatus_idx" ON "orders"("branchId", "deliveryStatus");

-- CreateIndex
CREATE INDEX "orders_integrationKeyId_idx" ON "orders"("integrationKeyId");

-- CreateIndex
CREATE UNIQUE INDEX "orders_branchId_orderNumber_key" ON "orders"("branchId", "orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "orders_branchId_clientRequestId_key" ON "orders"("branchId", "clientRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "orders_branchId_externalSource_externalOrderId_key" ON "orders"("branchId", "externalSource", "externalOrderId");

-- CreateIndex
CREATE INDEX "order_items_orderId_idx" ON "order_items"("orderId");

-- CreateIndex
CREATE INDEX "order_item_modifiers_orderItemId_idx" ON "order_item_modifiers"("orderItemId");

-- CreateIndex
CREATE INDEX "kots_orderId_idx" ON "kots"("orderId");

-- CreateIndex
CREATE INDEX "kots_stationId_status_idx" ON "kots"("stationId", "status");

-- CreateIndex
CREATE INDEX "kot_items_kotId_idx" ON "kot_items"("kotId");

-- CreateIndex
CREATE INDEX "reservations_branchId_reservedAt_idx" ON "reservations"("branchId", "reservedAt");

-- CreateIndex
CREATE INDEX "waitlist_entries_branchId_status_idx" ON "waitlist_entries"("branchId", "status");

-- CreateIndex
CREATE INDEX "payments_orderId_idx" ON "payments"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "payments_orderId_clientRequestId_key" ON "payments"("orderId", "clientRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_clientRequestId_key" ON "refunds"("clientRequestId");

-- CreateIndex
CREATE INDEX "refunds_orderId_idx" ON "refunds"("orderId");

-- CreateIndex
CREATE INDEX "order_item_stock_returns_orderItemId_idx" ON "order_item_stock_returns"("orderItemId");

-- CreateIndex
CREATE INDEX "order_item_stock_returns_refundId_idx" ON "order_item_stock_returns"("refundId");

-- CreateIndex
CREATE INDEX "attendance_branchId_clockInAt_idx" ON "attendance"("branchId", "clockInAt");

-- CreateIndex
CREATE INDEX "attendance_userId_clockOutAt_idx" ON "attendance"("userId", "clockOutAt");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_userId_clockInKey_key" ON "attendance"("userId", "clockInKey");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_userId_clockOutKey_key" ON "attendance"("userId", "clockOutKey");

-- CreateIndex
CREATE INDEX "delivery_zones_branchId_isActive_idx" ON "delivery_zones"("branchId", "isActive");

-- CreateIndex
CREATE INDEX "table_requests_branchId_resolvedAt_idx" ON "table_requests"("branchId", "resolvedAt");

-- CreateIndex
CREATE INDEX "table_requests_tableId_type_resolvedAt_idx" ON "table_requests"("tableId", "type", "resolvedAt");

-- CreateIndex
CREATE INDEX "shifts_branchId_startsAt_idx" ON "shifts"("branchId", "startsAt");

-- CreateIndex
CREATE INDEX "shifts_userId_startsAt_idx" ON "shifts"("userId", "startsAt");

-- CreateIndex
CREATE INDEX "leave_requests_branchId_status_idx" ON "leave_requests"("branchId", "status");

-- CreateIndex
CREATE INDEX "leave_requests_userId_startDate_idx" ON "leave_requests"("userId", "startDate");

-- CreateIndex
CREATE INDEX "payroll_runs_branchId_periodStart_idx" ON "payroll_runs"("branchId", "periodStart");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_lines_runId_userId_key" ON "payroll_lines"("runId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "expenses_clientRequestId_key" ON "expenses"("clientRequestId");

-- CreateIndex
CREATE INDEX "expenses_branchId_spentOn_idx" ON "expenses"("branchId", "spentOn");

-- CreateIndex
CREATE UNIQUE INDEX "cash_closings_branchId_businessDate_key" ON "cash_closings"("branchId", "businessDate");

-- CreateIndex
CREATE UNIQUE INDEX "coupons_branchId_code_key" ON "coupons"("branchId", "code");

-- CreateIndex
CREATE INDEX "promotions_branchId_isActive_idx" ON "promotions"("branchId", "isActive");

-- CreateIndex
CREATE INDEX "campaigns_branchId_idx" ON "campaigns"("branchId");

-- CreateIndex
CREATE INDEX "equipment_branchId_nextDueAt_idx" ON "equipment"("branchId", "nextDueAt");

-- CreateIndex
CREATE INDEX "service_logs_equipmentId_servicedAt_idx" ON "service_logs"("equipmentId", "servicedAt");

-- CreateIndex
CREATE INDEX "documents_branchId_category_idx" ON "documents"("branchId", "category");

-- CreateIndex
CREATE INDEX "webhook_endpoints_restaurantId_isActive_idx" ON "webhook_endpoints"("restaurantId", "isActive");

-- CreateIndex
CREATE INDEX "webhook_deliveries_status_nextAttemptAt_idx" ON "webhook_deliveries"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "webhook_deliveries_endpointId_createdAt_idx" ON "webhook_deliveries"("endpointId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "budgets_branchId_month_category_key" ON "budgets"("branchId", "month", "category");

-- CreateIndex
CREATE INDEX "bank_transactions_branchId_postedOn_idx" ON "bank_transactions"("branchId", "postedOn");

-- CreateIndex
CREATE UNIQUE INDEX "bank_transactions_branchId_postedOn_description_amount_reference_key" ON "bank_transactions"("branchId", "postedOn", "description", "amount", "reference");

-- CreateIndex
CREATE INDEX "stock_transfers_restaurantId_createdAt_idx" ON "stock_transfers"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "document_files_documentId_idx" ON "document_files"("documentId");

-- CreateIndex
CREATE INDEX "report_schedules_branchId_idx" ON "report_schedules"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "verifactu_settings_branchId_key" ON "verifactu_settings"("branchId");

-- CreateIndex
CREATE INDEX "verifactu_records_orderId_idx" ON "verifactu_records"("orderId");

-- CreateIndex
CREATE INDEX "verifactu_records_branchId_status_nextAttemptAt_idx" ON "verifactu_records"("branchId", "status", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "verifactu_records_restaurantId_issuerNif_environment_seq_key" ON "verifactu_records"("restaurantId", "issuerNif", "environment", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "verifactu_records_restaurantId_issuerNif_environment_invoiceNumber_type_key" ON "verifactu_records"("restaurantId", "issuerNif", "environment", "invoiceNumber", "type");

-- CreateIndex
CREATE INDEX "sync_changes_row_idx" ON "sync_changes"("tbl", "pkKey");

-- CreateIndex
CREATE UNIQUE INDEX "integration_connections_restaurantId_provider_key" ON "integration_connections"("restaurantId", "provider");

-- CreateIndex
CREATE INDEX "integration_logs_connectionId_createdAt_idx" ON "integration_logs"("connectionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "referrals_referredId_key" ON "referrals"("referredId");

-- CreateIndex
CREATE INDEX "referrals_referrerId_idx" ON "referrals"("referrerId");

-- CreateIndex
CREATE INDEX "referrals_branchId_status_idx" ON "referrals"("branchId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "points_ledger_idempotencyKey_key" ON "points_ledger"("idempotencyKey");

-- CreateIndex
CREATE INDEX "points_ledger_customerId_createdAt_idx" ON "points_ledger"("customerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "device_tokens_token_key" ON "device_tokens"("token");

-- CreateIndex
CREATE INDEX "device_tokens_userId_idx" ON "device_tokens"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_gateway_catalog_restaurantId_key_key" ON "payment_gateway_catalog"("restaurantId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "payment_gateway_connections_restaurantId_provider_key" ON "payment_gateway_connections"("restaurantId", "provider");

-- CreateIndex
CREATE INDEX "gateway_payments_orderId_idx" ON "gateway_payments"("orderId");

-- CreateIndex
CREATE INDEX "gateway_payments_restaurantId_status_idx" ON "gateway_payments"("restaurantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "gateway_payments_provider_mode_providerRef_key" ON "gateway_payments"("provider", "mode", "providerRef");

-- CreateIndex
CREATE UNIQUE INDEX "gateway_webhook_events_provider_mode_eventId_key" ON "gateway_webhook_events"("provider", "mode", "eventId");

-- CreateIndex
CREATE INDEX "gateway_refunds_gatewayPaymentId_idx" ON "gateway_refunds"("gatewayPaymentId");

-- CreateIndex
CREATE INDEX "gateway_refunds_orderId_idx" ON "gateway_refunds"("orderId");

-- CreateIndex
CREATE INDEX "production_entries_branchId_producedAt_idx" ON "production_entries"("branchId", "producedAt");

-- CreateIndex
CREATE UNIQUE INDEX "production_entries_branchId_entryNo_key" ON "production_entries"("branchId", "entryNo");

-- CreateIndex
CREATE UNIQUE INDEX "production_entries_branchId_idempotencyKey_key" ON "production_entries"("branchId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "production_lines_entryId_idx" ON "production_lines"("entryId");

-- CreateIndex
CREATE INDEX "production_lines_ingredientId_idx" ON "production_lines"("ingredientId");

-- CreateIndex
CREATE INDEX "waste_entries_branchId_occurredAt_idx" ON "waste_entries"("branchId", "occurredAt");

-- CreateIndex
CREATE INDEX "waste_entries_ingredientId_idx" ON "waste_entries"("ingredientId");

-- CreateIndex
CREATE UNIQUE INDEX "waste_entries_branchId_idempotencyKey_key" ON "waste_entries"("branchId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "floor_layouts_floorId_name_key" ON "floor_layouts"("floorId", "name");

-- CreateIndex
CREATE INDEX "pos_devices_userId_idx" ON "pos_devices"("userId");

-- CreateIndex
CREATE INDEX "pos_devices_deviceId_idx" ON "pos_devices"("deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "pos_devices_restaurantId_deviceId_key" ON "pos_devices"("restaurantId", "deviceId");

-- CreateIndex
CREATE INDEX "phone_till_closings_branchId_businessDate_idx" ON "phone_till_closings"("branchId", "businessDate");

-- CreateIndex
CREATE UNIQUE INDEX "phone_till_closings_branchId_deviceId_businessDate_key" ON "phone_till_closings"("branchId", "deviceId", "businessDate");

-- CreateIndex
CREATE INDEX "stock_takes_branchId_takenAt_idx" ON "stock_takes"("branchId", "takenAt");

-- CreateIndex
CREATE UNIQUE INDEX "stock_takes_branchId_idempotencyKey_key" ON "stock_takes"("branchId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "stock_locations_branchId_name_key" ON "stock_locations"("branchId", "name");

-- CreateIndex
CREATE INDEX "stock_levels_locationId_idx" ON "stock_levels"("locationId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_levels_ingredientId_locationId_key" ON "stock_levels"("ingredientId", "locationId");

-- CreateIndex
CREATE INDEX "location_transfers_branchId_createdAt_idx" ON "location_transfers"("branchId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "location_transfers_branchId_idempotencyKey_key" ON "location_transfers"("branchId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "public_order_keys_branchId_key_key" ON "public_order_keys"("branchId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "buzzers_tableId_key" ON "buzzers"("tableId");

-- CreateIndex
CREATE UNIQUE INDEX "buzzers_deviceToken_key" ON "buzzers"("deviceToken");

-- CreateIndex
CREATE UNIQUE INDEX "buzzers_branchId_name_key" ON "buzzers"("branchId", "name");

-- CreateIndex
CREATE INDEX "buzzer_calls_buzzerId_state_idx" ON "buzzer_calls"("buzzerId", "state");

-- CreateIndex
CREATE INDEX "buzzer_calls_orderId_idx" ON "buzzer_calls"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "display_terminals_token_key" ON "display_terminals"("token");

-- CreateIndex
CREATE UNIQUE INDEX "display_terminals_branchId_name_key" ON "display_terminals"("branchId", "name");

-- CreateIndex
CREATE INDEX "display_ads_branchId_isActive_idx" ON "display_ads"("branchId", "isActive");

-- CreateIndex
CREATE INDEX "production_costs_entryId_idx" ON "production_costs"("entryId");

-- CreateIndex
CREATE INDEX "menu_price_changes_branchId_changedAt_idx" ON "menu_price_changes"("branchId", "changedAt");

-- CreateIndex
CREATE INDEX "menu_price_changes_menuItemId_changedAt_idx" ON "menu_price_changes"("menuItemId", "changedAt");

-- CreateIndex
CREATE INDEX "table_sessions_tableId_status_idx" ON "table_sessions"("tableId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "table_session_grants_tokenHash_key" ON "table_session_grants"("tokenHash");

-- CreateIndex
CREATE INDEX "table_session_grants_sessionId_idx" ON "table_session_grants"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "order_ratings_orderId_key" ON "order_ratings"("orderId");

-- CreateIndex
CREATE INDEX "order_ratings_branchId_createdAt_idx" ON "order_ratings"("branchId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "nfc_tags_publicRef_key" ON "nfc_tags"("publicRef");

-- CreateIndex
CREATE INDEX "nfc_tags_tableId_idx" ON "nfc_tags"("tableId");

-- CreateIndex
CREATE UNIQUE INDEX "nfc_tags_branchId_uid_key" ON "nfc_tags"("branchId", "uid");

-- CreateIndex
CREATE INDEX "nfc_taps_tagId_createdAt_idx" ON "nfc_taps"("tagId", "createdAt");

-- CreateIndex
CREATE INDEX "nfc_taps_branchId_createdAt_idx" ON "nfc_taps"("branchId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "table_accesses_tokenHash_key" ON "table_accesses"("tokenHash");

-- CreateIndex
CREATE INDEX "table_accesses_tableId_expiresAt_idx" ON "table_accesses"("tableId", "expiresAt");

-- CreateIndex
CREATE INDEX "product_recipes_branchId_outputIngredientId_idx" ON "product_recipes"("branchId", "outputIngredientId");

-- CreateIndex
CREATE UNIQUE INDEX "product_recipes_branchId_outputIngredientId_name_key" ON "product_recipes"("branchId", "outputIngredientId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "product_recipe_lines_recipeId_ingredientId_key" ON "product_recipe_lines"("recipeId", "ingredientId");

-- CreateIndex
CREATE INDEX "delivery_assignments_orderId_createdAt_idx" ON "delivery_assignments"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "delivery_assignments_branchId_createdAt_idx" ON "delivery_assignments"("branchId", "createdAt");

-- CreateIndex
CREATE INDEX "stock_journal_entries_branchId_occurredAt_idx" ON "stock_journal_entries"("branchId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "stock_journal_entries_branchId_entryNo_key" ON "stock_journal_entries"("branchId", "entryNo");

-- CreateIndex
CREATE UNIQUE INDEX "stock_journal_entries_branchId_idempotencyKey_key" ON "stock_journal_entries"("branchId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "stock_journal_lines_entryId_idx" ON "stock_journal_lines"("entryId");

-- CreateIndex
CREATE INDEX "stock_journal_lines_ingredientId_idx" ON "stock_journal_lines"("ingredientId");


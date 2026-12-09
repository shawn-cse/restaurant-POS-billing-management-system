-- CreateTable
CREATE TABLE "storefront_accounts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "customerId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    CONSTRAINT "storefront_accounts_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "storefront_accounts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "storefront_sessions" (
    "tokenHash" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    CONSTRAINT "storefront_sessions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "storefront_accounts" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "storefront_orders" (
    "orderId" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "checkoutUrl" TEXT,
    "bankReference" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "nextCheckAt" DATETIME NOT NULL,
    "refundStatus" TEXT NOT NULL DEFAULT 'NONE',
    "refundReference" TEXT,
    "refundAttemptAt" DATETIME,
    "refundCheckAt" DATETIME,
    CONSTRAINT "storefront_orders_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "storefront_orders_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "storefront_accounts" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Add storefront opt-in to existing branches.
ALTER TABLE "branches" ADD COLUMN "storefrontEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "storefront_accounts_customerId_key" ON "storefront_accounts"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "storefront_accounts_branchId_email_key" ON "storefront_accounts"("branchId", "email");

-- CreateIndex
CREATE INDEX "storefront_sessions_expiresAt_idx" ON "storefront_sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "storefront_orders_transactionId_key" ON "storefront_orders"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "storefront_orders_bankReference_key" ON "storefront_orders"("bankReference");

-- CreateIndex
CREATE UNIQUE INDEX "storefront_orders_refundReference_key" ON "storefront_orders"("refundReference");

-- CreateIndex
CREATE INDEX "storefront_orders_accountId_idx" ON "storefront_orders"("accountId");

-- CreateIndex
CREATE INDEX "storefront_orders_paymentStatus_nextCheckAt_idx" ON "storefront_orders"("paymentStatus", "nextCheckAt");

-- CreateIndex
CREATE INDEX "storefront_orders_refundStatus_refundCheckAt_idx" ON "storefront_orders"("refundStatus", "refundCheckAt");


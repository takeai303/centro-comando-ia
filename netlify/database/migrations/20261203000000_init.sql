-- Schema inicial (espelha prisma/schema.prisma). Aplicado automaticamente pela Netlify Database no deploy
-- e pelo scripts/db-setup.mjs quando DATABASE_URL (Neon/Supabase) é usado.

CREATE TABLE IF NOT EXISTS "User" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL DEFAULT 'Administrador',
  "passwordHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");

CREATE TABLE IF NOT EXISTS "Setting" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "value" TEXT NOT NULL,
  "secret" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "Approval" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "type" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL DEFAULT '',
  "payload" JSONB NOT NULL,
  "result" JSONB,
  "error" TEXT,
  "createdBy" TEXT NOT NULL DEFAULT 'IA',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedAt" TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS "Approval_status_type_idx" ON "Approval"("status", "type");

CREATE TABLE IF NOT EXISTS "Campaign" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "objective" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PAUSED',
  "metaCampaignId" TEXT,
  "metaAdSetId" TEXT,
  "metaAdId" TEXT,
  "metaCreativeId" TEXT,
  "dailyBudget" INTEGER NOT NULL,
  "strategy" JSONB NOT NULL,
  "copy" JSONB NOT NULL,
  "imageId" TEXT,
  "approvalId" TEXT,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE IF NOT EXISTS "StoredImage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "mimeType" TEXT NOT NULL DEFAULT 'image/png',
  "data" TEXT NOT NULL,
  "prompt" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Payment" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "customerId" TEXT NOT NULL,
  "customer" TEXT NOT NULL DEFAULT '',
  "value" DOUBLE PRECISION NOT NULL,
  "netValue" DOUBLE PRECISION,
  "billingType" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "dueDate" TEXT NOT NULL,
  "paymentDate" TEXT,
  "invoiceUrl" TEXT,
  "description" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "WebhookEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "source" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "WebhookEvent_source_createdAt_idx" ON "WebhookEvent"("source", "createdAt");

CREATE TABLE IF NOT EXISTS "ActivityLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "module" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "level" TEXT NOT NULL DEFAULT 'info',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

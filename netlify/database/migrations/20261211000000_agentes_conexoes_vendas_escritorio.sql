-- Estúdio de Agentes, até 4 conexões WhatsApp, vendas externas (Hotmart/PerfectPay) e Escritório Virtual
CREATE TABLE IF NOT EXISTS "AiAgent" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'receptivo',
  "prompt" TEXT NOT NULL DEFAULT '',
  "voiceId" TEXT NOT NULL DEFAULT '',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "AiAgent_org_idx" ON "AiAgent" ("organizationId");

CREATE TABLE IF NOT EXISTS "WaConnection" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "slot" INTEGER NOT NULL,
  "name" TEXT NOT NULL DEFAULT '',
  "instance" TEXT NOT NULL,
  "url" TEXT NOT NULL DEFAULT '',
  "apiKey" TEXT NOT NULL DEFAULT '',
  "agentId" TEXT,
  "phone" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'disconnected',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "WaConnection_org_slot_key" ON "WaConnection" ("organizationId", "slot");
CREATE UNIQUE INDEX IF NOT EXISTS "WaConnection_instance_key" ON "WaConnection" ("instance");

ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "waConnection" TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS "Sale" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "platform" TEXT NOT NULL,
  "externalId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'approved',
  "value" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "product" TEXT NOT NULL DEFAULT '',
  "buyerName" TEXT NOT NULL DEFAULT '',
  "buyerEmail" TEXT NOT NULL DEFAULT '',
  "buyerPhone" TEXT NOT NULL DEFAULT '',
  "src" TEXT NOT NULL DEFAULT '',
  "sellerId" TEXT,
  "commissionPct" DOUBLE PRECISION,
  "paidAt" TIMESTAMP(3),
  "raw" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Sale_org_platform_ext_key" ON "Sale" ("organizationId", "platform", "externalId");
CREATE INDEX IF NOT EXISTS "Sale_seller_idx" ON "Sale" ("organizationId", "sellerId");

ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "code" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "sellerId" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "commissionPct" DOUBLE PRECISION;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "sellerId" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastSeenAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "presence" TEXT NOT NULL DEFAULT 'offline';

CREATE TABLE IF NOT EXISTS "TeamMessage" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL DEFAULT '',
  "userName" TEXT NOT NULL DEFAULT '',
  "role" TEXT NOT NULL DEFAULT '',
  "text" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "TeamMessage_org_idx" ON "TeamMessage" ("organizationId", "createdAt");

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['AiAgent','WaConnection','Sale','TeamMessage'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
        WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')$p$, t);
  END LOOP;
END $$;

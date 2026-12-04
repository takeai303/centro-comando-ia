-- Atualização incremental (não apaga nada): vendedores/comissões, origem das vendas,
-- importação de histórico, e-mail dos contatos, prospecção e disparo em massa.

ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "email" TEXT NOT NULL DEFAULT '';

-- Vendedores
CREATE TABLE IF NOT EXISTS "Seller" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "whatsapp" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "commissionPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "pixKey" TEXT NOT NULL DEFAULT '',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "Seller_organizationId_idx" ON "Seller"("organizationId");

-- Vendas InfinitePay: origem, vendedor, comissão, taxas e referência externa (deduplicação da importação)
ALTER TABLE "InfinitePayOrder" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'link'; -- link | app | import | manual
ALTER TABLE "InfinitePayOrder" ADD COLUMN IF NOT EXISTS "sellerId" TEXT;
ALTER TABLE "InfinitePayOrder" ADD COLUMN IF NOT EXISTS "commissionPct" DOUBLE PRECISION;
ALTER TABLE "InfinitePayOrder" ADD COLUMN IF NOT EXISTS "feeAmount" INTEGER;  -- centavos
ALTER TABLE "InfinitePayOrder" ADD COLUMN IF NOT EXISTS "netAmount" INTEGER;  -- centavos
ALTER TABLE "InfinitePayOrder" ADD COLUMN IF NOT EXISTS "externalRef" TEXT;
ALTER TABLE "InfinitePayOrder" ADD COLUMN IF NOT EXISTS "customerName" TEXT NOT NULL DEFAULT '';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InfinitePayOrder_sellerId_fkey') THEN
    ALTER TABLE "InfinitePayOrder" ADD CONSTRAINT "InfinitePayOrder_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "InfinitePayOrder_organizationId_externalRef_key" ON "InfinitePayOrder"("organizationId", "externalRef");
CREATE INDEX IF NOT EXISTS "InfinitePayOrder_organizationId_paidAt_idx" ON "InfinitePayOrder"("organizationId", "paidAt");

-- Prospecção: leads captados (CSV/planilha, lista colada ou extrator por CNAE)
CREATE TABLE IF NOT EXISTS "ProspectLead" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL,
  "email" TEXT NOT NULL DEFAULT '',
  "company" TEXT NOT NULL DEFAULT '',
  "cnpj" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL DEFAULT '',
  "uf" TEXT NOT NULL DEFAULT '',
  "source" TEXT NOT NULL DEFAULT 'manual', -- arquivo | colado | cnae | manual
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProspectLead_organizationId_phone_key" ON "ProspectLead"("organizationId", "phone");

-- Disparo em massa (fila)
CREATE TABLE IF NOT EXISTS "BroadcastCampaign" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL DEFAULT '',
  "message" TEXT NOT NULL DEFAULT '',
  "useAi" BOOLEAN NOT NULL DEFAULT true,
  "audioText" TEXT NOT NULL DEFAULT '',
  "audioBase64" TEXT,
  "minDelay" INTEGER NOT NULL DEFAULT 35,
  "maxDelay" INTEGER NOT NULL DEFAULT 90,
  "status" TEXT NOT NULL DEFAULT 'draft', -- draft | running | paused | done
  "nextSendAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "BroadcastCampaign_status_nextSendAt_idx" ON "BroadcastCampaign"("status", "nextSendAt");

CREATE TABLE IF NOT EXISTS "BroadcastItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "campaignId" TEXT NOT NULL REFERENCES "BroadcastCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "position" INTEGER NOT NULL DEFAULT 0,
  "name" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | SENT | ERROR
  "text" TEXT NOT NULL DEFAULT '',
  "error" TEXT,
  "sentAt" TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS "BroadcastItem_campaignId_status_position_idx" ON "BroadcastItem"("campaignId", "status", "position");

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['Seller','ProspectLead','BroadcastCampaign','BroadcastItem'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
        WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')$p$, t);
  END LOOP;
END $$;

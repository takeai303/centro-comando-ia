-- Atualização incremental: Clientes de Sites (Google sem site + assinatura Asaas), Vitrine de produtos,
-- valor do negócio no CRM e variáveis extras por contato no disparo em massa. Não altera dados existentes.

ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "dealValue" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "BroadcastItem" ADD COLUMN IF NOT EXISTS "vars" JSONB NOT NULL DEFAULT '{}';
ALTER TABLE "ProspectLead" ADD COLUMN IF NOT EXISTS "extra" JSONB NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS "SiteClient" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT '',
  "description" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "whatsapp" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "document" TEXT NOT NULL DEFAULT '',
  "address" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL DEFAULT '',
  "rating" DOUBLE PRECISION,
  "ratingCount" INTEGER,
  "hours" JSONB NOT NULL DEFAULT '[]',
  "services" JSONB NOT NULL DEFAULT '[]',
  "color" TEXT NOT NULL DEFAULT '#16a34a',
  "paymentLink" TEXT NOT NULL DEFAULT '',
  "placeId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'preview', -- preview | pending | active | overdue
  "price" DOUBLE PRECISION NOT NULL DEFAULT 39.90,
  "asaasCustomerId" TEXT,
  "asaasSubscriptionId" TEXT,
  "invoiceUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "SiteClient_slug_key" ON "SiteClient"("slug");
CREATE INDEX IF NOT EXISTS "SiteClient_organizationId_idx" ON "SiteClient"("organizationId");
CREATE INDEX IF NOT EXISTS "SiteClient_asaasSubscriptionId_idx" ON "SiteClient"("asaasSubscriptionId");

CREATE TABLE IF NOT EXISTS "Product" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "imageUrl" TEXT NOT NULL DEFAULT '',
  "paymentLink" TEXT NOT NULL DEFAULT '',
  "asaasLinkId" TEXT,
  "billing" TEXT NOT NULL DEFAULT 'single', -- single | monthly
  "active" BOOLEAN NOT NULL DEFAULT true,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "Product_organizationId_idx" ON "Product"("organizationId");

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['SiteClient','Product'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
        WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')$p$, t);
  END LOOP;
END $$;

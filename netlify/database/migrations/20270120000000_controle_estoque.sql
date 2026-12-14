-- Controle de estoque automático da vitrine: só adiciona o que é novo.
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "trackStock" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "stock" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "stockMin" INTEGER NOT NULL DEFAULT 3;
CREATE TABLE IF NOT EXISTS "StockMove" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "productId" TEXT NOT NULL,
  "delta" INTEGER NOT NULL,
  "balance" INTEGER NOT NULL,
  "reason" TEXT NOT NULL DEFAULT '',
  "note" TEXT NOT NULL DEFAULT '',
  "ref" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "StockMove_organizationId_productId_idx" ON "StockMove" ("organizationId", "productId");
DO $$
BEGIN
  ALTER TABLE "StockMove" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "StockMove" FORCE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS tenant_isolation ON "StockMove";
  CREATE POLICY tenant_isolation ON "StockMove"
    USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
    WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on');
END $$;

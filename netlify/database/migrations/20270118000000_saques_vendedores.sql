-- Comissões em saldo no painel do vendedor + saque por Pix (manual ou automático a cada 30 dias). Só adiciona o que é novo.
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "pixKeyType" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "autoPix" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "photoUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "payoutId" TEXT;
CREATE TABLE IF NOT EXISTS "SellerPayout" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "sellerId" TEXT NOT NULL,
  "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'processing',
  "transferId" TEXT NOT NULL DEFAULT '',
  "pixKey" TEXT NOT NULL DEFAULT '',
  "error" TEXT NOT NULL DEFAULT '',
  "auto" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SellerPayout_org_seller_idx" ON "SellerPayout" ("organizationId", "sellerId");
DO $$
BEGIN
  ALTER TABLE "SellerPayout" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "SellerPayout" FORCE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS tenant_isolation ON "SellerPayout";
  CREATE POLICY tenant_isolation ON "SellerPayout"
    USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
    WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on');
END $$;

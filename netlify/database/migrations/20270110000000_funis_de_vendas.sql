-- Funis de Vendas com IA (plano Grande Empresa & Agência). Só cria o que é novo; não mexe nos dados existentes.
CREATE TABLE IF NOT EXISTS "Funnel" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL DEFAULT '',
  "slug" TEXT NOT NULL,
  "template" TEXT NOT NULL DEFAULT 'vendas',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "productId" TEXT NOT NULL DEFAULT '',
  "pages" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "settings" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Funnel_slug_key" ON "Funnel"("slug");
CREATE INDEX IF NOT EXISTS "Funnel_org_idx" ON "Funnel"("organizationId");

-- Mesma regra de isolamento por empresa das outras tabelas
DO $$
BEGIN
  ALTER TABLE "Funnel" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "Funnel" FORCE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS tenant_isolation ON "Funnel";
  CREATE POLICY tenant_isolation ON "Funnel"
    USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
    WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on');
END $$;

-- Página de obrigado do funil (para onde o pedido leva depois da compra) e etapa do remarketing do checkout
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "thanksUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "remarketStep" INTEGER NOT NULL DEFAULT 0;

-- Libera o módulo para quem já está no plano Grande Empresa & Agência
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Organization" SET "modules" = "modules" || '["funis"]'::jsonb
  WHERE "planTier" = 'agencia' AND jsonb_typeof("modules") = 'array' AND NOT ("modules" ? 'funis');
END $$;

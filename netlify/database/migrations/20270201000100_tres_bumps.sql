-- 3º order bump no checkout + order bumps do funil da Scala AI: Site completo (mensal), Página de Vendas (mensal) e Scripts de Vendas para WhatsApp.
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "bump3ProductId" TEXT NOT NULL DEFAULT '';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_TRES_BUMPS_SCALA') THEN
    UPDATE "Product" SET active = true WHERE "organizationId" = 'org_matriz' AND id IN ('prod_criacao_sites', 'prod_pagina_vendas', 'prod_script_vendas');
    UPDATE "Product" SET name = 'Site Completo para a sua empresa' WHERE id = 'prod_criacao_sites' AND "organizationId" = 'org_matriz' AND name = 'Criação de Sites';
    UPDATE "Product" SET "bumpProductId" = 'prod_criacao_sites', "bump2ProductId" = 'prod_pagina_vendas', "bump3ProductId" = 'prod_script_vendas'
      WHERE id = 'prod_scala_ai' AND "organizationId" = 'org_matriz';
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_TRES_BUMPS_SCALA', '1', false, now());
  END IF;
END $$;

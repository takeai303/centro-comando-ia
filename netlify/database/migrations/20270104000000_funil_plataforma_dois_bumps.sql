-- Funil padrão da Matriz: Plataforma Scala AI (principal) + 2 order bumps (Criação de Sites R$ 49,90/mês e Script de Vendas)
-- → upsell Mentoria Black Arkan Lancha → downsell Mentoria Online. Funil de sites: Site → upsell Plataforma (com bump Script).
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "bump2ProductId" TEXT NOT NULL DEFAULT '';
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Product" SET "price" = 49.90 WHERE "id" = 'prod_criacao_sites';
  UPDATE "Product" SET "bumpProductId" = 'prod_criacao_sites', "bump2ProductId" = 'prod_script_vendas',
    "upsellProductId" = 'prod_ba_lancha', "downsellProductId" = 'prod_ba_online', "upsellDays" = 1
  WHERE "id" = 'prod_scala_ai';
  UPDATE "Product" SET "bumpProductId" = 'prod_script_vendas', "bump2ProductId" = '', "upsellProductId" = 'prod_scala_ai', "downsellProductId" = '', "upsellDays" = 1
  WHERE "id" = 'prod_criacao_sites';
  UPDATE "Product" SET "imageUrl" = '/vitrine/script-de-vendas-v2.jpg' WHERE "id" = 'prod_script_vendas';
END $$;

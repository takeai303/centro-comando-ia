-- Página de vendas por produto (para anúncios e para a IA mandar a quem ainda está decidindo).
-- Liga as páginas que já existem: Scala AI → /oferta e Black Arkan → /mentoria. Não mexe em mais nada.
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "salesUrl" TEXT NOT NULL DEFAULT '';
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Product" SET "salesUrl" = '/mentoria' WHERE "id" IN ('prod_ba_online', 'prod_ba_lancha') AND "salesUrl" = '';
  UPDATE "Product" SET "salesUrl" = '/oferta' WHERE "id" = 'prod_scala_ai' AND "salesUrl" = '';
END $$;

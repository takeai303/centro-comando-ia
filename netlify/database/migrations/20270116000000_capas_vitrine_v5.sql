-- Capas novas da Vitrine com a logo atual da Scala AI, no mesmo padrão visual (preço fica embaixo da capa).
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF to_regclass('"Product"') IS NOT NULL THEN
    UPDATE "Product" SET "imageUrl" = '/vitrine/pagina-de-vendas-v2.jpg' WHERE "imageUrl" = '/vitrine/pagina-de-vendas.jpg';
    UPDATE "Product" SET "imageUrl" = '/vitrine/link-na-bio-v2.jpg' WHERE "imageUrl" IN ('/vitrine/link-na-bio.jpg', '/vitrine/link-na-bio-27.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/maquina-de-vendas-v4.jpg' WHERE "imageUrl" IN ('/vitrine/maquina-de-vendas.jpg', '/vitrine/maquina-de-vendas-v3.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/scala-ai-v5.jpg' WHERE "imageUrl" IN ('/vitrine/scala-ai.jpg', '/vitrine/scala-ai-v3.jpg', '/vitrine/scala-ai-v4.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/criacao-de-sites-v5.jpg' WHERE "imageUrl" IN ('/vitrine/criacao-de-sites.jpg', '/vitrine/criacao-de-sites-v3.jpg', '/vitrine/criacao-de-sites-v4.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/script-de-vendas-v5.jpg' WHERE "imageUrl" IN ('/vitrine/script-de-vendas.jpg', '/vitrine/script-de-vendas-v2.jpg', '/vitrine/script-de-vendas-v3.jpg', '/vitrine/script-de-vendas-v4.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/sistemas-personalizados-v5.jpg' WHERE "imageUrl" IN ('/vitrine/sistemas-personalizados.jpg', '/vitrine/sistemas-personalizados-v3.jpg', '/vitrine/sistemas-personalizados-v4.jpg');
  END IF;
END $$;

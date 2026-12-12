-- Vitrine: volta os banners com a arte completa (estilo anterior), agora com a logo da Scala AI no lugar da DRB.
DO $$
BEGIN
  IF to_regclass('"Product"') IS NOT NULL THEN
    UPDATE "Product" SET "imageUrl" = '/vitrine/scala-ai-v4.jpg' WHERE "imageUrl" IN ('/vitrine/scala-ai.jpg', '/vitrine/scala-ai-v3.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/criacao-de-sites-v4.jpg' WHERE "imageUrl" IN ('/vitrine/criacao-de-sites.jpg', '/vitrine/criacao-de-sites-v3.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/script-de-vendas-v4.jpg' WHERE "imageUrl" IN ('/vitrine/script-de-vendas.jpg', '/vitrine/script-de-vendas-v2.jpg', '/vitrine/script-de-vendas-v3.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/sistemas-personalizados-v4.jpg' WHERE "imageUrl" IN ('/vitrine/sistemas-personalizados.jpg', '/vitrine/sistemas-personalizados-v3.jpg');
  END IF;
END $$;

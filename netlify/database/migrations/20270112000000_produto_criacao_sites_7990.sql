-- Vitrine: produto "Criação de Sites" passa a R$ 79,90/mês (sem taxa de criação), igual ao novo padrão dos sites.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF to_regclass('"Product"') IS NOT NULL THEN
    UPDATE "Product" SET "price" = 79.9,
      "description" = 'Site profissional para todo modelo de negócio (institucional, loja virtual ou landing page): design moderno e 100% responsivo, otimizado para o Google (SEO), rápido e seguro, focado em conversão. R$ 79,90/mês sem taxa de criação, hospedagem inclusa e até 2 alterações por mês.'
    WHERE "id" = 'prod_criacao_sites' AND "price" > 39.85 AND "price" < 39.95;
    UPDATE "Product" SET "price" = 79.9
    WHERE "name" ILIKE 'Criação de Sites%' AND "price" > 39.85 AND "price" < 39.95;
  END IF;
  -- Mensalidade padrão salva em qualquer formato antigo
  IF to_regclass('"Setting"') IS NOT NULL THEN
    UPDATE "Setting" SET value = '79.90' WHERE key = 'SITE_MONTHLY_PRICE' AND secret = false AND replace(trim(value), ',', '.')::text IN ('39.90', '39.9', '39');
  END IF;
  IF to_regclass('"SiteClient"') IS NOT NULL THEN
    UPDATE "SiteClient" SET price = 79.9
    WHERE format = 'site' AND status IN ('preview', 'pending', 'order') AND price > 38.9 AND price < 40
      AND NOT (content::jsonb ? 'paidAt');
  END IF;
END $$;

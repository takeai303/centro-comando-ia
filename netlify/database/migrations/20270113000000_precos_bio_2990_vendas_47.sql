-- Novos preços dos formatos simples: Link na Bio R$ 29,90/mês e Página de Vendas R$ 47,00/mês.
-- Atualiza os produtos da Vitrine e as prévias ainda não pagas (assinaturas já ativas não mudam).
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF to_regclass('"Product"') IS NOT NULL THEN
    UPDATE "Product" SET "price" = 47,
      "description" = replace("description", 'R$ 29,90/mês', 'R$ 47,00/mês')
    WHERE "id" = 'prod_pagina_vendas';
    UPDATE "Product" SET "price" = 29.9,
      "description" = replace("description", 'R$ 15,00/mês', 'R$ 29,90/mês')
    WHERE "id" = 'prod_link_bio';
  END IF;
  IF to_regclass('"SiteClient"') IS NOT NULL THEN
    UPDATE "SiteClient" SET price = 47
    WHERE format = 'vendas' AND status IN ('preview', 'pending', 'order') AND price > 29.85 AND price < 29.95
      AND NOT (content::jsonb ? 'paidAt');
    UPDATE "SiteClient" SET price = 29.9
    WHERE format = 'bio' AND status IN ('preview', 'pending', 'order') AND price > 14.95 AND price < 15.05
      AND NOT (content::jsonb ? 'paidAt');
  END IF;
END $$;

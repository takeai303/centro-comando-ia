-- Link na Bio passa para R$ 27,00/mês (Vitrine e prévias ainda não pagas; assinaturas ativas não mudam).
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF to_regclass('"Product"') IS NOT NULL THEN
    UPDATE "Product" SET "price" = 27,
      "description" = replace(replace("description", 'R$ 29,90/mês', 'R$ 27,00/mês'), 'R$ 15,00/mês', 'R$ 27,00/mês')
    WHERE "id" = 'prod_link_bio';
  END IF;
  IF to_regclass('"SiteClient"') IS NOT NULL THEN
    UPDATE "SiteClient" SET price = 27
    WHERE format = 'bio' AND status IN ('preview', 'pending', 'order')
      AND ((price > 29.85 AND price < 29.95) OR (price > 14.95 AND price < 15.05))
      AND NOT (content::jsonb ? 'paidAt');
  END IF;
END $$;

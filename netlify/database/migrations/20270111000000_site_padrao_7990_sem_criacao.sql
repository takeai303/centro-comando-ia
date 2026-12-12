-- Site Completo: nova mensalidade padrão R$ 79,90/mês, sem taxa de criação.
-- Só muda prévias ainda NÃO pagas que estavam no valor antigo padrão (39,90). Sites ativos/pagos não são tocados.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF to_regclass('"SiteClient"') IS NOT NULL THEN
    UPDATE "SiteClient" SET price = 79.9
    WHERE format = 'site' AND status IN ('preview', 'pending', 'order')
      AND price > 39.85 AND price < 39.95
      AND NOT (content::jsonb ? 'paidAt');
  END IF;
  IF to_regclass('"Setting"') IS NOT NULL THEN
    UPDATE "Setting" SET value = '79.90'
    WHERE key = 'SITE_MONTHLY_PRICE' AND secret = false AND value IN ('39.90', '39.9', '39,90');
  END IF;
END $$;

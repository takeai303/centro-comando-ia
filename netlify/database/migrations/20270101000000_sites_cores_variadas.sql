-- Sites de remessa (prévias ainda não pagas): cada um ganha uma cor e uma foto de capa diferentes,
-- para não ficarem todos iguais. Só mexe em sites de lote que nunca foram pagos e ainda não têm variação.
DO $$
DECLARE pal jsonb := '[
  {"primary":"#2563eb","secondary":"#0b1220","accent":"#93c5fd"},{"primary":"#16a34a","secondary":"#0b1f14","accent":"#86efac"},
  {"primary":"#dc2626","secondary":"#1a0b0b","accent":"#fca5a5"},{"primary":"#7c3aed","secondary":"#140b24","accent":"#c4b5fd"},
  {"primary":"#ea580c","secondary":"#1c1008","accent":"#fdba74"},{"primary":"#0d9488","secondary":"#071a19","accent":"#5eead4"},
  {"primary":"#db2777","secondary":"#1f0a15","accent":"#f9a8d4"},{"primary":"#ca8a04","secondary":"#1c1505","accent":"#fde68a"},
  {"primary":"#0284c7","secondary":"#06141f","accent":"#7dd3fc"},{"primary":"#4f46e5","secondary":"#0f0e24","accent":"#a5b4fc"}]';
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "SiteClient" s SET
    "content" = COALESCE(s."content", '{}'::jsonb)
      || jsonb_build_object('palette', pal -> (abs(hashtext(s."id")) % 10), 'photoShift', abs(hashtext(s."slug")) % 7, 'variant', abs(hashtext(s."id")) % 1000),
    "color" = (pal -> (abs(hashtext(s."id")) % 10)) ->> 'primary'
  WHERE s."batch" <> '' AND s."asaasSubscriptionId" IS NULL AND s."status" NOT IN ('active', 'overdue')
    AND COALESCE(s."content" ->> 'paidAt', '') = '' AND NOT (COALESCE(s."content", '{}'::jsonb) ? 'variant');
END $$;

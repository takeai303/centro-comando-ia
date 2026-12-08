-- Prévias ainda não pagas de barbearia (e outros segmentos com paleta própria) ganham cores que combinam com o segmento.
DO $$
DECLARE
  pal jsonb := '{
    "barbearia":[{"primary":"#d62828","secondary":"#0b0b0d","accent":"#ff6b6b"},{"primary":"#1d4ed8","secondary":"#070b16","accent":"#ef4444"},{"primary":"#ea580c","secondary":"#0c0a09","accent":"#fdba74"},{"primary":"#059669","secondary":"#04100c","accent":"#6ee7b7"},{"primary":"#0ea5e9","secondary":"#050a12","accent":"#7dd3fc"},{"primary":"#b91c1c","secondary":"#0f1115","accent":"#f8fafc"}],
    "oficina":[{"primary":"#ea580c","secondary":"#0c0a09","accent":"#fdba74"},{"primary":"#dc2626","secondary":"#0b0b0d","accent":"#fca5a5"},{"primary":"#2563eb","secondary":"#070b16","accent":"#93c5fd"},{"primary":"#eab308","secondary":"#0c0b06","accent":"#fde047"}],
    "academia":[{"primary":"#84cc16","secondary":"#0a0a0a","accent":"#d9f99d"},{"primary":"#eab308","secondary":"#0a0a0a","accent":"#fde047"},{"primary":"#dc2626","secondary":"#0a0a0a","accent":"#fca5a5"},{"primary":"#06b6d4","secondary":"#05090c","accent":"#67e8f9"},{"primary":"#f97316","secondary":"#0a0a0a","accent":"#fdba74"}],
    "advocacia":[{"primary":"#b08d57","secondary":"#0f172a","accent":"#e2c99a"},{"primary":"#1d4ed8","secondary":"#0a1020","accent":"#93c5fd"},{"primary":"#0f766e","secondary":"#06120f","accent":"#5eead4"},{"primary":"#7f1d1d","secondary":"#120a0a","accent":"#fca5a5"}],
    "pizzaria":[{"primary":"#dc2626","secondary":"#14120f","accent":"#f5b942"},{"primary":"#16a34a","secondary":"#0b120d","accent":"#fbbf24"},{"primary":"#ea580c","secondary":"#140d08","accent":"#fde68a"},{"primary":"#b91c1c","secondary":"#0f0d0c","accent":"#fef3c7"}],
    "hamburgueria":[{"primary":"#ea580c","secondary":"#0c0a09","accent":"#facc15"},{"primary":"#dc2626","secondary":"#0c0a09","accent":"#fbbf24"},{"primary":"#eab308","secondary":"#0c0a09","accent":"#fef08a"}]
  }';
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "SiteClient" s SET
    "content" = COALESCE(s."content", '{}'::jsonb) || jsonb_build_object('palette', (pal -> s."niche") -> (abs(hashtext(s."id")) % jsonb_array_length(pal -> s."niche"))),
    "color" = ((pal -> s."niche") -> (abs(hashtext(s."id")) % jsonb_array_length(pal -> s."niche"))) ->> 'primary'
  WHERE pal ? s."niche" AND s."asaasSubscriptionId" IS NULL AND s."status" NOT IN ('active', 'overdue')
    AND COALESCE(s."content" ->> 'paidAt', '') = '';
END $$;

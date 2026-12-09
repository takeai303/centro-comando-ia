-- Time de Especialistas IA no plano Grande Empresa & Agência (libera para quem já está no plano)
-- e o plano Start (R$ 143,40, só downsell) na tabela de preços da Matriz. Não mexe em mais nada.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Organization" SET "modules" = "modules" || '["especialistas"]'::jsonb
  WHERE "planTier" = 'agencia' AND jsonb_typeof("modules") = 'array' AND NOT ("modules" ? 'especialistas');
  UPDATE "Setting" SET "value" = jsonb_set("value"::jsonb, '{start}', '{"monthly":143.4,"yearly":1434,"monthlyKeys":0,"yearlyKeys":0}'::jsonb)::text, "updatedAt" = now()
  WHERE "key" = 'PLANS_PRICES' AND "value" ~ '^\s*\{' AND NOT ("value"::jsonb ? 'start');
END $$;

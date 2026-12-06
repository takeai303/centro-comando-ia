-- 4 planos oficiais (Essencial, Negócio, Empresa, Agência): limite de agentes, setor, chaves inclusas e upgrade
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "planTier" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "agentLimit" INTEGER NOT NULL DEFAULT 0; -- 0 = ilimitado (clientes antigos não mudam)
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "sector" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "keysIncluded" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "pendingUpgrade" JSONB NOT NULL DEFAULT '{}';

-- Novas permissões separadas (contador, Hotmart, radar, SMS). Quem já tinha a função antes continua com ela:
--  financeiro → equipe + contador (a aba Equipe e o contador apareciam com o Financeiro)
--  equipe → hotmart  |  prospeccao → radar + sms  |  sites → radar
UPDATE "Organization" SET "modules" = "modules" || '["equipe"]'::jsonb  WHERE "modules" ? 'financeiro' AND NOT "modules" ? 'equipe';
UPDATE "Organization" SET "modules" = "modules" || '["contador"]'::jsonb WHERE "modules" ? 'financeiro' AND NOT "modules" ? 'contador';
UPDATE "Organization" SET "modules" = "modules" || '["hotmart"]'::jsonb  WHERE "modules" ? 'equipe' AND NOT "modules" ? 'hotmart';
UPDATE "Organization" SET "modules" = "modules" || '["radar"]'::jsonb    WHERE ("modules" ? 'prospeccao' OR "modules" ? 'sites') AND NOT "modules" ? 'radar';
UPDATE "Organization" SET "modules" = "modules" || '["sms"]'::jsonb      WHERE "modules" ? 'prospeccao' AND NOT "modules" ? 'sms';

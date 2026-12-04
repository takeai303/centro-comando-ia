-- Disparo em massa: 3 variações geradas por IA (rodízio por contato) e nome da empresa do contato
ALTER TABLE "BroadcastCampaign" ADD COLUMN IF NOT EXISTS "variants" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "BroadcastItem" ADD COLUMN IF NOT EXISTS "company" TEXT NOT NULL DEFAULT '';

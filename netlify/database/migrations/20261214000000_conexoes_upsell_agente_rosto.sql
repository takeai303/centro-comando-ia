-- Limite de conexões WhatsApp por empresa (upsell Asaas) e rosto dos Agentes de IA
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "waLimit" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "waAddonSubs" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "AiAgent" ADD COLUMN IF NOT EXISTS "avatarUrl" TEXT NOT NULL DEFAULT '';

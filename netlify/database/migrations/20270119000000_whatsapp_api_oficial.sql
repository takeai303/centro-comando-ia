-- Disparos pela API Oficial do WhatsApp (Meta Cloud API): modelo aprovado por campanha e id da mensagem por envio.
ALTER TABLE "BroadcastCampaign" ADD COLUMN IF NOT EXISTS "templateName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "BroadcastCampaign" ADD COLUMN IF NOT EXISTS "templateLang" TEXT NOT NULL DEFAULT 'pt_BR';
ALTER TABLE "BroadcastItem" ADD COLUMN IF NOT EXISTS "externalId" TEXT;

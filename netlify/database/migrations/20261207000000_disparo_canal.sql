-- Disparo em massa por canal: whatsapp | sms | call
ALTER TABLE "BroadcastCampaign" ADD COLUMN IF NOT EXISTS "channel" TEXT NOT NULL DEFAULT 'whatsapp';

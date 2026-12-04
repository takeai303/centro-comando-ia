-- Disparo em massa por canal: whatsapp | sms | call (Twilio)
ALTER TABLE "BroadcastCampaign" ADD COLUMN IF NOT EXISTS "channel" TEXT NOT NULL DEFAULT 'whatsapp';

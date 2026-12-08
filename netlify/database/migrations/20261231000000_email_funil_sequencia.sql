-- E-mail marketing em funil: sequência de até 6 e-mails (o principal + até 5 seguintes, com dias de intervalo)
ALTER TABLE "EmailCampaign" ADD COLUMN IF NOT EXISTS "steps" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "EmailRecipient" ADD COLUMN IF NOT EXISTS "step" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "EmailRecipient" ADD COLUMN IF NOT EXISTS "nextAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "EmailRecipient_next_idx" ON "EmailRecipient"("campaignId", "nextAt");

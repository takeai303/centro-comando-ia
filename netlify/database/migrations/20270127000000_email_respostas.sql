-- Respostas dos e-mails (Brevo Inbound Parsing): quem respondeu sai da sequência. Só adiciona colunas.
ALTER TABLE "EmailRecipient" ADD COLUMN IF NOT EXISTS "repliedAt" TIMESTAMP(3);
ALTER TABLE "EmailRecipient" ADD COLUMN IF NOT EXISTS "replyText" TEXT NOT NULL DEFAULT '';

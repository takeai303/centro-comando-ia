-- Retorno combinado com o lead (ex.: "estou ocupado, me chama às 15h"): a IA volta a falar no horário. Só adiciona colunas.
ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "callbackAt" TIMESTAMP(3);
ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "callbackNote" TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS "Contact_callbackAt_idx" ON "Contact" ("organizationId", "callbackAt");

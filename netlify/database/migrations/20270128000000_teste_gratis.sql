-- Teste grátis de 7 dias (cartão cobrado só no fim do teste). Só adiciona coluna.
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMP(3);

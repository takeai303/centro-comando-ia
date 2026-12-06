-- Cadastro pelo link universal + validade da assinatura (bloqueio automático ou manual)
-- Clientes já existentes ficam sem validade (expiresAt NULL) = nada muda para eles.
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "plan" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "autoBlock" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "blockedReason" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "phone" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "document" TEXT NOT NULL DEFAULT '';

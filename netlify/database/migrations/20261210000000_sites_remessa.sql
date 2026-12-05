-- Remessas de sites (criação em massa estilo radar) e controle de contato com o dono
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "batch" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "contactedAt" TIMESTAMP(3);
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "score" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS "SiteClient_batch_idx" ON "SiteClient" ("organizationId", "batch");

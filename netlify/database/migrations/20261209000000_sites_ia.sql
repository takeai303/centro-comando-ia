-- Gerador de Sites com IA: nicho, formato (site / bio / vendas), conteúdo gerado, fotos e link recorrente Asaas
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "niche" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "format" TEXT NOT NULL DEFAULT 'site';
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "content" JSONB NOT NULL DEFAULT '{}';
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "images" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "logoUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "instagram" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "asaasLinkId" TEXT;
ALTER TABLE "SiteClient" ADD COLUMN IF NOT EXISTS "asaasLinkUrl" TEXT;
CREATE INDEX IF NOT EXISTS "SiteClient_asaasLinkId_idx" ON "SiteClient" ("asaasLinkId");

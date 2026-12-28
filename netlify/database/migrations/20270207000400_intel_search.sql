-- Central de Inteligência Competitiva (Apify): histórico das buscas. Idempotente.
CREATE TABLE IF NOT EXISTS "IntelSearch" (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  source TEXT NOT NULL,
  query TEXT NOT NULL DEFAULT '',
  params JSONB NOT NULL DEFAULT '{}'::jsonb,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  insights JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "IntelSearch_organizationId_createdAt_idx" ON "IntelSearch" ("organizationId", "createdAt");

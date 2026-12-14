-- Reels e postagens no Instagram: só adiciona tabelas novas.
CREATE TABLE IF NOT EXISTS "Reel" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "caption" TEXT NOT NULL DEFAULT '',
  "videoUrl" TEXT NOT NULL DEFAULT '',
  "mediaId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "Reel_organizationId_idx" ON "Reel" ("organizationId");
CREATE TABLE IF NOT EXISTS "IgPost" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "reelId" TEXT,
  "title" TEXT NOT NULL DEFAULT '',
  "videoUrl" TEXT NOT NULL,
  "caption" TEXT NOT NULL DEFAULT '',
  "scheduledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "containerId" TEXT,
  "igMediaId" TEXT,
  "permalink" TEXT NOT NULL DEFAULT '',
  "error" TEXT NOT NULL DEFAULT '',
  "by" TEXT NOT NULL DEFAULT 'painel',
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "IgPost_organizationId_status_scheduledAt_idx" ON "IgPost" ("organizationId", "status", "scheduledAt");
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['Reel','IgPost'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I USING ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'') WITH CHECK ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'')', t);
  END LOOP;
END $$;

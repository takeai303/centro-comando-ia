-- Missão do Time (gerente que escala os especialistas). Idempotente.
CREATE TABLE IF NOT EXISTS "Mission" (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  goal TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  step INTEGER NOT NULL DEFAULT 0,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "Mission_org_created_idx" ON "Mission" ("organizationId", "createdAt");
DO $$ BEGIN
  EXECUTE 'ALTER TABLE "Mission" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "Mission" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS tenant_isolation ON "Mission"';
  EXECUTE 'CREATE POLICY tenant_isolation ON "Mission" USING ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'') WITH CHECK ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'')';
END $$;

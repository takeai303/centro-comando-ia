-- Supervisão do Estrategista (notas) e apps do Desenvolvedor Web. Idempotente.
CREATE TABLE IF NOT EXISTS "SpecialistReview" (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  specialist TEXT NOT NULL,
  request TEXT NOT NULL DEFAULT '',
  nota INTEGER NOT NULL,
  motivo TEXT NOT NULL DEFAULT '',
  tentativas INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SpecialistReview_org_spec_idx" ON "SpecialistReview" ("organizationId", specialist, "createdAt");
CREATE TABLE IF NOT EXISTS "DevApp" (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  name TEXT NOT NULL,
  request TEXT NOT NULL DEFAULT '',
  html TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "DevApp_org_created_idx" ON "DevApp" ("organizationId", "createdAt");
DO $$ BEGIN
  EXECUTE 'ALTER TABLE "IntelSearch" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "IntelSearch" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS tenant_isolation ON "IntelSearch"';
  EXECUTE 'CREATE POLICY tenant_isolation ON "IntelSearch" USING ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'') WITH CHECK ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'')';
END $$;
DO $$ BEGIN
  EXECUTE 'ALTER TABLE "SpecialistReview" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "SpecialistReview" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS tenant_isolation ON "SpecialistReview"';
  EXECUTE 'CREATE POLICY tenant_isolation ON "SpecialistReview" USING ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'') WITH CHECK ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'')';
END $$;
DO $$ BEGIN
  EXECUTE 'ALTER TABLE "DevApp" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "DevApp" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS tenant_isolation ON "DevApp"';
  EXECUTE 'CREATE POLICY tenant_isolation ON "DevApp" USING ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'') WITH CHECK ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'')';
END $$;

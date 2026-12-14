-- Pedidos feitos aos Especialistas IA pelo Claude: só adiciona a tabela nova.
CREATE TABLE IF NOT EXISTS "SpecialistJob" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "specialist" TEXT NOT NULL,
  "request" TEXT NOT NULL,
  "reply" TEXT NOT NULL DEFAULT '',
  "imageId" TEXT,
  "by" TEXT NOT NULL DEFAULT 'Claude',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SpecialistJob_organizationId_specialist_idx" ON "SpecialistJob" ("organizationId", "specialist");
DO $$
BEGIN
  ALTER TABLE "SpecialistJob" ENABLE ROW LEVEL SECURITY;
  ALTER TABLE "SpecialistJob" FORCE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS tenant_isolation ON "SpecialistJob";
  CREATE POLICY tenant_isolation ON "SpecialistJob"
    USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
    WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on');
END $$;

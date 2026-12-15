-- Cadência de prospecção: empresa no destinatário de e-mail (variável {empresa}) e LinkedIn assistido. Só adiciona.
ALTER TABLE "EmailRecipient" ADD COLUMN IF NOT EXISTS "company" TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS "LinkedinLead" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL DEFAULT '',
  "company" TEXT NOT NULL DEFAULT '',
  "profileUrl" TEXT NOT NULL DEFAULT '',
  "step" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'novo',
  "nextAt" TIMESTAMP(3),
  "lastAt" TIMESTAMP(3),
  "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "LinkedinLead_organizationId_nextAt_idx" ON "LinkedinLead" ("organizationId", "nextAt");
DO $$
BEGIN
  EXECUTE 'ALTER TABLE "LinkedinLead" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "LinkedinLead" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS tenant_isolation ON "LinkedinLead"';
  EXECUTE 'CREATE POLICY tenant_isolation ON "LinkedinLead" USING ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'') WITH CHECK ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'')';
END $$;

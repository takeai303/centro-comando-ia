-- E-mail marketing com agendamento e métricas (aberturas, cliques e conversões)
CREATE TABLE IF NOT EXISTS "EmailCampaign" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL DEFAULT '',
  "subject" TEXT NOT NULL DEFAULT '',
  "body" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "scheduledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "EmailCampaign_org_idx" ON "EmailCampaign" ("organizationId");
CREATE INDEX IF NOT EXISTS "EmailCampaign_status_idx" ON "EmailCampaign" ("status", "scheduledAt");
CREATE TABLE IF NOT EXISTS "EmailRecipient" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "campaignId" TEXT NOT NULL REFERENCES "EmailCampaign"("id") ON DELETE CASCADE,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "error" TEXT,
  "sentAt" TIMESTAMP(3),
  "opens" INTEGER NOT NULL DEFAULT 0,
  "openedAt" TIMESTAMP(3),
  "clicks" INTEGER NOT NULL DEFAULT 0,
  "clickedAt" TIMESTAMP(3),
  "convertedAt" TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS "EmailRecipient_campaign_idx" ON "EmailRecipient" ("campaignId", "status");
CREATE INDEX IF NOT EXISTS "EmailRecipient_email_idx" ON "EmailRecipient" ("organizationId", "email");
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['EmailCampaign', 'EmailRecipient'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
        WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')$p$, t);
  END LOOP;
END $$;

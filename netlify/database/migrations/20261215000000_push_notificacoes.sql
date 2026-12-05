-- Notificações push de vendas (celular, PC e tablet – app instalado na tela inicial)
CREATE TABLE IF NOT EXISTS "PushSubscription" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL DEFAULT '',
  "endpoint" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL DEFAULT '',
  "auth" TEXT NOT NULL DEFAULT '',
  "userAgent" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "PushSubscription_endpoint_key" ON "PushSubscription" ("endpoint");
CREATE INDEX IF NOT EXISTS "PushSubscription_org_idx" ON "PushSubscription" ("organizationId");
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['PushSubscription'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
        WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')$p$, t);
  END LOOP;
END $$;

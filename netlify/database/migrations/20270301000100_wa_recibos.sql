-- Quem visualizou: cada mensagem enviada pelo WhatsApp e quando foi entregue, lida ou ouvida. Idempotente.
CREATE TABLE IF NOT EXISTS "WaReceipt" (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  preview TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'texto',
  status TEXT NOT NULL DEFAULT 'enviada',
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deliveredAt" TIMESTAMP(3),
  "readAt" TIMESTAMP(3),
  "playedAt" TIMESTAMP(3)
);
CREATE UNIQUE INDEX IF NOT EXISTS "WaReceipt_organizationId_messageId_key" ON "WaReceipt" ("organizationId", "messageId");
CREATE INDEX IF NOT EXISTS "WaReceipt_organizationId_sentAt_idx" ON "WaReceipt" ("organizationId", "sentAt");
DO $$ BEGIN
  EXECUTE 'ALTER TABLE "WaReceipt" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "WaReceipt" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS tenant_isolation ON "WaReceipt"';
  EXECUTE 'CREATE POLICY tenant_isolation ON "WaReceipt" USING ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'') WITH CHECK ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'')';
END $$;

-- =====================================================================
-- ATUALIZAÇÃO INCREMENTAL (não apaga nada): origem do lead, follow-up,
-- pausa temporária da IA, biblioteca de mídias, postagens agendadas,
-- vendas InfinitePay. Idempotente, com RLS por organização.
-- =====================================================================

ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "origin" TEXT NOT NULL DEFAULT 'Orgânico / Direto';
ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "followupCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "lastInboundAt" TIMESTAMP(3);
ALTER TABLE "Contact" ADD COLUMN IF NOT EXISTS "aiPausedUntil" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Contact_organizationId_origin_idx" ON "Contact"("organizationId", "origin");

-- tipo da mensagem enviada: chat | followup | post | alert
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'chat';
CREATE INDEX IF NOT EXISTS "ChatMessage_organizationId_createdAt_idx" ON "ChatMessage"("organizationId", "createdAt");

-- Mídias que a IA pode enviar (cardápios, fotos, PDFs, vídeos, áudios e links de pagamento)
CREATE TABLE IF NOT EXISTS "AgentMedia" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "type" TEXT NOT NULL,                 -- image | video | document | audio | link
  "mimeType" TEXT NOT NULL DEFAULT '',
  "fileName" TEXT NOT NULL DEFAULT '',
  "data" TEXT,                          -- base64 (arquivos)
  "url" TEXT,                           -- links
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "AgentMedia_organizationId_idx" ON "AgentMedia"("organizationId");

-- Postagens agendadas (grupos ou contatos do WhatsApp)
CREATE TABLE IF NOT EXISTS "ScheduledPost" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "targetJid" TEXT NOT NULL,
  "targetName" TEXT NOT NULL DEFAULT '',
  "text" TEXT NOT NULL DEFAULT '',
  "mediaId" TEXT,
  "mode" TEXT NOT NULL DEFAULT 'once',  -- once | daily | weekly
  "time" TEXT NOT NULL DEFAULT '09:00',
  "weekdays" JSONB NOT NULL DEFAULT '[]',
  "nextRunAt" TIMESTAMP(3),
  "lastRunAt" TIMESTAMP(3),
  "lastError" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ScheduledPost_organizationId_nextRunAt_idx" ON "ScheduledPost"("organizationId", "nextRunAt");

-- Vendas / links de pagamento InfinitePay
CREATE TABLE IF NOT EXISTS "InfinitePayOrder" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "orderNsu" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "amount" INTEGER NOT NULL,            -- centavos
  "items" JSONB NOT NULL DEFAULT '[]',
  "customer" JSONB,
  "linkUrl" TEXT,
  "slug" TEXT,
  "transactionNsu" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | PAID | CANCELED
  "paidAmount" INTEGER,
  "installments" INTEGER,
  "captureMethod" TEXT,
  "receiptUrl" TEXT,
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "InfinitePayOrder_organizationId_orderNsu_key" ON "InfinitePayOrder"("organizationId", "orderNsu");

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['AgentMedia','ScheduledPost','InfinitePayOrder'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
        WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')$p$, t);
  END LOOP;
END $$;

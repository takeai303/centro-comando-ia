-- =====================================================================
-- ATUALIZAÇÃO INCREMENTAL (não apaga nada): logo por cliente, CRM Kanban,
-- conversas do WhatsApp/Instagram. Idempotente. Mesmo padrão de RLS.
-- =====================================================================

-- Logo de cada cliente (data URL PNG/JPG/SVG)
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "logo" TEXT;

-- Colunas do Kanban (personalizáveis). systemKey liga a coluna às automações da IA:
-- new | ai | scheduled | human | done
CREATE TABLE IF NOT EXISTS "CrmStage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "color" TEXT NOT NULL DEFAULT '#8b5cf6',
  "position" INTEGER NOT NULL DEFAULT 0,
  "systemKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "CrmStage_organizationId_idx" ON "CrmStage"("organizationId");

-- Etiquetas coloridas
CREATE TABLE IF NOT EXISTS "CrmTag" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "color" TEXT NOT NULL DEFAULT '#22e58f'
);
CREATE UNIQUE INDEX IF NOT EXISTS "CrmTag_organizationId_name_key" ON "CrmTag"("organizationId", "name");

-- Contatos/leads (pacientes)
CREATE TABLE IF NOT EXISTS "Contact" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "channel" TEXT NOT NULL DEFAULT 'manual',          -- whatsapp | instagram | manual
  "externalId" TEXT NOT NULL,                        -- JID do WhatsApp / ID do Instagram
  "stageId" TEXT REFERENCES "CrmStage"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "procedure" TEXT NOT NULL DEFAULT '',
  "appointmentAt" TIMESTAMP(3),
  "appointmentEventId" TEXT,
  "tags" JSONB NOT NULL DEFAULT '[]',
  "aiPaused" BOOLEAN NOT NULL DEFAULT false,         -- true = humano assumiu a conversa
  "notes" TEXT NOT NULL DEFAULT '',
  "unread" INTEGER NOT NULL DEFAULT 0,
  "lastMessageAt" TIMESTAMP(3),
  "lastMessagePreview" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Contact_organizationId_channel_externalId_key" ON "Contact"("organizationId", "channel", "externalId");
CREATE INDEX IF NOT EXISTS "Contact_organizationId_stageId_idx" ON "Contact"("organizationId", "stageId");

-- Mensagens das conversas
CREATE TABLE IF NOT EXISTS "ChatMessage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "contactId" TEXT NOT NULL REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "direction" TEXT NOT NULL,                         -- in | out
  "author" TEXT NOT NULL,                            -- patient | ai | human
  "type" TEXT NOT NULL DEFAULT 'text',               -- text | audio
  "text" TEXT NOT NULL DEFAULT '',
  "externalId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ChatMessage_contactId_createdAt_idx" ON "ChatMessage"("contactId", "createdAt");
CREATE INDEX IF NOT EXISTS "ChatMessage_organizationId_externalId_idx" ON "ChatMessage"("organizationId", "externalId");

-- Row Level Security (igual às demais tabelas)
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['CrmStage','CrmTag','Contact','ChatMessage'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
        WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')$p$, t);
  END LOOP;
END $$;

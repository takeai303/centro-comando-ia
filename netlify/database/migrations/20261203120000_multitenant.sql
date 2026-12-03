-- =====================================================================
-- MULTI-TENANT: organizações, papéis e isolamento por "organizationId"
-- Idempotente (pode rodar mais de uma vez). Dados existentes vão para a
-- organização "Matriz" (org_matriz), que pertence ao Super Admin.
-- =====================================================================

-- 1) Organizações (clientes) --------------------------------------------
CREATE TABLE IF NOT EXISTS "Organization" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "contactName" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',            -- ACTIVE | BLOCKED
  "modules" JSONB NOT NULL DEFAULT '["trafego","financeiro","agenda","emails","voz"]',
  "isMaster" BOOLEAN NOT NULL DEFAULT false,          -- organização do Super Admin
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "Organization" ("id", "name", "contactName", "isMaster")
VALUES ('org_matriz', 'Matriz', 'Super Admin', true)
ON CONFLICT ("id") DO NOTHING;

-- 2) Usuários: papel + organização --------------------------------------
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "role" TEXT NOT NULL DEFAULT 'cliente';   -- super_admin | cliente
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
UPDATE "User" SET "role" = 'super_admin', "organizationId" = 'org_matriz' WHERE "organizationId" IS NULL;
ALTER TABLE "User" ALTER COLUMN "organizationId" SET NOT NULL;
CREATE INDEX IF NOT EXISTS "User_organizationId_idx" ON "User"("organizationId");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_organizationId_fkey') THEN
    ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- 3) organizationId em todas as tabelas operacionais ---------------------
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['Setting','Approval','Campaign','StoredImage','Payment','WebhookEvent','ActivityLog'] LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "organizationId" TEXT', t);
    EXECUTE format('UPDATE %I SET "organizationId" = %L WHERE "organizationId" IS NULL', t, 'org_matriz');
    EXECUTE format('ALTER TABLE %I ALTER COLUMN "organizationId" SET NOT NULL', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I ("organizationId")', t || '_organizationId_idx', t);
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = t || '_organizationId_fkey') THEN
      EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE',
                     t, t || '_organizationId_fkey');
    END IF;
  END LOOP;
END $$;

-- 4) Chaves de API passam a ser únicas por organização -----------------
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid
    WHERE c.relname = 'Setting' AND i.indisprimary AND i.indnatts = 2
  ) THEN
    ALTER TABLE "Setting" DROP CONSTRAINT IF EXISTS "Setting_pkey";
    ALTER TABLE "Setting" ADD CONSTRAINT "Setting_pkey" PRIMARY KEY ("organizationId", "key");
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Approval_organizationId_status_idx" ON "Approval"("organizationId", "status");
CREATE INDEX IF NOT EXISTS "ActivityLog_organizationId_createdAt_idx" ON "ActivityLog"("organizationId", "createdAt");

-- 5) ROW LEVEL SECURITY --------------------------------------------------
-- Cada requisição do app executa, na mesma transação da consulta:
--   SELECT set_config('app.org_id', '<id da organização logada>', true)
-- e o Postgres só devolve/aceita linhas daquela organização.
-- Rotinas de sistema (ex.: descobrir de qual cliente é um webhook) usam
--   SELECT set_config('app.bypass_rls', 'on', true)
-- FORCE faz a regra valer também para o dono das tabelas (o usuário do app).
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['Setting','Approval','Campaign','StoredImage','Payment','WebhookEvent','ActivityLog'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING (
          "organizationId" = current_setting('app.org_id', true)
          OR current_setting('app.bypass_rls', true) = 'on'
        )
        WITH CHECK (
          "organizationId" = current_setting('app.org_id', true)
          OR current_setting('app.bypass_rls', true) = 'on'
        )$p$, t);
  END LOOP;
END $$;

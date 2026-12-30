-- Créditos de IA: todos os clientes usam as chaves da Matriz e cada uso desconta créditos. Idempotente.
CREATE TABLE IF NOT EXISTS "CreditLedger" (
  id TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  month TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "CreditLedger_organizationId_month_idx" ON "CreditLedger" ("organizationId", month);
DO $$ BEGIN
  EXECUTE 'ALTER TABLE "CreditLedger" ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE "CreditLedger" FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS tenant_isolation ON "CreditLedger"';
  EXECUTE 'CREATE POLICY tenant_isolation ON "CreditLedger" USING ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'') WITH CHECK ("organizationId" = current_setting(''app.org_id'', true) OR current_setting(''app.bypass_rls'', true) = ''on'')';
END $$;
-- Uma vez só: libera as chaves da Matriz (com créditos) para todos os clientes que já existem
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_CREDITOS_IA') THEN
    UPDATE "Organization" SET modules = COALESCE(modules, '[]'::jsonb) || '["global_keys"]'::jsonb
      WHERE NOT "isMaster" AND NOT (COALESCE(modules, '[]'::jsonb) ? 'global_keys');
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_CREDITOS_IA', '1', false, now()) ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- Diego (23/12 00:45): apagar as prévias de site que ficaram no ar e não foram enviadas para ninguém.
-- Só a Matriz, só status "preview" (nunca enviadas). Roda UMA vez (marcador).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_APAGA_PREVIAS_2312') THEN
    DELETE FROM "SiteClient" WHERE "organizationId" = 'org_matriz' AND status = 'preview';
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_APAGA_PREVIAS_2312', '1', false, now());
  END IF;
END $$;

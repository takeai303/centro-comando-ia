-- Diego (22/12 17:55): follow-up normal a cada 24 h ligado na Matriz, e a clínica "Sorrir" (em recesso, compras com o gestor
-- que volta 11/01/27) vai para Follow-up com retorno marcado para 11/01 às 10h e etiqueta "Retorno 11/01". Roda UMA vez (marcador).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_FU_RETORNO_2212') THEN
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'FOLLOWUP_ENABLED', 'on', false, now())
      ON CONFLICT ("organizationId", key) DO UPDATE SET value = 'on', "updatedAt" = now();
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'FOLLOWUP_INTERVAL_HOURS', '24', false, now())
      ON CONFLICT ("organizationId", key) DO UPDATE SET value = '24', "updatedAt" = now();

    INSERT INTO "CrmTag" (id, "organizationId", name, color)
    SELECT 'tag_retorno_1101_matriz', 'org_matriz', 'Retorno 11/01', '#38bdf8'
    WHERE NOT EXISTS (SELECT 1 FROM "CrmTag" WHERE "organizationId" = 'org_matriz' AND name = 'Retorno 11/01');

    UPDATE "Contact" c SET
      "callbackAt" = '2027-01-11T10:00:00-03:00',
      "callbackNote" = 'Clínica em recesso; as compras são com o gestor, que volta dia 11/01. Retomar falando com o gestor e mandar o vídeo.',
      "followupCount" = 0,
      tags = COALESCE(c.tags, '[]'::jsonb) || '["Retorno 11/01"]'::jsonb,
      "stageId" = COALESCE((SELECT id FROM "CrmStage" WHERE "organizationId" = 'org_matriz' AND "systemKey" = 'followup' LIMIT 1), c."stageId")
    WHERE c."organizationId" = 'org_matriz' AND (c.name ILIKE '%odontologica sorrir%' OR c.name ILIKE '%sorrir ltda%' OR (c."lastMessagePreview" ILIKE '%obrigad%' AND c."lastMessagePreview" ILIKE '%boas festas%'))
      AND c."lastMessageAt" > '2026-12-22T00:00:00Z';

    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_FU_RETORNO_2212', '1', false, now());
  END IF;
END $$;

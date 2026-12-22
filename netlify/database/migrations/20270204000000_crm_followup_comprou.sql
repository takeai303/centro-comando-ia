-- CRM: colunas "Follow-up" (vermelha) e "Comprou" (verde) em todos os painéis que já têm colunas.
-- Idempotente: só cria se a coluna com essa função ainda não existe.
INSERT INTO "CrmStage" (id, "organizationId", name, color, "systemKey", position)
SELECT 'stg_fu_' || o."organizationId", o."organizationId", 'Follow-up', '#ef4444', 'followup', COALESCE((SELECT position FROM "CrmStage" a WHERE a."organizationId" = o."organizationId" AND a."systemKey" = 'ai' LIMIT 1), 1)
FROM (SELECT DISTINCT "organizationId" FROM "CrmStage") o
WHERE NOT EXISTS (SELECT 1 FROM "CrmStage" s WHERE s."organizationId" = o."organizationId" AND s."systemKey" = 'followup');

INSERT INTO "CrmStage" (id, "organizationId", name, color, "systemKey", position)
SELECT 'stg_won_' || o."organizationId", o."organizationId", 'Comprou', '#16a34a', 'won', COALESCE((SELECT position FROM "CrmStage" a WHERE a."organizationId" = o."organizationId" AND a."systemKey" = 'done' LIMIT 1), 98)
FROM (SELECT DISTINCT "organizationId" FROM "CrmStage") o
WHERE NOT EXISTS (SELECT 1 FROM "CrmStage" s WHERE s."organizationId" = o."organizationId" AND s."systemKey" = 'won');

-- Uma vez só: clientes que já compraram e estavam parados em "Novo Lead"/"Em atendimento" vão para Comprou
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_CRM_COMPROU') THEN
    UPDATE "Contact" c SET "stageId" = 'stg_won_' || c."organizationId", "followupCount" = 99
    WHERE c.tags::jsonb ? 'Cliente' AND c."dealValue" > 0
      AND EXISTS (SELECT 1 FROM "CrmStage" s WHERE s.id = 'stg_won_' || c."organizationId")
      AND c."stageId" IN (SELECT id FROM "CrmStage" s WHERE s."organizationId" = c."organizationId" AND s."systemKey" IN ('ai', 'new'));
    -- Ordem das colunas: Follow-up logo depois de "Em atendimento IA"; Comprou antes de "Concluído"
    UPDATE "CrmStage" s SET position = s.position + 1
      WHERE s."systemKey" IS DISTINCT FROM 'followup' AND s.id NOT LIKE 'stg_fu_%'
        AND s.position >= (SELECT f.position FROM "CrmStage" f WHERE f.id = 'stg_fu_' || s."organizationId")
        AND NOT (s."systemKey" = 'ai');
    UPDATE "CrmStage" f SET position = f.position + 1 WHERE f.id LIKE 'stg_fu_%'
      AND EXISTS (SELECT 1 FROM "CrmStage" a WHERE a."organizationId" = f."organizationId" AND a."systemKey" = 'ai' AND a.position = f.position);
    UPDATE "CrmStage" d SET position = d.position + 1 WHERE d."systemKey" = 'done'
      AND EXISTS (SELECT 1 FROM "CrmStage" w WHERE w.id = 'stg_won_' || d."organizationId" AND w.position >= d.position - 1);
    UPDATE "CrmStage" w SET position = (SELECT d.position - 1 FROM "CrmStage" d WHERE d."organizationId" = w."organizationId" AND d."systemKey" = 'done' LIMIT 1)
      WHERE w.id LIKE 'stg_won_%' AND EXISTS (SELECT 1 FROM "CrmStage" d WHERE d."organizationId" = w."organizationId" AND d."systemKey" = 'done');
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_CRM_COMPROU', '1', false, now());
  END IF;
END $$;

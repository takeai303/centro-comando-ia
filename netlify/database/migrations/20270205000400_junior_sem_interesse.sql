-- Diego (22/12 16:10): o Júnior (Jv Comércio) não se interessou → coluna vermelha "Sem interesse" + etiqueta Desinteressado.
-- Idempotente; só mexe se existir a coluna de "Sem interesse" na Matriz.
INSERT INTO "CrmTag" (id, "organizationId", name, color)
SELECT 'tag_desinteressado_matriz', 'org_matriz', 'Desinteressado', '#ef4444'
WHERE NOT EXISTS (SELECT 1 FROM "CrmTag" WHERE "organizationId" = 'org_matriz' AND name = 'Desinteressado');

UPDATE "Contact" c SET
  "stageId" = s.id,
  tags = (SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM jsonb_array_elements(c.tags) t WHERE t #>> '{}' NOT IN ('Interessado', 'Curioso', 'Desinteressado')) || '["Desinteressado"]'::jsonb,
  "followupCount" = 99
FROM (SELECT id FROM "CrmStage" WHERE "organizationId" = 'org_matriz' AND (name ILIKE '%sem interesse%' OR name ILIKE '%desinteress%') ORDER BY position LIMIT 1) s
WHERE c."organizationId" = 'org_matriz' AND c.phone LIKE '%16997154384' AND c."stageId" IS DISTINCT FROM s.id;

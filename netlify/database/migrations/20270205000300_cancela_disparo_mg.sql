-- Diego (22/12 13:38): "não mandei fazer disparo algum, apenas o do Júnior" — cancela a prospecção/disparo das clínicas de MG.
-- Idempotente: marca a tarefa como cancelada e pausa qualquer campanha dessa prospecção ainda não terminada.
UPDATE "Setting" SET value = (
  SELECT COALESCE(jsonb_agg(CASE WHEN j->>'type' = 'cnae_campaign' AND j->>'status' IN ('pending', 'running') THEN j || '{"status": "canceled", "result": "cancelado pelo Diego"}'::jsonb ELSE j END), '[]'::jsonb)::text
  FROM jsonb_array_elements(value::jsonb) j
), "updatedAt" = now()
WHERE "organizationId" = 'org_matriz' AND key = 'SCHEDULED_JOBS' AND value LIKE '%cnae_campaign%';

UPDATE "BroadcastCampaign" SET status = 'paused'
WHERE "organizationId" = 'org_matriz' AND name LIKE 'Clínicas odontológicas%' AND status NOT IN ('done', 'paused', 'finished', 'completed');

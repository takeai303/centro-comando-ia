-- Pedido do Diego (22/12 13:33): o WhatsApp tinha caído de manhã e as tarefas das 8:30 falharam.
-- Remarca o follow-up do Júnior (14:00) e a prospecção das clínicas odontológicas de MG (14:30) e
-- libera o Social Media para tentar de novo hoje. Roda UMA vez (marcador).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_JOBS_2212_TARDE') THEN
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'SCHEDULED_JOBS', '[{"id": "job_fu_junior_2", "type": "message", "phone": "5516997154384", "text": "Boa tarde, Júnior! Conseguiu assistir o vídeo? No final dele tem o presente 🎁: o sistema liberado por R$ 29,90 no primeiro mês. Quer que eu te ajude a ativar agora?", "at": "2026-12-22T14:00:00-03:00", "status": "pending"}, {"id": "job_odonto_mg_2", "type": "cnae_campaign", "cnae": "8630504", "uf": "MG", "limit": 40, "name": "Clínicas odontológicas · MG (CNAE)", "message": "Boa tarde! Tudo bem? Estava pesquisando clínicas odontológicas aqui de Minas e encontrei a {empresa}. Consigo falar com o responsável pela clínica?", "at": "2026-12-22T14:30:00-03:00", "status": "pending"}]', false, now())
      ON CONFLICT ("organizationId", key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now();
    DELETE FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'AUTOPILOT_LAST_SOCIAL';
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_JOBS_2212_TARDE', '1', false, now());
  END IF;
END $$;

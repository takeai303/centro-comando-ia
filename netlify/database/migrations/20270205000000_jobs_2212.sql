-- Pedido do Diego (22/12): limpar o CRM da Matriz (mantém só o Júnior/Jv Comércio), follow-up do Júnior às 8:30
-- e prospecção de clínicas odontológicas de MG por CNAE (só WhatsApp válido) com disparo às 8:30. Roda UMA vez (marcador).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_JOBS_2212') THEN
    DELETE FROM "Contact" WHERE "organizationId" = 'org_matriz' AND (
      phone IN ('551388228041', '551991844618', '5511963837312', '5511974724924', '5571936195887')
      OR name = 'Diego Rodrigues | Negócios Com IA'
    );
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'SCHEDULED_JOBS', '[{"id": "job_fu_junior", "type": "message", "phone": "5516997154384", "text": "Bom dia, Júnior! Conseguiu assistir o vídeo? No final dele tem o presente 🎁: o sistema liberado por R$ 29,90 no primeiro mês. Quer que eu te ajude a ativar agora?", "at": "2026-12-22T08:30:00-03:00", "status": "pending"}, {"id": "job_odonto_mg", "type": "cnae_campaign", "cnae": "8630504", "uf": "MG", "limit": 40, "name": "Clínicas odontológicas · MG (CNAE)", "message": "Bom dia! Tudo bem? Estava pesquisando clínicas odontológicas aqui de Minas e encontrei a {empresa}. Consigo falar com o responsável pela clínica?", "at": "2026-12-22T08:30:00-03:00", "status": "pending"}]', false, now())
      ON CONFLICT ("organizationId", key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now();
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_JOBS_2212', '1', false, now());
  END IF;
END $$;

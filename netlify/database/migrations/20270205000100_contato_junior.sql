-- Recoloca no CRM da Matriz o lead Júnior (Jv Comércio), apagado só do painel. Idempotente.
INSERT INTO "CrmTag" (id, "organizationId", name, color)
SELECT 'tag_interessado_matriz', 'org_matriz', 'Interessado', '#22c55e'
WHERE NOT EXISTS (SELECT 1 FROM "CrmTag" WHERE "organizationId" = 'org_matriz' AND name = 'Interessado');

INSERT INTO "Contact" (id, "organizationId", name, phone, channel, "externalId", "stageId", tags, origin, procedure, notes, "lastMessageAt", "lastMessagePreview", "createdAt", "updatedAt")
SELECT 'ct_junior_jv', 'org_matriz', 'Júnior · Jv Comércio Ltda', '5516997154384', 'whatsapp', '5516997154384@s.whatsapp.net',
  (SELECT id FROM "CrmStage" WHERE "organizationId" = 'org_matriz' AND "systemKey" = 'ai' LIMIT 1),
  '["Prospecção", "Interessado"]'::jsonb, 'Prospecção', 'Scala AI',
  'Recolocado no CRM em 22/12. Conversa: aceitou receber o vídeo de 7 minutos ("Ok pode sim") e recebeu o link da oferta em 21/12 às 18:16. Próximo passo: follow-up perguntando se assistiu o vídeo.',
  '2026-12-21T21:16:00Z', 'Link do vídeo enviado (oferta)', now(), now()
WHERE NOT EXISTS (SELECT 1 FROM "Contact" WHERE "organizationId" = 'org_matriz' AND phone LIKE '%16997154384');

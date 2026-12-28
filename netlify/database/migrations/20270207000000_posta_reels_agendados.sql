-- Diego (28/12 16:40): "já poste logo o que agendei, tudo de uma vez". Antecipa para agora todos os posts
-- agendados (pendentes) do Instagram da Matriz; o publicador do painel envia na próxima rodada. Roda UMA vez (marcador).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_POSTA_REELS_AGENDADOS') THEN
    UPDATE "IgPost" SET "scheduledAt" = now() WHERE "organizationId" = 'org_matriz' AND status = 'pending' AND "scheduledAt" > now();
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_POSTA_REELS_AGENDADOS', '1', false, now());
  END IF;
END $$;

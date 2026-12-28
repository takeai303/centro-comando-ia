-- 28/12: o Reel de teste da Bia (quadro branco) falhou na montagem; com a montagem mais leve, volta para a fila
-- de montagem (só monta e manda no WhatsApp do Diego para escolher; não publica nada sozinho). Roda UMA vez.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_REEL_BIA_REMONTA') THEN
    UPDATE "IgPost" SET status = 'rendering', "containerId" = 'sora:none', error = '' WHERE id = 'cmy7uidf6000511lltj6gpyb8' AND status = 'error';
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_REEL_BIA_REMONTA', '1', false, now());
  END IF;
END $$;

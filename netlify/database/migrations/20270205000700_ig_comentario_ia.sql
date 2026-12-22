-- Diego (22/12 18:59): comentários do Instagram respondidos de acordo com o post e a pergunta; a IA só chama no Direct
-- quem demonstrar interesse de compra. Roda UMA vez (marcador).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_IG_COMMENT_AI') THEN
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'IG_COMMENT_DM', 'ai', false, now())
      ON CONFLICT ("organizationId", key) DO UPDATE SET value = 'ai', "updatedAt" = now();
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_IG_COMMENT_AI', '1', false, now());
  END IF;
END $$;

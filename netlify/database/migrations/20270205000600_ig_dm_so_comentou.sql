-- Diego (22/12 18:47): no Instagram, a IA só responde no Direct quem comentou nos posts (amigos ficam de fora).
-- O SDR continua chamando no Direct quem comentar. Roda UMA vez (marcador).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_IG_DM_COMMENT') THEN
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'IG_DM_AI', 'comment', false, now())
      ON CONFLICT ("organizationId", key) DO UPDATE SET value = 'comment', "updatedAt" = now();
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_IG_DM_COMMENT', '1', false, now());
  END IF;
END $$;

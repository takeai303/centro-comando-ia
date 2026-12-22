-- Diego (22/12 20:11): todos os 8 especialistas mandam o trabalho todo dia no WhatsApp. Roda UMA vez (marcador).
DO $$
DECLARE k TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_AUTOPILOT_TODOS') THEN
    FOREACH k IN ARRAY ARRAY['AUTOPILOT_SOCIAL','AUTOPILOT_COPY','AUTOPILOT_TRAFEGO','AUTOPILOT_ESTRATEGISTA','AUTOPILOT_WEB','AUTOPILOT_JURIDICO','AUTOPILOT_CONTABIL','AUTOPILOT_VENDAS'] LOOP
      INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', k, 'on', false, now())
        ON CONFLICT ("organizationId", key) DO UPDATE SET value = 'on', "updatedAt" = now();
    END LOOP;
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_AUTOPILOT_TODOS', '1', false, now());
  END IF;
END $$;

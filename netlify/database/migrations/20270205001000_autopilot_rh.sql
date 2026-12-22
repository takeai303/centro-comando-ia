-- Diego (22/12 20:25): Sofia (RH) manda todo dia no WhatsApp os candidatos e os novos afiliados. Idempotente.
INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt")
SELECT 'org_matriz', 'AUTOPILOT_RH', 'on', false, now()
WHERE NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'AUTOPILOT_RH');

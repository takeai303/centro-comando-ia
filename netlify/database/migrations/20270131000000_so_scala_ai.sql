-- Ofertas da Matriz: só a Scala AI. Desativa (não apaga) os outros produtos da Vitrine UMA vez só
-- (marcador em Setting: se o Diego reativar algum depois, esta migração não desliga de novo).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_PRODUTOS_SO_SCALA') THEN
    UPDATE "Product" SET active = false WHERE "organizationId" = 'org_matriz' AND id <> 'prod_scala_ai' AND active = true;
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_PRODUTOS_SO_SCALA', '1', false, now());
  END IF;
END $$;

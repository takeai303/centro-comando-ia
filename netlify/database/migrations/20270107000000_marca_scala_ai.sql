-- Marca: a empresa agora é a Scala AI (tecnologia SaaS de marketing e vendas).
-- Troca "DRB Corporation" / "DR Bomfim" por "Scala AI" nos textos da Matriz (produtos, agentes de IA e textos de configuração),
-- menos na Mentoria Black Arkan. Troca os banners antigos pelos novos com a logo Scala AI. Não mexe em chaves nem segredos.
DO $$
DECLARE
  pat text := '(DR Bomfim Corporation Digital|DRB Corporation Digital|DRB Corporation|DRB Global Tech|DR Bomfim|\mDRB\M)';
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF EXISTS (SELECT 1 FROM "Organization" WHERE "id" = 'org_matriz') THEN
    UPDATE "Product" SET "name" = regexp_replace("name", pat, 'Scala AI', 'g'), "description" = regexp_replace("description", pat, 'Scala AI', 'g')
      WHERE "organizationId" = 'org_matriz' AND "id" NOT LIKE 'prod_ba_%' AND ("name" ~ pat OR "description" ~ pat);
    UPDATE "AiAgent" SET "prompt" = regexp_replace("prompt", pat, 'Scala AI', 'g'), "name" = regexp_replace("name", pat, 'Scala AI', 'g')
      WHERE "organizationId" = 'org_matriz' AND ("prompt" ~ pat OR "name" ~ pat);
    UPDATE "Setting" SET "value" = regexp_replace("value", pat, 'Scala AI', 'g'), "updatedAt" = now()
      WHERE "organizationId" = 'org_matriz' AND "secret" = false AND "value" ~ pat AND "value" !~ '^https?://';
    -- Banners novos (só se ainda estiverem com o banner antigo)
    UPDATE "Product" SET "imageUrl" = '/vitrine/scala-ai-v3.jpg', "price" = 397 WHERE "id" = 'prod_scala_ai' AND "organizationId" = 'org_matriz';
    UPDATE "Product" SET "imageUrl" = '/vitrine/criacao-de-sites-v3.jpg' WHERE "id" = 'prod_criacao_sites' AND "imageUrl" = '/vitrine/criacao-de-sites.jpg';
    UPDATE "Product" SET "imageUrl" = '/vitrine/script-de-vendas-v3.jpg' WHERE "id" = 'prod_script_vendas' AND "imageUrl" IN ('/vitrine/script-de-vendas.jpg', '/vitrine/script-de-vendas-v2.jpg');
    UPDATE "Product" SET "imageUrl" = '/vitrine/sistemas-personalizados-v3.jpg' WHERE "id" = 'prod_sistemas_personalizados' AND "imageUrl" = '/vitrine/sistemas-personalizados.jpg';
    UPDATE "Product" SET "imageUrl" = '/vitrine/maquina-de-vendas-v3.jpg' WHERE "id" = 'prod_maquina_vendas' AND "imageUrl" = '/vitrine/maquina-de-vendas.jpg';
  END IF;
END $$;

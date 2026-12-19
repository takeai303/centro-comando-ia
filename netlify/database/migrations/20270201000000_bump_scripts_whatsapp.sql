-- Order bump do funil da Scala AI: "Scripts de Vendas para WhatsApp" (3 roteiros: Receptivo, SDR e Follow-up).
-- Reativa o produto (que tinha sido desativado com os outros) e atualiza nome/descrição UMA vez só (marcador em Setting).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_BUMP_SCRIPTS_WA') THEN
    UPDATE "Product" SET active = true,
      name = 'Scripts de Vendas para WhatsApp (3 roteiros prontos)',
      description = '3 scripts profissionais prontos para a sua IA usar no WhatsApp: 1) Atendimento receptivo que fecha venda, 2) SDR de prospecção que puxa conversa com quem não te conhece e 3) Follow-up que recupera quem sumiu, pediu para pensar ou deixou o pagamento pendente. Com SPIN Selling e quebra de objeções. É só colar e trocar o nome da sua empresa. Pagamento único.'
    WHERE id = 'prod_script_vendas' AND "organizationId" = 'org_matriz';
    UPDATE "Product" SET "bump2ProductId" = 'prod_script_vendas' WHERE id = 'prod_scala_ai' AND "bumpProductId" <> 'prod_script_vendas' AND "bump2ProductId" = '';
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_BUMP_SCRIPTS_WA', '1', false, now());
  END IF;
END $$;

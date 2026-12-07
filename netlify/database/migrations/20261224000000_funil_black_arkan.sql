-- Funil 2: Mentoria Black Arkan (Online → upgrade Lancha → Máquina de Vendas) na Vitrine da Matriz.
-- Só cria se ainda não existirem; não altera nada já cadastrado.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF EXISTS (SELECT 1 FROM "Organization" WHERE "id" = 'org_matriz') THEN
    INSERT INTO "Product" ("id","organizationId","name","description","price","imageUrl","paymentLink","billing","active","position","keywords","accessUrl","upsellProductId","upsellDays","bumpProductId","downsellProductId","meetingOnly","unlockKey","featured","createdAt")
    VALUES
    ('prod_ba_online','org_matriz','Black Arkan Online – Mentoria de Vendas',
     'Mentoria de vendas de alto nível com Diego Rodrigues, ao vivo e online: técnica de vendas e quebra de objeções em até 3 horas, bate-papo para tirar dúvidas, materiais de apoio e acompanhamento pelo WhatsApp. Pagamento único.',
     2997,'/vitrine/black-arkan-online.jpg','/mentoria','single',true,4,
     'mentoria, mentoria de vendas, black arkan, técnica de vendas, quebra de objeções, aprender a vender, vender mais, fechamento, curso de vendas, diego rodrigues',
     '', 'prod_ba_upgrade_lancha', 2, 'prod_script_vendas', 'prod_maquina_vendas', false, 'mentoria', false, now()),
    ('prod_ba_lancha','org_matriz','Black Arkan Lancha – Imersão Completa',
     'Um dia inteiro de mentoria na lancha com Diego Rodrigues: transporte black de casa e volta, churrasco, frios e drinks por nossa conta, técnica de vendas e quebra de objeções, mentoria de tráfego pago (sistema de atração de clientes) e 3 meses do painel Scala AI completo (atendimento, cobrança e prospecção automáticos). Pagamento único.',
     10846,'/vitrine/black-arkan-lancha.jpg','/mentoria','single',true,5,
     'mentoria na lancha, imersão, black arkan, mentoria vip, tráfego pago, mentoria de tráfego, técnica de vendas, máquina de vendas, diego rodrigues',
     '', 'prod_criacao_sites', 3, 'prod_script_vendas', '', false, 'mentoria_lancha', false, now()),
    ('prod_ba_upgrade_lancha','org_matriz','Upgrade Black Arkan: do Online para a Lancha',
     'Exclusivo para quem já garantiu o Black Arkan Online: pague só a diferença e troque pela imersão completa na lancha, com transporte black, churrasco e drinks, mentoria de tráfego pago e 3 meses do painel Scala AI.',
     7849,'/vitrine/black-arkan-upgrade.jpg','','single',true,6,
     '', '', '', 3, '', '', false, 'mentoria_lancha', false, now()),
    ('prod_maquina_vendas','org_matriz','Máquina de Vendas – 3 meses do painel Scala AI',
     '3 meses do painel Scala AI completo para colocar em prática o que você aprendeu: IA atendendo no WhatsApp 24h, cobrança e prospecção automáticas, CRM e agenda. Pagamento único.',
     997,'/vitrine/maquina-de-vendas.jpg','','single',true,7,
     'painel 3 meses, máquina de vendas, automação de vendas, scala ai 3 meses',
     '', '', 3, '', '', false, 'painel_3m', false, now())
    ON CONFLICT ("id") DO NOTHING;
  END IF;
END $$;

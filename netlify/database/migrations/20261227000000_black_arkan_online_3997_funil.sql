-- Black Arkan: Online passa para R$ 3.997 com funil de vendas e esteira de produtos nos dois planos;
-- upgrade para a Lancha continua sendo só a diferença (R$ 10.846 - R$ 3.997 = R$ 6.849). Só altera o que o funil criou.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Product" SET "price" = 3997,
    "description" = 'Para empreendedores que querem outro nível e vender com mais facilidade, em qualquer modelo de negócio. Se o seu cliente pergunta o preço e some, ou responde "vou pensar" e nunca volta, o problema não é o seu produto: é a conversa. Em até 3 horas ao vivo e online com Diego Rodrigues, que já chegou onde você quer chegar, você aprende SPIN Selling, técnica de vendas, quebra de objeções e funil de vendas com esteira de produtos, para o mesmo cliente comprar de você várias vezes. Com materiais de apoio e acompanhamento pelo WhatsApp. Pagamento único.'
  WHERE "id" = 'prod_ba_online' AND "price" = 2997;

  UPDATE "Product" SET
    "description" = replace("description", 'Você leva SPIN Selling, técnica de vendas e quebra de objeções,', 'Você leva SPIN Selling, técnica de vendas, quebra de objeções, funil de vendas com esteira de produtos (o cliente compra de você várias vezes),')
  WHERE "id" = 'prod_ba_lancha' AND "description" LIKE '%Você leva SPIN Selling, técnica de vendas e quebra de objeções,%';
  UPDATE "Product" SET "description" = replace("description", 'Separado, tudo isso passa de R$ 21.997.', 'Separado, tudo isso passa de R$ 25.997.')
  WHERE "id" = 'prod_ba_lancha';

  UPDATE "Product" SET "price" = 6849,
    "description" = 'Exclusivo para quem já garantiu o Black Arkan Online: pague só a diferença e troque pela imersão completa na lancha, com transporte black, churrasco e drinks, funil de vendas com esteira de produtos, mentoria de tráfego pago e 12 meses do painel Scala AI.'
  WHERE "id" = 'prod_ba_upgrade_lancha' AND "price" = 7849;
END $$;

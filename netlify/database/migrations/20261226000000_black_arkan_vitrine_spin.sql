-- Black Arkan na Vitrine: descrição persuasiva (SPIN) para empreendedores de qualquer modelo de negócio
-- e link direto para o pagamento (checkout com bump, upsell e downsell). Só altera se ainda estiver como o funil criou.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Product" SET
    "description" = 'Para empreendedores que querem vender com mais facilidade, em qualquer modelo de negócio. Se o seu cliente pergunta o preço e some, ou responde "vou pensar" e nunca volta, o problema não é o seu produto: é a conversa. Em até 3 horas ao vivo e online com Diego Rodrigues, você aprende SPIN Selling, técnica de vendas e quebra de objeções aplicadas ao seu negócio, com materiais de apoio e acompanhamento pelo WhatsApp. Recuperar 1 ou 2 vendas por mês já paga o investimento. Pagamento único.',
    "keywords" = 'mentoria, mentoria de vendas, black arkan, técnica de vendas, spin selling, quebra de objeções, aprender a vender, vender mais, vender com facilidade, empreendedor, fechamento, curso de vendas, cliente some, vou pensar, está caro, todo modelo de negócio, diego rodrigues',
    "paymentLink" = ''
  WHERE "id" = 'prod_ba_online' AND "description" LIKE 'Mentoria de vendas de alto nível com Diego Rodrigues%';

  UPDATE "Product" SET
    "description" = 'A imersão completa do Black Arkan para empreendedores de qualquer modelo de negócio que querem uma verdadeira máquina de vendas. Um dia inteiro na lancha com Diego Rodrigues, com transporte black de casa e volta, churrasco, frios e drinks por nossa conta. Você leva SPIN Selling, técnica de vendas e quebra de objeções, a mentoria de tráfego pago (o sistema que traz o cliente certo até o seu WhatsApp) e 12 meses do painel Scala AI completo para atender, cobrar e prospectar no automático. Separado, tudo isso passa de R$ 21.997. Pagamento único.',
    "keywords" = 'mentoria na lancha, imersão, black arkan, mentoria vip, tráfego pago, mentoria de tráfego, spin selling, técnica de vendas, máquina de vendas, empreendedor, vender mais, todo modelo de negócio, diego rodrigues',
    "paymentLink" = ''
  WHERE "id" = 'prod_ba_lancha' AND "description" LIKE 'Um dia inteiro de mentoria na lancha%';
END $$;

-- Opções mais simples para quem achou o site caro: Página de Vendas (R$ 29,90/mês) e Link na Bio (R$ 15,00/mês)
-- Só cria os 2 produtos na Vitrine da Matriz se ainda não existirem; não altera nada já cadastrado
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF EXISTS (SELECT 1 FROM "Organization" WHERE "id" = 'org_matriz') THEN
    INSERT INTO "Product" ("id","organizationId","name","description","price","imageUrl","paymentLink","billing","active","position","keywords","accessUrl","upsellProductId","upsellDays","bumpProductId","downsellProductId","meetingOnly","unlockKey","featured","createdAt")
    VALUES
    ('prod_pagina_vendas','org_matriz','Página de Vendas',
     'Uma página focada em vender o seu principal produto ou serviço: oferta, benefícios, garantia, botão de compra e WhatsApp. Pronta para anúncios e Instagram. Sem taxa de criação: R$ 29,90/mês para manter no ar e atualizar.',
     29.9,'/vitrine/pagina-de-vendas.jpg','','monthly',true,5,
     'página de vendas, pagina de vendas, landing page, página de captura, oferta, vender produto, site barato, site simples',
     '', '', 3, '', '', false, 'site_order_vendas', false, now()),
    ('prod_link_bio','org_matriz','Link na Bio (Instagram)',
     'A página do link da bio do seu Instagram com a sua marca: logo, botões rápidos, WhatsApp, serviços, endereço e pagamento por Pix ou cartão. Sem taxa de criação: R$ 15,00/mês para manter no ar e atualizar.',
     15,'/vitrine/link-na-bio.jpg','','monthly',true,6,
     'link na bio, link da bio, instagram, bio, linktree, página do instagram, site barato, site simples',
     '', '', 3, '', '', false, 'site_order_bio', false, now())
    ON CONFLICT ("id") DO NOTHING;
  END IF;
END $$;

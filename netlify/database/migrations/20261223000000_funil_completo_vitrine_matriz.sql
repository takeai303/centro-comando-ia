-- Funil completo por produto (order bump, upsell, downsell), produto só com reunião, desbloqueio por compra
-- e os produtos oficiais da Matriz na Vitrine (só cria se ainda não existirem; não altera nada já cadastrado)
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "bumpProductId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "downsellProductId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "meetingOnly" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "unlockKey" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "featured" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "document" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "bumpProductId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "buyerOrgId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "parentOrderId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'main';
ALTER TABLE "ProductOrder" ADD COLUMN IF NOT EXISTS "invoiceUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "unlocks" JSONB NOT NULL DEFAULT '[]';

DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true); -- só dentro desta migração (tabela com RLS forçado)
  IF EXISTS (SELECT 1 FROM "Organization" WHERE "id" = 'org_matriz') THEN
    INSERT INTO "Product" ("id","organizationId","name","description","price","imageUrl","paymentLink","billing","active","position","keywords","accessUrl","upsellProductId","upsellDays","bumpProductId","downsellProductId","meetingOnly","unlockKey","featured","createdAt")
    VALUES
    ('prod_scala_ai','org_matriz','Scala AI – Plataforma completa de automação',
     'Vendas no WhatsApp 24/7 com IA, prospecção e disparos automáticos (WhatsApp, SMS e e-mail), agendamento, CRM, gestão financeira e de equipe em um só lugar. Trabalhe menos e lucre mais. Planos a partir de R$ 97/mês, com 7 dias de garantia.',
     97,'/vitrine/scala-ai.jpg','/planos','monthly',true,0,
     'scala ai, plataforma, automação, automatizar, ia no whatsapp, atendente virtual, chatbot, robô de vendas, crm, sdr, prospecção, disparo, painel, sistema de vendas',
     '', 'prod_criacao_sites', 2, 'prod_script_vendas', 'prod_script_vendas', false, '', true, now()),
    ('prod_criacao_sites','org_matriz','Criação de Sites',
     'Site profissional para todo modelo de negócio (institucional, loja virtual ou landing page): design moderno e 100% responsivo, otimizado para o Google (SEO), rápido e seguro, focado em conversão. Hospedagem inclusa e até 2 alterações por mês.',
     39.9,'/vitrine/criacao-de-sites.jpg','','monthly',true,1,
     'site, criar site, criação de site, página, landing page, loja virtual, site para empresa, aparecer no google, seo, hospedagem, domínio',
     '', 'prod_script_vendas', 3, 'prod_script_vendas', '', false, 'site_order', false, now()),
    ('prod_script_vendas','org_matriz','Script de Vendas – Prompts de Vendas Premium',
     'Os 2 prompts profissionais das IAs Receptiva e SDR: roteiros prontos e testados com SPIN Selling, quebra de objeções, custo de não agir, agendamento de reunião e fechamento. Pare de improvisar e venda com estratégia. Pagamento único.',
     20,'/vitrine/script-de-vendas.jpg','','single',true,2,
     'script, script de vendas, roteiro, prompt, prompts, spin selling, objeções, técnicas de vendas, persuasão, treinamento de vendas, ia receptiva, ia sdr',
     '', '', 3, '', '', false, 'prompts_premium', false, now()),
    ('prod_sistemas_personalizados','org_matriz','Sistemas Personalizados',
     'Desenvolvimento sob medida: programação, sistemas SaaS escaláveis, infraestrutura segura na nuvem, automação e alta performance. Cada projeto é orçado depois de uma reunião para entender a sua necessidade.',
     0,'/vitrine/sistemas-personalizados.jpg','','single',true,3,
     'sistema, sistema personalizado, software, aplicativo, app, saas, desenvolvimento, programação, sob medida, integração, api, nuvem, automação personalizada',
     '', '', 3, '', '', true, '', false, now())
    ON CONFLICT ("id") DO NOTHING;
  END IF;
END $$;

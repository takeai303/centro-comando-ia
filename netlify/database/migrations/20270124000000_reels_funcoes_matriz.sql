-- Reels prontos das funções do painel na biblioteca da Matriz (não altera nada existente).
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls','on',true);
  IF EXISTS (SELECT 1 FROM "Organization" WHERE id = 'org_matriz') THEN
    INSERT INTO "Reel" ("id","organizationId","title","caption","videoUrl") VALUES
  ('reel_01', 'org_matriz', 'Criação de Copy', 'Ainda perde horas escrevendo anúncio? ✍️
No Scala AI você pede em uma frase e o Lucas, nosso Copywriter IA, entrega 3 anúncios prontos: dor, desejo e prova social, cada um com chamada para ação.

👉 Teste agora: link na bio

#marketingdigital #copywriting #inteligenciaartificial #empreendedorismo #vendas #scalaai', '/reels/01-Criacao-de-Copy.mp4'),
  ('reel_02', 'org_matriz', 'CRM Automático', 'Seus leads se perdem no WhatsApp? 📋
No Scala AI todo contato entra sozinho no CRM, vindo do WhatsApp, Instagram, site ou anúncio, e a IA move cada card de etapa.

👉 Teste agora: link na bio

#crm #vendas #whatsappbusiness #automacao #empreendedor #scalaai', '/reels/02-CRM-Automatico.mp4'),
  ('reel_03', 'org_matriz', 'Atendimento IA 24h', 'Seu cliente chamou às 2 da manhã e ficou sem resposta? 🌙
A IA do Scala AI atende no WhatsApp e no Instagram 24 horas: agenda, vende, manda link de pagamento e passa para você quando precisa.

👉 Teste agora: link na bio

#atendimento #inteligenciaartificial #whatsapp #instagram #vendasonline #scalaai', '/reels/03-Atendimento-IA-24h.mp4'),
  ('reel_04', 'org_matriz', 'Disparo WhatsApp', 'Disparo em massa sem bloquear o seu número 🚀
Mensagens com o nome do cliente, variações feitas pela IA e a opção da API Oficial do WhatsApp com modelos aprovados pela Meta.

👉 Teste agora: link na bio

#whatsappmarketing #disparo #vendas #marketing #automacao #scalaai', '/reels/04-Disparo-WhatsApp.mp4'),
  ('reel_05', 'org_matriz', 'Prospecção Google Maps', 'Precisa de clientes novos todo dia? 📍
Digite o ramo e a cidade: o Scala AI traz as empresas do Google Maps com telefone e mostra quem ainda não tem site.

👉 Teste agora: link na bio

#prospeccao #googlemaps #vendasb2b #clientes #empreendedorismo #scalaai', '/reels/05-Prospeccao-Google-Maps.mp4'),
  ('reel_06', 'org_matriz', 'Prospecção CNAE', 'Quer vender para outras empresas? 🏢
No Scala AI você encontra empresas por CNAE, cidade e estado, com os dados prontos para o disparo.

👉 Teste agora: link na bio

#b2b #prospeccao #cnae #vendas #empresas #scalaai', '/reels/06-Prospeccao-CNAE.mp4'),
  ('reel_07', 'org_matriz', 'E-mail Marketing', 'Sua base de clientes está parada? 📧
Campanhas e sequências de e-mail com IA, direto do painel, inclusive para quem chegou no checkout e não comprou.

👉 Teste agora: link na bio

#emailmarketing #marketingdigital #vendas #automacao #scalaai', '/reels/07-Email-Marketing.mp4'),
  ('reel_08', 'org_matriz', 'Funis de Vendas', 'Quem não compra some pra sempre? 🔻
No Scala AI você monta funis prontos (vendas, VSL, lançamento, quiz e webinar) e quem abandona o checkout recebe mensagem no WhatsApp e no e-mail.

👉 Teste agora: link na bio

#funildevendas #lancamento #marketingdigital #vendasonline #scalaai', '/reels/08-Funis-de-Vendas.mp4'),
  ('reel_09', 'org_matriz', 'Criação de Sites', 'Venda sites sem saber programar 🌐
A IA do Scala AI cria site completo, link na bio e página de vendas, com vídeo do ramo, e cobra a mensalidade do seu cliente sozinha.

👉 Teste agora: link na bio

#criacaodesites #rendaextra #webdesign #inteligenciaartificial #scalaai', '/reels/09-Criacao-de-Sites.mp4'),
  ('reel_10', 'org_matriz', 'Especialistas IA', 'Um time inteiro de especialistas trabalhando para você 🤖
Copywriter, gestor de tráfego, web designer, social media, consultora de vendas, estrategista, jurídico e contábil, 24 horas.

👉 Teste agora: link na bio

#inteligenciaartificial #marketing #empreendedorismo #produtividade #scalaai', '/reels/10-Especialistas-IA.mp4'),
  ('reel_11', 'org_matriz', 'Treinamento da IA', 'Sua IA atendendo do jeito da sua empresa 🧠
Conte sobre o seu negócio, escolha atendimento ou prospecção ativa e o Scala AI gera o prompt profissional em segundos.

👉 Teste agora: link na bio

#chatbot #ia #atendimento #whatsapp #vendas #scalaai', '/reels/11-Treinamento-da-IA.mp4'),
  ('reel_12', 'org_matriz', 'Escritório Virtual', 'Veja quem está atendendo agora 👀
No escritório virtual do Scala AI você acompanha ao vivo se é a IA ou o vendedor, com quem está falando e em qual número.

👉 Teste agora: link na bio

#gestao #equipe #vendas #liderança #escritoriovirtual #scalaai', '/reels/12-Escritorio-Virtual.mp4'),
  ('reel_13', 'org_matriz', 'Vitrine e Estoque', 'A IA vende seus produtos e controla o estoque 🛍️
A vitrine do Scala AI envia o produto com link de pagamento, e cada venda baixa o estoque sozinha.

👉 Teste agora: link na bio

#loja #ecommerce #estoque #vendaspelowhatsapp #scalaai', '/reels/13-Vitrine-e-Estoque.mp4'),
  ('reel_14', 'org_matriz', 'Comando pelo Claude', 'Comande sua empresa só conversando 💬
Conecte o painel Scala AI ao Claude e peça: criar campanha, postar Reel, disparar mensagens, dar entrada no estoque.

👉 Teste agora: link na bio

#claude #inteligenciaartificial #automacao #produtividade #scalaai', '/reels/14-Comando-pelo-Claude.mp4')
    ON CONFLICT ("id") DO NOTHING;
  END IF;
END $$;

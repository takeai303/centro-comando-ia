# Centro de Comando IA

> **Multi-cliente (SaaS):** um único código e uma única URL atendem todos os clientes. O **Super Admin** gerencia os clientes em **Gerenciar Clientes**: criar, editar, suspender, excluir, liberar módulos e "Acessar como cliente". Os dados e as chaves de cada cliente ficam isolados por `organizationId`, com filtro no app **e** Row Level Security no Postgres. Toda nova funcionalidade publicada aparece para todos os clientes ativos, respeitando os módulos liberados para cada um.

Painel SaaS em **Next.js 15 (App Router) + TypeScript + Tailwind CSS 4 + Prisma 7 + PostgreSQL**, com agentes de IA (OpenAI e Google Gemini) operando:

- **Tráfego pago (Meta Ads) + Instagram**: o agente cria o público, a copy e a imagem do criativo e monta campanha, conjunto e anúncio na sua conta. Tudo é criado **PAUSED** e vai para a fila **Para Aprovar**.
- **Financeiro (Asaas API v3)**: saldo, recebido no mês, cobranças pendentes e vencidas, fluxo de caixa, cobranças por PIX (QR Code e Copia e Cola), boleto e link de cartão, e um webhook.
- **E-mails (Gmail + Outlook)**: caixa de entrada unificada, enviados, rascunhos e respostas sugeridas pela IA, e envio automático de links de cobrança.
- **Agenda (Google Calendar)**: semana e dia; criar, reagendar e cancelar reuniões; a IA encontra horários livres.
- **Centro de Comando**: KPIs, anúncios, agenda, e-mails e a coluna central **Ações da IA Para Aprovar**.

> 🔒 **Regra de segurança:** nada criado pela IA é executado sem o seu clique. Isso vale para campanhas (só passam para ACTIVE em "Aprovar e Ativar"), e-mails, cobranças e respostas do Instagram (a menos que você ative a resposta automática do Instagram).

---

## 1. Deploy na Netlify

1. Na Netlify, abra o projeto **centro-comando-ia**: **Project configuration → Build & deploy → Link repository** e escolha este repositório (GitHub).
   Os campos de build já vêm do `netlify.toml`: comando `npm run build` e pasta `.next`.
2. **Banco de dados:** o pacote `@netlify/database` já faz parte do projeto, então a Netlify cria um Postgres sozinha no primeiro deploy e aplica `netlify/database/migrations/`. Ela também preenche `NETLIFY_DB_URL`.
   - Se preferir **Neon** ou **Supabase**, defina `DATABASE_URL` (ela tem prioridade). O build aplica o schema sozinho.
3. Variáveis de ambiente (Project configuration → Environment variables):

| Variável | Obrigatória | O que é |
|---|---|---|
| `AUTH_SECRET` | ✅ (já configurada) | Assina o login e criptografa as chaves salvas no banco. **Não troque depois de salvar chaves**, senão elas deixam de ser lidas. |
| `APP_URL` | ✅ (já configurada) | `https://centro-comando-ia.netlify.app`, usada nas URLs de webhook e OAuth. |
| `DATABASE_URL` | só se usar Neon/Supabase | `postgresql://...?...sslmode=require` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | para a Agenda | Cliente OAuth "Aplicativo da Web" do Google Cloud. Os clientes só clicam em **Conectar Google Calendar**. |
| `MS_CLIENT_ID` / `MS_CLIENT_SECRET` / `MS_TENANT` | opcional | App do Azure para o Outlook. Se definidos, os clientes só clicam em **Conectar Outlook**. |

4. Acesse o site e entre com **admin@sistema.com / senha123**. Depois troque a senha em **Configurações → Minha conta**.
5. Para conferir: `https://SEU-SITE/api/health` deve mostrar `{"authSecret":"ok","database":"ok"}`.

---

## 2. O que preencher em "Configurações e Conexões"

### Motor de IA
- **OpenAI API Key**: em https://platform.openai.com/api-keys. A geração de imagem com `gpt-image-1` pode exigir verificação da organização.
- **Google Gemini API Key**: em https://aistudio.google.com/apikey. O Imagen (`imagen-4.0-generate-001`) exige faturamento ativo. Outra opção é usar `gemini-2.5-flash-image` como modelo de imagem.
- Escolha qual IA gera **textos/estratégias** e qual gera **imagens**.

### Asaas
- **API Key**: Asaas → Integrações → Chave de API (`$aact_...`). Escolha **Sandbox** ou **Produção**. São chaves diferentes.
- **Webhook**: Asaas → Integrações → Webhooks → Adicionar:
  - URL: `https://centro-comando-ia.netlify.app/api/webhooks/asaas`
  - Token de autenticação: invente um valor e cole o mesmo no campo **Token do webhook** do painel.
  - Eventos: cobranças (PAYMENT_CREATED, PAYMENT_RECEIVED, PAYMENT_CONFIRMED, PAYMENT_OVERDUE, PAYMENT_UPDATED, PAYMENT_DELETED).

### Meta Ads + Instagram
- **Access Token**: Business Manager → Usuários do sistema → gerar token (sem expiração) com `ads_management`, `ads_read`, `business_management`, `pages_show_list`, `pages_read_engagement`, `pages_manage_metadata`, `instagram_basic`, `instagram_manage_comments`, `instagram_manage_messages`.
- **Ad Account ID**: `act_XXXXXXXX` (Gerenciador de Anúncios).
- **Facebook Page ID** e **Instagram Business ID**: Business Settings → Contas.
- **Webhook do Instagram** (App Meta → Webhooks → Instagram):
  - Callback URL: `https://centro-comando-ia.netlify.app/api/webhooks/instagram`
  - Verify Token: o mesmo valor do campo **Verify Token** do painel.
  - Assine `comments` e `messages`. Preencha também o **App Secret** para validar as assinaturas.

### E-mail
- **Gmail**: ative a verificação em duas etapas e crie uma **Senha de app** (https://myaccount.google.com/apppasswords). Preencha o endereço e a senha.
- **Outlook**: a Microsoft não aceita mais senha comum por IMAP/SMTP, então a conexão é por OAuth:
  1. https://portal.azure.com → App registrations → New registration (contas pessoais e corporativas).
  2. Authentication → Web → Redirect URI: `https://centro-comando-ia.netlify.app/api/oauth/microsoft/callback`
  3. Certificates & secrets → New client secret.
  4. API permissions → Microsoft Graph → Delegated: `Mail.ReadWrite`, `Mail.Send`, `User.Read`, `offline_access`.
  5. Cole Client ID e Secret no painel, salve e clique em **Conectar Outlook**.

### Google Calendar
1. https://console.cloud.google.com → ative a **Google Calendar API**.
2. Credenciais → Criar ID do cliente OAuth (Aplicativo da Web) → URI de redirecionamento: `https://centro-comando-ia.netlify.app/api/oauth/google/callback`
3. Tela de consentimento: adicione seu e-mail como usuário de teste (ou publique o app).
4. Cole Client ID e Secret no painel, salve e clique em **Conectar Google Calendar**.
   - Outra opção: cole o JSON de uma **conta de serviço** e compartilhe sua agenda com o e-mail dela (assim não dá para gerar link do Meet).

---

## Atendimento com IA para clínicas (WhatsApp, Instagram, CRM)

- **WhatsApp (Evolution API centralizada):** o Super Admin preenche só uma vez, em Configurações → *WhatsApp – Evolution API (global)*, a URL do servidor e a Global API Key. Cada clínica abre **Conexão WhatsApp** e clica em **Gerar QR Code**. O sistema cria a instância `drb_<organizationId>` e configura o webhook (`/api/webhooks/whatsapp?org=...&secret=...`) sozinho.
- **Instagram Direct:** token e Instagram Business ID em Configurações → Instagram Direct. Callback do webhook: `/api/webhooks/instagram?org=<id>`, campo `messages`.
- **Treinamento & Comando da IA:** prompt da clínica, modelo (GPT ou Gemini), liga/desliga e áudio humanizado (ElevenLabs).
- **CRM Kanban:** cada conversa vira um card (Novo Lead → Em Atendimento IA → Agendado → Transferido p/ Humano → Concluído). A IA agenda nos horários livres do Google Calendar conectado e move o card. Quando um atendente responde (pelo painel ou pelo celular da clínica) ou clica em **Assumir Conversa**, a IA pausa para aquele contato.
- **Chaves híbridas:** com a permissão *Usar Chaves Globais do Admin*, os campos vazios de OpenAI, Gemini e ElevenLabs da clínica usam as chaves da Matriz.
- **Secretário Executivo:** barra "Pergunte ao Secretário" (Ctrl+K) com microfone. Pesquisa na web (OpenAI web_search ou Gemini Google Search), consulta agenda, CRM e financeiro e responde em voz (ElevenLabs ou a voz do navegador). Com **Alertas por Voz** ligado, ele anuncia novos leads e agendamentos.
- **Marca:** logo DRB Global Tech em `public/brand/`. Cada cliente pode ter a própria logo, enviada por ele em Configurações → Minha marca ou pelo Super Admin em Gerenciar Clientes.

## Multi-tenant: como funciona

- `Organization` = cliente. A organização `org_matriz` (isMaster) é a do Super Admin. Todos os dados anteriores à migração foram para ela.
- `User.role`: `super_admin` ou `cliente`. Cada usuário pertence a uma organização.
- As tabelas `Setting`, `Approval`, `Campaign`, `StoredImage`, `Payment`, `WebhookEvent` e `ActivityLog` têm `organizationId`, protegido por duas barreiras:
  1. **No app** (`src/lib/db.ts`): toda consulta é filtrada automaticamente pelo `organizationId` da sessão, e consultas sem organização são recusadas.
  2. **No banco** (`netlify/database/migrations/20261203120000_multitenant.sql`): `ROW LEVEL SECURITY` com `FORCE`. O app executa `set_config('app.org_id', ...)` na mesma transação de cada consulta.
- Webhooks por cliente: `/api/webhooks/asaas?org=<id>` e `/api/webhooks/instagram?org=<id>`. As URLs certas aparecem em Configurações. O webhook do Instagram também encontra o cliente pelo Instagram Business ID.
- O helper `generateSpeech(text, organizationId)` (`src/lib/elevenlabs.ts`) gera MP3 com a chave, a voz e o modelo da organização.

## 3. Desenvolvimento local

```bash
cp .env.example .env   # preencha AUTH_SECRET e DATABASE_URL
npm install
node scripts/db-setup.mjs   # cria as tabelas
npm run dev
```

## Estrutura

```
prisma/schema.prisma                  # modelos (User, Setting, Approval, Campaign, Payment...)
netlify/database/migrations/*.sql     # SQL do schema (aplicado pela Netlify ou pelo db-setup)
src/lib/ai.ts                         # motor multi-IA (OpenAI + Gemini/Imagen)
src/lib/meta.ts                       # Meta Marketing API + Instagram
src/lib/asaas.ts                      # Asaas API v3
src/lib/email.ts                      # Gmail IMAP/SMTP + Outlook Graph
src/lib/calendar.ts                   # Google Calendar + horários livres
src/lib/agents.ts                     # agentes de IA
src/lib/approvals.ts                  # fila "Para Aprovar" (execução após clique)
src/app/api/webhooks/{asaas,instagram} # webhooks
src/app/(app)/*                       # telas do painel
```

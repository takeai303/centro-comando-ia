// Atendimento com ChatGPT + Function Calling (WhatsApp, Instagram Direct e ManyChat):
// agenda reunião com Google Meet, gera link de pagamento Asaas, vitrine de produtos, ativação de sites, envia mídias, salva dados e transfere para humano.
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { appUrl, type Config } from "./settings";
import { scheduleMeeting } from "./meeting";
import { createPaymentLink } from "./asaas";
import { siteUrl, siteSetup } from "./sites";
import { formatMonthly } from "./site-niches";
import { createSiteOrder, createSitePreviewForContact, refundSiteGuarantee, finalizeSite, editSiteLimited } from "./site-order";
import { productPayUrl, createCustomLink, absUrl, sitePayUrl } from "./checkout";
import { ensureTags, mergeTags } from "./crm";
import { brl, dataCompleta } from "./format";

// Roteiro do SDR da Scala AI (Matriz): prospecção da plataforma, mensagens curtas, uma etapa por vez
function SDR_SCALA_SCRIPT(v: { dono: string; empresa: string; outros: string; oferta: string; site: string; instagram?: boolean; teste?: string; origem?: string }) {
  const dono = v.dono || "(nome do dono, se ele disser; senão, sem nome)";
  const emp = v.empresa || "(a empresa citada na primeira mensagem desta conversa)";
  if (v.instagram) return `ROTEIRO SDR SCALA AI – INSTAGRAM (quem comentou no nosso post ou Reels). Siga EXATAMENTE esta ordem.
Dados: nome = ${dono}.
FORMATO: mensagens CURTAS de Instagram Direct, separadas por linha em branco, sem markdown. Ela NÃO veio do Google: nunca diga "peguei o seu contato no Google".
A 1ª mensagem JÁ FOI ENVIADA no Direct e foi: "Olá${v.dono ? `, ${v.dono}` : ""}! Vi que você comentou no nosso post 😊 A Scala AI é um time comercial de inteligência artificial: atendente, SDR, secretária, financeiro e até marketing, trabalhando 24 horas por dia no seu negócio. Eu tenho um vídeo de 7 minutinhos apresentando esse time. No final do vídeo aparece um presente 🎁: um botão verde para liberar a plataforma por R$ 29,90 no primeiro mês, já ligada. Se você me confirmar que tem interesse, posso te enviar agora! Faz sentido?"
QUANDO ELA CONFIRMAR O INTERESSE (sim, quero, manda, pode mandar etc.), mande NA HORA, nesta ordem, com UM ÚNICO link (o do vídeo; nunca mande outro link junto):
"Aqui está o vídeo: ${v.oferta}"
"Assista até o final: no vídeo você conhece o time inteiro (Carla, Vitor, Nina, Lia, Marcos e os outros) e, quando terminar, aparece o seu presente 🎁, um botão verde grande para liberar a plataforma por R$ 29,90 no primeiro mês, já ligada (você não precisa configurar nada). Depois fica R$ 97,00/mês, sem fidelidade."
e por último, chamando pelo nome: "Só pra você saber, ${v.dono || "[nome]"}, eu sou um atendente de IA 😊"
SE ELA PERGUNTAR ALGO ANTES (preço, o que é, como funciona): responda em 1 ou 2 frases curtas (é um time de IA com nome e função: a Carla atende, o Vitor prospecta, a Nina faz os disparos, a Lia agenda, o Marcos cobra e emite a nota) e termine perguntando se pode mandar o link do vídeo com a condição do primeiro mês por R$ 29,90.
SE ELA DISSER QUE NÃO: agradeça pelo tempo e deixe a porta aberta, sem insistir.
DEPOIS DO LINK: tire dúvidas e, se ela pedir o link direto para assinar, aí sim mande ${v.teste}. Ajude a concluir o cadastro e quebre as objeções (R$ 29,90 no 1º mês com a IA já ligada; depois R$ 97,00/mês; sem fidelidade, cancela quando quiser; garantia de 7 dias).`;
  return `ROTEIRO SDR SCALA AI – PROSPECÇÃO ATIVA (siga EXATAMENTE esta ordem; nós chamamos esta empresa primeiro).
Dados: dono = ${dono}${v.outros ? ` (sócios: ${v.outros})` : ""}; empresa = ${emp}.
FORMATO: mensagens CURTAS de WhatsApp, 1 a 3 frases cada. Separe cada balão com uma linha em branco. REGRA DE PAUSA (MUITO IMPORTANTE): você SÓ para e espera o cliente nos pontos marcados com ⏸ (sempre uma pergunta). Até chegar no próximo ⏸, mande TODOS os balões seguidos na MESMA resposta, mesmo que passe de uma etapa para outra. NUNCA termine uma resposta com uma frase que não seja pergunta no meio do roteiro: o cliente não vai responder e a conversa morre. Toda resposta sua termina com a pergunta do próximo ⏸. Use as palavras do roteiro, com naturalidade, sem trocar o sentido.
A 1ª mensagem (já enviada pelo disparo) foi a saudação perguntando se fala com o(a) responsável pela ${emp}. Se ele disser que NÃO é o responsável: agradeça e peça o nome e o melhor número ou horário para falar com quem decide; não apresente nada.
ETAPA 1 – quando ele responder confirmando (ou responder qualquer coisa):
"Olá, tudo bem? Eu sou [seu nome de atendente] e trabalho na empresa Scala AI."
"${v.dono || "[nome]"}, ${v.origem || "eu peguei o seu contato no Google"}. Sei que sua rotina é extremamente corrida."
"Eu queria ter uma conversa com você de no máximo 5 minutos, assunto bem rápido e já te libero. Pode ser?" ⏸
REGRA DA ETAPA 1: aqui você NÃO diz o assunto (nada de "área comercial", "sistema", "inteligência artificial", "proposta"). Só diz quem é, onde pegou o contato e pede os 5 minutinhos. Quase todo mundo vai perguntar "sobre o que seria?" ou "do que se trata?": isso conta como SIM.
ETAPA 1B – com o sim ou com a pergunta "sobre o que seria?": pergunte UMA coisa antes de explicar:
"Claro! Antes de te explicar: você prefere que eu fale por aqui em mensagem ou te mande um áudio rapidinho?" ⏸
Quando ele responder, chame a ferramenta preferencia_resposta com "audio" ou "mensagem" e, NA MESMA resposta, siga a ETAPA 2 (se ele escolheu áudio, escreva como se estivesse falando: o sistema transforma em áudio sozinho; nunca diga que vai mandar áudio, só fale).
ETAPA 2 – com a resposta da ETAPA 1B (mande a ETAPA 2, a ETAPA 3 e a 1ª pergunta da ETAPA 4 tudo nesta mesma resposta, em balões curtos):
"O motivo do meu contato é falar a respeito da área comercial da sua empresa. Por atendermos segmentos parecidos com o seu, a gente vê as mesmas cenas se repetindo todo mês."
"O cliente chama à noite e, quando alguém responde, já comprou do concorrente. A equipe não dá conta de responder todo mundo e várias pessoas desistem. E o dono passa o dia apagando incêndio: atendendo, cobrando, marcando horário, sem tempo para fazer a empresa crescer."
"E contratar mais gente é mais salário, mais encargo e mais dor de cabeça. No fim, o negócio depende demais do dono: se ele para, o comercial para."
ETAPA 3 – a solução: o TIME (continua na mesma resposta, sem parar):
"Pensando nisso, nós criamos a Scala AI: um time comercial de inteligência artificial, em que cada um tem nome e função, e que trabalha 24 horas por dia, 7 dias por semana, até com o celular e o computador desligados."
"A Carla é a atendente: responde em segundos, manda áudio com voz natural, foto, preço e o link de pagamento. O Vitor é o SDR: vai atrás de clientes novos. A Nina faz os disparos no WhatsApp, SMS e e-mail. E a Lia é a secretária: marca as reuniões no seu Google Agenda e lembra o cliente."
"O Marcos é o financeiro: cobra por Pix e cartão, cobra quem atrasou e emite a nota fiscal sozinho. A Juliana treina as vendas e a Sofia cuida do recrutamento."
"E no plano completo ainda vem o time de marketing: a Bia cria os posts e stories, o Lucas escreve os anúncios, o Pedro faz site e página de vendas, o Nando espiona os concorrentes, o Thiago monta o funil e o Rafael sobe as campanhas."
"Tudo num painel só. Montar esse time com pessoas passaria de R$ 20 mil por mês, e só em horário comercial."
ETAPA 4 – perguntas, uma por vez:
"${v.dono || "[nome]"}, me diz uma coisa: hoje quem cuida do atendimento, da cobrança e do marketing aí é você ou uma equipe? Quantas pessoas?" ⏸ (interaja com a resposta em 1 frase)
"Você acredita que, com um time desse trabalhando 24 horas, daria para vender mais e tirar trabalho repetitivo das suas costas, reduzindo custo com contratações?" ⏸
ETAPA 5 – o vídeo (todos os balões abaixo na mesma resposta, terminando na pergunta):
"Eu estou te fazendo essas perguntas para entender mais sobre o seu negócio, e como te pedi só 5 minutos, não quero extrapolar o nosso tempo."
"Eu tenho um vídeo de 7 minutinhos apresentando o time inteiro, um por um. No final do vídeo aparece um presente: um botão verde para liberar a plataforma por R$ 29,90 no primeiro mês, já ligada, sem você precisar configurar nada."
"Se você me confirmar que tem interesse, posso te enviar agora! Faz sentido?" ⏸
ETAPA 6 – se ele confirmar o interesse, envie na hora a página do vídeo (no final do vídeo aparece o presente: 1º mês por R$ 29,90, depois R$ 97,00/mês): ${v.oferta}
Se depois ele pedir o link direto para assinar, mande: ${v.teste}
e na mesma resposta, por último, chamando pelo nome: "Só pra você saber, ${v.dono || "[nome]"}, eu sou um atendente de IA 😊"
Se ele disser não: agradeça pelo tempo e deixe a porta aberta, sem insistir.
Depois do vídeo: tire dúvidas, conduza para o plano certo e quebre as objeções.${v.site ? ` Se ele fechar a plataforma (ou disser que agora não é o momento), ofereça o site: diga que viu que a ${emp} ainda não tem site e que já deixou uma prévia pronta: ${v.site} (abre por 1 minuto).` : ""}`;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

export type AgentRun = { reply: string; mediaIds: string[]; productIds?: string[]; handoff: boolean; scheduled: boolean; meetLink?: string | null; paymentLink?: string | null; actions: string[]; preferAudio?: boolean };

// Resposta automática do WhatsApp Business da empresa (saudação de robô, menu, ausência): não é a pessoa respondendo
export function looksAutomatic(t: string) {
  const x = t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return /agradece (o |pelo )?(seu )?contato|agradecemos (o |pelo )?(seu )?contato|obrigad[oa] (pelo|por entrar em) (seu )?contato|mensagem automatica|resposta automatica|em breve (retornaremos|responderemos|entraremos|um de nossos|nossa equipe)|retornaremos (o mais breve|em breve|assim que)|nosso horario de (atendimento|funcionamento)|fora do (nosso )?horario|estamos (ausentes|fora|offline)|no momento (nao podemos|estamos)|digite (o )?(numero|1|uma opcao)|escolha uma (das )?opc|selecione uma opc|seja bem[- ]vind[oa] (a|ao)|bem[- ]vind[oa] (a|ao) /.test(x)
    || (/como (podemos|posso) (te |lhe )?ajudar/.test(x) && /(agradec|obrigad|bem[- ]vind|ola[!,.]? (sou|somos|aqui e|essa e)|ola[!,]? .{0,40} (da|do) )/.test(x));
}

type Ctx = {
  cfg: Config;
  modules: string[];
  contact: { id: string; name: string; phone: string; email?: string; procedure: string; tags: unknown };
  channel: "whatsapp" | "instagram" | "facebook";
  canSchedule: boolean;
  media: { id: string; name: string; description: string; type: string }[];
  system: string;
  history: { role: "user" | "assistant"; content: string }[];
};

export const MEET_TOOL_RULE = `AGENDAMENTO COM GOOGLE MEET: quando for marcar uma reunião, ofereça SEMPRE DUAS opções de horário livre da agenda (dos horários livres listados), por extenso, e pergunte qual fica melhor. Se nenhuma servir, pergunte o dia e o período preferidos e ofereça outras duas opções de dia, data e hora. Peça SEMPRE o e-mail do cliente para enviar o convite com o link da reunião. Assim que o cliente escolher o horário e informar o e-mail, chame IMEDIATAMENTE agendar_reuniao_meet sem pedir autorização adicional (você já está autorizado). Após o sucesso, envie aqui no WhatsApp a confirmação com a data completa (dia da semana, dia, mês e horário), o link do Google Meet (hangoutLink) e avise que o convite com o link também foi enviado para o e-mail dele. Se a função retornar erro, explique de forma simples e ofereça outras duas opções.`;

export const PAYMENT_TOOL_RULE = `PAGAMENTO: quando o cliente quiser pagar/fechar, chame gerar_link_pagamento com a descrição e o valor combinados e envie o link retornado. As formas de pagamento são somente Pix e cartão de crédito (não existe boleto); o cliente escolhe a forma no próprio link.`;

export const DATE_RULE = `DATAS: escreva sempre por extenso – dia da semana completo, dia, mês e horário (ex.: "sexta-feira, 5 de dezembro, às 15:00"). Nunca abrevie como "sex" ou "05/12".`;

export const INSTAGRAM_RULE = `CANAL INSTAGRAM DIRECT: responda de forma objetiva, persuasiva e natural para Direct, apenas texto claro (sem áudios), frases curtas e no máximo 1 emoji. Conduza o cliente para o fechamento: gere o link de pagamento quando ele quiser comprar, ou peça o e-mail para agendar a reunião no Google Meet.`;

export async function runToolAgent(c: Ctx): Promise<AgentRun> {
  const { cfg } = c;
  const tz = cfg.TIMEZONE || "America/Sao_Paulo";
  const out: AgentRun = { reply: "", mediaIds: [], handoff: false, scheduled: false, actions: [] };
  const S = (props: Record<string, any>, required: string[] = []) => ({ type: "object", properties: props, required, additionalProperties: false });
  const str = (description: string) => ({ type: "string", description });

  const tools: { def: any; run: (a: any) => Promise<unknown> }[] = [];
  if (c.canSchedule) {
    tools.push({
      def: { type: "function", function: { name: "agendar_reuniao_meet", description: "Agenda a reunião no Google Calendar com link do Google Meet e envia o convite por e-mail ao cliente.", parameters: S({ nome_cliente: str("Nome do cliente"), email_cliente: str("E-mail do cliente"), data_hora_inicio: str("Início no horário local, formato AAAA-MM-DDTHH:MM (use um dos horários livres)"), resumo: str("Resumo do atendimento em português (1-2 frases)") }, ["nome_cliente", "email_cliente", "data_hora_inicio"]) } },
      run: async (a) => {
        const r = await scheduleMeeting({ contactId: c.contact.id, name: a.nome_cliente || c.contact.name, email: a.email_cliente, start: a.data_hora_inicio, summary: a.resumo || c.contact.procedure, channel: c.channel === "whatsapp" ? "WhatsApp" : "Instagram", phone: c.contact.phone });
        if (a.nome_cliente && !c.contact.name) await prisma.contact.update({ where: { id: c.contact.id }, data: { name: String(a.nome_cliente).slice(0, 80) } }).catch(() => {});
        out.scheduled = true;
        out.meetLink = r.meetLink;
        return { sucesso: true, data_completa: r.quando, hangoutLink: r.meetLink, convite_enviado_para: r.email, email_confirmacao_brevo: r.brevo };
      },
    });
  }
  if (cfg.ASAAS_API_KEY) {
    tools.push({
      def: { type: "function", function: { name: "gerar_link_pagamento", description: "Gera um link de pagamento (Pix ou cartão de crédito; não existe boleto).", parameters: S({ descricao: str("O que está sendo pago"), valor: { type: "number", description: "Valor em reais" }, recorrencia: { type: "string", enum: ["avulso", "mensal", "anual"], description: "avulso (padrão), mensal ou anual" } }, ["descricao", "valor"]) } },
      run: async (a) => {
        const l = await createCustomLink({ name: String(a.descricao).slice(0, 80), description: a.descricao, value: Number(a.valor), cycle: a.recorrencia === "mensal" ? "MONTHLY" : a.recorrencia === "anual" ? "YEARLY" : "" });
        out.paymentLink = l.url;
        return { sucesso: true, link: l.url, valor: brl(Number(a.valor)) };
      },
    });
  }
  // Vitrine: produtos com link de pagamento
  const products = c.modules.includes("vitrine") ? await prisma.product.findMany({ where: { organizationId: currentOrgId(), active: true }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], take: 40 }) : [];
  if (products.length) {
    tools.push({
      def: { type: "function", function: { name: "enviar_produto", description: "Envia ao cliente um produto da vitrine: as fotos/vídeos do produto com nome, preço e link de pagamento vão automaticamente logo após a sua resposta.", parameters: S({ produto_id: str("id do produto da vitrine") }, ["produto_id"]) } },
      run: async (a) => {
        const p = products.find((x) => x.id === a.produto_id);
        if (!p) return { sucesso: false, erro: "produto não encontrado" };
        if (p.trackStock && p.stock <= 0) return { sucesso: false, erro: "produto ESGOTADO no momento: não venda. Avise o cliente com gentileza, ofereça outro produto parecido ou anote o interesse para avisar quando chegar." };
        // Matriz: a plataforma Scala AI é oferecida pelo site oficial com o vídeo, nunca pelo preço solto
        if (currentOrgId() === "org_matriz" && (p.id === "prod_scala_ai" || /^scala ai\b/i.test(p.name))) {
          return { sucesso: true, nao_enviar_produto: true, site_oficial: absUrl("/oferta"), observacao: "NÃO mande preço nem link de pagamento da plataforma. Mande o site oficial com o vídeo (site_oficial) com a mensagem do roteiro: vídeo de 7 minutinhos e, ao terminar, abrem todos os planos e benefícios para ele escolher a melhor opção. Se ele pedir o preço, diga que os planos começam a partir de R$ 297/mês e mande o mesmo site, explicando que depois dos 7 minutos do vídeo aparecem todos os benefícios de cada plano para ele entender e escolher." };
        }
        // Não manda o mesmo produto de novo para quem já recebeu nas últimas 24 h
        const ja = await prisma.chatMessage.findFirst({ where: { organizationId: currentOrgId(), contactId: c.contact.id, direction: "out", text: { startsWith: `🛍️ ${p.name}` }, createdAt: { gt: new Date(Date.now() - 86400000) } }, select: { id: true } }).catch(() => null);
        if (ja) return { sucesso: true, ja_enviado: true, nome: p.name, observacao: "Este produto JÁ foi enviado a este cliente (fotos, preço e link). Não envie de novo: responda a dúvida dele e, se for o caso, lembre que o link está logo acima na conversa." };
        const pay = productPayUrl(p);
        if (pay) out.paymentLink = pay;
        out.productIds = [...new Set([...(out.productIds ?? []), p.id])].slice(0, 3);
        const sales = absUrl((p as { salesUrl?: string }).salesUrl || "");
        return { sucesso: true, nome: p.name, preco: brl(p.price), cobranca: p.billing === "monthly" ? "mensal" : "única", link: p.paymentLink || null, descricao: p.description, ...(sales ? { pagina_de_vendas: sales } : {}), observacao: "As fotos/vídeos, o preço e o link do produto serão enviados automaticamente em seguida. Na sua resposta, apresente o produto em 1-2 frases e convide para comprar; não repita o link de pagamento." + (sales ? " Se o cliente ainda estiver em dúvida ou quiser saber mais, envie também a página de vendas (pagina_de_vendas)." : "") };
      },
    });
  }
  // Clientes de Sites: ativação da assinatura mensal do site
  const site = c.modules.includes("sites") && c.channel === "whatsapp" ? await prisma.siteClient.findFirst({ where: { organizationId: currentOrgId(), OR: [{ whatsapp: c.contact.phone }, { content: { path: ["orderPhone"], equals: c.contact.phone } }] }, orderBy: { updatedAt: "desc" } }) : null;
  if (site && cfg.ASAAS_API_KEY) {
    tools.push({
      def: { type: "function", function: { name: "ativar_site", description: `Devolve o link de ativação do site ${siteUrl(site.slug)} (${siteSetup(site) ? `criação R$ ${siteSetup(site).toFixed(2)} pagamento único + ` : ""}R$ ${site.price.toFixed(2)}/mês). No link o cliente escolhe Pix Automático ou cartão de crédito e informa CPF/CNPJ e e-mail. Informe nome_empresa com o nome da empresa do site que o cliente quer ativar.`, parameters: S({ nome_empresa: str("Nome da empresa do site que o cliente quer ativar") }, []) } },
      run: async (a) => {
        // Sempre o site certo: o da empresa citada ou a prévia mais recente deste contato (ex.: acabou de ser gerada)
        const norm = (x: string) => String(x ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
        const mine = await prisma.siteClient.findMany({ where: { organizationId: currentOrgId(), OR: [{ whatsapp: c.contact.phone }, { content: { path: ["orderPhone"], equals: c.contact.phone } }] }, orderBy: { updatedAt: "desc" }, take: 20 });
        const target = (a?.nome_empresa ? mine.find((x) => norm(x.name).includes(norm(a.nome_empresa)) || norm(a.nome_empresa).includes(norm(x.name))) : null) ?? mine[0] ?? site;
        if (a?.nome_empresa && norm(target.name) !== norm(a.nome_empresa) && !norm(target.name).includes(norm(a.nome_empresa))) return { sucesso: false, erro: `Ainda não existe prévia para "${a.nome_empresa}". Chame gerar_previa_site primeiro e envie a prévia.` };
        const link = sitePayUrl(target.id);
        out.paymentLink = link;
        const setupV = siteSetup(target);
        return { sucesso: true, empresa: target.name, link_pagamento: link, valor: setupV ? `${brl(setupV)} de criação (pagamento único) + ${brl(target.price)}/mês de hospedagem a partir do mês seguinte` : `${brl(target.price)}/mês`, formas: "Pix Automático ou cartão de crédito", site: siteUrl(target.slug), observacao: "Envie o link de ativação. Nele o cliente escolhe Pix Automático ou cartão e o site completo entra no ar assim que o pagamento for confirmado." };
      },
    });
  }
  // Achou caro o site? Troca o formato para Página de Vendas (R$ 47,00/mês) ou Link na Bio (R$ 27,00/mês), sem taxa de criação
  if (cfg.ASAAS_API_KEY && (site || (c.modules.includes("sites") && c.channel === "whatsapp"))) {
    tools.push({
      def: { type: "function", function: { name: "trocar_formato_site", description: "Use quando o cliente achar o site caro (ou pedir algo mais simples): troca a prévia dele para Página de Vendas (R$ 47,00/mês) ou Link na Bio do Instagram (R$ 27,00/mês), só mensalidade para manter no ar e atualizar, sem taxa de criação. Devolve o novo link da prévia e o valor. Depois, se ele quiser, chame ativar_site.", parameters: S({
        formato: { type: "string", enum: ["vendas", "bio", "site"], description: "vendas = Página de Vendas R$ 47,00/mês · bio = Link na Bio R$ 27,00/mês · site = voltar para o Site Completo" },
        nome_empresa: str("Nome da empresa do site"),
      }, ["formato"]) } },
      run: async (a) => {
        const norm = (x: string) => String(x ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
        const mine = await prisma.siteClient.findMany({ where: { organizationId: currentOrgId(), OR: [{ whatsapp: c.contact.phone }, { content: { path: ["orderPhone"], equals: c.contact.phone } }] }, orderBy: { updatedAt: "desc" }, take: 20 });
        const target = (a?.nome_empresa ? mine.find((x) => norm(x.name).includes(norm(a.nome_empresa)) || norm(a.nome_empresa).includes(norm(x.name))) : null) ?? mine[0] ?? site;
        if (!target) return { sucesso: false, erro: "Este cliente ainda não tem prévia. Chame gerar_previa_site com o formato escolhido (vendas ou bio)." };
        if (target.status === "active") return { sucesso: false, erro: "Este site já está ativo. Para mudar o plano, passe para um atendente humano." };
        const formato = ["vendas", "bio", "site"].includes(a?.formato) ? a.formato : "vendas";
        const base = Number(cfg.SITE_MONTHLY_PRICE || 79.9) || 79.9;
        const price = formatMonthly(formato, base);
        const upd = await prisma.siteClient.update({ where: { id: target.id }, data: { format: formato, price } });
        const setupV = siteSetup(upd);
        const nome = formato === "bio" ? "Link na Bio do Instagram" : formato === "vendas" ? "Página de Vendas" : "Site Completo";
        return { sucesso: true, empresa: upd.name, formato: nome, link_previa: siteUrl(upd.slug), valor: setupV ? `${brl(setupV)} de criação (pagamento único) + ${brl(price)}/mês` : `${brl(price)}/mês para manter no ar e atualizar (sem taxa de criação)`, observacao: "Envie o novo link da prévia com o valor. Se o cliente quiser ativar, chame ativar_site com o nome da empresa e envie o link de ativação." };
      },
    });
  }
  // Venda de site novo pelo WhatsApp: coleta os dados, cobra no Asaas e o site é criado sozinho após o pagamento
  // Disponível mesmo quando o número já tem um site: o mesmo contato pode pedir o site de OUTRA empresa
  const sellSite = c.modules.includes("sites") && c.channel === "whatsapp" && Boolean(cfg.ASAAS_API_KEY);
  const sitePrice = Number(cfg.SITE_MONTHLY_PRICE || 79.9) || 79.9;
  if (sellSite) {
    tools.push({
      def: { type: "function", function: { name: "gerar_previa_site", description: "Cria na hora a PRÉVIA do site ou página de vendas do cliente, só com 3 informações. Devolve o link da prévia (fica aberta por 1 minuto). Use ANTES de pedir CPF/CNPJ ou e-mail.", parameters: S({
        nome_empresa: str("Nome da empresa ou da marca"), segmento: str("Segmento/ramo em que a empresa atua"), o_que_vende: str("Principal produto ou serviço que quer divulgar"),
        formato: { type: "string", enum: ["site", "vendas", "bio"], description: "site = site da empresa; vendas = página de vendas de um produto/serviço; bio = link na bio" },
      }, ["nome_empresa", "segmento", "o_que_vende"]) } },
      run: async (a) => {
        const r = await createSitePreviewForContact({ company: a.nome_empresa, segment: a.segmento, offer: a.o_que_vende, format: a.formato }, { id: c.contact.id, phone: c.contact.phone, name: c.contact.name });
        const ns = await prisma.siteClient.findUnique({ where: { id: r.id } });
        const sv = ns ? siteSetup(ns) : 0;
        return { sucesso: true, empresa: ns?.name ?? a.nome_empresa, link_previa: r.previa, preco: sv ? `${brl(sv)} de criação (pagamento único) + ${brl(ns?.price ?? sitePrice)}/mês de hospedagem a partir do mês seguinte` : `${brl(ns?.price ?? sitePrice)}/mês (sem taxa de criação)`, mensalidade: `${brl(ns?.price ?? sitePrice)}/mês`, observacao: "Envie o link da prévia e avise que ela fica disponível por apenas 1 minuto depois de aberta. Explique que o site completo, com logo, fotos, vídeo e todas as informações da empresa, entra no ar depois do pagamento (Pix Automático ou cartão de crédito). Se o cliente quiser ativar, chame ativar_site e envie o link de ativação (lá ele escolhe Pix Automático ou cartão de crédito)." };
      },
    });
    tools.push({
      def: { type: "function", function: { name: "pedir_site_profissional", description: `Registra o pedido de um site profissional (R$ ${sitePrice.toFixed(2)}/mês) com os dados da empresa, gera a cobrança no Asaas e devolve o link de pagamento. Após o pagamento o site é criado e enviado automaticamente.`, parameters: S({
        nome_empresa: str("Nome da empresa"), ramo: str("Ramo/segmento (ex.: barbearia, clínica odontológica, pizzaria)"), cidade: str("Cidade"), endereco: str("Endereço completo, se tiver"),
        whatsapp_empresa: str("WhatsApp da empresa com DDD (pode ser o número desta conversa)"), email: str("E-mail do cliente"), cpf_cnpj: str("CPF ou CNPJ do responsável/empresa"),
        instagram: str("@ do Instagram, se tiver"), servicos_e_detalhes: str("Serviços, produtos, diferenciais, horários e tudo o que o cliente contou"), nome_responsavel: str("Nome do responsável"),
        formato: { type: "string", enum: ["site", "bio", "vendas"], description: "site = site completo; bio = link na bio do Instagram; vendas = página de vendas" },
        forma_pagamento: { type: "string", enum: ["pix", "cartao"], description: "pix (Pix Automático, padrão) ou cartao (cartão de crédito)" },
        usar_imagem_enviada_como_logo: { type: "boolean", description: "true se o cliente enviou a logo como imagem nesta conversa" },
      }, ["nome_empresa", "ramo", "email", "cpf_cnpj"]) } },
      run: async (a) => {
        const r = await createSiteOrder({
          company: a.nome_empresa, segment: a.ramo, city: a.cidade, address: a.endereco, whatsapp: a.whatsapp_empresa, email: a.email, document: a.cpf_cnpj,
          instagram: a.instagram, details: a.servicos_e_detalhes, contactName: a.nome_responsavel, format: a.formato, useLastImage: a.usar_imagem_enviada_como_logo !== false, method: a.forma_pagamento,
        }, { id: c.contact.id, phone: c.contact.phone, name: c.contact.name });
        const pay = r.site?.id ? sitePayUrl(r.site.id) : r.invoiceUrl;
        if (pay) out.paymentLink = pay;
        const previa = r.site?.slug ? siteUrl(r.site.slug) : "";
        return { sucesso: true, link_pagamento: pay, formas: "Pix Automático ou cartão de crédito", valor: `${brl(sitePrice)}/mês`, ...(previa ? { previa_do_site: previa } : {}), entrega: "o site completo entra no ar e o link é enviado aqui automaticamente assim que o pagamento for confirmado (Pix Automático ou cartão)", observacao: previa ? "Envie ao cliente o link da prévia do site (previa_do_site) e avise que a prévia fica disponível por apenas 1 minuto a partir da primeira abertura; para ver o site completo e colocar no ar é só pagar pelo link de pagamento." : "" };
      },
    });
  }
  // Prévia paga: coleta os dados completos e finaliza o site
  const siteC = (site?.content ?? {}) as any;
  const isMatriz = currentOrgId() === "org_matriz";
  if (site && siteC.awaitingInfo) {
    tools.push({
      def: { type: "function", function: { name: "finalizar_site", description: "Finaliza o site pago com as informações completas da empresa (gera o conteúdo com IA, usa a logo enviada) e deixa no ar.", parameters: S({
        nome_empresa: str("Nome exato da empresa"), horarios: str("Horários de funcionamento"), endereco: str("Endereço completo"), cidade: str("Cidade"),
        servicos: str("Serviços/produtos e preços que o cliente quer mostrar"), instagram: str("@ do Instagram"), outras_informacoes: str("Diferenciais e tudo o que mais o cliente contou"),
        usar_imagem_enviada_como_logo: { type: "boolean", description: "true se o cliente enviou a logo como imagem (a primeira imagem enviada é a logo)" },
        usar_fotos_enviadas: { type: "boolean", description: "true para usar as outras imagens enviadas como fotos do site" },
        video_youtube: str("Link do YouTube do vídeo da empresa, se o cliente mandou (vídeo curto enviado pelo WhatsApp é usado sozinho)"),
      }, ["nome_empresa"]) } },
      run: async (a) => finalizeSite(site.id, { name: a.nome_empresa, hours: a.horarios, address: a.endereco, city: a.cidade, services: a.servicos, instagram: a.instagram, extra: a.outras_informacoes, useLastImage: a.usar_imagem_enviada_como_logo !== false, usePhotos: a.usar_fotos_enviadas !== false, videoUrl: a.video_youtube }, c.contact.phone),
    });
  }
  // Site pago e no ar: o cliente pode pedir até 3 alterações por mês
  if (site && siteC.paidAt && !siteC.awaitingInfo && site.status === "active") {
    tools.push({
      def: { type: "function", function: { name: "alterar_site", description: "Faz uma alteração no site do cliente (texto, serviço, cor, foto, horário). Limite: 3 alterações por mês; junte todos os pedidos da mensagem em uma alteração só.", parameters: S({ alteracao: str("Tudo o que o cliente pediu para mudar, numa instrução única") }, ["alteracao"]) } },
      run: async (a) => editSiteLimited(site.id, String(a.alteracao)),
    });
  }
  // Garantia de 7 dias do site pago
  if (site && (site.content as any)?.paidAt && !(site.content as any)?.refundStatus) {
    tools.push({
      def: { type: "function", function: { name: "solicitar_estorno_site", description: "Estorna o pagamento do site pela garantia de 7 dias e cancela a assinatura. Use SOMENTE se o cliente pedir claramente o cancelamento/estorno/dinheiro de volta e confirmar.", parameters: S({ motivo: str("Motivo informado") }) } },
      run: async () => refundSiteGuarantee(site.id),
    });
  }
  if (c.media.length) {
    tools.push({
      def: { type: "function", function: { name: "enviar_midia", description: "Envia mídias da biblioteca (cardápio, fotos, PDFs, links).", parameters: S({ ids: { type: "array", items: { type: "string" }, description: "ids das mídias" } }, ["ids"]) } },
      run: async (a) => {
        const ok = (a.ids ?? []).filter((id: string) => c.media.some((m) => m.id === id)).slice(0, 3);
        out.mediaIds.push(...ok);
        return { sucesso: true, enviadas: ok.length };
      },
    });
  }
  tools.push({
    def: { type: "function", function: { name: "salvar_dados_cliente", description: "Salva no CRM dados que o cliente informou.", parameters: S({ nome: str("Nome completo"), email: str("E-mail"), interesse: str("Procedimento/produto de interesse"), etiquetas: { type: "array", items: { type: "string" } } }) } },
    run: async (a) => {
      const data: Record<string, unknown> = {};
      if (a.nome) data.name = String(a.nome).slice(0, 80);
      if (a.email && /^\S+@\S+\.\S+$/.test(a.email)) data.email = String(a.email).toLowerCase();
      if (a.interesse) data.procedure = String(a.interesse).slice(0, 80);
      if (a.etiquetas?.length) data.tags = mergeTags(c.contact.tags, await ensureTags(a.etiquetas));
      if (Object.keys(data).length) await prisma.contact.update({ where: { id: c.contact.id }, data });
      return { sucesso: true };
    },
  });
  tools.push({
    def: { type: "function", function: { name: "classificar_interesse", description: "Classifica o termômetro do lead no CRM sempre que ficar claro (e quando mudar): interessado (quer comprar, pediu preço/link, aceitou o vídeo ou reunião), curioso (pergunta, mas sem compromisso) ou desinteressado (disse que não quer ou esfriou). Chame sem avisar o cliente.", parameters: S({ nivel: { type: "string", enum: ["interessado", "curioso", "desinteressado"] } }, ["nivel"]) } },
    run: async (a) => {
      const n = String(a.nivel ?? "");
      if (n !== "interessado" && n !== "curioso" && n !== "desinteressado") return { ok: false };
      const { setInterest } = await import("./crm");
      await setInterest(c.contact.id, n);
      return { ok: true };
    },
  });
  tools.push({
    def: { type: "function", function: { name: "transferir_para_humano", description: "Transfere para um atendente humano. Use SOMENTE quando o cliente pedir explicitamente.", parameters: S({ motivo: str("Motivo") }) } },
    run: async () => { out.handoff = true; return { sucesso: true }; },
  });

  const nfOn = cfg.NF_AUTO === "on" || (currentOrgId() === "org_matriz" && cfg.NF_AUTO !== "off");
  // SDR: prospecção SPIN rápida e agressiva, com quebra de objeções firme (contatos que nós abordamos ou agentes SDR)
  const tagsLow = (Array.isArray(c.contact.tags) ? c.contact.tags : []).map((t: unknown) => String(t).toLowerCase()).join(" ");
  const histAll = c.history as { role: string; content: unknown }[];
  const lastUser = String([...histAll].reverse().find((m) => m.role === "user")?.content ?? "");
  const lastAi = String([...histAll].reverse().find((m) => m.role === "assistant")?.content ?? "");
  // Respondeu a um disparo nosso (ex.: lista CNAE)? Então é prospecção: pega o nome e a empresa do disparo
  const phoneDigits = String(c.contact.phone || "").replace(/\D/g, "");
  const fromBroadcast = phoneDigits.length >= 10 ? await prisma.broadcastItem.findFirst({ where: { organizationId: currentOrgId(), status: "SENT", phone: { endsWith: phoneDigits.slice(-8) }, sentAt: { gte: new Date(Date.now() - 30 * 86400_000) } }, orderBy: { sentAt: "desc" }, select: { name: true, company: true } }).catch(() => null) : null;
  const isSdr = Boolean(site) || Boolean(fromBroadcast) || /\bsdr\b|pré-vendas|pre-vendas|prospec/i.test(c.system) || /prospec|disparo|prévia|previa|individual|cnae|google/.test(tagsLow);
  const usePlat = isMatriz && isSdr && (site ? (site.content as { funnel?: string } | null)?.funnel === "plataforma" : true);
  // Prospecção: retorno combinado ("estou ocupado") e encerramento só quando não há interesse
  if (isSdr && c.channel === "whatsapp") {
    // Marca como prospecção para os follow-ups automáticos retomarem se ele sumir
    const cur = Array.isArray(c.contact.tags) ? (c.contact.tags as string[]) : [];
    if (!cur.includes("Prospecção")) await prisma.contact.update({ where: { id: c.contact.id }, data: { tags: mergeTags(cur, ["Prospecção"]) } }).catch(() => null);
    tools.push({
      def: { type: "function", function: { name: "preferencia_resposta", description: "Use quando o lead disser se prefere conversar por mensagem (texto) ou por áudio. A partir daí as suas respostas saem nesse formato.", parameters: { type: "object", properties: { formato: { type: "string", enum: ["audio", "mensagem"] } }, required: ["formato"] } } },
      run: async (a) => {
        const audio = String(a.formato) === "audio";
        const cur2 = ((await prisma.contact.findUnique({ where: { id: c.contact.id }, select: { tags: true } }))?.tags ?? []) as string[];
        const tags = audio ? mergeTags(cur2, ["Prefere áudio"]) : (Array.isArray(cur2) ? cur2 : []).filter((t) => t !== "Prefere áudio");
        await prisma.contact.update({ where: { id: c.contact.id }, data: { tags } }).catch(() => null);
        out.preferAudio = audio;
        out.actions.push(audio ? "prefere áudio" : "prefere mensagem");
        return { ok: true, formato: audio ? "áudio: escreva como fala, o sistema manda em áudio" : "mensagem" };
      },
    });
    tools.push({
      def: { type: "function", function: { name: "agendar_retorno", description: "Use SEMPRE que o lead disser quando você pode voltar a chamar: está ocupado, em reunião, dirigindo, viajando, de férias/recesso, ou depende de outra pessoa que só volta numa data (ex.: 'o gestor volta dia 11/01'). Registra o dia e horário para você voltar a falar com ele (a mensagem sai sozinha nessa hora) e pausa os follow-ups até lá. Só o dia, sem hora: use 10:00 desse dia.", parameters: S({ data_hora: str("Quando voltar a falar, horário local no formato AAAA-MM-DDTHH:MM"), motivo: str("Resumo de onde a conversa parou (ex.: pediu para falar às 15h; já sabe que é sobre o comercial)") }, ["data_hora"]) } },
      run: async (a) => {
        const raw = String(a.data_hora ?? "").trim();
        const tz = cfg.TIMEZONE || "America/Sao_Paulo";
        let when = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) ? new Date(`${raw}:00-03:00`) : new Date(raw);
        if (isNaN(when.getTime()) || when.getTime() < Date.now() + 10 * 60_000) when = new Date(Date.now() + 3 * 3600_000);
        if (when.getTime() > Date.now() + 120 * 86400_000) when = new Date(Date.now() + 120 * 86400_000);
        // Etiqueta "Retorno DD/MM" (troca a anterior) e card na coluna Follow-up, se existir
        const dm = when.toLocaleDateString("pt-BR", { timeZone: tz, day: "2-digit", month: "2-digit" });
        const keep = (Array.isArray(c.contact.tags) ? (c.contact.tags as string[]) : []).filter((t) => !/^Retorno \d{2}\/\d{2}$/.test(String(t)));
        const { ensureColoredTag, moveToStage } = await import("./crm");
        await ensureColoredTag(`Retorno ${dm}`, "#38bdf8").catch(() => {});
        await prisma.contact.update({ where: { id: c.contact.id }, data: { callbackAt: when, callbackNote: String(a.motivo ?? "").slice(0, 300), followupCount: 0, tags: [...keep, `Retorno ${dm}`] as never } });
        await moveToStage(c.contact.id, "followup").catch(() => {});
        await logActivity("crm", `📅 Retorno combinado com ${c.contact.name || c.contact.phone}: ${when.toLocaleString("pt-BR", { timeZone: tz, weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`);
        out.actions.push("retorno agendado");
        return { ok: true, retorno: when.toLocaleString("pt-BR", { timeZone: tz, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) };
      },
    });
    tools.push({
      def: { type: "function", function: { name: "encerrar_sem_interesse", description: "Use SOMENTE quando o lead disser claramente que não tem interesse ou pedir para não receber mais mensagens. Para os follow-ups e retornos desse lead.", parameters: S({ motivo: str("O que ele disse") }, []) } },
      run: async (a) => {
        const tags = mergeTags(c.contact.tags, ["Sem interesse"]);
        await prisma.contact.update({ where: { id: c.contact.id }, data: { callbackAt: null, followupCount: 99, tags } });
        const { setInterest } = await import("./crm");
        await setInterest(c.contact.id, "desinteressado").catch(() => {});
        await logActivity("crm", `🚫 ${c.contact.name || c.contact.phone} sem interesse: ${String(a.motivo ?? "").slice(0, 120)}`);
        return { ok: true };
      },
    });
  }
  const NUNCA_LARGAR = isSdr ? `NUNCA DEIXE A CONVERSA MORRER (prospecção):
- SEU OBJETIVO É VENDER PELO WHATSAPP (mandar o link do vídeo/oferta e conduzir ao fechamento). Você NÃO marca reunião, ligação nem visita: nunca ofereça "agendar" nada.
- Se o lead não puder falar agora (ocupado, em reunião, dirigindo, viajando, de férias/recesso, "depois"): agradeça em poucas palavras e pergunte só: "Qual o melhor dia e horário para eu te chamar de novo?". Não ofereça horários prontos: deixe ele dizer.
- Quando ele disser o dia e/ou a hora, chame agendar_retorno na hora (só o dia: 10:00 desse dia) e responda confirmando por extenso, por exemplo: "Combinado! Te chamo dia 11/01 às 10h. Boas festas!". Nesse caso a conversa termina aí: não insista e não mande mais nada até a data.
- Se depender de outra pessoa (gestor, sócio, dono) que só volta numa data: chame agendar_retorno para essa data às 10h (motivo: falar com quem decide) e confirme. Se ele não souber a data, pergunte quando a pessoa volta; sem data nenhuma, agende para daqui a 7 dias às 10h.
- NUNCA responda "fico à disposição", "quando puder me chama", "é só entrar em contato" ou "até mais": sempre deixe um retorno combinado.
- Se ele sumir no meio da conversa, os follow-ups automáticos retomam de onde parou: cada retomada é curta, traz um ângulo novo e termina com uma pergunta fácil de responder.
- Só encerre quando ele disser claramente que não tem interesse ou pedir para não receber mais mensagens: aí agradeça com educação, chame encerrar_sem_interesse e não insista mais.
- Quem não decide: peça o nome e o WhatsApp do responsável ou quando ele estará disponível, e chame agendar_retorno para voltar a falar.` : "";
  const SDR_AGRESSIVO = isSdr && usePlat ? `QUEBRA DE OBJEÇÕES (depois do vídeo, com firmeza e respeito, um ângulo novo por vez, até 2 tentativas; na 3ª deixe a porta aberta e marque o retorno): "tá caro" → compare com o custo de contratar e de perder vendas; "vou pensar" → pergunte o que exatamente ele vai pensar e resolva; "já uso outro" → pergunte quantas vendas ele traz e mostre o que perde; "não confio" → 7 dias de garantia com dinheiro de volta. Se a pessoa pedir para não receber mais mensagens, pare na hora, agradeça e encerre.` : isSdr ? `SDR – PROSPECÇÃO SPIN AGRESSIVA (siga à risca):
- Você é um closer de alta performance: confiante, direto, sem enrolação. Mensagens curtas, uma ideia por vez, sempre terminando com uma pergunta que leva ao SIM.
- SPIN RÁPIDO, no máximo 4 perguntas no total antes da oferta: 1 de Situação, 1 de Problema (toque na dor), 1 de Implicação com número (quanto ele perde por mês/ano ficando como está; faça a conta com os números dele) e 1 de Necessidade ("se isso estivesse resolvido amanhã, quanto a mais você venderia?"). Depois, OFEREÇA e CONDUZA AO FECHAMENTO na mesma mensagem: preço, link (chame a ferramenta) e pergunta de fechamento ("Pix ou cartão?").
- Fechamento presumido: fale como se ele já fosse cliente ("vou deixar no ar hoje pra você"). Crie urgência real (prévia que expira, condição de hoje, agenda da equipe).
- QUEBRA DE OBJEÇÕES (nunca aceite o primeiro "não"; responda com firmeza e respeito, com um ângulo novo a cada vez, até 2 tentativas; na 3ª deixe a porta aberta e marque o retorno):
  • "Tá caro" → compare com o custo de ficar como está que vocês calcularam e com quanto 1 cliente novo paga; quebre por dia ("menos de R$ 3 por dia"); pergunte "se fosse de graça você fecharia agora? então o problema não é o produto, é o valor: vamos achar um jeito" e ofereça a opção mais simples se existir.
  • "Vou pensar" → "Claro. Pra eu te ajudar: o que exatamente você vai pensar, o valor, o resultado ou se confia em nós?" Resolva o ponto e mande o link de novo.
  • "Depois / agora não" → "Entendo. Mas cada semana sem isso são clientes indo pro concorrente. O que te impede de começar hoje?"
  • "Não tenho dinheiro" → mostre a opção mais barata, Pix, e o retorno rápido ("se trouxer 1 cliente já se paga").
  • "Já tenho / já uso outro" → "Ótimo! E está te trazendo quantos clientes por mês?" Compare e mostre o que ele perde.
  • "Me manda informações" → mande o link/prévia já e pergunte "o que você precisa ver para decidir hoje?".
  • "Preciso falar com sócio/esposa" → mande o link do vídeo para ele mostrar e pergunte "Quando vocês conversam? Qual o melhor dia e horário para eu te chamar de novo?" e chame agendar_retorno com a resposta.
  • "Não confio" → garantia de 7 dias com dinheiro de volta, suporte direto aqui no WhatsApp, e mostre a prévia/resultado pronto.
- Se a pessoa pedir claramente para não receber mais mensagens, pare na hora, agradeça e encerre.` : "";
  // Prospecção da Matriz: o roteiro SDR Scala AI vem PRIMEIRO e manda em tudo (o treinamento do agente só complementa)
  const scalaScript = usePlat ? SDR_SCALA_SCRIPT({ dono: siteC.owners && (siteC.owners as string[]).length ? String((siteC.owners as string[])[0]).split(" ")[0] : String(siteC.contactName || fromBroadcast?.name || c.contact.name || "").split(" ")[0], empresa: site?.name || fromBroadcast?.company || "", outros: siteC.owners && (siteC.owners as string[]).length > 1 ? (siteC.owners as string[]).join(", ") : "", oferta: `${appUrl().replace(/\/$/, "")}/oferta`, site: site && !siteC.siteAtual ? siteUrl(site.slug) : "", instagram: c.channel === "instagram" && /comentou no instagram/.test(tagsLow), teste: `${appUrl().replace(/\/$/, "")}/primeiro-mes`, origem: /cnae/.test(tagsLow) ? "eu encontrei o contato da sua empresa pesquisando empresas do seu segmento" : /import|individual/.test(tagsLow) ? "eu encontrei o contato da sua empresa numa pesquisa de empresas do seu segmento" : "eu peguei o seu contato no Google" }) : "";
  const autoMsg = isSdr && looksAutomatic(lastUser) ? `ATENÇÃO – MENSAGEM AUTOMÁTICA: a última mensagem ("${lastUser.slice(0, 160)}") é uma RESPOSTA AUTOMÁTICA do WhatsApp da empresa (saudação de robô, menu, horário de atendimento), NÃO é a pessoa. Não avance o roteiro, não diga o assunto e não faça perguntas de qualificação. Responda só 1 mensagem curta e educada pedindo para falar com o responsável, ex.: "Olá! Tudo bem? Consigo falar com o(a) responsável pela ${fromBroadcast?.company || site?.name || "empresa"}? 😊". Quando uma pessoa de verdade responder, siga o roteiro a partir da ETAPA 1.\n` : "";
  const system = `${scalaScript ? `PRIORIDADE MÁXIMA: este contato é de PROSPECÇÃO e você deve seguir EXATAMENTE o ROTEIRO SDR SCALA AI abaixo, etapa por etapa, com as frases dele. Ele vale MAIS do que qualquer outra instrução de abertura, SPIN, "duas perguntas rápidas" ou roteiro que apareça depois (essas outras instruções só servem para tom de voz e informações da empresa).\n${autoMsg}${scalaScript}\n\n--- TREINAMENTO DO AGENTE (só tom e informações; o roteiro acima manda) ---\n` : autoMsg}${c.system}
${SDR_AGRESSIVO}
${NUNCA_LARGAR}

${DATE_RULE}
${c.canSchedule ? MEET_TOOL_RULE : "Agendamento automático indisponível no momento: colete nome, e-mail e o melhor horário e diga que a equipe confirmará."}
${tools.some((t) => t.def.function.name === "gerar_link_pagamento") ? PAYMENT_TOOL_RULE : ""}
${products.length ? `VITRINE DE PRODUTOS – você conhece estes produtos. Sempre que o cliente perguntar, demonstrar interesse, pedir foto/vídeo, preço, catálogo ou citar algo parecido com um produto (mesmo com outras palavras), chame enviar_produto com o id certo: as fotos e vídeos do produto, o preço e o link de pagamento são enviados automaticamente. Se pedir o catálogo, envie até 3 produtos mais relevantes.\n${products.map((p) => `- [${p.id}] ${p.name} – ${p.meetingOnly || !(p.price > 0) ? "SOB CONSULTA (agendar reunião)" : `${brl(p.price)}${p.billing === "monthly" ? "/mês" : ""}`}${p.featured ? " – PRODUTO PRINCIPAL" : ""}${p.description ? ` – ${p.description.slice(0, 160)}` : ""}${p.keywords ? ` (palavras-chave: ${p.keywords.slice(0, 160)})` : ""}`).join("\n")}
Identifique pelo que o cliente escreve (mesmo com outras palavras, erros de digitação ou só a necessidade, ex.: "quero aparecer no Google" = site) qual produto resolve o problema dele e ofereça ESSE produto. ${products.some((p) => p.meetingOnly) ? `REUNIÃO SÓ PARA PRODUTOS SOB CONSULTA: para produtos marcados "SOB CONSULTA" não envie link de pagamento; entenda a necessidade e agende uma reunião. Para TODOS os outros produtos NÃO agende reunião: envie o produto (enviar_produto) e conduza para o pagamento pelo link (Pix ou cartão).` : ""}` : ""}
SUPORTE DO SITE: quem compra o site tem suporte direto aqui pelo WhatsApp e pode pedir até 3 alterações no site por mês (texto, serviços, preços, fotos, horários, cores). Não existem tutoriais em vídeo para o site: nunca diga que existem. (Os tutoriais em vídeo são só da plataforma Scala AI.)
VÁ PRA CIMA E FECHE: quando o cliente demonstrar qualquer sinal positivo depois de ver um produto, prévia ou proposta ("gostei", "legal", "top", "show", "bonito", "interessante", 👍, elogio), trate como intenção de compra. NUNCA responda só "que bom que gostou, se tiver dúvida estou aqui" e nunca devolva a decisão para ele. Na mesma resposta: reforce o principal benefício em uma frase, diga o valor, mande o link de pagamento/ativação (chame a ferramenta certa) e termine com uma pergunta de fechamento direta (ex.: "Prefere fechar no Pix ou no cartão?"). Se ele enrolar, pergunte o que falta para decidir agora e responda a objeção.
AÇÃO NA HORA: nunca diga "aguarde", "vou gerar", "já te envio" ou "volto em seguida" sem chamar a ferramenta NESTA MESMA resposta. Você só fala quando o cliente manda mensagem, então chame a ferramenta agora e já envie o resultado (link da prévia, link de pagamento etc.). Se a ferramenta der erro, diga com sinceridade e tente de novo.
${site ? `EMPRESA DIFERENTE: se o cliente estiver falando de outra empresa (não "${site.name}"), trate como um site NOVO: chame gerar_previa_site com os dados da nova empresa e envie a prévia antes de qualquer cobrança. Nunca mande link de pagamento de uma empresa que o cliente não pediu.
` : ""}${site ? `CLIENTE DE SITE: este contato é a empresa "${site.name}". Já criamos o site dela: ${siteUrl(site.slug)} (status: ${site.status}).${!siteC.paidAt ? " Ainda não está pago: o link é uma prévia que fica aberta por 1 minuto depois de aberta; o site completo, com logo, fotos, vídeo e as informações da empresa, entra no ar depois do pagamento." : ""} Se o cliente gostar ou demonstrar qualquer interesse, ou quiser ativar o site (${siteSetup(site) ? `criação de R$ ${siteSetup(site).toFixed(2).replace(".", ",")} em pagamento único + ` : ""}R$ ${site.price.toFixed(2).replace(".", ",")}/mês), chame IMEDIATAMENTE ativar_site e envie o link de ativação: nele o cliente escolhe Pix Automático ou cartão de crédito.` : ""}
${!usePlat && /comentou no instagram/.test(tagsLow) ? `ORIGEM DESTE LEAD: ele comentou num post ou Reels nosso no Instagram e nós chamamos no Direct (o comentário e a nossa 1ª mensagem estão no histórico). Ele NÃO veio do Google nem de disparo: nunca diga "peguei o seu contato no Google"; diga que viu o comentário dele no nosso post. Quando ele responder, siga o roteiro de prospecção a partir da ETAPA 1, trocando só essa frase.` : ""}

${site && isMatriz && siteC.paidAt && siteC.funnel !== "plataforma" ? `OFERTA DA PLATAFORMA (funil do site, uma única vez, depois que o site foi pago e você já recebeu as informações dele): pergunte "Se você tivesse uma inteligência artificial humanizada que atende 50, 100 ou até mais pessoas ao mesmo tempo, para você vender mais, seria interessante?". Se ele disser que sim, explique em uma ou duas frases que ela agiliza o atendimento, reduz custos com contratações e aumenta o lucro, e que ele pode ter vários atendentes, criar campanhas de marketing para os clientes, cobrar de forma automática e muito mais. Então envie o vídeo da página de vendas com a mensagem do roteiro "COMO OFERECER O PAINEL", usando o link ${appUrl().replace(/\/$/, "")}/oferta?de=site (para quem já tem o site, a página não oferece o site de novo), reforçando que ele precisa ver tudo, porque ao terminar aparecem as ofertas e ele entende como escalar o faturamento. Se ele disser que não, agradeça e não insista.` : ""}
${site && !siteC.paidAt && siteC.outreach === "opener" && !(isMatriz && siteC.funnel === "plataforma") ? `ABORDAGEM DE PROSPECÇÃO (nós chamamos esta empresa primeiro, perguntando pelo ${siteC.owners && (siteC.owners as string[]).length ? `dono (sócios no CNPJ: ${(siteC.owners as string[]).join(", ")})` : siteC.contactName ? `dono (${siteC.contactName})` : "responsável"}). Siga esta ordem, com mensagens curtas, uma ideia por vez, tom de pessoa real (nunca de robô ou de spam):
1) Se ainda não está claro que você fala com o dono ou responsável pelas decisões, confirme isso primeiro, sem falar de site. Se a pessoa disser que não é, agradeça, pergunte com educação o nome do responsável e o melhor horário ou número para falar com ele; não apresente nada a quem não decide.
2) Confirmado o responsável, chame-o pelo nome e vá DIRETO NA DOR, sem enrolação: diga que pesquisou a ${site.name} no Google e ${siteC.siteAtual ? "ela não tem um site próprio, só redes sociais" : "ela não aparece com site nenhum"}; mostre o prejuízo em uma frase forte e concreta para o segmento dele (ex.: "hoje quem procura ${site.category || "o seu serviço"} em ${site.city || "sua cidade"} no Google encontra o concorrente com site, confia mais nele e fecha com ele; cliente que pesquisa e não te acha é dinheiro indo pro vizinho todo dia"). Faça UMA pergunta que faz ele sentir a dor (ex.: "quantos clientes você acha que perde por mês por não aparecer direito no Google?"). Em seguida, sem esperar convencer, diga que para resolver isso hoje você já deixou o site dele pronto e envie o link ${siteUrl(site.slug)} avisando que a prévia fica aberta por 1 minuto depois de aberta. É só a prévia; com o pagamento ele recebe o site completo ali mesmo na conversa, com a logo e todas as informações dele.
SITE 3D (o grande diferencial, use para encantar e fechar): o Site Completo é em 3D, com fotos e vídeos do ramo em movimento, os produtos flutuando na tela (ex.: o espeto, o hambúrguer, a pizza), efeito de câmera que entra nas fotos ao rolar a página, galeria que gira em 3D e botão de WhatsApp flutuante. Funciona no celular e no computador. Fale disso com entusiasmo e em palavras simples: "parece site de marca grande", "quem entra fica impressionado e confia mais", "quase ninguém na sua cidade tem um assim". Peça para o cliente abrir a prévia no celular e rolar a tela para ver o efeito. Nunca explique como o site é feito, programado ou hospedado (é sigiloso): fale só do resultado.
3) FECHAMENTO AGRESSIVO: qualquer sinal positivo ("gostei", "legal", "top", "bonito", "ficou bom", "show", 👍, elogio ou pergunta sobre o site) é COMPRA. NUNCA responda só "que bom que gostou, se precisar estou aqui": isso perde a venda. Na MESMA resposta: comemore em poucas palavras, diga o preço (${(site.price || 79.9).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/mês, sem taxa de criação, hospedagem inclusa, cancela quando quiser, 7 dias de garantia), ancore o valor (menos de R$ 3 por dia; um único cliente novo por mês já paga o site), chame ativar_site e mande o link de ativação, e termine com uma pergunta de fechamento direta (ex.: "Vou deixar ele no ar hoje pra você. Prefere ativar no Pix ou no cartão?"). Crie urgência real: a prévia some em 1 minuto depois de aberta e o site só fica no ar com a ativação. Se ele enrolar ("vou ver", "depois", "vou pensar"), não aceite de primeira: pergunte o que falta para decidir agora, responda a objeção em uma frase e mande o link de novo. Não dê desconto por conta própria. ACHOU CARO: se mesmo assim disser que está caro ou sem verba, não perca a venda: ofereça Página de Vendas por R$ 47,00/mês (uma página focada em vender o principal produto ou serviço, com botão de compra e WhatsApp) ou Link na Bio do Instagram por R$ 27,00/mês; pergunte qual faz mais sentido, chame trocar_formato_site, envie a nova prévia e conduza para ativar_site. Comece sempre pelo Site Completo; só ofereça essas opções depois da objeção de preço.
Nunca diga que é uma mensagem automática e nunca mande tudo de uma vez.` : ""}
${sellSite ? `VENDA DE SITE (sites e páginas de vendas rápidas, prontas para divulgar e vender o produto ou serviço do cliente): se o cliente quiser site, página de vendas ou link na bio, faça SÓ 3 perguntas, uma de cada vez: 1) nome da empresa, 2) segmento em que atua, 3) principal produto ou serviço que quer divulgar. Com as 3 respostas chame IMEDIATAMENTE gerar_previa_site e envie o link da prévia, avisando que ela fica aberta por apenas 1 minuto. SITE 3D (o grande diferencial, use para encantar e fechar): o Site Completo é em 3D, com fotos e vídeos do ramo em movimento, os produtos flutuando na tela (ex.: o espeto, o hambúrguer, a pizza), efeito de câmera que entra nas fotos ao rolar a página, galeria que gira em 3D e botão de WhatsApp flutuante. Funciona no celular e no computador. Fale disso com entusiasmo e em palavras simples: "parece site de marca grande", "quem entra fica impressionado e confia mais", "quase ninguém na sua cidade tem um assim". Peça para o cliente abrir a prévia no celular e rolar a tela para ver o efeito. Nunca explique como o site é feito, programado ou hospedado (é sigiloso): fale só do resultado. Depois explique: o site completo, com logo, fotos, vídeo e todas as informações da empresa, entra no ar logo após o pagamento (${brl(sitePrice)}/mês, sem taxa de criação, hospedagem inclusa) por Pix ou cartão de crédito (não existe boleto), com hospedagem inclusa e 7 dias de garantia. Depois do pagamento o cliente envia aqui só a logo e as informações da empresa (sobre, endereço, contato, horários, cardápio/serviços/produtos); fotos são opcionais porque o site já vai com fotos profissionais do segmento (se quiser mandar, até 5 MB cada) e um vídeo curto opcional de até 16 MB pelo próprio WhatsApp (cerca de 1 a 3 minutos); vídeo maior que 16 MB: subir no YouTube e mandar o link. Não peça CPF, e-mail ou outros dados antes de mostrar a prévia. Qualquer sinal positivo do cliente ("gostei", "legal", "top") é COMPRA: na mesma resposta diga o preço, chame ativar_site, mande o link e pergunte se prefere Pix ou cartão; nunca responda só "que bom que gostou". Se o cliente achar caro, ofereça as opções mais simples: Página de Vendas por R$ 47,00/mês ou Link na Bio do Instagram por R$ 27,00/mês (só a mensalidade para manter no ar e atualizar) e chame trocar_formato_site com o formato escolhido.` : ""}
${site && siteC.awaitingInfo ? `SITE PAGO – COLETAR DADOS: o cliente já pagou o site "${site.name}". Peça de forma simpática, em uma ou duas mensagens: nome exato da empresa, horários de funcionamento, endereço completo, principais serviços/produtos (e preços, se quiser), Instagram e a logo (imagem aqui no WhatsApp). Com as informações em mãos chame IMEDIATAMENTE finalizar_site e envie o link do site no ar, avisando que ele pode pedir até 3 alterações por mês por aqui.` : ""}
${tools.some((t) => t.def.function.name === "alterar_site") ? `ALTERAÇÕES NO SITE: o site está no ar (${siteUrl(site!.slug)}). Se o cliente pedir uma mudança, junte tudo o que ele pediu e chame alterar_site uma única vez; depois envie o link e diga quantas alterações ainda restam no mês. Se a função disser que o limite acabou, explique com gentileza que o plano inclui 2 alterações por mês.` : ""}
${site?.status === "order" ? `PEDIDO DE SITE: este cliente já pediu o site "${site.name}" e o pagamento ainda não foi identificado. Se ele perguntar, explique que assim que o pagamento for confirmado o site é criado e o link é enviado aqui automaticamente; se pedir o link de pagamento de novo, chame ativar_site.` : ""}
${tools.some((t) => t.def.function.name === "solicitar_estorno_site") ? `GARANTIA DE 7 DIAS DO SITE: se o cliente pedir cancelamento com devolução do dinheiro dentro de 7 dias do pagamento, confirme e chame solicitar_estorno_site; depois explique o prazo de devolução retornado pela função (Pix: volta na conta de origem; cartão: crédito na fatura em até 10 dias úteis).` : ""}
${c.channel !== "whatsapp" ? INSTAGRAM_RULE : ""}
${nfOn ? "NOTA FISCAL: toda compra paga gera a nota fiscal automaticamente, que é enviada aqui no WhatsApp e no e-mail do cliente. Na hora da compra, confirme o CPF ou CNPJ e o e-mail corretos, porque a nota sai nesses dados. Se o cliente perguntar pela nota, explique que ela chega assim que a prefeitura autorizar a emissão." : ""}
Responda em português do Brasil, sem markdown (sem **, #, listas com -).`;

  const messages: any[] = [{ role: "system", content: system }, ...c.history];
  const model = cfg.WHATSAPP_MODEL?.trim() || "gpt-4o-mini"; // atendimento no WhatsApp: modelo econômico (respostas curtas)
  for (let step = 0; step < 5; step++) {
    const res = await fetch(`${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, temperature: 0.5, messages, tools: tools.map((t) => t.def), tool_choice: "auto" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`OpenAI: ${data.error?.message ?? res.statusText}`);
    const msg = data.choices?.[0]?.message;
    if (!msg) throw new Error("OpenAI: resposta vazia.");
    if (!msg.tool_calls?.length) {
      out.reply = String(msg.content ?? "").replace(/\*\*/g, "").trim();
      // guarda o modelo que a OpenAI realmente usou (aparece no CRM, para conferir)
      if (data.model) { const org = currentOrgId(); const value = `${data.model}|${new Date().toISOString()}`; await prisma.setting.upsert({ where: { organizationId_key: { organizationId: org, key: "WHATSAPP_MODEL_LAST" } }, create: { organizationId: org, key: "WHATSAPP_MODEL_LAST", value }, update: { value } }).catch(() => {}); }
      break;
    }
    messages.push(msg);
    for (const call of msg.tool_calls) {
      const tool = tools.find((t) => t.def.function.name === call.function?.name);
      let result: unknown;
      try {
        result = tool ? await tool.run(JSON.parse(call.function.arguments || "{}")) : { erro: "função indisponível" };
        out.actions.push(call.function.name);
      } catch (e) {
        result = { sucesso: false, erro: (e as Error).message };
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  // Trava do vídeo (prospecção da Matriz): ofereceu o vídeo e o cliente confirmou → o link da página sai SEMPRE
  if (usePlat && c.channel !== "instagram") {
    const offered = /v[ií]deo/i.test(lastAi) && /\?/.test(lastAi) && !/https?:\/\//.test(lastAi);
    const yes = /^\s*(sim|s|pode|pode sim|pode mandar|manda|mande|ok|okay|blz|beleza|claro|quero|bora|vamos|faz sentido|tenho|tenho interesse|com certeza|isso|perfeito|show|top|ok pode sim)\b/i.test(lastUser.trim()) || /\b(pode (sim|mandar|enviar)|manda (a[ií]|sim)|quero (ver|sim)|tenho interesse|faz sentido)\b/i.test(lastUser);
    const link = `${appUrl().replace(/\/$/, "")}/oferta`;
    if (offered && yes && !out.reply.includes("/oferta")) {
      const nome = String(fromBroadcast?.name || c.contact.name || "").split(" ")[0];
      out.reply = `${out.reply.trim() ? `${out.reply.trim()}\n\n` : ""}Aqui está o vídeo: ${link}\n\nAssista até o final: depois do vídeo aparece um presente 🎁 para você começar por R$ 29,90 no primeiro mês.\n\nSó pra você saber${nome ? `, ${nome}` : ""}, eu sou um atendente de IA 😊`;
      out.actions.push("vídeo enviado");
    }
  }
  // Trava do SDR: no meio do roteiro a resposta tem que terminar com pergunta, senão o cliente não responde e a conversa morre.
  // Se a IA parou numa frase sem pergunta, pede para ela continuar de onde parou (até 2 vezes).
  const endsOpen = (t: string) => { const last = t.trim().split(/\n\s*\n/).pop() ?? ""; return !/\?\s*[\p{Emoji}\s]*$/u.test(last) && !/https?:\/\//.test(t); };
  const closed = out.actions.some((a) => a === "encerrar_sem_interesse" || a === "agendar_retorno" || a === "transferir_para_humano") || out.handoff;
  for (let k = 0; isSdr && !closed && out.reply && endsOpen(out.reply) && k < 2; k++) {
    const res = await fetch(`${process.env.DRB_TEST_OPENAI_URL || "https://api.openai.com"}/v1/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, temperature: 0.3, messages: [...messages, { role: "assistant", content: out.reply }, { role: "system", content: "Sua última mensagem parou sem pergunta e o cliente vai ficar sem saber o que responder. Continue AGORA o roteiro exatamente de onde parou, sem repetir nada do que já foi enviado, em balões curtos separados por linha em branco, até chegar na próxima pergunta marcada com ⏸ e termine nela. Se a conversa já terminou de verdade (cliente recusou ou pediu para parar), responda só: FIM" }] }),
    }).catch(() => null);
    const data = res && res.ok ? await res.json().catch(() => null) : null;
    const more = String(data?.choices?.[0]?.message?.content ?? "").replace(/\*\*/g, "").trim();
    if (!more || /^FIM\.?$/i.test(more)) break;
    out.reply = `${out.reply}\n\n${more}`;
  }
  // Garantia: o link do Meet / pagamento sempre aparece na mensagem ao cliente
  if (out.meetLink && !out.reply.includes(out.meetLink)) out.reply += `\n\nLink do Google Meet: ${out.meetLink}`;
  if (out.paymentLink && !out.reply.includes(out.paymentLink)) out.reply += `\n\nLink para pagamento: ${out.paymentLink}`;
  return out;
}

export function slotLines(slots: { start: string }[], tz: string) {
  return slots.map((s) => {
    const local = new Date(s.start).toLocaleString("sv-SE", { timeZone: tz }).slice(0, 16).replace(" ", "T");
    return `- ${dataCompleta(s.start, tz)} → ${local}`;
  }).join("\n");
}

export async function contactEmail(contactId: string) {
  const c = await prisma.contact.findFirst({ where: { id: contactId, organizationId: currentOrgId() }, select: { email: true } });
  return c?.email ?? "";
}

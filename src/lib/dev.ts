// Pedro · Desenvolvedor Web: cria sites (motor de Clientes de Sites), programas, páginas e aplicativos (arquivo único,
// instalável no celular) e entrega o link pronto. Toda entrega passa pela nota do Thiago (Estrategista).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { generateCode, generateJSON } from "./ai";
import { appUrl, getConfig } from "./settings";
import type { ChatMsg } from "./specialists";
import type { Review } from "./supervisor";

const NICHES = "barbearia, odontologia, pizzaria, estetica, advocacia, oficina, academia, imobiliaria, petshop, salao, restaurante, hamburgueria, solar, clinica, psicologia, fisioterapia, nutricao, contabilidade, construcao, autoescola, escola, fotografia, eventos, moda, confeitaria, veterinaria, limpeza, lanchonete, japones, acai, padaria, cafeteria, churrascaria, tatuagem, unhas, pilates, celular, lavajato, outro";

export const devAppUrl = (id: string) => `${appUrl().replace(/\/$/, "")}/ap/${id}`;

export const HTML_RULES = `Você é um desenvolvedor web sênior. Entregue UM ÚNICO arquivo HTML completo, funcionando, começando com <!DOCTYPE html> e terminando com </html>, com todo o CSS e JavaScript dentro do arquivo.
REGRAS:
- Visual moderno e profissional de produto pago (tipografia do Google Fonts, espaçamento generoso, cantos arredondados, sombras suaves, ícones em SVG embutido), mobile primeiro e responsivo.
- Tudo em português do Brasil. Nada de texto de exemplo "lorem ipsum"; escreva textos reais para o negócio.
- Funcionalidades de verdade em JavaScript puro (formulários, cálculos, listas, filtros, agenda, carrinho etc.). Para guardar dados use localStorage SEMPRE dentro de try/catch, com cópia em memória se não estiver disponível.
- Para mandar algo ao dono (pedido, agendamento, orçamento), use um botão que abre https://wa.me/NUMERO?text=... com a mensagem montada (use o WhatsApp informado; se não houver, peça o número num campo de configuração simples).
- Instalável no celular: inclua <meta name="viewport">, <meta name="theme-color">, <meta name="apple-mobile-web-app-capable" content="yes"> e um manifest embutido via data URL.
- Só use bibliotecas externas de cdnjs.cloudflare.com ou cdn.jsdelivr.net se forem realmente necessárias. Imagens: use gradientes, SVG ou https://images.unsplash.com com parâmetros de tamanho.
- Não escreva comentários explicando a tecnologia nem créditos. Responda SOMENTE com o código HTML.`;

export function extractHtml(t: string) {
  const s = t.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "");
  const a = s.search(/<!DOCTYPE html>|<html/i);
  const b = s.toLowerCase().lastIndexOf("</html>");
  if (a < 0) throw new Error("Não consegui montar o arquivo. Tente de novo.");
  return s.slice(a, b > a ? b + 7 : undefined);
}

export async function notifyOwner(text: string) {
  const cfg = await getConfig();
  const phones = String(cfg.AUTOPILOT_PHONE || "").split(/[,;\s]+/).map((p) => p.replace(/\D/g, "")).filter((p) => p.length >= 10);
  if (!phones.length) return false;
  const { sendText } = await import("./whatsapp");
  let ok = false;
  for (const p of phones) await sendText(p, text).then(() => (ok = true)).catch((e) => console.warn("[dev] whatsapp", e?.message));
  return ok;
}

export async function devSend(phone: string, url: string, name: string) {
  const to = phone.replace(/\D/g, "");
  if (to.length < 10) throw new Error("Digite o WhatsApp com DDD.");
  const { sendText } = await import("./whatsapp");
  await sendText(to.startsWith("55") || to.length > 11 ? to : `55${to}`, `Olá! Segue *${name}* pronto para usar:\n${url}\n\nNo celular, abra o link e toque em "Adicionar à tela inicial" para usar como aplicativo.`);
  return { ok: true };
}

export async function devReply(messages: ChatMsg[], lastAppId?: string): Promise<{ reply: string; review: Review | null; link?: string; appId?: string; siteId?: string; name?: string }> {
  const cfg = await getConfig();
  const empresa = [cfg.BUSINESS_NAME && `Empresa do cliente: ${cfg.BUSINESS_NAME}.`, cfg.BUSINESS_DESCRIPTION && `Sobre a empresa: ${cfg.BUSINESS_DESCRIPTION}`].filter(Boolean).join("\n");
  const hist = messages.slice(-12).map((m) => `${m.role === "user" ? "CLIENTE" : "PEDRO"}: ${m.text.slice(0, 1500)}`).join("\n\n");
  const last = lastAppId ? await prisma.devApp.findFirst({ where: { id: lastAppId } }) : null;
  const plan = await generateJSON<{ acao: "app" | "editar" | "site" | "pagina" | "conversa"; nome: string; pedido: string; nicho: string; cidade: string; whatsapp: string; formato: string; resposta: string; produto: string; preco: number; checkout: string }>({
    system: `Você é Pedro, Desenvolvedor Web do Time de Especialistas. Decida o que fazer com a última mensagem do cliente:
- "site": ele quer um SITE de apresentação para uma empresa/negócio (dele ou de um cliente dele) → nicho entre: ${NICHES}; formato "site", "bio" (link na bio) ou "vendas" (página de vendas).
- "pagina": ele quer uma PÁGINA DE VENDAS, landing page de produto, página de captura ou funil (vendas, upsell, downsell) → preencha "produto" (nome), "preco" (número, se informado), "checkout" (link, se informado) e em "pedido" tudo o que ele pediu.
- "app": ele quer um programa, aplicativo, sistema, calculadora, jogo, cardápio digital, formulário, landing page sob medida ou qualquer ferramenta → descreva em "pedido" tudo o que o arquivo deve ter (telas, campos, funções, cores, textos), bem completo.
- "editar": ele quer mudar o último programa/app que você entregou${last ? ` ("${last.name}")` : " (não há nenhum ainda: use app)"} → em "pedido" descreva a alteração.
- "conversa": dúvida, conversa ou falta informação essencial → escreva a "resposta" (curta, sem markdown, no máximo 2 perguntas). Se der para fazer uma primeira versão, prefira fazer.
Responda em JSON: {"acao","nome" (nome curto do que será criado),"pedido","nicho","cidade","whatsapp" (só dígitos, se informado),"formato","resposta","produto","preco","checkout"}.`,
    prompt: `${empresa}\n\n${hist}`, temperature: 0.3,
  });
  const ask = [...messages].reverse().find((m) => m.role === "user")?.text ?? "";
  const { supervise } = await import("./supervisor");

  if (plan.acao === "site") {
    const { createSiteManual, siteUrl } = await import("./sites");
    const { aiEditSite } = await import("./site-ai");
    let siteId = "", slug = "";
    const r = await supervise({
      specialist: "dev", label: "Pedro (Desenvolvedor Web)", ask,
      produce: async (feedback) => {
        if (!siteId) {
          const s = await createSiteManual({ name: plan.nome || cfg.BUSINESS_NAME || "Minha empresa", niche: plan.nicho, format: plan.formato, city: plan.cidade, phone: plan.whatsapp, info: `${plan.pedido}\n${empresa}`, useAi: true });
          siteId = s.id; slug = s.slug;
        } else await aiEditSite(siteId, feedback);
        const site = await prisma.siteClient.findUnique({ where: { id: siteId }, select: { name: true, content: true, format: true } });
        return JSON.stringify(site);
      },
    });
    void r;
    const link = siteUrl(slug);
    await notifyOwner(`💻 *Pedro · Desenvolvedor Web* – site pronto: *${plan.nome}*\n${link}\n\nPara editar, fotos, domínio e cobrança: Escritório → Pedro → Sites dos clientes.`);
    return { reply: `Pronto! Criei o site "${plan.nome}". Está no ar neste link: ${link}\n\nVocê pode editar textos, fotos e cores em "Sites dos clientes", aqui no meu painel. Também te mandei o link no WhatsApp.`, review: r.review, link, siteId, name: plan.nome };
  }

  if (plan.acao === "pagina") {
    // Páginas de vendas saem do construtor de funis (mesma qualidade das páginas do painel: fotos, vídeo, oferta e checkout)
    const { createFunnelWithAI, funnelUrl } = await import("./funnels");
    const f = await createFunnelWithAI({ template: /captura|isca|gr[aá]tis/i.test(plan.pedido) ? "isca" : "vendas", name: (plan.nome || plan.produto || "Página de vendas").slice(0, 80), product: { name: plan.produto || plan.nome || "Produto", price: Number(plan.preco) || 47 }, briefing: `${empresa}\n\nPEDIDO DO CLIENTE: ${plan.pedido}${plan.checkout ? `\nCheckout: ${plan.checkout}` : ""}` } as Parameters<typeof createFunnelWithAI>[0]);
    await prisma.funnel.update({ where: { id: f.id }, data: { status: "published" } }).catch(() => {}); await (await import("./funnels")).linkProducts(f.id).catch(() => {});
    const link = funnelUrl(f.slug);
    await notifyOwner(`💻 *Pedro · Desenvolvedor Web* – página pronta: *${plan.nome || plan.produto}*\n${link}\n\nPara editar textos, fotos, vídeo e preço: Funis de Vendas.`);
    return { reply: `Pronto! Montei a página "${plan.nome || plan.produto}" no construtor de funis, com fotos, oferta e botão de compra. Está no ar: ${link}\n\nVocê pode editar tudo (textos, fotos, vídeo, preço e checkout) em Funis de Vendas. Quer mudar alguma coisa? É só me falar.`, review: null, link, name: plan.nome };
  }

  if (plan.acao === "app" || plan.acao === "editar") {
    const editing = plan.acao === "editar" && last;
    const name = (editing ? last.name : plan.nome || "Aplicativo").slice(0, 80);
    const base = editing
      ? `ARQUIVO ATUAL:\n${last.html}\n\nALTERAÇÃO PEDIDA: ${plan.pedido}\nDevolva o arquivo completo já alterado, mantendo todo o resto.`
      : `${empresa}\nWhatsApp do dono: ${plan.whatsapp || "não informado"}\n\nCRIE: ${name}\n${plan.pedido}`;
    const r = await supervise({
      specialist: "dev", label: "Pedro (Desenvolvedor Web)", ask: `${ask}\n\n(Pedido detalhado: ${plan.pedido})`,
      produce: async (feedback) => extractHtml(await generateCode({ system: HTML_RULES, prompt: feedback ? `${base}\n\n${feedback}` : base })),
      snapshot: (html) => `Arquivo HTML entregue (${html.length} caracteres):\n${html}`,
    });
    const app = editing
      ? await prisma.devApp.update({ where: { id: last.id }, data: { html: r.output, request: plan.pedido.slice(0, 2000) } })
      : await prisma.devApp.create({ data: { organizationId: currentOrgId(), name, request: plan.pedido.slice(0, 2000), html: r.output } });
    const link = devAppUrl(app.id);
    await notifyOwner(`💻 *Pedro · Desenvolvedor Web* – ${editing ? "atualizei" : "pronto"}: *${name}*\n${link}\n\nNo celular, abra e toque em "Adicionar à tela inicial" para usar como aplicativo.`);
    return { reply: `${editing ? "Atualizei" : "Pronto! Criei"} "${name}". Já está funcionando neste link: ${link}\n\nNo celular, abra o link e toque em "Adicionar à tela inicial" para usar como aplicativo. Você também pode baixar o arquivo ou mandar direto para o seu cliente no WhatsApp pelos botões abaixo. Quer mudar alguma coisa? É só me falar.`, review: r.review, link, appId: app.id, name };
  }

  return { reply: plan.resposta || "Me conta o que você quer que eu crie: um site, um aplicativo ou um programa?", review: null };
}

export async function devAppPublic(id: string) {
  return prisma.devApp.findUnique({ where: { id }, select: { name: true, html: true } });
}

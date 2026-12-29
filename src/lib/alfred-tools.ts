// Alfred: ferramentas que executam os comandos do painel (sites, copy, anúncios, disparos, funis, e-mail marketing, navegação)
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { createSiteManual, createSiteFromPlace, dispatchSites, siteUrl } from "./sites";
import { importLeads } from "./prospect";
import { opportunity, type PlaceResult } from "./places";
import { specialistReply } from "./specialists";
import { planCampaign, createCampaign as createAdCampaign } from "./meta-create";
import { createCampaign as createBroadcast } from "./broadcast";
import { createFunnelWithAI } from "./funnels";
import { createEmailCampaign } from "./email-campaigns";
import { TEMPLATES } from "./funnel-blocks";
import { alert } from "./crm";
import type { AppContext } from "./auth";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type AlfredTool = { name: string; description: string; parameters: any; module?: string; run: (a: any) => Promise<unknown> };

// Telas do painel que o Alfred pode abrir
export const SCREENS: Record<string, string> = {
  inicio: "/", crm: "/crm", conversas: "/crm?view=conversas", agenda: "/agenda", agentes: "/agentes", especialistas: "/especialistas",
  prospeccao: "/prospeccao?captar=google", disparo: "/prospeccao?canal=whatsapp", sms: "/prospeccao?canal=sms", email_marketing: "/email-marketing",
  trafego: "/trafego", espiao: "/inteligencia", vitrine: "/vitrine", sites: "/sites", funis: "/funis", financeiro: "/financeiro", integracoes: "/integracoes",
  configuracoes: "/configuracoes", whatsapp: "/whatsapp", instagram: "/instagram", equipe: "/equipe", plano: "/assinatura",
  metricas: "/metricas", marketing: "/marketing", escritorio: "/escritorio", treinamento: "/treinamento", ligacoes: "/ligacoes", contabil: "/contabil",
  prospeccao_cnae: "/prospeccao?captar=cnae", importar_leads: "/prospeccao?captar=file", linkedin: "/linkedin", reels: "/reels", tutoriais: "/tutoriais", facebook: "/facebook",
};

const phoneBR = (v: unknown) => { let w = String(v ?? "").replace(/\D/g, ""); if (w.length === 10 || w.length === 11) w = `55${w}`; return w; };

export function alfredTools(app: AppContext): AlfredTool[] {
  const organizationId = currentOrgId();
  const S = (props: Record<string, any>, required: string[] = []) => ({ type: "object", properties: props, required, additionalProperties: false });
  const str = (description: string) => ({ type: "string", description });
  const num = (description: string) => ({ type: "number", description });
  const done = async (msg: string) => { await alert(`Alfred: ${msg}`, "geral").catch(() => {}); };

  async function audience(a: { etiqueta?: string; etapa?: string; quantidade?: number }, field: "phone" | "email") {
    const where: any = { organizationId, [field]: { not: "" } };
    if (a.etapa) where.stage = { name: { contains: a.etapa, mode: "insensitive" } };
    let list = await prisma.contact.findMany({ where, select: { name: true, phone: true, email: true, tags: true }, orderBy: { createdAt: "desc" }, take: 5000 });
    if (a.etiqueta) { const t = a.etiqueta.toLowerCase(); list = list.filter((c) => (Array.isArray(c.tags) ? c.tags : []).some((x: any) => String(x).toLowerCase().includes(t))); }
    if (a.quantidade && a.quantidade > 0) list = list.slice(0, Math.round(a.quantidade));
    return list;
  }

  const list: AlfredTool[] = [
    {
      name: "abrir_tela",
      description: `Abre uma tela ou função do painel para o usuário (o cursor anda e clica no menu na frente dele). Use SEMPRE que ele pedir para abrir, mostrar, ver ou ir para alguma tela. Telas: ${Object.keys(SCREENS).join(", ")}.`,
      parameters: S({ tela: str("nome da tela") }, ["tela"]),
      run: async (a: any) => { const nav = SCREENS[String(a.tela).toLowerCase().replace(/[\s-]+/g, "_")]; if (!nav) throw new Error("Tela não encontrada."); return { ok: true, nav }; },
    },
    {
      name: "criar_site", module: "sites",
      description: "Cria um site com IA (Site Completo, Link na Bio ou Página de Vendas) e devolve o link da prévia. Se o usuário pediu para ENVIAR para um WhatsApp, passe enviar_para com o número: o SDR manda na hora.",
      parameters: S({ empresa: str("nome da empresa"), ramo: str("segmento, ex.: barbearia, odontologia, pizzaria"), cidade: str("cidade"), whatsapp: str("WhatsApp com DDD (opcional)"), formato: { type: "string", enum: ["site", "bio", "vendas"] }, informacoes: str("serviços, diferenciais, preços (opcional)"), enviar_para: str("WhatsApp com DDD para onde ENVIAR agora (só se o usuário pediu para enviar)"), abordagem: { type: "string", enum: ["ia", "previa"] } }, ["empresa", "ramo"]),
      run: async (a: any) => {
        const s = await createSiteManual({ name: a.empresa, niche: a.ramo, category: a.ramo, city: a.cidade ?? "", phone: a.whatsapp ?? "", format: a.formato ?? "site", info: a.informacoes ?? "", useAi: true });
        let enviado = false;
        if (a.enviar_para) {
          const phone = phoneBR(a.enviar_para);
          if (phone.length < 12) throw new Error(`Site criado (${siteUrl(s.slug)}), mas o WhatsApp para envio é inválido: informe com DDD.`);
          await prisma.siteClient.update({ where: { id: s.id }, data: { whatsapp: phone } });
          if (a.abordagem === "previa") { const { sendPreview } = await import("./sites"); await sendPreview(s.id); }
          else await dispatchSites({ siteIds: [s.id], funnel: "site", minDelay: 1, maxDelay: 5, resend: true, now: true });
          enviado = true;
        }
        await done(enviado ? `site da ${s.name} criado e enviado` : `site da ${s.name} criado`);
        return { ok: true, link: siteUrl(s.slug), mensalidade: s.price, enviado_whatsapp: enviado };
      },
    },
    {
      name: "oferecer_site_whatsapp", module: "sites",
      description: "Cria a prévia do site de uma empresa e oferece pelo WhatsApp do painel. abordagem 'ia' = a IA pergunta pelo dono e depois manda a prévia (recomendado); 'previa' = manda o link da prévia na hora.",
      parameters: S({ empresa: str("nome da empresa"), ramo: str("segmento"), cidade: str("cidade"), whatsapp: str("WhatsApp com DDD"), contato: str("nome do dono (opcional)"), abordagem: { type: "string", enum: ["ia", "previa"] } }, ["empresa", "whatsapp"]),
      run: async (a: any) => {
        const phone = phoneBR(a.whatsapp);
        if (phone.length < 12) throw new Error("WhatsApp inválido: informe com DDD.");
        const p: PlaceResult = { placeId: "", name: a.empresa, address: "", phone, whatsapp: phone, website: "", rating: null, ratingCount: null, category: a.ramo ?? "", hours: [], semSite: true, socialOnly: false, mobile: phone.length === 13, photo: "" };
        p.score = opportunity(p).score;
        const r = await createSiteFromPlace(p, a.cidade ?? "", { batch: `Individual · ${String(a.empresa).slice(0, 40)} · ${new Date().toLocaleDateString("pt-BR")}`, contactName: a.contato || undefined, funnel: "site" });
        const previa = siteUrl(r.site.slug);
        await importLeads([{ name: a.contato ?? "", phone, company: a.empresa, city: a.cidade ?? "", extra: { empresa: a.empresa, link_site: previa } }], "individual").catch(() => null);
        if (a.abordagem === "previa") { const { sendPreview } = await import("./sites"); await sendPreview(r.site.id); }
        else await dispatchSites({ siteIds: [r.site.id], funnel: "site", minDelay: 1, maxDelay: 5, resend: true, now: true });
        await done(`site oferecido para ${a.empresa}`);
        return { ok: true, previa, enviado: true };
      },
    },
    {
      name: "criar_copy",
      description: "Escreve uma copy (anúncio, post, legenda, roteiro de vídeo, e-mail, mensagem de WhatsApp, página de vendas) com o Copywriter IA. Leia o texto para o usuário de forma resumida e diga que ele está na conversa por escrito.",
      parameters: S({ pedido: str("o que escrever, para quem e com que objetivo") }, ["pedido"]),
      run: async (a: any) => ({ ok: true, copy: await specialistReply("copywriter", [{ role: "user", text: a.pedido }]) }),
    },
    {
      name: "criar_anuncio", module: "trafego",
      description: "Cria uma campanha de anúncios na Meta (Facebook/Instagram) a partir do pedido. Ela fica PAUSADA para o usuário revisar e publicar em Tráfego Pago.",
      parameters: S({ pedido: str("produto/serviço, objetivo, cidade, público e orçamento diário") }, ["pedido"]),
      run: async (a: any) => {
        const plan = await planCampaign(a.pedido);
        const d = await createAdCampaign(plan);
        await done(`campanha "${d.name}" criada (pausada)`);
        return { ok: true, campanha: d.name, orcamento_diario: d.budget, status: "pausada – revisar e publicar em Tráfego Pago", nav: "/trafego" };
      },
    },
    {
      name: "disparo_whatsapp", module: "prospeccao",
      description: "Faz um disparo em massa no WhatsApp para os contatos do CRM (todos, por etiqueta ou por etapa do funil). Use {nome} na mensagem para personalizar. A IA cria variações para evitar bloqueio.",
      parameters: S({ mensagem: str("texto base"), etiqueta: str("filtrar por etiqueta (opcional)"), etapa: str("filtrar por etapa do CRM (opcional)"), quantidade: num("máximo de contatos (opcional)") }, ["mensagem"]),
      run: async (a: any) => {
        const list = await audience(a, "phone");
        if (!list.length) throw new Error("Nenhum contato com WhatsApp nesse filtro.");
        const c = await createBroadcast({ name: `Alfred · ${new Date().toLocaleDateString("pt-BR")}`, message: a.mensagem, useAi: true, recipients: list.map((x) => ({ name: x.name, phone: x.phone })) });
        await prisma.broadcastCampaign.update({ where: { id: c.id }, data: { status: "running", nextSendAt: new Date() } });
        // 1ª mensagem sai na hora (confirma que o WhatsApp está enviando); o resto segue a fila com intervalo
        const { tickCampaign } = await import("./broadcast");
        const r = (await tickCampaign(c.id)) as { sent?: boolean; error?: string; reason?: string };
        if (!r.sent) throw new Error(`O disparo foi criado, mas o WhatsApp não enviou: ${r.error ?? r.reason ?? "motivo desconhecido"}. Confira se o WhatsApp do painel está conectado.`);
        await done(`disparo iniciado para ${list.length} contatos`);
        return { ok: true, contatos: list.length, primeira_mensagem_enviada: true };
      },
    },
    {
      name: "email_marketing", module: "marketing",
      description: "Envia uma campanha de e-mail marketing para os contatos do CRM que têm e-mail (todos, por etiqueta ou etapa). Escreva você o assunto e o corpo completos.",
      parameters: S({ assunto: str("assunto"), corpo: str("texto do e-mail"), etiqueta: str("opcional"), etapa: str("opcional") }, ["assunto", "corpo"]),
      run: async (a: any) => {
        const list = await audience(a, "email");
        if (!list.length) throw new Error("Nenhum contato com e-mail nesse filtro.");
        await createEmailCampaign(organizationId, { name: `Alfred · ${a.assunto}`.slice(0, 80), subject: a.assunto, body: a.corpo, recipients: list.map((x) => ({ email: x.email, name: x.name })), start: true });
        await done(`e-mail "${a.assunto}" enviado para ${list.length} contatos`);
        return { ok: true, contatos: list.length };
      },
    },
    {
      name: "criar_funil", module: "funis",
      description: `Cria um funil de vendas completo com IA (páginas, checkout e remarketing). Modelos: ${TEMPLATES.map((t) => t.id).join(", ")}.`,
      parameters: S({ modelo: str("vendas, vsl, isca, quiz ou upsell"), produto: str("nome do produto"), preco: num("preço em reais"), descricao: str("o que é, para quem e benefícios") }, ["produto"]),
      run: async (a: any) => {
        const f: any = await createFunnelWithAI({ template: (TEMPLATES.find((t) => t.id === a.modelo)?.id ?? "vendas") as any, product: { name: a.produto, price: Number(a.preco) || 0, description: a.descricao ?? "", billing: "single" }, briefing: `${a.produto}. ${a.descricao ?? ""}` });
        await done(`funil "${f.name ?? a.produto}" criado`);
        return { ok: true, funil: f.name ?? a.produto, nav: f.id ? `/funis/${f.id}` : "/funis" };
      },
    },
  ];
  return list.filter((t) => !t.module || app.modules.includes(t.module as any) || (t.module === "prospeccao" && t.name === "disparo_whatsapp" && app.modules.includes("disparo" as any)) || (app as any).isMasterOrg);
}

import { api, body } from "@/lib/api";
import { createSiteFromPlace, dispatchSites, whoToAsk, siteUrl, resolveWhatsappMany } from "@/lib/sites";
import { importLeads, type CnaeCompany } from "@/lib/prospect";
import { opportunity, type PlaceResult } from "@/lib/places";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// CNAE → prévia de site para quem provavelmente não tem site (com o nome do dono) + lead na Prospecção + (opcional) disparo estratégico
export const POST = api(async (req, _ctx, app) => {
  if (!app.modules.includes("sites") && !app.isMasterOrg) throw new Error("A criação de sites faz parte do módulo Clientes de Sites.");
  const b = await body<{ companies: CnaeCompany[]; label?: string; dispatch?: boolean }>(req);
  // Matriz: CNPJ/CNAE entra no Funil Plataforma (vende a Scala AI primeiro, o site depois)
  const plat = app.isMasterOrg;
  const list = (Array.isArray(b.companies) ? b.companies : []).filter((c) => c && c.telefone).slice(0, 300);
  if (!list.length) throw new Error("Selecione empresas com telefone.");
  const batch = `CNAE · ${(b.label || list[0].atividade || "empresas").slice(0, 40)} · ${new Date().toLocaleDateString("pt-BR")}`;
  let sites = 0, semWhatsapp = 0;
  const leads = [];
  // Confere no WhatsApp quais telefones existem de verdade (celular ou fixo com WhatsApp Business)
  const wa = await resolveWhatsappMany(list.map((c) => [c.telefone, c.telefone2]));
  for (const [i, c] of list.entries()) {
    const name = (c.nomeFantasia || c.razaoSocial || "").replace(/^[\d.\-/\s]+/, "").trim();
    if (!name) continue;
    const mobile = wa[i];
    if (!mobile) { semWhatsapp++; continue; } // sem WhatsApp: não cria site nem lead
    const p: PlaceResult = {
      placeId: "", name, address: [c.logradouro, c.bairro].filter(Boolean).join(", "), phone: c.telefone, whatsapp: mobile, website: c.siteProvavel || "",
      rating: null, ratingCount: null, category: c.atividade || "", hours: [], semSite: !c.siteProvavel, socialOnly: false, mobile: mobile.length === 13, photo: "",
    };
    p.score = opportunity(p).score;
    let link = "";
    if (!c.siteProvavel || plat) {
      const r = await createSiteFromPlace(p, c.cidade ? c.cidade.charAt(0) + c.cidade.slice(1).toLowerCase() : "", { batch, contactName: c.dono, owners: c.socios, funnel: plat ? "plataforma" : undefined, verified: true }).catch(() => null);
      if (r) { sites += r.created ? 1 : 0; link = siteUrl(r.site.slug); }
    }
    leads.push({ name: c.dono || (c.socios?.length === 1 ? c.socios[0] : ""), phone: mobile, email: c.email, company: name, cnpj: c.cnpj, city: c.cidade, uf: c.uf,
      extra: { cidade: c.cidade, empresa: name, dono: c.dono || "", socios: (c.socios ?? []).join(", "), quem: whoToAsk({ content: { contactName: c.dono, owners: c.socios } }), site_atual: c.siteProvavel || "", ...(link ? { link_site: link } : {}) } });
  }
  const imp = await importLeads(leads, "cnae");
  const disp = b.dispatch ? await dispatchSites({ batch, funnel: plat ? "plataforma" : "site" }).catch((e) => ({ error: (e as Error).message, total: 0 })) : null;
  return { funnel: plat ? "plataforma" : "site", batch, sites, semWhatsapp, leads: imp.created, dispatched: disp && "total" in disp ? disp.total : 0, dispatchError: disp && "error" in disp ? disp.error : "" };
}, { module: "prospeccao" });

import { api, body } from "@/lib/api";
import { createSiteFromPlace, dispatchSites, siteUrl } from "@/lib/sites";
import { importLeads } from "@/lib/prospect";
import { opportunity, type PlaceResult } from "@/lib/places";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Oferecer site para UM número: cria a prévia do site com o nome e o ramo da empresa, guarda o lead
// e (se pedido) já manda a abertura do Funil Site pelo WhatsApp. A IA continua a conversa e envia a prévia.
export const POST = api(async (req, _ctx, app) => {
  if (!app.modules.includes("sites") && !app.isMasterOrg) throw new Error("A criação de sites faz parte do módulo Clientes de Sites.");
  const b = await body<{ phone?: string; company?: string; segment?: string; city?: string; contact?: string; dispatch?: boolean }>(req);
  let phone = String(b.phone ?? "").replace(/\D/g, "");
  if (phone.length === 10 || phone.length === 11) phone = `55${phone}`;
  if (phone.length < 12) throw new Error("Informe o WhatsApp com DDD (ex.: 71 99999-9999).");
  const company = String(b.company ?? "").trim().slice(0, 80);
  if (!company) throw new Error("Informe o nome da empresa.");
  const segment = String(b.segment ?? "").trim().slice(0, 80);
  const city = String(b.city ?? "").trim().slice(0, 60);
  const contact = String(b.contact ?? "").trim().slice(0, 60);
  const p: PlaceResult = { placeId: "", name: company, address: "", phone, whatsapp: phone, website: "", rating: null, ratingCount: null, category: segment, hours: [], semSite: true, socialOnly: false, mobile: phone.length === 13, photo: "" };
  p.score = opportunity(p).score;
  const batch = `Individual · ${company.slice(0, 40)} · ${new Date().toLocaleDateString("pt-BR")}`;
  const r = await createSiteFromPlace(p, city, { batch, contactName: contact || undefined, funnel: "site" });
  const previa = siteUrl(r.site.slug);
  await importLeads([{ name: contact, phone, company, city, extra: { empresa: company, quem: contact || "o responsável", link_site: previa, segmento: segment } }], "individual").catch(() => null);
  let sent = false;
  if (b.dispatch) { await dispatchSites({ siteIds: [r.site.id], funnel: "site", minDelay: 1, maxDelay: 5, resend: true }); sent = true; }
  return { id: r.site.id, previa, sent };
}, { module: "prospeccao" });

import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createSiteFromPlace, siteUrl } from "@/lib/sites";
import type { PlaceResult } from "@/lib/places";

export const maxDuration = 26;

// Importa empresas SEM SITE: cria o site no ar (/s/:slug) e o lead na Prospecção (com {cidade}, {nota}, {link_site})
export const POST = api(async (req) => {
  const { places, cidade, niche, batch } = await body<{ places: PlaceResult[]; cidade?: string; niche?: string; batch?: string }>(req);
  if (!Array.isArray(places) || !places.length) throw new Error("Selecione as empresas.");
  const organizationId = currentOrgId();
  const city = String(cidade ?? "").replace(/\s+[A-Z]{2}$/, "").trim();
  const batchName = (batch ?? "").trim() || `${city || "Remessa"} · ${new Date().toLocaleDateString("pt-BR")}`;
  let created = 0, skipped = 0;
  const out: { id: string; name: string; url: string }[] = [];
  const started = Date.now();
  const one = async (place: PlaceResult) => {
    let p = place;
    // perto do limite de tempo da função: cria sem baixar a foto do Google
    const r = await createSiteFromPlace(Date.now() - started > 15000 ? { ...p, photo: "" } : p, city, { niche, batch: batchName })
      .catch((e) => (/não tem WhatsApp/.test((e as Error).message) ? null : createSiteFromPlace({ ...p, photo: "" }, city, { niche, batch: batchName }).catch(() => null)));
    if (!r) { skipped++; return; }
    p = { ...p, whatsapp: r.site.whatsapp || p.whatsapp };
    if (r.created) created++;
    const url = siteUrl(r.site.slug);
    if (p.whatsapp) {
      const extra = { cidade: city, nota: p.rating ? p.rating.toLocaleString("pt-BR") : "", link_site: url, empresa: p.name, site_id: r.site.id, ...(p.lat && p.lng ? { lat: String(p.lat), lng: String(p.lng) } : {}) };
      await prisma.prospectLead.upsert({
        where: { organizationId_phone: { organizationId, phone: p.whatsapp } },
        create: { organizationId, phone: p.whatsapp, name: p.name, company: p.name, city, source: "google", extra },
        update: { extra, city },
      }).catch(() => null);
    }
    out.push({ id: r.site.id, name: r.site.name, url });
  };
  const list = places.slice(0, 60);
  for (let i = 0; i < list.length; i += 5) await Promise.all(list.slice(i, i + 5).map(one));
  return { created, total: out.length, sites: out, batch: batchName, semWhatsapp: skipped };
}, { module: ["sites", "prospeccao"] });

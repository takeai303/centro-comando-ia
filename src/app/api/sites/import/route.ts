import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { createSiteFromPlace, siteUrl } from "@/lib/sites";
import type { PlaceResult } from "@/lib/places";

export const maxDuration = 26;

// Importa empresas SEM SITE: cria o site no ar (/s/:slug) e o lead na Prospecção (com {cidade}, {nota}, {link_site})
export const POST = api(async (req) => {
  const { places, cidade } = await body<{ places: PlaceResult[]; cidade?: string }>(req);
  if (!Array.isArray(places) || !places.length) throw new Error("Selecione as empresas.");
  const organizationId = currentOrgId();
  const city = String(cidade ?? "").replace(/\s+[A-Z]{2}$/, "").trim();
  let created = 0;
  const out = [];
  for (const p of places.slice(0, 200)) {
    const r = await createSiteFromPlace(p, city);
    if (r.created) created++;
    const url = siteUrl(r.site.slug);
    if (p.whatsapp) {
      const extra = { cidade: city, nota: p.rating ? p.rating.toLocaleString("pt-BR") : "", link_site: url, empresa: p.name, site_id: r.site.id };
      await prisma.prospectLead.upsert({
        where: { organizationId_phone: { organizationId, phone: p.whatsapp } },
        create: { organizationId, phone: p.whatsapp, name: p.name, company: p.name, city, source: "google", extra },
        update: { extra, city },
      });
    }
    out.push({ id: r.site.id, name: r.site.name, url });
  }
  return { created, total: out.length, sites: out };
}, { module: ["sites", "prospeccao"] });

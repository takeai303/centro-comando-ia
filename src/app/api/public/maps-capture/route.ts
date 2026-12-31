import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma, logActivity } from "@/lib/db";
import { withOrg, currentOrgId } from "@/lib/context";
import { getConfig } from "@/lib/settings";
import { createSiteFromPlace, attachPlacePhotos, enrichSite, siteUrl } from "@/lib/sites";
import { opportunity, type PlaceResult } from "@/lib/places";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Item = { lat?: number | null; lng?: number | null; photos?: string[]; name?: string; phone?: string; rating?: number | null; ratingCount?: number | null; category?: string; address?: string; website?: string; placeId?: string; url?: string };
const SOCIAL = /instagram\.com|facebook\.com|fb\.com|wa\.me|whatsapp\.com|linktr\.ee|tiktok\.com/i;
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Recebe as empresas capturadas pela extensão do Chrome no Google Maps (até 20 por envio)
export async function POST(req: Request) {
  const token = req.headers.get("x-scala-token") ?? "";
  const orgId = token.split(".")[0];
  if (!orgId || !token.includes(".")) return NextResponse.json({ error: "Token inválido. Baixe a extensão de novo no painel." }, { status: 401 });
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { id: true, status: true, modules: true, isMaster: true } }).catch(() => null);
  if (!org) return NextResponse.json({ error: "Conta não encontrada." }, { status: 401 });
  if (org.status !== "ACTIVE") return NextResponse.json({ error: "Seu painel está bloqueado. Regularize o pagamento para continuar." }, { status: 403 });
  return withOrg(orgId, async () => {
    const cfg = await getConfig();
    if (!cfg.MAPS_EXT_TOKEN || !same(cfg.MAPS_EXT_TOKEN, token)) return NextResponse.json({ error: "Token inválido. Baixe a extensão de novo no painel." }, { status: 401 });
    const mods = Array.isArray(org.modules) ? (org.modules as string[]) : [];
    const b = (await req.json().catch(() => ({}))) as { query?: string; createSites?: boolean; items?: Item[] };
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 20);
    const query = String(b.query ?? "").trim();
    const city = (query.match(/\s(?:em|no|na)\s+(.+)$/i)?.[1] ?? "").replace(/\s+[A-Z]{2}$/, "").trim().slice(0, 80);
    const canSites = false; // criação de site pelo Google desligada
    void mods; void b.createSites;
    const batch = `Maps · ${query || "captura"} · ${new Date().toLocaleDateString("pt-BR")}`;
    const organizationId = currentOrgId();
    let leads = 0, sites = 0;
    const started = Date.now();
    // Confere no WhatsApp quais telefones existem de verdade (celular ou fixo com WhatsApp Business)
    const { resolveWhatsappMany } = await import("@/lib/sites");
    const waList = await resolveWhatsappMany(items.map((it) => [String(it.phone ?? "")]));
    for (const [idx, it] of items.entries()) {
      const name = String(it.name ?? "").trim().slice(0, 120);
      if (!name) continue;
      const phone = String(it.phone ?? "");
      const whatsapp = waList[idx] || "";
      const website = String(it.website ?? "").trim();
      const p: PlaceResult = {
        placeId: String(it.placeId ?? ""), name, address: String(it.address ?? "").slice(0, 200), phone, whatsapp, website,
        rating: typeof it.rating === "number" ? it.rating : null, ratingCount: typeof it.ratingCount === "number" ? it.ratingCount : null,
        category: String(it.category ?? "").slice(0, 80), hours: [], semSite: !website, socialOnly: Boolean(website) && SOCIAL.test(website),
        mobile: whatsapp.length === 13,
        lat: typeof it.lat === "number" && Math.abs(it.lat) <= 90 ? it.lat : null, lng: typeof it.lng === "number" && Math.abs(it.lng) <= 180 ? it.lng : null,
        // Fotos do perfil do Google Meu Negócio capturadas pela extensão (até 6; a 1ª vira a capa/logo)
        ...(() => { const ph = (Array.isArray(it.photos) ? it.photos : []).map(String).filter((u) => /^https:\/\/[^/]*(googleusercontent\.com|ggpht\.com)\//.test(u)).slice(0, 6); return { photo: ph[0] ?? "", photos: ph }; })(),
      };
      const op = opportunity(p);
      p.score = op.score;
      let link = "";
      let siteId = "";
      if (canSites && (p.semSite || p.socialOnly) && whatsapp) {
        const ex = !p.placeId ? await prisma.siteClient.findFirst({ where: { organizationId, whatsapp } }) : null;
        if (Date.now() - started > 40000) { p.photo = ""; p.photos = []; } // perto do limite de tempo: cria sem fotos
        const r = ex ? { site: ex, created: false } : await createSiteFromPlace(p, city, { batch, verified: true }).catch(() => null);
        if (r && !r.created && p.photos?.length && Date.now() - started < 40000) await attachPlacePhotos(r.site, p.photos).catch(() => 0);
        if (r && !r.created) await enrichSite(r.site, p).catch(() => null);
        if (r) { link = siteUrl(r.site.slug); siteId = r.site.id; if (r.created) sites++; }
      }
      if (!whatsapp) continue;
      const extra = { cidade: city, nota: p.rating ? p.rating.toLocaleString("pt-BR") : "", empresa: name, categoria: p.category, endereco: p.address, site_atual: website, ...(link ? { link_site: link, site_id: siteId } : {}) };
      await prisma.prospectLead.upsert({
        where: { organizationId_phone: { organizationId, phone: whatsapp } },
        create: { organizationId, phone: whatsapp, name, company: name, city, source: "maps", extra },
        update: { extra, city },
      }).then(() => leads++).catch(() => null);
    }
    await logActivity("prospeccao", `🗺️ Captura do Google Maps${query ? ` (${query})` : ""}: ${leads} leads${sites ? `, ${sites} prévias de site` : ""}`);
    return NextResponse.json({ ok: true, leads, sites });
  });
}

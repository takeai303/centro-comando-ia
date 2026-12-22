import { api } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId, withSystem } from "@/lib/context";
import { ufFromPhone, UFS } from "@/lib/ddd";

export const dynamic = "force-dynamic";

/* eslint-disable @typescript-eslint/no-explicit-any */
type St = { leads: number; live: number; sales: number; revenue: number; prospects: number; clients: number; affiliates: number };

const planLabel = (value: number, product: string) => {
  const v = Math.round(value * 100) / 100;
  if (v === 29.9) return "Essencial 1º mês";
  if (v === 97) return "Essencial";
  if (v === 497) return "Negócio";
  if (v === 797) return "Agência";
  if (v === 3997) return "Mentoria";
  if (v === 10846) return "Mentoria Lancha";
  if (v === 9.9) return "Scripts";
  return (product || "Outros").slice(0, 22);
};
const SOURCE: Record<string, string> = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook" };

// Mapa ao vivo do Centro de Comando: leads, atendimentos, vendas, prospecção, clientes e afiliados por estado
export const GET = api(async (_req, _ctx, app) => {
  const org = currentOrgId();
  const now = Date.now();
  const since = new Date(now - 30 * 86400_000);
  const states: Record<string, St> = Object.fromEntries(UFS.map((u) => [u, { leads: 0, live: 0, sales: 0, revenue: 0, prospects: 0, clients: 0, affiliates: 0 }]));
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(now - (29 - i) * 86400_000); return { day: d.toISOString().slice(0, 10), leads: 0, revenue: 0 }; });
  const dayIdx = (d: Date) => days.findIndex((x) => x.day === d.toISOString().slice(0, 10));

  const [contacts, live, sales, prospects, sellers] = await Promise.all([
    prisma.contact.findMany({ where: { organizationId: org, createdAt: { gte: since } }, select: { phone: true, channel: true, origin: true, tags: true, createdAt: true }, take: 8000 }),
    prisma.contact.findMany({ where: { organizationId: org, lastMessageAt: { gte: new Date(now - 10 * 60_000) } }, select: { id: true, name: true, phone: true, channel: true }, take: 50 }),
    prisma.sale.findMany({ where: { organizationId: org, createdAt: { gte: since } }, select: { value: true, product: true, buyerPhone: true, buyerName: true, status: true, sellerId: true, createdAt: true }, take: 5000 }),
    prisma.prospectLead.findMany({ where: { organizationId: org }, select: { uf: true, phone: true }, take: 20000 }).catch(() => [] as { uf: string; phone: string }[]),
    prisma.seller.findMany({ where: { organizationId: org }, select: { id: true, name: true, whatsapp: true } }),
  ]);

  const sources: Record<string, number> = {};
  for (const c of contacts) {
    const uf = ufFromPhone(c.phone);
    if (uf) states[uf].leads++;
    const i = dayIdx(c.createdAt); if (i >= 0) days[i].leads++;
    const tags = Array.isArray(c.tags) ? (c.tags as string[]) : [];
    const src = tags.includes("Comentou no Instagram") ? "Comentários" : tags.includes("Prospecção") ? "Prospecção" : /site|funil/i.test(c.origin) ? "Site / Funil" : SOURCE[c.channel] ?? "Outros";
    sources[src] = (sources[src] ?? 0) + 1;
  }
  const liveList = live.map((c) => ({ id: c.id, name: c.name || c.phone || "Cliente", uf: ufFromPhone(c.phone), channel: SOURCE[c.channel] ?? c.channel }));
  for (const l of liveList) if (l.uf) states[l.uf].live++;

  const plans: Record<string, number> = {};
  const bySeller: Record<string, number> = {};
  const recentSales: { uf: string; value: number; name: string; at: string }[] = [];
  for (const s of sales) {
    if (s.status !== "approved") continue;
    const uf = ufFromPhone(s.buyerPhone);
    if (uf) { states[uf].sales++; states[uf].revenue += s.value; }
    const i = dayIdx(s.createdAt); if (i >= 0) days[i].revenue += s.value;
    const p = planLabel(s.value, s.product); plans[p] = (plans[p] ?? 0) + s.value;
    const who = s.sellerId ? sellers.find((x) => x.id === s.sellerId)?.name ?? "Vendedor" : "IA / Direto";
    bySeller[who] = (bySeller[who] ?? 0) + s.value;
    if (now - s.createdAt.getTime() < 6 * 3600_000) recentSales.push({ uf, value: s.value, name: (s.buyerName || "").split(" ")[0], at: s.createdAt.toISOString() });
  }
  for (const p of prospects) { const uf = (p.uf || ufFromPhone(p.phone)).toUpperCase(); if (states[uf]) states[uf].prospects++; }
  for (const s of sellers) { const uf = ufFromPhone(s.whatsapp); if (uf) states[uf].affiliates++; }
  // Matriz: assinantes do painel por estado
  if (app.isMasterOrg || (app.isSuperAdmin && !app.impersonating)) {
    const orgs = await withSystem(() => prisma.organization.findMany({ where: { isMaster: false }, select: { phone: true } })).catch(() => [] as { phone: string }[]);
    for (const o of orgs) { const uf = ufFromPhone(o.phone); if (uf) states[uf].clients++; }
  }

  const totals = {
    leads: contacts.length,
    live: liveList.length,
    sales: sales.filter((s) => s.status === "approved").length,
    revenue: sales.filter((s) => s.status === "approved").reduce((t, s) => t + s.value, 0),
  };
  return {
    totals, days, states, live: liveList, recentSales,
    sources: Object.entries(sources).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value })),
    plans: Object.entries(plans).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value })),
    ranking: Object.entries(bySeller).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name, value })),
    master: Boolean(app.isMasterOrg),
  };
}, { module: "crm" });

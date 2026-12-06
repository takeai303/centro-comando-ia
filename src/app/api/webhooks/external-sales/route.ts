import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { withOrg } from "@/lib/context";
import { getConfig } from "@/lib/settings";
import { parseSale, recordExternalSale } from "@/lib/sales";
import { withSystem } from "@/lib/context";
import { renewClient } from "@/lib/subscription";
import { logActivity } from "@/lib/db";

export const dynamic = "force-dynamic";

// Webhook universal de vendas externas: Hotmart (PURCHASE_APPROVED) e PerfectPay (approved)
export async function POST(req: Request) {
  const url = new URL(req.url);
  const orgId = url.searchParams.get("org");
  const token = url.searchParams.get("token");
  if (!orgId) return NextResponse.json({ error: "org ausente" }, { status: 400 });
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { id: true, isMaster: true } });
  if (!org) return NextResponse.json({ error: "organização inválida" }, { status: 404 });
  const raw = await req.text();
  let body: unknown = {};
  try { body = JSON.parse(raw); } catch { body = Object.fromEntries(new URLSearchParams(raw)); }
  return withOrg(org.id, async () => {
    const cfg = await getConfig();
    if (!cfg.EXTERNAL_SALES_TOKEN || cfg.EXTERNAL_SALES_TOKEN !== token) return NextResponse.json({ error: "token inválido" }, { status: 401 });
    await prisma.webhookEvent.create({ data: { organizationId: org.id, source: "EXTERNAL_SALES", event: String((body as { event?: string }).event ?? (body as { sale_status_enum_key?: string }).sale_status_enum_key ?? "unknown"), payload: body as never } }).catch(() => {});
    const p = parseSale(body);
    if (!p) return NextResponse.json({ ok: true, ignored: "formato não reconhecido" });
    const result = await recordExternalSale(p, body);
    // Venda do PAINEL na Matriz (Hotmart/PerfectPay): renova sozinho o cliente com o mesmo e-mail (+30 dias ou +1 ano)
    if (org.isMaster && p.approved && p.buyerEmail) {
      const tag = `[venda ${p.platform} ${p.externalId}]`;
      const done = await prisma.activityLog.findFirst({ where: { organizationId: org.id, message: { contains: tag } } });
      const client = done ? null : await withSystem(() => prisma.user.findUnique({ where: { email: p.buyerEmail }, include: { organization: true } }));
      if (client && !client.organization.isMaster) {
        const plan = /anual|annual|12\s*meses|1\s*ano|yearly/i.test(p.product) ? "anual" : "mensal";
        await withSystem(() => renewClient(client.organizationId, plan, `${p.platform} ${p.product}`));
        await logActivity("admin", `Assinatura renovada automaticamente: ${client.organization.name} (${plan}) ${tag}`);
      }
    }
    return NextResponse.json(result);
  });
}

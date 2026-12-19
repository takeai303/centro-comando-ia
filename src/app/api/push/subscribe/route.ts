import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Registra este aparelho (PC, celular, tablet) para receber o aviso de venda
export const POST = api(async (req, _ctx, app) => {
  const b = await body<{ endpoint?: string; keys?: { p256dh?: string; auth?: string } }>(req);
  if (!b.endpoint || !/^https:\/\//.test(b.endpoint)) throw new Error("Inscrição inválida.");
  const data = { organizationId: currentOrgId(), userId: app.userId, p256dh: b.keys?.p256dh ?? "", auth: b.keys?.auth ?? "", userAgent: (req.headers.get("user-agent") ?? "").slice(0, 200) };
  // O mesmo aparelho pode trocar de conta: remove a inscrição antiga (de qualquer empresa) antes de salvar
  const { withSystem } = await import("@/lib/context");
  await withSystem(() => prisma.pushSubscription.deleteMany({ where: { endpoint: b.endpoint! } }));
  await prisma.pushSubscription.create({ data: { ...data, endpoint: b.endpoint } });
  return { ok: true };
});

// Painel aberto neste aparelho (a cada 30 s enquanto a tela está visível)
export const PATCH = api(async (req) => {
  const b = await body<{ endpoint?: string; active?: boolean }>(req);
  if (b.endpoint) await prisma.pushSubscription.updateMany({ where: { endpoint: b.endpoint }, data: { activeAt: b.active === false ? null : new Date() } });
  return { ok: true };
});

export const DELETE = api(async (req) => {
  const b = await body<{ endpoint?: string }>(req);
  if (b.endpoint) await prisma.pushSubscription.deleteMany({ where: { endpoint: b.endpoint } });
  return { ok: true };
});

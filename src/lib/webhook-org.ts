import { prisma } from "./db";
import { masterOrgId } from "./auth";
import { withSystem } from "./context";
import { decrypt } from "./crypto";

// Organização dona do webhook: ?org=<id> na URL (padrão) ou a Matriz para URLs antigas
export async function orgFromQuery(req: Request): Promise<string | null> {
  const id = new URL(req.url).searchParams.get("org");
  if (!id) return masterOrgId();
  const org = await prisma.organization.findUnique({ where: { id }, select: { id: true, status: true } });
  return org ? org.id : null;
}

// Para webhooks de app Meta compartilhado: encontra a organização pelo Instagram Business ID
export async function orgByInstagramId(igId: string): Promise<string | null> {
  const row = await withSystem(() => prisma.setting.findFirst({ where: { key: "INSTAGRAM_BUSINESS_ID", value: igId } }));
  return row?.organizationId ?? null;
}

// Facebook Messenger: organização pela Página
export async function orgByFacebookPageId(pageId: string): Promise<string | null> {
  const row = await withSystem(() => prisma.setting.findFirst({ where: { key: "FB_PAGE_ID", value: pageId } }));
  return row?.organizationId ?? null;
}

export async function orgByVerifyToken(token: string): Promise<string | null> {
  const rows = await withSystem(() => prisma.setting.findMany({ where: { key: "META_WEBHOOK_VERIFY_TOKEN" } }));
  for (const r of rows) {
    try {
      if ((r.secret ? decrypt(r.value) : r.value) === token) return r.organizationId;
    } catch {
      /* ignore */
    }
  }
  return null;
}

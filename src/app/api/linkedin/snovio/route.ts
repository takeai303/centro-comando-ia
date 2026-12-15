import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { saveSettings } from "@/lib/settings";
import { snovLists } from "@/lib/snovio";
import { pushToSnov } from "@/lib/linkedin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Listas do Snov.io (para escolher a da campanha)
export const GET = api(async () => ({ lists: await snovLists() }), { module: "marketing" });

// Salva a lista/auto e/ou manda pessoas para o Snov.io ({ ids } ou { all: true } = todas que ainda não foram)
export const POST = api(async (req) => {
  const b = await body<{ listId?: string; auto?: boolean; ids?: string[]; all?: boolean }>(req);
  if (b.listId !== undefined || b.auto !== undefined) await saveSettings({ ...(b.listId !== undefined ? { SNOVIO_LIST_ID: String(b.listId) } : {}), ...(b.auto !== undefined ? { SNOVIO_AUTO: b.auto ? "on" : "off" } : {}) });
  if (!b.ids?.length && !b.all) return { ok: true };
  const where = b.all ? { organizationId: currentOrgId(), status: { in: ["novo", "convite", "ativo"] }, profileUrl: { not: "" } } : { organizationId: currentOrgId(), id: { in: b.ids } };
  const leads = await prisma.linkedinLead.findMany({ where, take: 500 });
  let sent = 0; const erros: string[] = [];
  for (const l of leads) { try { await pushToSnov(l.id); sent++; } catch (e) { erros.push((e as Error).message); if (erros.length > 3) break; } }
  return { sent, erros };
}, { module: "marketing" });

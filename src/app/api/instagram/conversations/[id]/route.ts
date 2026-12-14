import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { conversationMessages } from "@/lib/instagram-login";
import { sendDirect } from "@/lib/meta";
import { addMessage } from "@/lib/crm";

export const dynamic = "force-dynamic";

export const GET = api(async (_req, ctx) => {
  const { id } = await ctx.params;
  return conversationMessages(id);
}, { module: "instagram" });

// Responder pelo painel (registra no CRM como atendente humano)
export const POST = api(async (req, _ctx, app) => {
  const { userId, text } = await body<{ userId: string; text: string }>(req);
  if (!userId || !text?.trim()) throw new Error("Mensagem vazia.");
  await sendDirect(userId, text.trim());
  const c = await prisma.contact.findFirst({ where: { organizationId: currentOrgId(), channel: "instagram", externalId: userId } });
  if (c) await addMessage(c.id, { direction: "out", author: "human", text: text.trim(), senderName: app.name });
  return { ok: true };
}, { module: "instagram" });

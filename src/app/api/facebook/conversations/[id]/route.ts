import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { messengerMessages, sendMessenger } from "@/lib/facebook";
import { addMessage } from "@/lib/crm";

export const dynamic = "force-dynamic";

export const GET = api(async (_req, ctx) => messengerMessages((await ctx.params).id), { module: "instagram" });

export const POST = api(async (req, _ctx, app) => {
  const { userId, text } = await body<{ userId: string; text: string }>(req);
  if (!userId || !text?.trim()) throw new Error("Mensagem vazia.");
  await sendMessenger(userId, text.trim());
  const c = await prisma.contact.findFirst({ where: { organizationId: currentOrgId(), channel: "facebook", externalId: userId } });
  if (c) await addMessage(c.id, { direction: "out", author: "human", text: text.trim(), senderName: app.name });
  return { ok: true };
}, { module: "instagram" });

import { api } from "@/lib/api";
import { getEmail, listEmails } from "@/lib/email";
import { suggestEmailReply } from "@/lib/agents";
import { prisma } from "@/lib/db";

export const maxDuration = 60;

// IA lê os e-mails não lidos mais recentes e cria sugestões de resposta na fila
export const POST = api(async () => {
  const { items } = await listEmails("inbox", undefined, 15);
  const unread = items.filter((e) => e.unread).slice(0, 3);
  const existing = await prisma.approval.findMany({ where: { type: "EMAIL" }, select: { title: true }, take: 200, orderBy: { createdAt: "desc" } });
  let created = 0;
  for (const e of unread) {
    if (existing.some((x) => x.title === `Responder: ${e.subject}`)) continue;
    await suggestEmailReply(await getEmail(e.id));
    created++;
  }
  return { analisados: unread.length, sugestoes: created };
}, { module: "emails" });

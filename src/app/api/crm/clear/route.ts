import { api, body } from "@/lib/api";
import { prisma, logActivity } from "@/lib/db";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Limpar CRM (definitivo): apaga todas as conversas e contatos desta conta. Só o dono da conta ou o Super Admin, digitando APAGAR.
export const POST = api(async (req, _ctx, app) => {
  const b = await body<{ confirm?: string }>(req);
  if (!(app.isSuperAdmin && !app.impersonating) && app.role !== "cliente") throw new Error("Só o dono da conta pode limpar o CRM.");
  if (String(b.confirm ?? "").trim().toUpperCase() !== "APAGAR") throw new Error("Digite APAGAR para confirmar.");
  const organizationId = currentOrgId();
  const msgs = await prisma.chatMessage.deleteMany({ where: { organizationId } });
  const contacts = await prisma.contact.deleteMany({ where: { organizationId } });
  await logActivity("crm", `🗑️ CRM limpo: ${contacts.count} contatos e ${msgs.count} mensagens apagados`, "warn");
  return { ok: true, contatos: contacts.count, mensagens: msgs.count };
}, { module: "crm" });

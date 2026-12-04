import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getConfig, saveSettings } from "@/lib/settings";
import { currentOrgId } from "@/lib/context";

export const dynamic = "force-dynamic";

// Dados do contador + login de acesso restrito (perfil Contador, somente leitura)
export const GET = api(async () => {
  const c = await getConfig();
  const user = await prisma.user.findFirst({ where: { organizationId: currentOrgId(), role: "contador" }, select: { id: true, email: true, createdAt: true } });
  return { name: c.ACCOUNTANT_NAME, office: c.ACCOUNTANT_OFFICE, email: c.ACCOUNTANT_EMAIL, whatsapp: c.ACCOUNTANT_WHATSAPP, login: user };
}, { module: ["infinitepay", "financeiro"] });

export const POST = api(async (req) => {
  const b = await body<{ name?: string; office?: string; email?: string; whatsapp?: string }>(req);
  await saveSettings({
    ACCOUNTANT_NAME: b.name, ACCOUNTANT_OFFICE: b.office, ACCOUNTANT_EMAIL: b.email?.trim().toLowerCase(),
    ACCOUNTANT_WHATSAPP: b.whatsapp !== undefined ? b.whatsapp.replace(/\D/g, "") : undefined,
  });
  return { ok: true };
}, { module: ["infinitepay", "financeiro"] });

import crypto from "node:crypto";
import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { ensureTags, stageFor, alert } from "@/lib/crm";

// Lead cadastrado manualmente
export const POST = api(async (req) => {
  const b = await body<{ name: string; phone?: string; email?: string; procedure?: string; tags?: string[]; stageId?: string; origin?: string }>(req);
  if (!b.name?.trim()) throw new Error("Informe o nome do paciente.");
  const phone = (b.phone ?? "").replace(/\D/g, "");
  const st = b.stageId ? { id: b.stageId } : await stageFor("new");
  const c = await prisma.contact.create({
    data: {
      organizationId: currentOrgId(),
      name: b.name.trim(),
      phone,
      channel: phone ? "whatsapp" : "manual",
      externalId: phone ? `${phone}@s.whatsapp.net` : `manual_${crypto.randomUUID()}`,
      procedure: b.procedure ?? "",
      email: (b.email ?? "").trim(),
      tags: await ensureTags(b.tags ?? []),
      stageId: st.id,
      origin: b.origin || "Orgânico / Direto",
    },
  });
  await alert(`Novo lead cadastrado: ${c.name}`, "lead");
  return c;
}, { module: "crm" });

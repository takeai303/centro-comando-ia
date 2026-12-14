import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { agentLimitInfo } from "@/lib/ai-agents";


const okAvatar = (v?: string) => (v && (/^face:\d{1,2}$/.test(v) || (/^data:image\/(png|jpe?g|webp);base64,/.test(v) && v.length < 400_000)) ? v : "");

export const dynamic = "force-dynamic";

export const GET = api(async () => prisma.aiAgent.findMany({ where: { organizationId: currentOrgId() }, orderBy: { createdAt: "asc" } }), { module: "agentes" });

export const POST = api(async (req, _ctx, app) => {
  const b = await body<{ name: string; type?: string; prompt?: string; voiceId?: string; avatarUrl?: string }>(req);
  if (!b.name?.trim()) throw new Error("Dê um nome ao agente.");
  const lim = await agentLimitInfo(app.isSuperAdmin && !app.impersonating);
  if (lim.limit && lim.used >= lim.limit) throw new Error(`Seu plano permite ${lim.limit} agente${lim.limit > 1 ? "s" : ""} de IA. Faça o upgrade em Meu Plano para criar mais.`);
  return prisma.aiAgent.create({ data: { organizationId: currentOrgId(), name: b.name.trim().slice(0, 60), type: b.type === "sdr" || b.type === "rh" ? b.type : "receptivo", prompt: b.prompt ?? "", voiceId: b.voiceId ?? "", avatarUrl: okAvatar(b.avatarUrl) } });
}, { module: "agentes" });

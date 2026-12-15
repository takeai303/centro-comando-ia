import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { addLiLeads, fillLi, liSteps, saveLiSteps, LI_DEFAULT, type LiStep } from "@/lib/linkedin";
import { getConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const GET = api(async () => {
  const steps = await liSteps();
  const list = await prisma.linkedinLead.findMany({ where: { organizationId: currentOrgId() }, orderBy: [{ nextAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], take: 1000 });
  const cfg = await getConfig();
  const snov = { configured: Boolean(cfg.SNOVIO_CLIENT_ID && cfg.SNOVIO_CLIENT_SECRET), listId: cfg.SNOVIO_LIST_ID || "", auto: cfg.SNOVIO_AUTO === "on" };
  return { snov, steps, defaults: LI_DEFAULT, leads: list.map((l) => ({ ...l, stepTitle: steps[l.step]?.title ?? "", message: fillLi(steps[l.step]?.text ?? "", l.name, l.company) })) };
}, { module: "marketing" });

export const POST = api(async (req) => {
  const b = await body<{ text?: string; steps?: LiStep[] }>(req);
  if (b.steps) return { steps: await saveLiSteps(b.steps) };
  return addLiLeads(b.text ?? "");
}, { module: "marketing" });

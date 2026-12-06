import { api } from "@/lib/api";
import { agentLimitInfo } from "@/lib/ai-agents";

export const dynamic = "force-dynamic";
export const GET = api(async (_req, _ctx, app) => agentLimitInfo(app.isSuperAdmin && !app.impersonating), { module: "agentes" });

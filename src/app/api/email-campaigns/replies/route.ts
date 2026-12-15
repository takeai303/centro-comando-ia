import { api } from "@/lib/api";
import { setupInbound } from "@/lib/email-replies";

export const dynamic = "force-dynamic";

// Liga a leitura de respostas na Brevo para o domínio de respostas da conta
export const POST = api(async (_req, _ctx, app) => setupInbound(app.orgId), { module: "marketing" });

import { api, body } from "@/lib/api";
import crypto from "node:crypto";
import { getConfig, saveSettings, appUrl } from "@/lib/settings";
import { currentOrgId } from "@/lib/context";
import { metaPagesList, metaPagesSelect } from "@/lib/meta-pages";

export const dynamic = "force-dynamic";

// Páginas disponíveis na conexão do Facebook e a que está ligada agora
export const GET = api(async (req) => {
  const cfg = await getConfig();
  // Dados para o Webhook no app da Meta (gera o token de verificação se ainda não existir)
  let verify = cfg.META_WEBHOOK_VERIFY_TOKEN;
  if (!verify) { verify = `scala-${crypto.randomBytes(9).toString("hex")}`; await saveSettings({ META_WEBHOOK_VERIFY_TOKEN: verify }); }
  return {
    current: cfg.FB_PAGE_ID || "", instagram: cfg.IG_USERNAME || "", pages: await metaPagesList().catch(() => []),
    webhook: { url: `${appUrl(req)}/api/webhooks/instagram?org=${currentOrgId()}`, token: verify },
  };
}, { module: ["instagram", "whatsapp"] });

export const POST = api(async (req) => {
  const b = await body<{ pageId?: string }>(req);
  return metaPagesSelect(String(b.pageId || ""));
}, { module: ["instagram", "whatsapp"] });

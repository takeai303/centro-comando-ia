import { api, body } from "@/lib/api";
import { metaStatus, metaSelectAccount, metaDisconnect, metaRedirect } from "@/lib/meta-ads";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => ({ ...(await metaStatus()), redirectUri: metaRedirect(req) }), { module: "marketing" });

// Escolhe a conta de anúncios
export const POST = api(async (req) => {
  const b = await body<{ accountId?: string }>(req);
  return { account: await metaSelectAccount(String(b.accountId || "")) };
}, { module: "marketing" });

// Desconecta (apaga só o token desta organização)
export const DELETE = api(async () => {
  await metaDisconnect();
  return { ok: true };
}, { module: "marketing" });

import { api } from "@/lib/api";
import { appUrl } from "@/lib/settings";
import { currentOrgId } from "@/lib/context";
import { getSyncToken, rotateSyncToken, webhookUrl } from "@/lib/infinitepay";

export const dynamic = "force-dynamic";

// URL + token da sincronização com o app/maquininha (mostrados em Configurações → InfinitePay)
export const GET = api(async (req) => ({
  syncUrl: `${appUrl(req)}/.netlify/functions/infinitepay-app-sync`,
  token: await getSyncToken(true),
  webhookUrl: webhookUrl(currentOrgId()),
}), { module: "infinitepay" });

export const POST = api(async (req) => ({ syncUrl: `${appUrl(req)}/.netlify/functions/infinitepay-app-sync`, token: await rotateSyncToken(), webhookUrl: webhookUrl(currentOrgId()) }), { module: "infinitepay" });

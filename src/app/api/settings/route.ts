import { api, body } from "@/lib/api";
import { getPublicSettings, saveSettings, SETTINGS, GROUPS, appUrl } from "@/lib/settings";
import { redirectUri } from "@/lib/oauth";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const base = appUrl(req);
  return {
    groups: GROUPS,
    defs: SETTINGS,
    values: await getPublicSettings(),
    urls: {
      asaasWebhook: `${base}/api/webhooks/asaas`,
      instagramWebhook: `${base}/api/webhooks/instagram`,
      googleRedirect: redirectUri("google", req),
      microsoftRedirect: redirectUri("microsoft", req),
    },
  };
});

export const POST = api(async (req) => {
  const { values } = await body<{ values: Record<string, string> }>(req);
  await saveSettings(values ?? {});
  return { ok: true, values: await getPublicSettings() };
});

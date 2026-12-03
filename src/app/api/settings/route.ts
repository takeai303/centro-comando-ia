import { api, body } from "@/lib/api";
import { getPublicSettings, saveSettings, SETTINGS, GROUPS, appUrl, GLOBAL_OAUTH } from "@/lib/settings";
import { redirectUri } from "@/lib/oauth";

export const dynamic = "force-dynamic";

export const GET = api(async (req, _ctx, app) => {
  const base = appUrl(req);
  const groups = GROUPS.filter((g) => !g.module || app.modules.includes(g.module));
  const msEnv = Boolean(GLOBAL_OAUTH.microsoft().clientId && GLOBAL_OAUTH.microsoft().clientSecret);
  const defs = SETTINGS.filter((d) => groups.some((g) => g.id === d.group)).map((d) =>
    msEnv && ["MS_CLIENT_ID", "MS_CLIENT_SECRET", "MS_TENANT"].includes(d.key) ? { ...d, hidden: true } : d
  );
  return {
    groups,
    defs,
    values: await getPublicSettings(),
    oauth: {
      googleReady: Boolean(GLOBAL_OAUTH.google().clientId && GLOBAL_OAUTH.google().clientSecret),
      microsoftEnv: msEnv,
    },
    isSuperAdmin: app.isSuperAdmin && !app.impersonating,
    urls: {
      asaasWebhook: `${base}/api/webhooks/asaas?org=${app.orgId}`,
      instagramWebhook: `${base}/api/webhooks/instagram?org=${app.orgId}`,
      googleRedirect: redirectUri("google", req),
      microsoftRedirect: redirectUri("microsoft", req),
    },
  };
});

export const POST = api(async (req) => {
  const { values } = await body<{ values: Record<string, string> }>(req);
  // Tokens OAuth não podem ser gravados manualmente pelo navegador
  const blocked = ["GOOGLE_REFRESH_TOKEN", "GOOGLE_ACCOUNT_EMAIL", "MS_REFRESH_TOKEN", "MS_ACCOUNT_EMAIL"];
  const clean = Object.fromEntries(Object.entries(values ?? {}).filter(([k]) => !blocked.includes(k)));
  await saveSettings(clean);
  return { ok: true, values: await getPublicSettings() };
});

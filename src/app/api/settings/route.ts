import { validationKey } from "@/lib/asaas-validate";
import { externalWebhookToken } from "@/lib/sales";
import { api, body } from "@/lib/api";
import { getPublicSettings, saveSettings, SETTINGS, GROUPS, appUrl, GLOBAL_OAUTH } from "@/lib/settings";
import { redirectUri } from "@/lib/oauth";
import type { AppContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

const isSA = (app: AppContext) => app.isSuperAdmin && !app.impersonating;

function visibleGroups(app: AppContext, page?: string) {
  return GROUPS.filter((g) => {
    if (g.page === "interno") return false;
    if (page ? g.page !== page : g.page) return false;
    if (g.superAdminOnly) return isSA(app);
    const mods = g.module ? (Array.isArray(g.module) ? g.module : [g.module]) : [];
    return !mods.length || mods.some((m) => app.modules.includes(m));
  });
}

export const GET = api(async (req, _ctx, app) => {
  const base = appUrl(req);
  const page = new URL(req.url).searchParams.get("page") ?? undefined;
  const groups = visibleGroups(app, page);
  const msEnv = Boolean(GLOBAL_OAUTH.microsoft().clientId && GLOBAL_OAUTH.microsoft().clientSecret);
  const defs = SETTINGS.filter((d) => groups.some((g) => g.id === d.group)).map((d) =>
    (msEnv && ["MS_CLIENT_ID", "MS_CLIENT_SECRET", "MS_TENANT"].includes(d.key)) || (d.advanced && !isSA(app)) ? { ...d, hidden: true } : d
  );
  const pub = await getPublicSettings();
  const values = Object.fromEntries(Object.entries(pub.values).filter(([k]) => defs.some((d) => d.key === k)));
  return {
    groups,
    defs,
    values,
    globalAllowed: pub.globalAllowed,
    oauth: {
      googleReady: Boolean(GLOBAL_OAUTH.google().clientId && GLOBAL_OAUTH.google().clientSecret),
      microsoftEnv: msEnv,
    },
    isSuperAdmin: isSA(app),
    urls: {
      asaasWebhook: `${base}/api/webhooks/asaas?org=${app.orgId}`,
      asaasValidation: `${base}/api/webhooks/asaas-validate?org=${app.orgId}&k=${validationKey(app.orgId)}`,
      asaasFunction: `${base}/.netlify/functions/asaas-webhook?org=${app.orgId}`,
      externalSales: `${base}/.netlify/functions/external-sales-webhook?org=${app.orgId}&token=${await externalWebhookToken()}`,
      instagramWebhook: `${base}/api/webhooks/instagram?org=${app.orgId}`,
      googleRedirect: redirectUri("google", req),
      microsoftRedirect: redirectUri("microsoft", req),
    },
  };
});

export const POST = api(async (req, _ctx, app) => {
  const { values } = await body<{ values: Record<string, string> }>(req);
  // Só aceita campos de grupos que este usuário pode ver (bloqueia tokens OAuth, dados internos e Evolution para clientes)
  const allowed = new Set(
    SETTINGS.filter((d) => !d.hidden || ["MS_CLIENT_ID", "MS_CLIENT_SECRET", "MS_TENANT"].includes(d.key))
      .filter((d) => {
        const g = GROUPS.find((x) => x.id === d.group);
        if (!g || g.page === "interno") return false;
        if (g.superAdminOnly) return isSA(app);
        return !g.module || (Array.isArray(g.module) ? g.module : [g.module]).some((m) => app.modules.includes(m));
      })
      .map((d) => d.key)
  );
  const clean = Object.fromEntries(Object.entries(values ?? {}).filter(([k]) => allowed.has(k)));
  await saveSettings(clean);
  const pub = await getPublicSettings();
  return { ok: true, values: pub.values, globalAllowed: pub.globalAllowed };
});

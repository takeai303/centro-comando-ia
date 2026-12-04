// OAuth centralizado: Google Calendar e Microsoft (Outlook).
// Client ID/Secret vêm das variáveis de ambiente do servidor (Super Admin);
// o refresh_token de cada cliente é salvo apenas na organização dele.
import { getConfig, saveSettings, appUrl, GLOBAL_OAUTH, type Config } from "./settings";
import { currentOrgId } from "./context";

export type OAuthProvider = "google" | "microsoft";

export const MS_SCOPES = "offline_access openid email User.Read Mail.ReadWrite Mail.Send";
export const GOOGLE_SCOPES = "openid email https://www.googleapis.com/auth/calendar";

export function redirectUri(provider: OAuthProvider, req?: Request) {
  return `${appUrl(req)}/api/oauth/${provider}/callback`;
}

export function googleCreds(cfg?: Config) {
  const env = GLOBAL_OAUTH.google();
  const c = { clientId: env.clientId || cfg?.GOOGLE_CLIENT_ID || "", clientSecret: env.clientSecret || cfg?.GOOGLE_CLIENT_SECRET || "" };
  if (!c.clientId || !c.clientSecret) {
    throw new Error("Google OAuth não configurado no servidor: o Super Admin precisa definir GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET nas variáveis de ambiente da Netlify.");
  }
  return c;
}

export function microsoftCreds(cfg: Config) {
  const env = GLOBAL_OAUTH.microsoft();
  const clientId = env.clientId || cfg.MS_CLIENT_ID;
  const clientSecret = env.clientSecret || cfg.MS_CLIENT_SECRET;
  const tenant = env.tenant || cfg.MS_TENANT || "common";
  if (!clientId || !clientSecret) throw new Error("Outlook: Client ID/Secret não configurados (variáveis MS_CLIENT_ID/MS_CLIENT_SECRET ou campos em Configurações).");
  return { clientId, clientSecret, tenant };
}

export async function authUrl(provider: OAuthProvider, req: Request, state: string) {
  const redirect = redirectUri(provider, req);
  if (provider === "google") {
    const { clientId } = googleCreds();
    const p = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirect,
      response_type: "code",
      scope: GOOGLE_SCOPES,
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
  }
  const ms = microsoftCreds(await getConfig());
  const p = new URLSearchParams({ client_id: ms.clientId, redirect_uri: redirect, response_type: "code", response_mode: "query", scope: MS_SCOPES, prompt: "consent", state });
  return `https://login.microsoftonline.com/${ms.tenant}/oauth2/v2.0/authorize?${p}`;
}

function emailFromIdToken(idToken?: string) {
  try {
    if (!idToken) return "";
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return String(payload.email || payload.preferred_username || "");
  } catch {
    return "";
  }
}

const HINTS: Record<string, string> = {
  redirect_uri_mismatch: "A URI de redirecionamento não está cadastrada no Google Cloud. Cadastre exatamente: ",
  invalid_client: "Client ID ou Client Secret incorretos nas variáveis de ambiente do servidor.",
  invalid_grant: "O código expirou ou já foi usado (ou o relógio do servidor está errado). Clique em Conectar novamente.",
  unauthorized_client: "Este cliente OAuth não está autorizado para este tipo de fluxo (use um cliente do tipo 'Aplicativo da Web').",
  access_denied: "O acesso foi negado na tela de consentimento. Se o app do Google está em modo 'Teste', adicione o e-mail como usuário de teste.",
};

export function explainOAuthError(provider: OAuthProvider, code: string, description: string, req?: Request) {
  const hint = HINTS[code] ? HINTS[code] + (code === "redirect_uri_mismatch" ? redirectUri(provider, req) : "") : "";
  return [`${provider === "google" ? "Google" : "Microsoft"} recusou a conexão: ${code}${description ? ` – ${description}` : ""}`, hint].filter(Boolean).join(". ");
}

export async function exchangeCode(provider: OAuthProvider, code: string, req: Request) {
  const redirect = redirectUri(provider, req);
  let url: string;
  let creds: { clientId: string; clientSecret: string };
  if (provider === "google") {
    creds = googleCreds();
    url = "https://oauth2.googleapis.com/token";
  } else {
    const ms = microsoftCreds(await getConfig());
    creds = ms;
    url = `https://login.microsoftonline.com/${ms.tenant}/oauth2/v2.0/token`;
  }
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirect,
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    ...(provider === "microsoft" ? { scope: MS_SCOPES } : {}),
  });
  const res = await fetch(url, { method: "POST", body });
  const text = await res.text();
  let data: Record<string, string> = {};
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Resposta inesperada do ${provider} (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok) throw new Error(`${explainOAuthError(provider, data.error || `HTTP ${res.status}`, data.error_description || "", req)} (HTTP ${res.status})`);
  if (!data.refresh_token) {
    throw new Error(
      provider === "google"
        ? "O Google não devolveu refresh_token. Remova o acesso do app em https://myaccount.google.com/permissions e clique em Conectar novamente."
        : "A Microsoft não devolveu refresh_token. Confira se a permissão offline_access está liberada no app do Azure."
    );
  }
  const email = emailFromIdToken(data.id_token);
  // Salvo somente na organização do usuário logado (contexto da requisição)
  if (provider === "google") {
    await saveSettings({ GOOGLE_REFRESH_TOKEN: data.refresh_token, GOOGLE_ACCOUNT_EMAIL: email || "conta Google", GOOGLE_ACCESS_TOKEN: "", GOOGLE_TOKEN_EXPIRES_AT: "" });
    googleTokenCache.delete(currentOrgId());
    googleTokenCache.delete(currentOrgId());
  } else {
    await saveSettings({ MS_REFRESH_TOKEN: data.refresh_token, MS_ACCOUNT_EMAIL: email || "conta Microsoft" });
    msTokenCache.delete(currentOrgId());
  }
  return email;
}

export async function disconnect(provider: OAuthProvider) {
  const cfg = await getConfig();
  if (provider === "google" && cfg.GOOGLE_REFRESH_TOKEN) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(cfg.GOOGLE_REFRESH_TOKEN)}`, { method: "POST" }).catch(() => {});
  }
  if (provider === "google") {
    await saveSettings({ GOOGLE_REFRESH_TOKEN: "", GOOGLE_ACCOUNT_EMAIL: "", GOOGLE_ACCESS_TOKEN: "", GOOGLE_TOKEN_EXPIRES_AT: "" });
    googleTokenCache.delete(currentOrgId());
  } else {
    await saveSettings({ MS_REFRESH_TOKEN: "", MS_ACCOUNT_EMAIL: "" });
    msTokenCache.delete(currentOrgId());
  }
}

// Caches de access_token separados por organização
export const googleTokenCache = new Map<string, { token: string; exp: number }>();
const msTokenCache = new Map<string, { token: string; exp: number }>();

// Access Token do Google expira em ~1 h: guardamos o token e a validade no banco e renovamos
// automaticamente com o Refresh Token (POST https://oauth2.googleapis.com/token, grant_type=refresh_token)
// antes de qualquer consulta de horários ou criação de evento.
export async function googleAccessToken(force = false) {
  const org = currentOrgId();
  const c = googleTokenCache.get(org);
  if (!force && c && c.exp > Date.now() + 5 * 60_000) return c.token;
  const cfg = await getConfig();
  const savedExp = Number(cfg.GOOGLE_TOKEN_EXPIRES_AT || 0);
  if (!force && cfg.GOOGLE_ACCESS_TOKEN && savedExp > Date.now() + 5 * 60_000) {
    googleTokenCache.set(org, { token: cfg.GOOGLE_ACCESS_TOKEN, exp: savedExp });
    return cfg.GOOGLE_ACCESS_TOKEN;
  }
  if (!cfg.GOOGLE_REFRESH_TOKEN) throw new Error("Google Calendar: desconectado. Vá em Configurações e clique em 'Conectar Google Calendar'.");
  const { clientId, clientSecret } = googleCreds(cfg);
  const res = await fetch(process.env.DRB_TEST_GTOKEN_URL || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: cfg.GOOGLE_REFRESH_TOKEN, client_id: clientId, client_secret: clientSecret }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error === "invalid_grant"
        ? "Google Calendar: a autorização expirou ou foi revogada. Clique em 'Conectar Google Calendar' novamente."
        : data.error === "invalid_client" || data.error === "unauthorized_client"
          ? "Google OAuth: o Refresh Token foi gerado com outro Client ID/Secret. Confira GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET e reconecte o Google Calendar."
          : `Google OAuth: ${data.error_description || data.error || res.statusText}`
    );
  }
  const exp = Date.now() + Number(data.expires_in || 3600) * 1000;
  googleTokenCache.set(org, { token: data.access_token, exp });
  await saveSettings({
    GOOGLE_ACCESS_TOKEN: data.access_token,
    GOOGLE_TOKEN_EXPIRES_AT: String(exp),
    ...(data.refresh_token && data.refresh_token !== cfg.GOOGLE_REFRESH_TOKEN ? { GOOGLE_REFRESH_TOKEN: data.refresh_token } : {}),
  }).catch(() => {});
  return data.access_token as string;
}

export function forgetGoogleToken() {
  googleTokenCache.delete(currentOrgId());
}

export async function microsoftAccessToken() {
  const org = currentOrgId();
  const c = msTokenCache.get(org);
  if (c && c.exp > Date.now() + 60_000) return c.token;
  const cfg = await getConfig();
  if (!cfg.MS_REFRESH_TOKEN) throw new Error("Outlook: desconectado. Vá em Configurações e clique em 'Conectar Outlook'.");
  const ms = microsoftCreds(cfg);
  const res = await fetch(`https://login.microsoftonline.com/${ms.tenant}/oauth2/v2.0/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: cfg.MS_REFRESH_TOKEN, client_id: ms.clientId, client_secret: ms.clientSecret, scope: MS_SCOPES }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Outlook OAuth: ${data.error_description || data.error}. Clique em "Conectar Outlook" novamente.`);
  if (data.refresh_token && data.refresh_token !== cfg.MS_REFRESH_TOKEN) await saveSettings({ MS_REFRESH_TOKEN: data.refresh_token });
  msTokenCache.set(org, { token: data.access_token, exp: Date.now() + data.expires_in * 1000 });
  return data.access_token as string;
}

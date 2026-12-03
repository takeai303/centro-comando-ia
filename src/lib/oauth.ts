// Fluxos OAuth para Google Calendar e Microsoft (Outlook/Graph)
import { getConfig, saveSettings, requireKeys, appUrl } from "./settings";

export type OAuthProvider = "google" | "microsoft";

export const MS_SCOPES = "offline_access User.Read Mail.ReadWrite Mail.Send";
export const GOOGLE_SCOPES = "https://www.googleapis.com/auth/calendar";

export function redirectUri(provider: OAuthProvider, req?: Request) {
  return `${appUrl(req)}/api/oauth/${provider}/callback`;
}

export async function authUrl(provider: OAuthProvider, req: Request, state: string) {
  const cfg = await getConfig();
  const redirect = redirectUri(provider, req);
  if (provider === "google") {
    requireKeys(cfg, ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], "Google");
    const p = new URLSearchParams({
      client_id: cfg.GOOGLE_CLIENT_ID,
      redirect_uri: redirect,
      response_type: "code",
      scope: GOOGLE_SCOPES,
      access_type: "offline",
      prompt: "consent",
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
  }
  requireKeys(cfg, ["MS_CLIENT_ID", "MS_CLIENT_SECRET"], "Outlook");
  const p = new URLSearchParams({
    client_id: cfg.MS_CLIENT_ID,
    redirect_uri: redirect,
    response_type: "code",
    response_mode: "query",
    scope: MS_SCOPES,
    prompt: "consent",
    state,
  });
  return `https://login.microsoftonline.com/${cfg.MS_TENANT || "common"}/oauth2/v2.0/authorize?${p}`;
}

export async function exchangeCode(provider: OAuthProvider, code: string, req: Request) {
  const cfg = await getConfig();
  const redirect = redirectUri(provider, req);
  const url = provider === "google" ? "https://oauth2.googleapis.com/token" : `https://login.microsoftonline.com/${cfg.MS_TENANT || "common"}/oauth2/v2.0/token`;
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirect,
    client_id: provider === "google" ? cfg.GOOGLE_CLIENT_ID : cfg.MS_CLIENT_ID,
    client_secret: provider === "google" ? cfg.GOOGLE_CLIENT_SECRET : cfg.MS_CLIENT_SECRET,
    ...(provider === "microsoft" ? { scope: MS_SCOPES } : {}),
  });
  const res = await fetch(url, { method: "POST", body });
  const data = await res.json();
  if (!res.ok || !data.refresh_token) throw new Error(`OAuth ${provider}: ${data.error_description || data.error || "refresh_token não retornado"}`);
  await saveSettings(provider === "google" ? { GOOGLE_REFRESH_TOKEN: data.refresh_token } : { MS_REFRESH_TOKEN: data.refresh_token });
}

const tokenCache: Record<string, { token: string; exp: number }> = {};

export async function microsoftAccessToken() {
  const c = tokenCache.ms;
  if (c && c.exp > Date.now() + 60_000) return c.token;
  const cfg = await getConfig();
  requireKeys(cfg, ["MS_CLIENT_ID", "MS_CLIENT_SECRET", "MS_REFRESH_TOKEN"], "Outlook");
  const res = await fetch(`https://login.microsoftonline.com/${cfg.MS_TENANT || "common"}/oauth2/v2.0/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: cfg.MS_REFRESH_TOKEN,
      client_id: cfg.MS_CLIENT_ID,
      client_secret: cfg.MS_CLIENT_SECRET,
      scope: MS_SCOPES,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Outlook OAuth: ${data.error_description || data.error}. Clique em "Conectar Outlook" novamente.`);
  if (data.refresh_token && data.refresh_token !== cfg.MS_REFRESH_TOKEN) await saveSettings({ MS_REFRESH_TOKEN: data.refresh_token });
  tokenCache.ms = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return data.access_token as string;
}

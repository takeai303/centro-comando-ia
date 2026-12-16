// Facebook + Instagram pelo login do Facebook (modelo novo da Meta para apps de negócio):
// 1 clique → escolhe a Página → Messenger e Instagram Direct conectados, com a IA respondendo.
import { metaCreds, metaRedirect, metaGraph, metaUserToken } from "./meta-ads";
import { getConfig, saveSettings } from "./settings";

const VERSION = process.env.META_GRAPH_VERSION || "v27.0";
export const META_PAGES_SCOPES = ["pages_show_list", "pages_messaging", "pages_manage_metadata", "pages_read_engagement", "instagram_basic", "instagram_manage_messages", "instagram_manage_comments", "instagram_content_publish", "business_management"];

export function metaPagesAuthUrl(req: Request, state: string) {
  const { appId } = metaCreds();
  const p = new URLSearchParams({ client_id: appId, redirect_uri: metaRedirect(req), state, response_type: "code", scope: META_PAGES_SCOPES.join(",") });
  return `https://www.facebook.com/${VERSION}/dialog/oauth?${p}`;
}

export type MetaPage = { id: string; name: string; igId: string; igUsername: string; picture: string };
type RawPage = { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string }; picture?: { data?: { url?: string } } };

async function rawPages(userToken: string) {
  const j = await metaGraph<{ data: RawPage[] }>("me/accounts", { fields: "id,name,access_token,instagram_business_account{id,username},picture{url}", limit: "100" }, userToken);
  return j.data ?? [];
}

// Volta do login: guarda o token do usuário e, se só houver uma Página, já conecta
export async function metaPagesConnect(code: string, req: Request) {
  const tok = await metaUserToken(code, req);
  await saveSettings({ META_PAGES_USER_TOKEN: tok.access_token });
  const pages = await rawPages(tok.access_token);
  if (!pages.length) throw new Error("Nenhuma Página do Facebook encontrada. Na janela do Facebook, marque a sua Página (e o Instagram ligado a ela).");
  if (pages.length === 1) return { connected: await applyPage(pages[0]), count: 1 };
  return { connected: null, count: pages.length };
}

export async function metaPagesList(): Promise<MetaPage[]> {
  const cfg = await getConfig();
  if (!cfg.META_PAGES_USER_TOKEN) return [];
  return (await rawPages(cfg.META_PAGES_USER_TOKEN)).map((p) => ({ id: p.id, name: p.name, igId: p.instagram_business_account?.id ?? "", igUsername: p.instagram_business_account?.username ?? "", picture: p.picture?.data?.url ?? "" }));
}

export async function metaPagesSelect(pageId: string) {
  const cfg = await getConfig();
  if (!cfg.META_PAGES_USER_TOKEN) throw new Error("Conecte com o Facebook primeiro.");
  const p = (await rawPages(cfg.META_PAGES_USER_TOKEN)).find((x) => x.id === pageId);
  if (!p) throw new Error("Página não encontrada nesta conexão.");
  return applyPage(p);
}

// Salva a Página (Messenger) e o Instagram ligado a ela, e assina as mensagens no webhook do app
async function applyPage(p: RawPage) {
  const ig = p.instagram_business_account;
  await saveSettings({
    FB_PAGE_ID: p.id, FB_PAGE_TOKEN: p.access_token,
    ...(ig ? { META_ACCESS_TOKEN: p.access_token, INSTAGRAM_BUSINESS_ID: ig.id, IG_USERNAME: ig.username ?? "", IG_LOGIN_MODE: "facebook", IG_TOKEN_EXPIRES_AT: "" } : {}),
  });
  let subscribed = true;
  const r = await fetch(`https://graph.facebook.com/${VERSION}/${p.id}/subscribed_apps?${new URLSearchParams({ subscribed_fields: "messages,messaging_postbacks", access_token: p.access_token })}`, { method: "POST" }).then((x) => x.json()).catch(() => ({}));
  if (!r?.success) subscribed = false;
  return { page: p.name, instagram: ig?.username ?? "", subscribed };
}

// Snov.io: envia pessoas do LinkedIn (cadência) para uma lista; a campanha do Snov.io (com a Automação de LinkedIn ligada)
// faz convite e mensagens sozinha. O login do LinkedIn fica no Snov.io, não no painel.
import { getConfig, requireKeys } from "./settings";

const API = process.env.DRB_TEST_SNOV_URL || "https://api.snov.io";
let cache: { key: string; token: string; exp: number } | null = null;

async function token() {
  const cfg = await getConfig();
  requireKeys(cfg, ["SNOVIO_CLIENT_ID", "SNOVIO_CLIENT_SECRET"], "Snov.io");
  const key = `${cfg.SNOVIO_CLIENT_ID}:${cfg.SNOVIO_CLIENT_SECRET}`;
  if (cache && cache.key === key && cache.exp > Date.now() + 60_000) return cache.token;
  const res = await fetch(`${API}/v1/oauth/access_token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ grant_type: "client_credentials", client_id: cfg.SNOVIO_CLIENT_ID.trim(), client_secret: cfg.SNOVIO_CLIENT_SECRET.trim() }) });
  const d: any = await res.json().catch(() => ({}));
  if (!res.ok || !d.access_token) throw new Error("Snov.io recusou as chaves. Confira o User ID e o Secret em app.snov.io/account/api.");
  cache = { key, token: d.access_token, exp: Date.now() + (Number(d.expires_in) || 3600) * 1000 };
  return cache.token;
}

export async function snovLists() {
  const t = await token();
  const res = await fetch(`${API}/v1/get-user-lists?access_token=${encodeURIComponent(t)}`);
  const d: any = await res.json().catch(() => []);
  if (!res.ok) throw new Error(`Snov.io (${res.status}): ${d?.message ?? "não foi possível listar as listas"}`);
  return (Array.isArray(d) ? d : []).filter((l: any) => !l.isDeleted).map((l: any) => ({ id: String(l.id), name: String(l.name ?? ""), contacts: Number(l.contacts ?? 0) }));
}

export async function snovAddProspect(p: { name: string; company: string; linkedinUrl: string; email?: string }, listId?: string) {
  const cfg = await getConfig();
  const list = String(listId || cfg.SNOVIO_LIST_ID || "").trim();
  if (!list) throw new Error("Escolha a lista do Snov.io (a lista que a sua campanha usa).");
  if (!p.linkedinUrl && !p.email) throw new Error("Precisa do link do perfil do LinkedIn.");
  const t = await token();
  const [first, ...rest] = p.name.trim().split(/\s+/);
  const body = new URLSearchParams({ access_token: t, listId: list, fullName: p.name.trim(), firstName: first ?? "", lastName: rest.join(" "), companyName: p.company, updateContact: "true" });
  if (p.email) body.set("email", p.email);
  if (p.linkedinUrl) body.set("socialLinks[linkedIn]", p.linkedinUrl);
  const res = await fetch(`${API}/v1/add-prospect-to-list`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  const d: any = await res.json().catch(() => ({}));
  if (!res.ok || d.success === false) throw new Error(`Snov.io: ${d?.errors ? JSON.stringify(d.errors).slice(0, 160) : d?.message ?? res.statusText}`);
  return { id: String(d.id ?? ""), added: Boolean(d.added), updated: Boolean(d.updated) };
}

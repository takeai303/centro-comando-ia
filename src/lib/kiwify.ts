// API pública da Kiwify (https://public-api.kiwify.com/v1): reembolso de vendas pelo painel.
// Credenciais da Matriz em Configurações → Kiwify (Client ID, Client Secret e Account ID).
import { getMasterConfig } from "./settings";

const BASE = process.env.DRB_TEST_KIWIFY_URL || "https://public-api.kiwify.com/v1";
let cache: { token: string; until: number; key: string } | null = null;

async function creds() {
  const c = await getMasterConfig();
  const id = (c.KIWIFY_CLIENT_ID || "").trim(), secret = (c.KIWIFY_CLIENT_SECRET || "").trim(), account = (c.KIWIFY_ACCOUNT_ID || "").trim();
  if (!id || !secret || !account) throw new Error("Kiwify não configurada (Configurações → Kiwify).");
  return { id, secret, account };
}
export async function kiwifyReady() { try { await creds(); return true; } catch { return false; } }

async function token() {
  const c = await creds();
  const key = `${c.id}:${c.account}`;
  if (cache && cache.key === key && cache.until > Date.now() + 60_000) return { tk: cache.token, account: c.account };
  const r = await fetch(`${BASE}/oauth/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: c.id, client_secret: c.secret }) });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; message?: string };
  if (!r.ok || !j.access_token) throw new Error(`Kiwify: ${j.message || `erro ${r.status} no login da API`}`);
  cache = { token: j.access_token, until: Date.now() + (Number(j.expires_in) || 3600) * 1000, key };
  return { tk: j.access_token, account: c.account };
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { tk, account } = await token();
  const r = await fetch(`${BASE}${path}`, { method: init.method ?? "GET", headers: { Authorization: `Bearer ${tk}`, "x-kiwify-account-id": account, "Content-Type": "application/json" }, body: init.body ? JSON.stringify(init.body) : undefined });
  const j = (await r.json().catch(() => ({}))) as T & { message?: string; error?: string };
  if (!r.ok) throw new Error(`Kiwify: ${j.message || j.error || `erro ${r.status}`}`);
  return j;
}

type Sale = { id: string; status: string; payment_method?: string; created_at?: string; net_amount?: number; product?: { name?: string }; customer?: { email?: string; cpf?: string; cnpj?: string } };
const day = (d: Date) => d.toISOString().slice(0, 10);

// Vendas pagas desse comprador nos últimos dias (pelo e-mail ou CPF/CNPJ), mais recentes primeiro
export async function kiwifySalesOf(email: string, doc = "", days = 30): Promise<Sale[]> {
  const d = doc.replace(/\D/g, "");
  const q = new URLSearchParams({ start_date: day(new Date(Date.now() - days * 86400_000)), end_date: day(new Date(Date.now() + 86400_000)), page_size: "100", page_number: "1" });
  const out: Sale[] = [];
  for (const status of ["paid", "approved"]) {
    q.set("status", status);
    const r = await call<{ data?: Sale[] }>(`/sales?${q}`).catch(() => ({ data: [] as Sale[] }));
    for (const s of r.data ?? []) {
      const ce = (s.customer?.email || "").toLowerCase(), cd = (s.customer?.cpf || s.customer?.cnpj || "").replace(/\D/g, "");
      if ((email && ce === email.toLowerCase()) || (d.length >= 11 && cd === d)) if (!out.some((x) => x.id === s.id)) out.push(s);
    }
  }
  return out.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

// Pede o reembolso da venda na Kiwify (Pix: a Kiwify pode pedir a chave Pix para devolver)
export async function kiwifyRefund(saleId: string, pixKey = "") {
  const r = await call<{ refunded?: boolean }>(`/sales/${encodeURIComponent(saleId)}/refund`, { method: "POST", body: pixKey ? { pixKey } : {} });
  if (!r.refunded) throw new Error("A Kiwify não confirmou o reembolso.");
  return true;
}

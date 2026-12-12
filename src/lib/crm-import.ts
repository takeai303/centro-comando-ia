// Importação de contatos de CRMs externos (HubSpot, Pipedrive, RD Station CRM, Kommo, Agendor, PipeRun, GoHighLevel)
import crypto from "node:crypto";
import { prisma, logActivity } from "./db";
import { currentOrgId } from "./context";
import { getConfig, saveSettings } from "./settings";
import { ensureTags, stageFor } from "./crm";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type CrmId = "hubspot" | "pipedrive" | "rdstation" | "kommo" | "agendor" | "piperun" | "gohighlevel";
export type CrmConn = { token: string; extra?: string; lastImport?: string; lastCount?: number };
type Person = { name: string; email: string; phone: string };

export const CRMS: { id: CrmId; name: string; tokenLabel: string; extraLabel?: string; help: string }[] = [
  { id: "hubspot", name: "HubSpot", tokenLabel: "Token do app privado", help: "HubSpot → Configurações → Integrações → Apps privados → Criar app (permissão crm.objects.contacts.read) → copiar o token." },
  { id: "pipedrive", name: "Pipedrive", tokenLabel: "Token da API", help: "Pipedrive → foto do perfil → Preferências pessoais → API → copiar o token." },
  { id: "rdstation", name: "RD Station CRM", tokenLabel: "Token da instância", help: "RD Station CRM → seu nome → Perfil → Token da instância → copiar." },
  { id: "kommo", name: "Kommo", tokenLabel: "Token de longa duração", extraLabel: "Subdomínio (ex.: minhaempresa)", help: "Kommo → Configurações → Integrações → Criar integração privada → Chaves e escopos → Gerar token de longa duração." },
  { id: "agendor", name: "Agendor", tokenLabel: "Token da API", help: "Agendor → Menu → Integrações → Token da API → copiar." },
  { id: "piperun", name: "PipeRun", tokenLabel: "Token da API", help: "PipeRun → seu perfil → Meus dados → Token → copiar." },
  { id: "gohighlevel", name: "GoHighLevel", tokenLabel: "Token da integração privada", extraLabel: "Location ID (ID da subconta)", help: "GoHighLevel → Settings → Private Integrations → criar (escopo contacts.readonly) → copiar o token. O Location ID fica em Settings → Business Profile." },
];

async function get(url: string, headers: Record<string, string> = {}) {
  const r = await fetch(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(25000) }).catch(() => { throw new Error("Não consegui falar com o CRM agora. Tente de novo em instantes."); });
  const t = await r.text();
  let j: any = {};
  try { j = JSON.parse(t); } catch { /* */ }
  if (r.status === 401 || r.status === 403) throw new Error("Token recusado pelo CRM. Confira se copiou certo e se tem permissão de ler contatos.");
  if (!r.ok) throw new Error(`O CRM respondeu erro ${r.status}. ${String(j?.message ?? j?.error ?? "").slice(0, 160)}`);
  return j;
}
const first = (a: any) => (Array.isArray(a) ? a[0]?.value ?? a[0]?.email ?? a[0]?.phone ?? a[0] : a) ?? "";

// Lê os contatos do CRM (até 5.000 por importação)
export async function fetchCrmContacts(id: CrmId, c: CrmConn, max = 5000): Promise<Person[]> {
  const out: Person[] = [];
  const tk = c.token.trim();
  if (id === "hubspot") {
    let after = "";
    while (out.length < max) {
      const j = await get(`https://api.hubapi.com/crm/v3/objects/contacts?limit=100&properties=firstname,lastname,email,phone,mobilephone${after ? `&after=${after}` : ""}`, { Authorization: `Bearer ${tk}` });
      for (const x of j.results ?? []) { const p = x.properties ?? {}; out.push({ name: `${p.firstname ?? ""} ${p.lastname ?? ""}`.trim(), email: p.email ?? "", phone: p.mobilephone || p.phone || "" }); }
      after = j.paging?.next?.after ?? ""; if (!after) break;
    }
  } else if (id === "pipedrive") {
    let start = 0;
    while (out.length < max) {
      const j = await get(`https://api.pipedrive.com/v1/persons?start=${start}&limit=500&api_token=${encodeURIComponent(tk)}`);
      for (const x of j.data ?? []) out.push({ name: x.name ?? "", email: String(first(x.email)), phone: String(first(x.phone)) });
      const pg = j.additional_data?.pagination; if (!pg?.more_items_in_collection) break; start = pg.next_start;
    }
  } else if (id === "rdstation") {
    for (let page = 1; out.length < max; page++) {
      const j = await get(`https://crm.rdstation.com/api/v1/contacts?token=${encodeURIComponent(tk)}&page=${page}&limit=200`);
      for (const x of j.contacts ?? []) out.push({ name: x.name ?? "", email: String(first(x.emails)), phone: String(first(x.phones)) });
      if (!j.has_more || !(j.contacts ?? []).length) break;
    }
  } else if (id === "kommo") {
    const sub = String(c.extra ?? "").trim().replace(/^https?:\/\//, "").replace(/\.kommo\.com.*$/, "");
    if (!sub) throw new Error("Informe o subdomínio do Kommo.");
    for (let page = 1; out.length < max; page++) {
      const r = await fetch(`https://${sub}.kommo.com/api/v4/contacts?limit=250&page=${page}`, { headers: { Authorization: `Bearer ${tk}` }, signal: AbortSignal.timeout(25000) }).catch(() => { throw new Error("Não consegui falar com o Kommo. Confira o subdomínio."); });
      if (r.status === 204) break;
      if (r.status === 401) throw new Error("Token recusado pelo Kommo.");
      if (!r.ok) throw new Error(`O Kommo respondeu erro ${r.status}.`);
      const j: any = await r.json();
      const list = j._embedded?.contacts ?? [];
      for (const x of list) {
        const f = (code: string) => (x.custom_fields_values ?? []).find((v: any) => v.field_code === code)?.values?.[0]?.value ?? "";
        out.push({ name: x.name ?? "", email: f("EMAIL"), phone: f("PHONE") });
      }
      if (!j._links?.next || !list.length) break;
    }
  } else if (id === "agendor") {
    for (let page = 1; out.length < max; page++) {
      const j = await get(`https://api.agendor.com.br/v3/people?per_page=100&page=${page}`, { Authorization: `Token ${tk}` });
      const list = j.data ?? [];
      for (const x of list) { const ct = x.contact ?? {}; out.push({ name: x.name ?? "", email: ct.email ?? "", phone: ct.whatsapp || ct.mobile || ct.work || "" }); }
      if (!j.links?.next || !list.length) break;
    }
  } else if (id === "piperun") {
    for (let page = 1; out.length < max; page++) {
      const j = await get(`https://api.pipe.run/v1/persons?show=200&page=${page}`, { token: tk });
      const list = j.data ?? [];
      for (const x of list) out.push({ name: x.name ?? "", email: String(first(x.contact_emails) || x.email || ""), phone: String(first(x.contact_phones) || x.phone || x.cellphone || "") });
      if (!list.length || (j.meta?.last_page && page >= j.meta.last_page)) break;
    }
  } else if (id === "gohighlevel") {
    const loc = String(c.extra ?? "").trim();
    if (!loc) throw new Error("Informe o Location ID do GoHighLevel.");
    let q = "";
    while (out.length < max) {
      const j = await get(`https://services.leadconnectorhq.com/contacts/?locationId=${encodeURIComponent(loc)}&limit=100${q}`, { Authorization: `Bearer ${tk}`, Version: "2021-07-28" });
      const list = j.contacts ?? [];
      for (const x of list) out.push({ name: x.contactName || `${x.firstName ?? ""} ${x.lastName ?? ""}`.trim(), email: x.email ?? "", phone: x.phone ?? "" });
      const m = j.meta ?? {}; if (!list.length || !m.startAfterId) break; q = `&startAfterId=${m.startAfterId}&startAfter=${m.startAfter}`;
    }
  }
  return out.slice(0, max);
}

// Grava no CRM do painel (sem duplicar por telefone ou e-mail)
export async function saveImported(people: Person[], crmName: string) {
  const organizationId = currentOrgId();
  const st = await stageFor("new");
  const tags = await ensureTags([crmName]);
  const existing = await prisma.contact.findMany({ where: { organizationId }, select: { phone: true, email: true } });
  const phones = new Set(existing.map((c) => c.phone.slice(-10)).filter((p) => p.length === 10));
  const emails = new Set(existing.map((c) => c.email.toLowerCase()).filter(Boolean));
  let created = 0, skipped = 0;
  const rows = [];
  for (const p of people) {
    let phone = String(p.phone ?? "").replace(/\D/g, "");
    if (phone.length === 10 || phone.length === 11) phone = "55" + phone;
    const email = String(p.email ?? "").trim().toLowerCase();
    if ((!phone || phone.length < 10) && !email) { skipped++; continue; }
    if ((phone && phones.has(phone.slice(-10))) || (email && emails.has(email))) { skipped++; continue; }
    if (phone) phones.add(phone.slice(-10)); if (email) emails.add(email);
    rows.push({
      organizationId, name: (p.name || email.split("@")[0] || phone).slice(0, 120), phone: phone.length >= 10 ? phone : "", email,
      channel: phone.length >= 10 ? "whatsapp" : "manual", externalId: phone.length >= 10 ? `${phone}@s.whatsapp.net` : `manual_${crypto.randomUUID()}`,
      tags: tags as never, stageId: st.id, origin: `Importado do ${crmName}`,
    });
  }
  for (let i = 0; i < rows.length; i += 500) { const r = await prisma.contact.createMany({ data: rows.slice(i, i + 500), skipDuplicates: true }); created += r.count; }
  skipped += rows.length - created;
  return { created, skipped };
}

export async function getCrmConnections(): Promise<Partial<Record<CrmId, CrmConn>>> {
  const cfg = await getConfig();
  try { return JSON.parse(cfg.CRM_CONNECTIONS || "{}"); } catch { return {}; }
}

export async function connectAndImport(id: CrmId, token?: string, extra?: string) {
  const def = CRMS.find((c) => c.id === id);
  if (!def) throw new Error("CRM desconhecido.");
  const all = await getCrmConnections();
  const conn: CrmConn = { ...(all[id] ?? { token: "" }), ...(token ? { token: token.trim() } : {}), ...(extra !== undefined ? { extra: extra.trim() } : {}) };
  if (!conn.token) throw new Error("Cole o token do " + def.name + ".");
  const people = await fetchCrmContacts(id, conn);
  const r = await saveImported(people, def.name);
  all[id] = { ...conn, lastImport: new Date().toISOString(), lastCount: r.created };
  await saveSettings({ CRM_CONNECTIONS: JSON.stringify(all) });
  await logActivity("crm", `📥 ${def.name}: ${r.created} contatos importados (${r.skipped} já existiam ou sem telefone/e-mail)`);
  return { found: people.length, ...r };
}

export async function disconnectCrm(id: CrmId) {
  const all = await getCrmConnections();
  delete all[id];
  await saveSettings({ CRM_CONNECTIONS: JSON.stringify(all) });
}

// Prospecção: normalização de telefones, extrator de empresas por CNAE (APIs públicas gratuitas) e base de leads.
import { prisma } from "./db";
import { currentOrgId } from "./context";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Qualquer formato → 55 + DDD + número (ou null se não parecer telefone brasileiro)
export function normalizePhone(raw: unknown): string | null {
  let d = String(raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return d;
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return d.length === 12 || d.length === 13 ? d : null;
}

export const CNAE_SHORTCUTS = [
  { label: "Pizzarias / Restaurantes", cnae: "5611201,5620104" },
  { label: "Clínicas Médicas", cnae: "8630501,8630502,8630503" },
  { label: "Odontologia", cnae: "8630504" },
  { label: "Salões de Beleza", cnae: "9602501,9602502" },
  { label: "Oficinas Mecânicas", cnae: "4520001" },
  { label: "Lojas de Roupas", cnae: "4781400" },
  { label: "Academias", cnae: "9313100" },
  { label: "Imobiliárias", cnae: "6821801,6821802,6822600" },
];

export type CnaeCompany = { cnpj: string; razaoSocial: string; nomeFantasia: string; telefone: string; telefone2: string; email: string; cidade: string; uf: string; situacao: string; ativa: boolean };

function mapCompany(d: any): CnaeCompany {
  const t1 = normalizePhone(d.ddd_telefone_1) ?? "";
  const t2 = normalizePhone(d.ddd_telefone_2) ?? "";
  const situacao = String(d.descricao_situacao_cadastral ?? d.situacao_cadastral ?? "");
  return {
    cnpj: String(d.cnpj ?? "").replace(/\D/g, ""),
    razaoSocial: d.razao_social ?? "",
    nomeFantasia: d.nome_fantasia ?? "",
    telefone: t1 || t2,
    telefone2: t1 && t2 && t1 !== t2 ? t2 : "",
    email: String(d.email ?? d.correio_eletronico ?? "").toLowerCase(),
    cidade: d.municipio ?? "",
    uf: d.uf ?? "",
    situacao,
    ativa: situacao.toUpperCase() === "ATIVA" || Number(d.situacao_cadastral) === 2,
  };
}

// Busca empresas por CNAE na Minha Receita (dados abertos da Receita Federal, gratuita, sem chave)
export async function searchByCnae(o: { cnae: string; uf?: string; municipio?: string; cursor?: string; onlyActive?: boolean; limit?: number }) {
  const cnae = o.cnae.replace(/[^\d,]/g, "");
  if (!cnae) throw new Error("Informe o código CNAE (ex.: 5611201).");
  const qs = new URLSearchParams({ cnae_fiscal: cnae, limit: String(Math.min(o.limit ?? 100, 500)) });
  if (o.uf) qs.set("uf", o.uf.toUpperCase());
  if (o.municipio) qs.set("municipio", o.municipio);
  if (o.cursor) qs.set("cursor", o.cursor);
  const res = await fetch(`https://minhareceita.org/?${qs}`, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(25000) }).catch((e) => {
    throw new Error(`Base da Receita indisponível agora (${(e as Error).name === "TimeoutError" ? "tempo esgotado" : "falha de rede"}). Tente filtrar por UF e cidade.`);
  });
  if (res.status === 429) throw new Error("Muitas consultas seguidas na base gratuita. Aguarde 1 minuto e tente de novo.");
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Consulta CNAE (HTTP ${res.status}): ${data?.message ?? "tente filtrar por UF e cidade"}`);
  const list: any[] = Array.isArray(data) ? data : data.data ?? [];
  let companies = list.map(mapCompany);
  const totalRaw = companies.length;
  if (o.onlyActive !== false) companies = companies.filter((c) => c.ativa);
  return { companies, cursor: (data.cursor as string | undefined) ?? null, totalRaw };
}

// Municípios do IBGE por UF (para o filtro de cidade)
export async function ibgeCities(uf: string) {
  const res = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf.toUpperCase()}/municipios?orderBy=nome`, { cache: "force-cache" }).catch(() => null);
  if (!res) throw new Error("IBGE indisponível no momento.");
  if (!res.ok) throw new Error("IBGE indisponível no momento (HTTP " + res.status + ").");
  const list: any[] = await res.json();
  return list.map((m) => ({ id: String(m.id), nome: m.nome as string }));
}

export type LeadInput = { name?: string; phone: string; email?: string; company?: string; cnpj?: string; city?: string; uf?: string };

export async function importLeads(leads: LeadInput[], source: string) {
  const organizationId = currentOrgId();
  const seen = new Set<string>();
  const rows = [];
  let invalid = 0;
  for (const l of leads) {
    const phone = normalizePhone(l.phone);
    if (!phone) { invalid++; continue; }
    if (seen.has(phone)) continue;
    seen.add(phone);
    rows.push({
      organizationId, phone, source, name: String(l.name ?? "").trim().slice(0, 120), email: String(l.email ?? "").trim().toLowerCase().slice(0, 160),
      company: String(l.company ?? "").slice(0, 160), cnpj: String(l.cnpj ?? "").replace(/\D/g, ""), city: String(l.city ?? "").slice(0, 80), uf: String(l.uf ?? "").slice(0, 2),
    });
  }
  const r = rows.length ? await prisma.prospectLead.createMany({ data: rows, skipDuplicates: true }) : { count: 0 };
  return { created: r.count, duplicated: rows.length - r.count, invalid };
}

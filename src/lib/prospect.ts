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

export type CnaeCompany = {
  cnpj: string; razaoSocial: string; nomeFantasia: string; telefone: string; telefone2: string; email: string; cidade: string; uf: string; situacao: string; ativa: boolean;
  bairro: string; cep: string; abertura: string; mei: boolean; matriz: boolean; celular: boolean;
};

export type CnaeFilters = {
  bairro?: string; cep?: string; ddd?: string; aberturaDe?: string; aberturaAte?: string; secundaria?: boolean;
  somenteMei?: boolean; excluirMei?: boolean; comTelefone?: boolean; somenteFixo?: boolean; somenteCelular?: boolean;
  somenteMatriz?: boolean; somenteFilial?: boolean; comEmail?: boolean;
};

const isMobile = (p: string) => p.length === 13 && p[4] === "9";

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
    bairro: d.bairro ?? "",
    cep: String(d.cep ?? "").replace(/\D/g, ""),
    abertura: d.data_inicio_atividade ?? "",
    mei: Boolean(d.opcao_pelo_mei),
    matriz: Number(d.identificador_matriz_filial ?? 1) === 1,
    celular: isMobile(t1) || isMobile(t2),
  };
}

// Busca empresas por CNAE na Minha Receita (dados abertos da Receita Federal, gratuita, sem chave)
function applyFilters(list: CnaeCompany[], f: CnaeFilters) {
  const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return list.filter((c) => {
    if (f.bairro && !norm(c.bairro).includes(norm(f.bairro))) return false;
    if (f.cep && !c.cep.startsWith(f.cep.replace(/\D/g, ""))) return false;
    if (f.ddd && !(c.telefone.slice(2, 4) === f.ddd || c.telefone2.slice(2, 4) === f.ddd)) return false;
    if (f.aberturaDe && c.abertura && c.abertura < f.aberturaDe) return false;
    if (f.aberturaAte && c.abertura && c.abertura > f.aberturaAte) return false;
    if (f.somenteMei && !c.mei) return false;
    if (f.excluirMei && c.mei) return false;
    if (f.comTelefone && !c.telefone) return false;
    if (f.somenteCelular && !c.celular) return false;
    if (f.somenteFixo && (!c.telefone || c.celular)) return false;
    if (f.somenteMatriz && !c.matriz) return false;
    if (f.somenteFilial && c.matriz) return false;
    if (f.comEmail && !c.email) return false;
    return true;
  });
}

// Busca empresas por CNAE na Minha Receita (dados abertos da Receita Federal, gratuita, sem chave).
// Percorre algumas páginas até juntar o limite pedido já aplicando os filtros.
export async function searchByCnae(o: { cnae: string; uf?: string; municipio?: string; cursor?: string; onlyActive?: boolean; limit?: number; filters?: CnaeFilters }) {
  const cnae = o.cnae.replace(/[^\d,]/g, "");
  if (!cnae) throw new Error("Informe o código CNAE (ex.: 5611201).");
  const want = Math.min(Math.max(Number(o.limit) || 100, 1), 1000);
  const f = o.filters ?? {};
  let cursor = o.cursor ?? "";
  let companies: CnaeCompany[] = [];
  let totalRaw = 0;
  const started = Date.now();
  for (let page = 0; page < 6 && companies.length < want && Date.now() - started < 18000; page++) {
    const qs = new URLSearchParams({ [f.secundaria ? "cnae" : "cnae_fiscal"]: cnae, limit: "500" });
    if (o.uf) qs.set("uf", o.uf.toUpperCase());
    if (o.municipio) qs.set("municipio", o.municipio);
    if (cursor) qs.set("cursor", cursor);
    const res = await fetch(`https://minhareceita.org/?${qs}`, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(15000) }).catch((e) => {
      if (companies.length) return null;
      throw new Error(`Base da Receita indisponível agora (${(e as Error).name === "TimeoutError" ? "tempo esgotado" : "falha de rede"}). Tente filtrar por UF e cidade.`);
    });
    if (!res) break;
    if (res.status === 429) { if (companies.length) break; throw new Error("Muitas consultas seguidas na base gratuita. Aguarde 1 minuto e tente de novo."); }
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) { if (companies.length) break; throw new Error(`Consulta CNAE (HTTP ${res.status}): ${data?.message ?? "tente filtrar por UF e cidade"}`); }
    const list: any[] = Array.isArray(data) ? data : data.data ?? [];
    totalRaw += list.length;
    let mapped = list.map(mapCompany);
    if (o.onlyActive !== false) mapped = mapped.filter((c) => c.ativa);
    companies = companies.concat(applyFilters(mapped, f));
    cursor = data.cursor ?? "";
    if (!cursor) break;
  }
  return { companies: companies.slice(0, want), cursor: cursor || null, totalRaw };
}

// Municípios do IBGE por UF (para o filtro de cidade)
export async function ibgeCities(uf: string) {
  const res = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf.toUpperCase()}/municipios?orderBy=nome`, { cache: "force-cache" }).catch(() => null);
  if (!res) throw new Error("IBGE indisponível no momento.");
  if (!res.ok) throw new Error("IBGE indisponível no momento (HTTP " + res.status + ").");
  const list: any[] = await res.json();
  return list.map((m) => ({ id: String(m.id), nome: m.nome as string }));
}

export type LeadInput = { name?: string; phone: string; email?: string; company?: string; cnpj?: string; city?: string; uf?: string; extra?: Record<string, string> };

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
      extra: l.extra ?? {},
    });
  }
  const r = rows.length ? await prisma.prospectLead.createMany({ data: rows, skipDuplicates: true }) : { count: 0 };
  return { created: r.count, duplicated: rows.length - r.count, invalid };
}

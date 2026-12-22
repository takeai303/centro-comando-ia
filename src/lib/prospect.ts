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
  socios: string[]; dono: string; atividade: string; logradouro: string; siteProvavel: string;
};

const FREEMAIL = /@(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|bol|uol|terra|ig|globo|globomail|zipmail|r7|oi|yandex|proton|protonmail|aol)\./i;
const titleName = (n: string) => n.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase()).replace(/\s(D[aeo]s?|E)\s/g, (m) => m.toLowerCase());

export type CnaeFilters = {
  bairro?: string; cep?: string; ddd?: string; aberturaDe?: string; aberturaAte?: string; secundaria?: boolean;
  somenteMei?: boolean; excluirMei?: boolean; comTelefone?: boolean; somenteFixo?: boolean; somenteCelular?: boolean;
  somenteMatriz?: boolean; somenteFilial?: boolean; comEmail?: boolean;
};

// Celular: 55 + DDD + 9 dígitos começando com 9, ou o formato antigo da Receita (8 dígitos começando com 6-9)
const isMobile = (p: string) => (p.length === 13 && p[4] === "9") || (p.length === 12 && /[6-9]/.test(p[4]));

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
    ...owners(d),
    atividade: String(d.cnae_fiscal_descricao ?? ""),
    logradouro: [d.descricao_tipo_de_logradouro, d.logradouro, d.numero].filter(Boolean).join(" ").trim(),
    siteProvavel: (() => { const e = String(d.email ?? d.correio_eletronico ?? "").toLowerCase(); const dom = e.split("@")[1] ?? ""; return dom && !FREEMAIL.test(e) && dom.includes(".") ? `https://www.${dom}` : ""; })(),
  };
}

// Donos da empresa: sócios do quadro societário (QSA) ou, em MEI/empresário individual, o nome que está na razão social
function owners(d: any) {
  const qsa: any[] = Array.isArray(d.qsa) ? d.qsa : [];
  let socios = qsa.map((q) => titleName(String(q.nome_socio ?? q.nome ?? "").trim())).filter((n) => n && !/^\*+$/.test(n));
  if (!socios.length && (d.opcao_pelo_mei || /empres[aá]rio|individual/i.test(String(d.natureza_juridica ?? d.descricao_natureza_juridica ?? "")))) {
    const nome = String(d.razao_social ?? "").replace(/[\d.\-/]+/g, " ").replace(/\s+/g, " ").trim();
    if (nome && nome.split(" ").length >= 2) socios = [titleName(nome)];
  }
  socios = [...new Set(socios)].slice(0, 6);
  return { socios, dono: socios.length === 1 ? socios[0] : "" };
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
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  // Com filtros apertados (celular, e-mail, MEI...) lê mais páginas antes de desistir
  const strict = Boolean(f.somenteMei || f.somenteCelular || f.comEmail || f.somenteFixo || f.comTelefone || f.ddd || f.bairro || f.cep || f.aberturaDe || f.aberturaAte);
  const maxPages = strict ? 20 : 6;
  const budget = strict ? 50000 : 40000;
  let meiSeen = 0;
  for (let page = 0; page < maxPages && companies.length < want && Date.now() - started < budget; page++) {
    if (page > 0) await wait(1500); // ritmo calmo entre páginas para a base gratuita não bloquear
    const qs = new URLSearchParams({ [f.secundaria ? "cnae" : "cnae_fiscal"]: cnae, limit: "500" });
    if (o.uf) qs.set("uf", o.uf.toUpperCase());
    if (o.municipio) qs.set("municipio", o.municipio);
    if (cursor) qs.set("cursor", cursor);
    let res: Response | null = null;
    // Base gratuita limita consultas seguidas (HTTP 429): espera e tenta de novo sozinho, até 3 vezes
    for (let attempt = 0; attempt < 4; attempt++) {
      res = await fetch(`https://minhareceita.org/?${qs}`, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(15000) }).catch((e) => {
        if (companies.length) return null;
        throw new Error(`Base da Receita indisponível agora (${(e as Error).name === "TimeoutError" ? "tempo esgotado" : "falha de rede"}). Tente filtrar por UF e cidade.`);
      });
      if (!res || res.status !== 429 || attempt === 3 || Date.now() - started > 40000) break;
      const ra = Number(res.headers.get("retry-after")) || 0;
      await wait(Math.min(Math.max(ra * 1000, 3000 * (attempt + 1)), 10000));
    }
    if (!res) break;
    if (res.status === 429) { if (companies.length) break; throw new Error("A base gratuita da Receita está bloqueando por excesso de consultas. Aguarde 2 minutos e tente de novo (dica: escolha um município para a busca ficar mais leve)."); }
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) { if (companies.length) break; throw new Error(`Consulta CNAE (HTTP ${res.status}): ${data?.message ?? "tente filtrar por UF e cidade"}`); }
    const list: any[] = Array.isArray(data) ? data : data.data ?? [];
    totalRaw += list.length;
    let mapped = list.map(mapCompany);
    if (o.onlyActive !== false) mapped = mapped.filter((c) => c.ativa);
    meiSeen += mapped.filter((c) => c.mei).length;
    companies = companies.concat(applyFilters(mapped, f));
    cursor = data.cursor ?? "";
    if (!cursor) break;
  }
  if (!companies.length && f.somenteMei && totalRaw > 0 && meiSeen === 0)
    throw new Error("Nenhuma empresa desse ramo é MEI: profissões como dentista, médico e advogado não podem ser MEI. Desmarque \"Somente MEI\" e busque de novo.");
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

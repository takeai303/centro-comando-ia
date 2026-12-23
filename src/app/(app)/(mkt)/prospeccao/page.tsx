"use client";
import { WaOfficialPicker, type OfficialPick } from "@/components/WaOfficialPicker";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Upload, Search, Building2, Download, Play, Pause, Trash2, Megaphone, Sparkles, Users, ClipboardPaste, RotateCcw, MapPin, ShieldCheck, AudioLines, MessageCircle, MessageSquareText, CheckCircle2, XCircle, Clock, Loader2, Plus, CalendarClock, Globe } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, Empty, ErrorBox, Input, Label, Loading, Modal, Select, Switch, Textarea, useApi, useToast } from "@/components/ui";
import { cn, dateTimeBR } from "@/lib/format";
import { readSheetFile, guessColumn, exportSheet } from "@/lib/sheet";
import { GooglePlacesSearch } from "@/components/GooglePlacesSearch";
import { MapsExtensionCard } from "@/components/MapsExtensionCard";
import { LockedFeature } from "@/components/LockedFeature";
import { CNAE_ALL, CNAE_GROUPS, CNAE_POPULAR } from "@/lib/cnae-list";
import { useHasModule } from "@/components/SessionProvider";
import { SchedulePicker, localInputToIso, fmtWhen, toLocalInput } from "@/components/SchedulePicker";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Toast = (t: string, tone?: "ok" | "bad") => void;
const UFS = "AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split(" ");
const SHORTCUTS = CNAE_ALL;
const normPhone = (raw: unknown) => {
  let d = String(raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return d;
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return d.length === 12 || d.length === 13 ? d : "";
};
const fmtPhone = (p: string) => p.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "+55 ($1) $2-$3");

// ================= Captar / Importar Leads =================
function CaptureModal({ onClose, onImported, toast, initial = "file" }: { onClose: () => void; onImported: () => void; toast: Toast; initial?: "file" | "cnae" | "google" }) {
  const [tab, setTab] = useState<"file" | "cnae" | "google">(initial);
  const hasMod = useHasModule();
  return (
    <Modal open onClose={onClose} title="Captar / Importar Leads" wide>
      <div className="mb-4 flex gap-1">
        <button onClick={() => setTab("file")} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm", tab === "file" ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}><Upload className="h-4 w-4" /> Planilha / Colar números</button>
        <button onClick={() => setTab("cnae")} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm", tab === "cnae" ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}><Building2 className="h-4 w-4" /> Extrator CNPJ / CNAE</button>
        <button onClick={() => setTab("google")} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm", tab === "google" ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}><MapPin className="h-4 w-4" /> Google Meu Negócio</button>
      </div>
      {tab === "file" ? <FileTab onImported={onImported} toast={toast} /> : !hasMod("prospeccao") ? <LockedFeature module="prospeccao" /> : tab === "cnae" ? <CnaeTab onImported={onImported} toast={toast} /> : !hasMod("radar") ? <LockedFeature module="radar" /> : (
        <div><p className="mb-3 text-xs text-muted">Use a <b>extensão grátis</b> abaixo (não precisa de chave). A busca por Nicho/Cidade usa a chave do Google Places, se você tiver; sem chave, ela abre o Google Maps para você capturar com a extensão. Empresas <b className="text-red-600">SEM SITE NO GOOGLE</b> ganham um site pronto (prévia no ar) em Clientes de Sites e viram leads com as variáveis {"{cidade}"}, {"{nota}"} e {"{link_site}"}.</p><MapsExtensionCard toast={toast} /><GooglePlacesSearch toast={toast} onImported={onImported} /></div>
      )}
    </Modal>
  );
}

function FileTab({ onImported, toast }: { onImported: () => void; toast: Toast }) {
  const [rows, setRows] = useState<{ name: string; phone: string; email?: string }[]>([]);
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  async function pick(f?: File) {
    if (!f) return;
    try {
      const s = await readSheetFile(f);
      let ip = guessColumn(s.headers, [/telefone|celular|whats|fone|phone|numero/]);
      const iname = guessColumn(s.headers, [/^nome|name|cliente|contato|empresa|fantasia/], [ip]);
      const iemail = guessColumn(s.headers, [/e-?mail/]);
      if (ip < 0) ip = s.headers.findIndex((_, i) => s.rows.slice(0, 20).filter((r) => normPhone(r[i])).length >= 3);
      if (ip < 0) throw new Error("Não achei a coluna de telefone. Use um cabeçalho como \"Telefone\".");
      const out = s.rows.map((r) => ({ name: iname >= 0 ? String(r[iname] ?? "").trim() : "", phone: normPhone(r[ip]), email: iemail >= 0 ? String(r[iemail] ?? "").trim() : "" })).filter((r) => r.phone);
      setRows(out);
      toast(`${out.length} telefones válidos encontrados em ${s.rows.length} linhas.`);
    } catch (e) { toast((e as Error).message, "bad"); }
  }
  const fromPaste = useMemo(() => pasted.split(/\n+/).map((l) => {
    const phone = normPhone(l.match(/[+\d][\d\s().-]{8,}/)?.[0]);
    const name = l.replace(/[+\d][\d\s().-]{8,}/, "").replace(/[,;\t-]+/g, " ").trim();
    return { name, phone };
  }).filter((r) => r.phone), [pasted]);
  const all = [...rows, ...fromPaste];
  async function save() {
    setBusy(true);
    try {
      const r = await apiFetch<any>("/api/prospect/leads", { method: "POST", json: { leads: all, source: rows.length ? "arquivo" : "colado" } });
      toast(`${r.created} lead(s) importado(s) · ${r.duplicated} já existiam · ${r.invalid} inválidos`);
      setRows([]); setPasted(""); onImported();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-3 text-sm">
      <div onClick={() => inputRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
        className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-accent/40 bg-accent/5 p-5 text-center hover:bg-accent/10">
        <Upload className="h-6 w-6 text-accent" /><b>Enviar planilha .csv ou .xlsx</b><span className="text-xs text-muted">colunas Nome e Telefone (e-mail opcional)</span>
        <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {rows.length > 0 && <p className="text-xs text-ok">✓ {rows.length} contatos da planilha prontos para importar</p>}
      <div><Label hint="(um por linha — nome opcional)">Ou cole os números</Label><Textarea rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={"Maria Silva, (11) 98888-7777\n21 99999-0000"} /></div>
      <p className="text-xs text-muted">Todos os números são normalizados para 55 + DDD + número. Duplicados são ignorados.</p>
      <Button onClick={save} loading={busy} disabled={!all.length}><Plus className="h-4 w-4" /> Importar {all.length} contato(s)</Button>
    </div>
  );
}

// "Falo com {quem}?" → "Valdinei" · "João ou com Maria" · "o responsável"
function quemOf(c: any) {
  const f = (n: string) => (n || "").trim().split(/\s+/)[0] ?? "";
  const s = [...new Set<string>((c.socios ?? []).map(f).filter(Boolean))];
  if (s.length === 1) return s[0];
  if (s.length === 2) return `${s[0]} ou com ${s[1]}`;
  return "o responsável";
}

function CnaeTab({ onImported, toast }: { onImported: () => void; toast: Toast }) {
  const [cnae, setCnae] = useState("");
  const [uf, setUf] = useState("SP");
  const [city, setCity] = useState("");
  const [cities, setCities] = useState<{ id: string; nome: string }[]>([]);
  const [situacao, setSituacao] = useState("ativa");
  const [limit, setLimit] = useState(200);
  const [f, setF] = useState<Record<string, any>>({ comTelefone: true });
  const [res, setRes] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { setCity(""); if (!uf) return setCities([]); apiFetch<any[]>(`/api/prospect/cities?uf=${uf}`).then(setCities).catch(() => setCities([])); }, [uf]);
  const set = (k: string, v: any) => setF((x) => {
    const n = { ...x, [k]: v };
    if (v && k === "somenteMei") n.excluirMei = false; if (v && k === "excluirMei") n.somenteMei = false;
    if (v && k === "somenteFixo") n.somenteCelular = false; if (v && k === "somenteCelular") n.somenteFixo = false;
    if (v && k === "somenteMatriz") n.somenteFilial = false; if (v && k === "somenteFilial") n.somenteMatriz = false;
    return n;
  });
  async function search(more = false) {
    setBusy(more ? "more" : "search"); setError("");
    try {
      const r = await apiFetch<any>("/api/prospect/cnae", { method: "POST", json: { cnae, uf, municipio: city || undefined, ativa: situacao === "ativa", limit, cursor: more ? cursor : undefined, filters: f } });
      const list = more ? [...res, ...r.companies.filter((c: any) => !res.some((x) => x.cnpj === c.cnpj))] : r.companies;
      setRes(list); setCursor(r.cursor);
      if (!more) setSel(new Set(list.filter((c: any) => c.telefone).map((c: any) => c.cnpj)));
      if (!r.companies.length) setError(r.totalRaw ? "Nenhuma empresa com esses filtros nas páginas lidas. Tente \"Carregar mais\" ou afrouxe os filtros." : "Nenhuma empresa encontrada para esse CNAE/região.");
    } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }
  async function importSel() {
    const chosen = res.filter((c) => sel.has(c.cnpj) && c.telefone);
    setBusy("import");
    try {
      const r = await apiFetch<any>("/api/prospect/leads", { method: "POST", json: { source: "cnae", leads: chosen.map((c) => ({ name: c.dono || "", company: c.nomeFantasia || c.razaoSocial, cnpj: c.cnpj, phone: c.telefone, email: c.email, city: c.cidade, uf: c.uf, extra: { cidade: c.cidade, empresa: c.nomeFantasia || c.razaoSocial, dono: c.dono || "", socios: (c.socios ?? []).join(", "), quem: quemOf(c), site_atual: c.siteProvavel || "" } })) } });
      toast(`${r.created} empresa(s) importada(s) · ${r.duplicated} já existiam`);
      onImported();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  async function sitesAndDispatch(dispatch: boolean) {
    const chosen = res.filter((c) => sel.has(c.cnpj) && c.telefone);
    setBusy(dispatch ? "sites-go" : "sites");
    try {
      const r = await apiFetch<any>("/api/prospect/cnae-sites", { method: "POST", json: { companies: chosen, label: SHORTCUTS.find((x) => x.cnae === cnae)?.label, dispatch } });
      toast(`${r.funnel === "plataforma" ? "🚀 Funil Plataforma (Scala AI primeiro, site depois) · " : ""}✅ ${r.sites} prévias de site criadas (Clientes de Sites → Remessas: "${r.batch}") · ${r.leads} leads novos${dispatch ? r.dispatchError ? ` · disparo: ${r.dispatchError}` : ` · 🚀 disparo iniciado para ${r.dispatched}` : ""}`);
      onImported();
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  const withPhone = res.filter((c) => c.telefone).length;
  const withEmail = res.filter((c) => c.email).length;
  const chk = (k: string, label: string) => (
    <label key={k} className={cn("flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition", f[k] ? "border-accent bg-accent/12 text-accent" : "border-line text-muted hover:text-ink")}>
      <input type="checkbox" className="accent-[var(--color-accent)]" checked={!!f[k]} onChange={(e) => set(k, e.target.checked)} /> {label}
    </label>
  );
  const exportRows = () => res.map((c) => ({ "Nome Fantasia": c.nomeFantasia, "Razão Social": c.razaoSocial, CNPJ: c.cnpj, "Telefone 1": c.telefone, "Telefone 2": c.telefone2, "E-mail": c.email, Bairro: c.bairro, CEP: c.cep, Cidade: c.cidade, UF: c.uf, Abertura: c.abertura, MEI: c.mei ? "Sim" : "Não", Tipo: c.matriz ? "Matriz" : "Filial", Situação: c.situacao }));
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-1.5">{CNAE_POPULAR.map((s) => <button key={s.label} onClick={() => setCnae(s.cnae)} className={cn("rounded-full border px-2.5 py-1 text-xs", cnae === s.cnae ? "border-accent/50 bg-accent/15 text-accent" : "border-line text-muted hover:text-ink")}>{s.label}</button>)}</div>
      <div><Label>Ramo de atividade ({CNAE_ALL.length} opções)</Label><Select value={CNAE_ALL.some((x) => x.cnae === cnae) ? cnae : ""} onChange={(e) => e.target.value && setCnae(e.target.value)}><option value="">Escolha o ramo da empresa…</option>{CNAE_GROUPS.map((g) => <optgroup key={g.group} label={g.group}>{g.items.map((x) => <option key={x.label} value={x.cnae}>{x.label}</option>)}</optgroup>)}</Select></div>
      <div className="grid gap-2 sm:grid-cols-4">
        <div className="sm:col-span-2"><Label>CNAE</Label><Input value={cnae} onChange={(e) => setCnae(e.target.value)} placeholder="ex.: 5611201 (vários: separe por vírgula)" /></div>
        <div><Label>UF</Label><Select value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Todas</option>{UFS.map((u) => <option key={u}>{u}</option>)}</Select></div>
        <div><Label>Município</Label><Select value={city} onChange={(e) => setCity(e.target.value)}><option value="">Todos</option>{cities.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select></div>
        <div><Label>Bairro</Label><Input value={f.bairro ?? ""} onChange={(e) => set("bairro", e.target.value)} placeholder="ex.: Centro" /></div>
        <div><Label>CEP</Label><Input value={f.cep ?? ""} onChange={(e) => set("cep", e.target.value)} placeholder="início do CEP, ex.: 01310" /></div>
        <div><Label>DDD</Label><Input value={f.ddd ?? ""} onChange={(e) => set("ddd", e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="ex.: 11" /></div>
        <div><Label>Situação Cadastral</Label><Select value={situacao} onChange={(e) => setSituacao(e.target.value)}><option value="ativa">Ativa</option><option value="todas">Todas</option></Select></div>
        <div><Label>Data de Abertura – de</Label><Input type="date" value={f.aberturaDe ?? ""} onChange={(e) => set("aberturaDe", e.target.value)} /></div>
        <div><Label>Data de Abertura – até</Label><Input type="date" value={f.aberturaAte ?? ""} onChange={(e) => set("aberturaAte", e.target.value)} /></div>
        <div><Label>Limite</Label><Select value={String(limit)} onChange={(e) => setLimit(Number(e.target.value))}>{[50, 100, 200, 500, 1000].map((n) => <option key={n} value={n}>{n} empresas</option>)}</Select></div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {chk("secundaria", "Incluir atividade secundária")}
        {chk("somenteMei", "Somente MEI")}{chk("excluirMei", "Excluir MEI")}
        {chk("comTelefone", "Com telefone")}{chk("somenteFixo", "Somente fixo")}{chk("somenteCelular", "Somente celular")}
        {chk("somenteMatriz", "Somente Matriz")}{chk("somenteFilial", "Somente Filial")}
        {chk("comEmail", "Com e-mail")}
      </div>
      <div className="flex items-center gap-3">
        <Button onClick={() => search(false)} loading={busy === "search"} disabled={!cnae.trim()}><Search className="h-4 w-4" /> Buscar empresas</Button>
        <p className="text-[11px] text-muted">Dados públicos da Receita Federal, sem custo. O <b>dono</b> vem do quadro de sócios (ou do nome do MEI). <b>Site?</b>: "SEM SITE" quando a empresa não tem e-mail com domínio próprio (estimativa). E-mail aparece quando a empresa informou à Receita.</p>
      </div>
      {error && <ErrorBox error={error} />}
      {res.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="accent">{res.length} empresas</Badge><Badge tone="ok">{withPhone} com telefone</Badge><Badge tone="violet">{withEmail} com e-mail</Badge><Badge>{sel.size} selecionadas</Badge>
            <Button size="sm" variant="ghost" onClick={() => setSel(new Set(res.filter((c) => c.telefone).map((c) => c.cnpj)))}>Selecionar com telefone</Button>
            <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>Limpar</Button>
          </div>
          <div className="max-h-96 overflow-auto rounded-xl border border-line">
            <table className="w-full min-w-[980px] text-xs">
              <thead className="sticky top-0 bg-panel-2 text-left text-[11px] uppercase text-muted"><tr><th className="p-2" /><th>Empresa</th><th>Dono / sócios</th><th>Site?</th><th>CNPJ</th><th>Telefone 1</th><th>Telefone 2</th><th>E-mail</th><th>Bairro</th><th>Cidade</th><th>Abertura</th><th>Tipo</th></tr></thead>
              <tbody>{res.map((c) => (
                <tr key={c.cnpj} className={cn("border-t border-line", !c.telefone && "opacity-50")}>
                  <td className="p-2"><input type="checkbox" disabled={!c.telefone} checked={sel.has(c.cnpj)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(c.cnpj); else s.delete(c.cnpj); setSel(s); }} /></td>
                  <td className="max-w-[200px] py-1.5"><div className="truncate font-semibold">{c.nomeFantasia || c.razaoSocial}</div>{c.nomeFantasia && <div className="truncate text-[10px] text-muted">{c.razaoSocial}</div>}</td>
                  <td className="max-w-[170px] py-1.5">{c.socios?.length ? <div className="truncate" title={c.socios.join(", ")}><b>{c.socios[0]}</b>{c.socios.length > 1 && <span className="text-muted"> +{c.socios.length - 1}</span>}</div> : <span className="text-muted">—</span>}</td>
                  <td className="whitespace-nowrap">{c.siteProvavel ? <a href={c.siteProvavel} target="_blank" rel="noreferrer" className="text-accent" title="Pelo domínio do e-mail">provável</a> : <span className="rounded bg-red-500/12 px-1.5 py-0.5 text-[10px] font-bold text-red-600">SEM SITE</span>}</td>
                  <td className="whitespace-nowrap font-mono">{c.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}</td>
                  <td className="whitespace-nowrap font-mono">{c.telefone ? <>{fmtPhone(c.telefone)}{c.celular && <span className="ml-1 rounded bg-green-500/15 px-1 text-[9px] font-bold text-green-600">CEL</span>}</> : "—"}</td>
                  <td className="whitespace-nowrap font-mono">{c.telefone2 ? fmtPhone(c.telefone2) : "—"}</td>
                  <td className="max-w-[180px] truncate">{c.email ? <a href={`mailto:${c.email}`} className="text-accent">{c.email}</a> : "—"}</td>
                  <td className="max-w-[110px] truncate">{c.bairro || "—"}</td>
                  <td className="whitespace-nowrap">{c.cidade}/{c.uf}</td>
                  <td className="whitespace-nowrap">{c.abertura ? c.abertura.split("-").reverse().join("/") : "—"}</td>
                  <td className="whitespace-nowrap">{c.matriz ? "Matriz" : "Filial"}{c.mei ? " · MEI" : ""}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={importSel} loading={busy === "import"} disabled={!sel.size}><Plus className="h-4 w-4" /> Importar {sel.size} selecionada(s)</Button>
            <Button onClick={() => sitesAndDispatch(true)} loading={busy === "sites-go"} disabled={!sel.size || !!busy} title="Cria a prévia de site de quem está SEM SITE e já dispara a abordagem pedindo pelo dono"><Globe className="h-4 w-4" /> Criar prévias de site + disparar</Button>
            <Button variant="ghost" onClick={() => sitesAndDispatch(false)} loading={busy === "sites"} disabled={!sel.size || !!busy}><Globe className="h-4 w-4" /> Só criar prévias de site</Button>
            {cursor && <Button variant="ghost" onClick={() => search(true)} loading={busy === "more"}>Carregar mais</Button>}
            <Button variant="ghost" onClick={() => exportSheet(exportRows(), `empresas-cnae-${cnae.split(",")[0]}`, "xlsx")}><Download className="h-4 w-4" /> Excel</Button>
            <Button variant="ghost" onClick={() => exportSheet(exportRows(), `empresas-cnae-${cnae.split(",")[0]}`, "csv")}><Download className="h-4 w-4" /> CSV</Button>
            <Button variant="ghost" onClick={() => { navigator.clipboard.writeText(res.filter((c) => c.email).map((c) => c.email).join("\n")); toast(`${withEmail} e-mails copiados.`); }}>Copiar e-mails</Button>
            <Button variant="ghost" onClick={() => { navigator.clipboard.writeText(res.flatMap((c) => [c.telefone, c.telefone2]).filter(Boolean).join("\n")); toast("Números copiados."); }}>Copiar números</Button>
          </div>
        </>
      )}
    </div>
  );
}

// ================= Nova campanha de disparo =================
const VARS = [["{saudacao}", "Bom dia/Boa tarde"], ["{quem}", "Dono (ou 'o responsável')"], ["{nome}", "Nome"], ["{empresa}", "Empresa"], ["{cidade}", "Cidade"], ["{nota}", "Nota Google"], ["{link_site}", "Link do site"], ["{telefone}", "Telefone"]];
const SDR_OPENERS = ["{saudacao}, {nome}! Espero que esteja tudo certo por aí. Estou falando com o responsável pela {empresa}?", "{saudacao}, {nome}! Espero que esteja tudo bem por aí. Estou falando com o responsável pela {empresa}?", "{saudacao}, {nome}! Espero que esteja tudo certo por aí. Por gentileza, estou falando com o responsável pela {empresa}?"];
const GOOGLE_TEMPLATE = "Olá {nome}! Tudo bem? Encontrei o perfil da sua empresa no Google Meu Negócio aqui em {cidade} (parabéns pela nota de {nota} estrelas!), mas vi que no botão 'Site' do Google vocês ainda não têm nenhum link — e muita gente acaba fechando com o concorrente por não encontrar um site antes de chamar. Para mostrar na prática como fica, já criamos e colocamos no ar uma página profissional para vocês: {link_site}. Dá uma olhada! Se quiser atualizar qualquer dado que não estava no Google, me avisa. Para manter ele ativo no ar com hospedagem e botão de pagamento direto para seus clientes, custa só R$ 39,90/mês. Quer que eu já te mande o link de ativação?";

// Números avulsos: "Nome, número" ou só o número (um por linha), sem precisar importar
function parseLoose(t: string) {
  return t.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l, i) => {
    const phone = normPhone(l.match(/\+?[\d\s().-]{10,}/)?.[0] ?? "");
    const name = l.replace(/\+?[\d\s().-]{10,}/, "").replace(/[,;|\t-]+/g, " ").trim();
    return { id: `avulso-${i}-${phone}`, name, company: "", phone, extra: {} };
  }).filter((x) => x.phone);
}

function CampaignBuilder({ leads, crm, onCreated, toast, channelHint }: { leads: any[]; crm: any[]; onCreated: (id: string) => void; toast: Toast; channelHint?: string | null }) {
  const [source, setSource] = useState<"leads" | "crm">("leads");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const [avulsos, setAvulsos] = useState("");
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [checking, setChecking] = useState(false);
  const [focus, setFocus] = useState(0);
  const boxes = useRef<(HTMLTextAreaElement | null)[]>([]);
  const [objetivo, setObjetivo] = useState("");
  const [variants, setVariants] = useState<string[]>(["Olá {nome}! Tudo bem? ", "", ""]);
  const [genBusy, setGenBusy] = useState(false);
  const [quantity, setQuantity] = useState(0);
  const [channel, setChannel] = useState<"whatsapp" | "sms" | "wa_oficial">("whatsapp");
  const [official, setOfficial] = useState<OfficialPick>(null);
  const hasSms = useHasModule()("sms");
  // Menu lateral: "Disparo SMS" / "Disparo WhatsApp" abrem já no canal certo
  useEffect(() => { if (channelHint === "sms" && hasSms) setChannel("sms"); else if (channelHint === "whatsapp") setChannel("whatsapp"); }, [channelHint, hasSms]);
  const [useAi, setUseAi] = useState(true);
  const [audio, setAudio] = useState(false);
  const [audioText, setAudioText] = useState("");
  const [minDelay, setMinDelay] = useState(35);
  const [maxDelay, setMaxDelay] = useState(90);
  const [busy, setBusy] = useState(false);
  const [schedOn, setSchedOn] = useState(false);
  const [schedAt, setSchedAt] = useState("");
  const base = source === "leads" ? leads : crm;
  const shown = base.filter((c) => !q || `${c.name} ${c.company ?? ""} ${c.phone} ${c.city ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  useEffect(() => setSel(new Set()), [source]);
  const filled = variants.filter((v) => v.trim());
  const useVariants = filled.length > 1;
  const message = filled[0] ?? "";
  const loose = useMemo(() => parseLoose(avulsos), [avulsos]);
  const chosen = [...base.filter((c) => sel.has(c.id)), ...loose.filter((l) => !base.some((c) => sel.has(c.id) && c.phone === l.phone))]
    .filter((c) => !invalid.has(c.phone)).slice(0, quantity > 0 ? quantity : undefined);
  useEffect(() => setQuantity(sel.size + loose.length), [sel.size, loose.length]);
  const fill = (t: string, c: any) => {
    const x = c.extra ?? {};
    return t.replace(/\{nome\}/gi, String(c.name || c.company || "").split(" ")[0]).replace(/\{empresa\}/gi, c.company || x.empresa || "sua empresa")
      .replace(/\{cidade\}/gi, x.cidade || c.city || "sua cidade").replace(/\{nota\}/gi, x.nota || "").replace(/\{link_site\}/gi, x.link_site || "").replace(/\{telefone\}/gi, c.phone || "")
      .replace(/\(parabéns pela nota de\s+estrelas!\)\s*/g, "");
  };
  function insertVar(v: string) {
    const el = boxes.current[focus];
    const cur = variants[focus] ?? "";
    const at = el ? el.selectionStart ?? cur.length : cur.length;
    const end = el ? el.selectionEnd ?? at : at;
    setVariants(variants.map((x, j) => (j === focus ? cur.slice(0, at) + v + cur.slice(end) : x)));
    requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(at + v.length, at + v.length); } });
  }
  async function validate() {
    const phones = [...new Set([...base.filter((c) => sel.has(c.id)).map((c) => c.phone), ...loose.map((l) => l.phone)])];
    if (!phones.length) return toast("Selecione contatos ou digite números avulsos.", "bad");
    setChecking(true);
    try {
      const bad = new Set(invalid); const ok = new Set(checked);
      for (let i = 0; i < phones.length; i += 500) {
        const r = await apiFetch<any>("/api/prospect/validate", { method: "POST", json: { phones: phones.slice(i, i + 500) } });
        for (const x of r.results) { ok.add(x.number); if (!x.exists) bad.add(x.number); else bad.delete(x.number); }
      }
      setInvalid(bad); setChecked(ok);
      const nBad = phones.filter((p) => bad.has(p)).length;
      toast(`${phones.length - nBad} números têm WhatsApp · ${nBad} não existem (removidos do disparo)`);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setChecking(false); }
  }
  async function generate() {
    setGenBusy(true);
    try { const r = await apiFetch<{ variacoes: string[] }>("/api/broadcast/generate", { method: "POST", json: { objetivo } }); setVariants(r.variacoes); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setGenBusy(false); }
  }
  async function create(start: boolean) {
    setBusy(true);
    try {
      const recipients = chosen.map((c) => ({ name: c.name || c.company || "", company: c.company || c.extra?.empresa || "", phone: c.phone, vars: { ...(c.city ? { cidade: c.city } : {}), ...(c.extra ?? {}) } }));
      const c = await apiFetch<any>("/api/broadcast", { method: "POST", json: channel === "wa_oficial"
        ? { channel, name, message: official?.body ?? "", templateName: official?.name, templateLang: official?.lang, minDelay: 3, maxDelay: 8, quantity, recipients }
        : { channel, name, message: useVariants ? "" : message, variants: useVariants ? variants : [], useAi, audioText: audio && channel === "whatsapp" ? audioText : "", minDelay, maxDelay, quantity, recipients } });
      if (start && schedOn) {
        if (!schedAt) throw new Error("Escolha o dia e a hora do agendamento.");
        await apiFetch(`/api/broadcast/${c.id}`, { method: "POST", json: { action: "schedule", at: localInputToIso(schedAt) } });
      } else if (start) await apiFetch(`/api/broadcast/${c.id}`, { method: "POST", json: { action: "start" } });
      toast(start && schedOn ? `Disparo agendado para ${fmtWhen(schedAt)}.` : start ? "Disparo iniciado!" : "Campanha criada.");
      setSel(new Set());
      onCreated(c.id);
    } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); }
  }
  return (
    <Card title="Novo disparo em massa" icon={<Megaphone className="h-4 w-4" />}>
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted">Canal</span>
        {([["whatsapp", "WhatsApp", MessageCircle], ["wa_oficial", "WhatsApp API Oficial", ShieldCheck], ["sms", "Enviar SMS", MessageSquareText]] as const).map(([k, l, I]) => (
          <button key={k} onClick={() => { if (k === "sms" && !hasSms) { window.location.href = "/assinatura?recurso=sms"; return; } setChannel(k); }} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm", channel === k ? "border-accent/40 bg-accent/15 font-medium text-accent" : "border-line text-muted hover:text-ink")}><I className="h-4 w-4" />{l}{k === "sms" && !hasSms ? " 🔒" : ""}</button>
        ))}
        {channel === "sms" && <span className="text-[11px] text-muted">SMS Brasil pela Comtele · o texto final vai por SMS</span>}
        {channel === "wa_oficial" && <span className="text-[11px] text-muted">Pela API Oficial da Meta, com modelo aprovado · sem risco de bloqueio do número por disparo</span>}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-1">
            {([["leads", `Leads captados (${leads.length})`], ["crm", `Contatos do CRM (${crm.length})`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setSource(k)} className={cn("rounded-lg border px-2.5 py-1 text-xs", source === k ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted")}>{l}</button>
            ))}
            <Badge tone="accent">{sel.size} selecionados</Badge>
          </div>
          <div className="mb-2 flex gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar por nome, cidade, telefone" className="py-1.5" />
            <Button size="sm" variant="ghost" onClick={() => setSel(new Set([...sel, ...shown.map((c) => c.id)]))}>Todos</Button>
            <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>Limpar</Button>
          </div>
          <div className="max-h-72 space-y-0.5 overflow-y-auto rounded-xl border border-line p-1">
            {!shown.length && <div className="p-4 text-center text-xs text-muted">Nenhum contato. Use “Captar / Importar Leads”.</div>}
            {shown.slice(0, 800).map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-panel-2/60">
                <input type="checkbox" checked={sel.has(c.id)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(c.id); else s.delete(c.id); setSel(s); }} />
                <span className="min-w-0 flex-1 truncate">{c.name || c.company || "—"}</span>
                <span className={cn("font-mono text-xs", invalid.has(c.phone) ? "text-bad line-through" : "text-muted")}>{fmtPhone(c.phone)}</span>
                {checked.has(c.phone) && (invalid.has(c.phone) ? <XCircle className="h-3.5 w-3.5 text-bad" /> : <CheckCircle2 className="h-3.5 w-3.5 text-ok" />)}
              </label>
            ))}
          </div>
          <div className="mt-3">
            <Label hint="um por linha: “Nome, número” ou só o número">Números avulsos (sem importar)</Label>
            <Textarea rows={4} value={avulsos} onChange={(e) => setAvulsos(e.target.value)} placeholder={"João, 11 98888-7777\n21 99999-0000"} />
            <div className="mt-1 flex flex-wrap gap-1">{loose.map((l) => <span key={l.id} className={cn("rounded-full border px-2 py-0.5 font-mono text-[10px]", invalid.has(l.phone) ? "border-bad/40 text-bad line-through" : checked.has(l.phone) ? "border-ok/40 text-ok" : "border-line text-muted")}>{l.name ? `${l.name} · ` : ""}{fmtPhone(l.phone)}</span>)}</div>
          </div>
          {channel === "whatsapp" && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-panel-2/40 p-2.5">
              <Button size="sm" onClick={validate} loading={checking}><ShieldCheck className="h-4 w-4" /> Verificar números no WhatsApp</Button>
              {checked.size > 0 && <span className="text-xs"><b className="text-ok">{[...checked].filter((p) => !invalid.has(p)).length} válidos</b> · <b className="text-bad">{invalid.size} sem WhatsApp</b> (não recebem o disparo)</span>}
              {invalid.size > 0 && <Button size="sm" variant="ghost" onClick={() => { setSel(new Set([...sel].filter((id) => !invalid.has(base.find((c) => c.id === id)?.phone)))); setAvulsos(avulsos.split("\n").filter((l) => !invalid.has(normPhone(l.match(/\+?[\d\s().-]{10,}/)?.[0] ?? ""))).join("\n")); }}><Trash2 className="h-3.5 w-3.5" /> Remover inválidos da lista</Button>}
            </div>
          )}
        </div>
        <div className="space-y-3">
          <div><Label>Nome da campanha</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Promoção de dezembro" /></div>
          {channel === "wa_oficial" ? <WaOfficialPicker value={official} onChange={setOfficial} toast={toast} /> : <>
          <div className="rounded-xl border border-accent-2/30 bg-accent-2/5 p-3">
            <Label>✨ Gerador automático de mensagens com IA</Label>
            <div className="flex gap-2">
              <Input value={objetivo} onChange={(e) => setObjetivo(e.target.value)} placeholder="Ex.: oferecer site profissional por R$ 497 com link www.exemplo.com" />
              <Button onClick={generate} loading={genBusy} disabled={!objetivo.trim()}><Sparkles className="h-4 w-4" /> Gerar 3</Button>
            </div>
            <p className="mt-1 text-[11px] text-muted">Cria 3 mensagens diferentes com as variáveis <b>{"{nome}"}</b> e <b>{"{empresa}"}</b>. Elas se alternam a cada contato novo.</p>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent/5 p-3">
            <Switch checked={useAi} onChange={setUseAi} />
            <div className="text-sm"><b className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-accent" /> Variar mensagens automaticamente com ChatGPT (Anti-Banimento)</b><p className="text-xs text-muted">Antes de cada envio o gpt-4o-mini reescreve a mensagem mantendo a mesma oferta e links, variando saudação e estrutura — nenhuma mensagem fica idêntica.</p></div>
          </div>
          {channel === "whatsapp" && <div className="rounded-xl border border-line p-3">
            <label className="flex items-center gap-2 text-sm"><Switch checked={audio} onChange={setAudio} /><AudioLines className="h-4 w-4 text-accent-2" /> Enviar também um áudio com voz ElevenLabs</label>
            {audio && <Textarea className="mt-2" rows={3} value={audioText} onChange={(e) => setAudioText(e.target.value)} placeholder="Texto que será falado no áudio (pode usar {nome})" />}
          </div>}
          </>}
          {channel !== "wa_oficial" && <div className="grid grid-cols-3 gap-2">
            <div><Label>Qtd. de disparos</Label><Input type="number" min={1} max={sel.size || undefined} value={quantity} onChange={(e) => setQuantity(Math.max(0, Number(e.target.value)))} /></div>
            <div><Label>Intervalo mínimo (s)</Label><Input type="number" min={10} value={minDelay} onChange={(e) => setMinDelay(Number(e.target.value))} /></div>
            <div><Label>Intervalo máximo (s)</Label><Input type="number" min={10} value={maxDelay} onChange={(e) => setMaxDelay(Number(e.target.value))} /></div>
          </div>}
          <p className="text-[11px] text-muted">Intervalo aleatório entre cada envio. A fila continua rodando no servidor mesmo com o painel fechado (verificação a cada minuto).</p>
          <SchedulePicker enabled={schedOn} onEnabled={setSchedOn} value={schedAt} onChange={setSchedAt} label={channel === "sms" ? "Agendar o envio dos SMS (dia, data e hora)" : "Agendar o disparo (dia, data e hora)"} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => create(true)} loading={busy} disabled={!chosen.length || (channel === "wa_oficial" ? !official : !message.trim() && !useVariants && !audioText.trim())}>{schedOn ? <CalendarClock className="h-4 w-4" /> : <Play className="h-4 w-4" />} {schedOn ? "Agendar" : channel === "sms" ? "Iniciar SMS" : "Iniciar disparo"} ({chosen.length})</Button>
            <Button variant="ghost" onClick={() => create(false)} loading={busy} disabled={!chosen.length}>Salvar sem iniciar</Button>
          </div>
        </div>
      </div>
      {channel !== "wa_oficial" && <div className="mt-4 rounded-2xl border border-accent/30 bg-accent/5 p-3">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <b className="mr-1 text-sm">Mensagens (até 3, alternadas a cada contato)</b>
          <span className="text-[11px] text-muted">Clique numa variável para inserir onde está o cursor:</span>
          {VARS.map(([v, l]) => <button key={v} type="button" onClick={() => insertVar(v)} className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-on-accent shadow-sm transition hover:scale-105">{l} <span className="font-mono opacity-80">{v}</span></button>)}
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setVariants([...SDR_OPENERS])} title="1ª mensagem curta só para o cliente responder; a IA segue o roteiro depois">🤖 Abertura SDR (pergunta pelo responsável)</Button>
          <Button size="sm" variant="ghost" onClick={() => setVariants([GOOGLE_TEMPLATE, variants[1], variants[2]])}>📍 Modelo Google sem site</Button>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          {variants.map((v, i) => (
            <div key={i} className={cn("rounded-xl border bg-panel p-2 transition", focus === i ? "border-accent shadow-md" : "border-line")}>
              <div className="mb-1 flex items-center gap-2 text-xs font-semibold"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accent text-on-accent">{i + 1}</span> Mensagem {i + 1}{i > 0 && <span className="font-normal text-muted">(opcional)</span>}</div>
              <textarea ref={(el) => { boxes.current[i] = el; }} onFocus={() => setFocus(i)} rows={6} value={v} onChange={(e) => setVariants(variants.map((x, j) => (j === i ? e.target.value : x)))} placeholder={i === 0 ? "Ex.: Bom dia {nome}! Falo com {nome} da empresa {empresa}?" : "Outra versão da mensagem…"} className="w-full resize-y rounded-lg border-0 bg-transparent p-1 text-sm outline-none" />
            </div>
          ))}
        </div>
      </div>}
      {channel !== "wa_oficial" && chosen.length > 0 && (useVariants || message.trim()) && (
        <div className="mt-4">
          <Label>Prévia ({Math.min(6, chosen.length)} de {chosen.length} disparos){useAi ? " — o ChatGPT ainda reescreve cada uma antes de enviar" : ""}</Label>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] text-xs">
              <thead className="bg-panel-2/60 text-left text-muted"><tr><th className="p-2">Nome</th><th>Empresa</th><th>Mensagem</th></tr></thead>
              <tbody>{chosen.slice(0, 6).map((c, i) => {
                const t = filled[i % Math.max(1, filled.length)] ?? "";
                return <tr key={c.id} className="border-t border-line align-top"><td className="p-2 font-medium">{c.name || "—"}</td><td className="p-2">{c.company || "—"}</td><td className="whitespace-pre-wrap p-2">{fill(t, c)}</td></tr>;
              })}</tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}

const IST: Record<string, { label: string; icon: React.ElementType; cls: string }> = {
  PENDING: { label: "Pendente", icon: Clock, cls: "text-muted" }, SENT: { label: "Enviado", icon: CheckCircle2, cls: "text-ok" }, ERROR: { label: "Erro", icon: XCircle, cls: "text-bad" },
};
const CST: Record<string, { label: string; tone: "ok" | "warn" | "neutral" | "accent" }> = { draft: { label: "Rascunho", tone: "neutral" }, running: { label: "Enviando", tone: "accent" }, scheduled: { label: "Agendado", tone: "accent" }, paused: { label: "Pausado", tone: "warn" }, done: { label: "Concluído", tone: "ok" } };

function CampaignDetail({ id, onChanged, toast }: { id: string; onChanged: () => void; toast: Toast }) {
  const [c, setC] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [schedOpen, setSchedOpen] = useState(false);
  const [schedAt, setSchedAt] = useState("");
  const load = () => apiFetch<any>(`/api/broadcast/${id}`).then(setC).catch((e) => toast((e as Error).message, "bad"));
  useEffect(() => { setC(null); load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Enquanto a tela está aberta, o navegador também "empurra" a fila (intervalos exatos)
  useEffect(() => {
    if (c?.status !== "running") return;
    const t = setInterval(async () => {
      setNow(Date.now());
      if (c.nextSendAt && Date.parse(c.nextSendAt) > Date.now()) return;
      try { await apiFetch(`/api/broadcast/${id}`, { method: "POST", json: { action: "tick" } }); } catch { /* ignore */ }
      await load();
      onChanged();
    }, 3000);
    return () => clearInterval(t);
  }, [c?.status, c?.nextSendAt, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(action);
    try { await apiFetch(`/api/broadcast/${id}`, { method: "POST", json: { action, ...extra } }); await load(); onChanged(); if (action === "schedule") setSchedOpen(false); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(null); }
  }
  if (!c) return <Card><Loading /></Card>;
  const total = c.items.length;
  const sent = c.items.filter((i: any) => i.status === "SENT").length;
  const errors = c.items.filter((i: any) => i.status === "ERROR").length;
  const done = sent + errors;
  const wait = c.status === "running" && c.nextSendAt ? Math.max(0, Math.round((Date.parse(c.nextSendAt) - now) / 1000)) : null;
  return (
    <Card title={c.name} icon={<Megaphone className="h-4 w-4" />} actions={<Badge tone={CST[c.status]?.tone ?? "neutral"}>{CST[c.status]?.label ?? c.status}</Badge>}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{done}/{total} processados · <b className="text-ok">{sent} enviados</b> · <b className="text-bad">{errors} erros</b> · intervalo {c.minDelay}–{c.maxDelay}s {c.useAi && "· ✨ variação GPT"}</span>
        {wait !== null && <span className="flex items-center gap-1 text-accent"><Loader2 className="h-3 w-3 animate-spin" /> próximo envio em {wait}s</span>}
      </div>
      {c.status === "scheduled" && c.nextSendAt && <div className="mb-2 flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/5 p-2.5 text-sm"><CalendarClock className="h-4 w-4 text-accent" /> Começa sozinho em <b>{fmtWhen(c.nextSendAt)}</b></div>}
      <div className="mb-3 h-3 overflow-hidden rounded-full bg-panel-2">
        <div className="h-full rounded-full bg-gradient-to-r from-accent-2 to-accent transition-all duration-700" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {c.status !== "running" && c.status !== "done" && <Button onClick={() => act("start")} loading={busy === "start"}><Play className="h-4 w-4" /> {c.status === "scheduled" ? "Enviar agora" : "Iniciar"}</Button>}
        {c.status !== "running" && c.status !== "done" && <Button variant="ghost" onClick={() => { setSchedAt(c.nextSendAt && c.status === "scheduled" ? toLocalInput(new Date(c.nextSendAt)) : ""); setSchedOpen(!schedOpen); }}><CalendarClock className="h-4 w-4" /> {c.status === "scheduled" ? "Mudar agendamento" : "Agendar"}</Button>}
        {c.status === "scheduled" && <Button variant="ghost" onClick={() => act("pause")} loading={busy === "pause"}><Pause className="h-4 w-4" /> Cancelar agendamento</Button>}
        {c.status === "running" && <Button variant="ghost" onClick={() => act("pause")} loading={busy === "pause"}><Pause className="h-4 w-4" /> Pausar</Button>}
        {schedOpen && <div className="w-full space-y-2"><SchedulePicker enabled onEnabled={(v) => !v && setSchedOpen(false)} value={schedAt} onChange={setSchedAt} label="Agendar para (dia, data e hora)" /><Button size="sm" disabled={!schedAt} loading={busy === "schedule"} onClick={() => act("schedule", { at: localInputToIso(schedAt) })}><CalendarClock className="h-4 w-4" /> Confirmar agendamento</Button></div>}
        {errors > 0 && <Button variant="ghost" onClick={() => act("retry")} loading={busy === "retry"}><RotateCcw className="h-4 w-4" /> Reenviar erros</Button>}
        <Button variant="ghost" onClick={() => exportSheet(c.items.map((i: any) => ({ Nome: i.name, Empresa: i.company ?? "", Telefone: i.phone, Status: IST[i.status]?.label ?? i.status, "Mensagem enviada": i.text, Erro: i.error ?? "", "Enviado em": i.sentAt ? dateTimeBR(i.sentAt) : "" })), `disparo-${c.name}`, "csv")}><Download className="h-4 w-4" /> Exportar Lista (CSV)</Button>
      </div>
      <div className="max-h-[460px] space-y-1.5 overflow-y-auto">
        {c.items.map((i: any) => {
          const S = IST[i.status] ?? IST.PENDING;
          return (
            <div key={i.id} className="rounded-xl border border-line bg-bg/30 p-2.5 text-sm">
              <div className="flex items-center gap-2"><S.icon className={cn("h-4 w-4", S.cls)} /><b className="truncate">{i.name || "—"}</b>{i.company && <span className="truncate text-xs text-muted">· {i.company}</span>}<span className="font-mono text-xs text-muted">{fmtPhone(i.phone)}</span><span className={cn("ml-auto text-xs", S.cls)}>{S.label}{i.sentAt ? ` · ${dateTimeBR(i.sentAt)}` : ""}</span></div>
              {i.text && <p className="mt-1.5 whitespace-pre-wrap rounded-lg bg-panel-2/60 p-2 text-xs">{i.text}</p>}
              {i.error && <p className={`mt-1 text-xs ${i.status === "PENDING" ? "text-amber-600" : "text-bad"}`}>{i.error}</p>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// Oferecer site para UM número: prévia pronta com o nome da empresa + abertura no WhatsApp (a IA segue o Funil Site)
function SingleSiteOffer({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const [f, setF] = useState({ phone: "", company: "", segment: "", city: "", contact: "" });
  const [busy, setBusy] = useState<"" | "preview" | "send">("");
  const [res, setRes] = useState<{ previa: string; sent: boolean } | null>(null);
  async function go(dispatch: boolean) {
    setBusy(dispatch ? "send" : "preview"); setRes(null);
    try { const r = await apiFetch<{ previa: string; sent: boolean }>("/api/prospect/single", { method: "POST", json: { ...f, dispatch } }); setRes(r); onDone(); toast(dispatch ? "Mensagem enviada. A IA continua a conversa e manda a prévia." : "Prévia criada."); }
    catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Card title="Oferecer site para um número" icon={<Globe className="h-4 w-4" />}>
      <p className="mb-3 text-xs text-muted">Coloque o WhatsApp e o nome da empresa. O sistema cria a prévia do site com a cara da empresa e a IA chama no WhatsApp: pergunta pelo responsável e envia o link da prévia.</p>
      <div className="grid gap-2 md:grid-cols-5">
        <div><Label>WhatsApp *</Label><Input value={f.phone} onChange={set("phone")} placeholder="71 99999-9999" /></div>
        <div><Label>Empresa *</Label><Input value={f.company} onChange={set("company")} placeholder="Pizzaria do João" /></div>
        <div><Label>Ramo</Label><Input value={f.segment} onChange={set("segment")} placeholder="Pizzaria" /></div>
        <div><Label>Cidade</Label><Input value={f.city} onChange={set("city")} placeholder="Salvador" /></div>
        <div><Label>Nome do dono</Label><Input value={f.contact} onChange={set("contact")} placeholder="João" /></div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button onClick={() => go(true)} loading={busy === "send"} disabled={!!busy}><MessageCircle className="h-4 w-4" /> Criar prévia e chamar no WhatsApp</Button>
        <Button variant="ghost" onClick={() => go(false)} loading={busy === "preview"} disabled={!!busy}><Globe className="h-4 w-4" /> Só criar a prévia</Button>
        {res && <a href={res.previa} target="_blank" rel="noreferrer" className="text-sm text-accent underline">Ver prévia</a>}
      </div>
    </Card>
  );
}

export default function Page() {
  const [v, setV] = useState(0);
  const leads = useApi<any[]>(`/api/prospect/leads?v=${v}`);
  const crm = useApi<any[]>(`/api/prospect/crm?v=${v}`);
  const [vc, setVc] = useState(0);
  const camps = useApi<any[]>(`/api/broadcast?v=${v}&c=${vc}`);
  const [capture, setCapture] = useState<false | "file" | "cnae" | "google">(false);
  const sp = useSearchParams();
  const captar = sp.get("captar");
  const canal = sp.get("canal");
  useEffect(() => { if (captar === "file" || captar === "cnae" || captar === "google") setCapture(captar); }, [captar]);
  useEffect(() => { if (canal) setTimeout(() => document.getElementById("disparo")?.scrollIntoView({ behavior: "smooth", block: "start" }), 300); }, [canal]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selLeads, setSelLeads] = useState<Set<string>>(new Set());
  const { toast, node } = useToast();
  const hasProsp = useHasModule()("prospeccao");
  const refresh = () => setV((x) => x + 1);
  useEffect(() => { if (!openId && camps.data?.length) setOpenId(camps.data[0].id); }, [camps.data, openId]);
  async function removeLeads() {
    if (!confirm(`Excluir ${selLeads.size} lead(s)?`)) return;
    try { await apiFetch("/api/prospect/leads", { method: "DELETE", json: { ids: [...selLeads] } }); setSelLeads(new Set()); refresh(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  async function removeCampaign(id: string) {
    if (!confirm("Excluir esta campanha e a fila dela?")) return;
    try { await apiFetch(`/api/broadcast/${id}`, { method: "DELETE" }); if (openId === id) setOpenId(null); refresh(); }
    catch (e) { toast((e as Error).message, "bad"); }
  }
  return (
    <>
      {node}
      <PageHeader title={hasProsp ? "Prospecção & Disparo em Massa" : "Disparo em Massa"} subtitle="Capte leads (planilha, lista ou CNAE) e dispare no WhatsApp com variação por ChatGPT e intervalo aleatório."
        actions={<Button onClick={() => setCapture("file")}><Users className="h-4 w-4" /> Captar / Importar Leads</Button>} />
      <div className="space-y-4">
        {hasProsp && <SingleSiteOffer toast={toast} onDone={refresh} />}
        <Card title="Leads captados" icon={<Users className="h-4 w-4" />} actions={<div className="flex gap-1.5">{selLeads.size > 0 && <Button size="sm" variant="danger" onClick={removeLeads}><Trash2 className="h-3.5 w-3.5" /> Excluir {selLeads.size}</Button>}<Button size="sm" variant="ghost" onClick={() => leads.data && exportSheet(leads.data.map((l) => ({ Nome: l.name, Empresa: l.company, CNPJ: l.cnpj, Telefone: l.phone, "E-mail": l.email, Cidade: l.city, UF: l.uf, Origem: l.source })), "leads-prospeccao", "csv")}><Download className="h-3.5 w-3.5" /> CSV</Button></div>}>
          {leads.loading ? <Loading /> : leads.error ? <ErrorBox error={leads.error} /> : !leads.data?.length ? (
            <Empty><button onClick={() => setCapture("file")} className="text-accent">Captar / Importar Leads</button> por planilha, lista colada ou pelo extrator de empresas por CNAE.</Empty>
          ) : (
            <div className="max-h-64 overflow-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="sticky top-0 bg-panel text-left text-xs uppercase text-muted"><tr><th className="py-2"><input type="checkbox" checked={selLeads.size === leads.data.length} onChange={(e) => setSelLeads(e.target.checked ? new Set(leads.data!.map((l) => l.id)) : new Set())} /></th><th>Nome</th><th>Empresa</th><th>Telefone</th><th>E-mail</th><th>Cidade</th><th>Origem</th></tr></thead>
                <tbody>{leads.data.map((l) => (
                  <tr key={l.id} className="border-t border-line">
                    <td className="py-1.5"><input type="checkbox" checked={selLeads.has(l.id)} onChange={(e) => { const s = new Set(selLeads); if (e.target.checked) s.add(l.id); else s.delete(l.id); setSelLeads(s); }} /></td>
                    <td className="max-w-[200px] truncate">{l.name || l.company || "—"}</td>
                    <td className="max-w-[180px] truncate text-xs text-muted">{l.company || "—"}</td>
                    <td className="font-mono text-xs">{fmtPhone(l.phone)}</td>
                    <td className="max-w-[180px] truncate text-xs">{l.email || "—"}</td>
                    <td className="text-xs">{l.city ? `${l.city}/${l.uf}` : "—"}</td>
                    <td><Badge>{l.source === "cnae" ? "CNAE" : l.source === "arquivo" ? "Planilha" : l.source === "colado" ? "Lista" : l.source === "google" ? "Google" : l.source}</Badge></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Card>

        <div id="disparo" className="scroll-mt-4"><CampaignBuilder leads={leads.data ?? []} crm={crm.data ?? []} channelHint={canal} onCreated={(id) => { refresh(); setOpenId(id); }} toast={toast} /></div>

        <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
          <Card title="Campanhas" icon={<ClipboardPaste className="h-4 w-4" />}>
            {camps.loading ? <Loading /> : !camps.data?.length ? <Empty>Nenhuma campanha ainda.</Empty> : (
              <div className="space-y-1.5">
                {camps.data.map((c) => (
                  <div key={c.id} onClick={() => setOpenId(c.id)} className={cn("cursor-pointer rounded-xl border p-2.5 text-sm transition", openId === c.id ? "border-accent/50 bg-accent/10" : "border-line hover:bg-panel-2/50")}>
                    <div className="flex items-center gap-2"><b className="min-w-0 flex-1 truncate">{c.channel === "sms" ? "📱 " : ""}{c.name}</b><Badge tone={CST[c.status]?.tone ?? "neutral"}>{CST[c.status]?.label ?? c.status}</Badge></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-panel-2"><div className="h-full bg-accent" style={{ width: `${c.total ? ((c.sent + c.error) / c.total) * 100 : 0}%` }} /></div>
                    <div className="mt-1 flex items-center text-[11px] text-muted"><span>{c.status === "scheduled" && c.nextSendAt ? `📅 ${fmtWhen(c.nextSendAt)} · ` : ""}{c.sent}/{c.total} enviados{c.error ? ` · ${c.error} erros` : ""}</span><button onClick={(e) => { e.stopPropagation(); removeCampaign(c.id); }} className="ml-auto hover:text-bad"><Trash2 className="h-3.5 w-3.5" /></button></div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          {openId ? <CampaignDetail id={openId} onChanged={() => setVc((x) => x + 1)} toast={toast} /> : <Card><Empty>Selecione uma campanha para ver a fila e o texto gerado para cada contato.</Empty></Card>}
        </div>
      </div>
      {capture && <CaptureModal key={capture} initial={capture} onClose={() => setCapture(false)} onImported={() => { refresh(); }} toast={toast} />}
    </>
  );
}

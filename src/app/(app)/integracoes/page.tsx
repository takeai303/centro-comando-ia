"use client";
// Central de Integrações: plataformas de venda (webhook de entrada) + CRMs externos (importar contatos)
import { useState } from "react";
import { Check, Copy, Download, Plug, Search, Unplug } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ClaudeConnector } from "@/components/ClaudeConnector";
import { apiFetch, Badge, Button, Card, ErrorBox, Input, Label, Loading, Modal, useApi, useToast } from "@/components/ui";
import { cn, dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Crm = { id: string; name: string; tokenLabel: string; extraLabel?: string; help: string; connected: boolean; extra: string; lastImport: string | null; lastCount: number };
type Data = { webhookBase: string; salesByPlatform: Record<string, number>; crms: Crm[] };

const PLATFORMS: { id: string; name: string; tag?: string }[] = [
  { id: "hotmart", name: "Hotmart" }, { id: "kiwify", name: "Kiwify" }, { id: "eduzz", name: "Eduzz" }, { id: "monetizze", name: "Monetizze" },
  { id: "perfectpay", name: "Perfect Pay" }, { id: "braip", name: "Braip" }, { id: "ticto", name: "Ticto" }, { id: "greenn", name: "Greenn" },
  { id: "hubla", name: "Hubla" }, { id: "guru", name: "Digital Manager Guru" }, { id: "kirvano", name: "Kirvano" }, { id: "lastlink", name: "Lastlink" },
  { id: "logzz", name: "Logzz", tag: "Pós-venda e entrega" }, { id: "herospark", name: "HeroSpark", tag: "Cursos e e-mail" },
  { id: "tmb", name: "TMB" }, { id: "cartpanda", name: "Cartpanda" }, { id: "yampi", name: "Yampi" }, { id: "shopify", name: "Shopify" },
  { id: "nuvemshop", name: "Nuvemshop" }, { id: "stripe", name: "Stripe" }, { id: "pagarme", name: "Pagar.me" }, { id: "pagbank", name: "PagBank" },
  { id: "infinitepay", name: "InfinitePay" }, { id: "asaas", name: "Asaas (outra conta)" }, { id: "principia", name: "Principia" },
  { id: "voomp", name: "Voomp" }, { id: "yever", name: "Yever" },
];
const WORDMARK = ["logzz", "herospark"];

function Logo({ id, size = 44 }: { id: string; size?: number }) {
  const wide = WORDMARK.includes(id);
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5", wide && "px-1.5")} style={{ width: wide ? size * 2 : size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/integrations/${id}.png`} alt="" className={wide ? "max-h-[70%] w-auto" : "h-full w-full object-cover"} />
    </span>
  );
}

function CopyBox({ value }: { value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-panel-2 p-2">
      <code className="min-w-0 flex-1 truncate text-xs">{value}</code>
      <Button size="sm" onClick={() => { navigator.clipboard.writeText(value); setOk(true); setTimeout(() => setOk(false), 2000); }}>
        {ok ? <><Check className="h-3.5 w-3.5" /> Copiado</> : <><Copy className="h-3.5 w-3.5" /> Copiar</>}
      </Button>
    </div>
  );
}

export default function IntegracoesPage() {
  const { data, error, loading, reload } = useApi<Data>("/api/integrations");
  const [q, setQ] = useState("");
  const [plat, setPlat] = useState<(typeof PLATFORMS)[number] | null>(null);
  const [crm, setCrm] = useState<Crm | null>(null);
  const [token, setToken] = useState("");
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast, node } = useToast();

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox error={error ?? "Erro ao carregar."} />;
  const filter = (n: string) => n.toLowerCase().includes(q.toLowerCase());

  async function runCrm(action: "import" | "disconnect") {
    if (!crm) return;
    setBusy(true);
    try {
      const r = await apiFetch<any>("/api/integrations/crm", { method: "POST", json: { id: crm.id, token: token || undefined, extra: crm.extraLabel ? extra : undefined, action } });
      if (action === "disconnect") toast(`${crm.name} desconectado.`);
      else toast(`${crm.name}: ${r.created} contatos novos no seu CRM (${r.found} encontrados).`);
      setCrm(null); setToken(""); reload();
    } catch (e) { toast(e instanceof Error ? e.message : "Erro", "bad"); }
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      {node}
      <PageHeader title="Integrações" subtitle="Conecte suas plataformas de venda e seu CRM. As vendas caem no painel na hora e os compradores entram no seu CRM." />
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar integração…" className="pl-9" />
      </div>

      <ClaudeConnector toast={toast} />

      <Card title="Plataformas de venda" icon={<Plug className="h-4 w-4" />}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {PLATFORMS.filter((p) => filter(p.name)).map((p) => {
            const n = data.salesByPlatform[p.id] ?? 0;
            return (
              <button key={p.id} onClick={() => setPlat(p)} className="group flex items-center gap-3 rounded-2xl border border-line bg-panel-2 p-3 text-left transition hover:border-ok/60 hover:shadow-md">
                <Logo id={p.id} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted">{p.tag ?? "Vendas e reembolsos"}</span>
                </span>
                {n > 0 ? <Badge tone="ok">{n} {n === 1 ? "venda" : "vendas"}</Badge> : <span className="rounded-lg bg-ok px-2.5 py-1 text-xs font-semibold text-white opacity-90 group-hover:opacity-100">Conectar</span>}
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Já usa outro CRM? Traga seus contatos" icon={<Download className="h-4 w-4" />}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.crms.filter((c) => filter(c.name)).map((c) => (
            <button key={c.id} onClick={() => { setCrm(c); setToken(""); setExtra(c.extra); }} className="group flex items-center gap-3 rounded-2xl border border-line bg-panel-2 p-3 text-left transition hover:border-ok/60 hover:shadow-md">
              <Logo id={c.id} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.name}</span>
                <span className="block truncate text-xs text-muted">{c.connected && c.lastImport ? `Importado ${dateTimeBR(c.lastImport)}` : "Importar contatos"}</span>
              </span>
              {c.connected ? <Badge tone="ok">Conectado</Badge> : <span className="rounded-lg bg-ok px-2.5 py-1 text-xs font-semibold text-white opacity-90 group-hover:opacity-100">Conectar</span>}
            </button>
          ))}
        </div>
      </Card>

      <Modal open={!!plat} onClose={() => setPlat(null)} title={plat ? <span className="flex items-center gap-3"><Logo id={plat.id} size={36} /> Conectar {plat.name}</span> : ""}>
        {plat && (
          <div className="space-y-4 text-sm">
            <div>
              <Label>1. Copie este endereço</Label>
              <CopyBox value={`${data.webhookBase}&platform=${plat.id}`} />
            </div>
            <div className="space-y-1">
              <Label>2. Cole na {plat.name}</Label>
              <p className="text-muted">Entre na {plat.name} → procure <b>Webhook</b> (fica em Configurações, Integrações, Ferramentas ou Apps) → <b>Adicionar webhook</b> → cole o endereço.</p>
            </div>
            <div className="space-y-1">
              <Label>3. Marque os eventos</Label>
              <p className="text-muted">Venda aprovada / pagamento confirmado e, se tiver, reembolso e chargeback. Salve.</p>
            </div>
            <div className="rounded-xl border border-ok/30 bg-ok/10 p-3 text-ok">Pronto. Cada venda aparece no painel, toca a notificação de venda e o comprador entra no seu CRM com a etiqueta “{plat.name}”.</div>
          </div>
        )}
      </Modal>

      <Modal open={!!crm} onClose={() => setCrm(null)} title={crm ? <span className="flex items-center gap-3"><Logo id={crm.id} size={36} /> {crm.name}</span> : ""}>
        {crm && (
          <div className="space-y-4 text-sm">
            <p className="text-muted">{crm.help}</p>
            <div><Label>{crm.tokenLabel}</Label><Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder={crm.connected ? "Já salvo — deixe em branco para usar o mesmo" : "Cole aqui"} /></div>
            {crm.extraLabel && <div><Label>{crm.extraLabel}</Label><Input value={extra} onChange={(e) => setExtra(e.target.value)} /></div>}
            <div className="flex flex-wrap gap-2">
              <Button variant="success" loading={busy} onClick={() => runCrm("import")}><Download className="h-4 w-4" /> {crm.connected ? "Importar de novo" : "Conectar e importar contatos"}</Button>
              {crm.connected && <Button variant="ghost" disabled={busy} onClick={() => runCrm("disconnect")}><Unplug className="h-4 w-4" /> Desconectar</Button>}
            </div>
            <p className="text-xs text-muted">Contatos repetidos (mesmo telefone ou e-mail) não são duplicados. Eles entram na etapa “Novo” do seu CRM com a etiqueta “{crm.name}”.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}

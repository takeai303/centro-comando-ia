"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, CalendarClock, CreditCard, ShieldCheck, Undo2, Sparkles, Lock, Check, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { PremiumOffer } from "@/components/PremiumOffer";
import { apiFetch, Badge, Button, Card, ErrorBox, Input, Label, Loading, useApi, useToast } from "@/components/ui";
import { MODULES, PLANS, PLAN_BY_ID, PROMO_UP, planFor, planRank, type PlanTier } from "@/lib/modules";
import { brl, dateBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const METHOD: Record<string, string> = { PIX: "Pix", CREDIT_CARD: "Cartão de crédito", DEBIT_CARD: "Cartão de débito", BOLETO: "Boleto (antigo)", UNDEFINED: "—" };

function Upgrade({ data, toast, reload }: { data: any; toast: (t: string, tone?: "ok" | "bad") => void; reload: () => void }) {
  const sp = useSearchParams();
  const recurso = sp.get("recurso") ?? "";
  const need = recurso ? planFor(recurso) : null;
  const wanted = (sp.get("plano") as PlanTier) || need?.id || "";
  const ciclo = "mensal" as "mensal" | "anual"; // upgrade só no mensal
  // Vindo do funil: ?plano=negocio&chaves=0 (upsell R$ 397) ou &oferta=197 (downsell: R$ 197 no 1º mês)
  const [keys, setKeys] = useState<boolean>(sp.get("chaves") === "0" ? false : Boolean(data.keysIncluded));
  const promoUp = sp.get("oferta") === String(PROMO_UP.first);
  const [doc, setDoc] = useState("");
  const [metodo, setMetodo] = useState<"pix" | "cartao">("pix");
  const [busy, setBusy] = useState("");
  const [waiting, setWaiting] = useState(Boolean(data.pendingUpgrade?.tier));
  const current = data.planTier as string;
  const options = PLANS.filter((p) => !current || planRank(p.id) > planRank(current) || (p.id === current && p.keysOption && !data.keysIncluded));
  const startTier = useRef(current);
  // Aguardando o Asaas: assim que o plano mudar, recarrega com tudo liberado
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(async () => {
      const me = await apiFetch<any>("/api/billing/me").catch(() => null);
      if (me && (me.planTier !== startTier.current || !me.pendingUpgrade?.tier)) { clearInterval(t); toast("🚀 Upgrade liberado! Atualizando o painel…"); setTimeout(() => { window.location.href = "/assinatura"; }, 1500); }
    }, 5000);
    return () => clearInterval(t);
  }, [waiting, toast]);

  async function upgrade(tier: PlanTier) {
    if (!data.hasDocument && doc.replace(/\D/g, "").length < 11) { toast("Informe o CPF ou CNPJ para emitir a cobrança.", "bad"); return; }
    setBusy(tier);
    const win = window.open("", "_blank");
    try {
      const init = { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include" as const, body: JSON.stringify({ tier, ciclo, keys, document: doc, metodo, promo: promoUp && tier === PROMO_UP.tier && !keys }) };
      let res = await fetch("/.netlify/functions/asaas-upgrade-plan", init);
      if (res.status === 404) res = await fetch("/api/billing/upgrade", init); // ambiente local
      const r = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(r.error || "Não foi possível gerar a cobrança.");
      if (r.invoiceUrl) { if (win) win.location.href = r.invoiceUrl; else window.location.href = r.invoiceUrl; } else win?.close();
      toast("Fatura aberta em nova aba. Assim que o pagamento for confirmado, o novo plano é liberado aqui na hora.");
      setWaiting(true); reload();
    } catch (e) { win?.close(); toast((e as Error).message, "bad"); } finally { setBusy(""); }
  }
  const price = (t: PlanTier) => { const p = data.plans[t]; const k = keys && PLAN_BY_ID[t].keysOption; return ciclo === "anual" ? (k ? p.yearlyKeys : p.yearly) : (k ? p.monthlyKeys : p.monthly); };
  const label = MODULES.find((m) => m.id === recurso)?.label ?? (recurso === "agentes" ? "Mais agentes de IA" : "");

  return (
    <Card className="mb-4" title="Fazer upgrade" icon={<Sparkles className="h-4 w-4" />}>
      {recurso && <div className="mb-3 flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm"><Lock className="h-4 w-4 text-accent" /> <b>{label || "Este recurso"}</b> está disponível a partir do plano <b>{need?.name ?? PLAN_BY_ID[wanted as PlanTier]?.name ?? "superior"}</b>.</div>}
      {waiting && <div className="mb-3 flex items-center gap-2 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Aguardando o pagamento do upgrade{data.pendingUpgrade?.tier ? ` para o plano ${PLAN_BY_ID[data.pendingUpgrade.tier as PlanTier]?.name}` : ""}. {data.pendingUpgrade?.invoiceUrl && <a href={data.pendingUpgrade.invoiceUrl} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">Abrir fatura</a>}</div>}
      {!options.length ? <p className="text-sm text-muted">Você já está no plano mais completo. 🎉</p> : <>
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
          <div className="inline-flex rounded-full border border-line p-1">{[false, true].map((k) => <button key={String(k)} onClick={() => setKeys(k)} className={`rounded-full px-3 py-1 text-xs font-semibold ${keys === k ? "bg-accent text-on-accent" : "text-muted"}`}>{k ? "Use a nossa chave" : "Minhas chaves de IA"}</button>)}</div>
          <div className="inline-flex rounded-full border border-line p-1">{(["pix", "cartao"] as const).map((m) => <button key={m} onClick={() => setMetodo(m)} className={`rounded-full px-3 py-1 text-xs font-semibold ${metodo === m ? "bg-accent text-on-accent" : "text-muted"}`}>{m === "pix" ? "Pix Automático" : "Cartão de crédito"}</button>)}</div>
          {!data.hasDocument && <div className="flex items-center gap-2"><Label>CPF/CNPJ</Label><Input className="w-44 py-1 text-xs" value={doc} onChange={(e) => setDoc(e.target.value)} placeholder="para a cobrança" /></div>}
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {options.filter((p) => p.id !== current || keys).map((p) => (
            <div key={p.id} className={`flex flex-col rounded-2xl border p-4 ${p.id === wanted ? "border-accent bg-accent/5 shadow-lg" : "border-line"}`}>
              <div className="text-sm font-black uppercase tracking-wider text-accent">{p.name}</div>
              {promoUp && p.id === PROMO_UP.tier && !keys
                ? <><div className="text-2xl font-black">{brl(PROMO_UP.first)}<span className="text-xs font-medium text-muted"> no 1º mês</span></div><div className="text-[11px] text-muted">depois {brl(PROMO_UP.then)}/mês · oferta só desta página</div></>
                : <div className="text-2xl font-black">{brl(price(p.id))}<span className="text-xs font-medium text-muted">/{ciclo === "anual" ? "ano" : "mês"}</span></div>}
              {keys && !p.keysOption && <div className="text-[11px] text-muted">neste plano você usa a sua chave</div>}
              <ul className="mt-2 space-y-1 text-xs">{p.highlights.map((h) => <li key={h} className="flex gap-1.5"><Check className="h-3.5 w-3.5 shrink-0 text-ok" /> {h}</li>)}</ul>
              <p className="mt-2 flex-1 text-[11px] text-muted"><b className="text-ink">Ideal para:</b> {p.segments.join(" · ")}</p>
              <Button className="mt-3" onClick={() => upgrade(p.id)} loading={busy === p.id}><Sparkles className="h-4 w-4" /> Fazer Upgrade Agora via Asaas</Button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted">O novo plano começa a contar a partir do pagamento e a assinatura anterior é encerrada automaticamente.</p>
      </>}
    </Card>
  );
}

export default function Page() {
  const { data, error, loading, reload } = useApi<any>("/api/billing/me");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const [pixKey, setPixKey] = useState("");
  const kiwify = /kiwify/i.test(data?.lastPaymentMethod ?? "");
  const { toast, node } = useToast();

  async function refund() {
    if (!confirm(`Confirmar o pedido de estorno pela garantia de ${data.guaranteeDays} dias?\n\nO valor é devolvido, a assinatura é cancelada e o acesso ao painel é encerrado.`)) return;
    setBusy(true);
    try { const r = await apiFetch<any>("/api/billing/refund", { method: "POST", json: { pixKey } }); setDone(r); }
    catch (e) { toast((e as Error).message, "bad"); reload(); } finally { setBusy(false); }
  }

  if (done) return (
    <Card title="Pedido de estorno recebido" icon={<Undo2 className="h-4 w-4" />}>
      <p className="text-sm">{done.ok ? (kiwify ? "O reembolso foi solicitado na Kiwify e a assinatura foi cancelada. A Kiwify também te envia a confirmação por e-mail." : "O estorno foi feito no Asaas e a assinatura foi cancelada.") : "Recebemos seu pedido. Nossa equipe conclui o estorno em até 2 dias úteis."}</p>
      <p className="mt-2 text-sm text-muted">{done.info}</p>
      <p className="mt-2 text-xs text-muted">Enviamos estas informações também para o seu WhatsApp e e-mail.</p>
      <Button className="mt-4" onClick={() => { window.location.href = "/login"; }}>Sair</Button>
    </Card>
  );

  return (
    <>
      {node}
      <PageHeader title="Meu Plano & Upgrade" subtitle="Plano, limites, dias restantes, upgrade e garantia de 7 dias." />
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (<>
        <Suspense><Upgrade data={data} toast={toast} reload={reload} /></Suspense>
        <PremiumOffer />
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <Card title="Plano" icon={<BadgeCheck className="h-4 w-4" />}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="cc-tile cc-big">
                <div className="cc-label"><span className="cc-dot" />Dias restantes</div>
                <div className="cc-value">{data.daysLeft === null ? "∞" : Math.max(0, data.daysLeft)}</div>
                <div className="cc-sub">{data.expiresAt ? `válido até ${dateBR(data.expiresAt)}` : "acesso sem validade"}</div>
              </div>
              <div className="cc-tile cc-big">
                <div className="cc-label"><span className="cc-dot" />Plano</div>
                <div className="cc-value">{data.planTier ? PLAN_BY_ID[data.planTier as PlanTier]?.name : data.plan === "anual" ? "Anual" : data.plan === "mensal" ? "Mensal" : "Personalizado"}</div>
                <div className="cc-sub">{data.price ? `${brl(data.price)}/${data.plan === "anual" ? "ano" : "mês"}` : ""}{data.keysIncluded ? " · chaves de IA inclusas" : ""}</div>
              </div>
              <div className="cc-tile">
                <div className="cc-label"><span className="cc-dot" />WhatsApps</div>
                <div className="cc-value">{data.waLimit}</div>
              </div>
              <div className="cc-tile">
                <div className="cc-label"><span className="cc-dot" />Agentes de IA</div>
                <div className="cc-value">{data.agentLimit || "Ilimitados"}</div>
              </div>
            </div>
            {data.hasSubscription && data.invoiceUrl && (
              <a href={data.invoiceUrl} target="_blank" rel="noreferrer" className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1565c0] to-[#22c55e] px-4 py-3 font-bold text-white">
                <CreditCard className="h-4 w-4" /> {data.daysLeft !== null && data.daysLeft <= 5 ? "Renovar agora" : "Ver / antecipar próxima cobrança"}
              </a>
            )}
            <p className="mt-3 flex items-start gap-2 text-xs text-muted"><CalendarClock className="h-4 w-4 shrink-0" /> A renovação é automática pelo Asaas: perto do vencimento enviamos o link de pagamento no seu WhatsApp e e-mail. Se passar do último dia sem pagamento, o painel é bloqueado e liberado de novo assim que o pagamento for identificado.</p>
            {data.lastPaymentAt && <p className="mt-2 text-xs text-muted">Último pagamento: {brl(data.lastPaymentValue)} via {METHOD[data.lastPaymentMethod] ?? data.lastPaymentMethod} em {dateBR(data.lastPaymentAt)}.</p>}
          </Card>
          {data.trialEndsAt && (
            <Card title="🎁 Teste grátis" icon={<ShieldCheck className="h-4 w-4" />}>
              {data.trialCanceled
                ? <p className="text-sm">Teste cancelado: <b>nada será cobrado</b>. Você continua usando até {new Date(data.trialEndsAt).toLocaleDateString("pt-BR")}. Para continuar depois, escolha um plano abaixo.</p>
                : <>
                  <p className="text-sm">Seu teste vai até <b>{new Date(data.trialEndsAt).toLocaleDateString("pt-BR")}</b>. No dia seguinte começa a assinatura no cartão cadastrado{data.price ? ` (${Number(data.price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/mês)` : ""}. Se não quiser continuar, cancele aqui antes e nada é cobrado.</p>
                  <p className="mt-2 text-xs text-muted">Durante o teste a IA usa a chave da Scala AI. Depois do teste, conecte a sua chave da OpenAI em Tutoriais &amp; Chaves para a IA continuar respondendo (ou escolha o plano Grande Empresa &amp; Agência, que já vem com tudo incluso).</p>
                  <Button variant="danger" className="mt-3" loading={busy} onClick={async () => { if (!confirm("Cancelar o teste grátis? Nada será cobrado e o acesso vai até o fim do teste.")) return; setBusy(true); try { await apiFetch("/api/billing/cancel-trial", { method: "POST" }); toast("Teste cancelado. Nada será cobrado."); reload(); } catch (e) { toast((e as Error).message, "bad"); } finally { setBusy(false); } }}>Cancelar teste (sem cobrança)</Button>
                </>}
            </Card>
          )}
          <Card title={`Garantia de ${data.guaranteeDays} dias`} icon={<ShieldCheck className="h-4 w-4" />}>
            <p className="text-sm">{data.canRefund
              ? <>Você pode pedir o estorno até <b>{dateBR(data.guaranteeUntil)}</b>. O valor é devolvido e a assinatura é cancelada.</>
              : data.refundStatus ? <Badge tone="warn">Estorno {data.refundStatus === "refunded" ? "realizado" : "solicitado"}</Badge>
              : data.guaranteeUntil ? <>O prazo da garantia terminou em {dateBR(data.guaranteeUntil)}.</> : "A garantia começa a contar a partir do primeiro pagamento."}</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-left uppercase text-muted"><tr><th className="py-1.5 pr-2">Meio</th><th className="pr-2">Prazo para solicitar</th><th className="pr-2">Como o dinheiro volta</th><th>Observações</th></tr></thead>
                <tbody>
                  {Object.entries(data.rules).map(([k, r]: [string, any]) => (
                    <tr key={k} className={`border-t border-line align-top ${data.lastPaymentMethod === k ? "bg-accent/5 font-medium" : ""}`}>
                      <td className="py-2 pr-2">{r.label}</td><td className="pr-2">{r.deadline}</td><td className="pr-2">{r.how}</td><td>{r.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.canRefund && kiwify && <div className="mt-4 max-w-sm"><Label hint="Só se você pagou no Pix: a Kiwify devolve o valor nessa chave">Chave Pix para a devolução</Label><Input value={pixKey} onChange={(e) => setPixKey(e.target.value)} placeholder="CPF, e-mail, celular ou chave aleatória" /></div>}
            {data.canRefund && <Button variant="danger" className="mt-4" onClick={refund} loading={busy}><Undo2 className="h-4 w-4" /> Solicitar estorno (garantia)</Button>}
          </Card>
        </div>
      </>)}
    </>
  );
}

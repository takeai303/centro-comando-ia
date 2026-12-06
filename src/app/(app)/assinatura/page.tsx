"use client";
import { useState } from "react";
import { BadgeCheck, CalendarClock, CreditCard, ShieldCheck, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { apiFetch, Badge, Button, Card, ErrorBox, Loading, useApi, useToast } from "@/components/ui";
import { brl, dateBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
const METHOD: Record<string, string> = { PIX: "Pix", CREDIT_CARD: "Cartão de crédito", DEBIT_CARD: "Cartão de débito", BOLETO: "Boleto", UNDEFINED: "—" };

export default function Page() {
  const { data, error, loading, reload } = useApi<any>("/api/billing/me");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const { toast, node } = useToast();

  async function refund() {
    if (!confirm(`Confirmar o pedido de estorno pela garantia de ${data.guaranteeDays} dias?\n\nO valor é devolvido, a assinatura é cancelada e o acesso ao painel é encerrado.`)) return;
    setBusy(true);
    try { const r = await apiFetch<any>("/api/billing/refund", { method: "POST" }); setDone(r); }
    catch (e) { toast((e as Error).message, "bad"); reload(); } finally { setBusy(false); }
  }

  if (done) return (
    <Card title="Pedido de estorno recebido" icon={<Undo2 className="h-4 w-4" />}>
      <p className="text-sm">{done.ok ? "O estorno foi feito no Asaas e a assinatura foi cancelada." : "Recebemos seu pedido. Nossa equipe conclui o estorno em até 2 dias úteis."}</p>
      <p className="mt-2 text-sm text-muted">{done.info}</p>
      <p className="mt-2 text-xs text-muted">Enviamos estas informações também para o seu WhatsApp e e-mail.</p>
      <Button className="mt-4" onClick={() => { window.location.href = "/login"; }}>Sair</Button>
    </Card>
  );

  return (
    <>
      {node}
      <PageHeader title="Minha Assinatura" subtitle="Plano, dias restantes, renovação e garantia de 7 dias." />
      {loading ? <Loading /> : error ? <ErrorBox error={error} /> : (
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
                <div className="cc-value">{data.plan === "anual" ? "Anual" : data.plan === "mensal" ? "Mensal" : "Personalizado"}</div>
                <div className="cc-sub">{data.price ? `${brl(data.price)}/${data.plan === "anual" ? "ano" : "mês"}` : ""}</div>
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
            {data.canRefund && <Button variant="danger" className="mt-4" onClick={refund} loading={busy}><Undo2 className="h-4 w-4" /> Solicitar estorno (garantia)</Button>}
          </Card>
        </div>
      )}
    </>
  );
}

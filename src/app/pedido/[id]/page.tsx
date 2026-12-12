"use client";
// Página do pedido (depois do checkout): pagar, acompanhar a confirmação, acessar e ver as ofertas (upsell → downsell)
import { use, useEffect, useState } from "react";
import { CheckCircle2, Clock, CreditCard, ExternalLink, Gift, Loader2, PartyPopper, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Offer = { id: string; name: string; description: string; price: number; billing: string; image: string };
type View = {
  orgName: string; buyerName: string; mainPaid: boolean; thanksUrl?: string;
  items: { id: string; kind: string; name: string; value: number; billing: string; status: string; invoiceUrl: string; access: { name: string; url: string }[] }[];
  offers: { upsell: Offer | null; downsell: Offer | null };
};
const KIND: Record<string, string> = { main: "Pedido", bump: "Adicional", upsell: "Oferta especial", downsell: "Oferta especial" };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState("");
  const [declined, setDeclined] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const load = () => fetch(`/api/public/pedido/${id}`).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setV(d); }).catch((e) => setErr((e as Error).message));
  useEffect(() => { load(); try { setDeclined(JSON.parse(localStorage.getItem(`ped_${id}`) ?? "[]")); } catch { /* sem armazenamento */ } }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Atualiza sozinho até todos os pagamentos serem confirmados
  const pending = v?.items.some((i) => i.status !== "paid");
  useEffect(() => { if (!pending) return; const t = setInterval(load, 5000); return () => clearInterval(t); }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps
  const decline = (pid: string) => { const n = [...declined, pid]; setDeclined(n); try { localStorage.setItem(`ped_${id}`, JSON.stringify(n)); } catch { /* ignore */ } };
  async function accept(o: Offer) {
    setBusy(o.id); setErr("");
    const r = await fetch(`/api/public/pedido/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: o.id }) });
    const d = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setErr(d.error || "Não foi possível gerar a oferta.");
    await load();
    if (d.invoiceUrl) window.open(d.invoiceUrl, "_blank", "noopener");
  }
  // Upsell primeiro; se recusar, aparece o downsell
  const up = v?.offers.upsell && !declined.includes(v.offers.upsell.id) ? v.offers.upsell : null;
  const offer = v?.mainPaid ? (up ?? (v.offers.downsell && !declined.includes(v.offers.downsell.id) ? v.offers.downsell : null)) : null;
  const isDown = Boolean(offer && !up);
  // Funil de vendas: depois da compra (e das ofertas), leva para a página de obrigado do funil
  const goThanks = Boolean(v?.mainPaid && !offer && v?.thanksUrl && !pending);
  useEffect(() => { if (!goThanks || !v?.thanksUrl) return; const t = setTimeout(() => { window.location.href = v.thanksUrl!; }, 3500); return () => clearTimeout(t); }, [goThanks, v?.thanksUrl]);

  return (
    <main data-palette="scala" className="app-shell grid-bg min-h-screen p-4 sm:p-8">
      <div className="mx-auto w-full max-w-2xl space-y-4">
        {!v ? <div className="rounded-3xl border border-line bg-panel p-10 text-center text-sm text-muted">{err || <Loader2 className="mx-auto h-6 w-6 animate-spin" />}</div> : <>
          <div className="overflow-hidden rounded-3xl border border-line bg-panel shadow-[0_20px_60px_rgba(21,101,192,0.15)]">
            <div className="bg-gradient-to-br from-[#0b2a4a] via-[#0f4c75] to-[#12a37a] p-6 text-white">
              {v.orgName && <div className="text-xs font-bold uppercase tracking-widest text-[#7dffb8]">{v.orgName}</div>}
              <h1 className="mt-1 flex items-center gap-2 text-2xl font-black">{v.mainPaid ? <><PartyPopper className="h-6 w-6" /> Parabéns{v.buyerName ? `, ${v.buyerName}` : ""}!</> : "Falta só o pagamento"}</h1>
              <p className="mt-1 text-sm text-white/80">{v.mainPaid ? "Pagamento confirmado. Enviamos os detalhes no seu WhatsApp e no e-mail." : "Clique em pagar: a fatura abre em outra aba. Esta página atualiza sozinha quando o pagamento for confirmado."}</p>
            </div>
            <div className="space-y-2 p-4 sm:p-6">
              {goThanks && <a href={v.thanksUrl} className="block"><Button className="w-full py-3"><PartyPopper className="h-4 w-4" /> Continuar</Button></a>}
              {v.items.map((i) => (
                <div key={i.id} className="rounded-2xl border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {i.status === "paid" ? <CheckCircle2 className="h-5 w-5 text-ok" /> : <Clock className="h-5 w-5 text-warn" />}
                    <div className="min-w-0 flex-1"><div className="text-[11px] uppercase tracking-wider text-muted">{KIND[i.kind] ?? "Pedido"}</div><b className="block">{i.name}</b></div>
                    <b className="font-mono">{brl(i.value)}{i.billing === "monthly" ? "/mês" : ""}</b>
                  </div>
                  {i.status !== "paid" && i.invoiceUrl && <a href={i.invoiceUrl} target="_blank" rel="noreferrer" className="mt-3 block"><Button className="w-full py-3"><CreditCard className="h-4 w-4" /> Pagar agora (Pix ou cartão) <ExternalLink className="h-3.5 w-3.5" /></Button></a>}
                  {i.status !== "paid" && <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted"><Loader2 className="h-3 w-3 animate-spin" /> aguardando a confirmação do pagamento…</p>}
                  {i.access.map((a) => <a key={a.url} href={a.url} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-2 rounded-xl bg-ok/10 px-3 py-2 text-sm font-semibold text-ok"><ExternalLink className="h-4 w-4" /> Acessar {a.name}</a>)}
                </div>
              ))}
              {err && <p className="text-sm text-bad">{err}</p>}
            </div>
          </div>

          {offer && (
            <div className="overflow-hidden rounded-3xl border-2 border-[#f5b301] bg-panel shadow-xl">
              <div className="bg-[#f5b301] px-5 py-2 text-center text-sm font-black uppercase tracking-wider text-[#1f1300]">{isDown ? "Espere! Uma condição mais leve para você" : "Oferta exclusiva para quem acabou de comprar"}</div>
              <div className="grid gap-4 p-4 sm:grid-cols-[200px_1fr] sm:p-6">
                {offer.image && <img src={offer.image} alt={offer.name} className="mx-auto aspect-square w-full max-w-[260px] rounded-2xl object-cover" />}
                <div className="min-w-0">
                  <h2 className="flex items-center gap-2 text-xl font-black"><Sparkles className="h-5 w-5 text-[#d99a00]" /> {offer.name}</h2>
                  <p className="mt-1 text-sm text-muted">{offer.description}</p>
                  <div className="mt-3 text-3xl font-black">{brl(offer.price)}<span className="text-sm font-semibold text-muted">{offer.billing === "monthly" ? "/mês" : ""}</span></div>
                  <p className="text-xs text-muted">Com os mesmos dados do seu pedido, em 1 clique (Pix ou cartão).</p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Button className="flex-1 py-3" loading={busy === offer.id} onClick={() => accept(offer)}><Gift className="h-4 w-4" /> Sim, quero adicionar</Button>
                    <Button variant="ghost" onClick={() => decline(offer.id)}><X className="h-4 w-4" /> Não, obrigado</Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>}
      </div>
    </main>
  );
}

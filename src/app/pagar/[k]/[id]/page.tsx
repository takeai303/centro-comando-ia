"use client";
// Checkout Pix ou cartão de crédito (sem boleto) para produtos, sites e links gerados pela IA
import { Suspense, use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CreditCard, Loader2, Lock, QrCode, ShieldCheck } from "lucide-react";
import { Button, Input, Label } from "@/components/ui";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Checkout({ k, id }: { k: string; id: string }) {
  const sp = useSearchParams();
  const [item, setItem] = useState<{ orgName: string; name: string; description: string; value: number; cycle: string; image: string } | null>(null);
  const [err, setErr] = useState("");
  const [method, setMethod] = useState<"PIX" | "CREDIT_CARD">(sp.get("metodo") === "cartao" ? "CREDIT_CARD" : "PIX");
  const [f, setF] = useState({ name: "", document: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch(`/api/public/checkout?k=${k}&id=${id}`).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setItem(d); }).catch((e) => setErr((e as Error).message));
  }, [k, id]);
  const set = (x: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [x]: e.target.value });
  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/public/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ k, id, ...f, method, ref: sp.get("ref") ?? sp.get("src") ?? "" }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.invoiceUrl) { setBusy(false); return setErr(d.error || "Não foi possível gerar o pagamento. Tente novamente."); }
    window.location.href = d.invoiceUrl;
  }
  const period = item?.cycle === "MONTHLY" ? "/mês" : item?.cycle === "YEARLY" ? "/ano" : "";
  return (
    <main data-palette="scala" className="app-shell grid-bg flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-line bg-panel shadow-[0_20px_60px_rgba(21,101,192,0.15)]">
        {!item ? <div className="p-10 text-center text-sm text-muted">{err || <Loader2 className="mx-auto h-6 w-6 animate-spin" />}</div> : <>
          <div className="bg-gradient-to-br from-[#0b2a4a] via-[#0f4c75] to-[#12a37a] p-6 text-white">
            {item.orgName && <div className="text-xs font-bold uppercase tracking-widest text-[#7dffb8]">{item.orgName}</div>}
            <h1 className="mt-1 text-xl font-black">{item.name}</h1>
            {item.description && <p className="mt-1 text-sm text-white/75">{item.description}</p>}
            <div className="mt-3 text-3xl font-black">{brl(item.value)}<span className="text-sm font-semibold text-white/70">{period}</span></div>
          </div>
          <form onSubmit={pay} className="space-y-3 p-6">
            <div className="grid grid-cols-2 gap-2">
              {([["PIX", QrCode, item.cycle ? "Pix Automático" : "Pix", item.cycle ? "autoriza uma vez, débito mensal" : "aprovação na hora"], ["CREDIT_CARD", CreditCard, "Cartão de crédito", "aprovação na hora"]] as const).map(([m, I, t, d]) => (
                <button type="button" key={m} onClick={() => setMethod(m)} className={`rounded-xl border-2 p-3 text-left transition ${method === m ? "border-accent bg-accent/10" : "border-line hover:border-accent/40"}`}>
                  <I className="h-5 w-5 text-accent" /><div className="mt-1 text-sm font-bold">{t}</div><div className="text-[11px] text-muted">{d}</div>
                </button>
              ))}
            </div>
            <div><Label>Nome completo</Label><Input value={f.name} onChange={set("name")} required autoComplete="name" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>CPF ou CNPJ</Label><Input value={f.document} onChange={set("document")} required inputMode="numeric" /></div>
              <div><Label>WhatsApp</Label><Input value={f.phone} onChange={set("phone")} inputMode="tel" placeholder="(11) 99999-9999" /></div>
            </div>
            <div><Label>E-mail</Label><Input type="email" value={f.email} onChange={set("email")} required autoComplete="email" /></div>
            {err && <p className="text-sm text-bad">{err}</p>}
            <Button type="submit" loading={busy} className="w-full py-3">{method === "PIX" ? <QrCode className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />} Pagar com {method === "PIX" ? "Pix" : "cartão"}</Button>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted"><Lock className="h-3 w-3" /> Pagamento seguro processado pelo Asaas <ShieldCheck className="h-3 w-3" /></p>
          </form>
        </>}
      </div>
    </main>
  );
}

export default function Page({ params }: { params: Promise<{ k: string; id: string }> }) {
  const { k, id } = use(params);
  return <Suspense><Checkout k={k} id={id} /></Suspense>;
}

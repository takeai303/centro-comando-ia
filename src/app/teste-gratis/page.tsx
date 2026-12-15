"use client";
// Teste grátis de 7 dias: cadastro + cartão (guardado com segurança no Asaas, cobrança só no 8º dia)
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check, CreditCard, Gift, Loader2, Lock, ShieldCheck } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { Button, Input, Label } from "@/components/ui";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Trial = { enabled: boolean; days: number; plan: string; value: number; aiDaily: number };

function Form() {
  const sp = useSearchParams();
  const [t, setT] = useState<Trial | null>(null);
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", document: "", password: "", website: "", holderName: "", number: "", expiry: "", ccv: "", postalCode: "", addressNumber: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  useEffect(() => { fetch("/api/public/signup").then((r) => r.json()).then((d) => setT(d.trial ?? null)).catch(() => {}); }, []);
  const due = new Date(Date.now() + (t?.days ?? 7) * 86400_000).toLocaleDateString("pt-BR");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError("");
    const [mm, yy] = f.expiry.split("/").map((x) => x.trim());
    const res = await fetch("/api/public/signup", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trial: true, name: f.name, company: f.company, email: f.email, phone: f.phone, document: f.document, password: f.password, website: f.website, postalCode: f.postalCode, addressNumber: f.addressNumber, ref: sp.get("ref") ?? "", card: { holderName: f.holderName, number: f.number, expiryMonth: mm ?? "", expiryYear: yy ?? "", ccv: f.ccv } }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "Não foi possível iniciar o teste.");
    window.location.href = "/";
  }

  if (t && !t.enabled) return <p className="text-center text-sm">O teste grátis não está disponível no momento. <Link href="/planos" className="text-accent underline">Ver os planos</Link></p>;
  return (
    <form onSubmit={submit} className="w-full max-w-xl space-y-4 rounded-2xl border border-line bg-panel/95 p-6 shadow-[0_20px_70px_rgba(21,101,192,0.18)]">
      <div className="flex flex-col items-center text-center">
        <ScalaLogo className="mb-2 h-20" />
        <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-ok/15 px-3 py-1 text-xs font-bold text-ok"><Gift className="h-3.5 w-3.5" /> {t?.days ?? 7} DIAS GRÁTIS</span>
        <h1 className="text-xl font-black">Teste o Scala AI sem pagar nada agora</h1>
        <p className="mt-1 text-sm text-muted">Plano {t?.plan ?? "Pequena e Média Empresa"} completo, com a inteligência artificial já ligada: conecte seu WhatsApp, sua Google Agenda e comece a vender. Sem configurar chave nenhuma.</p>
      </div>
      <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
        {["IA atendendo e vendendo 24h no WhatsApp", "Agenda com Google Meet", "CRM, disparos e campanhas", "Cancele quando quiser no painel"].map((x) => <li key={x} className="flex items-center gap-2"><Check className="h-4 w-4 shrink-0 text-ok" />{x}</li>)}
      </ul>
      <input name="website" value={f.website} onChange={set("website")} className="hidden" tabIndex={-1} autoComplete="off" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Seu nome</Label><Input value={f.name} onChange={set("name")} required /></div>
        <div><Label>Empresa</Label><Input value={f.company} onChange={set("company")} required /></div>
        <div><Label>E-mail</Label><Input type="email" value={f.email} onChange={set("email")} required /></div>
        <div><Label>WhatsApp com DDD</Label><Input value={f.phone} onChange={set("phone")} inputMode="tel" required /></div>
        <div><Label>CPF ou CNPJ</Label><Input value={f.document} onChange={set("document")} inputMode="numeric" required /></div>
        <div><Label>Crie uma senha</Label><Input type="password" value={f.password} onChange={set("password")} minLength={6} autoComplete="new-password" required /></div>
      </div>
      <div className="space-y-3 rounded-xl border border-line bg-bg/50 p-3">
        <div className="flex items-center gap-2 text-sm font-bold"><CreditCard className="h-4 w-4 text-accent" /> Cartão de crédito <span className="ml-auto flex items-center gap-1 text-[11px] font-normal text-muted"><Lock className="h-3 w-3" /> guardado com segurança pelo Asaas</span></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Label>Nome impresso no cartão</Label><Input value={f.holderName} onChange={set("holderName")} autoComplete="cc-name" required /></div>
          <div className="sm:col-span-2"><Label>Número do cartão</Label><Input value={f.number} onChange={set("number")} inputMode="numeric" autoComplete="cc-number" required /></div>
          <div><Label>Validade (MM/AA)</Label><Input value={f.expiry} onChange={set("expiry")} placeholder="08/29" autoComplete="cc-exp" required /></div>
          <div><Label>Código (CVV)</Label><Input value={f.ccv} onChange={set("ccv")} inputMode="numeric" autoComplete="cc-csc" maxLength={4} required /></div>
          <div><Label>CEP do titular</Label><Input value={f.postalCode} onChange={set("postalCode")} inputMode="numeric" autoComplete="postal-code" required /></div>
          <div><Label>Número do endereço</Label><Input value={f.addressNumber} onChange={set("addressNumber")} required /></div>
        </div>
        <p className="flex items-start gap-2 text-xs text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" /> Nada é cobrado hoje. {t?.value ? `Se você não cancelar até ${due}, a assinatura de ${brl(t.value)}/mês começa nesse dia.` : `A assinatura só começa em ${due} se você não cancelar.`} Cancele quando quiser em Meu Plano, sem multa. Durante o teste a IA usa a nossa chave; depois, você conecta a sua chave da OpenAI (o painel mostra o passo a passo).</p>
      </div>
      {error && <p className="text-sm text-bad">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />} Começar meus {t?.days ?? 7} dias grátis</Button>
      <p className="text-center text-xs text-muted">Já tem conta? <Link href="/login" className="text-accent hover:underline">Entrar</Link> · <Link href="/planos" className="text-accent hover:underline">Ver todos os planos</Link></p>
    </form>
  );
}

export default function TesteGratis() {
  return (
    <main data-palette="scala" className="app-shell grid-bg relative flex min-h-screen items-center justify-center p-4">
      <Suspense><Form /></Suspense>
    </main>
  );
}

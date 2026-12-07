"use client";
import { Suspense, use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Rocket, Check, ShieldCheck, CreditCard, Loader2, KeyRound } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { Button, Input, Label } from "@/components/ui";
import { PLAN_BY_ID, SECTORS, isPlanTier, type PlanPrices, type PlanTier } from "@/lib/modules";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Checkout({ tier }: { tier: PlanTier }) {
  const sp = useSearchParams();
  const plan = PLAN_BY_ID[tier];
  const setor = SECTORS[sp.get("setor") ?? ""] ? (sp.get("setor") as string) : "";
  const [ciclo, setCiclo] = useState<"mensal" | "anual">(sp.get("ciclo") === "anual" || sp.get("plano") === "anual" ? "anual" : "mensal");
  const [keys, setKeys] = useState(plan.keysOption && sp.get("chaves") === "1");
  const [metodo, setMetodo] = useState<"pix" | "cartao">(sp.get("metodo") === "cartao" ? "cartao" : "pix");
  const [info, setInfo] = useState<{ open: boolean; pay: boolean; plans: PlanPrices } | null>(null);
  const [payUrl, setPayUrl] = useState("");
  const [paid, setPaid] = useState(false);
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", document: "", password: "", website: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  useEffect(() => { fetch("/api/public/signup").then((r) => r.json()).then(setInfo).catch(() => {}); }, []);
  // Aguardando o Asaas confirmar: consulta a cada 5 s e entra no painel assim que liberar
  useEffect(() => {
    if (!payUrl) return;
    const t = setInterval(async () => {
      const r = await fetch("/api/public/signup/status").then((x) => x.json()).catch(() => null);
      if (r?.status === "active") { setPaid(true); clearInterval(t); setTimeout(() => { window.location.href = "/"; }, 1800); }
    }, 5000);
    return () => clearInterval(t);
  }, [payUrl]);
  const p = info?.plans[tier];
  const price = p ? (ciclo === "anual" ? (keys ? p.yearlyKeys : p.yearly) : (keys ? p.monthlyKeys : p.monthly)) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError("");
    const res = await fetch("/api/public/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, tier, ciclo, keys, setor, metodo, ref: sp.get("ref") ?? "" }) });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "Não foi possível concluir a assinatura.");
    if (data.pay) { setPayUrl(data.invoiceUrl || "#"); if (data.invoiceUrl) window.location.href = data.invoiceUrl; return; }
    window.location.href = "/";
  }

  return (
    <main data-palette="scala" className="app-shell grid-bg relative flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-panel/95 shadow-[0_20px_70px_rgba(21,101,192,0.18)] md:grid-cols-[1fr_1.2fr]">
        <div className="hidden flex-col bg-gradient-to-br from-[#0b2a4a] via-[#0f4c75] to-[#12a37a] p-8 text-white md:flex">
          <ScalaLogo className="mb-5 h-20" />
          <div className="text-xs font-bold uppercase tracking-widest text-[#7dffb8]">Plano {plan.name}</div>
          <h2 className="mt-1 text-2xl font-black leading-tight">{plan.tagline}</h2>
          {setor && <p className="mt-1 text-sm text-white/80">Configurado para: {SECTORS[setor].label}</p>}
          <ul className="mt-6 space-y-2 text-sm">{plan.highlights.map((h) => <li key={h} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#7dffb8]" /> {h}</li>)}</ul>
          <div className="mt-6 rounded-2xl bg-white/10 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7dffb8]">Ideal para</div>
            <ul className="mt-1 space-y-1 text-xs text-white/85">{plan.segments.map((g) => <li key={g}>• {g}</li>)}</ul>
          </div>
          <Link href={`/planos?${new URLSearchParams({ ...(setor ? { setor } : {}), ...(sp.get("ref") ? { ref: sp.get("ref")! } : {}) })}`} className="mt-auto pt-6 text-xs text-white/70 underline">Comparar os 4 planos</Link>
        </div>
        {payUrl ? (
          <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
            {paid ? <><Check className="h-14 w-14 rounded-full bg-ok/15 p-3 text-ok" /><h1 className="text-xl font-black">Pagamento confirmado!</h1><p className="text-sm text-muted">Seu painel foi liberado. Entrando…</p></> : <>
              <CreditCard className="h-14 w-14 rounded-full bg-accent/15 p-3 text-accent" />
              <h1 className="text-xl font-black">Falta só o pagamento</h1>
              <p className="max-w-sm text-sm text-muted">Plano {plan.name} {ciclo} de <b className="text-ink">{brl(price)}</b>. Assim que o Asaas confirmar, o painel é liberado automaticamente.</p>
              <a href={payUrl} target="_blank" rel="noreferrer" className="w-full max-w-xs rounded-xl bg-gradient-to-r from-[#1565c0] to-[#22c55e] px-5 py-3 font-bold text-white shadow-lg">Pagar agora</a>
              <p className="flex items-center gap-2 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Aguardando a confirmação do pagamento…</p>
            </>}
          </div>
        ) : info && !info.open ? (
          <div className="flex items-center justify-center p-10 text-center text-sm text-muted">As assinaturas estão temporariamente fechadas.</div>
        ) : (
          <form onSubmit={submit} className="space-y-3 p-6 sm:p-8">
            <div>
              <ScalaLogo className="mx-auto mb-3 h-16 md:hidden" />
              <h1 className="text-xl font-black">Assinar o plano {plan.name}</h1>
              <p className="text-xs text-muted">{plan.wa} WhatsApp{plan.wa > 1 ? "s" : ""} · {plan.agents || "∞"} agente{plan.agents === 1 ? "" : "s"} de IA · liberado assim que o pagamento for confirmado</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["mensal", "anual"] as const).map((c) => {
                const v = p ? (c === "anual" ? (keys ? p.yearlyKeys : p.yearly) : (keys ? p.monthlyKeys : p.monthly)) : 0;
                const m = p ? (keys ? p.monthlyKeys : p.monthly) : 0;
                return (
                  <button type="button" key={c} onClick={() => setCiclo(c)} className={`rounded-xl border-2 p-3 text-left transition ${ciclo === c ? "border-accent bg-accent/10" : "border-line hover:border-accent/40"}`}>
                    <div className="text-xs font-bold uppercase text-muted">{c === "mensal" ? "Mensal" : "Anual"}</div>
                    <div className="text-lg font-black">{p ? brl(v) : "…"}<span className="text-xs font-medium text-muted">/{c === "mensal" ? "mês" : "ano"}</span></div>
                    {c === "anual" && p && v < m * 12 && <div className="text-[11px] font-semibold text-ok">economize {brl(m * 12 - v)}</div>}
                  </button>
                );
              })}
            </div>
            {plan.keysOption && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[[false, "Uso minhas chaves de IA", "Você cadastra sua chave OpenAI ou Gemini"], [true, "Chaves de IA inclusas", "Não precisa configurar nada de IA"]].map(([v, t, d]) => (
                  <button type="button" key={String(v)} onClick={() => setKeys(v as boolean)} className={`rounded-xl border-2 p-2.5 text-left ${keys === v ? "border-accent bg-accent/10" : "border-line"}`}>
                    <div className="flex items-center gap-1.5 font-bold"><KeyRound className="h-3.5 w-3.5" /> {t as string}</div><div className="text-muted">{d as string}</div>
                  </button>
                ))}
              </div>
            )}
            {!plan.keysOption && <p className="text-[11px] text-muted">Neste plano você usa a sua própria chave de IA (OpenAI GPT ou Google Gemini).</p>}
            <div>
              <Label>Forma de pagamento</Label>
              <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
                {([["pix", "Pix Automático", "autoriza uma vez, renova sozinho"], ["cartao", "Cartão de crédito", "aprovação na hora"]] as const).map(([v, t, d]) => (
                  <button type="button" key={v} onClick={() => setMetodo(v)} className={`rounded-xl border-2 p-2.5 text-left ${metodo === v ? "border-accent bg-accent/10" : "border-line"}`}>
                    <div className="flex items-center gap-1.5 font-bold">{v === "pix" ? "⚡" : <CreditCard className="h-3.5 w-3.5" />} {t}</div><div className="text-muted">{d}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label>Seu nome</Label><Input value={f.name} onChange={set("name")} required autoComplete="name" /></div>
              <div><Label>Nome da empresa</Label><Input value={f.company} onChange={set("company")} required autoComplete="organization" /></div>
              <div><Label>WhatsApp (com DDD)</Label><Input value={f.phone} onChange={set("phone")} required inputMode="tel" placeholder="(11) 99999-9999" /></div>
              <div><Label>CPF ou CNPJ</Label><Input value={f.document} onChange={set("document")} inputMode="numeric" required={info?.pay !== false} /></div>
            </div>
            <div><Label>E-mail (será seu login)</Label><Input type="email" value={f.email} onChange={set("email")} required autoComplete="email" /></div>
            <div><Label>Crie uma senha</Label><Input type="password" value={f.password} onChange={set("password")} required minLength={6} placeholder="mín. 6 caracteres" autoComplete="new-password" /></div>
            <input value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            {error && <p className="text-sm text-bad">{error}</p>}
            <Button type="submit" loading={loading} className="w-full py-3"><Rocket className="h-4 w-4" /> Assinar Agora {p ? `· ${brl(price)}/${ciclo === "anual" ? "ano" : "mês"}` : ""}</Button>
            <p className="flex items-start gap-1.5 text-[11px] text-muted"><ShieldCheck className="h-4 w-4 shrink-0 text-ok" /> Garantia de 7 dias: não gostou, pede o estorno pelo próprio painel. No Pix o valor volta para a conta de origem; no cartão vira crédito na fatura em até 10 dias úteis.</p>
            <p className="text-center text-xs text-muted">Já tem conta? <Link href="/login" className="text-accent hover:underline">Entrar</Link></p>
          </form>
        )}
      </div>
    </main>
  );
}

export default function Page({ params }: { params: Promise<{ plano: string }> }) {
  const { plano } = use(params);
  if (!isPlanTier(plano)) return <main className="flex min-h-screen items-center justify-center p-6 text-center"><div><h1 className="text-xl font-black">Plano não encontrado</h1><Link href="/planos" className="text-accent underline">Ver os planos</Link></div></main>;
  return <Suspense><Checkout tier={plano} /></Suspense>;
}

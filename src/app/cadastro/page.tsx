"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Rocket, Check, ShieldCheck, CreditCard, Loader2 } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { Button, Input, Label } from "@/components/ui";

const PERKS = ["Atendimento com IA no WhatsApp e Instagram", "CRM Kanban, agenda e e-mails", "Financeiro, equipe e vendedores", "Prospecção, SMS e disparos", "Agentes de IA e Escritório Virtual"];

function Form() {
  const sp = useSearchParams();
  const [plano, setPlano] = useState<"mensal" | "anual">(sp.get("plano") === "anual" ? "anual" : "mensal");
  const [info, setInfo] = useState<{ open: boolean; pay: boolean; prices: { mensal: number; anual: number } } | null>(null);
  const [payUrl, setPayUrl] = useState("");
  const [paid, setPaid] = useState(false);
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
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", document: "", password: "", website: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/public/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, plano, k: sp.get("k") ?? "" }) });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "Não foi possível concluir o cadastro.");
    if (data.pay) { setPayUrl(data.invoiceUrl || "#"); if (data.invoiceUrl) window.open(data.invoiceUrl, "_blank"); return; }
    window.location.href = "/";
  }

  return (
    <main data-palette="scala" className="app-shell grid-bg relative flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-line bg-panel/95 shadow-[0_20px_70px_rgba(21,101,192,0.18)] md:grid-cols-[1fr_1.15fr]">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-[#0b2a4a] via-[#0f4c75] to-[#12a37a] p-8 text-white md:flex">
          <div>
            <ScalaLogo className="mb-6 h-24" />
            <h2 className="text-2xl font-black leading-tight">Seu painel completo com IA pronto em 1 minuto</h2>
            <p className="mt-2 text-sm text-white/80">Crie sua conta e comece a usar agora mesmo.</p>
          </div>
          <ul className="mt-6 space-y-2 text-sm">
            {PERKS.map((p) => <li key={p} className="flex items-center gap-2"><Check className="h-4 w-4 text-[#7dffb8]" /> {p}</li>)}
          </ul>
        </div>
        {payUrl ? (
          <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
            {paid ? <>
              <Check className="h-14 w-14 rounded-full bg-ok/15 p-3 text-ok" />
              <h1 className="text-xl font-black">Pagamento confirmado!</h1>
              <p className="text-sm text-muted">Seu painel foi liberado. Entrando…</p>
            </> : <>
              <CreditCard className="h-14 w-14 rounded-full bg-accent/15 p-3 text-accent" />
              <h1 className="text-xl font-black">Falta só o pagamento</h1>
              <p className="max-w-sm text-sm text-muted">Pague a assinatura {plano} de <b className="text-ink">{info ? brl(info.prices[plano]) : ""}</b> por Pix, cartão ou boleto. Assim que o Asaas confirmar, seu painel é liberado aqui automaticamente.</p>
              <a href={payUrl} target="_blank" rel="noreferrer" className="w-full max-w-xs rounded-xl bg-gradient-to-r from-[#1565c0] to-[#22c55e] px-5 py-3 font-bold text-white shadow-lg">Pagar agora</a>
              <p className="flex items-center gap-2 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Aguardando a confirmação do pagamento…</p>
              <p className="text-[11px] text-muted">Também enviamos o link para o seu WhatsApp e e-mail. Pode fechar esta tela: quando pagar, é só entrar pelo login.</p>
            </>}
          </div>
        ) : info && !info.open ? (
          <div className="flex items-center justify-center p-10 text-center text-sm text-muted">Os cadastros estão temporariamente fechados.</div>
        ) : (
        <form onSubmit={submit} className="space-y-3 p-6 sm:p-8">
          <div className="mb-2 text-center md:text-left">
            <ScalaLogo className="mx-auto mb-3 h-20 md:hidden" />
            <h1 className="text-xl font-black">Criar minha conta</h1>
            <p className="text-xs text-muted">{info?.pay ? "Escolha o plano · o painel é liberado assim que o pagamento for confirmado" : `Plano ${plano === "anual" ? "anual (12 meses)" : "mensal (30 dias)"} · acesso imediato`}</p>
          </div>
          {info?.pay && (
            <div className="grid grid-cols-2 gap-2">
              {(["mensal", "anual"] as const).map((p) => (
                <button type="button" key={p} onClick={() => setPlano(p)} className={`rounded-xl border-2 p-3 text-left transition ${plano === p ? "border-accent bg-accent/10" : "border-line hover:border-accent/40"}`}>
                  <div className="text-xs font-bold uppercase text-muted">{p === "mensal" ? "Mensal" : "Anual"}</div>
                  <div className="text-lg font-black">{brl(info.prices[p])}<span className="text-xs font-medium text-muted">/{p === "mensal" ? "mês" : "ano"}</span></div>
                  {p === "anual" && info.prices.anual < info.prices.mensal * 12 && <div className="text-[11px] font-semibold text-ok">economize {brl(info.prices.mensal * 12 - info.prices.anual)}</div>}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>Seu nome</Label><Input value={f.name} onChange={set("name")} required autoComplete="name" /></div>
            <div><Label>Nome da empresa</Label><Input value={f.company} onChange={set("company")} required autoComplete="organization" /></div>
            <div><Label>WhatsApp (com DDD)</Label><Input value={f.phone} onChange={set("phone")} required inputMode="tel" placeholder="(11) 99999-9999" autoComplete="tel" /></div>
            <div><Label hint={info?.pay ? undefined : "(opcional)"}>CPF ou CNPJ</Label><Input value={f.document} onChange={set("document")} inputMode="numeric" required={!!info?.pay} /></div>
          </div>
          <div><Label>E-mail (será seu login)</Label><Input type="email" value={f.email} onChange={set("email")} required autoComplete="email" /></div>
          <div><Label>Crie uma senha</Label><Input type="password" value={f.password} onChange={set("password")} required minLength={6} placeholder="mín. 6 caracteres" autoComplete="new-password" /></div>
          <input value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          {error && <p className="text-sm text-bad">{error}</p>}
          <Button type="submit" loading={loading} className="w-full py-3"><Rocket className="h-4 w-4" /> {info?.pay ? "Criar conta e ir para o pagamento" : "Criar conta e acessar o painel"}</Button>
          {info?.pay && <p className="flex items-start gap-1.5 text-[11px] text-muted"><ShieldCheck className="h-4 w-4 shrink-0 text-ok" /> Garantia de 7 dias: não gostou, pede o estorno pelo próprio painel. Pix volta na conta de origem; cartão vira crédito na fatura em até 10 dias úteis; boleto recebe um link do Asaas para informar os dados bancários (taxa de R$ 5,00).</p>}
          <p className="text-center text-xs text-muted">Já tem conta? <Link href="/login" className="text-accent hover:underline">Entrar</Link></p>
        </form>
        )}
      </div>
    </main>
  );
}

export default function CadastroPage() {
  return <Suspense><Form /></Suspense>;
}

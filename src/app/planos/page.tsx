"use client";
import { GoogleReviews } from "@/components/GoogleReviews";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check, Minus, Sparkles } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { PLANS, SECTORS, type PlanPrices } from "@/lib/modules";
import { PlanChannels } from "@/components/BrandLogos";
import { PLAN_SAVINGS, savingTotal, money0 } from "@/lib/plan-savings";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 2 });
// Linhas do comparativo: recurso → permissão (ou limite)
const ROWS: [string, string | ((p: (typeof PLANS)[number]) => string)][] = [
  ["Números de WhatsApp", (p) => String(p.wa)], ["Agentes de IA", (p) => (p.agents ? String(p.agents) : "Ilimitados")],
  ["IA no WhatsApp (texto e áudio)", "whatsapp"], ["CRM Kanban e conversas", "crm"], ["Google Agenda", "agenda"], ["Instagram e Facebook", "instagram"], ["Financeiro Asaas", "financeiro"],
  ["Voz ElevenLabs", "voz"], ["Assistente por voz", "secretario"], ["Vitrine de Produtos", "vitrine"], ["Equipe & Comissões", "equipe"], ["Contador", "contador"], ["Escritório Virtual", "escritorio"], ["Disparo em massa", "prospeccao"],
  ["Hotmart / PerfectPay", "hotmart"], ["E-mail marketing (Brevo)", "marketing"], ["Gmail e Outlook", "emails"],
  ["Disparo de SMS", "sms"], ["1 site profissional grátis (2 atualizações/mês)", (p) => (p.id === "essencial" ? "—" : "✓")],
  ["Tráfego pago com IA (várias contas de anúncio)", "trafego"], ["Time de especialistas IA (copy, tráfego, design, social media, jurídico e contábil)", "especialistas"], ["Espião de anúncios (Facebook, Instagram, Google e TikTok)", "trafego"], ["Sites para vender aos seus clientes", "sites"], ["Radar Google (empresas sem site)", "radar"],
];

function Plans() {
  const sp = useSearchParams();
  const setor = SECTORS[sp.get("setor") ?? ""] ? (sp.get("setor") as string) : "";
  const [ciclo, setCiclo] = useState<"mensal" | "anual">("mensal");
  const [keys, setKeys] = useState(false);
  const [prices, setPrices] = useState<PlanPrices | null>(null);
  useEffect(() => { fetch("/api/public/signup").then((r) => r.json()).then((d) => setPrices(d.plans)).catch(() => {}); }, []);
  const ref = (sp.get("ref") ?? "").replace(/[^\w-]/g, "");
  const q = (id: string, keysOk: boolean) => `/assinar/${id}?ciclo=${ciclo}${keys && keysOk ? "&chaves=1" : ""}${setor ? `&setor=${setor}` : ""}${ref ? `&ref=${ref}` : ""}`;
  const toggle = (opts: [string, string][], v: string, set: (x: string) => void) => (
    <div className="inline-flex rounded-full border border-line bg-panel p-1">
      {opts.map(([k, l]) => <button key={k} onClick={() => set(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${v === k ? "bg-accent text-on-accent" : "text-muted"}`}>{l}</button>)}
    </div>
  );
  return (
    <main data-palette="scala" className="app-shell grid-bg min-h-screen px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <ScalaLogo className="mx-auto mb-4 h-20" />
          <h1 className="text-3xl font-black">Escolha o plano da sua empresa</h1>
          <p className="mt-1 text-sm text-muted">{setor ? `Recomendado para ${SECTORS[setor].label}. ` : ""}Liberação automática assim que o pagamento for confirmado · garantia de 7 dias</p>
          <a href="/teste-gratis" onClick={(e) => { const r = new URLSearchParams(window.location.search).get("ref"); if (r) { e.preventDefault(); window.location.href = `/teste-gratis?ref=${encodeURIComponent(r)}`; } }} className="mt-3 inline-flex items-center gap-2 rounded-full bg-ok px-5 py-2 text-sm font-bold text-white shadow hover:opacity-90">🎁 Testar 7 dias grátis (sem configurar nada)</a>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {toggle([["mensal", "Mensal"], ["anual", "Anual (2 meses grátis)"]], ciclo, (x) => setCiclo(x as "mensal" | "anual"))}
            {PLANS.some((x) => x.keysOption) && toggle([["0", "Chaves de IA próprias"], ["1", "Chaves de IA inclusas"]], keys ? "1" : "0", (x) => setKeys(x === "1"))}
          </div>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => {
            const pr = prices?.[p.id];
            const k = keys && p.keysOption;
            const v = pr ? (ciclo === "anual" ? (k ? pr.yearlyKeys : pr.yearly) : (k ? pr.monthlyKeys : pr.monthly)) : null;
            const top = p.id === "negocio";
            return (
              <div key={p.id} className={`relative flex flex-col rounded-3xl border bg-panel p-5 shadow-sm ${top ? "border-accent shadow-[0_16px_50px_rgba(21,101,192,0.18)]" : "border-line"}`}>
                {top && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-accent px-3 py-1 text-[11px] font-bold text-on-accent">Mais escolhido</span>}
                <div className="text-sm font-bold uppercase tracking-wider text-accent">{p.name}</div>
                <div className="text-xs text-muted">{p.tagline}</div>
                <div className="mt-3 text-3xl font-black">{v === null ? "…" : brl(v)}<span className="text-sm font-medium text-muted">/{ciclo === "anual" ? "ano" : "mês"}</span></div>
                {keys && !p.keysOption && <div className="text-[11px] text-muted">só com chaves próprias</div>}
                <PlanChannels wa={p.wa} dark />
                <div className="mt-3 rounded-2xl border border-ok/30 bg-ok/5 p-3">
                  <div className="text-[11px] font-black uppercase tracking-wider text-ok">O que você deixa de pagar por mês</div>
                  <ul className="mt-1.5 space-y-1 text-xs text-muted">{(PLAN_SAVINGS[p.id]?.items ?? []).map(([t, val]) => <li key={t} className="flex justify-between gap-2"><span>{t}</span><b className="shrink-0 line-through decoration-red-400/70">{money0(val)}</b></li>)}</ul>
                  <div className="mt-2 flex items-end justify-between border-t border-ok/30 pt-2"><span className="text-xs font-bold">Total que você economiza</span><b className="text-lg font-black text-ok">{money0(savingTotal(p.id))}<span className="text-xs">/mês</span></b></div>
                </div>
                <ul className="mt-4 space-y-1.5 text-sm">{p.highlights.map((h) => <li key={h} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" /> {h}</li>)}</ul>
                <div className="mt-4 flex-1 rounded-2xl bg-accent/5 p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-accent">Ideal para</div>
                  <ul className="mt-1 space-y-1 text-xs text-muted">{p.segments.map((g) => <li key={g}>• {g}</li>)}</ul>
                </div>
                <Link href={q(p.id, p.keysOption)} className={`mt-5 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold ${top ? "bg-gradient-to-r from-[#1565c0] to-[#22c55e] text-white" : "border border-accent text-accent hover:bg-accent/10"}`}><Sparkles className="h-4 w-4" /> Assinar {p.name}</Link>
              </div>
            );
          })}
        </div>
        <div className="mt-10 overflow-x-auto rounded-3xl border border-line bg-panel p-4">
          <table className="w-full text-sm">
            <thead><tr className="text-left"><th className="py-2">Recursos</th>{PLANS.map((p) => <th key={p.id} className="text-center">{p.name}</th>)}</tr></thead>
            <tbody>
              {ROWS.map(([label, r]) => (
                <tr key={label} className="border-t border-line">
                  <td className="py-2 pr-3">{label}</td>
                  {PLANS.map((p) => (
                    <td key={p.id} className="text-center">
                      {typeof r === "function" ? <b>{r(p)}</b> : p.modules.includes(r as never) && !(SECTORS[setor]?.hide ?? []).includes(r as never) ? <Check className="mx-auto h-4 w-4 text-ok" /> : <Minus className="mx-auto h-4 w-4 text-muted/50" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-6 text-center text-xs text-muted">Já é cliente? <Link href="/login" className="text-accent underline">Entrar</Link> · Conexões extras de WhatsApp podem ser contratadas dentro do painel.</p>
      </div>
      <GoogleReviews />
    </main>
  );
}

export default function Page() { return <Suspense><Plans /></Suspense>; }

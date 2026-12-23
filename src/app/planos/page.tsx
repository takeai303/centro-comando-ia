"use client";
import { TrialButton } from "@/components/TrialButton";
import { GoogleReviews } from "@/components/GoogleReviews";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check, Minus, Sparkles } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { PLANS, SECTORS, type PlanPrices } from "@/lib/modules";
import { DayValue } from "@/components/DayValue";
import { PlanChannels } from "@/components/BrandLogos";
import { PLAN_SAVINGS, savingTotal, money0 } from "@/lib/plan-savings";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 2 });
// Linhas do comparativo: recurso → permissão (ou limite)
const ROWS: [string, string | ((p: (typeof PLANS)[number]) => string)][] = [
  ["Números de WhatsApp", (p) => String(p.wa)], ["Agentes de IA", (p) => (p.agents ? String(p.agents) : "Ilimitados")],
  ["IA no WhatsApp (texto e áudio)", "whatsapp"], ["CRM Kanban e conversas", "crm"], ["Google Agenda", "agenda"], ["Instagram e Facebook", "instagram"], ["Financeiro Asaas", "financeiro"],
  ["Voz ElevenLabs", "voz"], ["Assistente por voz", "secretario"], ["Vitrine de Produtos", "vitrine"], ["Equipe & Comissões", "equipe"], ["Contador", "contador"], ["Escritório Virtual", "escritorio"], ["Disparo em massa (WhatsApp)", "disparo"],
  ["Hotmart / PerfectPay", "hotmart"], ["E-mail marketing (Brevo)", "marketing"], ["Gmail e Outlook", "emails"],
  ["Disparo de SMS", "sms"], ["1 site profissional grátis (2 atualizações/mês)", (p) => (p.id === "essencial" ? "—" : "✓")],
  ["Tráfego pago com IA (várias contas de anúncio)", "trafego"], ["Time de especialistas IA (copy, tráfego, design, social media, jurídico e contábil)", "especialistas"], ["Espião de anúncios (Facebook, Instagram, Google e TikTok)", "trafego"], ["Sites para vender aos seus clientes", "sites"], ["Radar Google (empresas sem site)", "radar"],
];

function Plans() {
  const sp = useSearchParams();
  const setor = SECTORS[sp.get("setor") ?? ""] ? (sp.get("setor") as string) : "";
  const ciclo = "mensal" as "mensal" | "anual"; // só plano mensal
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
    <main data-palette="scala" className="app-shell min-h-screen bg-[#f6f4ff] px-4 py-10 text-[#0b1530]">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <ScalaLogo className="mx-auto mb-4 h-20" />
          <h1 className="text-3xl font-black tracking-tight md:text-5xl">Escolha o plano da sua empresa</h1>
          <p className="mt-1 text-sm text-muted">{setor ? `Recomendado para ${SECTORS[setor].label}. ` : ""}Liberação automática assim que o pagamento for confirmado · garantia de 7 dias</p>
                <TrialButton className="mt-5" />
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {PLANS.some((x) => x.keysOption) && toggle([["0", "Uso minhas chaves de IA"], ["1", "Use a nossa chave"]], keys ? "1" : "0", (x) => setKeys(x === "1"))}
          </div>
          <p className="mt-2 text-sm font-semibold text-muted">Não quer ter a burocracia de colocar as chaves das suas IAs? <span className="text-ok">Use a nossa.</span></p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => {
            const pr = prices?.[p.id];
            const k = keys && p.keysOption;
            const v = pr ? (ciclo === "anual" ? (k ? pr.yearlyKeys : pr.yearly) : (k ? pr.monthlyKeys : pr.monthly)) : null;
            const top = p.id === "negocio";
            return (
              <div key={p.id} className={`relative flex flex-col rounded-3xl bg-white p-6 ${top ? "shadow-[0_40px_90px_-35px_rgba(109,76,224,.7)] ring-2 ring-[#6d4ce0]" : "shadow-[0_20px_50px_-30px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5"}`}>
                {top && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#6d4ce0] to-[#38bdf8] px-3 py-1 text-[11px] font-bold text-white">Mais escolhido</span>}
                <div className="text-sm font-bold uppercase tracking-wider text-accent">{p.name}</div>
                <div className="text-xs text-muted">{p.tagline}</div>
                <div className="mt-3 text-3xl font-black">{v === null ? "…" : brl(v)}<span className="text-sm font-medium text-muted">/{ciclo === "anual" ? "ano" : "mês"}</span></div>
                {keys && !p.keysOption && <div className="text-[11px] text-muted">neste plano você usa a sua chave</div>}
                {v !== null && <DayValue tier={p.id} price={v} />}
                <PlanChannels wa={p.wa} dark social={p.modules.includes("instagram")} />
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
                <Link href={q(p.id, p.keysOption)} className={`mt-5 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold ${top ? "bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-[0_18px_40px_-12px_rgba(16,185,129,.7)]" : "bg-[#0b1530] text-white hover:bg-[#1b1446]"}`}><Sparkles className="h-4 w-4" /> Assinar {p.name}</Link>
              </div>
            );
          })}
        </div>
        <div className="mt-10 overflow-x-auto rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5">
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

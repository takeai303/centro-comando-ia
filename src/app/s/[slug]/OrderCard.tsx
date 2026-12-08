"use client";
// Cartão de pedido (comanda) ou de agendamento: o visitante monta e envia direto para o WhatsApp da empresa.
import { useState } from "react";

type Svc = { name: string; price: string };

export function OrderCard({ kind, name, whatsapp, services, primary, display }: { kind: "food" | "service"; name: string; whatsapp: string; services: Svc[]; primary: string; display: string }) {
  const [who, setWho] = useState("");
  const [pick, setPick] = useState<Record<string, number>>({});
  const [mode, setMode] = useState(kind === "food" ? "Retirar no balcão" : "Manhã");
  const [day, setDay] = useState("Hoje");
  const [obs, setObs] = useState("");
  const chosen = Object.entries(pick).filter(([, q]) => q > 0);

  function toggle(n: string) {
    setPick((p) => ({ ...p, [n]: kind === "food" ? (p[n] ? 0 : 1) : p[n] ? 0 : 1 }));
  }
  function qty(n: string, d: number) {
    setPick((p) => ({ ...p, [n]: Math.max(0, Math.min(20, (p[n] ?? 0) + d)) }));
  }
  const msg = kind === "food"
    ? `Olá, ${name}! Quero fazer um pedido:\n${chosen.map(([n, q]) => `• ${q}x ${n}`).join("\n") || "• (vou escolher com vocês)"}\n${mode}${obs ? `\nObs.: ${obs}` : ""}${who ? `\nNome: ${who}` : ""}`
    : `Olá, ${name}! Gostaria de agendar:\n${chosen.map(([n]) => `• ${n}`).join("\n") || "• (quero ajuda para escolher)"}\nDia: ${day} · Período: ${mode}${obs ? `\nObs.: ${obs}` : ""}${who ? `\nNome: ${who}` : ""}`;
  const href = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}` : "#";

  const chip = (active: boolean) => `rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active ? "text-white" : "border-black/15 text-black/70 hover:border-black/40"}`;
  return (
    <div className="relative mx-auto w-full max-w-md -rotate-1 bg-[#fbf7ef] px-6 pb-8 pt-7 text-[#1c1917] shadow-[0_30px_80px_-20px_rgba(0,0,0,.7)]">
      <div aria-hidden className="absolute -bottom-[11px] left-0 right-0 h-3" style={{ background: "radial-gradient(circle at 6px 0, #fbf7ef 6px, transparent 6.5px) 0 0/12px 12px repeat-x" }} />
      <div aria-hidden className="absolute -top-[11px] left-0 right-0 h-3" style={{ background: "radial-gradient(circle at 6px 12px, #fbf7ef 6px, transparent 6.5px) 0 0/12px 12px repeat-x" }} />
      <div className="flex items-baseline justify-between border-b border-dashed border-black/25 pb-3">
        <span className="text-2xl font-black" style={{ fontFamily: display, color: primary }}>{kind === "food" ? "Comanda" : "Agendamento"}</span>
        <span className="text-[10px] font-bold uppercase tracking-[.2em] text-black/50">{name.slice(0, 26)}</span>
      </div>
      <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-black/50">Seu nome</label>
      <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Como podemos te chamar?" className="mt-1 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black/40" />
      <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-black/50">{kind === "food" ? "O que vai ser?" : "Qual serviço?"}</label>
      <div className="mt-2 space-y-1.5">
        {services.slice(0, 6).map((s) => {
          const q = pick[s.name] ?? 0;
          return (
            <div key={s.name} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition" style={{ background: q ? `${primary}14` : "transparent" }}>
              <button type="button" onClick={() => toggle(s.name)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm">
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] text-white" style={{ borderColor: q ? primary : "rgba(0,0,0,.3)", background: q ? primary : "transparent" }}>{q ? "✓" : ""}</span>
                <span className="truncate font-medium">{s.name}</span>
              </button>
              {kind === "food" && q > 0 ? (
                <span className="flex items-center gap-1.5 text-sm">
                  <button type="button" onClick={() => qty(s.name, -1)} className="h-6 w-6 rounded-full border border-black/20">−</button>
                  <b className="w-4 text-center">{q}</b>
                  <button type="button" onClick={() => qty(s.name, 1)} className="h-6 w-6 rounded-full border border-black/20">+</button>
                </span>
              ) : <span className="shrink-0 text-xs text-black/50">{s.price}</span>}
            </div>
          );
        })}
      </div>
      {kind === "service" && (
        <>
          <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-black/50">Quando?</label>
          <div className="mt-2 flex flex-wrap gap-1.5">{["Hoje", "Amanhã", "Esta semana"].map((d) => <button type="button" key={d} onClick={() => setDay(d)} className={chip(day === d)} style={day === d ? { background: primary, borderColor: primary } : undefined}>{d}</button>)}</div>
        </>
      )}
      <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-black/50">{kind === "food" ? "Como receber" : "Período"}</label>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(kind === "food" ? ["Retirar no balcão", "Receber em casa"] : ["Manhã", "Tarde", "Noite"]).map((m) => <button type="button" key={m} onClick={() => setMode(m)} className={chip(mode === m)} style={mode === m ? { background: primary, borderColor: primary } : undefined}>{m}</button>)}
      </div>
      <label className="mt-4 block text-[10px] font-bold uppercase tracking-widest text-black/50">Observação</label>
      <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} placeholder={kind === "food" ? "Ex.: sem cebola, mais molho, troco para 50…" : "Ex.: preferência de profissional, horário…"} className="mt-1 w-full resize-none rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black/40" />
      <a href={href} target="_blank" rel="noreferrer" className="mt-5 flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110" style={{ background: primary }}>
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="currentColor"><path d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3z" /></svg>
        {kind === "food" ? "Enviar pedido pelo WhatsApp" : "Agendar pelo WhatsApp"}
      </a>
      <p className="mt-3 text-center text-[11px] text-black/45">{kind === "food" ? "Ao enviar, abrimos o WhatsApp com o pedido pronto. A confirmação chega por lá." : "Ao enviar, abrimos o WhatsApp com tudo preenchido. Confirmamos o horário por lá."}</p>
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { BadgeDollarSign, X } from "lucide-react";
import { playCashRegister } from "./Money";

type Sale = { id: number; message: string };

// "Ka-ching" + aviso verde sempre que uma venda vira/entra como Paga (webhook, app/maquininha, conferência manual),
// em qualquer tela do painel. Evento local "drb:sale" (ação na tela) e alertas do servidor (a cada 6 s).
export function PaymentSound() {
  const [sales, setSales] = useState<Sale[]>([]);
  const recent = useRef<{ msg: string; at: number }[]>([]);

  useEffect(() => {
    const show = (message: string, fromServer = false) => {
      const now = Date.now();
      recent.current = recent.current.filter((r) => now - r.at < 60000);
      if (fromServer && recent.current.some((r) => r.msg === message)) return; // já tocou pela ação local
      recent.current.push({ msg: message, at: now });
      let on = true;
      try { on = localStorage.getItem("drb_cash_sound") !== "0"; } catch { /* ignore */ }
      if (on) playCashRegister();
      const id = now + Math.random();
      setSales((s) => [...s.slice(-2), { id, message }]);
      setTimeout(() => setSales((s) => s.filter((x) => x.id !== id)), 7000);
    };
    const onLocal = (e: Event) => {
      const d = (e as CustomEvent).detail ?? {};
      if (d.test) { const id = Date.now(); setSales((s) => [...s.slice(-2), { id, message: d.message }]); setTimeout(() => setSales((s) => s.filter((x) => x.id !== id)), 5000); return; }
      show(d.message, false);
    };
    window.addEventListener("drb:sale", onLocal);
    let after = new Date().toISOString();
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/alerts?after=${encodeURIComponent(after)}`);
        if (!res.ok) return;
        const list: { module: string; message: string; createdAt: string }[] = await res.json();
        for (const a of list) {
          after = a.createdAt;
          if (a.module === "alerta:pagamento") show(a.message, true);
        }
      } catch { /* silencioso */ }
    }, 6000);
    return () => { clearInterval(t); window.removeEventListener("drb:sale", onLocal); };
  }, []);

  if (!sales.length) return null;
  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-[90] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2">
      {sales.map((s) => (
        <div key={s.id} className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-400 px-4 py-3 text-white shadow-[0_12px_40px_rgba(16,185,129,0.45)]" style={{ animation: "sale-pop .45s cubic-bezier(.2,1.4,.4,1)" }}>
          <BadgeDollarSign className="h-7 w-7 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-white/85">Venda aprovada</div>
            <div className="truncate text-base font-bold">{s.message.replace(/^Venda aprovada:\s*/i, "")}</div>
          </div>
          <button onClick={() => setSales((x) => x.filter((y) => y.id !== s.id))} className="text-white/80 hover:text-white"><X className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  );
}

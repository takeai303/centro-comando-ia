"use client";
import { useEffect } from "react";
import { playCashRegister } from "./Money";
import { useToast } from "./ui";

// Toca a caixa registradora a cada pagamento recebido (Asaas ou InfinitePay), em qualquer tela do painel
export function PaymentSound() {
  const { toast, node } = useToast();
  useEffect(() => {
    let after = new Date().toISOString();
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/alerts?after=${encodeURIComponent(after)}`);
        if (!res.ok) return;
        const list: { module: string; message: string; createdAt: string }[] = await res.json();
        for (const a of list) {
          after = a.createdAt;
          if (a.module !== "alerta:pagamento") continue;
          let on = true;
          try { on = localStorage.getItem("drb_cash_sound") !== "0"; } catch { /* ignore */ }
          if (on) playCashRegister();
          toast(`💰 ${a.message}`);
        }
      } catch { /* silencioso */ }
    }, 15000);
    return () => clearInterval(t);
  }, [toast]);
  return node;
}

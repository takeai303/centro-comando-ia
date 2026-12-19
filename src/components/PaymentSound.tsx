"use client";
import { useEffect, useRef, useState } from "react";
import { BadgeDollarSign, Bell, X } from "lucide-react";
import { playCashRegister, primeCashRegister } from "./Money";

type Sale = { id: number; message: string };

const urlB64ToBytes = (s: string) => {
  const b = atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

// Registra o aparelho (PC, celular, tablet) para receber o aviso de venda mesmo com o app fechado
async function ensurePush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { publicKey } = await fetch("/api/push/key").then((r) => r.json());
    if (!publicKey) return;
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(publicKey) });
  }
  await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
}

const saleText = (m: string) => { const t = m.replace(/^💰\s*/, "").replace(/^Venda aprovada:\s*/i, "Venda aprovada ").trim(); return /^venda aprovada/i.test(t) || /^teste de som/i.test(t) ? t : `Venda aprovada · ${t}`; };

// Notificação do sistema (aparece no PC, celular e tablet, inclusive com a janela minimizada)
async function systemNotify(message: string, tag: string) {
  try {
    if (document.visibilityState === "visible") return; // painel na tela: só o aviso verde com o som
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const opts = { body: saleText(message), tag, icon: "/notif/venda.png", badge: "/notif/badge.png", renotify: true, vibrate: [180, 80, 180, 80, 420], data: { url: "/financeiro" } } as NotificationOptions;
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) await reg.showNotification("VENDA APROVADA", opts);
    else new Notification("VENDA APROVADA", opts);
  } catch { /* ignore */ }
}

// "Ka-ching" + aviso verde + notificação do aparelho sempre que um pagamento cai na conta
// (webhook Asaas, Hotmart/PerfectPay, maquininha, conferência manual), em qualquer tela do painel.
export function PaymentSound() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [ask, setAsk] = useState<"" | "perm" | "ios">("");
  const recent = useRef<{ msg: string; at: number }[]>([]);

  useEffect(() => {
    // App instalável + push
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").then((r) => { r.update().catch(() => {}); return ensurePush(); }).catch(() => {});
    // abriu o app: zera o número de vendas no ícone
    const clearBadge = () => {
      try { (navigator as unknown as { clearAppBadge?: () => Promise<void> }).clearAppBadge?.().catch(() => {}); } catch { /* ignore */ }
      navigator.serviceWorker?.controller?.postMessage({ type: "clear-badge" });
    };
    clearBadge();
    let dismissed = false;
    try { dismissed = localStorage.getItem("scala_notif_ask") === "0"; } catch { /* ignore */ }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    if (!dismissed) {
      if ("Notification" in window && Notification.permission === "default") setAsk("perm");
      else if (ios && !standalone) setAsk("ios");
    }
    const unlock = () => { primeCashRegister(); window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    const show = (message: string, fromServer = false, tag = "") => {
      const now = Date.now();
      recent.current = recent.current.filter((r) => now - r.at < 60000);
      if (fromServer && recent.current.some((r) => r.msg === message)) return; // já avisou (ação local, push ou consulta)
      recent.current.push({ msg: message, at: now });
      let on = true;
      try { on = localStorage.getItem("drb_cash_sound") !== "0"; } catch { /* ignore */ }
      if (on) playCashRegister();
      if (fromServer) systemNotify(message, tag || `venda-${now}`);
      const id = now + Math.random();
      setSales((s) => [...s.slice(-2), { id, message }]);
      setTimeout(() => setSales((s) => s.filter((x) => x.id !== id)), 8000);
    };
    const onLocal = (e: Event) => {
      const d = (e as CustomEvent).detail ?? {};
      if (d.test) { const id = Date.now(); setSales((s) => [...s.slice(-2), { id, message: d.message }]); setTimeout(() => setSales((s) => s.filter((x) => x.id !== id)), 5000); systemNotify(d.message, "venda-teste"); return; }
      show(d.message, false);
    };
    const onSw = (e: MessageEvent) => { if (e.data?.type === "sale") show(e.data.message, true, e.data.tag); };
    // Avisa o servidor que o painel está aberto neste aparelho: assim a venda aparece só no aviso verde (sem a notificação do sistema)
    const beat = async (active: boolean) => {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        const sub = await reg?.pushManager?.getSubscription();
        if (sub) await fetch("/api/push/subscribe", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, active }), keepalive: true });
      } catch { /* sem push */ }
    };
    const onVis = () => beat(document.visibilityState === "visible");
    onVis();
    const hb = setInterval(() => { if (document.visibilityState === "visible") beat(true); }, 30000);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", () => beat(false));
    window.addEventListener("drb:sale", onLocal);
    navigator.serviceWorker?.addEventListener("message", onSw);
    let after = new Date().toISOString();
    const poll = async () => {
      try {
        const res = await fetch(`/api/alerts?after=${encodeURIComponent(after)}`);
        if (!res.ok) return;
        const list: { id: string; module: string; message: string; createdAt: string }[] = await res.json();
        for (const a of list) {
          after = a.createdAt;
          if (a.module === "alerta:pagamento") show(a.message, true, `venda-${a.id}`);
        }
      } catch { /* silencioso */ }
    };
    const t = setInterval(poll, 5000);
    const onVisible = () => { if (document.visibilityState === "visible") { poll(); clearBadge(); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(hb); document.removeEventListener("visibilitychange", onVis);
      clearInterval(t);
      window.removeEventListener("drb:sale", onLocal);
      navigator.serviceWorker?.removeEventListener("message", onSw);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  function close() { setAsk(""); try { localStorage.setItem("scala_notif_ask", "0"); } catch { /* ignore */ } }
  async function enable() {
    primeCashRegister();
    try {
      const p = await Notification.requestPermission();
      if (p === "granted") { await ensurePush(); systemNotify("Notificações de venda ativadas neste aparelho ✅", "venda-ok"); }
    } catch { /* ignore */ }
    close();
  }

  return (
    <>
      {ask && (
        <div className="fixed bottom-24 left-3 z-[80] flex w-[min(92vw,360px)] items-start gap-3 rounded-2xl border border-line bg-panel p-3 shadow-2xl">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#22ff88]/15 text-[#22ff88]"><Bell className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1 text-sm">
            {ask === "perm" ? <>
              <b>Avisos de venda neste aparelho</b>
              <p className="text-xs text-muted">Receba a notificação com o som da caixa registradora a cada pagamento que cair na conta.</p>
              <button onClick={enable} className="mt-2 rounded-lg bg-[#22ff88] px-3 py-1.5 text-xs font-bold text-black">Ativar notificações</button>
            </> : <>
              <b>Receba os avisos de venda no iPhone/iPad</b>
              <p className="text-xs text-muted">Toque em <b>Compartilhar</b> → <b>Adicionar à Tela de Início</b>, abra o app Scala AI e ative as notificações.</p>
            </>}
          </div>
          <button onClick={close} className="text-muted hover:text-ink"><X className="h-4 w-4" /></button>
        </div>
      )}
      {!!sales.length && (
        <div className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[90] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2">
          {sales.map((s) => (
            <div key={s.id} className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-400 px-4 py-3 text-white shadow-[0_12px_40px_rgba(16,185,129,0.45)]" style={{ animation: "sale-pop .45s cubic-bezier(.2,1.4,.4,1)" }}>
              <BadgeDollarSign className="h-7 w-7 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-white/85">Venda aprovada</div>
                <div className="whitespace-normal break-words text-base font-bold leading-snug">{saleText(s.message)}</div>
              </div>
              <button onClick={() => setSales((x) => x.filter((y) => y.id !== s.id))} className="text-white/80 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

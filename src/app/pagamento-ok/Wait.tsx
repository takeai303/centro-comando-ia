"use client";
// O Asaas devolve o cliente aqui depois do pagamento: espera a confirmação e já leva para o painel (ou para a próxima oferta do funil)
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";

function Wait() {
  const sp = useSearchParams();
  const raw = sp.get("next") ?? "";
  const next = /^\/f\/[\w-]+(\/[\w-]+)?$/.test(raw) || raw === "/assinatura" ? raw : "/f/scala-ai-entrada/upsell";
  const [state, setState] = useState<"wait" | "ok" | "login">("wait");
  useEffect(() => {
    let n = 0;
    const tick = async () => {
      n++;
      const r = await fetch("/api/public/signup/status", { cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      if (r?.status === "active") { setState("ok"); setTimeout(() => { window.location.href = next; }, 1200); return; }
      if (!r && n >= 2) { setState("login"); return; } // abriu em outro aparelho/navegador: entra pelo login
      if (n < 60) setTimeout(tick, 3000);
    };
    tick();
  }, [next]);
  return (
    <main data-palette="scala" className="app-shell grid-bg flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-panel p-8 text-center shadow-2xl">
        <ScalaLogo className="mx-auto mb-4 h-14" />
        {state === "wait" && <><Loader2 className="mx-auto h-10 w-10 animate-spin text-accent" /><h1 className="mt-3 text-lg font-black">Confirmando o seu pagamento…</h1><p className="mt-1 text-sm text-muted">Leva só alguns segundos. Não feche esta página.</p></>}
        {state === "ok" && <><CheckCircle2 className="mx-auto h-12 w-12 text-ok" /><h1 className="mt-3 text-lg font-black">Pagamento confirmado! 🎉</h1><p className="mt-1 text-sm text-muted">Te levando para o seu painel…</p></>}
        {state === "login" && <><CheckCircle2 className="mx-auto h-12 w-12 text-ok" /><h1 className="mt-3 text-lg font-black">Pagamento recebido!</h1><p className="mt-1 text-sm text-muted">O acesso chegou no seu WhatsApp e e-mail. Entre com o e-mail e a senha do cadastro.</p><a href={`/login?next=${encodeURIComponent(next)}`} className="mt-4 inline-block rounded-xl bg-gradient-to-r from-[#1565c0] to-[#22c55e] px-6 py-3 font-bold text-white">Entrar no painel</a></>}
      </div>
    </main>
  );
}
export function PagamentoOk() { return <Suspense><Wait /></Suspense>; }

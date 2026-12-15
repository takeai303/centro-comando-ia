import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { Sidebar, MobileNav } from "@/components/Sidebar";
import { SessionProvider } from "@/components/SessionProvider";
import { PanelTour } from "@/components/PanelTour";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import { SecretaryBar } from "@/components/Secretary";
import { PaymentSound } from "@/components/PaymentSound";
import { ContadorGuard } from "@/components/ContadorGuard";
import { PresenceBeat } from "@/components/PresenceBeat";
import { withOrg } from "@/lib/context";
import { getConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const app = await getContext();
  if (!app) redirect("/login");
  // Tema único com as cores da marca Scala AI (azul → verde), modo claro e escuro
  const palette = "scala";
  return (
    <SessionProvider value={app}>
      {app.impersonating && <ImpersonationBanner orgName={app.orgName} />}
      <div className="app-shell flex min-h-screen" data-palette={palette}>
        <Sidebar app={app} />
        <div className="min-w-0 flex-1">
          <MobileNav app={app} />
          <PresenceBeat />
          {(() => {
            // Contagem de dias da assinatura na tela do cliente (destaque nos últimos 5 dias)
            if (!app.expiresAt || app.impersonating) return null;
            if (app.trialEndsAt && new Date(app.trialEndsAt).getTime() > Date.now()) {
              const t = Math.ceil((new Date(app.trialEndsAt).getTime() - Date.now()) / 86400_000);
              return (
                <div className="mx-3 mt-3 flex justify-end md:mx-7">
                  <a href="/assinatura" className="flex items-center gap-2 rounded-full border border-ok/50 bg-ok/10 px-3.5 py-1.5 text-xs font-semibold text-ok">
                    🎁 Teste grátis: {t <= 1 ? "termina hoje" : `faltam ${t} dias`}
                  </a>
                </div>
              );
            }
            const d = Math.ceil((new Date(app.expiresAt).getTime() - Date.now()) / 86400_000);
            const warn = d <= 5;
            return (
              <div className="mx-3 mt-3 flex justify-end md:mx-7">
                <a href="/assinatura" className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${warn ? "border-warn/50 bg-warn/10 text-warn" : "border-line bg-panel text-muted hover:text-ink"}`}>
                  <span className={`h-2 w-2 rounded-full ${warn ? "bg-warn" : "bg-ok"}`} />
                  {d <= 0 ? "Sua assinatura vence hoje – renovar" : `${d} dia${d > 1 ? "s" : ""} restante${d > 1 ? "s" : ""} na assinatura${warn ? " – renovar" : ""}`}
                </a>
              </div>
            );
          })()}
          {app.modules.includes("secretario") && app.role !== "contador" && app.role !== "vendedor" && <SecretaryBar userName={app.name} />}
          <PaymentSound />
          <main className="mx-auto max-w-[1500px] p-3 pb-28 sm:p-4 sm:pb-28 md:p-7 md:pb-28">
            {app.role === "contador" ? <ContadorGuard>{children}</ContadorGuard> : app.role === "vendedor" ? <ContadorGuard role="vendedor">{children}</ContadorGuard> : children}
          </main>
        </div>
      </div>
      {!app.impersonating && app.role !== "vendedor" && app.role !== "contador" && <PanelTour />}
    </SessionProvider>
  );
}

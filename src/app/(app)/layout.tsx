import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { Sidebar, MobileNav } from "@/components/Sidebar";
import { SessionProvider } from "@/components/SessionProvider";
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
          {app.role === "contador" && <ContadorGuard />}
          {app.role === "vendedor" && <ContadorGuard role="vendedor" />}
          <PresenceBeat />
          {(() => {
            // Aviso de vencimento da assinatura (5 dias antes)
            if (!app.expiresAt || app.impersonating) return null;
            const d = Math.ceil((new Date(app.expiresAt).getTime() - Date.now()) / 86400_000);
            if (d > 5) return null;
            return (
              <div className="mx-3 mt-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-2.5 text-sm md:mx-7">
                ⏳ Sua assinatura {d <= 0 ? "vence hoje" : `vence em ${d} dia${d > 1 ? "s" : ""}`} ({new Date(app.expiresAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}). Renove para não ter o acesso bloqueado.
              </div>
            );
          })()}
          {app.modules.includes("secretario") && app.role !== "contador" && app.role !== "vendedor" && <SecretaryBar />}
          <PaymentSound />
          <main className="mx-auto max-w-[1500px] p-3 pb-28 sm:p-4 sm:pb-28 md:p-7 md:pb-28">{children}</main>
        </div>
      </div>
    </SessionProvider>
  );
}

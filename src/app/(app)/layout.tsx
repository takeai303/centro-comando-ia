import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { Sidebar, MobileNav } from "@/components/Sidebar";
import { SessionProvider } from "@/components/SessionProvider";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import { SecretaryBar } from "@/components/Secretary";
import { PaymentSound } from "@/components/PaymentSound";
import { ContadorGuard } from "@/components/ContadorGuard";
import { withOrg } from "@/lib/context";
import { getConfig } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const app = await getContext();
  if (!app) redirect("/login");
  // Tema de cores escolhido pela empresa (azul para clínicas, laranja para pizzarias...)
  const palette = await withOrg(app.orgId, async () => (await getConfig()).APP_PALETTE || "midnight").catch(() => "midnight");
  return (
    <SessionProvider value={app}>
      {app.impersonating && <ImpersonationBanner orgName={app.orgName} />}
      <div className="app-shell flex min-h-screen" data-palette={palette}>
        <Sidebar app={app} />
        <div className="min-w-0 flex-1">
          <MobileNav app={app} />
          {app.role === "contador" && <ContadorGuard />}
          {app.modules.includes("secretario") && app.role !== "contador" && <SecretaryBar />}
          {(app.modules.includes("financeiro") || app.modules.includes("infinitepay")) && <PaymentSound />}
          <main className="mx-auto max-w-[1500px] p-3 pb-28 sm:p-4 sm:pb-28 md:p-7 md:pb-28">{children}</main>
        </div>
      </div>
    </SessionProvider>
  );
}

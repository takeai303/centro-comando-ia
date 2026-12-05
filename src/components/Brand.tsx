"use client";
import type { AppContext } from "@/lib/auth";

// Logo da plataforma Scala AI: cores originais no tema claro, versão clareada no tema escuro
export function ScalaLogo({ className = "h-9", variant = "auto" }: { className?: string; variant?: "auto" | "dark" | "light" }) {
  /* eslint-disable @next/next/no-img-element */
  if (variant === "dark") return <img src="/brand/scala-logo-dark.png" alt="Scala AI" className={`w-auto object-contain ${className}`} />;
  if (variant === "light") return <img src="/brand/scala-logo.png" alt="Scala AI" className={`w-auto object-contain ${className}`} />;
  return (
    <>
      <img src="/brand/scala-logo.png" alt="Scala AI" className={`logo-light-only w-auto object-contain ${className}`} />
      <img src="/brand/scala-logo-dark.png" alt="Scala AI" className={`logo-dark-only w-auto object-contain ${className}`} />
    </>
  );
}
export const DrbLogo = ScalaLogo;

// Topo da barra lateral: painel principal → logo Scala AI; clientes → a logo da empresa deles (ou vazio até enviarem)
export function SidebarBrand({ app }: { app: AppContext }) {
  if (app.isMasterOrg) return (
    <div className="flex justify-center py-1">
      <img src="/brand/scala-logo-dark.png" alt="Scala AI" className="sb-logo-on-dark h-24 w-auto object-contain" />
      <img src="/brand/scala-logo.png" alt="Scala AI" className="sb-logo-on-light h-24 w-auto object-contain" />
    </div>
  );
  if (app.hasLogo) {
    return (
      <div className="flex flex-col items-start gap-1.5">
        <img src={`/api/org/logo/${app.orgId}?v=${app.logoVersion}`} alt={app.orgName} className="max-h-14 w-auto max-w-[190px] object-contain" />
      </div>
    );
  }
  return <div className="min-h-10" aria-label={app.orgName} />;
}

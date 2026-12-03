"use client";
import type { AppContext } from "@/lib/auth";

// Logo da plataforma (DRB Global Tech): cores originais no tema claro, versão clara no tema escuro
export function DrbLogo({ className = "h-9" }: { className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/drb-logo.png" alt="DRB Global Tech" className={`logo-light-only w-auto object-contain ${className}`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/drb-logo-dark.png" alt="DRB Global Tech" className={`logo-dark-only w-auto object-contain ${className}`} />
    </>
  );
}

// Topo da barra lateral: logo do cliente (se enviada) ou a logo DRB
export function SidebarBrand({ app }: { app: AppContext }) {
  if (app.hasLogo && !app.isMasterOrg) {
    return (
      <div className="flex flex-col items-start gap-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/org/logo/${app.orgId}?v=${app.logoVersion}`} alt={app.orgName} className="max-h-12 w-auto max-w-[180px] object-contain" />
        <span className="text-[10px] text-muted">por DRB Global Tech</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <DrbLogo className="h-10" />
      {!app.isMasterOrg && <span className="truncate text-[10px] text-muted">{app.orgName}</span>}
    </div>
  );
}

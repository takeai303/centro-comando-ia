"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Megaphone, Wallet, Mail, CalendarDays, Settings, LogOut, Cpu, CheckCircle2, AudioLines, Users } from "lucide-react";
import { cn } from "@/lib/format";
import type { AppContext } from "@/lib/auth";

type Item = { href: string; label: string; icon: React.ElementType; module?: string; superAdmin?: boolean };

const NAV: Item[] = [
  { href: "/", label: "Centro de Comando", icon: LayoutDashboard },
  { href: "/aprovacoes", label: "Para Aprovar", icon: CheckCircle2 },
  { href: "/marketing", label: "Tráfego & Instagram", icon: Megaphone, module: "trafego" },
  { href: "/financeiro", label: "Financeiro", icon: Wallet, module: "financeiro" },
  { href: "/emails", label: "E-mails", icon: Mail, module: "emails" },
  { href: "/agenda", label: "Agenda", icon: CalendarDays, module: "agenda" },
  { href: "/voz", label: "Voz & Áudio IA", icon: AudioLines, module: "voz" },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
  { href: "/admin/clientes", label: "Gerenciar Clientes", icon: Users, superAdmin: true },
];

function visible(app: AppContext) {
  return NAV.filter((i) => (!i.module || app.modules.includes(i.module as AppContext["modules"][number])) && (!i.superAdmin || (app.isSuperAdmin && !app.impersonating)));
}

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Sidebar({ app }: { app: AppContext }) {
  const path = usePathname();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-line bg-panel/70 backdrop-blur max-md:hidden">
      <div className="flex items-center gap-2.5 border-b border-line px-5 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/40 bg-accent/10">
          <Cpu className="h-4 w-4 text-accent" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold tracking-[0.18em]">COMANDO IA</div>
          <div className="flex items-center gap-1 truncate text-[10px] text-muted">
            <span className="pulse-dot h-1.5 w-1.5 shrink-0 rounded-full bg-ok" /> {app.orgName}
          </div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {visible(app).map(({ href, label, icon: Icon, superAdmin }) => (
          <Link key={href} href={href} className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
            isActive(path, href) ? "border border-accent/30 bg-accent/10 text-accent" : "border border-transparent text-muted hover:bg-panel-2 hover:text-ink",
            superAdmin && !isActive(path, href) && "text-accent-2"
          )}>
            <Icon className="h-4 w-4" /> {label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <div className="mb-2 px-2 text-xs">
          <div className="flex items-center gap-1.5 font-medium">
            {app.name}
            {app.isSuperAdmin && <span className="rounded border border-accent-2/40 px-1 text-[9px] uppercase text-accent-2">super admin</span>}
          </div>
          <div className="truncate text-muted">{app.email}</div>
        </div>
        <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-panel-2 hover:text-bad">
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </div>
    </aside>
  );
}

export function MobileNav({ app }: { app: AppContext }) {
  const path = usePathname();
  return (
    <nav className="sticky top-0 z-40 flex gap-1 overflow-x-auto border-b border-line bg-panel/90 p-2 backdrop-blur md:hidden">
      {visible(app).map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className={cn("flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs", isActive(path, href) ? "bg-accent/10 text-accent" : "text-muted")}>
          <Icon className="h-3.5 w-3.5" /> {label}
        </Link>
      ))}
    </nav>
  );
}

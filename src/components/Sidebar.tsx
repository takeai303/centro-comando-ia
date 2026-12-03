"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Wallet, Mail, CalendarDays, Settings, LogOut, CheckCircle2, AudioLines, Users, KanbanSquare, MessageCircle, BrainCircuit } from "lucide-react";
import { cn } from "@/lib/format";
import type { AppContext } from "@/lib/auth";
import { SidebarBrand } from "./Brand";
import { ThemeToggle } from "./ThemeToggle";

type Item = { href: string; label: string; icon: React.ElementType; module?: string; anyModule?: string[]; superAdmin?: boolean };

const NAV: Item[] = [
  { href: "/", label: "Centro de Comando", icon: LayoutDashboard },
  { href: "/aprovacoes", label: "Para Aprovar", icon: CheckCircle2 },
  { href: "/crm", label: "CRM Kanban", icon: KanbanSquare, module: "crm" },
  { href: "/whatsapp", label: "Conexão WhatsApp", icon: MessageCircle, module: "whatsapp" },
  { href: "/treinamento", label: "Treinamento & Comando IA", icon: BrainCircuit, anyModule: ["whatsapp", "instagram"] },
  { href: "/agenda", label: "Agenda", icon: CalendarDays, module: "agenda" },
  { href: "/financeiro", label: "Financeiro", icon: Wallet, module: "financeiro" },
  { href: "/emails", label: "E-mails", icon: Mail, module: "emails" },
  { href: "/voz", label: "Voz & Áudio IA", icon: AudioLines, module: "voz" },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
  { href: "/admin/clientes", label: "Gerenciar Clientes", icon: Users, superAdmin: true },
];

function visible(app: AppContext) {
  const has = (m: string) => app.modules.includes(m as AppContext["modules"][number]);
  return NAV.filter((i) =>
    (!i.module || has(i.module)) && (!i.anyModule || i.anyModule.some(has)) && (!i.superAdmin || (app.isSuperAdmin && !app.impersonating))
  );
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
      <div className="border-b border-line px-5 py-4">
        <SidebarBrand app={app} />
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
        <ThemeToggle className="w-full" />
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

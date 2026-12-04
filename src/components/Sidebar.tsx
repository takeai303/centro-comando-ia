"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { Menu, X } from "lucide-react";
import { LayoutDashboard, Wallet, Mail, CalendarDays, Settings, LogOut, AudioLines, Users, KanbanSquare, MessageCircle, BrainCircuit, BarChart3, CreditCard, Send, Instagram, Megaphone, UserCog, FileSpreadsheet } from "lucide-react";
import { cn } from "@/lib/format";
import type { AppContext } from "@/lib/auth";
import { SidebarBrand } from "./Brand";
import { ThemeToggle } from "./ThemeToggle";

type Item = { href: string; label: string; icon: React.ElementType; module?: string; anyModule?: string[]; superAdmin?: boolean; contador?: boolean; ownerOnly?: boolean };

const NAV: Item[] = [
  { href: "/", label: "Centro de Comando", icon: LayoutDashboard },
  { href: "/crm", label: "CRM Kanban", icon: KanbanSquare, module: "crm" },
  { href: "/instagram", label: "Instagram Direct", icon: Instagram, module: "instagram" },
  { href: "/whatsapp", label: "Conexão WhatsApp", icon: MessageCircle, module: "whatsapp" },
  { href: "/treinamento", label: "Treinamento & Comando IA", icon: BrainCircuit, anyModule: ["whatsapp", "instagram"] },
  { href: "/metricas", label: "Métricas", icon: BarChart3, anyModule: ["whatsapp", "instagram", "crm"] },
  { href: "/agenda", label: "Agenda", icon: CalendarDays, module: "agenda" },
  { href: "/financeiro", label: "Financeiro", icon: Wallet, module: "financeiro", contador: true },
  { href: "/infinitepay", label: "InfinitePay", icon: CreditCard, module: "infinitepay", contador: true },
  { href: "/contabil", label: "Relatório Contábil", icon: FileSpreadsheet, anyModule: ["infinitepay", "financeiro"], contador: true },
  { href: "/equipe", label: "Equipe & Comissões", icon: UserCog, anyModule: ["infinitepay", "financeiro"], ownerOnly: true },
  { href: "/emails", label: "E-mails", icon: Mail, module: "emails" },
  { href: "/email-marketing", label: "E-mail Marketing", icon: Send, module: "marketing" },
  { href: "/prospeccao", label: "Prospecção & Disparo", icon: Megaphone, module: "prospeccao" },
  { href: "/voz", label: "Voz & Áudio IA", icon: AudioLines, module: "voz" },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
  { href: "/admin/clientes", label: "Gerenciar Clientes", icon: Users, superAdmin: true },
];

function visible(app: AppContext) {
  const has = (m: string) => app.modules.includes(m as AppContext["modules"][number]);
  if (app.role === "contador") return NAV.filter((i) => i.contador && (!i.module || has(i.module)) && (!i.anyModule || i.anyModule.some(has)));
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
    <aside className="sidebar-premium sticky top-0 flex h-screen w-64 shrink-0 flex-col max-md:hidden">
      <div className="border-b border-line px-5 py-4">
        <SidebarBrand app={app} />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {visible(app).map(({ href, label, icon: Icon, superAdmin }) => (
          <Link key={href} href={href} className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
            isActive(path, href) ? "nav-active border font-medium" : "border border-transparent text-muted hover:bg-panel-2 hover:text-ink",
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
            {app.role === "contador" && <span className="rounded border border-accent/40 px-1 text-[9px] uppercase text-accent">contador</span>}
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

// Celular/tablet: barra com logo + menu lateral deslizante (inclui tema e sair)
export function MobileNav({ app }: { app: AppContext }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  return (
    <>
      <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-line bg-panel/95 px-3 py-2 backdrop-blur md:hidden">
        <button onClick={() => setOpen(true)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-line" aria-label="Abrir menu"><Menu className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1 [&_img]:max-h-8"><SidebarBrand app={app} /></div>
      </div>
      {open && (
        <div className="fixed inset-0 z-[70] bg-black/50 md:hidden" onClick={() => setOpen(false)}>
          <div className="sidebar-premium flex h-full w-72 max-w-[85vw] flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <SidebarBrand app={app} />
              <button onClick={() => setOpen(false)} className="text-muted"><X className="h-5 w-5" /></button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {visible(app).map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm", isActive(path, href) ? "nav-active border font-medium" : "border border-transparent text-muted")}>
                  <Icon className="h-4 w-4" /> {label}
                </Link>
              ))}
            </nav>
            <div className="border-t border-line p-3">
              <div className="mb-2 px-2 text-xs"><div className="font-medium">{app.name}</div><div className="truncate text-muted">{app.email}</div></div>
              <ThemeToggle className="w-full" />
              <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:text-bad"><LogOut className="h-4 w-4" /> Sair</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

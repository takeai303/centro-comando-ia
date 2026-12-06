"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { Menu, X, Lock } from "lucide-react";
import { BadgeCheck, LayoutDashboard, Wallet, Mail, CalendarDays, Settings, LogOut, AudioLines, Users, KanbanSquare, BrainCircuit, BarChart3, Send, Megaphone, UserCog, FileSpreadsheet, Globe, Store, MessagesSquare, LayoutGrid, Trophy, Bot, Building } from "lucide-react";
import { IconTile } from "./IconTile";
import { WhatsAppLogo, InstagramLogo, FacebookLogo } from "./BrandLogos";
import { cn } from "@/lib/format";
import type { AppContext } from "@/lib/auth";
import { SidebarBrand } from "./Brand";
import { ThemeToggle, SidebarStyleToggle, BlackThemeToggle } from "./ThemeToggle";

type Item = { href: string; label: string; icon: React.ElementType; color?: string; module?: string; anyModule?: string[]; superAdmin?: boolean; contador?: boolean; ownerOnly?: boolean; vendedor?: boolean; vendedorOnly?: boolean; clientOnly?: boolean };

const NAV: Item[] = [
  { href: "/", label: "Centro de Comando", icon: LayoutDashboard, color: "green" },
  { href: "/crm", label: "CRM Kanban", icon: KanbanSquare, color: "purple", module: "crm" },
  { href: "/crm?view=conversas", label: "Todas as conversas", icon: MessagesSquare, color: "teal", module: "crm" },
  { href: "/treinamento", label: "Agente IA & Treinamento", icon: BrainCircuit, color: "indigo", anyModule: ["whatsapp", "instagram"] },
  { href: "/vitrine", label: "Vitrine de Produtos", icon: Store, color: "orange", module: "vitrine" },
  { href: "/sites", label: "Clientes de Sites", icon: Globe, color: "sky", module: "sites" },
  { href: "/prospeccao", label: "Prospecção & Disparo", icon: Megaphone, color: "pink", module: "prospeccao" },
  { href: "/agenda", label: "Google Agenda", icon: CalendarDays, color: "blue", module: "agenda" },
  { href: "/financeiro", label: "Financeiro Asaas", icon: Wallet, color: "yellow", module: "financeiro", contador: true },
  { href: "/contabil", label: "Relatório Contábil", icon: FileSpreadsheet, color: "lime", module: "contador", contador: true },
  { href: "/vendedor", label: "Meu Painel de Vendas", icon: Trophy, color: "yellow", vendedorOnly: true },
  { href: "/agentes", label: "Agentes de IA", icon: Bot, color: "indigo", module: "agentes" },
  { href: "/escritorio", label: "Escritório Virtual & Equipe", icon: Building, color: "teal", module: "escritorio", contador: true, vendedor: true },
  { href: "/equipe", label: "Equipe & Comissões", icon: UserCog, color: "cyan", anyModule: ["equipe", "contador"], ownerOnly: true },
  { href: "/metricas", label: "Métricas", icon: BarChart3, color: "red", anyModule: ["whatsapp", "instagram", "crm"] },
  { href: "/emails", label: "E-mails", icon: Mail, color: "red", module: "emails" },
  { href: "/email-marketing", label: "E-mail Marketing", icon: Send, color: "sky", module: "marketing" },
  { href: "/voz", label: "Voz & Áudio IA", icon: AudioLines, color: "purple", module: "voz" },
  { href: "/assinatura", label: "Meu Plano & Upgrade", icon: BadgeCheck, color: "green", clientOnly: true },
  { href: "/configuracoes", label: "Configurações", icon: Settings, color: "slate" },
  { href: "/admin/clientes", label: "Gerenciar Clientes", icon: Users, color: "indigo", superAdmin: true },
];

// Barra de canais (logos reais) – conexão rápida de WhatsApp, Instagram e Facebook
const CHANNELS = [
  { href: "/whatsapp", label: "WhatsApp", Logo: WhatsAppLogo, module: "whatsapp" },
  { href: "/instagram", label: "Instagram", Logo: InstagramLogo, module: "instagram" },
  { href: "/facebook", label: "Facebook", Logo: FacebookLogo, module: "instagram" },
];

function visible(app: AppContext) {
  const has = (m: string) => app.modules.includes(m as AppContext["modules"][number]);
  if (app.role === "vendedor") return NAV.filter((i) => i.vendedor || i.vendedorOnly);
  if (app.role === "contador") return NAV.filter((i) => i.contador && (!i.module || has(i.module)) && (!i.anyModule || i.anyModule.some(has)));
  return NAV.filter((i) => !i.vendedorOnly &&
    (!i.module || has(i.module)) && (!i.anyModule || i.anyModule.some(has)) && (!i.superAdmin || (app.isSuperAdmin && !app.impersonating)) &&
    (!i.clientOnly || (app.role === "cliente" && (!app.isSuperAdmin || app.impersonating) && !app.isMasterOrg))
  );
}

// Cliente de plano: funções fora do plano aparecem com cadeado e levam ao upgrade
function locked(app: AppContext) {
  if (!app.planTier || app.role !== "cliente") return [];
  const has = (m: string) => app.modules.includes(m as AppContext["modules"][number]);
  return NAV.filter((i) => !i.superAdmin && !i.vendedorOnly && !i.clientOnly && ((i.module && !has(i.module)) || (i.anyModule && !i.anyModule.some(has))))
    .map((i) => ({ ...i, lockModule: i.module ?? i.anyModule![0] }));
}
function LockedLinks({ app }: { app: AppContext }) {
  const items = locked(app);
  if (!items.length) return null;
  return (
    <div className="mt-3 border-t border-line pt-2">
      <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Disponível no upgrade</div>
      {items.map(({ href, label, icon: Icon, color, lockModule }) => (
        <Link key={href} href={`/assinatura?recurso=${lockModule}`} className="nav-item flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-1.5 text-[13px] text-muted opacity-70 transition hover:bg-panel-2 hover:opacity-100">
          <IconTile icon={Icon} color={color} size={26} /> <span className="flex-1">{label}</span> <Lock className="h-3.5 w-3.5" />
        </Link>
      ))}
    </div>
  );
}

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : href.includes("?") ? false : path.startsWith(href));

function ChannelRail({ app, path }: { app: AppContext; path: string }) {
  const has = (m: string) => app.modules.includes(m as AppContext["modules"][number]);
  if (app.role === "contador" || app.role === "vendedor") return null;
  return (
    <div className="channel-rail flex w-[68px] shrink-0 flex-col items-center gap-3 py-4">
      <Link href="/" title="Centro de Comando" className={cn("rail-btn rail-home", path === "/" && "rail-active")}><LayoutGrid className="h-6 w-6" /></Link>
      <div className="h-px w-8 bg-white/10" />
      {CHANNELS.filter((c) => has(c.module)).map(({ href, label, Logo }) => (
        <Link key={href} href={href} title={`Conectar ${label}`} className={cn("rail-btn", path.startsWith(href) && "rail-active")}><Logo className="h-7 w-7" /></Link>
      ))}
    </div>
  );
}

export function Sidebar({ app }: { app: AppContext }) {
  const path = usePathname();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  return (
    <aside className="sidebar-premium sticky top-0 flex h-screen shrink-0 max-md:hidden">
      <ChannelRail app={app} path={path} />
      <div className="flex w-60 flex-col">
      <div className="border-b border-line px-4 py-4">
        <SidebarBrand app={app} />
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
        {visible(app).map(({ href, label, icon: Icon, color, superAdmin }) => (
          <Link key={href} href={href} className={cn(
            "nav-item flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13.5px] transition",
            isActive(path, href) ? "nav-active border font-semibold" : "border border-transparent text-muted hover:bg-panel-2 hover:text-ink",
            superAdmin && !isActive(path, href) && "text-accent-2"
          )}>
            <IconTile icon={Icon} color={color} size={30} /> {label}
          </Link>
        ))}
        <LockedLinks app={app} />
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
        <BlackThemeToggle className="w-full" />
        <SidebarStyleToggle className="w-full" />
        <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-panel-2 hover:text-bad">
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </div>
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
            <div className="flex gap-2 border-b border-line px-3 py-2.5">
              {CHANNELS.filter((c) => app.modules.includes(c.module as AppContext["modules"][number])).map(({ href, label, Logo }) => (
                <Link key={href} href={href} title={label} className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10"><Logo className="h-7 w-7" /></Link>
              ))}
            </div>
            <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
              {visible(app).map(({ href, label, icon: Icon, color }) => (
                <Link key={href} href={href} className={cn("nav-item flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm", isActive(path, href) ? "nav-active border font-semibold" : "border border-transparent text-muted")}>
                  <IconTile icon={Icon} color={color} size={30} /> {label}
                </Link>
              ))}
              <LockedLinks app={app} />
            </nav>
            <div className="border-t border-line p-3">
              <div className="mb-2 px-2 text-xs"><div className="font-medium">{app.name}</div><div className="truncate text-muted">{app.email}</div></div>
              <ThemeToggle className="w-full" />
        <BlackThemeToggle className="w-full" />
        <SidebarStyleToggle className="w-full" />
              <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:text-bad"><LogOut className="h-4 w-4" /> Sair</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

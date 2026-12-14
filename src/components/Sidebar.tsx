"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { GraduationCap, Menu, X, Lock, Search, Workflow, Plug } from "lucide-react";
import { BadgeCheck, LayoutDashboard, Wallet, CalendarDays, Settings, LogOut, AudioLines, Users, KanbanSquare, BrainCircuit, BarChart3, Send, Megaphone, UserCog, FileSpreadsheet, Globe, Store, MessagesSquare, LayoutGrid, Trophy, Bot, Building, MapPin, Building2, Upload, MessageSquareText, ChevronDown } from "lucide-react";
import { IconTile, CalendarTile } from "./IconTile";
import { WhatsAppLogo, InstagramLogo, FacebookLogo } from "./BrandLogos";
import { cn } from "@/lib/format";
import type { AppContext } from "@/lib/auth";
import { SidebarBrand } from "./Brand";
import { ThemeToggle, SidebarStyleToggle, BlackThemeToggle, PurpleThemeToggle } from "./ThemeToggle";

type Item = { brand?: "calendar" | "asaas" | "whatsapp"; href: string; label: string; icon: React.ElementType; color?: string; module?: string; anyModule?: string[]; superAdmin?: boolean; contador?: boolean; ownerOnly?: boolean; vendedor?: boolean; vendedorOnly?: boolean; clientOnly?: boolean; group: string; sub?: boolean };

// Menu organizado por área. "sub" = item dentro do anterior (ex.: Clientes de Sites dentro da Vitrine)
const NAV: Item[] = [
  { group: "", href: "/", label: "Centro de Comando", icon: LayoutDashboard, color: "green" },
  { group: "", href: "/vendedor", label: "Meu Painel de Vendas", icon: Trophy, color: "yellow", vendedorOnly: true },

  { group: "Atendimento", href: "/crm", label: "CRM Kanban", icon: KanbanSquare, color: "purple", module: "crm" },
  { group: "Atendimento", href: "/crm?view=conversas", label: "Todas as conversas", icon: MessagesSquare, color: "teal", module: "crm" },
  { group: "Atendimento", href: "/agenda", label: "Google Agenda", icon: CalendarDays, brand: "calendar", color: "blue", module: "agenda" },
  { group: "Atendimento", href: "/metricas", label: "Métricas", icon: BarChart3, color: "red", anyModule: ["whatsapp", "instagram", "crm"] },

  { group: "Inteligência Artificial", href: "/agentes", label: "Agentes de IA", icon: Bot, color: "indigo", module: "agentes" },
  { group: "Inteligência Artificial", href: "/treinamento", label: "Treinamento da IA", icon: BrainCircuit, color: "indigo", anyModule: ["whatsapp", "instagram"] },
  { group: "Inteligência Artificial", href: "/voz", label: "Voz & Áudio IA", icon: AudioLines, color: "purple", module: "voz" },
  { group: "Inteligência Artificial", href: "/especialistas", label: "Time de Especialistas IA", icon: Users, color: "indigo", module: "especialistas" },

  { group: "Marketing & Prospecção", href: "/prospeccao?captar=google", label: "Prospecção Google", icon: MapPin, color: "pink", module: "prospeccao" },
  { group: "Marketing & Prospecção", href: "/prospeccao?captar=cnae", label: "Prospecção por CNAE", icon: Building2, color: "pink", module: "prospeccao" },
  { group: "Marketing & Prospecção", href: "/prospeccao?captar=file", label: "Importar Leads", icon: Upload, color: "pink", module: "prospeccao" },
  { group: "Marketing & Prospecção", href: "/prospeccao?canal=whatsapp", label: "Disparo WhatsApp", icon: Megaphone, brand: "whatsapp", color: "green", module: "prospeccao" },
  { group: "Marketing & Prospecção", href: "/prospeccao?canal=sms", label: "Disparo SMS", icon: MessageSquareText, color: "orange", module: "sms" },
  { group: "Marketing & Prospecção", href: "/email-marketing", label: "E-mail Marketing", icon: Send, color: "sky", module: "marketing" },
  { group: "Marketing & Prospecção", href: "/trafego", label: "Tráfego Pago (Meta Ads)", icon: Megaphone, color: "sky", module: "trafego" },
  { group: "Marketing & Prospecção", href: "/espiao", label: "Espião de Anúncios", icon: Search, color: "sky", module: "trafego" },

  { group: "Vendas & Produtos", href: "/vitrine", label: "Vitrine de Produtos", icon: Store, color: "orange", module: "vitrine" },
  { group: "Vendas & Produtos", href: "/sites", label: "Clientes de Sites", icon: Globe, color: "sky", module: "sites", sub: true },
  { group: "Vendas & Produtos", href: "/funis", label: "Funis de Vendas", icon: Workflow, color: "green", module: "funis" },

  { group: "Finanças", href: "/financeiro", label: "Financeiro Asaas", icon: Wallet, brand: "asaas", color: "yellow", module: "financeiro", contador: true },
  { group: "Finanças", href: "/contabil", label: "Relatório Contábil", icon: FileSpreadsheet, color: "lime", module: "contador", contador: true },
  { group: "Finanças", href: "/assinatura", label: "Meu Plano & Upgrade", icon: BadgeCheck, color: "green", clientOnly: true },

  { group: "Equipe", href: "/escritorio", label: "Escritório Virtual", icon: Building, color: "teal", module: "escritorio", contador: true, vendedor: true },
  { group: "Equipe", href: "/equipe", label: "Equipe & Comissões", icon: UserCog, color: "cyan", anyModule: ["equipe", "contador"], ownerOnly: true, sub: true },

  { group: "Sistema", href: "/integracoes", label: "Integrações", icon: Plug, color: "green" },
  { group: "Sistema", href: "/tutoriais", label: "Tutoriais & Chaves", icon: GraduationCap, color: "green" },
  { group: "Sistema", href: "/configuracoes", label: "Configurações", icon: Settings, color: "slate" },
  { group: "Sistema", href: "/admin/clientes", label: "Gerenciar Clientes", icon: Users, color: "indigo", superAdmin: true },
];

// Barra de canais (logos reais) – conexão rápida de WhatsApp, Instagram e Facebook
const CHANNELS = [
  { href: "/whatsapp", label: "WhatsApp", Logo: WhatsAppLogo, module: "whatsapp" },
  { href: "/instagram", label: "Instagram", Logo: InstagramLogo, module: "instagram" },
  { href: "/facebook", label: "Facebook", Logo: FacebookLogo, module: "instagram" },
];

// Ícone do item: marca real quando existe (calendário, Asaas, WhatsApp), senão o ícone premium
function NavIcon({ brand, icon, color, size }: { brand?: Item["brand"]; icon: React.ElementType; color?: string; size: number }) {
  if (brand === "calendar") return <CalendarTile size={size} />;
  if (brand === "asaas") return <IconTile icon={icon} size={size} />; // troca pelo logo oficial quando o arquivo for enviado
  if (brand === "whatsapp") return <span className="inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}><WhatsAppLogo className="h-full w-full" /></span>;
  return <IconTile icon={icon} color={color} size={size} />;
}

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
    .map((i) => ({ ...i, lockModule: i.module ?? i.anyModule![0] }))
    .filter((i, n, all) => all.findIndex((x) => x.lockModule === i.lockModule) === n);
}
function LockedLinks({ app }: { app: AppContext }) {
  const items = locked(app);
  if (!items.length) return null;
  return (
    <div className="mt-3 border-t border-line pt-2">
      <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Disponível no upgrade</div>
      {items.map(({ href, label, icon: Icon, color, lockModule, brand }) => (
        <Link key={href} href={`/assinatura?recurso=${lockModule}`} className="nav-item flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-1.5 text-[13px] text-muted opacity-70 transition hover:bg-panel-2 hover:opacity-100">
          <NavIcon brand={brand} icon={Icon} color={color} size={26} /> <span className="flex-1">{label}</span> <Lock className="h-3.5 w-3.5" />
        </Link>
      ))}
    </div>
  );
}

// Itens com "?" (ex.: /prospeccao?canal=sms) ficam ativos só com o mesmo parâmetro na URL
function isActive(path: string, href: string, search = "") {
  if (href === "/") return path === "/";
  const [base, q] = href.split("?");
  if (!q) return path.startsWith(base) && !(base === "/crm" && search.includes("view=conversas"));
  if (path !== base) return false;
  const want = new URLSearchParams(q);
  const have = new URLSearchParams(search);
  return [...want.entries()].every(([k, v]) => have.get(k) === v);
}

// Lista agrupada por área, com títulos que abrem/fecham (lembra a escolha no navegador)
function NavList({ app, path, size = 30 }: { app: AppContext; path: string; size?: number }) {
  const search = useSearchParams()?.toString() ?? "";
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  useEffect(() => { try { setClosed(JSON.parse(localStorage.getItem("nav_closed") ?? "{}")); } catch { /* sem armazenamento */ } }, []);
  const toggle = (g: string) => setClosed((c) => { const n = { ...c, [g]: !c[g] }; try { localStorage.setItem("nav_closed", JSON.stringify(n)); } catch { /* ignore */ } return n; });
  // Mantém o item ativo visível na barra (ex.: Equipe & Comissões no fim do menu)
  useEffect(() => { document.querySelectorAll(".sidebar-premium nav .nav-active").forEach((el) => el.scrollIntoView({ block: "nearest" })); }, [path, search]);
  const items = visible(app);
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <>
      {groups.map((g) => {
        const list = items.filter((i) => i.group === g);
        const hasActive = list.some((i) => isActive(path, i.href, search));
        const isClosed = g && closed[g] && !hasActive;
        return (
          <div key={g || "top"} className={cn(g && "pt-2")}>
            {g && (
              <button onClick={() => toggle(g)} className="flex w-full items-center gap-1 px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted hover:text-ink">
                <span className="flex-1 text-left">{g}</span>
                <ChevronDown className={cn("h-3 w-3 transition", isClosed && "-rotate-90")} />
              </button>
            )}
            {!isClosed && list.map(({ href, label, icon: Icon, color, superAdmin, sub, brand }) => {
              const active = isActive(path, href, search);
              return (
                <Link key={href} href={href} className={cn(
                  "nav-item flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-[13px] transition",
                  sub && "ml-5 border-l-2 !rounded-l-none border-l-line pl-2 text-[12.5px]",
                  active ? "nav-active border font-semibold" : "border border-transparent text-muted hover:bg-panel-2 hover:text-ink",
                  superAdmin && !active && "text-accent-2"
                )}>
                  <NavIcon brand={brand} icon={Icon} color={color} size={sub ? size - 6 : size} /> {label}
                </Link>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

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
        <NavList app={app} path={path} size={28} />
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
        <PurpleThemeToggle className="w-full" />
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
  const search = useSearchParams()?.toString() ?? "";
  useEffect(() => setOpen(false), [path, search]);
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  return (
    <>
      <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-line bg-panel pl-3 pr-16 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden">
        <button onClick={() => setOpen(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line" aria-label="Abrir menu"><Menu className="h-5 w-5" /></button>
        <div className="flex min-w-0 flex-1 items-center overflow-hidden">
          {app.isMasterOrg
            ? <span className="bg-gradient-to-r from-sky-400 to-emerald-400 bg-clip-text text-xl font-black tracking-tight text-transparent">Scala AI</span>
            : <div className="[&_img]:max-h-9 [&_img]:w-auto"><SidebarBrand app={app} /></div>}
        </div>
      </div>
      {open && (
        <div className="fixed inset-0 z-[70] bg-black/60 md:hidden" onClick={() => setOpen(false)}>
          {/* Menu inteiro rola junto: logo, canais, telas e rodapé — nada fica escondido */}
          <div className="sidebar-premium h-full w-80 max-w-[88vw] overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-line px-3 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden [&_img]:max-h-9 [&_img]:w-auto">
                <SidebarBrand app={app} />
              </div>
              {CHANNELS.filter((c) => app.modules.includes(c.module as AppContext["modules"][number])).map(({ href, label, Logo }) => (
                <Link key={href} href={href} title={label} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10"><Logo className="h-6 w-6" /></Link>
              ))}
              <button onClick={() => setOpen(false)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted" aria-label="Fechar"><X className="h-5 w-5" /></button>
            </div>
            <nav className="space-y-0.5 p-2.5">
              <NavList app={app} path={path} size={28} />
              <LockedLinks app={app} />
            </nav>
            <div className="border-t border-line p-3">
              <div className="mb-2 px-2 text-xs"><div className="font-medium">{app.name}</div><div className="truncate text-muted">{app.email}</div></div>
              <ThemeToggle className="w-full" />
              <BlackThemeToggle className="w-full" />
              <PurpleThemeToggle className="w-full" />
              <SidebarStyleToggle className="w-full" />
              <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:text-bad"><LogOut className="h-4 w-4" /> Sair</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

"use client";
// Menu interno das áreas "Marketing & Prospecção" e "Escritório Virtual": coluna ao lado no computador,
// botão que abre a lista no celular. Tudo da área fica aqui dentro, sem encher o menu principal.
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BarChart3, Eye, Bot, BrainCircuit, Building, Building2, ChevronDown, FileSpreadsheet, Globe, Mail, MapPin, Megaphone, MessageSquareText, Search, Trophy, Upload, UserCog, Users, Wallet, Workflow, AudioLines, Clapperboard, Linkedin , Radar, Scale, Rocket } from "lucide-react";
import { HUBS, hubVisible, type HubId } from "@/lib/hubs";
import { useSession } from "./SessionProvider";
import { WhatsAppLogo } from "./BrandLogos";
import { cn } from "@/lib/format";

const ICONS: Record<string, React.ElementType> = { rocket: Rocket, legal: Scale, linkedin: Linkedin, film: Clapperboard, radar: Radar, sms: MessageSquareText, mail: Mail, map: MapPin, cnae: Building2, upload: Upload, ads: Megaphone, spy: Search, funnel: Workflow, globe: Globe, office: Building, trophy: Trophy, bot: Bot, brain: BrainCircuit, voice: AudioLines, experts: Users, team: UserCog, wallet: Wallet, sheet: FileSpreadsheet, chart: BarChart3, eye: Eye };
export function HubIcon({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  if (name === "whatsapp") return <WhatsAppLogo className={className} />;
  const I = ICONS[name] ?? Building;
  return <I className={className} />;
}

function active(path: string, search: string, href: string) {
  const [base, q] = href.split("?");
  if (!path.startsWith(base)) return false;
  if (!q) return !(base === "/prospeccao" && search);
  const want = new URLSearchParams(q), have = new URLSearchParams(search);
  return [...want.entries()].every(([k, v]) => have.get(k) === v);
}

export function HubShell({ hub, children }: { hub: HubId; children: React.ReactNode }) {
  const path = usePathname();
  const search = useSearchParams()?.toString() ?? "";
  const app = useSession();
  const [open, setOpen] = useState(false);
  const h = HUBS[hub];
  const items = h.items.filter((i) => hubVisible(i, app as unknown as { role: string; modules: string[] }));
  const cur = items.find((i) => active(path, search, i.href));
  const link = (i: (typeof items)[number], big = false) => {
    const on = active(path, search, i.href);
    return (
      <Link key={i.href} href={i.href} onClick={() => setOpen(false)}
        className={cn("flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-sm transition", on ? "border-accent/50 bg-accent/12 font-semibold text-accent" : "border-transparent text-muted hover:bg-panel-2 hover:text-ink", big && "border-line bg-panel")}>
        <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", on ? "bg-accent text-on-accent" : "bg-panel-2 text-ink")}><HubIcon name={i.icon} /></span>
        <span className="min-w-0 truncate">{i.label}</span>
      </Link>
    );
  };
  return (
    <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-5">
      <aside className="hidden lg:block">
        <div className="sticky top-4 space-y-1 rounded-2xl border border-line bg-panel/80 p-2">
          <Link href={h.home} className="block px-2.5 pb-1.5 pt-1 text-[11px] font-black uppercase tracking-wider text-accent">{h.title}</Link>
          {items.map((i, n) => (
            <div key={i.href}>
              {i.section && i.section !== items[n - 1]?.section && <p className="px-2.5 pb-1 pt-3 text-[10px] font-black uppercase tracking-wider text-muted">{i.section}</p>}
              {link(i)}
            </div>
          ))}
        </div>
      </aside>
      <div className="mb-3 lg:hidden">
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2.5 text-left text-sm font-semibold">
          {cur ? <HubIcon name={cur.icon} /> : <Building className="h-4 w-4" />}
          <span className="flex-1 truncate"><span className="text-muted">{h.title}:</span> {cur?.label ?? "Início"}</span>
          <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} />
        </button>
        {open && <div className="mt-2 space-y-2">{[...new Set(items.map((i) => i.section ?? ""))].map((sec) => (
          <div key={sec}>{sec && <p className="px-1 pb-1 text-[10px] font-black uppercase tracking-wider text-muted">{sec}</p>}<div className="grid grid-cols-2 gap-1.5">{items.filter((i) => (i.section ?? "") === sec).map((i) => link(i, true))}</div></div>
        ))}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

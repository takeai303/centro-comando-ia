"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";
import { useHasModule, useSession } from "./SessionProvider";

// Abas que juntam páginas da mesma área (ex.: Vitrine + Clientes de Sites; Escritório + Equipe)
const AREAS: Record<string, { href: string; label: string; module?: string; anyModule?: string[]; owner?: boolean }[]> = {
  vitrine: [
    { href: "/vitrine", label: "Produtos", module: "vitrine" },
    { href: "/sites", label: "Clientes de Sites", module: "sites" },
  ],
  escritorio: [
    { href: "/escritorio", label: "Escritório Virtual", module: "escritorio" },
    { href: "/equipe", label: "Equipes, Vendedores & Comissões", anyModule: ["equipe", "contador"], owner: true },
  ],
};

export function SectionTabs({ area }: { area: keyof typeof AREAS }) {
  const path = usePathname();
  const has = useHasModule();
  const app = useSession();
  const tabs = AREAS[area].filter((t) => (!t.module || has(t.module)) && (!t.anyModule || t.anyModule.some(has)) && (!t.owner || (app.role !== "vendedor" && app.role !== "contador")));
  if (tabs.length < 2) return null;
  return (
    <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-line bg-panel-2/40 p-1">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className={cn("rounded-lg px-3 py-1.5 text-sm transition", path.startsWith(t.href) ? "bg-accent/15 font-semibold text-accent" : "text-muted hover:text-ink")}>{t.label}</Link>
      ))}
    </div>
  );
}

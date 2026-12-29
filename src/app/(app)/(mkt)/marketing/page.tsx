"use client";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { HubIcon } from "@/components/HubShell";
import { useSession } from "@/components/SessionProvider";
import { HUBS, hubVisible } from "@/lib/hubs";

// Início da área Marketing & Prospecção: todas as funções em cartões
export default function Page() {
  const app = useSession();
  const items = HUBS.marketing.items.filter((i) => i.section === "Marketing e Prospecção" && hubVisible(i, app as unknown as { role: string; modules: string[] }));
  return (
    <>
      <PageHeader title="Marketing & Prospecção" subtitle="Encontre clientes, dispare mensagens, anuncie e venda com funis. Tudo da área está aqui." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {items.map((i) => (
          <Link key={i.href} href={i.href} className="group rounded-2xl border border-line bg-panel p-4 transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg">
            <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent"><HubIcon name={i.icon} className="h-5 w-5" /></span>
            <b className="block text-sm">{i.label}</b>
            <span className="text-xs text-muted">{i.desc}</span>
          </Link>
        ))}
      </div>
    </>
  );
}

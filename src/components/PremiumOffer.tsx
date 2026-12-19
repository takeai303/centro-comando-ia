"use client";
import Link from "next/link";
import { CheckCircle2, Sparkles } from "lucide-react";
import { Button, useApi } from "./ui";

// Oferta dos Scripts de Vendas para WhatsApp (Receptivo + SDR + Follow-up) — disponível em todos os planos
export function PremiumOffer() {
  const { data } = useApi<{ unlocked: boolean; product: { name: string; price: number; imageUrl: string; description: string; buyUrl: string } | null }>("/api/premium-prompts");
  if (!data?.product) return null;
  const p = data.product;
  return (
    <div className="mb-4 grid gap-4 overflow-hidden rounded-2xl border-2 border-[#f5b301]/70 bg-panel p-4 sm:grid-cols-[150px_1fr] sm:items-center">
      {p.imageUrl && <img src={p.imageUrl} alt={p.name} className="mx-auto aspect-square w-full max-w-[180px] rounded-xl object-cover" />}
      <div className="min-w-0">
        <div className="text-[11px] font-black uppercase tracking-wider text-[#b07d00]">Disponível em todos os planos · pagamento único</div>
        <h3 className="mt-0.5 text-lg font-black">{p.name}</h3>
        <p className="mt-1 text-sm text-muted">{p.description}</p>
        {data.unlocked
          ? <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-ok"><CheckCircle2 className="h-4 w-4" /> Liberado na sua conta: use em <Link href="/agentes" className="underline">Agentes de IA → Usar Prompt Premium</Link>.</p>
          : <a href={p.buyUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block"><Button><Sparkles className="h-4 w-4" /> Quero os 3 scripts por {p.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</Button></a>}
      </div>
    </div>
  );
}

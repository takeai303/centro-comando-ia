import { redirect } from "next/navigation";
import { PROMO } from "@/lib/modules";

// Link curto da oferta de entrada (anúncios, SDR, atendimento): Autônomo com a IA já ligada, R$ 37 no 1º mês e R$ 97 depois
export default async function PrimeiroMes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const keep = new URLSearchParams({ promo: "1" });
  for (const k of ["ref", "setor", "metodo", "utm_source", "utm_campaign", "de", "next"]) if (sp[k]) keep.set(k, String(sp[k]));
  redirect(`/assinar/${PROMO.tier}?${keep.toString()}`);
}

import { redirect } from "next/navigation";
import { PROMO, checkoutLinks } from "@/lib/modules";

// Link curto da oferta de entrada (anúncios, SDR, atendimento): Autônomo com a IA já ligada, R$ 29,90 no 1º mês e R$ 97,00 depois.
// Vai direto para o checkout da PerfectPay (mantém as UTMs); sem link cadastrado, usa o cadastro antigo do painel.
export default async function PrimeiroMes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const pp = checkoutLinks(sp.gw === "ticto" ? "ticto" : "kiwify")[PROMO.tier]; // ?gw=ticto: funil duplicado da Ticto
  if (pp) {
    const q = new URLSearchParams();
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "src"]) if (sp[k]) q.set(k, String(sp[k]));
    if (sp.ref && !q.get("src")) q.set("src", String(sp.ref));
    redirect(`${pp}${q.size ? `?${q}` : ""}`);
  }
  const keep = new URLSearchParams({ promo: "1" });
  for (const k of ["ref", "setor", "metodo", "utm_source", "utm_campaign", "de", "next"]) if (sp[k]) keep.set(k, String(sp[k]));
  redirect(`/assinar/${PROMO.tier}?${keep.toString()}`);
}

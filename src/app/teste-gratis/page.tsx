import { redirect } from "next/navigation";

// O teste grátis saiu do site: quem chegar por links antigos vai para a oferta de entrada (R$ 37 no 1º mês)
export default async function TesteGratis({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const keep = new URLSearchParams();
  for (const k of ["ref", "setor", "utm_source", "utm_campaign"]) if (sp[k]) keep.set(k, String(sp[k]));
  redirect(`/primeiro-mes${keep.size ? `?${keep.toString()}` : ""}`);
}

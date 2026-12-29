import { redirect } from "next/navigation";
import { specialistHref } from "@/lib/hubs";

// O Time de Especialistas agora fica separado por colunas dentro do Escritório
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const href = specialistHref(sp.e ?? "");
  redirect(sp.e ? `${href}${href.includes("?") ? "&" : "?"}e=${encodeURIComponent(sp.e)}` : href);
}

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { appUrl } from "@/lib/settings";
import { PagamentoOk } from "./Wait";

export const dynamic = "force-dynamic";

// O Asaas pode devolver o cliente no endereço antigo (Railway): manda para o domínio principal, onde está a sessão dele
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const host = (await headers()).get("host") ?? "";
  const main = new URL(appUrl()).host;
  if (main && host && host !== main && !host.startsWith("localhost")) {
    const { next } = await searchParams;
    redirect(`${appUrl().replace(/\/$/, "")}/pagamento-ok${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  }
  return <PagamentoOk />;
}

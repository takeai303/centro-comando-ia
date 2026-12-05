import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";

// Vendedor e contador da empresa entram sempre; para o dono, depende do módulo liberado
export default async function Layout({ children }: { children: React.ReactNode }) {
  const app = await getContext();
  if (!app) redirect("/login");
  if (app.role !== "vendedor" && !app.modules.includes("escritorio")) redirect("/?bloqueado=escritorio");
  return <>{children}</>;
}

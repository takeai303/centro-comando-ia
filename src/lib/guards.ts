import { redirect } from "next/navigation";
import { getContext } from "./auth";
import type { ModuleId } from "./context";

// Usado nos layouts de cada aba: esconde a página se o módulo não estiver liberado
export async function requireModule(m: ModuleId) {
  const app = await getContext();
  if (!app) redirect("/login");
  if (!app.modules.includes(m)) redirect("/?bloqueado=" + m);
  return app;
}

export async function requireSuperAdmin() {
  const app = await getContext();
  if (!app) redirect("/login");
  if (!app.isSuperAdmin || app.impersonating) redirect("/");
  return app;
}

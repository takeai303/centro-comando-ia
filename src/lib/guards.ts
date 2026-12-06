import { redirect } from "next/navigation";
import { getContext } from "./auth";
import type { ModuleId } from "./context";

// Usado nos layouts de cada aba: esconde a página se o módulo não estiver liberado
export async function requireModule(m: ModuleId) {
  const app = await getContext();
  if (!app) redirect("/login");
  if (!app.modules.includes(m)) redirect(app.planTier ? `/assinatura?recurso=${m}` : "/?bloqueado=" + m); // cliente de plano: vai para o upgrade
  return app;
}

export async function requireSuperAdmin() {
  const app = await getContext();
  if (!app) redirect("/login");
  if (!app.isSuperAdmin || app.impersonating) redirect("/");
  return app;
}

export async function requireAnyModule(ms: ModuleId[]) {
  const app = await getContext();
  if (!app) redirect("/login");
  if (!ms.some((m) => app.modules.includes(m))) redirect(app.planTier ? `/assinatura?recurso=${ms[0]}` : "/?bloqueado=" + ms[0]);
  return app;
}

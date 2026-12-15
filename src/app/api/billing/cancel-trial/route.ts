import { api } from "@/lib/api";
import { cancelTrial } from "@/lib/billing";

export const dynamic = "force-dynamic";

// Cancelar o teste grátis: nada é cobrado e o acesso vai até o fim do teste
export const POST = api(async (_req, _ctx, app) => {
  if (app.role !== "cliente" && !app.isSuperAdmin) throw new Error("Só o dono da conta pode cancelar.");
  return cancelTrial(app.orgId);
});

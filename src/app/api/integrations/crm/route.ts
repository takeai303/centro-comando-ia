import { api, body } from "@/lib/api";
import { connectAndImport, disconnectCrm, type CrmId } from "@/lib/crm-import";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Conectar/importar ou desconectar um CRM externo
export const POST = api(async (req) => {
  const b = await body<{ id: CrmId; token?: string; extra?: string; action?: "import" | "disconnect" }>(req);
  if (b.action === "disconnect") { await disconnectCrm(b.id); return { ok: true }; }
  return connectAndImport(b.id, b.token, b.extra);
}, { module: "crm" });

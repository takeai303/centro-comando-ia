import { api } from "@/lib/api";
import { appUrl } from "@/lib/settings";
import { currentOrgId } from "@/lib/context";
import { metaInviteToken, metaRemoveConn } from "@/lib/meta-ads";

export const dynamic = "force-dynamic";

// Gera o link para o cliente autorizar a conta de anúncios dele
export const POST = api(async (req) => ({ url: `${appUrl(req)}/conectar/${metaInviteToken(currentOrgId())}` }), { module: "trafego" });

// Remove a conexão de um cliente (não mexe na sua conexão principal)
export const DELETE = api(async (req) => {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!id || id === "main") throw new Error("Escolha a conexão do cliente para remover.");
  await metaRemoveConn(id);
  return { ok: true };
}, { module: "trafego" });

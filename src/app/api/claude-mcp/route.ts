import { api, body } from "@/lib/api";
import { mcpGenerate, mcpInfo, mcpRevoke } from "@/lib/mcp";

export const dynamic = "force-dynamic";

export const GET = api(async () => mcpInfo());
export const POST = api(async (req, _c, app) => {
  if (app.role !== "cliente" && app.role !== "super_admin") throw new Error("Apenas o administrador da conta.");
  const b = await body<{ action: "generate" | "revoke" }>(req);
  if (b.action === "revoke") { await mcpRevoke(); return { ok: true }; }
  return mcpGenerate();
});

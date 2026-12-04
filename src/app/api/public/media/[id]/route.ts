import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { withOrg } from "@/lib/context";

// Link público e assinado de uma mídia (usado para anexos no Instagram Direct)
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const org = sp.get("org") ?? "";
  const sig = sp.get("sig") ?? "";
  const expected = crypto.createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`${org}:${id}`).digest("hex").slice(0, 32);
  if (!org || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return new Response("Não autorizado", { status: 401 });
  const m = await withOrg(org, () => prisma.agentMedia.findUnique({ where: { id } }));
  if (!m?.data) return new Response("Não encontrada", { status: 404 });
  return new Response(Buffer.from(m.data, "base64"), { headers: { "Content-Type": m.mimeType || "application/octet-stream", "Cache-Control": "public, max-age=3600" } });
}

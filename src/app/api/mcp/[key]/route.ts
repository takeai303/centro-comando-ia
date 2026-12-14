// Servidor MCP remoto (Streamable HTTP, sem sessão) do conector Scala AI para o Claude
import { NextResponse } from "next/server";
import { handleRpc, orgFromKey } from "@/lib/mcp";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type P = { params: Promise<{ key: string }> };
const J = (v: unknown, status = 200) => NextResponse.json(v, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request, { params }: P) {
  const orgId = await orgFromKey((await params).key);
  if (!orgId) return J({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Chave do conector inválida ou revogada. Gere uma nova no painel em Integrações → Claude." } }, 403);
  let msg: unknown;
  try { msg = await req.json(); } catch { return J({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, 400); }
  if (Array.isArray(msg)) {
    const out = (await Promise.all(msg.map((m) => handleRpc(orgId, m)))).filter(Boolean);
    return out.length ? J(out) : new Response(null, { status: 202 });
  }
  const r = await handleRpc(orgId, msg as never);
  return r ? J(r) : new Response(null, { status: 202 });
}

export async function GET() { return new Response("Use POST (MCP Streamable HTTP).", { status: 405, headers: { Allow: "POST" } }); }
export async function DELETE() { return new Response(null, { status: 200 }); }

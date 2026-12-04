import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { withOrg } from "@/lib/context";
import { getSyncToken, registerAppSale } from "@/lib/infinitepay";
import { brl } from "@/lib/format";

// Sincronização com o app/maquininha InfinitePay (ex.: automação do celular que lê a notificação de venda).
// Chamado pela Netlify Function pública /.netlify/functions/infinitepay-app-sync
// Autenticação: header "Authorization: Bearer <token>" (ou "x-sync-token" / ?token=)
export async function POST(req: Request) {
  const url = new URL(req.url);
  const token = (req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || req.headers.get("x-sync-token") || url.searchParams.get("token") || "").trim();
  const org = token.split(".")[0];
  if (!org || !token.includes(".")) return NextResponse.json({ success: false, error: "token ausente" }, { status: 401 });
  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  try {
    return await withOrg(org, async () => {
      const saved = await getSyncToken(false);
      if (!saved || saved.length !== token.length || !crypto.timingSafeEqual(Buffer.from(saved), Buffer.from(token))) {
        return NextResponse.json({ success: false, error: "token inválido" }, { status: 401 });
      }
      const texto = String(body.texto_notificacao ?? body.text ?? "");
      const { order, duplicated, ignored } = await registerAppSale(texto, Number(body.valor ?? 0));
      if (ignored || !order) return NextResponse.json({ success: true, ignored: true, info: "notificação de saída ignorada" });
      return NextResponse.json({ success: true, duplicated, id: order.id, valor: (order.paidAmount ?? order.amount) / 100, formatado: brl((order.paidAmount ?? order.amount) / 100) });
    });
  } catch (e) {
    return NextResponse.json({ success: false, error: (e as Error).message }, { status: 400 });
  }
}

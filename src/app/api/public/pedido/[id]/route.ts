import { NextResponse } from "next/server";
import { acceptOffer, orderView } from "@/lib/funnel";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

// Página do pedido: status do pagamento, acessos liberados e ofertas (upsell → downsell)
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const v = /^[a-z0-9]{10,40}$/i.test(id) ? await orderView(id) : null;
  if (!v) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  return NextResponse.json(v);
}

// Aceitou a oferta: gera a cobrança com os dados do pedido (1 clique)
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const b = await req.json().catch(() => ({}));
    return NextResponse.json(await acceptOffer(id, String(b.productId ?? "")));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro ao gerar a oferta" }, { status: 400 });
  }
}

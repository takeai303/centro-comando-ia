import { NextResponse } from "next/server";
import { normMethod, payCheckout, resolveCheckout } from "@/lib/checkout";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

// Checkout público (Pix ou cartão): GET mostra o item, POST gera a cobrança no Asaas da empresa
export async function GET(req: Request) {
  const u = new URL(req.url);
  const item = await resolveCheckout(u.searchParams.get("k") ?? "", u.searchParams.get("id") ?? "", { hideSite: u.searchParams.get("de") === "site" });
  if (!item) return NextResponse.json({ error: "Link de pagamento não encontrado." }, { status: 404 });
  return NextResponse.json({ orgName: item.orgName, orgId: item.hasLogo ? item.orgId : "", name: item.name, description: item.description, value: item.value, cycle: item.cycle, image: item.image ?? "", bump: item.bump ?? null, bumps: item.bumps ?? (item.bump ? [item.bump] : []), setup: item.setup ?? 0, soldOut: Boolean(item.soldOut) });
}

export async function POST(req: Request) {
  try {
    const b = await req.json().catch(() => ({}));
    const r = await payCheckout(String(b.k ?? ""), String(b.id ?? ""), {
      name: String(b.name ?? "").trim(), document: String(b.document ?? ""), email: String(b.email ?? "").trim(), phone: String(b.phone ?? ""), method: normMethod(b.method), ref: b.ref ? String(b.ref) : undefined, bump: Boolean(b.bump), bumps: Array.isArray(b.bumps) ? b.bumps.map(String).slice(0, 2) : undefined, org: b.org ? String(b.org) : undefined,
    });
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro ao gerar a cobrança" }, { status: 400 });
  }
}

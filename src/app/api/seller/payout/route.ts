import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { sellerData } from "@/lib/sellers";
import { sellerBalance, payoutSeller } from "@/lib/payouts";

export const dynamic = "force-dynamic";

const who = (req: Request, app: { role: string; sellerId?: string | null }) => {
  const q = new URL(req.url).searchParams.get("seller");
  const id = app.role === "vendedor" ? app.sellerId : q;
  if (!id) throw new Error("Login sem vendedor vinculado.");
  return id;
};

// Saldo de comissões, chave Pix e histórico de saques
export const GET = api(async (req, _ctx, app) => {
  const id = who(req, app);
  const s = await prisma.seller.findUniqueOrThrow({ where: { id }, select: { pixKey: true, pixKeyType: true, autoPix: true, photoUrl: true } });
  const b = await sellerBalance(id);
  return { ...s, ...b, paymentIds: undefined };
});

// Salvar chave Pix / Pix automático / foto (o próprio vendedor ou o dono) – ou sacar (action: "withdraw")
export const POST = api(async (req, _ctx, app) => {
  const id = who(req, app);
  const b = await body<{ action?: string; pixKey?: string; pixKeyType?: string; autoPix?: boolean; photoUrl?: string }>(req);
  if (b.action === "withdraw") {
    if (app.role !== "vendedor" && app.role !== "super_admin" && app.role !== "cliente") throw new Error("Sem permissão.");
    return payoutSeller(id);
  }
  const d = sellerData({ pixKey: b.pixKey, pixKeyType: b.pixKeyType, autoPix: b.autoPix, photoUrl: b.photoUrl });
  await prisma.seller.update({ where: { id }, data: d });
  return { ok: true };
});

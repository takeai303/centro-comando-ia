// Comissões em saldo no painel do vendedor: aparecem na hora em que o pagamento cai no Asaas,
// ficam liberadas para saque 30 dias depois (só se o cliente não pediu estorno) e saem por Pix
// (botão "Sacar" ou Pix automático a cada 30 dias) pela conta Asaas da Matriz/empresa.
import { prisma, logActivity } from "./db";
import { withOrg, withSystem } from "./context";
import { pixTransfer } from "./asaas";
import { pixType } from "./sellers";

export const RELEASE_DAYS = 30;
const PAID = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];
const DAY = 86_400_000;

const paidAt = (p: { paymentDate: string | null; updatedAt: Date }) => (p.paymentDate ? Date.parse(p.paymentDate) : p.updatedAt.getTime());

// Saldo do vendedor (no contexto da empresa dele)
export async function sellerBalance(sellerId: string) {
  const s = await prisma.seller.findUniqueOrThrow({ where: { id: sellerId } });
  const pays = await prisma.payment.findMany({ where: { sellerId, commissionStatus: { in: ["balance", "pending_wallet"] }, payoutId: null }, select: { id: true, value: true, commissionPct: true, status: true, paymentDate: true, updatedAt: true } });
  const now = Date.now();
  let available = 0, toRelease = 0, refunded = 0;
  const ids: string[] = [];
  let next: number | null = null;
  for (const p of pays) {
    const c = (p.value * (p.commissionPct ?? s.commissionPct)) / 100;
    if (!PAID.includes(p.status)) { if (/REFUND|CHARGEBACK/.test(p.status)) refunded += c; continue; }
    const rel = paidAt(p) + RELEASE_DAYS * DAY;
    if (rel <= now) { available += c; ids.push(p.id); } else { toRelease += c; next = next == null ? rel : Math.min(next, rel); }
  }
  const payouts = await prisma.sellerPayout.findMany({ where: { sellerId }, orderBy: { createdAt: "desc" }, take: 20 });
  const paidOut = payouts.filter((x) => x.status === "done").reduce((t, x) => t + x.amount, 0);
  return { available: +available.toFixed(2), toRelease: +toRelease.toFixed(2), refunded: +refunded.toFixed(2), paidOut: +paidOut.toFixed(2), nextRelease: next ? new Date(next).toISOString() : null, paymentIds: ids, payouts };
}

// Saque: transfere por Pix o saldo liberado para a chave cadastrada pelo vendedor
export async function payoutSeller(sellerId: string, auto = false) {
  const s = await prisma.seller.findUniqueOrThrow({ where: { id: sellerId } });
  if (!s.pixKey) throw new Error("Cadastre sua chave Pix antes de sacar.");
  const b = await sellerBalance(sellerId);
  if (!(b.available >= 1)) throw new Error("Você ainda não tem saldo liberado para saque (cada comissão libera 30 dias depois do pagamento).");
  const open = await prisma.sellerPayout.findFirst({ where: { sellerId, status: "processing" } });
  if (open) throw new Error("Já existe um saque em andamento.");
  const po = await prisma.sellerPayout.create({ data: { organizationId: s.organizationId, sellerId, amount: b.available, pixKey: s.pixKey, auto } });
  // reserva os pagamentos neste saque antes de transferir (evita sacar duas vezes)
  await prisma.payment.updateMany({ where: { id: { in: b.paymentIds }, payoutId: null }, data: { payoutId: po.id } });
  try {
    const t = await pixTransfer({ value: b.available, pixAddressKey: s.pixKey, pixAddressKeyType: s.pixKeyType || pixType(s.pixKey), description: `Comissão Scala AI – ${s.name}`.slice(0, 100) });
    await prisma.sellerPayout.update({ where: { id: po.id }, data: { status: "done", transferId: String((t as { id?: string })?.id ?? "") } });
    await logActivity("financeiro", `💸 Saque de comissão ${auto ? "automático " : ""}por Pix: ${s.name} – R$ ${b.available.toFixed(2).replace(".", ",")}`);
    return { ok: true, amount: b.available };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 300);
    await prisma.sellerPayout.update({ where: { id: po.id }, data: { status: "error", error: msg } });
    await prisma.payment.updateMany({ where: { payoutId: po.id }, data: { payoutId: null } }); // volta para o saldo
    await logActivity("financeiro", `Saque de comissão falhou (${s.name}): ${msg}`, "warn");
    throw new Error(`O Pix não foi enviado: ${msg}`);
  }
}

// Rotina diária: Pix automático para quem ativou, no máximo 1 saque a cada 30 dias
export async function runAutoPayouts() {
  const sellers = await withSystem(() => prisma.seller.findMany({ where: { active: true, autoPix: true, pixKey: { not: "" } }, select: { id: true, organizationId: true } }));
  let done = 0;
  for (const s of sellers) {
    await withOrg(s.organizationId, async () => {
      const last = await prisma.sellerPayout.findFirst({ where: { sellerId: s.id, status: { in: ["done", "processing"] } }, orderBy: { createdAt: "desc" } });
      if (last && Date.now() - last.createdAt.getTime() < RELEASE_DAYS * DAY) return;
      const b = await sellerBalance(s.id);
      if (b.available < 1) return;
      await payoutSeller(s.id, true).then(() => done++).catch(() => {});
    }).catch(() => {});
  }
  return { sellers: sellers.length, done };
}

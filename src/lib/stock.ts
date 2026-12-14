// Controle de estoque automático: baixa na venda paga, alerta de estoque baixo/esgotado, histórico.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { alert } from "./crm";

type Prod = { id: string; name: string; trackStock: boolean; stock: number; stockMin: number };

export const isOut = (p: { trackStock?: boolean; stock?: number }) => Boolean(p.trackStock) && Number(p.stock ?? 0) <= 0;

export async function moveStock(productId: string, delta: number, reason: "venda" | "entrada" | "ajuste" | "estorno", note = "", ref = "") {
  const p = (await prisma.product.findFirst({ where: { id: productId } })) as unknown as Prod | null;
  if (!p) throw new Error("Produto não encontrado.");
  if (!p.trackStock && reason === "venda") return null;
  if (ref && reason === "venda" && (await prisma.stockMove.findFirst({ where: { productId, ref, reason: "venda" } }))) return null; // aviso repetido
  const upd = await prisma.product.update({ where: { id: productId }, data: { stock: { increment: Math.round(delta) } } });
  const balance = upd.stock;
  await prisma.stockMove.create({ data: { organizationId: currentOrgId(), productId, delta: Math.round(delta), balance, reason, note: note.slice(0, 200), ref } });
  if (p.trackStock && delta < 0) {
    if (balance <= 0) await alert(`📦 ESGOTADO: ${p.name}. A IA e o checkout param de vender até você repor o estoque na Vitrine.`, "geral").catch(() => {});
    else if (balance <= p.stockMin && p.stock > p.stockMin) await alert(`📦 Estoque baixo: ${p.name} tem só ${balance} unidade(s). Reponha na Vitrine.`, "geral").catch(() => {});
  }
  return balance;
}

// Define o estoque para um valor exato (contagem/inventário)
export async function setStock(productId: string, qty: number, note = "") {
  const p = await prisma.product.findFirstOrThrow({ where: { id: productId } });
  const delta = Math.round(qty) - p.stock;
  if (!delta) return p.stock;
  return moveStock(productId, delta, delta > 0 ? "entrada" : "ajuste", note || "Contagem de estoque");
}

export async function stockHistory(productId: string) {
  return prisma.stockMove.findMany({ where: { productId }, orderBy: { createdAt: "desc" }, take: 50 });
}

export async function stockOverview() {
  const list = await prisma.product.findMany({ where: { trackStock: true }, select: { id: true, name: true, stock: true, stockMin: true, active: true, price: true }, orderBy: { stock: "asc" } });
  return { produtos: list.map((p) => ({ ...p, situacao: p.stock <= 0 ? "esgotado" : p.stock <= p.stockMin ? "baixo" : "ok" })), esgotados: list.filter((p) => p.stock <= 0).length, baixos: list.filter((p) => p.stock > 0 && p.stock <= p.stockMin).length };
}

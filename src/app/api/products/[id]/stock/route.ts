import { api, body } from "@/lib/api";
import { moveStock, setStock, stockHistory } from "@/lib/stock";

export const GET = api(async (_r, ctx) => stockHistory((await ctx.params).id), { module: "vitrine" });

// Entrada de mercadoria (+), saída manual (-) ou contagem (define o número exato)
export const POST = api(async (req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action: "add" | "remove" | "set"; qty: number; note?: string }>(req);
  const q = Math.round(Number(b.qty) || 0);
  if (b.action === "set") { if (q < 0) throw new Error("Quantidade inválida."); return { stock: await setStock(id, q, b.note) }; }
  if (q <= 0) throw new Error("Informe uma quantidade maior que zero.");
  return { stock: await moveStock(id, b.action === "remove" ? -q : q, b.action === "remove" ? "ajuste" : "entrada", b.note ?? "") };
}, { module: "vitrine" });

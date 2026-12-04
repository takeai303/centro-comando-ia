// Relatório contábil mensal: faturamento bruto, taxas, líquido, Pix x Cartão e vendas aprovadas.
import { prisma } from "./db";
import { currentOrgId } from "./context";
import { feeFor, methodKind, METHOD_LABEL, type MethodKind } from "./infinitepay";
import { getConfig } from "./settings";
import { brl } from "./format";

export type ContabilSale = { date: string; origem: string; descricao: string; forma: string; bruto: number; taxa: number; liquido: number; vendedor: string };

export async function accountingReport(month: number, year: number) {
  const organizationId = currentOrgId();
  const from = new Date(Date.UTC(year, month - 1, 1, 3)); // 00:00 em Brasília
  const to = new Date(Date.UTC(year, month, 1, 3));
  const sales: ContabilSale[] = [];
  const kinds: Record<MethodKind | "boleto", { bruto: number; count: number }> = { pix: { bruto: 0, count: 0 }, debito: { bruto: 0, count: 0 }, credito: { bruto: 0, count: 0 }, boleto: { bruto: 0, count: 0 }, outro: { bruto: 0, count: 0 } };

  const orders = await prisma.infinitePayOrder.findMany({
    where: { organizationId, status: "PAID", paidAt: { gte: from, lt: to } },
    include: { seller: { select: { name: true } } }, orderBy: { paidAt: "asc" },
  });
  for (const o of orders) {
    const gross = o.paidAmount ?? o.amount;
    const fee = o.feeAmount ?? (await feeFor(o.captureMethod, gross));
    const k = methodKind(o.captureMethod);
    kinds[k].bruto += gross; kinds[k].count++;
    sales.push({
      date: o.paidAt!.toISOString(), origem: o.source === "app" ? "App/Maquininha InfinitePay" : o.source === "import" ? "Histórico importado" : "Link InfinitePay",
      descricao: o.customerName || o.description, forma: METHOD_LABEL[k], bruto: gross / 100, taxa: fee / 100, liquido: (o.netAmount ?? gross - fee) / 100, vendedor: o.seller?.name ?? "",
    });
  }

  // Cobranças Asaas recebidas (espelhadas no painel)
  const pays = await prisma.payment.findMany({ where: { organizationId, status: { in: ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"] }, paymentDate: { gte: from.toISOString().slice(0, 10), lt: to.toISOString().slice(0, 10) } } });
  for (const p of pays) {
    const gross = Math.round(p.value * 100);
    const net = p.netValue != null ? Math.round(p.netValue * 100) : gross;
    const k = p.billingType === "PIX" ? "pix" : p.billingType === "CREDIT_CARD" ? "credito" : p.billingType === "DEBIT_CARD" ? "debito" : p.billingType === "BOLETO" ? "boleto" : "outro";
    kinds[k].bruto += gross; kinds[k].count++;
    sales.push({ date: `${p.paymentDate}T12:00:00.000Z`, origem: "Asaas", descricao: p.customer || p.description || "", forma: k === "boleto" ? "Boleto" : METHOD_LABEL[k as MethodKind], bruto: gross / 100, taxa: (gross - net) / 100, liquido: net / 100, vendedor: "" });
  }

  sales.sort((a, b) => a.date.localeCompare(b.date));
  const bruto = sales.reduce((t, s) => t + s.bruto, 0);
  const taxas = sales.reduce((t, s) => t + s.taxa, 0);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    month, year,
    bruto: r2(bruto), taxas: r2(taxas), liquido: r2(bruto - taxas), vendas: sales.length,
    pix: { value: kinds.pix.bruto / 100, count: kinds.pix.count },
    cartao: { value: (kinds.credito.bruto + kinds.debito.bruto) / 100, count: kinds.credito.count + kinds.debito.count },
    credito: { value: kinds.credito.bruto / 100, count: kinds.credito.count },
    debito: { value: kinds.debito.bruto / 100, count: kinds.debito.count },
    outros: { value: (kinds.boleto.bruto + kinds.outro.bruto) / 100, count: kinds.boleto.count + kinds.outro.count },
    sales,
  };
}

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export async function accountingSummaryText(month: number, year: number) {
  const r = await accountingReport(month, year);
  const cfg = await getConfig();
  return [
    `📊 *Resumo contábil – ${MESES[month - 1]}/${year}*`,
    cfg.BUSINESS_NAME ? `Empresa: ${cfg.BUSINESS_NAME}` : "",
    "",
    `Faturamento bruto: *${brl(r.bruto)}*`,
    `Taxas: ${brl(r.taxas)}`,
    `Faturamento líquido: *${brl(r.liquido)}*`,
    "",
    `Pix: ${brl(r.pix.value)} (${r.pix.count})`,
    `Cartão crédito/débito: ${brl(r.cartao.value)} (${r.cartao.count})`,
    r.outros.count ? `Outros/boleto: ${brl(r.outros.value)} (${r.outros.count})` : "",
    `Total de vendas aprovadas: ${r.vendas}`,
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
}

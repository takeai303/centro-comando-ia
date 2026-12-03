import { brl, dateBR } from "./format";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function chargeEmailHtml(o: { customerName: string; value: number; dueDate: string; description?: string; invoiceUrl?: string; pixPayload?: string; boletoCode?: string }) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111">
  <p>Olá, ${esc(o.customerName)}!</p>
  <p>Segue sua cobrança${o.description ? ` referente a <b>${esc(o.description)}</b>` : ""}:</p>
  <table style="border-collapse:collapse;margin:12px 0">
    <tr><td style="padding:4px 12px 4px 0;color:#555">Valor</td><td><b>${brl(o.value)}</b></td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#555">Vencimento</td><td><b>${dateBR(o.dueDate)}</b></td></tr>
  </table>
  ${o.invoiceUrl ? `<p><a href="${o.invoiceUrl}" style="display:inline-block;background:#06b6d4;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Pagar agora</a></p>` : ""}
  ${o.pixPayload ? `<p style="margin-top:16px">PIX Copia e Cola:</p><p style="font-family:monospace;font-size:12px;background:#f3f4f6;padding:10px;border-radius:6px;word-break:break-all">${esc(o.pixPayload)}</p>` : ""}
  ${o.boletoCode ? `<p>Linha digitável do boleto:</p><p style="font-family:monospace;background:#f3f4f6;padding:10px;border-radius:6px">${esc(o.boletoCode)}</p>` : ""}
  <p style="color:#666;font-size:12px;margin-top:24px">Se já pagou, desconsidere esta mensagem.</p>
</div>`;
}

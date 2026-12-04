import crypto from "node:crypto";
import { api, body } from "@/lib/api";
import { prisma } from "@/lib/db";
import { currentOrgId } from "@/lib/context";
import { feeFor, parseBRL } from "@/lib/infinitepay";
import { logActivity } from "@/lib/db";
import { brl } from "@/lib/format";

export const maxDuration = 60;

type Row = { date?: string; description?: string; gross?: string | number; net?: string | number; method?: string; status?: string; id?: string; seller?: string; installments?: string | number };

// Converte "31/12/2025 14:30", "2025-12-31", número serial do Excel etc.
function parseDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  if (typeof v === "number" && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400_000) + 3 * 3600_000);
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return new Date(Date.UTC(y, Number(m[2]) - 1, Number(m[1]), Number(m[4] ?? 12) + 3, Number(m[5] ?? 0), Number(m[6] ?? 0)));
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 12) + (m[4] ? 3 : 0), Number(m[5] ?? 0)));
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
const money = (v: unknown) => (typeof v === "number" ? Math.round(v * 100) : parseBRL(String(v ?? "").replace(/^-/, "")));
const APPROVED = /aprovad|pago|paid|conclu|approved|recebid|captur|sucesso|^$/i;

// Importa o histórico de vendas (CSV/Excel lido no navegador) – ignora duplicadas
export const POST = api(async (req) => {
  const { rows } = await body<{ rows: Row[] }>(req);
  if (!Array.isArray(rows) || !rows.length) throw new Error("Nenhuma linha para importar.");
  if (rows.length > 5000) throw new Error("Importe no máximo 5.000 linhas por vez.");
  const organizationId = currentOrgId();
  const sellers = await prisma.seller.findMany({ where: { organizationId } });
  let created = 0, duplicated = 0, skipped = 0, total = 0;
  for (const r of rows) {
    const gross = money(r.gross ?? r.net);
    const net = r.net != null && r.net !== "" ? money(r.net) : null;
    const date = parseDate(r.date);
    const status = String(r.status ?? "").trim();
    if (!gross || !date || !APPROVED.test(status)) { skipped++; continue; }
    const ref = "imp:" + (r.id ? String(r.id).trim() : crypto.createHash("sha1").update(`${date.toISOString()}|${gross}|${r.description ?? ""}|${r.method ?? ""}`).digest("hex").slice(0, 28));
    const exists = await prisma.infinitePayOrder.findFirst({ where: { organizationId, externalRef: ref }, select: { id: true } });
    if (exists) { duplicated++; continue; }
    const seller = r.seller ? sellers.find((s) => s.name.toLowerCase() === String(r.seller).trim().toLowerCase()) : undefined;
    const fee = net != null && net <= gross ? gross - net : await feeFor(r.method, gross);
    await prisma.infinitePayOrder.create({
      data: {
        organizationId, orderNsu: `imp-${crypto.randomBytes(6).toString("hex")}`, description: String(r.description ?? "Venda importada").slice(0, 200),
        customerName: String(r.description ?? "").slice(0, 120), amount: gross, paidAmount: gross, netAmount: gross - fee, feeAmount: fee,
        captureMethod: r.method ? String(r.method).slice(0, 40) : null, installments: Number(r.installments) || 1,
        status: "PAID", paidAt: date, createdAt: date, source: "import", externalRef: ref,
        sellerId: seller?.id ?? null, commissionPct: seller ? seller.commissionPct : null,
      },
    });
    created++; total += gross;
  }
  if (created) {
    await logActivity("infinitepay", `Histórico importado: ${created} venda(s), ${brl(total / 100)}`);
  }
  return { created, duplicated, skipped, total: total / 100 };
}, { module: "infinitepay" });

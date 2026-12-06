// Validação dos dados de vendedor
export type SellerInput = { name: string; whatsapp?: string; email?: string; commissionPct?: number; pixKey?: string; active?: boolean; code?: string; walletId?: string };

export function sellerData(b: Partial<SellerInput>) {
  const d: Record<string, unknown> = {};
  if (b.name !== undefined) { if (!String(b.name).trim()) throw new Error("Informe o nome completo."); d.name = String(b.name).trim(); }
  if (b.whatsapp !== undefined) d.whatsapp = String(b.whatsapp).replace(/\D/g, "");
  if (b.email !== undefined) d.email = String(b.email).trim();
  if (b.commissionPct !== undefined) { const p = Number(String(b.commissionPct).replace(",", ".")); if (!(p >= 0 && p <= 100)) throw new Error("Comissão entre 0 e 100%."); d.commissionPct = p; }
  if (b.pixKey !== undefined) d.pixKey = String(b.pixKey).trim();
  if (b.active !== undefined) d.active = Boolean(b.active);
  if (b.walletId !== undefined) {
    const w = String(b.walletId).trim();
    if (w && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(w)) throw new Error("Wallet ID inválido: copie o código completo em Asaas → Configurações → Integrações (formato 0000xxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).");
    d.walletId = w; d.walletAt = w ? new Date() : null;
  }
  if (b.code !== undefined) { const c = String(b.code).toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 20); if (!c) throw new Error("Código inválido."); d.code = c; }
  return d;
}


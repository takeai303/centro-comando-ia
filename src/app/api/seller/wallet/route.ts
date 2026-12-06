import { api, body } from "@/lib/api";
import { prisma, logActivity } from "@/lib/db";
import { WALLET_RE, enableSplitsForSeller, matrizWallet } from "@/lib/affiliates";

// O próprio vendedor cadastra o Wallet ID do Asaas: atualiza o cadastro dele (visível para o Super Admin)
// e ativa o split nas próximas cobranças dos clientes que ele já indicou
export const POST = api(async (req, _ctx, app) => {
  if (app.role !== "vendedor" || !app.sellerId) throw new Error("Apenas o vendedor pode cadastrar a própria carteira.");
  const b = await body<{ walletId?: string }>(req);
  const walletId = String(b.walletId ?? "").trim();
  if (!WALLET_RE.test(walletId)) throw new Error("Wallet ID inválido. Copie o código completo em Asaas → Configurações → Integrações (formato 0000xxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).");
  const own = await matrizWallet().catch(() => "");
  if (own && own.toLowerCase() === walletId.toLowerCase()) throw new Error("Este Wallet ID é da conta da empresa, não da sua. Use o da sua conta Asaas.");
  const seller = await prisma.seller.update({ where: { id: app.sellerId }, data: { walletId, walletAt: new Date() } });
  await logActivity("equipe", `💳 ${seller.name} cadastrou o Wallet ID do Asaas – split automático ativado`);
  const updated = await enableSplitsForSeller(seller.id).catch(() => 0);
  return { ok: true, walletId, splitsUpdated: updated };
});

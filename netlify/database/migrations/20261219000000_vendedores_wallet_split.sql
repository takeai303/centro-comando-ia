-- Vendedores/afiliados: Wallet ID do Asaas (split automático), indicação nos cadastros e comissão pendente
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "walletId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "walletAt" TIMESTAMP(3);
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "referredBy" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "referralCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "referralSplit" TEXT NOT NULL DEFAULT ''; -- active | pending
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "commissionStatus" TEXT NOT NULL DEFAULT ''; -- split | pending_wallet | paid_manual

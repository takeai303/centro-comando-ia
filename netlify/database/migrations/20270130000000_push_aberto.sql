-- Aparelho com o painel aberto agora: não recebe a notificação do sistema (só o aviso verde dentro do painel)
ALTER TABLE "PushSubscription" ADD COLUMN IF NOT EXISTS "activeAt" TIMESTAMP(3);

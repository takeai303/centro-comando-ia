-- Atendimento ao vivo no escritório: guarda o nome de quem do time respondeu (só adiciona coluna).
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "senderName" TEXT NOT NULL DEFAULT '';

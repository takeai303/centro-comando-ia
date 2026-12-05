-- Escritório Virtual: posição do avatar no mapa (andar pelo escritório)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "posX" DOUBLE PRECISION;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "posY" DOUBLE PRECISION;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "movedAt" TIMESTAMP(3);

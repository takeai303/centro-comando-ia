-- Post de imagem no Instagram (criativos da Social Media): só adiciona coluna.
ALTER TABLE "IgPost" ADD COLUMN IF NOT EXISTS "mediaType" TEXT NOT NULL DEFAULT 'REELS';

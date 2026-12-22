-- Cargo e foto do perfil do usuário (aparecem no menu e no Escritório Virtual). Idempotente.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT '';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "photoUrl" TEXT NOT NULL DEFAULT '';
-- Diego (22/12): no lugar de "Administrador", Diego Rodrigues · CEO com a foto dele
UPDATE "User" SET name = 'Diego Rodrigues', title = 'CEO', "photoUrl" = '/brand/diego-rodrigues.jpg'
WHERE lower(email) = 'drempreendimentos1@outlook.com.br' AND (title = '' OR "photoUrl" = '');

-- Mentoria Black Arkan: fica só o que o Diego definiu (Online e Lancha). Sai o plano de 3 meses do painel (Máquina de Vendas).
-- O produto é só desativado (não apagado) e deixa de ser o downsell do Online.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Product" SET "downsellProductId" = '' WHERE "id" = 'prod_ba_online' AND "downsellProductId" = 'prod_maquina_vendas';
  UPDATE "Product" SET "active" = false WHERE "id" = 'prod_maquina_vendas';
END $$;

-- Black Arkan Lancha: o painel Scala AI incluso é de 12 meses (não 3). Só ajusta os textos dos produtos criados pelo funil.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Product" SET "description" = replace("description", '3 meses do painel Scala AI', '12 meses do painel Scala AI')
   WHERE "id" IN ('prod_ba_lancha', 'prod_ba_upgrade_lancha') AND "description" LIKE '%3 meses do painel Scala AI%';
END $$;

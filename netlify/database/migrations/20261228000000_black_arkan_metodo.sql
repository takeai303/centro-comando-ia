-- Black Arkan: não revelar o nome da técnica. "SPIN Selling" vira "o Método Black Arkan" nas descrições e sai das palavras-chave.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  UPDATE "Product" SET
    "description" = replace(replace("description", 'você aprende SPIN Selling, técnica de vendas,', 'você aprende o Método Black Arkan: técnica de vendas,'), 'Você leva SPIN Selling, técnica de vendas,', 'Você leva o Método Black Arkan: técnica de vendas,'),
    "keywords" = replace("keywords", 'spin selling, ', 'método black arkan, ')
  WHERE "id" IN ('prod_ba_online', 'prod_ba_lancha');
END $$;

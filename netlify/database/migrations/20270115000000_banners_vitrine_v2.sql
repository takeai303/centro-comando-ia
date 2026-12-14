-- Banners novos da Vitrine: Link na Bio com R$ 27,00 e Black Arkan com letras grossas e legíveis no celular.
DO $$
BEGIN
  PERFORM set_config('app.bypass_rls', 'on', true);
  IF to_regclass('"Product"') IS NOT NULL THEN
    UPDATE "Product" SET "imageUrl" = '/vitrine/link-na-bio-27.jpg' WHERE "imageUrl" = '/vitrine/link-na-bio.jpg';
    UPDATE "Product" SET "imageUrl" = '/vitrine/black-arkan-lancha-v2.jpg' WHERE "imageUrl" = '/vitrine/black-arkan-lancha.jpg';
    UPDATE "Product" SET "imageUrl" = '/vitrine/black-arkan-online-v2.jpg' WHERE "imageUrl" = '/vitrine/black-arkan-online.jpg';
    UPDATE "Product" SET "imageUrl" = '/vitrine/black-arkan-upgrade-v2.jpg' WHERE "imageUrl" = '/vitrine/black-arkan-upgrade.jpg';
  END IF;
END $$;

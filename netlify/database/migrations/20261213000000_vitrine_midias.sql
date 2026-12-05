-- Vitrine: fotos e vídeos dos produtos enviados do computador (guardados em partes para caber no limite das funções)
CREATE TABLE IF NOT EXISTS "ProductMedia" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "productId" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'image',
  "mime" TEXT NOT NULL DEFAULT 'image/jpeg',
  "name" TEXT NOT NULL DEFAULT '',
  "size" INTEGER NOT NULL DEFAULT 0,
  "chunks" INTEGER NOT NULL DEFAULT 0,
  "ready" BOOLEAN NOT NULL DEFAULT false,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ProductMedia_product_idx" ON "ProductMedia" ("organizationId", "productId");
CREATE TABLE IF NOT EXISTS "MediaChunk" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "mediaId" TEXT NOT NULL,
  "idx" INTEGER NOT NULL,
  "data" TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "MediaChunk_media_idx_key" ON "MediaChunk" ("mediaId", "idx");
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "keywords" TEXT NOT NULL DEFAULT '';
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['ProductMedia','MediaChunk'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')
        WITH CHECK ("organizationId" = current_setting('app.org_id', true) OR current_setting('app.bypass_rls', true) = 'on')$p$, t);
  END LOOP;
END $$;

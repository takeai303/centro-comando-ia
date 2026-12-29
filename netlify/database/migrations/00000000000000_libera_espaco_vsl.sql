-- Roda antes de todas (nome começa com zeros): libera espaço do banco apagando as versões antigas da VSL.
-- Mantém só o vídeo que está no ar (VSL_VIDEO_URL / VSL_NOVA_MEDIA), a narração atual (v8) e o som da caixa.
-- Autorizado pelo Diego em 29/12/2026. Seguro para rodar a cada início: nunca toca no vídeo em uso.
DELETE FROM "MediaChunk" WHERE "mediaId" IN (
  SELECT id FROM "ProductMedia"
  WHERE ("productId" LIKE 'vsl:%' OR ("productId" LIKE 'vsl-audio:%' AND "productId" <> 'vsl-audio:v8'))
    AND id NOT IN (SELECT replace(value, '/api/public/media/', '') FROM "Setting" WHERE key IN ('VSL_VIDEO_URL', 'VSL_NOVA_MEDIA'))
);

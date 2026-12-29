DELETE FROM "ProductMedia"
WHERE ("productId" LIKE 'vsl:%' OR ("productId" LIKE 'vsl-audio:%' AND "productId" <> 'vsl-audio:v8'))
  AND id NOT IN (SELECT replace(value, '/api/public/media/', '') FROM "Setting" WHERE key IN ('VSL_VIDEO_URL', 'VSL_NOVA_MEDIA'));

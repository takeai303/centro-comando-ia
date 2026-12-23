-- Diego (23/12 00:52): a voz das respostas em áudio é sempre a do ElevenLabs. Roda UMA vez (marcador).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Setting" WHERE "organizationId" = 'org_matriz' AND key = 'MIG_VOZ_ELEVEN_2312') THEN
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'AUDIO_PROVIDER', 'elevenlabs', false, now())
      ON CONFLICT ("organizationId", key) DO UPDATE SET value = 'elevenlabs', "updatedAt" = now();
    INSERT INTO "Setting" ("organizationId", key, value, secret, "updatedAt") VALUES ('org_matriz', 'MIG_VOZ_ELEVEN_2312', '1', false, now());
  END IF;
END $$;

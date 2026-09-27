
DO $$ BEGIN
  CREATE TYPE "public"."TipoNotificacion" AS ENUM (
    'REACCION_PUBLICACION',
    'COMENTARIO_PUBLICACION',
    'RESPUESTA_COMENTARIO',
    'SOLICITUD_SEGUIMIENTO',
    'SOLICITUD_SEGUIMIENTO_ACEPTADA',
    'COMPARTO_PUBLICACION',
    'GENERAL'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "public"."Notificacion" ADD COLUMN IF NOT EXISTS "tipo_new" "public"."TipoNotificacion";
UPDATE "public"."Notificacion" SET "tipo_new" = 'GENERAL' WHERE "tipo_new" IS NULL;
ALTER TABLE "public"."Notificacion" ALTER COLUMN "tipo_new" SET DEFAULT 'GENERAL';
ALTER TABLE "public"."Notificacion" ALTER COLUMN "tipo_new" SET NOT NULL;

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Notificacion' AND column_name = 'tipo'
  ) THEN
    ALTER TABLE "public"."Notificacion" DROP COLUMN "tipo";
  END IF;
END $$;

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Notificacion' AND column_name = 'tipo_new'
      AND data_type = 'USER-DEFINED'
  ) THEN
    ALTER TABLE "public"."Notificacion" RENAME COLUMN "tipo_new" TO "tipo";
  END IF;
END $$;

ALTER TABLE "public"."Notificacion" ADD COLUMN IF NOT EXISTS "datos" JSONB;
ALTER TABLE "public"."Notificacion" ADD COLUMN IF NOT EXISTS "actorPerfilId" INTEGER;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Notificacion_actorPerfilId_fkey'
  ) THEN
    ALTER TABLE "public"."Notificacion"
      ADD CONSTRAINT "Notificacion_actorPerfilId_fkey"
      FOREIGN KEY ("actorPerfilId") REFERENCES "public"."PerfilComunidad"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DROP INDEX IF EXISTS "public"."Notificacion_usuarioId_leidaAt_idx";
CREATE INDEX IF NOT EXISTS "Notificacion_usuarioId_leidaAt_createdAt_idx"
  ON "public"."Notificacion" ("usuarioId", "leidaAt", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Notificacion_usuarioId_tipo_createdAt_idx"
  ON "public"."Notificacion" ("usuarioId", "tipo", "createdAt" DESC);


DO $$ BEGIN
  CREATE TYPE "public"."PlataformaCompartido" AS ENUM ('LINK_COPIADO', 'WHATSAPP', 'FACEBOOK', 'X', 'EMAIL', 'NATIVE_SHARE', 'OTRO');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "public"."CompartidoPublicacion" (
    "id" SERIAL NOT NULL,
    "publicacionId" INTEGER NOT NULL,
    "actorPerfilId" INTEGER NOT NULL,
    "plataforma" "public"."PlataformaCompartido" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompartidoPublicacion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CompartidoPublicacion_publicacionId_createdAt_idx"
  ON "public"."CompartidoPublicacion" ("publicacionId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "CompartidoPublicacion_actorPerfilId_createdAt_idx"
  ON "public"."CompartidoPublicacion" ("actorPerfilId", "createdAt" DESC);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'CompartidoPublicacion_publicacionId_fkey'
  ) THEN
    ALTER TABLE "public"."CompartidoPublicacion"
      ADD CONSTRAINT "CompartidoPublicacion_publicacionId_fkey"
      FOREIGN KEY ("publicacionId") REFERENCES "public"."Publicacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'CompartidoPublicacion_actorPerfilId_fkey'
  ) THEN
    ALTER TABLE "public"."CompartidoPublicacion"
      ADD CONSTRAINT "CompartidoPublicacion_actorPerfilId_fkey"
      FOREIGN KEY ("actorPerfilId") REFERENCES "public"."PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

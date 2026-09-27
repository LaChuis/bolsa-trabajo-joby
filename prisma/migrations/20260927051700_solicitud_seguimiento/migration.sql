
DO $$ BEGIN
  CREATE TYPE "public"."EstatusSolicitudSeguimiento" AS ENUM ('PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'CANCELADA');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "public"."SolicitudSeguimiento" (
    "id" SERIAL NOT NULL,
    "solicitantePerfilId" INTEGER NOT NULL,
    "receptorPerfilId" INTEGER NOT NULL,
    "estatus" "public"."EstatusSolicitudSeguimiento" NOT NULL DEFAULT 'PENDIENTE',
    "mensaje" VARCHAR(200),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondidaAt" TIMESTAMP(3),

    CONSTRAINT "SolicitudSeguimiento_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SolicitudSeguimiento_solicitantePerfilId_receptorPerfilId_key"
  ON "public"."SolicitudSeguimiento" ("solicitantePerfilId", "receptorPerfilId");

CREATE INDEX IF NOT EXISTS "SolicitudSeguimiento_receptorPerfilId_estatus_idx"
  ON "public"."SolicitudSeguimiento" ("receptorPerfilId", "estatus");

CREATE INDEX IF NOT EXISTS "SolicitudSeguimiento_solicitantePerfilId_estatus_idx"
  ON "public"."SolicitudSeguimiento" ("solicitantePerfilId", "estatus");

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SolicitudSeguimiento_solicitantePerfilId_fkey'
  ) THEN
    ALTER TABLE "public"."SolicitudSeguimiento"
      ADD CONSTRAINT "SolicitudSeguimiento_solicitantePerfilId_fkey"
      FOREIGN KEY ("solicitantePerfilId") REFERENCES "public"."PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SolicitudSeguimiento_receptorPerfilId_fkey'
  ) THEN
    ALTER TABLE "public"."SolicitudSeguimiento"
      ADD CONSTRAINT "SolicitudSeguimiento_receptorPerfilId_fkey"
      FOREIGN KEY ("receptorPerfilId") REFERENCES "public"."PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

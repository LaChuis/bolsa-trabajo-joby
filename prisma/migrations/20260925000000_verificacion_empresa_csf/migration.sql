CREATE TYPE "ResultadoRevisionConstanciaEmpresa" AS ENUM (
    'PENDIENTE',
    'VALIDADA',
    'CORRECCION_REQUERIDA'
);

ALTER TABLE "Empresa"
    ADD COLUMN "contactoAutorizado" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "contactoAutorizadoAt" TIMESTAMP(3);

CREATE TABLE "DocumentoVerificacionEmpresa" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "archivoBase64" TEXT,
    "archivoSubidoAt" TIMESTAMP(3),
    "resultado" "ResultadoRevisionConstanciaEmpresa" NOT NULL DEFAULT 'PENDIENTE',
    "revisadaAt" TIMESTAMP(3),
    "revisadaPorId" INTEGER,

    CONSTRAINT "DocumentoVerificacionEmpresa_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DocumentoVerificacionEmpresa_empresaId_key"
    ON "DocumentoVerificacionEmpresa"("empresaId");

ALTER TABLE "DocumentoVerificacionEmpresa"
    ADD CONSTRAINT "DocumentoVerificacionEmpresa_empresaId_fkey"
    FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DocumentoVerificacionEmpresa"
    ADD CONSTRAINT "DocumentoVerificacionEmpresa_revisadaPorId_fkey"
    FOREIGN KEY ("revisadaPorId") REFERENCES "Admin"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

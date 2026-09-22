-- =============================================================================
-- MIGRACIÓN REVISABLE: FASE 1 - COMUNIDAD PROFESIONAL Y MODERACIÓN OPERATIVA
-- Proyecto: Joby (Bolsa de Trabajo UT Chetumal)
-- Fecha: 22 de septiembre de 2026
-- Nota: Esta migración es aditiva; no altera ni elimina datos existentes del núcleo.
-- =============================================================================

-- 1. Crear ENUMs
CREATE TYPE "AudienciaPublicacion" AS ENUM ('COMUNIDAD_JOBY', 'PUBLICA');
CREATE TYPE "TipoDestinoReporte" AS ENUM ('PUBLICACION', 'PERFIL_ESTUDIANTE', 'PERFIL_EMPRESA');
CREATE TYPE "TipoReporte" AS ENUM ('SPAM', 'ACOSO', 'SUPLANTACION', 'FRAUDE_O_COBRO', 'CONTENIDO_INAPROPIADO', 'EXPOSICION_DATOS', 'OTRO');
CREATE TYPE "EstatusReporte" AS ENUM ('PENDIENTE', 'EN_REVISION', 'RESUELTO_SANCIONADO', 'DESCARTADO');
CREATE TYPE "AccionModeracion" AS ENUM ('DESCARTE', 'ADVERTENCIA', 'OCULTAR_CONTENIDO', 'RESTRINGIR_PUBLICACIONES', 'SUSPENDER_PERFIL');

-- 2. Tabla: PerfilComunidad
CREATE TABLE "PerfilComunidad" (
    "id" SERIAL NOT NULL,
    "estudianteId" INTEGER,
    "empresaId" INTEGER,
    "presenciaSocialActiva" BOOLEAN NOT NULL DEFAULT false,
    "permitirPropuestas" BOOLEAN NOT NULL DEFAULT false,
    "mostrarEnInternet" BOOLEAN NOT NULL DEFAULT false,
    "biografiaCorta" VARCHAR(280),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerfilComunidad_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PerfilComunidad_estudianteId_key" ON "PerfilComunidad"("estudianteId");
CREATE UNIQUE INDEX "PerfilComunidad_empresaId_key" ON "PerfilComunidad"("empresaId");
CREATE INDEX "PerfilComunidad_presenciaSocialActiva_mostrarEnInternet_idx" ON "PerfilComunidad"("presenciaSocialActiva", "mostrarEnInternet");

-- 3. Tabla: Seguimiento
CREATE TABLE "Seguimiento" (
    "id" SERIAL NOT NULL,
    "seguidorPerfilId" INTEGER NOT NULL,
    "seguidoPerfilId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Seguimiento_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Seguimiento_seguidorPerfilId_seguidoPerfilId_key" ON "Seguimiento"("seguidorPerfilId", "seguidoPerfilId");
CREATE INDEX "Seguimiento_seguidoPerfilId_createdAt_idx" ON "Seguimiento"("seguidoPerfilId", "createdAt");
CREATE INDEX "Seguimiento_seguidorPerfilId_createdAt_idx" ON "Seguimiento"("seguidorPerfilId", "createdAt");

-- 4. Tabla: Bloqueo
CREATE TABLE "Bloqueo" (
    "id" SERIAL NOT NULL,
    "bloqueadorPerfilId" INTEGER NOT NULL,
    "bloqueadoPerfilId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bloqueo_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Bloqueo_bloqueadorPerfilId_bloqueadoPerfilId_key" ON "Bloqueo"("bloqueadorPerfilId", "bloqueadoPerfilId");
CREATE INDEX "Bloqueo_bloqueadorPerfilId_idx" ON "Bloqueo"("bloqueadorPerfilId");
CREATE INDEX "Bloqueo_bloqueadoPerfilId_idx" ON "Bloqueo"("bloqueadoPerfilId");

-- 5. Tabla: Publicacion
CREATE TABLE "Publicacion" (
    "id" SERIAL NOT NULL,
    "autorPerfilId" INTEGER NOT NULL,
    "creadoPorUsuarioId" INTEGER NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "contenido" TEXT NOT NULL,
    "audiencia" "AudienciaPublicacion" NOT NULL DEFAULT 'COMUNIDAD_JOBY',
    "vacanteId" INTEGER,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "ocultaPorModeracion" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "retiradaAt" TIMESTAMP(3),
    "motivoRetirada" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Publicacion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Publicacion_activa_ocultaPorModeracion_createdAt_idx" ON "Publicacion"("activa", "ocultaPorModeracion", "createdAt");
CREATE INDEX "Publicacion_autorPerfilId_createdAt_idx" ON "Publicacion"("autorPerfilId", "createdAt");
CREATE INDEX "Publicacion_empresaId_createdAt_idx" ON "Publicacion"("empresaId", "createdAt");

-- 6. Tabla: ReaccionPublicacion
CREATE TABLE "ReaccionPublicacion" (
    "id" SERIAL NOT NULL,
    "publicacionId" INTEGER NOT NULL,
    "perfilId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReaccionPublicacion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReaccionPublicacion_publicacionId_perfilId_key" ON "ReaccionPublicacion"("publicacionId", "perfilId");

-- 7. Tabla: Reporte
CREATE TABLE "Reporte" (
    "id" SERIAL NOT NULL,
    "tipoDestino" "TipoDestinoReporte" NOT NULL,
    "publicacionId" INTEGER,
    "perfilReportadoId" INTEGER,
    "denunciantePerfilId" INTEGER NOT NULL,
    "denuncianteUsuarioId" INTEGER NOT NULL,
    "tipo" "TipoReporte" NOT NULL,
    "motivoExplicacion" TEXT,
    "claveDeduplicacion" TEXT NOT NULL,
    "estatus" "EstatusReporte" NOT NULL DEFAULT 'PENDIENTE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reporte_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Reporte_claveDeduplicacion_key" ON "Reporte"("claveDeduplicacion");
CREATE INDEX "Reporte_estatus_createdAt_idx" ON "Reporte"("estatus", "createdAt");
CREATE INDEX "Reporte_tipoDestino_estatus_idx" ON "Reporte"("tipoDestino", "estatus");

-- 8. Tabla: ReporteEvidencia
CREATE TABLE "ReporteEvidencia" (
    "id" SERIAL NOT NULL,
    "reporteId" INTEGER NOT NULL,
    "contenidoTexto" TEXT NOT NULL,
    "metadatosSnapshot" JSONB NOT NULL,
    "capturadoEnServidorAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReporteEvidencia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReporteEvidencia_reporteId_key" ON "ReporteEvidencia"("reporteId");

-- 9. Tabla: ReporteEvento
CREATE TABLE "ReporteEvento" (
    "id" SERIAL NOT NULL,
    "reporteId" INTEGER NOT NULL,
    "adminId" INTEGER NOT NULL,
    "accion" "AccionModeracion" NOT NULL,
    "estadoAnterior" "EstatusReporte" NOT NULL,
    "estadoNuevo" "EstatusReporte" NOT NULL,
    "motivoResolucion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReporteEvento_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ReporteEvento_reporteId_createdAt_idx" ON "ReporteEvento"("reporteId", "createdAt");

-- =============================================================================
-- LLAVES FORÁNEAS CON POLÍTICAS DE INTEGRIDAD SELECCIONADAS
-- =============================================================================

ALTER TABLE "PerfilComunidad" ADD CONSTRAINT "PerfilComunidad_estudianteId_fkey" FOREIGN KEY ("estudianteId") REFERENCES "Estudiante"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PerfilComunidad" ADD CONSTRAINT "PerfilComunidad_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Seguimiento" ADD CONSTRAINT "Seguimiento_seguidorPerfilId_fkey" FOREIGN KEY ("seguidorPerfilId") REFERENCES "PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Seguimiento" ADD CONSTRAINT "Seguimiento_seguidoPerfilId_fkey" FOREIGN KEY ("seguidoPerfilId") REFERENCES "PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Bloqueo" ADD CONSTRAINT "Bloqueo_bloqueadorPerfilId_fkey" FOREIGN KEY ("bloqueadorPerfilId") REFERENCES "PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Bloqueo" ADD CONSTRAINT "Bloqueo_bloqueadoPerfilId_fkey" FOREIGN KEY ("bloqueadoPerfilId") REFERENCES "PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Publicacion" ADD CONSTRAINT "Publicacion_autorPerfilId_fkey" FOREIGN KEY ("autorPerfilId") REFERENCES "PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Publicacion" ADD CONSTRAINT "Publicacion_creadoPorUsuarioId_fkey" FOREIGN KEY ("creadoPorUsuarioId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Publicacion" ADD CONSTRAINT "Publicacion_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Publicacion" ADD CONSTRAINT "Publicacion_vacanteId_fkey" FOREIGN KEY ("vacanteId") REFERENCES "Vacante"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ReaccionPublicacion" ADD CONSTRAINT "ReaccionPublicacion_publicacionId_fkey" FOREIGN KEY ("publicacionId") REFERENCES "Publicacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReaccionPublicacion" ADD CONSTRAINT "ReaccionPublicacion_perfilId_fkey" FOREIGN KEY ("perfilId") REFERENCES "PerfilComunidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Reporte" ADD CONSTRAINT "Reporte_publicacionId_fkey" FOREIGN KEY ("publicacionId") REFERENCES "Publicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Reporte" ADD CONSTRAINT "Reporte_perfilReportadoId_fkey" FOREIGN KEY ("perfilReportadoId") REFERENCES "PerfilComunidad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Reporte" ADD CONSTRAINT "Reporte_denunciantePerfilId_fkey" FOREIGN KEY ("denunciantePerfilId") REFERENCES "PerfilComunidad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Reporte" ADD CONSTRAINT "Reporte_denuncianteUsuarioId_fkey" FOREIGN KEY ("denuncianteUsuarioId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ReporteEvidencia" ADD CONSTRAINT "ReporteEvidencia_reporteId_fkey" FOREIGN KEY ("reporteId") REFERENCES "Reporte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ReporteEvento" ADD CONSTRAINT "ReporteEvento_reporteId_fkey" FOREIGN KEY ("reporteId") REFERENCES "Reporte"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReporteEvento" ADD CONSTRAINT "ReporteEvento_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- =============================================================================
-- RESTRICCIONES CHECK DE POSTGRESQL (INTEGRIDAD Y EXCLUSIVIDAD)
-- =============================================================================

-- 1. Exclusividad de titularidad en PerfilComunidad (Exactamente un propietario)
ALTER TABLE "PerfilComunidad"
ADD CONSTRAINT "chk_perfil_comunidad_owner_exclusivo"
CHECK (
  ("estudianteId" IS NOT NULL AND "empresaId" IS NULL) OR
  ("estudianteId" IS NULL AND "empresaId" IS NOT NULL)
);

-- 2. Prohibición de auto-seguimiento
ALTER TABLE "Seguimiento"
ADD CONSTRAINT "chk_seguimiento_no_auto"
CHECK ("seguidorPerfilId" <> "seguidoPerfilId");

-- 3. Prohibición de auto-bloqueo
ALTER TABLE "Bloqueo"
ADD CONSTRAINT "chk_bloqueo_no_auto"
CHECK ("bloqueadorPerfilId" <> "bloqueadoPerfilId");

-- 4. Exclusividad de destino en Reporte (Exactamente una entidad reportada)
ALTER TABLE "Reporte"
ADD CONSTRAINT "chk_reporte_destino_valido"
CHECK (
  ("tipoDestino" = 'PUBLICACION' AND "publicacionId" IS NOT NULL AND "perfilReportadoId" IS NULL) OR
  ("tipoDestino" IN ('PERFIL_ESTUDIANTE', 'PERFIL_EMPRESA') AND "perfilReportadoId" IS NOT NULL AND "publicacionId" IS NULL)
);

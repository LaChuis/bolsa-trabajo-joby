-- KAN-36 · RN-EMP-04, RN-ADM-03 (DEC-047, DEC-063): se guarda que la empresa ya fue aprobada y el estado desde
-- el que se la suspendió. HZ-51: estado y municipio dejan de tener valor por defecto. Todo en una transacción.
BEGIN;

ALTER TABLE "Empresa" ADD COLUMN     "estatusAntesDeSuspension" "EstatusEmpresa",
ADD COLUMN     "primeraAprobacionAt" TIMESTAMP(3),
ALTER COLUMN "estado" DROP DEFAULT,
ALTER COLUMN "municipio" DROP DEFAULT;

-- Las aprobadas y las suspendidas ya fueron aprobadas (antes solo se suspendía desde APROBADA).
UPDATE "Empresa" SET "primeraAprobacionAt" = "updatedAt"
WHERE "estatus_verificacion" IN ('APROBADA', 'SUSPENDIDA') AND "primeraAprobacionAt" IS NULL;

-- Las que la escuela regresó a correcciones estando aprobadas recibieron este mensaje.
UPDATE "Empresa" e SET "primeraAprobacionAt" = h."primero"
FROM (
    SELECT "empresaId", MIN("createdAt") AS "primero" FROM "HistorialComunicacion"
    WHERE "asunto" = 'Acción Requerida: Cambios en tu cuenta aprobada' GROUP BY "empresaId"
) h
WHERE e."id" = h."empresaId" AND e."primeraAprobacionAt" IS NULL;

UPDATE "Empresa" SET "estatusAntesDeSuspension" = 'APROBADA'
WHERE "estatus_verificacion" = 'SUSPENDIDA' AND "estatusAntesDeSuspension" IS NULL;

COMMIT;

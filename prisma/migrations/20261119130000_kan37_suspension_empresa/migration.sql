-- KAN-37 · RN-EMP-09, RN-ADM-04 (DEC-026): se guarda desde cuándo está suspendida una empresa; a los 30 días de
-- Chetumal la tarea diaria cierra sus postulaciones en proceso. Todo en una transacción.
BEGIN;

ALTER TABLE "Empresa" ADD COLUMN     "suspendidaAt" TIMESTAMP(3);

-- Las que ya están suspendidas cuentan sus 30 días desde hoy: sus candidatos todavía no habían visto el aviso.
UPDATE "Empresa" SET "suspendidaAt" = NOW() WHERE "estatus_verificacion" = 'SUSPENDIDA';

COMMIT;

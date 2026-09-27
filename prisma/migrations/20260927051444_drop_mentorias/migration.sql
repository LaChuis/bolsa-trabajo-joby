
DROP TABLE IF EXISTS "public"."SolicitudMentoria" CASCADE;
DROP TABLE IF EXISTS "public"."PerfilMentor" CASCADE;
DROP TYPE IF EXISTS "public"."EstatusSolicitudMentoria";
DROP TYPE IF EXISTS "public"."EstatusMentoria";
ALTER TABLE "public"."Conversacion" DROP COLUMN IF EXISTS "solicitudMentoriaId";
DROP INDEX IF EXISTS "public"."Conversacion_solicitudMentoriaId_key";

DELETE FROM pg_enum
WHERE enumlabel = 'MENTORIA'
  AND enumtypid = (
    SELECT oid FROM pg_type WHERE typname = 'TipoContextoConversacion'
  );


DROP INDEX IF EXISTS "public"."Publicacion_activa_ocultaPorModeracion_createdAt_idx";
DROP INDEX IF EXISTS "public"."Publicacion_autorPerfilId_createdAt_idx";

CREATE INDEX IF NOT EXISTS "Publicacion_muro_publico_idx"
  ON "public"."Publicacion" ("activa", "ocultaPorModeracion", "audiencia", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "Publicacion_perfil_autor_idx"
  ON "public"."Publicacion" ("autorPerfilId", "audiencia", "createdAt" DESC);

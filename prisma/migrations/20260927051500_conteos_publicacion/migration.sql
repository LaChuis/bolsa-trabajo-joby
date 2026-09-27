
ALTER TABLE "public"."Publicacion" ADD COLUMN IF NOT EXISTS "conteoReacciones" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "public"."Publicacion" ADD COLUMN IF NOT EXISTS "conteoComentarios" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "public"."Publicacion" ADD COLUMN IF NOT EXISTS "conteoCompartidos" INTEGER NOT NULL DEFAULT 0;

UPDATE "public"."Publicacion" p
SET "conteoReacciones" = COALESCE((
  SELECT COUNT(*) FROM "public"."ReaccionPublicacion" r WHERE r."publicacionId" = p."id"
), 0);

UPDATE "public"."Publicacion" p
SET "conteoComentarios" = COALESCE((
  SELECT COUNT(*) FROM "public"."ComentarioPublicacion" c
  WHERE c."publicacionId" = p."id" AND c."activo" = true AND c."ocultoPorModeracion" = false
), 0);

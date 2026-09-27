
ALTER TABLE "public"."ComentarioPublicacion" ADD COLUMN IF NOT EXISTS "parentId" INTEGER;
ALTER TABLE "public"."ComentarioPublicacion" ADD COLUMN IF NOT EXISTS "raizId" INTEGER;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ComentarioPublicacion_parentId_fkey'
  ) THEN
    ALTER TABLE "public"."ComentarioPublicacion"
      ADD CONSTRAINT "ComentarioPublicacion_parentId_fkey"
      FOREIGN KEY ("parentId") REFERENCES "public"."ComentarioPublicacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "ComentarioPublicacion_publicacionId_parentId_createdAt_idx"
  ON "public"."ComentarioPublicacion" ("publicacionId", "parentId", "createdAt" ASC);

CREATE INDEX IF NOT EXISTS "ComentarioPublicacion_raizId_createdAt_idx"
  ON "public"."ComentarioPublicacion" ("raizId", "createdAt" ASC);

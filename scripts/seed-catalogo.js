const { PrismaClient } = require('../node_modules/@prisma/client');
const prisma = new PrismaClient();

const FRASES = [
  // POSITIVA
  { texto: "Excelente mentoría y acompañamiento", polaridad: "POSITIVA" },
  { texto: "Ambiente laboral respetuoso y colaborativo", polaridad: "POSITIVA" },
  { texto: "Proyectos reales de alto impacto profesional", polaridad: "POSITIVA" },
  { texto: "Cumplimiento puntual de apoyos y horarios", polaridad: "POSITIVA" },
  { texto: "Gran oportunidad de aprendizaje y crecimiento", polaridad: "POSITIVA" },
  { texto: "Recomiendo ampliamente realizar estadías aquí", polaridad: "POSITIVA" },
  { texto: "Herramientas y tecnologías modernas", polaridad: "POSITIVA" },
  { texto: "Cultura de retroalimentación constructiva", polaridad: "POSITIVA" },

  // NEUTRAL
  { texto: "Experiencia formativa estándar", polaridad: "NEUTRAL" },
  { texto: "Carga de trabajo moderada pero aceptable", polaridad: "NEUTRAL" },
  { texto: "Apoyo de tutoría básico pero presente", polaridad: "NEUTRAL" },
  { texto: "Procesos internos con áreas de oportunidad", polaridad: "NEUTRAL" },
  { texto: "Cumplimiento regular de acuerdos y horarios", polaridad: "NEUTRAL" },
  { texto: "Buena opción si buscas experiencia inicial", polaridad: "NEUTRAL" },

  // NEGATIVA
  { texto: "Falta de seguimiento y tutoría empresarial", polaridad: "NEGATIVA" },
  { texto: "Incumplimiento de apoyos u horarios acordados", polaridad: "NEGATIVA" },
  { texto: "Actividades alejadas del perfil profesional", polaridad: "NEGATIVA" },
  { texto: "Ambiente laboral con alta tensión o desorganización", polaridad: "NEGATIVA" },
  { texto: "Falta de herramientas o equipo de trabajo adecuado", polaridad: "NEGATIVA" },
  { texto: "Poca claridad en objetivos y responsabilidades", polaridad: "NEGATIVA" }
];

async function main() {
  console.log("Insertando catálogo de frases...");
  for (const f of FRASES) {
    const existe = await prisma.catalogoFrasesTestimonio.findFirst({
      where: { texto: f.texto }
    });
    if (!existe) {
      await prisma.catalogoFrasesTestimonio.create({
        data: {
          texto: f.texto,
          polaridad: f.polaridad,
          activo: true
        }
      });
    }
  }
  console.log("Catálogo de frases listo.");

  // Soft-delete testimonio duplicado más antiguo (id 5)
  console.log("Soft-deleting duplicado antiguo de testimonios...");
  const dup = await prisma.testimonioEmpresa.findUnique({ where: { id: 5 } });
  if (dup) {
    await prisma.testimonioEmpresa.update({
      where: { id: 5 },
      data: {
        archivadoEn: new Date(),
        publicado: false
      }
    });
    console.log("Testimonio 5 archivado con éxito (soft-delete).");
  }

  // Acondicionar testimonio activo (id 4) con tags iniciales del catálogo
  const activo = await prisma.testimonioEmpresa.findUnique({ where: { id: 4 } });
  if (activo) {
    const frasesPos = await prisma.catalogoFrasesTestimonio.findMany({
      where: { polaridad: "POSITIVA" },
      take: 2
    });
    await prisma.testimonioEmpresa.update({
      where: { id: 4 },
      data: {
        tagsSeleccionados: frasesPos.map(f => f.id),
        archivadoEn: null,
        publicado: true
      }
    });
    console.log("Testimonio 4 acondicionado con tags del catálogo.");
  }

  // Crear índice parcial único en PostgreSQL para que solo haya 1 testimonio activo por (empresaId, estudianteId)
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "TestimonioEmpresa_empresa_estudiante_active_idx" 
    ON "TestimonioEmpresa" ("empresaId", "estudianteId") 
    WHERE "archivadoEn" IS NULL;
  `);
  console.log("Índice parcial único creado exitosamente.");
}

main().catch(console.error).finally(() => prisma.$disconnect());

import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { estaEncendido, responderFuncionApagada } from '@/lib/interruptores';
import { estudianteParaIa } from '@/lib/ia/estudianteIa';
import { z } from 'zod';

// Guarda en el perfil lo que el estudiante confirmó de su CV analizado (RN-GEN-02, KAN-48). No llama a la IA, así que
// no gasta un uso. Reemplaza por sección (PM 2026-11-23) y una sección vacía conserva lo que había: nunca deja sin
// biografía ni habilidades, que hacen falta para postularse (DEC-039, HZ-77). Los datos llegan del navegador, así que
// se validan con límites de tamaño.

const texto = (max: number) => z.string().trim().max(max);
const lista = (maxElementos: number, maxCaracteres: number) =>
  z.array(z.string().trim().max(maxCaracteres)).max(maxElementos).default([])
    .transform((elementos) => elementos.filter((e) => e.length > 0));

const ExperienciaSchema = z.object({
  empresa: texto(200).min(1, "El nombre de la empresa es obligatorio"),
  puesto: texto(200).min(1, "El puesto es obligatorio"),
  logros: z.array(texto(1_000)).max(20).default([]),
  fechaInicio: texto(30).min(1, "La fecha de inicio es obligatoria"),
  fechaFin: texto(30).nullable().optional(),
});

const ImportarPerfilSchema = z.object({
  resumen: texto(2_000).default(""),
  habilidades: lista(50, 100),
  idiomas: lista(20, 100),
  experiencias: z.array(ExperienciaSchema).max(30).default([]),
  educacion: z.array(z.object({
    titulo: texto(200).min(1, "El título/curso es obligatorio"),
    institucion: texto(200).min(1, "La institución es obligatoria"),
    año: z.number().int().min(1950).max(2100).nullable().optional(),
  })).max(30).default([]),
});

/** Secciones que llegaron vacías y por eso se conservaron como estaban. */
export type SeccionConservada = 'biografia' | 'habilidades' | 'idiomas' | 'experiencias' | 'educacion';

// Función helper para parsear fechas de forma segura
function parseFechaSegura(fechaStr: string | null | undefined, esObligatoria = false): Date | null {
  if (!fechaStr) return esObligatoria ? new Date() : null;
  const fecha = new Date(fechaStr);
  if (isNaN(fecha.getTime())) {
    return esObligatoria ? new Date() : null;
  }
  return fecha;
}

export async function POST(request: Request) {
  if (!estaEncendido('cvIa')) return responderFuncionApagada();

  try {
    // 1. Solo estudiantes con su cuenta activa (HZ-77)
    const estudiante = await estudianteParaIa();
    if ('respuesta' in estudiante) return estudiante.respuesta;

    // 2. Obtener y validar el cuerpo de la petición
    const body = await request.json().catch(() => null);
    const result = ImportarPerfilSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json({
        error: 'INVALID_DATA',
        message: 'Los datos proporcionados no son válidos.',
        details: result.error.format()
      }, { status: 400 });
    }

    const { resumen, habilidades, idiomas, experiencias, educacion } = result.data;
    const conservadas: SeccionConservada[] = [];
    if (!resumen) conservadas.push('biografia');
    if (habilidades.length === 0) conservadas.push('habilidades');
    if (idiomas.length === 0) conservadas.push('idiomas');
    if (experiencias.length === 0) conservadas.push('experiencias');
    if (educacion.length === 0) conservadas.push('educacion');

    // 3. Una sola transacción: o se guarda todo o nada
    await prisma.$transaction(async (tx) => {
      // A. Biografía, habilidades e idiomas: solo las secciones que trajeron algo
      await tx.estudiante.update({
        where: { id: estudiante.estudianteId },
        data: {
          ...(resumen ? { bio: resumen } : {}),
          ...(habilidades.length > 0 ? { habilidades } : {}),
          ...(idiomas.length > 0 ? { idiomas } : {}),
        }
      });

      if (experiencias.length > 0) {
        // B. Asegurar PerfilComunidad (requerido por el FK perfilId de ExperienciaEstudiante)
        const perfilComunidad = await tx.perfilComunidad.upsert({
          where: { estudianteId: estudiante.estudianteId },
          create: {
            estudianteId: estudiante.estudianteId,
            presenciaSocialActiva: false,
            permitirPropuestas: false,
            mostrarEnInternet: false,
          },
          update: {},
        });

        // C. Reemplazar SOLO las experiencias declaradas (sin postulacionId).
        // Nunca se borran las acreditadas ni las ligadas a una vacante.
        await tx.experienciaEstudiante.deleteMany({
          where: {
            estudianteId: estudiante.estudianteId,
            postulacionId: null,
            estatusConfirmacion: "DECLARADA",
          }
        });

        await tx.experienciaEstudiante.createMany({
          data: experiencias.map((exp) => {
            const logrosLimpios = exp.logros.filter(l => l.length > 0);
            const aportacionLogro = logrosLimpios[0] ?? null;
            const actividadesRestantes = logrosLimpios.slice(1)
              .map(l => `• ${l}`)
              .join("\n");
            const fechaFinParsed = exp.fechaFin ? parseFechaSegura(exp.fechaFin, false) : null;
            return {
              estudianteId: estudiante.estudianteId,
              perfilId: perfilComunidad.id,
              empresaId: null,
              empresaNombreExterno: exp.empresa || null,
              tipo: "EMPLEO_FORMAL" as const,
              puestoFuncion: exp.puesto,
              fechaInicio: parseFechaSegura(exp.fechaInicio, true) as Date,
              fechaFin: fechaFinParsed,
              esActual: !fechaFinParsed,
              aportacionLogro,
              actividades: actividadesRestantes.length > 0 ? actividadesRestantes : null,
              habilidades: [],
              version: 1,
              estatusConfirmacion: "DECLARADA" as const,
              compartidaEnMuro: false,
            };
          })
        });
      }

      // D. Reemplazar la educación, solo si trajo al menos un estudio
      if (educacion.length > 0) {
        await tx.educacionExtra.deleteMany({
          where: { estudianteId: estudiante.estudianteId }
        });
        await tx.educacionExtra.createMany({
          data: educacion.map((edu) => ({
            estudianteId: estudiante.estudianteId,
            titulo: edu.titulo,
            institucion: edu.institucion,
            año: edu.año ?? null
          }))
        });
      }
    });

    revalidatePath('/perfil');
    revalidatePath('/p/[id]', 'page');
    return NextResponse.json({
      success: true,
      message: 'Perfil actualizado con éxito con los datos del CV.',
      conservadas,
    });

  } catch (error: unknown) {
    console.error("Error al guardar perfil con IA:", error instanceof Error ? error.message : error);
    return NextResponse.json({
      error: 'DATABASE_ERROR',
      message: 'Ocurrió un error al guardar los datos en tu perfil profesional.'
    }, { status: 500 });
  }
}

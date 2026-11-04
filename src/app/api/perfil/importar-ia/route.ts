import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { estaEncendido, responderFuncionApagada } from '@/lib/interruptores';
import { z } from 'zod';

// Esquema de validación con Zod
const ExperienciaSchema = z.object({
  empresa: z.string().min(1, "El nombre de la empresa es obligatorio"),
  puesto: z.string().min(1, "El puesto es obligatorio"),
  logros: z.array(z.string()).default([]),
  fechaInicio: z.string().min(1, "La fecha de inicio es obligatoria"),
  fechaFin: z.string().nullable().optional()
});

const ImportarPerfilSchema = z.object({
  resumen: z.string().default(""),
  habilidades: z.array(z.string()).default([]),
  idiomas: z.array(z.string()).default([]),
  experiencias: z.array(ExperienciaSchema).default([]),
  educacion: z.array(z.object({
    titulo: z.string().min(1, "El título/curso es obligatorio"),
    institucion: z.string().min(1, "La institución es obligatoria"),
    año: z.number().nullable().optional()
  })).default([])
});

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
    // 1. Validar autenticación
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const userId = Number(session.userId);

    // 2. Límite gratis/premium de la IA - Desactivado temporalmente por petición del usuario.
    //    Es parte de las suscripciones, congeladas con su interruptor (RN-GEN-01, DEC-058): si se
    //    vuelve a activar, va dentro de este `if` para que solo corra con INTERRUPTOR_SUSCRIPCIONES
    //    encendido.
    if (estaEncendido('suscripciones')) {
      /*
      const subscription = await prisma.subscription.findUnique({
        where: { usuarioId: userId },
      });

      const isPremium = subscription && subscription.plan === "PREMIUM" && subscription.status === "ACTIVE";

      if (!isPremium) {
        const primerDiaMes = new Date();
        primerDiaMes.setDate(1);
        primerDiaMes.setHours(0, 0, 0, 0);

        const countLogs = await prisma.aIUsageLog.count({
          where: {
            usuarioId: userId,
            createdAt: { gte: primerDiaMes },
          },
        });

        const LIMITE_FREE = 3;

        if (countLogs >= LIMITE_FREE) {
          return NextResponse.json({
            error: 'PAYWALL_LIMIT',
            message: 'Has alcanzado el límite de 3 análisis de CV con IA gratuitos este mes. ¡Suscríbete a Premium para uso ilimitado!',
          }, { status: 402 });
        }
      }
      */
    }

    // 3. Obtener y validar el cuerpo de la petición
    const body = await request.json();
    const result = ImportarPerfilSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json({ 
        error: 'INVALID_DATA', 
        message: 'Los datos proporcionados no son válidos.',
        details: result.error.format()
      }, { status: 400 });
    }

    const { resumen, habilidades, idiomas, experiencias, educacion } = result.data;

    // 4. Obtener el registro de Estudiante del usuario
    const estudiante = await prisma.estudiante.findUnique({
      where: { usuarioId: userId }
    });

    if (!estudiante) {
      return NextResponse.json({ error: 'Perfil de estudiante no encontrado' }, { status: 404 });
    }

    // 5. Ejecutar operaciones en base de datos en una sola Transacción Atómica
    await prisma.$transaction(async (tx) => {
      // A. Actualizar resumen (bio), habilidades e idiomas en el estudiante
      await tx.estudiante.update({
        where: { id: estudiante.id },
        data: {
          bio: resumen,
          habilidades: habilidades,
          idiomas: idiomas
        }
      });

      // B. Asegurar PerfilComunidad (requerido por el FK perfilId de ExperienciaEstudiante)
      const perfilComunidad = await tx.perfilComunidad.upsert({
        where: { estudianteId: estudiante.id },
        create: {
          estudianteId: estudiante.id,
          presenciaSocialActiva: false,
          permitirPropuestas: false,
          mostrarEnInternet: false,
        },
        update: {},
      });

      // C. Eliminar SOLO experiencias externas declaradas (sin postulacionId)
      // Nunca borramos insignias confirmadas ni estadías vinculadas a vacantes.
      await tx.experienciaEstudiante.deleteMany({
        where: {
          estudianteId: estudiante.id,
          postulacionId: null,
          estatusConfirmacion: "DECLARADA",
        }
      });

      // D. Crear las nuevas experiencias en el modelo ExperienciaEstudiante
      if (experiencias.length > 0) {
        await tx.experienciaEstudiante.createMany({
          data: experiencias.map((exp) => {
            const logrosLimpios = (exp.logros || []).filter(l => l && l.trim().length > 0);
            const aportacionLogro = logrosLimpios[0] ?? null;
            const actividadesRestantes = logrosLimpios.slice(1)
              .map(l => `• ${l.trim()}`)
              .join("\n");
            const fechaFinParsed = exp.fechaFin ? parseFechaSegura(exp.fechaFin, false) : null;
            return {
              estudianteId: estudiante.id,
              perfilId: perfilComunidad.id,
              empresaId: null,
              empresaNombreExterno: exp.empresa?.trim() || null,
              tipo: "EMPLEO_FORMAL",
              puestoFuncion: exp.puesto,
              fechaInicio: parseFechaSegura(exp.fechaInicio, true) as Date,
              fechaFin: fechaFinParsed,
              esActual: !fechaFinParsed,
              aportacionLogro,
              actividades: actividadesRestantes.length > 0 ? actividadesRestantes : null,
              habilidades: [],
              version: 1,
              estatusConfirmacion: "DECLARADA",
              compartidaEnMuro: false,
            };
          })
        });
      }

      // B2. Eliminar educación previa del estudiante
      await tx.educacionExtra.deleteMany({
        where: { estudianteId: estudiante.id }
      });

      // C2. Crear la nueva educación
      if (educacion.length > 0) {
        await tx.educacionExtra.createMany({
          data: educacion.map((edu) => ({
            estudianteId: estudiante.id,
            titulo: edu.titulo,
            institucion: edu.institucion,
            año: edu.año || null
          }))
        });
      }

      // D. Registrar el log de uso de la IA (Solo si todo lo anterior tiene éxito)
      await tx.aIUsageLog.create({
        data: {
          usuarioId: userId,
          action: 'CV_PDF_PARSE',
          modelUsed: 'MiniMax-M3'
        }
      });
    });

    revalidatePath('/perfil');
    revalidatePath('/p/[id]', 'page');
    return NextResponse.json({ success: true, message: 'Perfil actualizado con éxito con los datos del CV.' });

  } catch (error: any) {
    console.error("Error al guardar perfil con IA:", error);
    return NextResponse.json({ 
      error: 'DATABASE_ERROR',
      message: 'Ocurrió un error al guardar los datos en tu perfil profesional.' 
    }, { status: 500 });
  }
}

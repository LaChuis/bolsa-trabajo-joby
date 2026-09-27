import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mail";
import { EstatusPostulacion } from "@prisma/client";

/**
 * Procesa un lote de eventos pendientes del Outbox con idempotencia y reintentos (Regla D12).
 */
export async function procesarOutboxEventos(limite = 20) {
    const ahora = new Date();

    // 1. Reclamar eventos pendientes cuyo plazo de espera (notBefore) ya venció
    const eventos = await prisma.outboxEvento.findMany({
        where: {
            estado: "PENDIENTE",
            notBefore: { lte: ahora },
            OR: [
                { bloqueadoHasta: null },
                { bloqueadoHasta: { lt: ahora } }
            ]
        },
        take: limite,
        orderBy: { notBefore: "asc" }
    });

    if (eventos.length === 0) {
        return { procesados: 0, omitidos: 0, errores: 0 };
    }

    const ids = eventos.map(e => e.id);
    const leaseTime = new Date(Date.now() + 2 * 60 * 1000); // 2 minutos de bloqueo

    await prisma.outboxEvento.updateMany({
        where: { id: { in: ids } },
        data: { bloqueadoHasta: leaseTime }
    });

    let procesados = 0;
    let omitidos = 0;
    let errores = 0;

    const baseUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "https://jobychetumal.online";

    for (const ev of eventos) {
        try {
            // Caso especial: POSTULACION_DISPONIBLE
            // Validar si la postulación sigue activa o fue cancelada dentro del periodo de gracia
            if (ev.tipo === "POSTULACION_DISPONIBLE" && ev.postulacionId) {
                const post = await prisma.postulacion.findUnique({
                    where: { id: ev.postulacionId },
                    include: {
                        vacante: {
                            include: {
                                empresa: {
                                    include: {
                                        usuario: true
                                    }
                                }
                            }
                        }
                    }
                });

                if (!post || post.estatus === EstatusPostulacion.CANCELADA) {
                    await prisma.outboxEvento.update({
                        where: { id: ev.id },
                        data: {
                            estado: "OMITIDO",
                            ultimoError: "La postulación fue cancelada por el alumno antes de finalizar la gracia.",
                            procesadoAt: new Date(),
                            bloqueadoHasta: null,
                        }
                    });
                    omitidos++;
                    continue;
                }

                // Generar notificación interna in-app para la empresa
                if (post.vacante.empresa?.usuario?.id) {
                    await prisma.notificacion.create({
                        data: {
                            usuarioId: post.vacante.empresa.usuario.id,
                            titulo: "¡Nueva postulación recibida!",
                            mensaje: `Un alumno se ha postulado para la vacante '${post.vacante.titulo}'. Ya puedes revisar su expediente completo.`,
                            enlace: ev.enlace || "/empresa/vacantes",
                            tipo: "GENERAL",
                        }
                    });
                }
            }

            // Enviar correo transaccional vía Resend
            const buttonFullUrl = ev.enlace ? (ev.enlace.startsWith("http") ? ev.enlace : `${baseUrl}${ev.enlace}`) : undefined;

            const resEmail = await sendEmail({
                to: ev.destinatarioEmail,
                subject: ev.asunto,
                title: ev.titulo,
                message: ev.mensaje,
                buttonText: ev.enlaceTexto || "Ver en Joby",
                buttonUrl: buttonFullUrl,
                type: (ev.tipoColor as any) || "INFO",
            });

            if (resEmail.success) {
                await prisma.outboxEvento.update({
                    where: { id: ev.id },
                    data: {
                        estado: "ENVIADO",
                        proveedorId: resEmail.id || null,
                        procesadoAt: new Date(),
                        bloqueadoHasta: null,
                        ultimoError: null,
                    }
                });
                procesados++;
            } else {
                throw new Error(resEmail.error || "Fallo desconocido al despachar correo.");
            }

        } catch (err: any) {
            console.error(`Error procesando Outbox ID ${ev.id}:`, err);
            const nuevosIntentos = ev.intentos + 1;
            const nuevoEstado = nuevosIntentos >= 4 ? "ERROR" : "PENDIENTE";
            // Backoff exponencial: 1 min, 5 min, 15 min, 30 min
            const minutosEspera = Math.min(60, Math.pow(3, nuevosIntentos));
            const reintentoEn = new Date(Date.now() + minutosEspera * 60 * 1000);

            await prisma.outboxEvento.update({
                where: { id: ev.id },
                data: {
                    intentos: nuevosIntentos,
                    estado: nuevoEstado,
                    ultimoError: err?.message || String(err),
                    notBefore: reintentoEn,
                    bloqueadoHasta: null,
                }
            });
            errores++;
        }
    }

    return { procesados, omitidos, errores };
}


import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mail";
import { bloquearPostulacion } from "@/lib/postulaciones/transaccion";
import { permisosEmpresa } from "@/lib/empresas/permisosEmpresa";
import { EstatusPostulacion, type OutboxEvento } from "@prisma/client";

const LEASE_MS = 2 * 60 * 1000;

/** La deduplicacion del proveedor tiene una ventana finita; no garantiza entrega unica. */
export async function procesarOutboxEventos(limite = 25) {
    const cantidad = Number.isFinite(limite) ? Math.max(1, Math.min(100, Math.trunc(limite))) : 25;
    const eventos = await prisma.$transaction(async (tx) => {
        const ahora = new Date();
        // Prisma guarda estos instantes como timestamp UTC sin zona, no en la zona de la sesion SQL.
        const filas = await tx.$queryRaw<OutboxEvento[]>`
            SELECT * FROM "OutboxEvento"
            WHERE estado = 'PENDIENTE' AND "notBefore" <= (${ahora}::timestamptz AT TIME ZONE 'UTC')
              AND ("bloqueadoHasta" IS NULL OR "bloqueadoHasta" <= (${ahora}::timestamptz AT TIME ZONE 'UTC'))
            ORDER BY "notBefore", id
            LIMIT ${cantidad} FOR UPDATE SKIP LOCKED
        `;
        if (!filas.length) return [];
        const lease = new Date(Date.now() + LEASE_MS);
        const reclamados = await tx.outboxEvento.updateMany({
            where: { id: { in: filas.map((ev) => ev.id) }, estado: "PENDIENTE" },
            data: { bloqueadoHasta: lease },
        });
        if (reclamados.count !== filas.length) throw new Error("Reclamacion incompleta del outbox.");
        return filas.map((ev) => ({ ...ev, bloqueadoHasta: lease }));
    });

    let procesados = 0;
    let omitidos = 0;
    let errores = 0;
    let diferidos = 0;

    for (const ev of eventos) {
        let lease = ev.bloqueadoHasta;
        // Todo cambio exige el token vigente y no vencido, incluso despues del envio. Tambien el mismo
        // destinatario: si la empresa cambio su correo mientras tanto (RN-EMP-16), no se envia al anterior;
        // el evento queda para la siguiente corrida, ya con el correo nuevo.
        const propiedad = () => ({
            id: ev.id, estado: "PENDIENTE", destinatarioEmail: ev.destinatarioEmail,
            bloqueadoHasta: { equals: lease, gt: new Date() },
        });
        try {
            const preparado = await prisma.$transaction(async (tx) => {
                // Empresa -> Vacante -> Postulacion -> Outbox, igual que las cancelaciones/cascadas.
                const vacante = ev.postulacionId !== null
                    ? await bloquearPostulacion(tx, ev.postulacionId) : null;
                const post = ev.postulacionId !== null && vacante
                    ? await tx.postulacion.findUnique({
                        where: { id: ev.postulacionId },
                        select: { estatus: true, editableHasta: true },
                    }) : null;
                await tx.$queryRaw`SELECT id FROM "OutboxEvento" WHERE id = ${ev.id} FOR UPDATE`;

                // No se anuncia como nueva una candidatura cancelada o que ya recibió «No seleccionada»,
                // por ejemplo porque la empresa cerró la vacante durante su gracia (RN-VAC-06, KAN-50)
                // RN-EMP-07 (KAN-37): tampoco a una empresa que no puede ver a sus candidatos (suspendida)
                const omitir = ev.tipo === "POSTULACION_DISPONIBLE"
                    ? !post || post.estatus === EstatusPostulacion.CANCELADA || post.estatus === EstatusPostulacion.RECHAZADA ||
                        (vacante !== null && !permisosEmpresa(vacante.empresa).verCandidatos)
                    : ev.tipo === "CAMBIO_ESTATUS" && ev.postulacionId !== null && !post;
                if (omitir) {
                    const cambio = await tx.outboxEvento.updateMany({
                        where: propiedad(),
                        data: {
                            estado: "OMITIDO", procesadoAt: new Date(), bloqueadoHasta: null,
                            ultimoError: "La postulación fue cancelada, ya tiene respuesta o ya no existe, o la empresa no puede ver a sus candidatos.",
                        },
                    });
                    return { resultado: cambio.count === 1 ? "omitido" : "perdido" };
                }
                if (ev.tipo === "POSTULACION_DISPONIBLE" && post?.editableHasta && post.editableHasta > new Date()) {
                    const cambio = await tx.outboxEvento.updateMany({
                        where: propiedad(),
                        data: { notBefore: post.editableHasta, bloqueadoHasta: null },
                    });
                    return { resultado: cambio.count === 1 ? "diferido" : "perdido" };
                }

                const renovado = new Date(Math.max(Date.now() + LEASE_MS, lease.getTime() + 1));
                const cambio = await tx.outboxEvento.updateMany({
                    where: propiedad(), data: { bloqueadoHasta: renovado },
                });
                if (cambio.count !== 1) return { resultado: "perdido" };

                if (ev.tipo === "POSTULACION_DISPONIBLE" && vacante) {
                    const existente = await tx.notificacion.findFirst({
                        where: { datos: { path: ["outboxId"], equals: ev.id } }, select: { id: true },
                    });
                    if (!existente) {
                        const usuarioId = vacante.empresa.usuarioId;
                        await tx.notificacion.create({
                            data: {
                                usuarioId, tipo: "GENERAL", titulo: ev.titulo, mensaje: ev.mensaje,
                                enlace: ev.enlace, datos: { outboxId: ev.id },
                            },
                        });
                        await tx.bandejaEstado.upsert({
                            where: { usuarioId }, create: { usuarioId, revision: BigInt(1) },
                            update: { revision: { increment: BigInt(1) } },
                        });
                    }
                }
                return { resultado: "listo", lease: renovado };
            });
            if (preparado.resultado !== "listo" || !preparado.lease) {
                if (preparado.resultado === "diferido") diferidos++;
                else omitidos++;
                continue;
            }
            lease = preparado.lease;

            const baseUrl = process.env.NEXT_PUBLIC_APP_URL ||
                (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` :
                    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);
            const buttonUrl = ev.enlace
                ? /^https?:\/\//i.test(ev.enlace) ? ev.enlace : baseUrl ? new URL(ev.enlace, baseUrl).href : undefined
                : undefined;
            const type = ev.tipoColor === "SUCCESS" || ev.tipoColor === "WARNING" ||
                ev.tipoColor === "DANGER" || ev.tipoColor === "INFO" ? ev.tipoColor : "INFO";
            const renovado = new Date(Math.max(Date.now() + LEASE_MS, lease.getTime() + 1));
            const renovacion = await prisma.outboxEvento.updateMany({
                where: propiedad(), data: { bloqueadoHasta: renovado },
            });
            if (renovacion.count !== 1) {
                omitidos++;
                continue;
            }
            lease = renovado;
            // Ninguna llamada de red se ejecuta en una transaccion o callback reintentable.
            const resEmail = await sendEmail({
                to: ev.destinatarioEmail, subject: ev.asunto, title: ev.titulo, message: ev.mensaje,
                buttonText: ev.enlaceTexto || "Ver en Joby", buttonUrl, type,
                idempotencyKey: `joby-outbox-${createHash("sha256").update(ev.claveDeduplicacion).digest("hex")}`,
            });
            if (!resEmail.success) throw new Error(resEmail.error || "Fallo desconocido al despachar correo.");
            const ack = await prisma.outboxEvento.updateMany({
                where: propiedad(),
                data: {
                    estado: "ENVIADO", proveedorId: resEmail.id || null, procesadoAt: new Date(),
                    bloqueadoHasta: null, ultimoError: null,
                },
            });
            if (ack.count === 1) procesados++;
            else omitidos++;
        } catch (err: unknown) {
            const intentos = ev.intentos + 1;
            // 3, 9, 27 minutos; el cuarto fallo es terminal (calculo limitado a 60 minutos).
            const minutos = Math.min(60, Math.pow(3, intentos));
            const fallo = await prisma.outboxEvento.updateMany({
                where: propiedad(),
                data: {
                    intentos, estado: intentos >= 4 ? "ERROR" : "PENDIENTE",
                    ultimoError: err instanceof Error ? err.message : String(err),
                    notBefore: new Date(Date.now() + minutos * 60 * 1000), bloqueadoHasta: null,
                },
            });
            if (fallo.count === 1) errores++;
            else omitidos++;
        }
    }

    return { procesados, omitidos, errores, diferidos };
}

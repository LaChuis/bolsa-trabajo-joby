import { prisma } from "@/lib/prisma";

// HZ-121: el Magic CV manda las experiencias, proyectos y educación que el estudiante editó, con sus ids. Esos ids
// vienen del navegador, así que solo se cambian las filas de quien tiene la sesión: con el id de otro estudiante
// (`updateMany` filtrado por `estudianteId`) no se cambia nada.

export type SeccionesMagicCV = { experiencias?: unknown; proyectos?: unknown; educacion_extra?: unknown };

type Fila = Record<string, unknown>;

function filas(valor: unknown): Fila[] {
    return Array.isArray(valor) ? valor.filter((f): f is Fila => !!f && typeof f === "object") : [];
}

function entero(valor: unknown): number | null {
    const n = typeof valor === "number" ? valor : Number.parseInt(String(valor ?? ""), 10);
    return Number.isInteger(n) ? n : null;
}

function idValido(valor: unknown): number | null {
    const id = entero(valor);
    return id !== null && id > 0 ? id : null;
}

const texto = (valor: unknown) => (typeof valor === "string" ? valor : undefined);
const lista = (valor: unknown) =>
    Array.isArray(valor) && valor.every((v) => typeof v === "string") ? (valor as string[]) : undefined;

async function intentar(seccion: string, id: number, cambio: () => Promise<unknown>) {
    try {
        await cambio();
    } catch (e) {
        console.error(`Magic CV: no se pudo actualizar ${seccion}`, id, e);
    }
}

/** Actualiza las experiencias, proyectos y educación del Magic CV que pertenecen al estudiante; ignora las demás. */
export async function actualizarSeccionesPropias(estudianteId: number, datos: SeccionesMagicCV): Promise<void> {
    for (const exp of filas(datos.experiencias)) {
        const id = idValido(exp.id);
        if (!id) continue;
        await intentar("la experiencia", id, () => prisma.experiencia.updateMany({
            where: { id, estudianteId },
            data: { puesto: texto(exp.puesto), empresa: texto(exp.empresa), logros: lista(exp.logros) },
        }));
    }

    for (const proyecto of filas(datos.proyectos)) {
        const id = idValido(proyecto.id);
        if (!id) continue;
        await intentar("el proyecto", id, () => prisma.proyecto.updateMany({
            where: { id, estudianteId },
            data: { nombre: texto(proyecto.nombre), puntos_clave: lista(proyecto.puntos_clave) },
        }));
    }

    for (const edu of filas(datos.educacion_extra)) {
        const id = idValido(edu.id);
        if (!id) continue;
        await intentar("la educación", id, () => prisma.educacionExtra.updateMany({
            where: { id, estudianteId },
            // Como antes: sin año (o con uno que no es número), queda vacío
            data: { titulo: texto(edu.titulo), institucion: texto(edu.institucion), año: edu.año ? entero(edu.año) : null },
        }));
    }
}

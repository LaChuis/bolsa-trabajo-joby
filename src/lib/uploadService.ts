import fs from "fs/promises";
import path from "path";

export async function guardarArchivo(
    file: File,
    subcarpeta: string,
    prefijo: string,
    mimeTypeVerificado?: string,
    bufferVerificado?: Buffer
): Promise<string> {
    // 1. Usamos el buffer ya verificado si está disponible, o lo convertimos
    const buffer = bufferVerificado || Buffer.from(await file.arrayBuffer());

    // 2. Usamos el MIME verificado por Magic Bytes o sanitizamos
    const mimePermitidos = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    let mimeType = mimeTypeVerificado || file.type || "image/jpeg";
    if (!mimePermitidos.includes(mimeType)) {
        mimeType = "image/jpeg";
    }

    // 3. Convertimos el Buffer a un string Base64 (Data URL)
    const base64Data = buffer.toString("base64");

    // 4. Retornamos la URL en formato Data URL sanitizado
    return `data:${mimeType};base64,${base64Data}`;
}

export async function eliminarArchivo(urlPublica: string | null | undefined) {
    // Al usar Base64, la imagen vive en la base de datos de Prisma
    // y no hay ningún archivo físico que borrar en Vercel.
    return;
}
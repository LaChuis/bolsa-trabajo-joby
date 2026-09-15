/**
 * Utilidad de Ofuscación de IDs para URLs Públicas
 * 
 * Propósito: Prevenir la enumeración de base de datos y mejorar el profesionalismo
 * de las URLs. Ejemplo: /empresas/1 -> /empresas/X7K9PQ
 */

const SALT = 0x5EAC; // Sal secreta para la ofuscación
const MULTIPLIER = 97; // Multiplicador primo para dispersión

/**
 * Codifica un ID numérico en un hash alfanumérico.
 */
export function encodeId(id: number | undefined | null): string {
    if (id === undefined || id === null) return "";
    
    // Ofuscación reversible: Multiplicar por primo y XOR con sal
    const obscured = (id * MULTIPLIER) ^ SALT;
    
    // Convertir a Base36 (0-9, a-z) y pasar a Mayúsculas para estilo "Código"
    return obscured.toString(36).toUpperCase();
}

import { decodeId as decodeSqids } from "@/lib/utils/hash";

/**
 * Decodifica un hash alfanumérico en el ID numérico original.
 * Soporta de manera transparente:
 * 1. Hashes Base36 estándar con XOR (ej. IQ5)
 * 2. Hashes Sqids generados por la API de TV (ej. QTmmV9)
 * 3. IDs numéricos directos (ej. 6)
 */
export function decodeId(hash: string | undefined | null): number | null {
    if (!hash) return null;
    const cleanHash = hash.trim();
    if (!cleanHash) return null;

    // 1. Intento con Base36 + XOR (Estándar de la aplicación)
    try {
        const obscured = parseInt(cleanHash.toLowerCase(), 36);
        if (!isNaN(obscured)) {
            const decoded = (obscured ^ SALT) / MULTIPLIER;
            if (Number.isInteger(decoded) && decoded > 0) {
                return decoded;
            }
        }
    } catch {
        // Continuar con fallback
    }

    // 2. Intento con Sqids (compatibilidad con la API de TV actual y enlaces existentes)
    try {
        const sqidsResult = decodeSqids(cleanHash);
        if (sqidsResult && sqidsResult > 0) {
            return sqidsResult;
        }
    } catch {
        // Continuar con fallback
    }

    // 3. Intento como número entero directo en texto
    try {
        const num = parseInt(cleanHash, 10);
        if (!isNaN(num) && String(num) === cleanHash && num > 0) {
            return num;
        }
    } catch {
        // Falló
    }

    return null;
}

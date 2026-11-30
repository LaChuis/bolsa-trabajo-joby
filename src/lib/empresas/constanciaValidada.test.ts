import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { antiguedadConstancia, huellaConstancia, mesesCompletos, MESES_AVISO_CONSTANCIA } from "./constanciaValidada";

const ahora = new Date("2026-11-29T18:00:00Z"); // 29 de noviembre en Chetumal

describe("constancia validada (DEC-092)", () => {
    it("DEC-092 la huella es el SHA-256 del PDF, no del texto en base64", () => {
        const pdf = Buffer.from("%PDF-1.4 constancia de prueba");
        expect(huellaConstancia(pdf.toString("base64"))).toBe(createHash("sha256").update(pdf).digest("hex"));
        expect(huellaConstancia(pdf.toString("base64"))).toMatch(/^[0-9a-f]{64}$/);
    });

    it("cuenta meses completos de calendario", () => {
        expect(mesesCompletos("2026-08-29", "2026-11-29")).toBe(3);
        expect(mesesCompletos("2026-08-30", "2026-11-29")).toBe(2);
        expect(mesesCompletos("2025-12-15", "2026-01-14")).toBe(0);
        expect(mesesCompletos("2025-12-15", "2026-01-15")).toBe(1);
        // A fin de mes cuenta el último día del mes
        expect(mesesCompletos("2026-08-31", "2026-11-30")).toBe(3);
        expect(mesesCompletos("2026-11-30", "2027-02-28")).toBe(3);
        expect(mesesCompletos("2026-08-31", "2026-11-29")).toBe(2);
    });

    it("DEC-092 a los 3 meses de subida avisa; antes, no", () => {
        expect(MESES_AVISO_CONSTANCIA).toBe(3);
        expect(antiguedadConstancia(new Date("2026-08-29T18:00:00Z"), ahora)).toEqual({ texto: "Subida hace 3 meses", vieja: true });
        expect(antiguedadConstancia(new Date("2026-09-15T18:00:00Z"), ahora)).toEqual({ texto: "Subida hace 2 meses", vieja: false });
        expect(antiguedadConstancia(new Date("2026-10-29T18:00:00Z"), ahora)).toEqual({ texto: "Subida hace 1 mes", vieja: false });
    });

    it("DEC-061 cuenta los días en Chetumal", () => {
        expect(antiguedadConstancia(new Date("2026-11-29T15:00:00Z"), ahora).texto).toBe("Subida hoy");
        // 28 de noviembre a las 23:30 de Chetumal es ayer, aunque en UTC ya sea 29
        expect(antiguedadConstancia(new Date("2026-11-29T04:30:00Z"), ahora).texto).toBe("Subida hace 1 día");
        expect(antiguedadConstancia(new Date("2026-11-19T18:00:00Z"), ahora).texto).toBe("Subida hace 10 días");
    });
});

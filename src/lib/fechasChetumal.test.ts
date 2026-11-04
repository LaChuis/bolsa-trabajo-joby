import { describe, expect, it } from "vitest";
import {
    compararFechas, diasEntre, fechaEnChetumal, fechaGuardadaComoCalendario, formatearFechaCalendario,
    hoyEnChetumal, inicioDelDiaEnChetumal, instanteDeFechaGuardada, plazoCumplido, sumarDias,
} from "./fechasChetumal";

describe("fechasChetumal", () => {
    describe("RN-GEN-04 fecha de hoy en Chetumal alrededor de la medianoche UTC", () => {
        it.each([
            ["2026-11-04T00:00:00.000Z", "2026-11-03"], // 19:00 del día anterior en Chetumal
            ["2026-11-04T00:30:00.000Z", "2026-11-03"],
            ["2026-11-04T04:59:59.999Z", "2026-11-03"], // 23:59:59 en Chetumal
            ["2026-11-04T05:00:00.000Z", "2026-11-04"], // 00:00 en Chetumal
            ["2026-11-04T06:00:00.000Z", "2026-11-04"], // hora de la tarea diaria (01:00)
            ["2027-01-01T04:59:59.999Z", "2026-12-31"], // cambio de año
            ["2026-07-15T04:59:59.999Z", "2026-07-14"], // en verano tampoco hay horario de verano
        ])("%s cae el %s en Chetumal", (instante, fecha) => {
            expect(fechaEnChetumal(new Date(instante))).toBe(fecha);
            expect(hoyEnChetumal(new Date(instante))).toBe(fecha);
        });
    });

    describe("sumarDias", () => {
        it.each([
            ["2026-11-03", 7, "2026-11-10"],
            ["2026-11-03", -7, "2026-10-27"],
            ["2026-12-31", 1, "2027-01-01"],
            ["2028-02-28", 1, "2028-02-29"],
            ["2026-02-28", 1, "2026-03-01"],
            ["2026-10-04", 30, "2026-11-03"],
        ])("%s + %i días = %s", (fecha, dias, esperado) => {
            expect(sumarDias(fecha, dias)).toBe(esperado);
        });

        it("rechaza un texto que no es AAAA-MM-DD", () => {
            expect(() => sumarDias("3/11/2026", 1)).toThrow("Fecha de calendario inválida");
        });
    });

    describe("compararFechas y diasEntre", () => {
        it("ordena fechas de calendario", () => {
            expect(compararFechas("2026-11-02", "2026-11-03")).toBeLessThan(0);
            expect(compararFechas("2026-11-03", "2026-11-03")).toBe(0);
            expect(compararFechas("2027-01-01", "2026-12-31")).toBeGreaterThan(0);
        });

        it("cuenta días de calendario entre dos fechas", () => {
            expect(diasEntre("2026-10-04", "2026-11-03")).toBe(30);
            expect(diasEntre("2026-11-03", "2026-10-19")).toBe(-15);
            expect(diasEntre("2026-11-03", "2026-11-03")).toBe(0);
        });
    });

    describe("RN-GEN-04 plazoCumplido (convención de DEC-061)", () => {
        it("se cumple en la fecha de inicio más N días y después, no antes", () => {
            expect(plazoCumplido("2026-10-27", 7, "2026-11-02")).toBe(false);
            expect(plazoCumplido("2026-10-27", 7, "2026-11-03")).toBe(true);
            expect(plazoCumplido("2026-10-27", 7, "2026-11-04")).toBe(true);
        });

        it("un instante de las 23:30 de Chetumal cuenta para su fecha de Chetumal, no la de UTC", () => {
            const ultimoCodigo = new Date("2026-10-28T04:30:00.000Z"); // 27 de octubre, 23:30 en Chetumal
            expect(plazoCumplido(fechaEnChetumal(ultimoCodigo), 7, "2026-11-03")).toBe(true);
        });
    });

    describe("inicioDelDiaEnChetumal", () => {
        it("la medianoche de Chetumal es a las 05:00 UTC", () => {
            expect(inicioDelDiaEnChetumal("2026-11-03")).toEqual(new Date("2026-11-03T05:00:00.000Z"));
            expect(inicioDelDiaEnChetumal("2027-01-01")).toEqual(new Date("2027-01-01T05:00:00.000Z"));
        });

        it("es el primer instante de esa fecha en Chetumal", () => {
            const inicio = inicioDelDiaEnChetumal("2026-11-03");
            expect(fechaEnChetumal(inicio)).toBe("2026-11-03");
            expect(fechaEnChetumal(new Date(inicio.getTime() - 1))).toBe("2026-11-02");
        });
    });

    describe("fecha límite guardada como medianoche del servidor", () => {
        it.each([
            ["2026-11-10T00:00:00.000Z", "2026-11-10"], // servidor en UTC (Vercel)
            ["2026-11-10T05:00:00.000Z", "2026-11-10"], // servidor en Chetumal
            ["2026-11-10T06:00:00.000Z", "2026-11-10"], // servidor en Ciudad de México
        ])("%s se lee como %s", (instante, fecha) => {
            expect(fechaGuardadaComoCalendario(new Date(instante))).toBe(fecha);
        });

        it("instanteDeFechaGuardada marca el corte para comparar en la base", () => {
            const corte = instanteDeFechaGuardada("2026-11-03");
            expect(corte).toEqual(new Date("2026-11-03T00:00:00.000Z"));
            expect(new Date("2026-11-02T05:00:00.000Z") < corte).toBe(true);
            expect(new Date("2026-11-03T00:00:00.000Z") < corte).toBe(false);
        });
    });

    it("formatea una fecha de calendario en español sin correrla de día", () => {
        expect(formatearFechaCalendario("2026-11-03")).toBe("3 de noviembre de 2026");
        expect(formatearFechaCalendario("2027-01-01")).toBe("1 de enero de 2027");
    });
});

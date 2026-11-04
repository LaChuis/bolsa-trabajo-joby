import { describe, expect, it } from "vitest";
import { leerBorradorRegistro, prepararBorradorRegistro } from "./cacheRegistro";

const datos = {
    correo: "ana@utchetumal.edu.mx", password: "Segura123", confirmPassword: "Segura123",
    correoAnterior: "vieja@utchetumal.edu.mx", nombre: "Ana", matricula: "2300012345", aceptaTerminos: true,
};

describe("borrador del registro (HZ-20)", () => {
    it("HZ-20 no guarda la contraseña, su confirmación ni el correo anterior (RN-CTA-06)", () => {
        const borrador = prepararBorradorRegistro(datos);
        expect(borrador).toEqual({ correo: "ana@utchetumal.edu.mx", nombre: "Ana", matricula: "2300012345" });
        expect(JSON.stringify(borrador)).not.toContain("Segura123");
        expect(datos.password).toBe("Segura123");
    });

    it("HZ-20 descarta la contraseña de un borrador guardado por una versión anterior", () => {
        expect(leerBorradorRegistro(JSON.stringify(datos))).toEqual({
            correo: "ana@utchetumal.edu.mx", nombre: "Ana", matricula: "2300012345",
        });
    });

    it.each([null, "", "no es json", "[1,2]", "null", "3"])("devuelve null con %j", (guardado) => {
        expect(leerBorradorRegistro(guardado)).toBeNull();
    });
});

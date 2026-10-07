import { describe, expect, it } from "vitest";
import { EstatusPostulacion } from "@prisma/client";
import { TRANSICIONES_POSTULACION, transicionesPostulacionPermitidas } from "./transicionesPostulacion";

describe("transicionesPostulacionPermitidas", () => {
    it("permite VISTA, revision, seleccion y rechazo desde ENVIADA", () => {
        expect(transicionesPostulacionPermitidas(EstatusPostulacion.ENVIADA)).toEqual([
            EstatusPostulacion.VISTA,
            EstatusPostulacion.EN_REVISION,
            EstatusPostulacion.ACEPTADA,
            EstatusPostulacion.RECHAZADA,
        ]);
    });

    it("permite revision, seleccion y rechazo desde VISTA", () => {
        expect(transicionesPostulacionPermitidas(EstatusPostulacion.VISTA)).toEqual([
            EstatusPostulacion.EN_REVISION,
            EstatusPostulacion.ACEPTADA,
            EstatusPostulacion.RECHAZADA,
        ]);
    });

    it("permite solo seleccion y rechazo desde EN_REVISION", () => {
        expect(transicionesPostulacionPermitidas(EstatusPostulacion.EN_REVISION)).toEqual([
            EstatusPostulacion.ACEPTADA,
            EstatusPostulacion.RECHAZADA,
        ]);
    });

    it.each([
        EstatusPostulacion.ACEPTADA,
        EstatusPostulacion.RECHAZADA,
        EstatusPostulacion.CANCELADA,
    ])("no permite salidas desde el estado final %s", (estatus) => {
        expect(transicionesPostulacionPermitidas(estatus)).toEqual([]);
    });

    it("rechaza retrocesos como EN_REVISION hacia VISTA", () => {
        expect(transicionesPostulacionPermitidas(EstatusPostulacion.EN_REVISION)).not.toContain(
            EstatusPostulacion.VISTA,
        );
        expect(TRANSICIONES_POSTULACION[EstatusPostulacion.ACEPTADA]).toHaveLength(0);
    });
});

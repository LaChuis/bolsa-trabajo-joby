import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  parseSueldo,
  formatFechaToLocalString,
  vacanteFormSchema,
} from "./vacanteForm";

describe("parseSueldo", () => {
  it("convierte un texto numérico a número", () => {
    expect(parseSueldo("1500")).toBe(1500);
    expect(parseSueldo("12.5")).toBe(12.5);
    expect(parseSueldo("0")).toBe(0);
  });

  it("devuelve null para vacío, espacios o undefined", () => {
    expect(parseSueldo("")).toBeNull();
    expect(parseSueldo("   ")).toBeNull();
    expect(parseSueldo(undefined)).toBeNull();
  });

  it("devuelve null para un texto no numérico", () => {
    expect(parseSueldo("abc")).toBeNull();
  });
});

describe("formatFechaToLocalString", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("formatea un Date local a YYYY-MM-DD", () => {
    expect(formatFechaToLocalString(new Date(2026, 5, 16))).toBe("2026-06-16");
    expect(formatFechaToLocalString(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("usa la fecha mínima (mañana) para null/undefined/vacío", () => {
    expect(formatFechaToLocalString(null)).toBe("2026-06-16");
    expect(formatFechaToLocalString(undefined)).toBe("2026-06-16");
    expect(formatFechaToLocalString("")).toBe("2026-06-16");
  });

  it("usa la fecha mínima para una entrada inválida", () => {
    expect(formatFechaToLocalString("no-es-fecha")).toBe("2026-06-16");
  });
});

describe("vacanteFormSchema", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const base = {
    titulo: "Desarrollador Backend Junior",
    descripcion: "Buscamos una persona con ganas de aprender y crecer.",
    tipo_contrato: "MEDIO_TIEMPO",
    modalidad: "REMOTO",
    estado: "Quintana Roo",
    municipio: "Chetumal",
    sueldo_min: "10000",
    sueldo_max: "15000",
    numPosiciones: 1,
    fecha_limite: "2026-06-20",
  };

  it("acepta una vacante válida", () => {
    expect(vacanteFormSchema.safeParse(base).success).toBe(true);
  });

  it("rechaza un título demasiado corto", () => {
    expect(vacanteFormSchema.safeParse({ ...base, titulo: "abc" }).success).toBe(false);
  });

  it.each([undefined, 0, -1, 1.5, 100])("rechaza una capacidad invalida: %s", (numPosiciones) => {
    expect(vacanteFormSchema.safeParse({ ...base, numPosiciones }).success).toBe(false);
  });

  it("rechaza una fecha de cierre en el pasado", () => {
    expect(vacanteFormSchema.safeParse({ ...base, fecha_limite: "2026-06-10" }).success).toBe(false);
  });

  it("rechaza una fecha de calendario inexistente", () => {
    expect(vacanteFormSchema.safeParse({ ...base, fecha_limite: "2026-02-30" }).success).toBe(false);
  });

  it.each(["", "   ", undefined])("acepta sueldo vacío como sin sueldo: %s", (sueldo) => {
    const resultado = vacanteFormSchema.safeParse({ ...base, sueldo_min: sueldo, sueldo_max: sueldo });
    expect(resultado.success).toBe(true);
  });

  it.each(["abc", "-5", "12.5", "1e3"])("rechaza un sueldo inválido: %s", (sueldo_min) => {
    expect(vacanteFormSchema.safeParse({ ...base, sueldo_min }).success).toBe(false);
  });

  it("rechaza un mínimo mayor que el máximo", () => {
    const resultado = vacanteFormSchema.safeParse({ ...base, sueldo_min: "15000", sueldo_max: "10000" });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0]?.path).toEqual(["sueldo_max"]);
    }
  });

  it("acepta sueldos coherentes e iguales", () => {
    expect(vacanteFormSchema.safeParse({ ...base, sueldo_min: "10000", sueldo_max: "10000" }).success).toBe(true);
  });
});

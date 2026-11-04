# Resumen de tareas de implementación · KAN-27 · Todas las fechas en hora de Chetumal

Cada tarea termina con `npm run lint` sin errores nuevos (base: 462 problemas, 264 errores, 198
advertencias) y con la suite en `TZ=UTC` y en `TZ=America/Cancun`. `npm run build` se corre al final.

## Tareas

- [ ] 1.0 Módulo de fechas (`src/lib/fechasChetumal.ts`)
  - [ ] 1.1 `mananaEnChetumal`, `anioEnChetumal`, `finDelDiaEnChetumal`, `esFechaCalendario`
  - [ ] 1.2 `fechaLimiteVigente` y `corteFechaLimiteVigente` (RN-VAC-04)
  - [ ] 1.3 `formatearFechaCalendario` con formato, `formatearFechaGuardada`, `formatearInstante`
  - [ ] 1.4 `fechaGuardadaComoCalendario` acepta `Date | string | number`
  - [ ] 1.5 Pruebas RN-GEN-04 y RN-VAC-04 con reloj fijo (19:00 del día anterior, 23:59, 00:00 y 20:00;
        00:00Z y 05:00Z; calendario frente a instante)
- [ ] 2.0 Una sola regla de fecha límite
  - [ ] 2.1 `vacanteEstatus.ts`: usa el módulo; agrega `filtroFechaLimiteVigente`; quita `inicioDeHoyLocal`
  - [ ] 2.2 Filtros de catálogo, inicio, `GET /api/vacantes`, perfil público, TV e indicadores
  - [ ] 2.3 `actions/intentPostulacion.ts`, `actions/vacantes.ts` (reactivar), `cascadasCuenta.ts`
  - [ ] 2.4 `vacanteEstatus.server.ts` con el corte de Chetumal
  - [ ] 2.5 `PostularButton` con `recibePostulaciones` y el perfil público que lo calcula
  - [ ] 2.6 Pruebas: `vacanteEstatus`, intención, postular, vencimiento al abrir, botón
- [ ] 3.0 "Como mínimo mañana" y cómo se guarda la fecha límite
  - [ ] 3.1 `vacanteFechaLimite.ts` sobre el módulo; `fechaLimiteParaGuardar` (00:00Z)
  - [ ] 3.2 `vacanteForm.ts`: `fechaLimiteParaFormulario`
  - [ ] 3.3 `actions/vacantes.ts`: guardar y leer con el módulo
  - [ ] 3.4 Aviso "Recibe postulaciones hasta el …, 23:59 (hora de Chetumal)" en `FormularioVacante`,
        `ExtenderVacanteModal` y el detalle del estudiante
  - [ ] 3.5 Pruebas: mínimo mañana a las 20:00, guardado a las 00:00Z, texto del aviso
- [ ] 4.0 Fechas en pantallas y correos
  - [ ] 4.1 Fechas de calendario (inventario C)
  - [ ] 4.2 Instantes en servidor y correos (inventario D: acciones y `lib`)
  - [ ] 4.3 Instantes en componentes de cliente (inventario D)
  - [ ] 4.4 "Hoy" y año (inventario E)
  - [ ] 4.5 Pruebas: `configuracionEstudiante` y una búsqueda sin formatos sin zona en `src`
- [ ] 5.0 Spec, hallazgos y cierre
  - [ ] 5.1 RN-GEN-04 ✅ y RN-VAC-04 ✅ con la precisión de 2026-11-03; precisión en DEC-061
  - [ ] 5.2 "Cómo funciona hoy" en `03-vacante.md` y `08-transversal.md`
  - [ ] 5.3 HZ-12 resuelto (tabla y detalle)
  - [ ] 5.4 Suite dos veces, lint, build; `review.md`

## Execution Order

- step 1: [1]
- step 2: [2, 3]
- step 3: [4]
- step 4: [5]

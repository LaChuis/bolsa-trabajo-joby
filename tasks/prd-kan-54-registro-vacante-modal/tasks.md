# Resumen de tareas · KAN-54 · Registro, botón de la vacante y modal de postulación

Detalle técnico en `techspec.md`. Puerta de cada tarea:

- `npx vitest run` en verde;
- `npm run lint` sin errores nuevos (línea base de `develop`);
- al final, `npx tsc --noEmit` y `npm run build`.

## Tasks

- [ ] 1.0 Botón de la vacante (HZ-66)
  - [ ] 1.1 `estadoBotonPostular` y `AVISO_CANCELADA_FUERA_DE_GRACIA` en `src/lib/reglasPostulacion.ts`
  - [ ] 1.2 `PostularButton` con `estadoPostulacion` y el estado «Postulación cancelada»
  - [ ] 1.3 La página de la vacante lee la postulación y pasa el estado
  - [ ] 1.4 Pruebas de la regla, del botón y de la página
- [ ] 2.0 Pasos del registro (HZ-100)
  - [ ] 2.1 `key` en «Continuar» y en «Finalizar y Crear Cuenta»
  - [ ] 2.2 Prueba que falla sin las `key`
- [ ] 3.0 Modal de postulación (HZ-101)
  - [ ] 3.1 Panel con alto máximo, encabezado fijo y formulario desplazable
  - [ ] 3.2 Prueba del modal
- [ ] 4.0 Verificación y spec
  - [ ] 4.1 `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run build`
  - [ ] 4.2 Revisión en `npm run dev` con una base temporal: ventana de 663 px de alto y 375 px de ancho
  - [ ] 4.3 `hallazgos.md`, `04-postulacion.md`, `01-cuentas.md`, `decisiones.md`, `tickets.md`
  - [ ] 4.4 Revisión independiente y `review.md`

## Execution Order

- step 1: [1.1]
- step 2: [1.2, 1.3, 2, 3]
- step 3: [1.4, 2.2, 3.2]
- step 4: [4]

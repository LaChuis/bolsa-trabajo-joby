# Resumen de tareas · KAN-51 · Para postular solo se pide lo necesario

Detalle técnico en `techspec.md`. Puerta de cada tarea:

- `npx vitest run` en verde;
- `npm run lint` sin errores nuevos (línea base de `develop`);
- al final, `npx tsc --noEmit`, `npm run build` y `npm run test:integracion`.

## Tasks

- [ ] 1.0 Requisitos para postular (RN-POS-02)
  - [ ] 1.1 `REQUISITOS_PARA_POSTULAR`, `faltantesParaPostular`, `perfilListoParaPostular`, `mensajeFaltaParaPostular` y su `select`
  - [ ] 1.2 La barra cuenta `experienciasAcreditadas` (HZ-09)
  - [ ] 1.3 Pruebas
- [ ] 2.0 Postular (RN-POS-02, RN-POS-16)
  - [ ] 2.1 La acción usa los requisitos nuevos en sus dos revisiones
  - [ ] 2.2 La acción exige la casilla de estadía al postular y al editar
  - [ ] 2.3 La app recibe la casilla en JSON y multipart
  - [ ] 2.4 El modal manda la casilla; el de edición recibe el tipo de contrato
  - [ ] 2.5 Pruebas
- [ ] 3.0 Avisos y vacante (RN-POS-02, RN-CTA-16)
  - [ ] 3.1 La vacante pasa los faltantes al botón; «Perfil Incompleto» muestra solo lo que falta
  - [ ] 3.2 El aviso del perfil y el regreso a la vacante usan la misma lista
  - [ ] 3.3 Pruebas
- [ ] 4.0 Panel del estudiante (HZ-102)
  - [ ] 4.1 Guardar la fecha al pintar no llama a `revalidatePath`; el layout, el inicio y el perfil traen `experienciasAcreditadas`
  - [ ] 4.2 Pruebas
- [ ] 5.0 «Acerca de» (HZ-54, DEC-044)
- [ ] 6.0 Verificación y spec
  - [ ] 6.1 `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:integracion`
  - [ ] 6.2 Revisión en `npm run dev` con una base temporal
  - [ ] 6.3 `04-postulacion.md`, `01-cuentas.md`, `hallazgos.md`, `tickets.md`
  - [ ] 6.4 Revisión independiente y `review.md`

## Execution Order

- step 1: [1]
- step 2: [2, 3, 4, 5]
- step 3: [6]

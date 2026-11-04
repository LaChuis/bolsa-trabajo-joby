# Resumen de tareas · KAN-32 · Registro: correo de empresa, validaciones y registros pendientes

Detalle técnico en `techspec.md`. Puerta de cada tarea:

- `npx vitest run` en verde;
- `npm run lint` sin errores nuevos (línea base: 462 problemas, 264 errores, 198 advertencias);
- al final, `npm run build`.

## Tasks

- [ ] 1.0 Esquemas y funciones puras del registro
  - [ ] 1.1 `src/lib/registro/esquemas.ts`: esquemas de estudiante y empresa, `normalizarCorreo`,
        `describirErroresRegistro` (RN-CTA-01, RN-CTA-02, RN-CTA-07)
  - [ ] 1.2 `src/lib/registro/registroPendiente.ts`: `codigoVencido`, `destinoTrasLimpiarCookie` y
        avisos de matrícula y RFC (texto provisional)
  - [ ] 1.3 `src/lib/registro/cacheRegistro.ts`: borrador sin contraseñas (HZ-20)
  - [ ] 1.4 Pruebas de los tres módulos con el ID de la regla en el nombre
- [ ] 2.0 Acciones de registro y registros pendientes
  - [ ] 2.1 `eliminarCuentaNoVerificada` exige la expiración esperada (`Date | null`)
  - [ ] 2.2 `src/actions/_registroPendiente.ts`: cookie y "llevar a la pantalla del código"
  - [ ] 2.3 `registrarEstudiante`: valida con zod, quita `correoAnterior`, no actualiza un pendiente,
        aviso neutro con la matrícula vigente y revisa que la carrera exista
  - [ ] 2.4 `registrarEmpresa`: lo mismo con el RFC; el envío con Resend no cambia
  - [ ] 2.5 `verificarCorreoDisponibleRegistro`: cualquier dominio para la empresa
  - [ ] 2.6 Borrar `cancelarRegistroPendienteAction`
  - [ ] 2.7 Pruebas de las acciones y ajuste de `cuenta.atomicidad.test.ts`
- [ ] 3.0 Login y búsquedas en minúsculas
  - [ ] 3.1 `loginAction` y `POST /api/v1/auth/login`
  - [ ] 3.2 Normalizar el correo en `verificarOTPAction`, `reenviarOTPAction`,
        `establecerCookieRegistroPendienteAction`, `prepararModificacionCorreoAction` y
        `POST /api/v1/auth/verify-otp`
  - [ ] 3.3 Pruebas con el correo en mayúsculas, en la web y en la app
- [ ] 4.0 Cookie sin rebote (HZ-14)
  - [ ] 4.1 Middleware agrega `desde`
  - [ ] 4.2 Página `/verificar-correo` redirige a `/verificar-correo/limpiar`
  - [ ] 4.3 Route Handler `GET /verificar-correo/limpiar`
  - [ ] 4.4 Pruebas del middleware, la página y el Route Handler
- [ ] 5.0 Formulario y pantalla del código (cliente)
  - [ ] 5.1 `src/app/registro/page.tsx` usa los esquemas compartidos, sin `correoAnterior`, y guarda el
        borrador sin contraseña
  - [ ] 5.2 `OTPClient.tsx`: "Modificar correo" no escribe `correoAnterior`; quitar el import borrado
  - [ ] 5.3 Pruebas de componente (jsdom) del formulario de empresa y de `OTPClient`
- [ ] 6.0 Verificación y spec
  - [ ] 6.1 `npx vitest run`, `npm run lint`, `npm run build`
  - [ ] 6.2 Revisión opcional en `npm run dev -- -p 3202` con una base temporal
  - [ ] 6.3 `01-cuentas.md`, `02-empresa.md` y `hallazgos.md` (HZ-01, HZ-07, HZ-10, HZ-14, HZ-20)
  - [ ] 6.4 `review.md`

## Execution Order

- step 1: [1]
- step 2: [2, 3, 4]
- step 3: [5]
- step 4: [6]

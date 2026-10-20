# 01 · Cuentas

Registro, verificación por correo, inicio de sesión, sesión, recuperación de contraseña y baja de
cuentas para los tres roles.

## Resumen

- El registro de **estudiante** funciona en lo básico; el de **empresa está roto** en la web desde el
  2026-09-27 (HZ-01).
- La seguridad del registro y el login tiene varios huecos (HZ-05 a HZ-11).
- **La escuela no puede desactivar cuentas**: el campo existe pero nada lo usa (HZ-32).
- Darse de baja como estudiante **borra sus postulaciones** (HZ-31).
- No existe la baja de empresa ni de admin.

## 1. Cómo funciona hoy

### 1.1 Registro de estudiante — `src/actions/registro.ts`, `src/app/registro/page.tsx`
1. Captura nombre, apellidos, correo, matrícula, carrera, estatus académico (`ACTIVO` o `EGRESADO`),
   periodo (solo `ACTIVO`), contraseña y aceptación de términos.
2. El **servidor** solo valida términos y correo institucional (`registro.ts:42-53`). Contraseña,
   formato de matrícula y estatus se validan **solo en el navegador** (HZ-10).
3. Crea `User` + `Estudiante` y genera un OTP de 6 dígitos válido 15 minutos; deja una cookie
   `registro_pendiente` y envía el correo directamente (sin cola).
4. Si el correo ya existe **sin verificar**, sobrescribe contraseña y datos (`registro.ts:73-101`,
   HZ-07). Si la matrícula pertenece a un registro sin verificar con OTP vencido, borra esa cuenta.

### 1.2 Registro de empresa — `src/actions/registroEmpresa.ts`
1. Captura nombre comercial, contacto (nombre, cargo), correo, contraseña; RFC opcional.
2. ⚠️ En el paso 1 el formulario llama a `verificarCorreoDisponibleRegistro`, que exige
   `@utchetumal.edu.mx`: **ninguna empresa puede registrarse con su correo** (HZ-01).
3. La empresa nace en `SIN_ENVIAR`. Sin validación de servidor (zod) ni normalización del correo.

### 1.3 Verificación de correo (OTP)
- Código de 6 dígitos, 15 minutos. Reenvío con espera escalonada: 1 min → 5 min → 15 min → 1 h →
  bloqueado (`auth.ts:193-228`).
- No hay límite de intentos fallidos al verificar (HZ-06).

### 1.4 Inicio de sesión — `src/actions/auth.ts:14-111`
Orden de comprobaciones: campos → usuario existe → **rol coincide con el formulario** → contraseña →
`deletedAt` (ofrece reactivar) → `verifiedAt` (manda a verificar). **No revisa `activo` ni el estado de
la empresa.** No normaliza mayúsculas del correo. Sin límite de intentos (HZ-11).

Después: el estudiante vuelve a la vacante que quería si había intención de postularse (D-01); si no,
usa `?redirect` **sin validar** (HZ-08) o su panel por rol.

### 1.5 Sesión — `src/lib/session.ts`
- JWT `{ userId }` de 7 días en cookie httpOnly (también acepta `Authorization: Bearer` para móvil).
- No se puede revocar: cerrar sesión solo borra la cookie del navegador actual.
- `getUsuarioAutenticado` (`src/lib/auth/requireUser.ts`) relee de la base `activo`, `deletedAt`,
  `verifiedAt` y rol, pero varios layouts y acciones solo leen la cookie (HZ-32).
- Si falta `SESSION_SECRET` se usa una clave escrita en el código (HZ-05).

### 1.6 Recuperación de contraseña — `src/actions/recovery.ts`
Token aleatorio guardado como hash, válido 15 minutos, un solo uso, espera de 2 minutos entre
solicitudes. No cierra otras sesiones abiertas.

### 1.7 Baja y ciclo de vida
| Quién | Qué existe hoy |
|---|---|
| Estudiante | Puede **suspender** su cuenta con su contraseña (`perfil/cuenta.ts:188-266`): **borra sus postulaciones**, libera plazas, avisa a las empresas y programa el borrado definitivo a 15 días. Puede reactivar antes |
| Empresa | ⬜ No puede darse de baja |
| Admin | ⬜ No hay baja. Los admins se crean solo con `src/scripts/seed-admin.ts` (contraseña por defecto `AdminUtch2026` si no se define otra) |
| La escuela sobre otros | ⬜ No puede desactivar ni dar de baja a nadie |

El borrado definitivo lo haría `/api/cron/cleanup-users`, pero **ningún cron está programado**
(HZ-02) y probablemente fallaría por relaciones que impiden borrar (HZ-37).

## 2. Estados de una cuenta

| Estado | Cómo se llega | Puede iniciar sesión | Qué puede hacer |
|---|---|---|---|
| Registro pendiente | Se registró y no verificó | Lo manda a verificar | Reenviar código. ⚠️ Un tercero puede sobrescribir o borrar el registro (HZ-07) |
| Verificada y activa | Verificó el OTP | Sí | Todo lo de su rol |
| Estudiante suspendido | Se dio de baja | Ofrece reactivar | Con una sesión ya abierta aún navega su panel; no puede postular ni usar chat |
| Borrado | Cron a los 15 días | — | ⚠️ No ocurre hoy (HZ-02) |
| `activo = false` | ⬜ Nada lo asigna | ⚠️ Sí entra | Comportamiento inconsistente por pantalla (HZ-32) |

## 3. Reglas

### RN-CTA-01 · Solo correos institucionales pueden crear cuentas de estudiante
Decisión: 🟡 Por ratificar (D-02) · Código: ✅ Cumple
- **Dado** un registro de estudiante con correo que no termina en `@utchetumal.edu.mx`
- **Entonces** se rechaza con un mensaje claro
Evidencia: `src/lib/correoInstitucional.ts`, `registro.ts:49-53`

### RN-CTA-02 · Las empresas se registran con cualquier correo válido
Decisión: ❓ Abierta (P-CTA-02) · Código: ❌ No cumple (HZ-01)
- **Dado** una empresa con correo `rh@acme.com`
- **Cuando** completa el paso 1 del registro
- **Entonces** puede continuar y recibe su código de verificación

### RN-CTA-03 · Toda cuenta debe verificar su correo antes de usar la plataforma
Decisión: 🟡 Por ratificar · Código: ✅ Cumple (login redirige a verificar)

### RN-CTA-04 · El código de verificación vence a los 15 minutos y tiene límite de intentos
Decisión: 🟡 Por ratificar (vigencia) · ❓ intentos (P-CTA-07) · Código: 🟠 Parcial (sin límite de intentos fallidos, HZ-06)

### RN-CTA-05 · Los registros sin verificar se eliminan después de un plazo
Decisión: ❓ Abierta (P-CTA-03) · Código: ⬜ No existe (HZ-38)

### RN-CTA-06 · Un registro pendiente no puede ser modificado ni borrado por otra persona
Decisión: 🟡 Por ratificar · Código: ❌ No cumple (HZ-07)

### RN-CTA-07 · El servidor valida todos los datos del registro
Decisión: 🟡 Por ratificar · Código: ❌ No cumple (HZ-10)
Contraseña mínima de 8 caracteres, matrícula de 10 dígitos, estatus permitido, correo en minúsculas.

### RN-CTA-08 · Cada rol inicia sesión en su propio acceso
Decisión: 🟡 Por ratificar · Código: ✅ Cumple
Un correo de empresa no entra por el acceso de estudiante y viceversa; el admin tiene `/admin/login`.

### RN-CTA-09 · Después de iniciar sesión solo se redirige a rutas internas
Decisión: 🟡 Por ratificar · Código: ❌ No cumple (HZ-08)

### RN-CTA-10 · Una cuenta desactivada o suspendida pierde el acceso de inmediato
Decisión: ❓ Abierta (P-CTA-04, P-CTA-07) · Código: ❌ No cumple (HZ-32)
Incluye las sesiones ya abiertas en otros dispositivos.

### RN-CTA-11 · La escuela puede desactivar cuentas
Decisión: ❓ Abierta (P-CTA-04, P-ADM-01) · Código: ⬜ No existe

### RN-CTA-12 · La baja del estudiante no borra el historial de postulaciones de las empresas
Decisión: ❓ Abierta (P-CTA-05) · Código: ❌ No cumple (HZ-31)

### RN-CTA-13 · La empresa puede darse de baja sin dejar a sus postulantes sin respuesta
Decisión: ❓ Abierta (P-CTA-06) · Código: ⬜ No existe

### RN-CTA-14 · Recuperar la contraseña usa un enlace de un solo uso que vence a los 15 minutos
Decisión: 🟡 Por ratificar · Código: ✅ Cumple
❓ ¿Debe cerrar las demás sesiones? (P-CTA-07)

### RN-CTA-15 · Los secretos de la aplicación son obligatorios en producción
Decisión: 🟡 Por ratificar · Código: ❌ No cumple (HZ-05)
Sin `SESSION_SECRET`, `ENCRYPTION_KEY` o `POSTULAR_INTENT_SECRET` la aplicación no debe arrancar.

### RN-CTA-16 · La intención de postularse sobrevive al login, registro y verificación (D-01)
Decisión: 🟡 Por ratificar (D-01) · ❓ orden perfil/vacante (P-CTA-09) · Código: 🟠 Parcial (HZ-39)

## 4. Preguntas abiertas de este dominio

P-CTA-01 a P-CTA-10 en [`preguntas-abiertas.md`](preguntas-abiertas.md#cuentas).

## 5. Hallazgos relacionados

HZ-01, HZ-05, HZ-06, HZ-07, HZ-08, HZ-10, HZ-11, HZ-14, HZ-20, HZ-21, HZ-31, HZ-32, HZ-37, HZ-38,
HZ-39, HZ-41 en [`hallazgos.md`](hallazgos.md).

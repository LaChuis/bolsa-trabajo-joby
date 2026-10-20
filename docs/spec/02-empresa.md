# 02 · Empresa

Onboarding, verificación por la escuela, estados de la empresa y qué puede hacer en cada uno.

## Resumen

- La **máquina de estados está bien implementada** y coincide con el acuerdo previo D-05.
- Solo una empresa `APROBADA` puede publicar vacantes y decidir candidatos; se valida en el servidor.
- El problema es **lo que pasa alrededor** cuando una empresa deja de estar aprobada: sus postulantes
  quedan sin respuesta (HZ-27), sigue viendo CVs y escribiendo por chat (HZ-28), y sus vacantes pueden
  seguir visibles (HZ-29, HZ-30).

## 1. Cómo funciona hoy

### 1.1 Onboarding — `src/actions/perfilEmpresa.ts`, `src/app/empresa/perfil-empresa/editar/paso-1..3`
1. Se registra (ver `01-cuentas.md`) y nace en `SIN_ENVIAR`.
2. Completa el perfil en 3 pasos. El avance se calcula en `src/lib/perfilEmpresa.ts`:

| Requisito | Peso |
|---|---|
| Base (cuenta creada) | 5 % |
| Razón social + RFC | 10 % |
| Estado y municipio | 10 % |
| Contacto autorizado (declaración) | 10 % |
| Descripción | 25 % |
| Logo | 15 % |
| Fotos de la empresa | 15 % |
| CSF adjunta | 10 % |

3. **Enviar a revisión exige el 100 %** (`perfilEmpresa.ts:501-503`) y la CSF adjunta. ❓ El acuerdo
   D-04 dice que logo, descripción y fotos son datos públicos, no de verificación (P-EMP-01).
4. Al enviar pasa a `PENDIENTE`. ⚠️ No se avisa a los admins (P-NOT-04).

### 1.2 Verificación por el admin — `src/actions/adminEmpresas.ts`
La matriz de `src/lib/transicionesEmpresa.ts:9-19`:

| Origen | Destino | Actor | Requisito | Efectos |
|---|---|---|---|---|
| `SIN_ENVIAR` / `REQUIERE_CAMBIOS` | `PENDIENTE` | Empresa | Perfil 100 % + CSF | Solo cambia el estado |
| `PENDIENTE` | `APROBADA` | Admin | CSF validada + datos legales + contacto autorizado | Correo por cola (HZ-02). ⚠️ No registra qué admin aprobó (HZ-36) |
| `PENDIENTE` | `REQUIERE_CAMBIOS` | Admin | Motivo | Borra la CSF; historial; correo |
| `PENDIENTE` | `RECHAZADA` | Admin | Motivo | Borra la CSF; historial; correo |
| `APROBADA` | `REQUIERE_CAMBIOS` | Admin | Motivo | Invalida la CSF. ⚠️ **No pausa vacantes** (HZ-29) |
| `APROBADA` | `SUSPENDIDA` | Admin | Motivo | Vacantes `ABIERTA` → `PAUSADA`. Postulaciones, reservas y chat intactos. Correo solo a la empresa |
| `RECHAZADA` / `SUSPENDIDA` | `PENDIENTE` | Admin | Motivo | Exige nueva CSF. No reabre vacantes |

❌ No existen: suspender o rechazar desde `REQUIERE_CAMBIOS` o `SIN_ENVIAR` (HZ-34), eliminar o
desactivar la empresa.

El dictamen de la CSF (`revisarConstanciaFiscal`) no cambia el estado ni avisa a la empresa (HZ-35).

### 1.3 Qué puede hacer la empresa en cada estado

| Acción | SIN_ENVIAR | PENDIENTE | REQUIERE_CAMBIOS | APROBADA | RECHAZADA | SUSPENDIDA |
|---|---|---|---|---|---|---|
| Iniciar sesión y ver su panel | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Editar su perfil | ✅ | ✅ | ✅ | ❌ (ni el logo) | ❌ | ❌ |
| Crear, reabrir o extender vacantes | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| Editar texto de vacantes existentes | ✅ ⚠️ | ✅ ⚠️ | ✅ ⚠️ | ✅ | ✅ ⚠️ | ✅ ⚠️ |
| Ver candidatos y CVs | ✅ ⚠️ | ✅ ⚠️ | ✅ ⚠️ | ✅ | ✅ ⚠️ | ✅ ⚠️ |
| Decidir candidatos / concluir selección | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| Cerrar recepción de una vacante | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Escribir en conversaciones existentes | ✅ ⚠️ | ✅ ⚠️ | ✅ ⚠️ | ✅ | ✅ ⚠️ | ✅ ⚠️ |
| Perfil público visible | ✅ ⚠️ | ✅ ⚠️ | ✅ ⚠️ | ✅ | ✅ ⚠️ | ✅ ⚠️ |

⚠️ = probablemente no debería poder (HZ-28, HZ-30, HZ-42). ❓ P-EMP-03, P-EMP-06.

## 2. Reglas

### RN-EMP-01 · Solo una empresa aprobada puede publicar vacantes y decidir candidatos
Decisión: 🟡 Por ratificar · Código: ✅ Cumple
Evidencia: `vacantes.ts:158-160`, `postulaciones.ts:451,545`

### RN-EMP-02 · El registro de empresa acepta correos de cualquier dominio
Decisión: 🟢 Aprobada (DEC-005) · Código: ❌ No cumple (HZ-01)

### RN-EMP-03 · Para enviar a revisión se exigen solo los datos de verificación
Decisión: 🟢 Aprobada (DEC-015) · Código: ❌ No cumple (hoy exige el 100 %, con logo, descripción y fotos)
- Datos de verificación (D-04): razón social, RFC, estado y municipio **elegidos por la empresa**,
  contacto autorizado y CSF.
- Hoy la ubicación cuenta como capturada por los valores por defecto de la base ("Quintana Roo",
  "Othón P. Blanco"); debe exigirse que la empresa la elija.
- Aprobar ya exige exactamente estos datos (`src/actions/adminEmpresas.ts:87-98`).

### RN-EMP-04 · Las transiciones de estado siguen la matriz acordada
Decisión: 🟡 Por ratificar (D-05) · ❓ estados faltantes (P-ADM-02) · Código: ✅ Cumple

### RN-EMP-05 · Todo rechazo, solicitud de cambios, suspensión o reactivación lleva motivo visible para la empresa
Decisión: 🟡 Por ratificar (D-05) · Código: ✅ Cumple

### RN-EMP-06 · La empresa recibe aviso de cada cambio de estado
Decisión: 🟡 Por ratificar · Código: ❌ No cumple (solo correo por cola, HZ-02; sin aviso en la app)

### RN-EMP-07 · Una empresa no aprobada no ve datos de candidatos ni les escribe
Decisión: 🟢 Aprobada (correcciones: DEC-019 · suspendida: DEC-026) · Código: ❌ No cumple (HZ-28)
- **En REQUIERE_CAMBIOS después de haber estado aprobada:** puede ver a sus candidatos y rechazarlos;
  no puede aceptar ni elegir. ❓ Detalles: si puede pasar a EN_REVISION y si puede seguir escribiendo
  por chat.
- **SUSPENDIDA:** no ve CVs ni expedientes; el chat queda de solo lectura para ambos; no comenta ni da
  "me gusta" en comunidad.
- **Sin haber sido aprobada** (SIN_ENVIAR, PENDIENTE, RECHAZADA sin historial): no tiene candidatos.

### RN-EMP-08 · Cuando una empresa deja de estar aprobada, sus vacantes dejan de recibir postulaciones y de mostrarse
Decisión: 🟢 Aprobada (correcciones: DEC-019 · suspendida: DEC-026) · Código: 🟠 Parcial (suspender pausa; correcciones no, HZ-29; la vacante destacada por enlace o QR se sigue mostrando, HZ-30)
- **Dado** una empresa APROBADA con vacantes ABIERTA
- **Cuando** el admin la regresa a REQUIERE_CAMBIOS
- **Entonces** sus vacantes ABIERTA pasan a PAUSADA
- **Cuando** la reaprueban
- **Entonces** sus vacantes siguen PAUSADA y la empresa las reabre a mano

### RN-EMP-09 · Cuando una empresa deja de estar aprobada, sus postulantes reciben una respuesta
Decisión: 🟢 Aprobada (DEC-019, DEC-023, DEC-026) · Código: ⬜ No existe (HZ-27)
- **Correcciones (DEC-019):** la empresa puede rechazar a sus candidatos; los demás esperan con aviso
  neutro hasta que la reaprueben.
- **Suspendida (DEC-026):** todos sus candidatos en proceso, de cualquier vacante, quedan congelados con
  aviso neutro. Si la suspensión se levanta antes de 30 días, continúan; si no, pasan a RECHAZADA con
  mensaje neutro y aviso. Si la empresa ya había concluido una selección, ese cierre termina.
- **Rechazada (DEC-023) o desactivada (DEC-011):** sus candidatos en proceso pasan a RECHAZADA con
  mensaje neutro y aviso, de inmediato.

### RN-EMP-10 · Levantar una suspensión regresa a APROBADA; reabrir un rechazo, a correcciones
Decisión: 🟢 Aprobada (DEC-022) · Código: ❌ No cumple (hoy ambas vuelven a PENDIENTE y se borra la CSF validada)
- **Dado** una empresa SUSPENDIDA
- **Cuando** el admin levanta la suspensión con un motivo
- **Entonces** vuelve a APROBADA sin pedir otra CSF y sus procesos congelados continúan
- **Dado** una empresa RECHAZADA
- **Cuando** el admin la reabre con un motivo
- **Entonces** pasa a REQUIERE_CAMBIOS, ve el motivo en su panel y debe subir una CSF nueva
- En ningún caso se reabren vacantes solas; la empresa las reabre a mano.

### RN-EMP-11 · Una empresa aprobada puede editar sus datos públicos sin volver a revisión
Decisión: 🟢 Aprobada (DEC-017) · Código: ❌ Hoy todo bloqueado (D-05)
- **Dado** una empresa APROBADA
- **Cuando** cambia descripción, logo, banner, fotos, sitio web, redes o teléfono
- **Entonces** se guarda sin volver a revisión
- **Y** no puede eliminar el logo ni dejar la descripción vacía (solo reemplazarlos)
- Razón social, RFC, estado, municipio y contacto autorizado no los edita; cambian regresando a
  REQUIERE_CAMBIOS (RN-EMP-08 / P-EMP-04)

### RN-EMP-12 · La CSF es privada, se elimina al revisarla y su revisión queda en un historial
Decisión: 🟢 Aprobada (DEC-021) · Código: 🟠 Parcial (se borra al revisar; no se borra si nunca se envía; el resultado se sobrescribe; no se registra quién descarga)
- Solo los admins la descargan, por `/api/admin/empresas/[id]/constancia-fiscal`, y queda registrado
  quién y cuándo.
- Se elimina al registrar la revisión. Una CSF subida y nunca enviada se elimina a los 30 días.
- Cada revisión (quién, cuándo, resultado) queda en un historial que no se sobrescribe; el archivo no
  se conserva.
- No se pide renovarla periódicamente; solo cuando el admin la pide o cambian RFC o razón social.
- El aviso de privacidad (`src/app/aviso-de-privacidad/page.tsx:115-118`) debe describir esto;
  Vinculación lo valida.

### RN-EMP-13 · El admin aprueba exactamente lo que revisó
Decisión: 🟢 Aprobada (DEC-016) · Código: ❌ No cumple (la empresa puede editar o cambiar la CSF durante `PENDIENTE`, HZ-35)
- **Dado** una empresa en PENDIENTE
- **Entonces** no puede editar su perfil ni reemplazar la CSF
- **Si** necesita corregir algo, el admin la regresa a REQUIERE_CAMBIOS

### RN-EMP-15 · Para publicar vacantes la empresa debe tener logo y descripción
Decisión: 🟢 Aprobada (DEC-015; no se pueden quitar después, DEC-017) · Código: ⬜ No existe (crear vacante solo exige APROBADA, `src/actions/vacantes.ts:160-164`)
- **Dado** una empresa aprobada sin logo o sin descripción
- **Cuando** intenta publicar una vacante
- **Entonces** se le pide completarlos primero

### RN-EMP-16 · El correo de la cuenta lo cambia la empresa con verificación; el nombre comercial, solo el admin
Decisión: 🟢 Aprobada (DEC-018) · Código: ⬜ No existe (nadie puede cambiar correo ni nombre comercial)
- **Cambio planeado:** la empresa escribe su contraseña, recibe un código en el correo nuevo y se avisa
  al correo anterior; la persona nueva declara que está autorizada.
- **Acceso perdido:** el admin cambia el correo tras confirmar con la empresa.
- **Nombre comercial:** solo el admin.
- Al cambiar el correo: se cierran las sesiones anteriores y se redirigen o cancelan los correos
  pendientes (`OutboxEvento.destinatarioEmail`) y los enlaces de recuperación (`PasswordResetToken.email`).
- Todo cambio queda en el historial de la empresa.

### RN-EMP-17 · El estudiante ve un aviso neutro cuando la empresa no puede avanzar su proceso
Decisión: 🟢 Aprobada (correcciones: DEC-019 · suspendida: DEC-026) · Código: ⬜ No existe (solo la etiqueta "Convocatoria pausada")
- **Dado** una postulación cuya vacante se pausó porque la empresa está en correcciones
- **Entonces** el estudiante ve: "La empresa está actualizando su información con la UT. Por ahora la
  vacante no recibe postulaciones; tu postulación sigue activa."
- **Suspendida:** "La empresa no está disponible por ahora. Si no se resuelve en 30 días, tu postulación
  se cerrará y te avisaremos."
- Nunca se muestra ni se envía al navegador el motivo que escribió el admin (HZ-04).

### RN-EMP-18 · Una discrepancia en la CSF regresa la empresa a correcciones con motivo
Decisión: 🟢 Aprobada (DEC-020) · Código: ❌ No cumple (el dictamen no cambia el estado ni avisa, HZ-35)
- **Dado** una empresa en PENDIENTE con su CSF sin revisar
- **Cuando** el admin registra una discrepancia escribiendo qué no coincide
- **Entonces** la empresa pasa a REQUIERE_CAMBIOS, ve ese motivo en su panel y recibe aviso
- **Y** el motivo queda en el historial de la empresa

### RN-EMP-19 · El rechazo no deja candidatos sin respuesta y la empresa sabe a quién acudir
Decisión: 🟢 Aprobada (DEC-023) · Código: ❌ No cumple (rechazar no toca vacantes ni postulaciones; sin enlace de contacto)
- **Dado** una empresa que se rechaza con candidatos en proceso (posible si antes estuvo aprobada)
- **Entonces** sus vacantes se cierran y sus postulaciones en proceso pasan a RECHAZADA con un mensaje
  neutro, con aviso al estudiante
- La empresa rechazada no puede reenviar su solicitud; su panel enlaza al Centro de ayuda
- El modal del admin no dice "veredicto final" sin aclarar que la escuela puede reabrirla

### RN-EMP-14 · El perfil público de una empresa solo se muestra si está aprobada
Decisión: ❓ Abierta (P-EMP-06) · Código: ❌ No cumple (HZ-30)

## 3. Preguntas abiertas de este dominio

P-EMP-01 a P-EMP-09 en [`preguntas-abiertas.md`](preguntas-abiertas.md#empresa).

## 4. Hallazgos relacionados

HZ-01, HZ-27, HZ-28, HZ-29, HZ-30, HZ-34, HZ-35, HZ-36, HZ-42 en [`hallazgos.md`](hallazgos.md).

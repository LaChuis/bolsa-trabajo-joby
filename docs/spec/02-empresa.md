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

### RN-EMP-03 · Para enviar a revisión se exigen los datos de verificación
Decisión: ❓ Abierta (P-EMP-01) · Código: 🟠 Hoy exige además logo, descripción y fotos
Datos de verificación (D-04): razón social, RFC, estado/municipio, contacto autorizado y CSF.

### RN-EMP-04 · Las transiciones de estado siguen la matriz acordada
Decisión: 🟡 Por ratificar (D-05) · ❓ estados faltantes (P-ADM-02) · Código: ✅ Cumple

### RN-EMP-05 · Todo rechazo, solicitud de cambios, suspensión o reactivación lleva motivo visible para la empresa
Decisión: 🟡 Por ratificar (D-05) · Código: ✅ Cumple

### RN-EMP-06 · La empresa recibe aviso de cada cambio de estado
Decisión: 🟡 Por ratificar · Código: ❌ No cumple (solo correo por cola, HZ-02; sin aviso en la app)

### RN-EMP-07 · Una empresa no aprobada no ve datos de candidatos ni les escribe
Decisión: ❓ Abierta (P-EMP-03) · Código: ❌ No cumple (HZ-28)

### RN-EMP-08 · Cuando una empresa deja de estar aprobada, sus vacantes dejan de recibir postulaciones y de mostrarse
Decisión: ❓ Abierta (P-EMP-03, P-EMP-04) · Código: 🟠 Parcial (suspender pausa; correcciones no, HZ-29; el perfil público sigue mostrando vacantes, HZ-30)

### RN-EMP-09 · Cuando una empresa deja de estar aprobada, sus postulantes reciben una respuesta
Decisión: ❓ Abierta (P-EMP-03, P-ADM-03) · Código: ⬜ No existe (HZ-27)

### RN-EMP-10 · Reactivar una empresa la devuelve a revisión con nueva CSF
Decisión: 🟡 Por ratificar (D-05) · ❓ suspensiones temporales (P-EMP-05) · Código: ✅ Cumple
Reactivar **no** reabre vacantes.

### RN-EMP-11 · Una empresa aprobada puede editar sus datos públicos sin volver a revisión
Decisión: ❓ Abierta (P-EMP-02) · Código: ❌ Hoy todo bloqueado (D-05)

### RN-EMP-12 · La CSF es privada y se elimina al registrar el resultado de la revisión
Decisión: 🟡 Por ratificar (D-04) · ❓ P-EMP-09 · Código: ✅ Cumple
Solo se descarga por la ruta de administración; se conserva dictamen, fecha y revisor.

### RN-EMP-13 · El admin aprueba exactamente lo que revisó
Decisión: ❓ Abierta (P-EMP-07) · Código: ❌ No cumple (la empresa puede editar o cambiar la CSF durante `PENDIENTE`, HZ-35)

### RN-EMP-14 · El perfil público de una empresa solo se muestra si está aprobada
Decisión: ❓ Abierta (P-EMP-06) · Código: ❌ No cumple (HZ-30)

## 3. Preguntas abiertas de este dominio

P-EMP-01 a P-EMP-09 en [`preguntas-abiertas.md`](preguntas-abiertas.md#empresa).

## 4. Hallazgos relacionados

HZ-01, HZ-27, HZ-28, HZ-29, HZ-30, HZ-34, HZ-35, HZ-36, HZ-42 en [`hallazgos.md`](hallazgos.md).

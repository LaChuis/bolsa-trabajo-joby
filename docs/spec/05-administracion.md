# 05 · Administración (la escuela)

Qué puede controlar Vinculación desde el panel de administración y qué le falta.

## Resumen

- La escuela **solo administra empresas** (revisión, aprobación, rechazo, correcciones, suspensión,
  reactivación). Esa parte está bien construida.
- **No puede administrar estudiantes, vacantes ni postulaciones**, ni desactivar cuentas (HZ-44,
  HZ-32).
- Cuando suspende a una empresa, **no tiene cómo resolver** las postulaciones que quedan abiertas
  (HZ-27).

## 1. Cómo funciona hoy

### 1.1 Roles — `src/lib/permisosAdmin.ts` (acuerdo D-09)

| Permiso | ADMIN | SUPERADMIN |
|---|---|---|
| Ver dashboard | ✅ | ✅ |
| Revisar, aprobar, rechazar, suspender, reactivar empresas | ✅ | ✅ |
| Descargar y dictaminar la CSF | ✅ | ✅ |
| Ver y resolver moderación (comunidad) | ✅ | ✅ |
| Ver y editar configuración | ❌ | ✅ |
| Crear y editar admins | ❌ | ✅ (⬜ no hay pantalla; solo el script `seed-admin.ts`) |

⚠️ `/admin/configuracion` no consulta estos permisos: un ADMIN normal ve la lista de admins (HZ-19).

### 1.2 Pantallas — `src/app/admin/(dashboard)`

| Ruta | Qué hace |
|---|---|
| `/admin` | Tarjetas de resumen. "Vacantes activas" enlaza a `#` (no existe el módulo) |
| `/admin/empresas` | Lista por pestaña de estado. Sin paginación (HZ-18) |
| `/admin/empresas/[id]` | Expediente y asistente de revisión (`RevisionWizardClient.tsx`) |
| `/admin/moderacion` | Reportes de comunidad. No aparece en el menú; varias acciones no tienen efecto (HZ-26) |
| `/admin/configuracion` | Listado de admins |
| `/admin/completar-perfil` | Obligatorio si el admin no tiene nombre |

### 1.3 Acciones sobre empresas
Ver la matriz en [`02-empresa.md`](02-empresa.md), sección 1.2.
Cada acción (excepto aprobar) exige motivo, deja historial (`HistorialComunicacion`) y encola un
correo para la empresa. ⚠️ La aprobación no registra al admin y reactivar borra quién dictaminó la CSF
(HZ-36).

### 1.4 Lo que no existe
- ⬜ Gestión de estudiantes (ver, suspender, dar de baja, corregir matrícula o estatus).
- ⬜ Gestión de vacantes (ver todas, despublicar una vacante problemática).
- ⬜ Gestión de postulaciones (resolver las de una empresa suspendida).
- ⬜ Desactivar o dar de baja empresas o admins.
- ⬜ Aviso a los admins cuando una empresa envía su expediente.

## 2. Reglas

### RN-ADM-01 · Solo los admins revisan y cambian el estado de las empresas
Decisión: 🟡 Por ratificar · Código: ✅ Cumple

### RN-ADM-02 · Las acciones de configuración y gestión de admins son exclusivas del superadmin (D-09)
Decisión: 🟡 Por ratificar (D-09) · ❓ P-ADM-04 · Código: 🟠 Parcial (HZ-19)

### RN-ADM-03 · El admin puede suspender o rechazar una empresa desde cualquier estado
Decisión: ❓ Abierta (P-ADM-02) · Código: ❌ No cumple (HZ-34)

### RN-ADM-04 · Al suspender una empresa, sus postulaciones abiertas se resuelven según una regla definida
Decisión: 🟢 Aprobada (DEC-026; regla completa en RN-EMP-09) · Código: ⬜ No existe (HZ-27)
Quedan congeladas con aviso; si la suspensión no se levanta en 30 días, el sistema las cierra con
mensaje neutro. El admin no tiene que resolverlas a mano.

### RN-ADM-05 · La escuela puede desactivar cuentas de estudiantes y empresas
Decisión: 🟢 Aprobada (DEC-011; qué significa en RN-CTA-11) · ❓ desde qué pantalla (P-ADM-01) · Código: ⬜ No existe (HZ-32)

### RN-ADM-06 · La escuela puede despublicar una vacante
Decisión: ❓ Abierta (P-ADM-01) · Código: ⬜ No existe (HZ-44)

### RN-ADM-07 · Toda decisión administrativa queda auditada (quién, cuándo, qué, motivo)
Decisión: ❓ Abierta (P-ADM-06) · Código: 🟠 Parcial (HZ-36)

### RN-ADM-08 · Los admins se enteran de las empresas pendientes de revisión
Decisión: ❓ Abierta (P-NOT-04) · Código: 🟠 Solo como conteo en el panel; sin aviso

## 3. Preguntas abiertas de este dominio

P-ADM-01 a P-ADM-07 en [`preguntas-abiertas.md`](preguntas-abiertas.md#administración).

## 4. Hallazgos relacionados

HZ-18, HZ-19, HZ-26, HZ-27, HZ-32, HZ-34, HZ-36, HZ-44 en [`hallazgos.md`](hallazgos.md).

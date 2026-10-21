# 07 · Matriz de eventos: ¿qué le pasa al estudiante?

La pregunta central del MVP: cuando ocurre algo con una empresa, una vacante o una cuenta, **¿qué
pasa con las postulaciones y qué se entera cada persona?**

Columnas:
- **Hoy:** comportamiento verificado en el código (`develop` @ `3b8c1da`).
- **Aviso:** si el estudiante se entera hoy.
- **Estado:** ✅ resuelto · 🟠 confuso o incompleto · 🔴 la postulación queda sin respuesta o el
  comportamiento no está definido.
- **Propuesta:** recomendación para decidir; ❓ con la pregunta que la resuelve. **No es una regla
  aprobada**, salvo cuando dice **Decidido (DEC-…)**.

## Eventos de la empresa

| Evento | Hoy | Aviso | Estado | Propuesta |
|---|---|---|---|---|
| Admin **aprueba** | Puede publicar y decidir; no queda registro de quién aprobó | Correo por cola | 🟠 | **Decidido (DEC-050):** se mantiene y queda en la bitácora quién aprobó |
| Admin **rechaza** (desde PENDIENTE) | Si antes estuvo aprobada (pasó por correcciones), puede tener **vacantes abiertas y candidatos esperando**; rechazar no los toca | No | 🔴 | **Decidido (DEC-023):** sus candidatos en proceso pasan a RECHAZADA con mensaje neutro y aviso; definitivo salvo reapertura |
| Admin **pide cambios** a una empresa aprobada | Vacantes siguen ABIERTA: salen del catálogo pero siguen en recomendaciones, enlaces/QR y el muro, con "Postular" que falla; la empresa no puede decidir; sigue viendo CVs; el estudiante no ve ninguna marca | No | 🔴 | **Decidido (DEC-019):** vacantes pausadas; puede ver, marcar EN_REVISION, rechazar y chatear, no aceptar; aviso neutro al estudiante |
| Admin **suspende** | Vacantes abiertas → pausadas; postulaciones abiertas **nadie las puede resolver** (salvo cierres que ya estaban en marcha); reservas confirmables; la empresa sigue viendo CVs, escribiendo por chat y comentando | No | 🔴 | **Decidido (DEC-026):** congela 30 días todos sus candidatos en proceso con aviso neutro; sin CVs ni chat; al día 30 se cierran con mensaje neutro y aviso |
| Admin **reactiva** | Vuelve a PENDIENTE y se borra la CSF validada; vacantes siguen pausadas; la empresa no ve el motivo ni que falta la CSF | No | 🟠 | **Decidido (DEC-022):** suspendida → APROBADA y todo continúa; rechazada → REQUIERE_CAMBIOS con nueva CSF |
| Empresa **se da de baja** | ⬜ No existe. Un borrado manual eliminaría en cascada vacantes y postulaciones | — | 🔴 | **Decidido (DEC-012):** no hay baja en el MVP; la empresa lo pide a la escuela, que la desactiva |
| Admin **desactiva** la empresa | ⬜ No existe | — | 🔴 | **Decidido (DEC-011):** no entra, sesiones cortadas, perfil oculto, vacantes cerradas y postulantes en proceso a RECHAZADA con mensaje neutro y aviso (manda sobre una suspensión, DEC-026) · desde la ficha de la empresa (DEC-045) |

## Eventos de la vacante

| Evento | Hoy | Aviso | Estado | Propuesta |
|---|---|---|---|---|
| Empresa **pausa** | Postulaciones siguen evaluables | No | 🟠 | **Decidido (DEC-033):** se mantiene como la forma de dejar de recibir y seguir evaluando · sin aviso; el estudiante ve la etiqueta en su postulación (DEC-054) |
| **Vence** la fecha límite | Postulaciones siguen "en proceso"; VENCIDA solo se marca si la empresa abre su panel; la fecha límite no tiene máximo | No | 🔴 | **Decidido (DEC-031, DEC-032):** recordatorios a la empresa a los 15 días y 3 días antes; al día 30, RECHAZADA con mensaje de Joby y aviso; fecha límite máxima de 90 días |
| Empresa **cierra recepción** | Postulaciones siguen "en proceso"; irreversible | No | ⚫ | **Decidido (DEC-033):** se retira; para dejar de recibir y seguir evaluando se usa "Pausar" |
| Empresa **concluye selección** | Pendientes → RECHAZADA **solo si corre el cron** (no corre) | Solo si corre el cron | 🔴 | **Decidido (DEC-033):** pasa a llamarse "Cerrar vacante" y resuelve a los pendientes en la misma operación, con aviso |
| **Se cubren las plazas** | Igual que concluir; cuenta solo plazas confirmadas | Solo si corre el cron | ⚫ | **Decidido (DEC-024, DEC-025):** se retiran las plazas y el número de plazas; la empresa concluye |
| Empresa **edita** la vacante | Puede cambiar sueldo, modalidad y ubicación aunque haya postulantes; el estudiante ve la vacante actual, no las condiciones con las que postuló (HZ-62) | No | 🔴 | **Decidido (DEC-034):** con postulantes no cambian las condiciones; exige empresa aprobada |
| Empresa **elimina** la vacante | Solo si no tiene historial; el botón aparece aunque falle | — | 🟠 | **Decidido (DEC-035):** mantener; ocultar el botón cuando no se pueda; exige empresa aprobada |
| Admin **retira** la vacante | ⬜ No existe; solo puede suspender a toda la empresa | — | 🔴 | **Decidido (DEC-046):** con motivo; la vacante queda CERRADA sin poder reabrirse; pendientes a RECHAZADA con "La vacante ya no está disponible. Te invitamos a seguir postulando" y aviso; seleccionados sin cambio; la empresa ve el motivo |

## Eventos de la postulación

| Evento | Hoy | Aviso | Estado | Propuesta |
|---|---|---|---|---|
| Estudiante **postula** | La empresa la ve a los 5 min; el aviso a la empresa depende del cron | Confirmación en pantalla | 🟠 | **Decidido (DEC-038):** se mantienen los 5 minutos de gracia · la empresa ve el aviso en su campana al terminar la gracia y recibe un resumen diario por correo (DEC-053) |
| Estudiante **se retira** | Solo dentro de 5 min | — | ✅ | **Decidido (DEC-038):** se mantiene: solo dentro de 5 min |
| Empresa **abre el expediente** | Pasa a VISTA | Visible en su historial | ✅ | **Decidido (DEC-030):** el estudiante sigue viendo "Vista" |
| Empresa **acepta** | Reserva de 3 días + invitación de chat + experiencia laboral (HZ-61); aviso "¡Felicidades! Has sido seleccionado/a" | En la app | 🟠 | **Decidido (DEC-024, DEC-030):** "Seleccionada" es el final y significa que la empresa quiere continuar; aviso genérico "La empresa quiere continuar contigo y te contactará" + mensaje obligatorio de la empresa; no crea experiencia laboral; la empresa ve correo y teléfono, sin chat automático (DEC-037) |
| Estudiante **no confirma** la reserva | Vence; la postulación sigue "Seleccionada" | No | ⚫ | Desaparece al retirar las plazas (DEC-024) |
| Estudiante **declina** la plaza | La postulación sigue "Seleccionada"; la empresa no lo ve en su tabla | — | ⚫ | Desaparece: si el seleccionado se arrepiente se resuelve fuera de la app (DEC-024) |
| Empresa **rechaza** | RECHAZADA con mensaje (obligatorio en el servidor, sin indicarlo en el formulario) | En la app | 🟠 | **Decidido (DEC-040):** mensaje opcional; si no escribe, texto predeterminado respetuoso |

## Eventos de la cuenta del estudiante

| Evento | Hoy | Aviso | Estado | Propuesta |
|---|---|---|---|---|
| Estudiante **se da de baja** | **Todas sus postulaciones se borran**; plazas liberadas | La empresa solo si tenía plaza | 🟠 | **Decidido (DEC-009):** las que estaban en proceso pasan a CANCELADA ("el estudiante se dio de baja") y se conservan; si estaba seleccionado se avisa a la empresa (DEC-024) |
| Estudiante **reactiva** su cuenta | Las postulaciones borradas no vuelven | — | 🟠 | **Decidido (DEC-009):** puede reactivar durante 15 días; las canceladas siguen canceladas |
| Admin **desactiva** al estudiante | ⬜ No existe | — | 🔴 | **Decidido (DEC-011):** no entra, sesiones cortadas, perfil oculto; postulaciones en proceso a CANCELADA y aviso a la empresa si estaba seleccionado · desde la sección de Estudiantes (DEC-045) |
| Pasan 15 días de la baja | El borrado definitivo no ocurre (cron sin programar) | — | 🟠 | **Decidido (DEC-010):** la cuenta se borra; sus postulaciones se conservan como "Estudiante dado de baja" (DEC-009) |

## Conclusión

Hoy, **el único camino que da una respuesta clara al estudiante es que una empresa aprobada lo acepte
o lo rechace a mano.** Todos los 🔴 se resuelven con las mismas tres decisiones:

1. Qué significa "aceptada" (P-POS-01) → ✅ DEC-024, DEC-030.
2. Cómo se cierra una vacante y qué pasa con los pendientes (P-VAC-01, P-VAC-02) → ✅ DEC-031, DEC-033.
3. Qué pasa con los procesos de una empresa que deja de estar aprobada (P-EMP-03, P-ADM-03) → ✅ DEC-019,
   DEC-023, DEC-026, DEC-029.

Las tres están decididas (2026-10-20); falta implementarlas, empezando por la tarea automática diaria
(HZ-02), de la que dependen DEC-026 y DEC-031.

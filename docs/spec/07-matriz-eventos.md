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
| Admin **aprueba** | Puede publicar y decidir | — | ✅ | Mantener |
| Admin **rechaza** (desde PENDIENTE) | Normalmente no tiene vacantes | — | ✅ | Mantener |
| Admin **pide cambios** a una empresa aprobada | Vacantes siguen visibles con botón "Postular" que falla; la empresa no puede decidir; sigue viendo CVs | No | 🔴 | Pausar vacantes; ¿puede seguir evaluando? ❓ P-EMP-04 |
| Admin **suspende** | Vacantes abiertas → pausadas; postulaciones abiertas **nadie las puede resolver**; reservas confirmables; la empresa sigue viendo CVs y escribiendo por chat | No | 🔴 | Bloquear CVs y chat; el admin cierra los procesos con mensaje neutro y aviso ❓ P-EMP-03, P-ADM-03 |
| Admin **reactiva** | Vuelve a PENDIENTE con nueva CSF; vacantes siguen pausadas | No | 🟠 | ❓ P-EMP-05 |
| Empresa **se da de baja** | ⬜ No existe. Un borrado manual eliminaría en cascada vacantes y postulaciones | — | 🔴 | **Decidido (DEC-012):** no hay baja en el MVP; la empresa lo pide a la escuela, que la desactiva |
| Admin **desactiva** la empresa | ⬜ No existe | — | 🔴 | **Decidido (DEC-011):** no entra, sesiones cortadas, perfil oculto, vacantes cerradas y postulantes con respuesta ❓ cómo: P-EMP-03 · pantalla: P-ADM-01 |

## Eventos de la vacante

| Evento | Hoy | Aviso | Estado | Propuesta |
|---|---|---|---|---|
| Empresa **pausa** | Postulaciones siguen evaluables | No | 🟠 | Mantener; ¿avisar? ❓ P-NOT-03 |
| **Vence** la fecha límite | Postulaciones siguen "en proceso"; VENCIDA solo se marca si la empresa abre su panel | No | 🔴 | Cierre automático a N días con rechazo neutro ❓ P-VAC-02 |
| Empresa **cierra recepción** | Postulaciones siguen "en proceso"; irreversible | No | 🔴 | Una sola acción "Cerrar vacante" que resuelve a todos ❓ P-VAC-01 |
| Empresa **concluye selección** | Pendientes → RECHAZADA **solo si corre el cron** (no corre) | Solo si corre el cron | 🔴 | Resolver en la misma operación ❓ P-NOT-02 |
| **Se cubren las plazas** | Igual que concluir; cuenta solo plazas confirmadas | Solo si corre el cron | 🔴 | ❓ P-POS-01, P-VAC-05 |
| Empresa **edita** la vacante | El estudiante conserva las condiciones originales (snapshot) | No | ✅ | ❓ ¿avisar si cambian condiciones? P-VAC-03 |
| Empresa **elimina** la vacante | Solo se permite si no tiene postulaciones | — | ✅ | Mantener |
| Admin **despublica** la vacante | ⬜ No existe | — | 🔴 | ❓ P-ADM-01 |

## Eventos de la postulación

| Evento | Hoy | Aviso | Estado | Propuesta |
|---|---|---|---|---|
| Estudiante **postula** | La empresa la ve a los 5 min; el aviso a la empresa depende del cron | Confirmación en pantalla | 🟠 | Aviso inmediato a la empresa ❓ P-POS-02 |
| Estudiante **se retira** | Solo dentro de 5 min | — | 🟠 | Mientras no esté resuelta ❓ P-POS-02 |
| Empresa **abre el expediente** | Pasa a VISTA | Visible en su historial | ✅ | ❓ ¿mostrar "vista" al estudiante? P-POS-05 |
| Empresa **acepta** | Reserva de 3 días + invitación de chat | En la app | 🟠 | Aceptada = plaza ocupada ❓ P-POS-01 |
| Estudiante **no confirma** la reserva | Vence; la postulación sigue "Seleccionada" | No | 🔴 | ❓ P-POS-01 |
| Estudiante **declina** la plaza | La postulación sigue "Seleccionada"; la empresa no lo ve en su tabla | — | 🟠 | ❓ P-POS-01 |
| Empresa **rechaza** | RECHAZADA con mensaje | En la app | ✅ | Mantener; ¿mensaje obligatorio? ❓ P-POS-04 |

## Eventos de la cuenta del estudiante

| Evento | Hoy | Aviso | Estado | Propuesta |
|---|---|---|---|---|
| Estudiante **se da de baja** | **Todas sus postulaciones se borran**; plazas liberadas | La empresa solo si tenía plaza | 🟠 | **Decidido (DEC-009):** las que estaban en proceso pasan a CANCELADA ("el estudiante se dio de baja") y se conservan; plaza liberada con aviso |
| Estudiante **reactiva** su cuenta | Las postulaciones borradas no vuelven | — | 🟠 | **Decidido (DEC-009):** puede reactivar durante 15 días; las canceladas siguen canceladas |
| Admin **desactiva** al estudiante | ⬜ No existe | — | 🔴 | **Decidido (DEC-011):** no entra, sesiones cortadas, perfil oculto; postulaciones en proceso a CANCELADA y plaza liberada con aviso · pantalla: P-ADM-01 |
| Pasan 15 días de la baja | El borrado definitivo no ocurre (cron sin programar) | — | 🟠 | **Decidido (DEC-010):** la cuenta se borra; sus postulaciones se conservan como "Estudiante dado de baja" (DEC-009) |

## Conclusión

Hoy, **el único camino que da una respuesta clara al estudiante es que una empresa aprobada lo acepte
o lo rechace a mano.** Todos los 🔴 se resuelven con las mismas tres decisiones:

1. Qué significa "aceptada" (P-POS-01).
2. Cómo se cierra una vacante y qué pasa con los pendientes (P-VAC-01, P-VAC-02).
3. Qué pasa con los procesos de una empresa que deja de estar aprobada (P-EMP-03, P-ADM-03).

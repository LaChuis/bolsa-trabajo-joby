# 06 · Notificaciones y procesos automáticos

Avisos dentro de la app, correos y tareas programadas (cron).

## Resumen

- Hay **dos canales**: aviso en la app (la campana) y correo (hoy Resend; se cambia a ZeptoMail, DEC-066).
- Los correos de **cuenta** (código de verificación, recuperación, baja) y los de **chat** se envían
  directo y funcionan.
- Los correos del **flujo** (postulación, decisión, estado de la empresa) van a una cola que procesa un
  cron. **Ningún cron está programado**, así que esos correos no salen (HZ-02).
- Solo el estudiante tiene campana; los avisos para la empresa y el admin se guardan y nadie los ve
  (HZ-72).
- **Decidido (2026-10-21):** los correos salen al momento y una tarea diaria hace lo programado
  (DEC-052); qué va por correo (DEC-053); los eventos intermedios solo se ven en la postulación
  (DEC-054); cada solicitud de empresa y cada consulta de soporte avisan a los admins (DEC-055,
  DEC-056); se quitan los interruptores de alertas (DEC-057); la campana de la empresa cuenta las
  postulaciones nuevas al abrirla (DEC-068) y las postulaciones en gracia se resuelven al cerrar la
  vacante, sin esperar a la tarea diaria (DEC-067).

## 1. Cómo funciona hoy

### 1.1 Canales

| Canal | Mecanismo | ¿Funciona hoy? |
|---|---|---|
| Correo directo | `sendEmail` (`src/lib/mail.ts:16-101`), al momento, fuera de transacciones | ✅ Si `RESEND_API_KEY` está configurada (sin ella, Resend falla al cargar el módulo) |
| Aviso en la app | Tabla `Notificacion` (`prisma/schema.prisma:435-452`), creada en la misma operación | ✅ Solo el estudiante tiene dónde verlo |
| Correo por cola | Tabla `OutboxEvento` → tarea diaria (`/api/cron/diaria`) | 🟠 Sale una vez al día, a la 1:00 de Chetumal (KAN-28); el envío al momento es KAN-29 (HZ-02) |

- Remitente: `Joby <no-reply@jobychetumal.online>` (`mail.ts:37`); el registro de empresa usa otro
  cliente y otra plantilla (`registroEmpresa.ts:11,181-244`).
- La plantilla inserta título y mensaje sin escapar HTML (`mail.ts:59-67`, HZ-71). No hay versión en
  texto plano ni enlace para darse de baja.
- No pude verificar qué planes de Vercel y Resend usa Joby. Plan gratuito de Resend: 100 correos al día
  y 3,000 al mes, compartidos por todos los correos. Se cambia a ZeptoMail, de pago por uso (DEC-066).

### 1.2 Dónde ve cada rol sus avisos

| Rol | Hoy |
|---|---|
| Estudiante | Campana con contador (últimos 10, consulta cada 30 s, `CampanaNotificaciones.tsx`) y página `/notificaciones` (20 por página; sus filtros solo cubren comunidad) |
| Empresa | ❌ Sin campana ni página (`DashboardShellEmpresa.tsx`); `/notificaciones` le muestra "Error cargando perfil" (HZ-72) |
| Admin | ❌ Igual (HZ-68, HZ-72) |
| App móvil | ❌ Sin campana; push "Próximamente" |

Los avisos nunca se borran, salvo al borrar al usuario.

### 1.3 Mapa de avisos

| Evento | Destinatario | En la app | Correo |
|---|---|---|---|
| Registro / reenvío de código | Quien se registra | — | Directo ✅ |
| Recuperar contraseña | Usuario | — | Directo ✅ |
| Cambio de contraseña, nombre o carrera; baja; reactivación | Estudiante | — | Directo ✅ |
| Estudiante seleccionado se da de baja | Empresa | ✅ «Una persona seleccionada ya no está disponible» (KAN-34) | — (RN-NOT-03) |
| Empresa envía a revisión | Admins | ⬜ | ⬜ |
| Admin aprueba, rechaza, pide cambios, suspende, reactiva | Empresa | ⬜ (rechazo, cambios, suspensión y reactivación quedan en su historial; aprobar no) | Cola ❌ |
| Estudiante postula | Empresa | **Solo al procesar la cola** ❌ | Cola ❌ |
| Empresa abre el expediente | Estudiante | ⬜ (solo cambia el estado) | ⬜ |
| Empresa pone en revisión, selecciona o rechaza | Estudiante | ✅ Con el mensaje de la empresa o, en revisión y rechazo, el predeterminado (KAN-41) | Cola, sin nombres internos de estados (KAN-41). Al seleccionar: «Una empresa quiere continuar contigo» (provisional) con «La empresa quiere continuar contigo y te contactará para los siguientes pasos.» y el mensaje de la empresa |
| ~~Estudiante confirma o declina la plaza~~ · ~~Reserva vence~~ | — | ⚫ Retirado (DEC-024, KAN-41) | — |
| Empresa cierra la vacante ("Cerrar vacante") | Estudiantes pendientes, también en su gracia | ✅ Al momento (KAN-50) | Cola: sale con la tarea diaria hasta el ticket 4 |
| Cupo cubierto | Estudiantes no seleccionados | ⚫ Retirado (KAN-41); solo los trabajos encolados antes | Cola |
| Vacante pausada o vencida | Postulantes | ⬜ | ⬜ |
| Empresa suspendida o devuelta a correcciones | Sus postulantes | ⬜ | ⬜ |
| Mensaje de chat | Otro participante | Solo aviso en tiempo real | Directo, **uno por mensaje** si no lo leyó en el último minuto (`chat/mensajes.ts:203-249`, HZ-70) |
| Comunidad (reacción, comentario, respuesta, compartido, seguimiento) | Autor | ✅ (empresa sin campana) | ⬜ |
| Experiencias (recordatorio de acreditación, insignia) | Empresa / estudiante | ✅ | Cola ❌ |
| Consulta del Centro de ayuda | Admins | Se crea, sin campana (HZ-68) | ⬜ |
| Vacante nueva afín | Estudiante | Código sin usar (HZ-73) | Código sin usar |

### 1.4 Procesos automáticos (cron)

| Ruta | Qué hace | Protegida con | ¿Programada? |
|---|---|---|---|
| `/api/cron/diaria` | La tarea diaria (RN-NOT-09, KAN-28): corre sus trabajos en orden, cada uno por lotes y sin tope, y responde cuántos procesó y cuántos fallaron | `GET` con `Authorization: Bearer CRON_SECRET` (lo envía Vercel Cron) | ✅ `vercel.json`: `0 6 * * *` (06:00 UTC, 1:00 de Chetumal; en el plan Hobby, dentro de esa hora) |

Sustituye a `/api/cron/process-outbox` (25 correos, 25 postulaciones de **una** vacante y 25 reservas por
corrida) y a `/api/cron/cleanup-users` (el primer error cortaba el lote), que nunca se programaron.

| Orden | Trabajo | Qué toca |
|---|---|---|
| 1 | `registrosSinVerificar` | Borra `User` (y su `Estudiante` o `Empresa`) sin verificar 7 días después del último código (RN-CTA-05) |
| 2 | `cuentasProgramadas` | Borra las cuentas cuyo último día para reactivar ya pasó: la baja programada cae antes de hoy (DEC-010, DEC-081). Lo que se conserva queda sin autor (DEC-080, KAN-34) |
| 3 | `vacantesVencidas` | `Vacante` ABIERTA o PAUSADA con fecha límite anterior a hoy → VENCIDA (RN-VAC-04) |
| 4 | `cierresPorLotes` | Termina cada `TrabajoCierre` pendiente (cupo cubierto y empresa desactivada); "Cerrar vacante" ya no encola nada (KAN-50) |
| — | ~~`reservasVencidas`~~ | Se quitó con KAN-41: ya no hay reservas de plaza (DEC-024) |
| 5 | `recordatoriosSinRespuesta` | Encola el correo a la empresa los días 15 y 27 después de la fecha límite (RN-VAC-07) |
| 6 | `cierresSinRespuesta` | El día 30, `Postulacion` pendiente → RECHAZADA con mensaje de Joby, aviso y correo (RN-VAC-07) |
| 7 | `correos` | Envía la cola `OutboxEvento` con `sendEmail`, incluido lo que encolaron los trabajos anteriores |

- Cada trabajo procesa todo lo pendiente por lotes de 100; si un elemento falla, lo anota en los logs y
  sigue; si un trabajo falla, los demás corren igual. Puede correr dos veces seguidas sin duplicar nada.
- La corrida tiene 50 segundos; los trabajos 1 a 7 se detienen a los 40 para dejar 10 a los correos. Si
  se agota, la respuesta (`completa: false`) y los logs lo dicen, y la siguiente corrida sigue.
- La cola espera 3, 9 y 27 minutos entre intentos y al cuarto fallo marca `ERROR`
  (`outboxProcessor.ts:142-156`); con una corrida al día, cada corrida reintenta una vez lo que falló.
- Procesos que todavía dependen de una acción de usuario: vencer invitaciones de chat (al intentar
  aceptarlas).
- No hay manejo de zona horaria: todo depende de la del servidor (decidido: hora de Chetumal, DEC-061).

❓ Puede existir un programador externo fuera del repositorio; hay que confirmarlo con el equipo.

### 1.5 Preferencias

`User.aceptaNotificacionesEmpleo` (`schema.prisma:130`) se fija solo al registrarse, con los
interruptores "Alertas inteligentes de vacantes afines" (estudiante) y "Avisos sobre candidatos
altamente calificados" (empresa), que vienen activados (`registro/page.tsx:131,141`). Ninguna pantalla
lo cambia después y solo lo lee código que nunca se ejecuta (`matchingNotificaciones.ts:87`, HZ-73).

## 2. Reglas

### RN-NOT-01 · Nada que el usuario espera al momento depende de la tarea diaria
Decisión: 🟢 Aprobada (DEC-052) · Código: ❌ No cumple (HZ-02)
- Los correos se envían justo después de la acción; si fallan, la tarea diaria los reintenta.
- Los avisos en la app y los cierres que hace una persona ocurren en la misma operación.

### RN-NOT-02 · Los avisos dentro de la app se crean en el momento del evento
Decisión: 🟢 Aprobada (DEC-052, DEC-053, DEC-068) · Código: 🟠 Parcial (la de "postulación nueva" depende de la cola)
El aviso de una postulación nueva no lo crea ninguna tarea programada: al abrir su panel, la campana de
la empresa hace una consulta y cuenta las postulaciones cuya ventana de gracia ya terminó (DEC-038) y
que no ha visto (DEC-068). Una postulación cancelada dentro de la gracia nunca aparece. Tampoco una que ya
recibió «No seleccionada», por ejemplo porque la empresa cerró la vacante durante esa gracia: la cola descarta
su aviso de «nueva postulación» (`outboxProcessor.ts`, KAN-50).

### RN-NOT-03 · Qué avisos van por correo
Decisión: 🟢 Aprobada (DEC-053) · Código: 🟠 Implementado vía cola; la tarea diaria la envía una vez al día y el envío al momento es KAN-29 (HZ-02)

| Destinatario | Por correo | Solo en la campana |
|---|---|---|
| Estudiante | Cuenta; "Seleccionada"; "No seleccionada" por cualquier causa | "En revisión" |
| Empresa | Cambios de su cuenta; vacante retirada por la escuela; recordatorios de candidatos sin respuesta; resumen diario de postulaciones nuevas (solo si hubo) | Todo lo demás |
| Admins | Cada solicitud de empresa y cada consulta del Centro de ayuda (DEC-055, DEC-056) | — |

### RN-NOT-04 · El estudiante recibe aviso cuando su postulación se cierra; lo demás se ve en la postulación
Decisión: 🟢 Aprobada (DEC-054) · Código: 🟠 Solo cuando la empresa decide
Pausa, vencimiento, correcciones y suspensión se muestran como etiqueta o mensaje neutro en su
postulación, sin aviso.

### RN-NOT-05 · Cada solicitud de empresa avisa por correo a todos los admins
Decisión: 🟢 Aprobada (DEC-055) · Código: ⬜ No existe
Se envía al enviar o reenviar la solicitud, junto con un aviso en la campana del panel admin.

### RN-NOT-06 · Los correos de cuenta (verificación, recuperación) se envían al momento
Decisión: 🟢 Aprobada (DEC-053) · Código: ✅ Cumple

### RN-NOT-07 · En el MVP no hay preferencias de correo ni interruptores de alertas
Decisión: 🟢 Aprobada (DEC-057) · Código: ❌ No cumple (los interruptores siguen en el registro, HZ-73)
Los correos de cuenta y de la postulación siempre se envían.

### RN-NOT-08 · La empresa y el admin tienen campana en su panel
Decisión: 🟢 Aprobada (DEC-053, DEC-055, DEC-068) · Código: ⬜ No existe (HZ-72)
La campana de la empresa cuenta las postulaciones nuevas al abrirla (consulta al abrir, sin tarea
programada; RN-NOT-02, DEC-068).

### RN-NOT-09 · Una tarea diaria hace lo que ninguna persona dispara
Decisión: 🟢 Aprobada (DEC-052, DEC-061, DEC-067) · Código: 🟠 Parcial (la tarea, su programación y sus primeros trabajos existen desde KAN-28; KAN-38 y KAN-37 agregaron los suyos; faltan los de KAN-34 y KAN-43)
- Corre una vez al día y procesa todo lo pendiente.
- Hace: purga de registros sin verificar (DEC-006), borrado de cuentas dadas de baja (DEC-010), borrado
  de CSF nunca enviadas (DEC-021), cierre de procesos de empresas suspendidas (DEC-026), vacantes
  vencidas con recordatorios y cierre (DEC-031), resumen diario a las empresas (DEC-053) y reintento de
  correos fallidos.
- No resuelve las postulaciones en gracia de una vacante cerrada o retirada: se resuelven en el momento
  del cierre (DEC-067).
- Corre entre la 1:00 y las 2:00 a.m. de Chetumal; un plazo de N días se cumple en la primera corrida
  cuya fecha sea igual o posterior a la de inicio más N días (DEC-061, RN-GEN-04).
- **Implementado (KAN-28):** `/api/cron/diaria` y `vercel.json`, con la purga de registros sin
  verificar, el borrado de cuentas dadas de baja, las vacantes vencidas con recordatorios y cierre, los
  cierres por lotes y el envío y reintento de la cola (tabla de la sección 1.4). Las reservas vencidas se
  quitaron con KAN-41.
- **Implementado (KAN-38):** el borrado de las CSF nunca enviadas a los 30 días (`constanciasSinEnviar`,
  RN-EMP-12) y el de los cambios de correo sin confirmar a las 48 horas (`cambiosCorreoVencidos`, RN-EMP-16).
- **Falta:** el cierre de procesos de empresas suspendidas (KAN-37) y el resumen diario a las empresas
  (KAN-43). Cada uno se agrega a la lista de `src/lib/tareaDiaria/ejecutarTareaDiaria.ts`.

### RN-NOT-10 · Las consultas del Centro de ayuda llegan a una bandeja del panel admin
Decisión: 🟢 Aprobada (DEC-056) · Código: ❌ No cumple (HZ-68)
Con el correo de quien escribió, para responderle; se pueden marcar como atendidas. Cada consulta
avisa por correo y en la campana a todos los admins.

### RN-NOT-11 · Cada mensaje de chat no leído en el último minuto manda un correo
Decisión: ❓ Abierta (P-GEN-05: el chat se define al completar el MVP; antes DEC-053) · Código: 🟠 Parcial (compartir un documento crea un mensaje sin correo, `src/actions/chat/documentos.ts:259`; el envío corre sin esperar el resultado, `src/actions/chat/mensajes.ts:203`, y no está verificado que termine en Vercel)
Riesgo aceptado mientras exista: no tiene límite y, con ZeptoMail (DEC-066), cada correo se paga (HZ-70).

## 3. Preguntas abiertas de este dominio

P-NOT-01 a P-NOT-05 en [`preguntas-abiertas.md`](preguntas-abiertas.md#notificaciones): todas
respondidas (2026-10-21).

## 4. Hallazgos relacionados

HZ-02, HZ-12, HZ-38, HZ-68, HZ-70, HZ-71, HZ-72 y HZ-73 en [`hallazgos.md`](hallazgos.md).

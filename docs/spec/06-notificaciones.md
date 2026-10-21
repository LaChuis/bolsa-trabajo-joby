# 06 · Notificaciones y procesos automáticos

Avisos dentro de la app, correos y tareas programadas (cron).

## Resumen

- Hay **dos canales**: notificación en la app (inmediata, dentro de la misma operación) y correo.
- Los correos de **cuenta** (código de verificación, recuperación, baja) se envían directo y funcionan.
- Los correos del **flujo** (postulación, decisión, estado de la empresa, plaza) van a una cola que
  procesa un cron. **Ningún cron está programado**, así que esos correos no salen (HZ-02).
- Tres efectos de negocio también dependen del cron: avisar a la empresa de una postulación nueva,
  rechazar a los pendientes al concluir una selección y vencer reservas.

## 1. Cómo funciona hoy

### 1.1 Canales

| Canal | Mecanismo | ¿Funciona hoy? |
|---|---|---|
| Correo directo | `sendEmail` / Resend, al momento | ✅ Si `RESEND_API_KEY` está configurada |
| Notificación en la app | Tabla `Notificacion`, creada dentro de la transacción | ✅ |
| Correo por cola | Tabla `OutboxEvento` → `/api/cron/process-outbox` | ❌ Nada ejecuta el cron (HZ-02) |

### 1.2 Mapa de avisos del flujo principal

| Evento | Destinatario | En la app | Correo |
|---|---|---|---|
| Registro / reenvío de código | Quien se registra | — | Directo ✅ |
| Recuperar contraseña | Usuario | — | Directo ✅ |
| Estudiante se da de baja | Empresas donde postuló | ✅ | Cola ❌ |
| Empresa envía a revisión | Admins | ⬜ | ⬜ |
| Admin aprueba, rechaza, pide cambios, suspende, reactiva | Empresa | ⬜ (solo historial en su panel) | Cola ❌ |
| Estudiante postula | Empresa | **Solo al procesar la cola** ❌ | Cola ❌ |
| Empresa pone en revisión, acepta o rechaza | Estudiante | ✅ | Cola ❌ |
| Empresa acepta (oferta de plaza) | Estudiante | ✅ | Cola ❌ |
| Estudiante confirma o declina la plaza | Empresa | ✅ | Cola ❌ |
| Reserva vence | Empresa | Solo si corre el cron o el estudiante intenta responder tarde ❌ | Cola ❌ |
| Concluir selección / cupo cubierto | Estudiantes no seleccionados | Solo si corre el cron ❌ | Cola ❌ |
| Vacante pausada, vencida o con recepción cerrada | Postulantes | ⬜ | ⬜ |
| Empresa suspendida o devuelta a correcciones | Sus postulantes | ⬜ | ⬜ |

### 1.3 Procesos automáticos (cron)

| Ruta | Qué hace | Protegida con | ¿Programada? |
|---|---|---|---|
| `/api/cron/process-outbox` | Envía la cola de correos, crea la notificación de "postulación nueva", procesa los cierres por lotes (25 por corrida) y vence reservas | `Authorization: Bearer CRON_SECRET` | ❌ No hay `vercel.json` ni otro programador (HZ-02) |
| `/api/cron/cleanup-users` | Borra las cuentas cuya baja venció | `Authorization: Bearer CRON_SECRET` | ❌ |

❓ Puede existir un programador externo fuera del repositorio; hay que confirmarlo con el equipo.

## 2. Reglas

### RN-NOT-01 · Ningún efecto de negocio depende de un proceso programado
Decisión: ❓ Abierta (P-NOT-02) · Código: ❌ No cumple (HZ-02)
Resolver postulaciones, ocupar plazas o avisar a la empresa debe ocurrir en la misma operación que
lo causa. El cron solo puede encargarse de reintentar correos o tareas de limpieza.

### RN-NOT-02 · Los avisos dentro de la app se crean en el momento del evento
Decisión: 🟡 Por ratificar · Código: 🟠 Parcial (la de "postulación nueva" depende de la cola)

### RN-NOT-03 · Los eventos importantes también se envían por correo
Decisión: ❓ Abierta (P-NOT-01) · Código: 🟠 Implementado vía cola, sin ejecutarse (HZ-02)

### RN-NOT-04 · El estudiante recibe aviso de cualquier cambio que afecte su postulación
Decisión: ❓ Abierta (P-NOT-03) · Código: 🟠 Solo cuando la empresa decide; no en pausas, cierres, vencimientos ni suspensiones

### RN-NOT-05 · Los admins reciben aviso cuando una empresa envía su expediente
Decisión: ❓ Abierta (P-NOT-04) · Código: ⬜ No existe

### RN-NOT-06 · Los correos de cuenta (verificación, recuperación) se envían al momento
Decisión: 🟡 Por ratificar · Código: ✅ Cumple

### RN-NOT-07 · El estudiante decide si recibe correos de oportunidades
Decisión: ❓ Abierta (P-NOT-05) · Código: 🟠 Existe el consentimiento `aceptaNotificacionesEmpleo`; su uso no se verificó

## 3. Preguntas abiertas de este dominio

P-NOT-01 a P-NOT-05 en [`preguntas-abiertas.md`](preguntas-abiertas.md#notificaciones).

## 4. Hallazgos relacionados

HZ-02 y HZ-68 (las consultas del Centro de ayuda llegan como aviso a los admins, que no tienen dónde
verlo) en [`hallazgos.md`](hallazgos.md).

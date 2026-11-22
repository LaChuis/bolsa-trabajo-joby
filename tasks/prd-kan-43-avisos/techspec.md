# Techspec · KAN-43 · Campana para la empresa y el admin, y qué avisos van por correo

Ver el [PRD](prd.md). Respuestas del PM del 2026-11-22.

## Base de datos (`kan43_resumen_postulaciones`)

| Cambio | Para qué |
|---|---|
| `Empresa.resumenPostulacionesHasta DateTime?` | El instante hasta el que ya contó el resumen diario: cada postulación sale en un solo resumen, y si un día no corre la tarea, el siguiente resumen la incluye. A las empresas que ya existen se les pone la hora de la migración, para que el primer resumen no cuente postulaciones viejas |

La tarea diaria la actualiza con SQL directo para no mover `Empresa.updatedAt`, que usan las revisiones de
concurrencia y la columna «Fecha Act.» del panel. La migración va entre `BEGIN` y `COMMIT` y se aplica en el 28.

## Avisos en la campana (`src/lib/notificaciones/avisos.ts`)

- `avisarEnCampana(tx, avisos)`: crea uno o varios avisos (`Notificacion`, tipo GENERAL) y sube la revisión de la
  bandeja de cada destinatario, en la misma transacción.
- `adminsQueRecibenAvisos(tx)`: los usuarios con rol ADMIN y cuenta ACTIVA (PM: no los desactivados ni los que
  todavía no crean su contraseña).

## Campana

- `CampanaNotificaciones.tsx`:
  - `NotificacionesBellRoot` recibe `rutaTodas` (por defecto `/notificaciones`);
  - si la bandeja trae `postulacionesNuevas`, muestra arriba una fila por vacante (hasta 5) y las suma al
    contador; abrirla lleva a los candidatos de esa vacante;
  - los enlaces que no son rutas de Joby (los `mailto:` de las consultas de soporte) se abren con el navegador,
    no con el router (`abrirEnlaceNotificacion`, también en la lista).
- `DashboardShellEmpresa.tsx` y `DashboardShellAdmin.tsx`: campana en la barra de celular y en una barra superior
  en computadora, como el estudiante.
- `/api/notificaciones/bandeja`: si la cuenta es de una empresa que puede ver a sus candidatos
  (`permisosEmpresa(...).verCandidatos`), agrega `postulacionesNuevas`.
- `src/lib/notificaciones/postulacionesNuevas.ts` · `contarPostulacionesSinAbrir(empresaId, ahora)`:
  - postulaciones de sus vacantes en ENVIADA, con la gracia terminada (`editableHasta <= ahora`) y con estudiante;
  - agrupa por vacante (`groupBy`) y ordena de más a menos;
  - devuelve el total y las vacantes con su id ofuscado y su título.
- Páginas «Ver todas»:
  - `/empresa/notificaciones` (con las postulaciones sin abrir arriba) y `/admin/notificaciones`;
  - la lista sale de `leerNotificaciones` (`src/lib/notificaciones/listaNotificaciones.ts`), que también usa la del
    estudiante.
- `(dashboard)/layout.tsx`: si quien entra no tiene perfil de estudiante, la empresa va a `/empresa/inicio` y el
  admin a `/admin`, en lugar de «Error cargando perfil».

## Postulaciones nuevas

- `postularAction` ya no encola `POSTULACION_DISPONIBLE`.
- `outboxProcessor.ts`: los `POSTULACION_DISPONIBLE` que quedaron en la cola se marcan OMITIDO sin aviso ni correo.
  Se quitan el aviso que creaba la cola y la espera hasta el fin de la gracia.

## Resumen diario (`src/lib/tareaDiaria/resumenPostulaciones.ts`)

- Trabajo `resumenPostulaciones`, después de `cierresSinRespuesta` y antes de `correos`.
- Interruptor `resumenPostulaciones` (`INTERRUPTOR_RESUMEN_POSTULACIONES`), encendido si la variable no existe.
  Apagado, el trabajo no hace nada.
- Toma las empresas con cuenta ACTIVA que tienen alguna postulación en ENVIADA con la gracia terminada. Por cada una,
  en una transacción con la empresa bloqueada:
  - si no puede ver a sus candidatos (suspendida), no se manda y no se mueve la marca;
  - cuenta, por vacante, las postulaciones en ENVIADA cuya gracia terminó después de la marca y hasta el inicio
    de la corrida;
  - si no hay ninguna, mueve la marca y no manda nada;
  - si hay, encola el correo (`RESUMEN_POSTULACIONES`, clave `resumen-postulaciones:<empresa>:<fecha>`) y mueve la
    marca. Si la clave ya existe (segunda corrida del mismo día), no mueve la marca: lo nuevo sale al día siguiente.

## Cambios de la cuenta de la empresa (`adminEmpresas.ts`)

- `encolarNotificacionEmpresa` deja también el aviso en la campana, con el título y el mensaje del correo y enlace a
  `/empresa/inicio`. La usan aprobar, rechazar, pedir correcciones, la constancia que no coincide, pedir cambios a
  una aprobada, suspender y reactivar.
- Propuesta: el recordatorio de candidatos sin respuesta (`candidatosSinRespuesta.ts`, solo si se encoló) y el
  cambio de nombre comercial (`nombreComercial.ts`) dejan también su aviso.

## Solicitudes de empresa (`enviarSolicitudVerificacion`)

- En la misma transacción que la fecha y la bitácora, por cada admin activo:
  - un aviso en la campana con enlace a `/admin/empresas/<id>`;
  - un correo en la cola (`SOLICITUD_EMPRESA`, clave `solicitud-empresa:<empresa>:<instante del envío>:<admin>`).
- El texto dice «envió» si venía de SIN_ENVIAR y «reenvió» si venía de correcciones.

## Correos que se quitan

- «En revisión» (`cambiarEstatusPostulacionAction`): solo se encola el correo de «No seleccionada».
- Acreditación (`acreditaciones.ts`): el recordatorio a la empresa y la insignia al estudiante se quedan solo con su
  aviso en la campana.

## Encontrado al implementar

- **HZ-112:** el enlace «Revisar candidatos» del recordatorio usaba otro codificador de ids y no abría la vacante.
  `rutaCandidatosVacante` (`src/lib/vacanteUrls.ts`) usa el de la página; lo usan el recordatorio, su aviso, las
  postulaciones sin abrir y `vacanteEliminacion.ts`.
- **Decisión de la empresa** (`ModalCambiarEstatusCandidato.tsx`): el mensaje decía «Visible en su portal y por email»
  también para «En revisión»; ahora dice «(Visible en su portal)» y, al seleccionar o rechazar, «(Visible en su portal
  y por correo)».

## Registro

- `registro/page.tsx`: sin las dos tarjetas de alertas.
- `esquemas.ts`, `registro.ts` y `registroEmpresa.ts` ya no leen ni guardan `aceptaNotificacionesEmpleo`; la columna
  queda en su valor por defecto (`false`).

## Pruebas

- **Unitarias:**
  - `avisarEnCampana` y `adminsQueRecibenAvisos`;
  - `contarPostulacionesSinAbrir` y la bandeja de una empresa (incluida la suspendida);
  - la campana: filas de postulaciones, contador sumado, «Ver todas» por rol y enlaces `mailto:`;
  - el resumen: interruptor apagado, sin postulaciones, con postulaciones, suspendida y segunda corrida;
  - cada cambio de estado de la empresa deja su aviso;
  - la solicitud avisa a cada admin activo;
  - «En revisión» sin correo y «No seleccionada» con correo;
  - acreditación sin correos;
  - el registro sin interruptores.
- **Integración (PostgreSQL):**
  - la campana cuenta una postulación solo al terminar su gracia y la deja de contar al abrirla; la cancelada nunca;
  - el resumen cuenta una vez cada postulación y no mueve `updatedAt`;
  - la solicitud deja un aviso y un correo por admin activo y ninguno al desactivado.
- **Migración:** en una base desechable con datos anteriores.

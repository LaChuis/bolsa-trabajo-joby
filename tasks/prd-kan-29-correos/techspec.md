# Techspec · KAN-29 · Correos: que salgan al momento, con ZeptoMail y sin código HTML inseguro

Ver el [PRD](prd.md). Respuestas del PM del 2026-11-23. Sin cambios en la base.

## Plantilla (`src/lib/correo/plantilla.ts`)

- `escaparHtml(texto)`: reemplaza `& < > " '`.
- `armarCorreo(opciones)` devuelve `{ html, texto }`:
  - escapa el título, el mensaje, el texto del botón y el código; el mensaje conserva sus saltos de línea con
    `white-space: pre-line`, como hoy;
  - el código opcional (`codigo`) va en un recuadro grande, como la plantilla de empresa;
  - colores por `type` y pie con el año de Chetumal, como hoy;
  - `texto`: el título, el mensaje, el código, «Texto del botón: dirección» y el pie, sin HTML.
- `enlaceDeJoby(url)`:
  - una ruta relativa se arma con `urlDeLaApp()`;
  - una dirección completa solo vale si su origen es el de Joby: `NEXT_PUBLIC_APP_URL`,
    `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL` o, si no hay ninguna, `http://localhost:3000`;
  - si no vale, devuelve `null`, el correo sale sin botón y queda un aviso en el registro del servidor.

## Envío (`src/lib/correo/zeptomail.ts`)

- `POST` a `ZEPTOMAIL_API_URL`, o `https://cpaas.zoho.com/v1.1/email` si no se define.
  - Encabezados: `Authorization: Zoho-enczapikey <ZEPTOMAIL_TOKEN>`, `Content-Type` y `Accept: application/json`.
  - Si la clave ya trae el prefijo `Zoho-enczapikey`, se usa tal cual: la consola de Zoho la muestra así en sus
    ejemplos.
- **Cuerpo:**
  - `from` (`CORREO_REMITENTE` o `no-reply@jobychetumal.online`, nombre «Joby»);
  - `to: [{ email_address: { address } }]`;
  - `subject`, `htmlbody` y `textbody`;
  - `track_opens` y `track_clicks` en `false`;
  - `idempotency_key` si se pasa.
- **La clave antiduplicados** de Zoho admite hasta 100 caracteres y recomienda un UUID. La cola manda uno derivado del
  SHA-256 de su `claveDeduplicacion`, con forma de UUID versión 5: el mismo correo siempre lleva la misma.
  - Si Zoho responde «Duplicate idempotency key» (`SM_158`), el correo ya salió y se toma como enviado.
- **Respuesta:**
  - 2xx: `{ success: true, id: request_id }`;
  - otra cosa: `{ success: false, error }` con el estado HTTP y el mensaje de Zoho. Zoho usa tres formas de error
    (`error.details[]`, `data.message` y `details[]`), y se leen las tres.
- **Espera máxima:** 15 segundos (`AbortSignal.timeout`).
- La clave nunca se escribe en el registro del servidor ni en los errores.

## `sendEmail` (`src/lib/mail.ts`)

- Misma firma que hoy, más `codigo?`. Arma el correo con la plantilla y lo envía con ZeptoMail.
- **Sin `ZEPTOMAIL_TOKEN`:**
  - fuera de producción, escribe en la terminal el destinatario, el asunto y el texto, y responde `success`, así en
    local se ve el código;
  - en producción, responde `{ success: false, error: "Falta ZEPTOMAIL_TOKEN: …" }`. El correo de la cola queda
    pendiente con ese error.
- Ningún cliente se crea al cargar el módulo, así que el build no necesita claves (HZ-87).
- `src/instrumentation-node.ts`: en producción, si falta `ZEPTOMAIL_TOKEN`, avisa en el registro al arrancar. No
  detiene el servidor: sin correo, Joby sigue funcionando.

## Al momento (`src/lib/notificaciones/envioAlMomento.ts`)

- `enviarCorreosEnCola(presupuestoMs = 20 s)`: pide lotes de 25 a `procesarOutboxEventos` hasta que un lote sale
  incompleto o se acaba el tiempo.
  - Un correo que falla vuelve a la cola con 3 minutos de espera, así que la misma vuelta no lo repite.
  - Lo que no alcance lo manda la tarea diaria.
- `enviarCorreosAlMomento()`: registra `enviarCorreosEnCola` con `after()`.
  - Fuera de una petición (scripts o pruebas), `after()` lanza; se ignora y la tarea diaria lo manda.
  - Se llama junto a cada `outboxEvento.create`/`createMany` fuera de la tarea diaria. `after()` corre después de la
    respuesta, cuando la transacción ya terminó. Si la transacción se deshizo, no hay nada que mandar.
- **Puntos que encolan:**
  - postulaciones (estatus, selección, oferta de plaza y cierre de vacante);
  - decisiones del admin sobre empresas;
  - solicitud de empresa;
  - retiro de vacante;
  - consultas del Centro de ayuda;
  - matrícula;
  - cambio de correo y de nombre comercial;
  - desactivación.
- **La tarea diaria** (`src/lib/tareaDiaria/*`) ya manda al final lo que encola (`reintentarCorreos`), así que no lo
  llama.
- **Prueba de guardia:** recorre `src` y falla si un archivo que encola correos no llama a `enviarCorreosAlMomento`,
  salvo la tarea diaria.
- `outboxProcessor.ts` arma las rutas relativas con `urlDeLaApp()` y pasa la clave antiduplicados ya con forma de UUID.

## Registro (HZ-96)

- `cascadasCuenta.ts` gana `deshacerRegistroSinCodigo(usuarioId, otpExpiresAt)`:
  - el mismo borrado que `eliminarCuentaNoVerificada`, pero sin exigir que el código haya vencido;
  - solo borra si la cuenta sigue `PENDIENTE` y con el mismo `otpExpiresAt`, es decir, si nadie la tocó.
- **`registrarEstudiante` y `registrarEmpresa`:**
  1. crean la cuenta;
  2. mandan el código con `sendEmail` (código en recuadro, botón «Ir a verificar mi cuenta»);
  3. si el envío falla, deshacen el registro y responden `NO_SE_ENVIO_CODIGO`;
  4. solo con el código enviado ponen la cookie del registro pendiente y llevan a la pantalla del código.
- El estudiante ya no va a la pantalla con `warning=mail_failed`.
- Se quitan las instancias de Resend de los dos archivos.
- `reenviarCodigo` también manda el código en recuadro.

## Otros

- **`solicitudEmpresa.ts`:** el nombre comercial vuelve al cuerpo del correo a los admins.
- **`matchingNotificaciones.ts` y `chat/mensajes.ts`:** la dirección sale de `urlDeLaApp()`, sin
  `https://jobychetumal.online` escrito.
- **Paquete y variables:**
  - `npm uninstall resend`;
  - `.env.example` cambia `RESEND_API_KEY` por `ZEPTOMAIL_TOKEN`, `ZEPTOMAIL_API_URL` y `CORREO_REMITENTE`;
  - se actualizan el README, `CLAUDE.md` y las reglas que nombran Resend.
- **Producción (ticket 28):** poner `ZEPTOMAIL_TOKEN` en Vercel y quitar `RESEND_API_KEY`.

## Textos (provisionales)

- **Registro, error:** «No pudimos enviar el código a tu correo. Revisa que esté bien escrito e inténtalo de nuevo.»
  (aprobado por el PM en la pregunta).
- **Código de empresa:**
  - título «Verifica tu cuenta de empresa»;
  - el mensaje de la plantilla anterior, con «Este código expira automáticamente en 15 minutos.».
- **Correo a los admins por solicitud:** «La empresa «Nombre» envió su solicitud de verificación. Revísala en el panel
  de administración de Joby.»

## Pruebas

- **Unitarias:**
  - plantilla: escapado de cada texto (RN-NOT-01, HZ-71), saltos de línea, código en recuadro, texto plano y colores;
  - `enlaceDeJoby`: relativa, mismo origen, otro origen, `javascript:` y `mailto:`;
  - ZeptoMail: cuerpo y encabezados, prefijo de la clave, clave antiduplicados, éxito, errores de Zoho en sus tres
    formas, duplicado tomado como enviado, red caída y tiempo agotado;
  - `sendEmail` sin clave en local y en producción, sin que aparezca la clave en ningún mensaje;
  - `enviarCorreosAlMomento` dentro y fuera de una petición, y `enviarCorreosEnCola` por lotes y con presupuesto;
  - prueba de guardia de los puntos que encolan;
  - registros:
    - con el código enviado, cookie y pantalla del código;
    - con el envío fallido, registro deshecho y sin cookie;
  - `reenviarCodigo` con código en recuadro;
  - correo a los admins con el nombre.
- **Integración (PostgreSQL):**
  - al cerrar una vacante con 30 candidatos, `enviarCorreosEnCola` manda los 30 correos, no un lote de 25;
  - un correo que falla queda pendiente con su error y la tarea diaria lo reenvía;
  - `deshacerRegistroSinCodigo` borra el registro recién creado y libera el correo y la matrícula; si la cuenta ya
    cambió, no borra.

# 08 · Transversal: zona horaria y funciones extra

Reglas que cruzan todos los dominios (zona horaria) y el estado de las funciones fuera del núcleo
(registro → la escuela verifica empresas → la empresa publica → el estudiante postula → la empresa
decide).

## Resumen

- **Zona horaria (DEC-061):** todo se calcula en hora de Chetumal (`America/Cancun`) y la fecha límite
  incluye el día completo. Desde KAN-27 el código lo cumple con un solo módulo de fechas (RN-GEN-04).
- **Funciones extra (DEC-058):** el reloj, las suscripciones y el CV con IA tienen un interruptor
  (variable de entorno) que viene encendido; las demás no tienen (RN-GEN-01, RN-GEN-02).

| Estado | Funciones |
|---|---|
| Activas en el MVP | Perfil público `/p` (DEC-059), generador de CV sin IA, app móvil con `/api/v1`, pantalla TV, CV con IA (entre lo último, DEC-060) |
| Se congelan con interruptor | Reloj, suscripciones |
| Se quedan como están; se definen después | Comunidad, chat, testimonios, experiencias e insignias, recomendaciones de vacantes |

## 1. Zona horaria — cómo funciona hoy

Verificado el 2026-11-03 (KAN-27).

- Un solo módulo de fechas, `src/lib/fechasChetumal.ts`, en `America/Cancun`: fecha de hoy y de mañana
  en Chetumal, fin del día de una fecha, la regla de la fecha límite y el formato. Sirve igual en el
  servidor y en el navegador; el resultado no depende de `TZ`.
- **Fecha de calendario e instante.** La fecha límite y el inicio y fin de experiencias y proyectos son
  fechas de calendario: se guardan a las 00:00Z (o 12:00Z en `perfil/*`) y se leen y muestran con su
  fecha UTC, sin pasar por Chetumal. Las filas anteriores con 05:00Z se leen igual. Los instantes
  (`createdAt`, envío de mensajes, reservas, eliminación de cuenta) se muestran en hora de Chetumal.
- El catálogo, el inicio, `GET /api/vacantes`, el perfil público, la pantalla TV, los indicadores, el
  botón "Postular", la intención de postular, la acción de postular, el vencimiento al abrir
  `/empresa/vacantes` y la tarea diaria deciden con la misma regla (RN-VAC-04).
- Pantallas y correos formatean con `formatearInstante` o `formatearFechaGuardada` (es-MX, 24 horas).
- **Decidido (DEC-061, convención):** los plazos en días (DEC-006, DEC-010, DEC-021, DEC-026, DEC-031)
  se cuentan en fechas de Chetumal y se cumplen en la primera corrida diaria cuya fecha sea igual o
  posterior a la de inicio más N días; hasta esa corrida siguen valiendo la reactivación y el
  levantamiento de la suspensión.

## 2. Funciones extra — cómo están hoy

Tamaños aproximados en líneas de código. Solo el reloj, las suscripciones y el CV con IA tienen
interruptor (§3).

### 2.1 Activas en el MVP

| Función | Qué es y cómo se llega | Costo externo | Defectos |
|---|---|---|---|
| **Perfil público `/p`** | CV público por enlace y QR; tarjeta "Compartir mi Perfil" en `/perfil`. Apagado por defecto (`Estudiante.perfil_publico`). ~1,000 líneas | Ninguno (QR en el servidor) | Publica matrícula y CV (HZ-75); enlace falsificable (HZ-76, sospecha); perfil de alumno dado de baja visible (HZ-41). No hay que quitar `/api/qr`, que usan las vacantes |
| **Generador de CV** ("Magic Resume", sin IA) | Arma un PDF desde el perfil; botones en "Mi Perfil" > Currículum. ~3,600 líneas | Ninguno | Guarda cualquier archivo como CV (HZ-81); no lee las experiencias importadas |
| **CV con IA** | Importar CV, asistente y "optimizar" con MiniMax (`MiniMax-M3`). Se apaga con `INTERRUPTOR_CV_IA` (RN-GEN-02). ~1,900 líneas | 2 llamadas por CV subido, 1 por mensaje; sin límite | HZ-77 |
| **App móvil y `/api/v1`** | App Android (Capacitor) con comunidad, chat, perfil y ajustes; API para clientes nativos. Solo por dirección directa. ~3,400 líneas + `android/` | Resend (OTP, recuperación) | HZ-25 |
| **Pantalla TV** | `/tv`: carrusel público de vacantes con QR, sin enlace en menús. ~400 líneas | Ninguno | Cifras de la portada (HZ-82). La copia de prueba `/test-slide` se retiró (HZ-17) |

### 2.2 Se congelan con interruptor

| Función | Qué es | Defectos |
|---|---|---|
| **Reloj** | Vincular un reloj con un código de 6 dígitos (Configuración > "Reloj Inteligente", `/reloj`, `/api/smartwatch/*`). Se congela con `INTERRUPTOR_RELOJ` apagado. ~430 líneas, modelo `DeviceLinkCode` | No funciona y sus APIs públicas permiten probar códigos (HZ-78) |
| **Suscripciones** | Plan gratis o premium para limitar la IA. `INTERRUPTOR_SUSCRIPCIONES` | Solo existe el modelo `Subscription` y el límite comentado en `importar-ia`, que solo puede correr con el interruptor encendido |

### 2.3 Se quedan como están; se definen después

| Función | Qué es y cómo se llega | Costo externo | Acoplamiento con el núcleo | Defectos |
|---|---|---|---|---|
| **Comunidad** | Muro, comentarios, "me gusta", seguir, conexiones y grupos por carrera; menú "Comunidad". ~7,500 líneas, 14 modelos | Ninguno | El panel del estudiante crea su perfil de comunidad en cada carga (HZ-22); chat, experiencias e importación con IA usan `PerfilComunidad` | Moderación (HZ-26, DEC-049), HZ-60, HZ-63, HZ-69 |
| **Chat** | Mensajes empresa–estudiante con invitación ("Invitar a Conversar") y documentos con permiso; menú "Mensajes" y chat flotante. ~4,700 líneas, 6 modelos | Un correo por mensaje (HZ-70); conexión abierta en Vercel y consulta cada 20 s; se define al completar el MVP si entra en la versión final (P-GEN-05) | El panel del estudiante lo consulta en cada carga (HZ-22); seleccionar crea una invitación (HZ-23, DEC-037 la retira); borrar una vacante con chats falla | HZ-24, HZ-65, HZ-71, HZ-74, HZ-80 |
| **Testimonios** | Reseña con estrellas y frases de catálogo en el perfil público de la empresa. ~950 líneas | Ninguno | Depende de una experiencia acreditada | HZ-63, HZ-83 |
| **Experiencias e insignias** | Estadías creadas al seleccionar o al abrir `/perfil`, acreditación por la empresa, insignias y tarjeta de logro; menú "Acreditaciones" (empresa). ~4,000 líneas | Correos en cola | `ExperienciaEstudiante` también es la "Trayectoria laboral" del CV, la copia al postular y la importación con IA: el modelo no se puede quitar | HZ-59, HZ-61, HZ-79. Se elimina la creación y la acreditación automática de experiencias (DEC-065) |
| **Recomendaciones de vacantes** | Widget de vacantes afines en `/inicio` del estudiante. ~300 líneas | Ninguno | Solo lee | Muestra vacantes de empresas no aprobadas (HZ-29, HZ-50) |

## 3. Reglas

### RN-GEN-01 · Cada función congelada tiene un interruptor que la oculta por completo
Decisión: 🟢 Aprobada (DEC-058; encendido por defecto, 2026-11-03) · Código: ✅ Cumple
- **Dado** una función que se congela (reloj, suscripciones) con su interruptor apagado
- **Entonces** sus menús y botones no aparecen, sus páginas responden "no encontrado" y sus acciones y
  APIs se niegan sin tocar la base de datos
- El código se conserva y la función se reactiva cambiando su interruptor (variable de entorno). En
  Vercel, el cambio se aplica en el siguiente despliegue.
- El interruptor viene encendido: si su variable no existe o tiene otro valor, la función sigue como
  hoy. Solo la apaga `false`, `0`, `off`, `no` o `apagado`, sin distinguir mayúsculas. Para congelar el
  reloj y las suscripciones hay que poner su variable en apagado en cada entorno (DEC-058, 2026-11-03).
- Reloj (`INTERRUPTOR_RELOJ`): sin la sección "Reloj Inteligente" de Configuración, `/reloj` responde
  "no encontrado", `vincularRelojAction` y `desvincularRelojAction` se niegan, y `/api/smartwatch/code`
  y `/api/smartwatch/poll` responden 404 sin crear ni consultar códigos.
- Suscripciones (`INTERRUPTOR_SUSCRIPCIONES`): no tienen pantallas ni APIs; el límite gratis o premium,
  comentado en `importar-ia`, solo puede volver a correr con el interruptor encendido.
Evidencia: `src/lib/interruptores.ts`, `src/app/(dashboard)/configuracion/page.tsx`,
`src/app/(dashboard)/reloj/page.tsx`, `src/actions/smartwatch.ts`, `src/app/api/smartwatch/*`,
`src/app/api/perfil/importar-ia/route.ts`

### RN-GEN-02 · El CV con IA se puede apagar con un interruptor
Decisión: 🟢 Aprobada (DEC-060; encendido por defecto, 2026-11-03) · límite de uso: se decide al
encenderlo · Código: ✅ Cumple
Con `INTERRUPTOR_CV_IA` apagado, "Importar datos desde mi CV con IA", "Importar datos desde CV" y
"Asistente" no aparecen (en Mi Perfil y en el paso 3 del perfil), y `/api/cv-upload`,
`/api/cv-assistant`, `/api/cv-optimize` ("optimizar", sin botón) y `/api/perfil/importar-ia` responden
404 sin llamar a MiniMax ni tocar la base de datos. Subir un PDF y el generador de CV ("Generar Magic
Resume con mis datos") siguen funcionando.
Si la variable no existe, queda encendido, como hoy; se apaga con los mismos valores que RN-GEN-01
(DEC-060, 2026-11-03).
Estado al lanzar: encendido si se termina de corregir a tiempo (es de lo último del MVP); si no, apagado
(DEC-060, 2026-10-28).
Evidencia: `src/lib/interruptores.ts`, `src/app/perfil/components/GestionCV.tsx`,
`src/app/perfil/components/magic-cv/MagicCVHeader.tsx`, `src/app/perfil/components/MagicCVBuilder.tsx`,
`src/app/api/{cv-upload,cv-assistant,cv-optimize,perfil/importar-ia}/route.ts`

### RN-GEN-03 · El perfil público nunca muestra la matrícula; el CV solo si el estudiante lo elige
Decisión: 🟢 Aprobada (DEC-059, DEC-069, DEC-072) · Código: ❌ No cumple (HZ-75)
- El interruptor "Compartir mi CV" viene apagado.
- El CV se sirve por la ruta con permiso de DEC-042, no incrustado en la página; el permiso es
  "Compartir mi CV" activado y la cuenta ACTIVA (DEC-069).
- `/p` lleva `noindex` (DEC-072).
- El texto de Configuración describe lo que de verdad se publica.

### RN-GEN-04 · Todas las fechas se calculan en hora de Chetumal
Decisión: 🟢 Aprobada (DEC-061) · Código: ✅ Cumple (KAN-27; `src/lib/fechasChetumal.ts`)
`America/Cancun` para el catálogo, postular, el vencimiento, el "mínimo mañana" de la fecha límite,
las fechas en pantallas y correos, y la tarea diaria. La fecha límite incluye el día completo
(RN-VAC-04).
- Los plazos en días (DEC-006, DEC-010, DEC-021, DEC-026, DEC-031) se cuentan en fechas de Chetumal y
  se cumplen en la primera corrida diaria cuya fecha sea igual o posterior a la de inicio más N días;
  hasta esa corrida siguen valiendo la reactivación y el levantamiento de la suspensión (DEC-061).
- Una fecha de calendario (como la fecha límite) se muestra con su fecha guardada; un instante, en hora
  de Chetumal.
- **Precisión (2026-11-03):** una sola hora oficial aunque la empresa o el estudiante estén en otra
  ciudad; junto a la fecha límite se indica «hora de Chetumal» (por confirmar con el PM).

### RN-GEN-05 · Una cuenta desactivada o dada de baja no se muestra en ninguna pantalla
Decisión: 🟢 Aprobada (DEC-069) · Código: ✅ Cumple (KAN-45; HZ-63 va en KAN-39)
- **Dado** una cuenta que no está ACTIVA (desactivada o dada de baja), o una empresa que no está
  APROBADA
- **Cuando** alguien abre el perfil público del estudiante, el perfil público de la empresa, la
  comunidad, los testimonios o el chat
- **Entonces** esa cuenta no se muestra
- **Y** donde haya historial (conversaciones, comentarios, postulaciones) aparece como "Usuario no
  disponible"
- Aplica en la web y en la app (`/api/v1`) (DEC-064).
- **Cómo se cumple (KAN-45):** `src/lib/cuentas/visibilidad.ts` define qué se muestra.
  - **No aparece:** perfiles públicos, publicaciones, testimonios, conexiones, sugerencias, invitaciones de
    chat, vacantes y conteos.
  - **Aparece como "Usuario no disponible", sin foto ni enlace:** comentarios, conversaciones, mensajes,
    notificaciones, candidatos, postulaciones y experiencias. Quien la ve ya no le puede escribir, y el
    documento que haya compartido no se muestra.
  - **No deja seguir, conectar, invitar, escribir, comentar ni reaccionar:** responde «Esta cuenta ya no
    está disponible.». Dejar de seguir sí se puede.
  - **Nunca se aplica a la propia cuenta.** El admin la ve en su panel y en el expediente de la
    postulación. En los perfiles públicos la ve igual que cualquiera.
  - **Pendiente (PM):** los textos que ya están guardados todavía pueden nombrarla: notificaciones,
    mensajes automáticos del chat y publicaciones de logro. Es la pregunta 8 del ticket 20.

## 4. Preguntas abiertas de este dominio

P-GEN-01 a P-GEN-06 en [`preguntas-abiertas.md`](preguntas-abiertas.md#general). La validación con
Vinculación (P-GEN-04) se pospuso (DEC-076). Quedan abiertas P-GEN-05 (si el chat entra en la versión
final) y P-GEN-06 (dónde se aloja Joby en producción y cuánto cuesta).

## 5. Hallazgos relacionados

HZ-12, HZ-17, HZ-22 a HZ-26, HZ-29, HZ-41, HZ-50, HZ-59 a HZ-61, HZ-63, HZ-65, HZ-69 a HZ-71 y HZ-74 a HZ-83 en
[`hallazgos.md`](hallazgos.md).

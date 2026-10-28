# 08 · Transversal: zona horaria y funciones extra

Reglas que cruzan todos los dominios (zona horaria) y el estado de las funciones fuera del núcleo
(registro → la escuela verifica empresas → la empresa publica → el estudiante postula → la empresa
decide).

## Resumen

- **Zona horaria (DEC-061):** todo se calcula en hora de Chetumal (`America/Cancun`) y la fecha límite
  incluye el día completo. Hoy el código usa la hora del servidor (HZ-12).
- **Funciones extra (DEC-058):** ninguna tiene hoy un interruptor para apagarla.

| Estado | Funciones |
|---|---|
| Activas en el MVP | Perfil público `/p` (DEC-059), generador de CV sin IA, app móvil con `/api/v1`, pantalla TV, CV con IA (entre lo último, DEC-060) |
| Se congelan con interruptor | Reloj, suscripciones |
| Se quedan como están; se definen después | Comunidad, chat, testimonios, experiencias e insignias, recomendaciones de vacantes |

## 1. Zona horaria — cómo funciona hoy

- No hay manejo de zona horaria en `src`: ni `America/Cancun`, ni `TZ`, ni `Intl` con `timeZone`.
- La fecha límite se guarda como medianoche del servidor (`src/lib/vacanteFechaLimite.ts:12-15`,
  `src/actions/vacantes.ts:58`). En Vercel el servidor trabaja en UTC (no verificado en producción).
- El catálogo y el botón "Postular" comparan contra el instante actual (`src/app/vacantes/page.tsx:71`,
  `src/actions/intentPostulacion.ts:39`); la acción de postular usa el día completo del servidor
  (`src/lib/vacanteEstatus.ts:10-21`). Con una fecha límite del 30 de octubre, la vacante desaparece
  del catálogo el 29 a las 19:00 de Chetumal y la acción final la acepta hasta el 30 a las 18:59.
- Las fechas en correos se formatean sin zona (`toLocaleDateString("es-MX")`).
- **Decidido (DEC-061, convención):** los plazos en días (DEC-006, DEC-010, DEC-021, DEC-026, DEC-031)
  se cuentan en fechas de Chetumal y se cumplen en la primera corrida diaria cuya fecha sea igual o
  posterior a la de inicio más N días; hasta esa corrida siguen valiendo la reactivación y el
  levantamiento de la suspensión.

## 2. Funciones extra — cómo están hoy

Tamaños aproximados en líneas de código. Ninguna tiene interruptor.

### 2.1 Activas en el MVP

| Función | Qué es y cómo se llega | Costo externo | Defectos |
|---|---|---|---|
| **Perfil público `/p`** | CV público por enlace y QR; tarjeta "Compartir mi Perfil" en `/perfil`. Apagado por defecto (`Estudiante.perfil_publico`). ~1,000 líneas | Ninguno (QR en el servidor) | Publica matrícula y CV (HZ-75); enlace falsificable (HZ-76, sospecha); perfil de alumno dado de baja visible (HZ-41). No hay que quitar `/api/qr`, que usan las vacantes |
| **Generador de CV** ("Magic Resume", sin IA) | Arma un PDF desde el perfil; botones en "Mi Perfil" > Currículum. ~3,600 líneas | Ninguno | Guarda cualquier archivo como CV (HZ-81); no lee las experiencias importadas |
| **CV con IA** | Importar CV, asistente y "optimizar" con MiniMax (`MiniMax-M3`). ~1,900 líneas | 2 llamadas por CV subido, 1 por mensaje; sin límite | HZ-77 |
| **App móvil y `/api/v1`** | App Android (Capacitor) con comunidad, chat, perfil y ajustes; API para clientes nativos. Solo por dirección directa. ~3,400 líneas + `android/` | Resend (OTP, recuperación) | HZ-25 |
| **Pantalla TV** | `/tv`: carrusel público de vacantes con QR, sin enlace en menús. ~400 líneas | Ninguno | `/test-slide` es una copia de prueba (HZ-17); cifras de la portada (HZ-82) |

### 2.2 Se congelan con interruptor

| Función | Qué es | Defectos |
|---|---|---|
| **Reloj** | Vincular un reloj con un código de 6 dígitos (Configuración > "Reloj Inteligente", `/reloj`, `/api/smartwatch/*`). ~430 líneas, modelo `DeviceLinkCode` | No funciona y sus APIs públicas permiten probar códigos (HZ-78) |
| **Suscripciones** | Plan gratis o premium para limitar la IA | Solo existe el modelo `Subscription` y código comentado |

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
Decisión: 🟢 Aprobada (DEC-058) · Código: ⬜ No existe
- **Dado** una función congelada (reloj, suscripciones)
- **Entonces** sus menús y botones no aparecen, sus páginas responden "no encontrado" y sus acciones y
  APIs se niegan
- El código se conserva y la función se reactiva cambiando su interruptor (variable de entorno).

### RN-GEN-02 · El CV con IA se puede apagar con un interruptor
Decisión: 🟢 Aprobada (DEC-060) · límite de uso: se decide al encenderlo · Código: ⬜ No existe
Con el interruptor apagado, los botones de importar CV, el asistente y "optimizar" no aparecen y sus
APIs se niegan; subir un PDF y el generador de CV siguen funcionando.
Estado al lanzar: encendido si se termina de corregir a tiempo (es de lo último del MVP); si no, apagado
(DEC-060, 2026-10-28).

### RN-GEN-03 · El perfil público nunca muestra la matrícula; el CV solo si el estudiante lo elige
Decisión: 🟢 Aprobada (DEC-059, DEC-069, DEC-072) · Código: ❌ No cumple (HZ-75)
- El interruptor "Compartir mi CV" viene apagado.
- El CV se sirve por la ruta con permiso de DEC-042, no incrustado en la página; el permiso es
  "Compartir mi CV" activado y la cuenta ACTIVA (DEC-069).
- `/p` lleva `noindex` (DEC-072).
- El texto de Configuración describe lo que de verdad se publica.

### RN-GEN-04 · Todas las fechas se calculan en hora de Chetumal
Decisión: 🟢 Aprobada (DEC-061) · Código: ❌ No cumple (HZ-12)
`America/Cancun` para el catálogo, postular, el vencimiento, el "mínimo mañana" de la fecha límite,
las fechas en pantallas y correos, y la tarea diaria. La fecha límite incluye el día completo
(RN-VAC-04).
- Los plazos en días (DEC-006, DEC-010, DEC-021, DEC-026, DEC-031) se cuentan en fechas de Chetumal y
  se cumplen en la primera corrida diaria cuya fecha sea igual o posterior a la de inicio más N días;
  hasta esa corrida siguen valiendo la reactivación y el levantamiento de la suspensión (DEC-061).

### RN-GEN-05 · Una cuenta desactivada o dada de baja no se muestra en ninguna pantalla
Decisión: 🟢 Aprobada (DEC-069) · Código: ❌ No cumple (HZ-41, HZ-63)
- **Dado** una cuenta que no está ACTIVA (desactivada o dada de baja), o una empresa que no está
  APROBADA
- **Cuando** alguien abre el perfil público del estudiante, el perfil público de la empresa, la
  comunidad, los testimonios o el chat
- **Entonces** esa cuenta no se muestra
- **Y** donde haya historial (conversaciones, comentarios, postulaciones) aparece como "Usuario no
  disponible"
- Aplica en la web y en la app (`/api/v1`) (DEC-064).

## 4. Preguntas abiertas de este dominio

P-GEN-01 a P-GEN-06 en [`preguntas-abiertas.md`](preguntas-abiertas.md#general). La validación con
Vinculación (P-GEN-04) se pospuso (DEC-076). Quedan abiertas P-GEN-05 (si el chat entra en la versión
final) y P-GEN-06 (dónde se aloja Joby en producción y cuánto cuesta).

## 5. Hallazgos relacionados

HZ-12, HZ-17, HZ-22 a HZ-26, HZ-29, HZ-41, HZ-50, HZ-59 a HZ-61, HZ-63, HZ-65, HZ-69 a HZ-71 y HZ-74 a HZ-83 en
[`hallazgos.md`](hallazgos.md).

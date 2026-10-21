# Spec de Joby — reglas de negocio del MVP

> **Qué es esto:** la fuente de verdad de **cómo debe comportarse Joby**. Si el código y este spec
> no coinciden, uno de los dos está mal y se abre un ticket.
> **Dueño:** el PM del proyecto (aprueba o rechaza reglas).
> **Base del análisis:** código de `develop` en `3b8c1da` (2026-10-20), idéntico a `main`.
> **Estado:** primera versión. Describe el comportamiento actual y deja marcadas con ❓ las
> decisiones pendientes para responderlas en sesiones posteriores.
> **Sesiones de decisión:** Cuentas ✅ (2026-10-20, DEC-004 a DEC-014) · Empresa ✅ (2026-10-20,
> DEC-015 a DEC-029, incluido el retiro del sistema de plazas) · Postulación: significado de
> "Seleccionada" (DEC-030) · Vacante ✅ (2026-10-20, DEC-031 a DEC-036) · Postulación ✅ (2026-10-20,
> DEC-030 y DEC-037 a DEC-044) · Administración ✅ (2026-10-21, DEC-045 a DEC-051) · Notificaciones ✅
> (2026-10-21, DEC-052 a DEC-057) · General (2026-10-21, DEC-058 a DEC-062; queda P-GEN-04).

## Por qué existe

El núcleo del MVP (**registrarse → la escuela verifica empresas → la empresa publica → el estudiante
aplica → la empresa decide**) funciona en el camino feliz, pero casi todos los caminos alternos
(empresa suspendida, vacante cerrada, cuenta dada de baja…) dejan al estudiante sin respuesta. Además
se fusionaron muchas features extra directo a `main` sin reglas acordadas. Este spec ordena **qué
debe pasar** antes de seguir escribiendo código.

## Cómo está organizado

| Archivo | Contenido |
|---|---|
| [`00-glosario.md`](00-glosario.md) | Términos del dominio y significado de cada estado |
| [`01-cuentas.md`](01-cuentas.md) | Registro, verificación por correo, login, sesión, recuperación, baja |
| [`02-empresa.md`](02-empresa.md) | Onboarding y verificación de empresas, estados y permisos |
| [`03-vacante.md`](03-vacante.md) | Ciclo de vida de una vacante |
| [`04-postulacion.md`](04-postulacion.md) | Postular, decidir, reserva de plaza, cierre |
| [`05-administracion.md`](05-administracion.md) | Qué controla la escuela (admin) y qué le falta |
| [`06-notificaciones.md`](06-notificaciones.md) | Avisos en la app, correos y procesos automáticos (cron) |
| [`07-matriz-eventos.md`](07-matriz-eventos.md) | **Qué le pasa al estudiante y a la empresa ante cada evento** |
| [`08-transversal.md`](08-transversal.md) | Zona horaria y estado de las funciones extra (activas, congeladas, por definir) |
| [`preguntas-abiertas.md`](preguntas-abiertas.md) | **Todas las decisiones pendientes**, con contexto, opciones y recomendación |
| [`hallazgos.md`](hallazgos.md) | Bugs, huecos de seguridad e infraestructura verificados, listos para ticket |
| [`decisiones.md`](decisiones.md) | Registro de decisiones tomadas (quién, cuándo, por qué) |

Orden de lectura recomendado: glosario → matriz de eventos → preguntas abiertas → el dominio que
toque resolver.

## Convenciones

### Identificadores

| Prefijo | Qué identifica | Ejemplo |
|---|---|---|
| `RN-<DOM>-NN` | Regla de negocio | `RN-POS-04` |
| `P-<DOM>-NN` | Pregunta abierta (decisión pendiente) | `P-POS-02` |
| `HZ-NN` | Hallazgo (bug, seguridad, infraestructura) | `HZ-01` |
| `DEC-NNN` | Decisión registrada | `DEC-001` |

Dominios: `CTA` cuentas · `EMP` empresa · `VAC` vacante · `POS` postulación · `ADM` administración ·
`NOT` notificaciones · `GEN` transversal.

Los IDs **no se reutilizan**: si una regla se elimina, se marca como `Retirada` y se conserva.

### Estado de cada regla

Cada regla tiene dos estados independientes:

**Decisión** (¿el PM la aprobó?)

| Marca | Significado |
|---|---|
| 🟢 Aprobada | El PM la confirmó; es la regla oficial |
| 🟡 Por ratificar | Así funciona hoy o la propuso el equipo antes; parece razonable pero el PM no la ha confirmado |
| ❓ Abierta | No está definida o el código la decide de forma implícita; enlaza a una `P-…` |
| ⚫ Retirada | Se descartó; se conserva por historial |

**Código** (¿el sistema la cumple?)

| Marca | Significado |
|---|---|
| ✅ Cumple | Implementada y verificada |
| 🟠 Parcial | Implementada a medias o con huecos (enlaza a `HZ-…`) |
| ❌ No cumple | El código hace otra cosa (enlaza a `HZ-…`) |
| ⬜ No existe | No hay implementación |

### Formato de una regla

```md
### RN-POS-04 · El estudiante puede retirar su postulación mientras no esté resuelta
Decisión: ❓ Abierta (P-POS-02) · Código: ❌ No cumple (hoy solo 5 min)
- **Dado** una postulación ENVIADA, VISTA o EN_REVISION
- **Cuando** el estudiante la retira
- **Entonces** pasa a CANCELADA y la empresa recibe un aviso en la app
Evidencia: `src/actions/postulaciones.ts:285-300`
```

Las preguntas abiertas se marcan siempre con ❓ y un ID `P-…`; su ficha completa vive en
[`preguntas-abiertas.md`](preguntas-abiertas.md).

## Flujo de trabajo (Spec-Driven Development ligero)

```mermaid
flowchart LR
    A[Pregunta abierta P-…] -->|sesión con el PM| B[Regla aprobada RN-…]
    B -->|spec vs código| C[Ticket en Jira KAN]
    C --> D[Rama + MR a develop]
    D -->|test con el ID de la regla| E[Regla: Código ✅]
    H[Hallazgo HZ-…] --> C
```

1. **Decidir.** En cada sesión el PM responde las preguntas de un dominio en
   `preguntas-abiertas.md`. La respuesta se anota en la ficha y en `decisiones.md`, y las reglas
   afectadas pasan a 🟢 Aprobada.
2. **Derivar tickets.** Se compara la regla aprobada con el código. Cada diferencia es un ticket en
   Jira (proyecto **KAN**). Los hallazgos (`HZ-…`) que no requieren decisión pueden pasar a ticket
   directamente.
3. **Implementar.** Una rama por ticket, MR a `develop`. Las reglas de código de
   `.claude/docs/rules/` se aplican igual que siempre.
4. **Cerrar.** El MR incluye un test cuyo nombre contiene el ID de la regla y actualiza su estado de
   código en este spec. Buscar `RN-POS-04` en el repo debe llevar a la regla, al código y al test.

**Regla del equipo:** un cambio de comportamiento sin cambio en el spec no se acepta. Para cambiar una
regla, primero se abre un MR al spec y el PM lo aprueba.

### Plantilla de ticket (Jira KAN)

```text
Título:  [Empresa] Verificación: requisitos, transiciones y avisos
Tipo:    Tarea (o Historia si agrega comportamiento nuevo visible)
Descripción:
  Reglas y hallazgos: RN-EMP-03, RN-EMP-04, RN-ADM-03 · HZ-34 (docs/spec/02-empresa.md)
  Contexto: <qué cambia y por qué, 2-5 líneas>
  Cómo proceder: <pasos concretos, archivos y orden sugerido>
  Criterios de aceptación: <los Dado/Cuando/Entonces de cada regla>
  Hecho cuando:
   - tests que incluyen el ID de cada regla en su nombre
   - npm run lint y npm run build sin errores nuevos
   - estado de las reglas actualizado en docs/spec en el mismo MR
```

Estructura en Jira (DEC-062): sin épicas por ahora. Los tickets se agrupan por sección o función y
cada uno puede abarcar varias reglas y hallazgos relacionados (guía: 3 a 4 tickets por función, no es
regla); se detalla en cada ticket cómo proceder en vez de subdividirlo. Meta: terminar en alrededor de
un mes. Los tickets se crean cuando el PM lo pida.

## Plan por etapas

| Etapa | Objetivo | Contenido | ¿Necesita decisiones? |
|---|---|---|---|
| **0 · Estabilizar** | Que la base funcione y sea segura | Hallazgos `HZ-…` marcados como Etapa 0 en [`hallazgos.md`](hallazgos.md) | No |
| **1 · Reglas del MVP** | Responder las preguntas abiertas, dominio por dominio | [`preguntas-abiertas.md`](preguntas-abiertas.md) | Es la etapa |
| **2 · Congelar extras** | Que las funciones extra no puedan romper el núcleo | Interruptores para reloj, suscripciones y CV con IA; cortes de acoplamiento (`HZ-…` Etapa 2). Comunidad, chat, testimonios, experiencias y recomendaciones se definen después (DEC-058) | ✅ DEC-058, DEC-060 |
| **3 · Simplificar el núcleo** | Aplicar las reglas aprobadas de vacante y postulación | Tickets derivados de `03` y `04` | Etapa 1 |
| **4 · Herramientas de la escuela** | Que el admin pueda administrar estados sin dejar limbos | Tickets derivados de `05` y `07` | Etapa 1 |
| **5 · Pruebas de punta a punta** | Probar el flujo completo por rol | Casos de QA desde este spec, base de staging | — |

Orden de sesiones de decisión: **Cuentas → Empresa → Vacante → Postulación → Administración →
Notificaciones → General** (todas hechas; queda P-GEN-04, validación con Vinculación).

## Documentos anteriores

`LINEA_BASE_UX.md`, `LINEA_BASE_EMPRESA.md` y `ANALISIS_FLUJO_POSTULACION_CHAT_VACANTES.md` (raíz del
repo) son antecedentes. Sus acuerdos D-01…D-09 y "Fase 3" dicen "Confirmado por quien solicita la
mejora"; aquí se tratan como **🟡 Por ratificar** hasta que el PM los confirme (ver
[`decisiones.md`](decisiones.md)).

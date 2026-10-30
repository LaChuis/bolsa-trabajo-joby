# Tickets del MVP

Lista de tickets para terminar el MVP, sacada de las reglas aprobadas (`01` a `08`) y de
[`hallazgos.md`](hallazgos.md). Cada ticket encierra una funcionalidad completa, con todas sus reglas y
hallazgos (DEC-077). Se crean en Jira (proyecto **KAN**) cuando el PM lo pida; al crearlos, su clave se
anota en la columna **Jira** de su sección y en la de `hallazgos.md`.

- **Total:** 27 tickets. Cubren las 84 reglas con trabajo pendiente y los hallazgos que ya tienen
  decisión. Lo que espera una pregunta abierta o se define después está en [Pendientes](#pendientes).
- **Números:** sirven para referirse a cada ticket mientras no tenga clave de Jira; no indican orden.
  El orden está en el [reparto](#reparto-por-sección).
- **Sin fechas:** no hay fecha límite ni plan obligatorio (DEC-077).

## Cómo se escribe un ticket

En lenguaje sencillo y con el contexto necesario, sin exagerar: quien lo toma puede no conocer todo el
sistema. Los tickets 25, 26 y 27 están [redactados completos](#tickets-redactados-completos) como
ejemplo.

```text
Título:  [Sección] Lo que queda resuelto, dicho como lo vería el usuario
Tipo:    Historia (cambia lo que ve el usuario) o Tarea (seguridad, base, limpieza)

Qué queremos:          el resultado, en 1 a 3 líneas
Por qué:               qué falla hoy y a quién afecta
Cómo está hoy:         pasos en la pantalla del estudiante, la empresa o el admin para reproducirlo
Cómo debe quedar:      las reglas en lenguaje sencillo, numeradas
Cómo comprobarlo:      qué debe ver cada lado al probarlo
Dónde está el código:  archivos y líneas aproximadas
Con qué se cruza:      otros tickets y cómo no chocar con ellos
Reglas y hallazgos:    RN-… · DEC-… · HZ-…
Hecho cuando:
  - hay pruebas con el ID de cada regla en su nombre
  - npm run lint y npm run build no dan errores nuevos
  - el estado de las reglas está actualizado en docs/spec en el mismo MR
```

En Jira cada ticket es un ticket normal (Historia o Tarea), sin subtareas. KAN tiene dos tipos llamados
"Tarea"; se usa el de id `10003`.

## Cómo trabajar en paralelo sin chocar

1. **Una sección por persona.** Cada quien sigue el orden de su fila en el reparto. Una fila no se
   reparte entre dos personas, porque sus tickets tocan los mismos archivos.
2. **Nadie cambia `prisma/schema.prisma` hasta que el ticket 1 esté en `develop`.** Hoy las
   migraciones no coinciden con la base de datos (HZ-03), y dos cambios de estructura en paralelo
   chocarían. Los que seguro cambian la base esperan al 1 o empiezan por la parte que no la toca:
   27 (tabla de intentos), 10 (quita el estatus "inactivo"), 16 (quita las plazas), 17 (guarda el CV
   una sola vez) y 19 (bandeja de consultas).
3. **Todo correo nuevo usa `sendEmail` de `src/lib/mail.ts`;** nadie llama a Resend directo. Así el
   cambio de proveedor (ticket 4) solo toca `mail.ts` y el envío del código del registro de empresa
   (`src/actions/registroEmpresa.ts:181`), que hoy llama a Resend directo y le toca al 4.
4. **Mientras se desarrolla se sigue con Resend.** Su plan gratis da 100 correos al día, compartidos por
   todos los que prueban con la misma clave. ZeptoMail entra antes de que haya usuarios reales
   (DEC-066).
5. **Fechas:** el ticket 2 deja la forma de calcular en hora de Chetumal; el 3 y el 15 la usan.
6. **Permisos de la empresa:** el ticket 12 define qué puede hacer una empresa según su estado. Hasta
   que esté listo, el 15 y el 25 dejan la revisión de hoy (solo empresa aprobada) y lo avisan en su MR.

## Reparto por sección

| Fila | Empieza con | Sigue con | Después |
|---|---|---|---|
| Base y arquitectura (PM) | 1, 2 | 4, 5, 3 | 18, 19 y, al final, 23 |
| Cuentas | 6, 7 | 27 (cuando esté el 1), 8, 9, 10 | 20, 24 |
| Empresa | 13, 11 | 12 | 14, 22 |
| Vacante y postulación | 25, 26 | 15, 16, 17 | 21 |

Si son tres personas, la fila de vacante y postulación la toma quien termine primero su primer bloque.

## Los tickets

### Base

| # | Ticket | Reglas y decisiones | Hallazgos | Notas | Jira |
|---|---|---|---|---|---|
| 1 | [Base] Ordenar las migraciones de la base de datos | — | HZ-03 | Va primero: mientras no esté, nadie cambia la estructura de la base | — |
| 2 | [Base] Todas las fechas en hora de Chetumal | RN-GEN-04, RN-VAC-04 · DEC-061 | HZ-12 | Corto; lo usan el 3 y el 15 | — |
| 3 | [Base] Tarea diaria: vencimientos, cierres a 30 días, recordatorios y limpieza | RN-NOT-09, RN-NOT-01, RN-VAC-07, RN-CTA-05 · DEC-052 | HZ-02, HZ-38, HZ-27 (parte) | La lógica se puede hacer ya; cómo se programa depende de dónde se aloje Joby (P-GEN-06) | — |
| 4 | [Base] Enviar los correos con ZeptoMail y sin código HTML inseguro | DEC-066 | HZ-71 | Antes de que haya usuarios reales; incluye el envío directo de `registroEmpresa.ts:181` | — |
| 5 | [Base] Interruptores para el reloj, las suscripciones y el CV con IA, y quitar las páginas de prueba | RN-GEN-01, RN-GEN-02 · DEC-058, DEC-060 | HZ-17, HZ-56, HZ-78 | El chat no se incluye (P-GEN-05) | — |
| 6 | [Seguridad] Claves secretas obligatorias y sin contraseña de admin por defecto | RN-CTA-15 | HZ-05, HZ-19 (contraseña por defecto) | Los permisos de superadmin de HZ-19 van en el 22 | — |

### Cuentas

| # | Ticket | Reglas y decisiones | Hallazgos | Notas | Jira |
|---|---|---|---|---|---|
| 7 | [Cuentas] Registro: correo de empresa, validaciones y registros pendientes | RN-CTA-02, RN-CTA-06, RN-CTA-07, RN-EMP-02 · DEC-005, DEC-074 | HZ-01, HZ-07, HZ-10, HZ-14, HZ-20 | El límite de intentos del código va en el 27; no toca el envío de `registroEmpresa.ts:181` (es del 4) | — |
| 8 | [Cuentas] Recuperar la contraseña y volver a la vacante después de entrar | RN-CTA-14, RN-CTA-16 · DEC-008 | HZ-39, HZ-11 (mensaje de recuperación) | — | — |
| 9 | [Cuentas] Dar de baja al estudiante sin borrar su historial | RN-CTA-12, RN-CTA-19, RN-POS-03 · DEC-009 | HZ-31, HZ-37, HZ-41, HZ-65 | Corrige que, tras la baja, se pueda volver a postular a la misma vacante | — |
| 10 | [Cuentas] Matrícula y estatus académico del estudiante | RN-CTA-20, RN-CTA-21 · DEC-013 | HZ-21 | Quita el estatus "inactivo": cambia la base, espera al 1 | — |
| 27 | [Cuentas] Iniciar sesión y código de verificación: cada quien por su acceso y con límite de intentos | RN-CTA-04, RN-CTA-08, RN-CTA-09, RN-CTA-18 · DEC-007, DEC-073, DEC-075 | HZ-06, HZ-08, HZ-11, HZ-45, HZ-84 | [Redactado completo](#tickets-redactados-completos); tabla nueva: espera al 1 | — |

### Empresa

| # | Ticket | Reglas y decisiones | Hallazgos | Notas | Jira |
|---|---|---|---|---|---|
| 11 | [Empresa] Revisión de la empresa: requisitos, cambios de estado y motivos | RN-EMP-03, RN-EMP-04, RN-EMP-05, RN-EMP-10, RN-EMP-13, RN-EMP-18, RN-ADM-03 | HZ-34, HZ-35, HZ-51, HZ-55, HZ-54 (texto de rechazo) | Toca `src/actions/adminEmpresas.ts`, igual que el 12 y el 22: la misma persona | — |
| 12 | [Empresa] Qué puede hacer una empresa según su estado y qué ven sus candidatos | RN-EMP-01, RN-EMP-07, RN-EMP-08, RN-EMP-09, RN-EMP-17, RN-EMP-19, RN-POS-06, RN-ADM-04 | HZ-27 (parte), HZ-28, HZ-29, HZ-47, HZ-50, HZ-54 (textos de suspensión) | Define la revisión de permisos que usan el 15 y el 25 | — |
| 13 | [Empresa] Editar el perfil de una empresa aprobada, su correo y su constancia fiscal | RN-EMP-11, RN-EMP-12, RN-EMP-16 · DEC-017, DEC-021 | HZ-52, HZ-53 | — | — |
| 14 | [Público] Qué se muestra en público: perfiles de estudiantes y empresas, y la portada | RN-EMP-14, RN-GEN-03 · DEC-059, DEC-069, DEC-072 | HZ-30, HZ-46, HZ-48, HZ-49, HZ-63, HZ-75, HZ-76, HZ-82 | — | — |

### Vacante y postulación

| # | Ticket | Reglas y decisiones | Hallazgos | Notas | Jira |
|---|---|---|---|---|---|
| 25 | [Vacante] Cerrar una vacante le da respuesta a todos sus candidatos | RN-VAC-06, RN-POS-10 · DEC-033, DEC-053, DEC-067 | HZ-27 (parte) | [Redactado completo](#tickets-redactados-completos) | — |
| 26 | [Postulación] Para postular solo se pide lo necesario | RN-POS-01, RN-POS-02, RN-POS-16 · DEC-039, DEC-044 | HZ-09, HZ-40, HZ-85, HZ-54 (texto de "Acerca de") | [Redactado completo](#tickets-redactados-completos) | — |
| 15 | [Vacante] Crear, editar y eliminar vacantes con sus límites | RN-VAC-01, RN-VAC-02, RN-VAC-03, RN-VAC-08, RN-VAC-09, RN-VAC-11 | HZ-42 | Usa la hora de Chetumal del 2 y los permisos del 12 | — |
| 16 | [Postulación] Seleccionar a un candidato: sin reservas, sin chat y sin experiencias automáticas | RN-POS-08, RN-POS-09, RN-POS-11, RN-POS-13, RN-POS-15, RN-VAC-10 (retirada: se quita su código) · DEC-024, DEC-037, DEC-065 | HZ-13, HZ-23, HZ-33, HZ-59, HZ-61, HZ-64, HZ-79, HZ-54 (correo con "EN_REVISION") | Quita las plazas: cambia la base, espera al 1 | — |
| 17 | [Postulación] Lo que ve cada lado de una postulación | RN-POS-05, RN-POS-12, RN-POS-14 · DEC-042 | HZ-04, HZ-15, HZ-16, HZ-58, HZ-62, HZ-66, HZ-67 | Guarda el CV una sola vez: cambia la base, espera al 1 | — |
| 21 | [Escuela] Ver todas las vacantes y retirar una | RN-ADM-06, RN-VAC-12 | HZ-44 (vacantes) | Reutiliza el cierre del 25 | — |

### Avisos

| # | Ticket | Reglas y decisiones | Hallazgos | Notas | Jira |
|---|---|---|---|---|---|
| 18 | [Avisos] Campana para la empresa y el admin, y qué avisos van por correo | RN-NOT-02, RN-NOT-03, RN-NOT-04, RN-NOT-05, RN-NOT-07, RN-NOT-08, RN-EMP-06, RN-ADM-08 | HZ-72, HZ-73 | Los correos usan `sendEmail` | — |
| 19 | [Avisos] Centro de ayuda: las consultas llegan a una bandeja del admin | RN-NOT-10 · DEC-056 | HZ-68 | Necesita un límite de envíos, porque cada correo cuesta; el número está por decidir (DEC-066). Puede usar los contadores en la base del 27. Bandeja nueva: espera al 1 | — |

### Escuela

| # | Ticket | Reglas y decisiones | Hallazgos | Notas | Jira |
|---|---|---|---|---|---|
| 20 | [Escuela] Desactivar cuentas y cerrar sus sesiones | RN-CTA-10, RN-CTA-11, RN-CTA-17, RN-ADM-05, RN-ADM-09, RN-GEN-05 · DEC-045 | HZ-32, HZ-44 (estudiantes) | Toca la sesión y el login: va en la fila de cuentas | — |
| 22 | [Escuela] Admins, superadmin y registro de acciones de los admins | RN-ADM-02, RN-ADM-07, RN-ADM-10 · DEC-048, DEC-050 | HZ-18, HZ-19 (permisos de superadmin), HZ-36, HZ-57 | Toca `adminEmpresas.ts`, igual que el 11 y el 12: va en la fila de empresa | — |

### Al final y app

| # | Ticket | Reglas y decisiones | Hallazgos | Notas | Jira |
|---|---|---|---|---|---|
| 23 | [CV con IA] Corregir el CV con IA para poder encenderlo | DEC-060 | HZ-77, HZ-81 | Si no se termina a tiempo, se lanza apagado con el interruptor del 5 | — |
| 24 | [App móvil] La app solo para estudiantes y lista para compilar | DEC-058, DEC-064 | HZ-25 | Va después del 27, porque toca el mismo login | — |

## Tickets redactados completos

### 25 · [Vacante] Cerrar una vacante le da respuesta a todos sus candidatos
**Tipo:** Historia

**Qué queremos**
Cuando una empresa cierra una vacante, todos los estudiantes que seguían esperando reciben su respuesta
en ese momento: su postulación pasa a "No seleccionada", con un mensaje, un aviso en la campana y un
correo.

**Por qué**
Hoy la empresa tiene dos botones parecidos y ninguno les responde a los candidatos:
- **"Cerrar recepción"** cierra la vacante, pero los candidatos se quedan esperando para siempre, y no
  se puede deshacer.
- **"Concluir selección"** deja la respuesta a una tarea automática que no está programada, así que
  tampoco llega.

El estudiante ve su postulación "en proceso" aunque la vacante ya terminó.

**Cómo está hoy (para reproducirlo)**
1. Como estudiante: Vacantes → abre una vacante abierta → Postular. Espera 5 minutos, que es el tiempo
   en que todavía puede cancelar.
2. Como la empresa dueña: menú Vacantes → abre esa vacante. Verás "Pausar", "Cerrar recepción" y
   "Concluir selección".
3. Presiona "Concluir selección" y confirma.
4. Como estudiante: Mis postulaciones → la postulación sigue igual, sin respuesta.

**Cómo debe quedar**
1. La empresa ve solo dos acciones: "Pausar" (igual que hoy) y "Cerrar vacante". "Cerrar recepción"
   desaparece.
2. Antes de cerrar, una confirmación explica que es definitivo y que los candidatos pendientes
   recibirán "No seleccionada".
3. Al confirmar, todo pasa en una sola operación: la vacante queda Cerrada y cada postulación Enviada,
   Vista o En revisión pasa a "No seleccionada". Si algo falla, no cambia nada.
4. Las postulaciones que siguen en sus 5 minutos también pasan a "No seleccionada" en ese momento.
5. Cada estudiante afectado ve en su postulación el mensaje «La empresa dio por concluido el proceso de
   selección. Tu candidatura no fue seleccionada.». También recibe un aviso en la campana y un correo.
6. Las postulaciones que ya estaban Seleccionadas o No seleccionadas no cambian.
7. Puede cerrar una empresa aprobada, o una en correcciones que ya había estado aprobada. Una en
   revisión o suspendida, no.

El texto del mensaje es el que Joby usa hoy; el spec no lo fija y el PM puede cambiarlo.

**Cómo comprobarlo**
1. Prepara una vacante con cuatro candidatos: uno Enviada, uno En revisión, uno Seleccionada y uno que
   se acaba de postular (dentro de sus 5 minutos).
2. Como empresa: Vacantes → la vacante → Cerrar vacante → confirmar.
3. Como cada estudiante, en Mis postulaciones:
   - los tres pendientes dicen "No seleccionada" y muestran el mensaje;
   - el seleccionado sigue en "Seleccionada";
   - cada uno tiene el aviso en la campana y el correo.
4. Como empresa: la vacante aparece Cerrada y ya no existe "Cerrar recepción".
5. La vacante ya no aparece en el catálogo.

**Dónde está el código**
- Botones y confirmación: `src/components/empresa/DetalleVacanteModal.tsx` (líneas 470-495,
  aproximadamente).
- Acciones actuales: `cerrarVacanteAction` y `concluirSeleccionVacanteAction` en
  `src/actions/vacantes.ts` (líneas 373-442, aproximadamente).
- La lógica que hoy da la respuesta más tarde está en `src/lib/trabajos/procesarCierreVacante.ts`; se
  puede reutilizar para hacerlo al momento.

**Con qué se cruza**
- **16 · Seleccionar a un candidato:** ese ticket quita las plazas y las reservas; aquí no se tocan.
- **12 · Qué puede hacer una empresa según su estado:** define quién puede cerrar. Si todavía no está
  listo, deja la revisión de hoy (solo empresa aprobada) y avísalo en el MR.
- **4 · Correos con ZeptoMail:** el correo usa `sendEmail`, con el proveedor que haya en ese momento.
- **21 · La escuela retira una vacante:** reutiliza este cierre.

**Reglas y hallazgos:** RN-VAC-06, RN-POS-10 · DEC-033, DEC-053, DEC-067 · HZ-27 (parte)

**Hecho cuando:**
- hay pruebas con "RN-VAC-06" y "RN-POS-10" en su nombre;
- `npm run lint` y `npm run build` no dan errores nuevos;
- RN-VAC-06 está marcada ✅ en `docs/spec/03-vacante.md`.

### 26 · [Postulación] Para postular solo se pide lo necesario
**Tipo:** Historia

**Qué queremos**
Que un estudiante pueda postular si su perfil tiene lo básico: estado y municipio, biografía, al menos
una habilidad y un CV. La foto y la experiencia dejan de ser obligatorias.

**Por qué**
- Hoy se exige el perfil al 100 %, que incluye foto y experiencia o un proyecto. Muchos estudiantes
  buscan su primer trabajo y no tienen experiencia, así que no pueden postular.
- Hay dos errores más. La experiencia que se agrega en el perfil no cuenta para ese 100 %. Y quien llegó
  al 100 % una vez puede postular siempre, aunque después borre su CV.
- Se bloquea a los estudiantes con estatus académico "inactivo", aunque lo acordado es no bloquear por
  estatus.

**Cómo está hoy (para reproducirlo)**
1. Registra un estudiante y llena ubicación, biografía, una habilidad y un CV, sin foto ni experiencia.
2. Ve a Vacantes → abre una → Postular.
3. Aparece "Tu perfil debe estar completo al 100%. Te falta: …", y en la lista vienen la foto y la
   experiencia.

**Cómo debe quedar**
1. Al postular, Joby revisa el perfil tal como está en ese momento: estado y municipio, biografía, al
   menos una habilidad y un CV. Nada más.
2. Si falta algo, el aviso dice solo lo que falta. Por ejemplo: "Para postular te falta: biografía y
   CV."
3. Ya no importa si alguna vez llegó al 100 %: si borró su CV, no puede postular hasta subir otro.
4. El estatus académico no bloquea: cualquier estudiante verificado puede postular.
5. La barra de avance del perfil se queda como está y sigue sugiriendo foto y experiencia. Pero la
   experiencia agregada en el perfil sí debe contar en ella.
6. En vacantes de estadía hay un aviso sobre los trámites en Vinculación, con una casilla
   "Entiendo que…". Esa casilla la debe revisar también el servidor, y el aviso debe aparecer también al
   editar la postulación.
7. Todo esto aplica igual desde la app.
8. La lista de requisitos queda en un solo lugar del código, para poder cambiarla después sin buscarla
   en varios archivos.
9. El texto de "Acerca de" que dice que solo los alumnos de los últimos cuatrimestres postulan se
   corrige.

**Cómo comprobarlo**
1. Un estudiante sin foto ni experiencia, pero con lo básico, postula sin problema.
2. Borra su CV e intenta postular: el aviso dice "te falta: CV" y nada más.
3. Un estudiante con estatus "inactivo" puede postular.
4. En una vacante de estadía, si no marca la casilla, la postulación no se guarda, ni desde la web ni
   desde la app.
5. Al agregar una experiencia en el perfil, la barra de avance sube.

**Dónde está el código**
- La revisión de requisitos está repetida en dos lugares de `src/actions/postulaciones.ts` (líneas 40-50
  y 140-150, aproximadamente).
- El cálculo del avance: `calcularProgresoEstudiante` en `src/lib/perfilEstudiante.ts`.
- Postular y aviso de estadía: `src/components/ModalPostulacion.tsx`.
- Editar la postulación: `src/app/(dashboard)/mis-postulaciones/PostulacionCard.tsx`.
- App: `src/app/api/v1/postulaciones/route.ts`.
- Texto de "Acerca de": `src/app/acerca-de/AcercaDeClient.tsx:160`.

**Con qué se cruza**
- **10 · Matrícula y estatus académico:** ese ticket elimina el estatus "inactivo"; aquí solo se quita
  el bloqueo.
- **9 · Dar de baja al estudiante:** ahí se corrige que, después de darse de baja, pueda volver a
  postular a la misma vacante.

**Reglas y hallazgos:** RN-POS-01, RN-POS-02, RN-POS-16 · DEC-039, DEC-044 · HZ-09, HZ-40, HZ-85,
HZ-54 (parte)

**Hecho cuando:**
- hay pruebas con el ID de cada regla en su nombre;
- `npm run lint` y `npm run build` no dan errores nuevos;
- las reglas están marcadas ✅ en `docs/spec/04-postulacion.md`.

### 27 · [Cuentas] Iniciar sesión y código de verificación: cada quien por su acceso y con límite de intentos
**Tipo:** Tarea (seguridad)

**Qué queremos**
Que entrar a Joby sea seguro:
- cada rol entra por su propio acceso;
- los intentos fallidos tienen límite, al iniciar sesión y al escribir el código de verificación;
- los errores no revelan qué correos están registrados;
- al entrar, Joby solo lleva a páginas propias.

**Por qué**
Hoy hay cinco huecos:
- El error revela si un correo está registrado y con qué rol, aunque la contraseña sea inventada.
- No hay límite de intentos al iniciar sesión, así que se pueden probar contraseñas sin fin.
- El código de verificación de 6 dígitos tampoco tiene límite: alguien podría adivinarlo y saltarse la
  verificación del correo. Además, iniciar sesión con un código vencido reinicia la espera para pedir
  otro.
- Si alguien altera el formulario, cualquier rol puede entrar por cualquier acceso.
- Un enlace de inicio de sesión preparado puede mandar al usuario a un sitio falso justo después de
  entrar.

**Cómo está hoy (para reproducirlo)**
1. Ve a `/login`, pestaña Empresa. Escribe el correo de un estudiante y una contraseña inventada.
   Aparece "Este correo no está registrado como empresa. ¿Intentaste iniciar sesión como estudiante?",
   lo que confirma que el correo existe.
2. Intenta 50 veces con una contraseña incorrecta: nunca se bloquea.
3. Regístrate y, en la pantalla del código, escribe un código incorrecto muchas veces: el código nunca
   deja de servir.
4. Abre `/login?redirect=https://google.com` y entra con datos correctos: te manda fuera de Joby.

**Cómo debe quedar**
1. Primero se revisa la contraseña. Si el correo no existe o la contraseña es incorrecta, el mensaje
   siempre es "Credenciales incorrectas."
2. Solo con la contraseña correcta, si eligió la pestaña equivocada, se muestra el aviso de hoy
   ("¿Intentaste iniciar sesión como estudiante?"). En el acceso de admin, el aviso es "Este correo no
   tiene permisos de administrador."
3. Estudiante y empresa entran por `/login`, según su pestaña; el admin, por `/admin/login`. Si llega un
   tipo de acceso desconocido, se rechaza.
4. Límite de intentos al iniciar sesión, en dos niveles:
   - **Misma cuenta, misma conexión:** 10 intentos fallidos en 15 minutos obligan a esperar 15 minutos
     para volver a intentar esa cuenta desde ahí.
   - **Misma cuenta, cualquier conexión:** 30 intentos fallidos en 1 hora bloquean la cuenta por 1
     hora, y el dueño recibe un correo: "alguien intentó entrar; si no fuiste tú, cambia tu
     contraseña". Restablecer la contraseña quita el bloqueo.
   - **Nunca se bloquea una conexión completa:** en el campus muchos alumnos comparten la misma red.
5. El código de verificación deja de servir después de 5 intentos fallidos y hay que pedir uno nuevo,
   con la espera de reenvío de siempre. Iniciar sesión con un código vencido ya no reinicia esa espera.
6. Los contadores se guardan en la base de datos. El limitador que ya existe guarda todo en la memoria
   del servidor y no funciona bien en Vercel.
7. Después de entrar, solo se redirige a páginas de Joby (direcciones que empiezan con "/"). Cualquier
   otra dirección lleva al inicio de su rol. Lo mismo en la pantalla del código de verificación.
8. "Reactivar cuenta" tampoco revela si un correo existe.
9. Todo aplica igual en la app.

**Cómo comprobarlo**
1. Repite los pasos de "Cómo está hoy":
   - el paso 1 debe decir "Credenciales incorrectas.";
   - en el paso 2, al intento 11 pide esperar;
   - en el paso 3, al quinto código incorrecto pide uno nuevo;
   - en el paso 4, te deja dentro de Joby.
2. Con la contraseña correcta en la pestaña equivocada, sí aparece el aviso.
3. Tras 30 intentos fallidos a la misma cuenta, se bloquea y llega el correo al dueño. Después de
   restablecer la contraseña, puede entrar.

**Dónde está el código**
- `src/actions/auth.ts`: `loginAction` (los mensajes están en las líneas 28-42; el reinicio de la espera
  con un código vencido, en las 64-74), `verificarOTPAction` (línea 135) y `reactivarCuentaAction`
  (línea 306).
- Pantallas: `src/app/login/page.tsx` (la redirección está en las líneas 53-83),
  `src/app/admin/login/page.tsx` y `src/app/verificar-correo/OTPClient.tsx` (línea 157).
- App: `src/app/api/v1/auth/login/route.ts` y `src/app/api/v1/auth/verify-otp/route.ts`.
- Los contadores necesitan una tabla nueva en la base de datos.

**Con qué se cruza**
- **1 · Ordenar las migraciones:** la tabla nueva se agrega después de ese ticket.
- **4 · Correos con ZeptoMail:** el correo al dueño usa `sendEmail`.
- **7 · Registro:** ahí se envía el código; aquí solo se limitan sus intentos.
- **8 · Recuperar la contraseña:** ahí se corrige el mensaje de recuperación.
- **19 · Centro de ayuda:** puede usar estos mismos contadores para limitar envíos.
- **20 · Desactivar cuentas y cerrar sus sesiones:** ahí se hace que una sesión se pueda cortar; aquí no
  se toca la sesión.
- **24 · App móvil:** ahí se limita la app a estudiantes.

**Reglas y hallazgos:** RN-CTA-04, RN-CTA-08, RN-CTA-09, RN-CTA-18 · DEC-007, DEC-073, DEC-075 ·
HZ-06, HZ-08, HZ-11, HZ-45, HZ-84

**Hecho cuando:**
- hay pruebas con el ID de cada regla en su nombre;
- `npm run lint` y `npm run build` no dan errores nuevos;
- las reglas están marcadas ✅ en `docs/spec/01-cuentas.md`.

## Pendientes

No son ticket todavía.

| Tema | Qué falta | Reglas y hallazgos |
|---|---|---|
| Chat | Decidir si entra en la versión final (P-GEN-05). Será un ticket: corregirlo o apagarlo con un interruptor | RN-NOT-11 · HZ-22, HZ-24, HZ-70, HZ-74, HZ-80 |
| Producción | Decidir dónde se aloja Joby (P-GEN-06). Será un ticket: sacar imágenes y PDFs de la base de datos, programar la tarea diaria, etc. | — |
| Comunidad y testimonios | Se definen después (DEC-058) | HZ-26, HZ-60, HZ-69, HZ-83 |
| Retirarse después de 5 minutos | No se corrige (DEC-038) | HZ-43 |

## Tickets anteriores

Los tickets KAN-1 a KAN-25, anteriores a este spec, se descartan (DEC-077).

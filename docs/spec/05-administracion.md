# 05 · Administración (la escuela)

Qué puede controlar Vinculación desde el panel de administración y qué le falta.

## Resumen

- Hoy la escuela **solo administra empresas** (revisión, aprobación, rechazo, correcciones,
  suspensión, reactivación). Esa parte está bien construida.
- **No puede administrar estudiantes, vacantes ni otros admins**, ni desactivar cuentas (HZ-44,
  HZ-32, HZ-19).
- **Decidido (2026-10-21):** sección de Estudiantes (DEC-045), lista de vacantes con "Retirar vacante"
  (DEC-046), estados desde los que se rechaza o suspende (DEC-047), alta y baja de admins (DEC-048),
  bitácora de toda acción (DEC-050) y medición del tiempo de revisión sin prometer plazo (DEC-051). La
  moderación de comunidad se documenta como está y se resuelve después (DEC-049).
- Las postulaciones abiertas ya no dependen de la escuela: todos los cierres son automáticos (DEC-011,
  DEC-026, DEC-031, DEC-033, DEC-046).

## 1. Cómo funciona hoy

### 1.1 Entrada y menú — `src/app/admin`

- **Entrada:** `/admin/login` (`src/app/admin/login/page.tsx`). Ninguna página pública enlaza ahí. El
  login rechaza a quien no sea ADMIN (`src/actions/auth.ts:31-33`) y no pide verificar el correo
  (`:61`).
- **Layout** (`admin/(dashboard)/layout.tsx:11-35`): sin sesión → `/admin/login`; si no es ADMIN →
  `/inicio`; si el admin no tiene nombre, muestra "Completar perfil". No revisa si la cuenta está
  activa (HZ-32).
- **Menú** (`src/components/SidebarAdmin.tsx:60-82`): Dashboard (`/admin`) · Gestión de Empresas
  (`/admin/empresas`) · Personal y Config (`/admin/configuracion`, solo en el menú del superadmin) ·
  Cerrar sesión.
- **Fuera del menú:** `/admin/moderacion` (solo escribiendo la dirección) y `/admin/configuracion` para
  un admin normal, que entra con el botón "Configurar sistema" del Dashboard (`(dashboard)/page.tsx:117`).
- El panel no tiene campana de avisos (HZ-68).

### 1.2 Dashboard — `admin/(dashboard)/page.tsx`

| Tarjeta | Qué cuenta | Lleva a |
|---|---|---|
| Empresas Pendientes | PENDIENTE (`:15`) | `/admin/empresas?tab=PENDIENTE` |
| Esperando Corrección | REQUIERE_CAMBIOS | su pestaña |
| Empresas Activas | APROBADA | su pestaña |
| Cuentas Suspendidas | SUSPENDIDA | su pestaña |
| Cuentas Rechazadas | RECHAZADA | su pestaña |
| Vacantes Activas | Lo que ve el estudiante en el catálogo (`filtroVacanteVisibleParaEstudiantes`, KAN-46) | `/admin/vacantes?estado=CATALOGO`, con el mismo filtro (KAN-46) |

No hay tarjeta de empresas SIN_ENVIAR.

### 1.3 Empresas — `admin/(dashboard)/empresas`

- **Lista:** pestañas Todas, Pendientes, Requiere Cambios, Aprobadas, Rechazadas y Suspendidas
  (`page.tsx:36-43`); las SIN_ENVIAR solo salen en "Todas". Búsqueda por nombre comercial, RFC y razón
  social. Sin paginación (HZ-18). La columna "Fecha Act." es la última edición, no la fecha de envío.
- **Ficha** (`[id]/RevisionWizardClient.tsx`): pestañas Info General, Docs Legales (con la CSF) y
  Reclutador, más el "Historial de Ping-Pong" (los mensajes enviados a la empresa). **No muestra sus
  vacantes ni sus candidatos.**
- **Transiciones que acepta el servidor** (`TRANSICIONES_PERMITIDAS` y `accionesAdminEmpresa` en
  `src/lib/transicionesEmpresa.ts`, desde KAN-36): las de RN-EMP-04.

| Origen | Destino | Actor |
|---|---|---|
| SIN_ENVIAR / REQUIERE_CAMBIOS | PENDIENTE | Empresa |
| PENDIENTE | REQUIERE_CAMBIOS, APROBADA, RECHAZADA (solo si nunca fue aprobada, DEC-084) | Admin |
| APROBADA | REQUIERE_CAMBIOS, SUSPENDIDA | Admin |
| REQUIERE_CAMBIOS | SUSPENDIDA, si ya fue aprobada | Admin |
| SUSPENDIDA | el estado desde el que se la suspendió (APROBADA o REQUIERE_CAMBIOS) | Admin |
| RECHAZADA | REQUIERE_CAMBIOS | Admin |

- **Botones por estado:** la ficha y la lista solo muestran lo que el servidor acepta (RN-ADM-03, KAN-36):
  en revisión «Prevenir / Regresar», «Rechazar» (solo si nunca fue aprobada, DEC-084; si no, la ficha dice por qué)
  y «Aprobar» (deshabilitado con la lista de lo que falta);
  aprobada «Solicitar nuevos cambios» y «Suspender»; en correcciones «Suspender» si ya fue aprobada;
  rechazada o suspendida «Activar de Nuevo»; sin enviar, ninguno.
- Cada acción, salvo aprobar, pide motivo y deja historial (`HistorialComunicacion`). Ver §1.6.

### 1.4 Lo que no existe

| Acción | Hoy | Decidido |
|---|---|---|
| Buscar y ver estudiantes | ❌ Solo la copia del perfil de una postulación, si se conoce su número interno (`/perfil-estudiante-snapshot/[id]`, cuyo "Volver" lleva a `/admin/vacantes`, que no existe) | DEC-045 |
| Corregir matrícula | ✅ Desde la ficha del estudiante, con motivo y registro en la bitácora (KAN-35, RN-CTA-20) | DEC-045 |
| Desactivar o reactivar cuentas | ❌ Nada escribe `User.activo` | DEC-045 (DEC-011) |
| Cambiar correo o nombre comercial de una empresa | ✅ KAN-38: desde la ficha, con motivo; queda en «Historial de la cuenta» | DEC-045 (DEC-018) |
| Ver todas las vacantes o retirar una | ✅ `/admin/vacantes` y la ficha de la empresa, con «Retirar» (KAN-46) | DEC-046 |
| Ver o cerrar postulaciones | ❌ | No se necesita (DEC-045) |
| Crear o desactivar admins | ❌ Solo por script | DEC-048 |
| Enterarse de que una empresa envió su solicitud | ❌ Solo el contador del Dashboard | DEC-055 |

### 1.5 Moderación de comunidad (documentada como está, DEC-049)

- **Comunidad para usuarios:** activa para estudiantes y empresas, sin interruptor. Se llega con
  "Comunidad" en el menú del estudiante (`Sidebar.tsx:268-280`), de la empresa
  (`SidebarEmpresa.tsx:240-243`, en cualquier estado) y de la app móvil (`MobileBottomNav.tsx:23`).
  Incluye muro, comentarios, "me gusta", compartir, seguir, conexiones y grupos por carrera; las
  publicaciones pueden ser públicas. Sin imágenes.
- **Reportes:** botón "Reportar" en publicaciones, comentarios y el perfil público de la empresa
  (`ModalReportar.tsx`). Motivos: spam, acoso, suplantación, fraude o cobro, contenido inapropiado,
  exposición de datos y otro. Se guarda una copia del contenido reportado (`ReporteEvidencia`).
- **Panel:** `/admin/moderacion` (ADMIN y SUPERADMIN), fuera del menú. Lista todos los reportes sin
  paginar; muestra el contenido congelado, el comentario de quien reportó y el historial de decisiones.
- **Acciones** (`src/actions/comunidad/moderacion.ts:291-370`), todas con motivo obligatorio y registro
  en `ReporteEvento`:

| Acción | Efecto real |
|---|---|
| Descartar | Cierra el reporte |
| Ocultar contenido | Oculta la publicación o el comentario del muro. No se puede deshacer. En perfiles, testimonios o publicaciones de grupo no hace nada (`:344-356`) |
| Advertencia, Restringir publicaciones, Suspender perfil | **Solo dejan el registro** (HZ-26) |

- **Nadie recibe aviso** (ni el admin de un reporte nuevo, ni quien reportó, ni el reportado). No hay
  moderación automática ni límite de publicaciones.
- **Acoplamiento:** chat, experiencias, CV con IA y "seleccionar candidato" usan el perfil de
  comunidad (`PerfilComunidad`); apagar la comunidad exige separarlos primero. La comunidad se queda
  como está y se define después (DEC-058).
- Tamaño: unas 7,500 líneas y 14 de los 48 modelos de la base.

### 1.6 Qué queda registrado

| Acción | ¿Quién, cuándo, motivo? |
|---|---|
| Pedir correcciones, rechazar, suspender, reactivar | ✅ `HistorialComunicacion` (`adminEmpresas.ts:185,231,280,342,391`) |
| Aprobar | ❌ Nada; no se guarda qué admin aprobó (`adminEmpresas.ts:70-117`) |
| Revisar la CSF | 🟠 Solo el último dictamen; se borra al reactivar, al pedir cambios a una aprobada o cuando la empresa vuelve a subirla o cambia su RFC (`adminEmpresas.ts:269-278,380-389`, `perfilEmpresa.ts:87-112,155-164`) |
| Descargar la CSF | ❌ (`api/admin/empresas/[id]/constancia-fiscal/route.ts`) |
| La empresa envía su solicitud | ❌ No queda fecha (`perfilEmpresa.ts:476-520`) |
| Moderación | ✅ Completo (`ReporteEvento`) |
| Cambios de una postulación | ✅ `PostulacionEvento`; los automáticos aparecen como ADMIN sin id (`expirarReservas.ts:34-41`) |

La empresa ve los motivos, nunca el nombre del admin. Si se borra la cuenta de una empresa, su
historial se borra con ella.

### 1.7 Roles — `src/lib/permisosAdmin.ts` (acuerdo D-09)

| Permiso | ADMIN | SUPERADMIN |
|---|---|---|
| Dashboard, empresas, CSF, moderación | ✅ | ✅ |
| Configuración y gestión de admins | ❌ | ✅ (⬜ no hay pantalla) |

- `/admin/configuracion` no revisa el permiso: cualquier admin ve la lista de admins con su correo
  (HZ-19).
- Los admins se crean solo por script (`src/scripts/seed-admin.ts`, `prisma/seed.ts`), siempre como
  superadmin. No hay contraseña por defecto (KAN-31): `seed-admin.ts` exige `ADMIN_EMAIL` y
  `ADMIN_PASSWORD` y no muestra la contraseña; `prisma/seed.ts` (datos de prueba) usa `ADMIN_PASSWORD`.
  Sin esas variables no crean nada. No hay forma de desactivar a un admin.

### 1.8 Plazo de revisión

La app no promete plazo: la frase "24–48 horas hábiles" se quitó el 2026-09-27 (`59604ad`). El Centro
de ayuda dice "no prometemos plazos automáticos" (`centro-de-ayuda/page.tsx:103`).

## 2. Reglas

### RN-ADM-01 · Solo los admins revisan y cambian el estado de las empresas
Decisión: 🟢 Aprobada (DEC-073) · Código: ✅ Cumple

### RN-ADM-02 · El superadmin crea y desactiva admins; un admin normal no ve la configuración
Decisión: 🟢 Aprobada (DEC-048; ratifica D-09) · Código: ❌ No cumple (HZ-19)
- **Dado** un superadmin en "Personal y Config"
- **Cuando** crea un admin con correo `@utchetumal.edu.mx`, nombre y rol
- **Entonces** la persona recibe un enlace para crear su contraseña; no existe contraseña por defecto
- **Cuando** desactiva a un admin
- **Entonces** pierde el acceso y sus sesiones, y su historial se conserva
- No se puede desactivar al último superadmin.
- Un admin normal no entra a "Personal y Config" ni ve la lista de admins.

### RN-ADM-03 · El admin rechaza solo en revisión y suspende a empresas aprobadas o en correcciones
Decisión: 🟢 Aprobada (DEC-047, DEC-063, DEC-084) · Código: ✅ Cumple (KAN-36: `accionesAdminEmpresa` en `src/lib/transicionesEmpresa.ts`, usado por las acciones, la ficha y la lista)
- Rechazar: solo desde PENDIENTE y si la empresa nunca fue aprobada (DEC-084, KAN-37).
- Suspender: desde APROBADA y desde REQUIERE_CAMBIOS si la empresa ya había sido aprobada. Se guarda el
  estado de origen; al levantar la suspensión, la empresa vuelve a él (DEC-063, RN-EMP-10).
- Pedir correcciones: desde PENDIENTE y APROBADA.
- Lo demás se resuelve con Desactivar (RN-ADM-05).
- La pantalla solo muestra los botones válidos en cada estado.

### RN-ADM-04 · Al suspender una empresa, sus postulaciones abiertas se resuelven según una regla definida
Decisión: 🟢 Aprobada (DEC-026; regla completa en RN-EMP-09) · Código: ✅ Cumple (KAN-37)
Quedan congeladas con aviso; si la suspensión no se levanta en 30 días, el sistema las cierra con
mensaje neutro. El admin no tiene que resolverlas a mano.
- La tarea diaria (`suspensionesVencidas`) las cierra en la corrida del día 30 de Chetumal, junto con sus vacantes
  (PM, 2026-11-19).
- El modal de suspender dice que la empresa no verá a sus candidatos y lo de los 30 días; el de levantarla, que las
  vacantes ya cerradas siguen cerradas (textos provisionales).
- La tarjeta «Cuentas Suspendidas» del Dashboard dice «Sin candidatos y con vacantes pausadas» (HZ-54).

### RN-ADM-05 · La escuela puede desactivar cuentas de estudiantes y empresas
Decisión: 🟢 Aprobada (DEC-011; qué significa en RN-CTA-11; pantalla: DEC-045) · Código: ✅ Cumple (KAN-45)
Desde la ficha del estudiante (RN-ADM-09) y la ficha de la empresa.
- Las dos fichas muestran el estado de la cuenta, el último cambio y, si está desactivada, el motivo
  (`src/components/admin/EstadoCuentaAdmin.tsx`). Antes de confirmar, la escuela ve qué va a pasar.
- Lo pueden hacer todos los admins (`admin.cuentas.desactivar` y `admin.cuentas.reactivar` en
  `src/lib/permisosAdmin.ts`). Los permisos del superadmin son de KAN-47.

### RN-ADM-06 · La escuela ve todas las vacantes y puede retirar una
Decisión: 🟢 Aprobada (DEC-046, DEC-067) · Código: ✅ Cumple (KAN-46: `/admin/vacantes`, `VacantesEmpresaAdmin.tsx`, `vacanteRetiro.ts`)
- **Dado** un admin en la lista de vacantes (con filtro por empresa y estado) o en la ficha de una empresa
- **Cuando** retira una vacante con un motivo
- **Entonces** la vacante queda CERRADA y la empresa no puede reabrirla
- **Y** sus candidatos en proceso pasan a RECHAZADA con el mensaje "La vacante ya no está disponible.
  Te invitamos a seguir postulando" y aviso; los seleccionados no cambian
- **Y** las postulaciones que siguen en su ventana de gracia también pasan a RECHAZADA en ese momento
  (DEC-067)
- **Y** la empresa recibe aviso con el motivo
- La tarjeta "Vacantes Activas" del Dashboard lleva a esa lista y cuenta lo mismo que ve el estudiante
  (DEC-046). Usa la misma función del catálogo (`filtroVacanteVisibleParaEstudiantes`) y abre la lista con el
  filtro «Visibles en el catálogo», que usa esa misma función.
- Se retira lo que todavía no está concluido: Abierta, Pausada, Vencida o cerrada con el antiguo «Cerrar
  recepción» (PM, 2026-11-17). Puede retirar cualquier admin, no solo el superadmin.
- Quién, cuándo y el motivo quedan en la bitácora (RN-ADM-07); su pantalla es de KAN-47.
- Las vacantes se siguen publicando sin revisión previa de la escuela (DEC-046).
- Regla de la vacante: RN-VAC-12.

### RN-ADM-07 · Toda acción administrativa queda en una bitácora
Decisión: 🟢 Aprobada (DEC-050) · Código: 🟠 Parcial (HZ-36; la tabla existe desde KAN-35 y hoy solo guarda las correcciones de matrícula)
- Guarda quién, cuándo, qué, sobre quién o qué, motivo y estado antes y después.
- La tabla es `BitacoraAdmin` (KAN-35). KAN-47 le agrega las demás acciones y su pantalla. Quién hizo
  la acción va en `actorTipo` (ADMIN, SISTEMA o EMPRESA) y qué id usa cada `objetivoTipo` está en
  `src/lib/cuentas/bitacora.ts`. Al borrarse la cuenta de un estudiante, por cualquiera de los tres
  borrados, su antes y después se vacían; el `motivo` se conserva y no debe llevar datos personales.
- Incluye el envío de la solicitud de la empresa y las acciones automáticas como "Sistema".
- No se edita ni se borra; se conserva aunque la cuenta se borre, sin datos personales.
- Solo la ven los admins.

### RN-ADM-08 · Los admins se enteran de las empresas pendientes de revisión
Decisión: 🟢 Aprobada (DEC-055; regla completa en RN-NOT-05) · Código: 🟠 Solo como conteo en el panel; sin aviso
Cada solicitud manda un correo a todos los admins y un aviso a la campana del panel.

### RN-ADM-09 · La escuela busca estudiantes, corrige su matrícula y desactiva su cuenta
Decisión: 🟢 Aprobada (DEC-045) · Código: ✅ Cumple (la corrección de la matrícula, desde KAN-35)
- Desde KAN-45 existe la sección **Estudiantes** (`/admin/estudiantes`). Busca por nombre, apellidos,
  matrícula o correo, con 20 por página. La ficha (`/admin/estudiantes/[id]`) muestra los datos de la
  cuenta, el estatus académico y el estado de la cuenta, y permite desactivarla o reactivarla. No
  muestra postulaciones.
- Busca por nombre, matrícula o correo.
- La ficha muestra datos de cuenta, estatus académico y estado de la cuenta; no muestra postulaciones.
- Corrige la matrícula con motivo (RN-CTA-20) y desactiva o reactiva la cuenta (RN-CTA-11).

### RN-ADM-10 · No se promete plazo de revisión; se mide cuánto espera cada solicitud
Decisión: 🟢 Aprobada (DEC-051) · Código: ⬜ No existe (no se guarda la fecha de envío)
- La empresa ve "Enviada el <fecha>" en su panel.
- El admin ve cuántos días lleva cada solicitud, ordenadas de la más antigua a la más reciente.

## 3. Preguntas abiertas de este dominio

P-ADM-01 a P-ADM-07 en [`preguntas-abiertas.md`](preguntas-abiertas.md#administración): todas
respondidas (2026-10-20 y 2026-10-21). El aviso a los admins se decidió en P-NOT-04 (DEC-055).

## 4. Hallazgos relacionados

HZ-18, HZ-19, HZ-26, HZ-27, HZ-32, HZ-34, HZ-36, HZ-44, HZ-68, HZ-69 en [`hallazgos.md`](hallazgos.md).

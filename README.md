# 🎓 JobBy - Bolsa de Trabajo UT Chetumal

Plataforma de vinculación estudiantil y profesional para la Universidad Tecnológica de Chetumal. Construida con un stack moderno enfocado en rendimiento y escalabilidad.

## 🛠 Tecnologías Utilizadas
* **Framework:** Next.js 15 (App Router)
* **Lenguaje:** TypeScript / Node.js (v24+)
* **Base de Datos:** PostgreSQL
* **ORM:** Prisma 6
* **Estilos:** Tailwind CSS 4
* **Componentes UI:** shadcn/ui + lucide-react

---

## 🚀 Guía de Instalación Rápida para Desarrolladores

Para levantar el proyecto en tu máquina local, sigue estos pasos en orden:

### 1. Requisitos Previos
Asegúrate de tener instalado en tu computadora:
* [Node.js](https://nodejs.org/) (Versión 20 o superior. Recomendado v24+).
* [PostgreSQL](https://www.postgresql.org/) (Debe estar corriendo en tu máquina local o tener una URL en la nube).
* Git.

### 2. Clonar el repositorio e instalar dependencias
```bash
git clone <URL_DEL_REPOSITORIO>
cd bolsa-trabajo
npm install
```

*(Nota: Al ejecutar `npm install`, todas las librerías como shadcn, Prisma y Tailwind se instalarán automáticamente. No es necesario configurarlas de cero).*

### 3. Configurar Variables de Entorno
Copia `.env.example` como `.env` en la raíz del proyecto (al mismo nivel que el `package.json`) y llena
los valores. Cada variable trae un comentario que dice para qué sirve. Nunca subas tu `.env` al repositorio.

```bash
cp .env.example .env
```

**Claves secretas obligatorias.** Sin cualquiera de estas tres, `npm run dev`, `npm run build` y
`npm run start` se detienen con un error que dice cuál falta. No hay valores de respaldo en el código
(RN-CTA-15). En Vercel deben existir en Production y en Preview.

| Variable | Para qué sirve | Cómo generarla |
|---|---|---|
| `SESSION_SECRET` | Firma la cookie de sesión | `openssl rand -hex 32` |
| `ENCRYPTION_KEY` | Cifra el enlace del perfil público del estudiante. **Exactamente 32 caracteres** | `openssl rand -hex 16` |
| `POSTULAR_INTENT_SECRET` | Firma la vacante a la que alguien quería postularse. Distinta de `SESSION_SECRET` | `openssl rand -hex 32` |

**Las demás variables de la app:**

| Variable | Para qué sirve |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL, por ejemplo `postgresql://USUARIO:CONTRASEÑA@localhost:5432/jobby_db?schema=public` |
| `NEXT_PUBLIC_APP_URL` | URL base de los enlaces absolutos (correos, QR, perfiles públicos); en local `http://localhost:3000` |
| `RESEND_API_KEY` | Envío de correos con Resend. Hoy `npm run build` falla si está vacía |
| `MINIMAX_API_KEY` | CV con IA. Si está vacía, el código manda `GEMINI_API_KEY` en su lugar |
| `CRON_SECRET` | Token que exigen las rutas `/api/cron/*` |

**Variables de los scripts de datos** (no las usa la app):

| Variable | Para qué sirve |
|---|---|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `src/scripts/seed-admin.ts` exige las dos para crear el primer superadmin. `npx prisma db seed` usa `ADMIN_PASSWORD` para `admin@utchetumal.edu.mx` |
| `SEED_EMPRESAS_PASSWORD` | Contraseña de las empresas de prueba de `npx prisma db seed` |
| `SEED_STRESS_PASSWORD` | Opcional; cuentas de `npm run seed:stress` (solo bases locales) |
| `JOBY_TEST_DATABASE_URL` | Opcional; base local exclusiva para las pruebas de integración |

#### Interruptores de funciones extra (opcionales)
Apagan una función completa sin cambiar código (RN-GEN-01, RN-GEN-02 en `docs/spec/08-transversal.md`).
Todos vienen **encendidos**: si la variable no existe, está vacía o tiene otro valor, la función se
comporta como siempre. Solo la apagan `false`, `0`, `off`, `no` o `apagado` (sin distinguir mayúsculas).
En Vercel, el cambio se aplica en el siguiente despliegue.

| Variable | Apagada |
|---|---|
| `INTERRUPTOR_RELOJ` | Oculta "Reloj Inteligente" en Configuración; `/reloj` responde "no encontrado"; vincular y desvincular se niegan; `/api/smartwatch/code` y `/api/smartwatch/poll` responden 404 |
| `INTERRUPTOR_SUSCRIPCIONES` | El límite gratis/premium de la IA (hoy comentado en `/api/perfil/importar-ia`) no puede correr |
| `INTERRUPTOR_CV_IA` | Oculta "Importar datos desde mi CV con IA", "Importar datos desde CV" y "Asistente"; `/api/cv-upload`, `/api/cv-assistant`, `/api/cv-optimize` y `/api/perfil/importar-ia` responden 404. Subir un PDF y el Magic Resume siguen funcionando |

```env
# Ejemplo: congelar el reloj y las suscripciones (DEC-058)
INTERRUPTOR_RELOJ=false
INTERRUPTOR_SUSCRIPCIONES=false
```

Se leen en `src/lib/interruptores.ts`; para agregar otro interruptor basta una línea en
`VARIABLES_INTERRUPTOR`.

### 4. Configurar la Base de Datos (Prisma)
Ejecuta estos 3 comandos estrictamente en este orden para preparar la base de datos:

```bash
# 1. Genera el cliente de Prisma (Actualiza la conexión en node_modules)
npx prisma generate

# 2. Crea las tablas reales en tu base de datos PostgreSQL
npx prisma db push

# 3. Llena la base de datos con información de prueba (Usuarios, Estudiantes, etc.)
npx prisma db seed
```

*Si el seed fue exitoso, verás un mensaje verde en la consola.* El seed no trae contraseñas fijas:
necesita `ADMIN_PASSWORD` y `SEED_EMPRESAS_PASSWORD` en tu `.env`, y sin ellas se detiene sin escribir nada.

Para crear el primer superadmin en una base sin datos de prueba (por ejemplo, producción), usa
`npx tsx --env-file=.env src/scripts/seed-admin.ts` con `ADMIN_EMAIL` y `ADMIN_PASSWORD` definidas.
La contraseña nunca se muestra en pantalla.

### 5. Iniciar el Servidor de Desarrollo
```bash
npm run dev
```

---

## 📂 Estructura del Proyecto
* `/src/app` - Páginas y rutas principales de Next.js (`/login`, `/registro`).
* `/src/actions` - Server Actions (Lógica de backend, ej: `auth.ts`).
* `/src/components/ui` - Componentes reutilizables de shadcn (Botones, Inputs). ¡No los modifiques a menos que quieras cambiar el diseño global!
* `/src/lib` - Utilidades y configuración (ej. `prisma.ts`).
* `/prisma` - Esquema de la base de datos (`schema.prisma`) y script de datos iniciales (`seed.ts`).

---

## 💡 Notas Importantes para el Equipo
* **Cambios en la Base de Datos:** Si alguien del equipo modifica el archivo `schema.prisma`, debes hacer un `git pull` y luego ejecutar `npx prisma db push` y `npx prisma generate` en tu terminal para sincronizar tu entorno.













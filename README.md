# Hábito Lector

Aplicación web para construir el hábito de leer, a solas o en pareja, con bibliotecas personales
y datos privados. El registro no está limitado a dos cuentas: cada vínculo opcional reúne a dos
personas. Incluye biblioteca, sesiones, actividad, logros, invitaciones, celebraciones y duelos;
el soporte concreto de cada función se verifica en el código.

El uso actual es en localhost, con base de datos y autenticación remotas en Neon. No funciona
sin conexión. `docs/CONTEXT.md`, `docs/REGLAS.md`, `docs/STACK.md` y `docs/DESIGN.md` son las
referencias vigentes. `docs/DESIGN_OLD.md` se conserva únicamente como archivo histórico.

## Estructura

- `docs/`: contexto funcional, técnico y visual del proyecto.
- `api/`: Bun + Elysia + TypeScript, Drizzle ORM y Neon PostgreSQL.
- `web/`: Angular + Tailwind CSS v4. La interfaz se desarrolla en paralelo a la API.

## Variables de entorno

Copia `.env.example` a `.env` en la raíz y completa:

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Cadena de conexión de Neon PostgreSQL. |
| `NEON_AUTH_BASE_URL` | URL de Managed Better Auth del proyecto Neon. |
| `NEON_AUTH_COOKIE_SECRET` | Secreto de al menos 32 caracteres para firmar la sesión. |
| `APP_ORIGIN` | Origen de la web. Por defecto `http://localhost:4200`. |
| `PORT` | Puerto de la API. Por defecto `3000`. |

`.env` está ignorado por Git. Sin `NEON_AUTH_BASE_URL` o `NEON_AUTH_COOKIE_SECRET`,
la API arranca y `/health` responde, pero el acceso queda cerrado.

## API

```bash
bun install
bun run dev          # API en http://localhost:3000
bun run dev:web      # Angular en http://localhost:4200
```

Endpoints de autenticación y diagnóstico (la lista completa de rutas está en `api/src/app.ts`):

- `GET /health` — público.
- `GET /me` — requiere sesión; responde `401` sin sesión.
- `POST /api/auth/sign-in/email`, `POST /api/auth/sign-up/email`,
  `POST /api/auth/sign-out` — puente de autenticación de mismo origen.
- `GET /api/auth/get-session` — sesión actual para el cliente de la web.

El usuario se obtiene siempre de la sesión validada en el servidor. La API no acepta
identificadores de usuario enviados por el navegador.

La web usa `/api` a través del proxy de Angular, de modo que la cookie queda en el
origen `http://localhost:4200`. La API también acepta llamadas directas desde
`http://localhost:4200` con CORS y credenciales.

## Base de datos

```bash
bun run db:generate   # genera la migración Drizzle
bun run db:migrate    # aplica las migraciones contra DATABASE_URL
```

La primera migración crea `readers`, la identidad interna asociada al id de Neon
Auth. No es un perfil público. Si faltan credenciales, la migración queda generada
y lista para aplicarse cuando exista `DATABASE_URL`.

## Cloudflare Workers

Elysia usa su adaptador experimental para Workers. La comprobación mínima de
empaquetado se ejecuta sin desplegar:

```bash
bun run worker:check
```

El destino previsto de publicación está en `wrangler.jsonc`; el uso actual en localhost no
requiere un despliegue.

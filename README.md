# Hábito Lector

Aplicación web privada para dos lectores. Este incremento deja el esqueleto del
proyecto, la API protegida y la sesión de usuario con Neon Auth.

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
| `ALLOWED_EMAILS` | Las dos identidades autorizadas, separadas por coma. |
| `APP_ORIGIN` | Origen de la web. Por defecto `http://localhost:4200`. |
| `PORT` | Puerto de la API. Por defecto `3000`. |

`.env` está ignorado por Git. Sin `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` y
`ALLOWED_EMAILS`, la API arranca y `/health` responde, pero el acceso queda cerrado.

## API

```bash
bun install
bun run dev          # API en http://localhost:3000
bun run dev:web      # Angular en http://localhost:4200
```

Endpoints:

- `GET /health` — público.
- `GET /me` — requiere sesión; responde `401` sin sesión y `403` si el correo no
  está en `ALLOWED_EMAILS`.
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

El destino de publicación está en `wrangler.jsonc`; no se despliega en este
incremento.

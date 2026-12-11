# Hábito Lector — Tecnologías y arquitectura

## Stack preferido

| Capa | Tecnología |
|---|---|
| Frontend | Angular |
| Estilos | Tailwind CSS v4 |
| Lenguaje | TypeScript |
| Runtime y gestor de paquetes | Bun |
| Backend/API | Elysia |
| Base de datos | Neon PostgreSQL |
| ORM y migraciones | Drizzle ORM |
| Autenticación | Neon Auth / Better Auth |
| Despliegue de API | Cloudflare Workers |

## Decisiones y flexibilidad
- Elysia es la opción preferida para la API.
- Hono es una alternativa válida si se demuestra una incompatibilidad técnica concreta de Elysia con el despliegue o el entorno elegido. Si se cambia, debe explicarse brevemente la razón.
- Cloudflare Workers es el destino previsto para la API.
- Mantener los servicios dentro de planes gratuitos siempre que sea viable. El objetivo es evitar costes mensuales.
- No añadir infraestructura, servicios o dependencias sin una necesidad clara.
- Las decisiones tecnológicas pueden revisarse cuando la implementación revele evidencia real; no se deben convertir en dogmas.

## Desarrollo local
- Preferir HTTP simple en localhost.
- No introducir certificados locales, mkcert, OpenSSL ni configuración HTTPS local salvo que exista una necesidad técnica demostrada.
- No modificar la configuración del navegador o del sistema operativo como primera respuesta a un problema local.
- Verificar el protocolo, puerto y origen del error antes de atribuirlo al frontend, API o navegador.

## Criterios arquitectónicos
- Mantener una arquitectura pequeña, adecuada para una aplicación privada de dos usuarios.
- Evitar microservicios, monorepos complejos, capas abstractas y herramientas adicionales sin beneficio claro.
- Angular se inicializa con Angular CLI (`ng new`); Bun no sustituye el scaffolding propio de Angular.
- Usar Neon PostgreSQL como persistencia y Drizzle para el acceso a datos y migraciones.
- Proteger los endpoints y los datos de cada lector mediante autenticación y autorización.
- La privacidad y la integridad de los registros son requisitos del producto, no mejoras opcionales.

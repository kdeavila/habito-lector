# Hábito Lector — Dirección visual y de interacción

> Archivo histórico, sustituido por `DESIGN.md`. Sus colores, composición, referencias y afirmaciones de estado no son instrucciones vigentes.

Estado: propuesta visual revisada v1.2, reversible. No es diseño validado. El SRS prevalece. Referencia elegida para inspiración: Getharvest — Style Reference, compartida por el propietario desde Refero Styles. Tailwind CSS v4 es la opción propuesta para estilos. No se ha implementado ni probado la interfaz.

## Intención

Biblioteca editorial contemporánea para PC: cálida, tranquila, personal y con celebraciones discretas. La tarea principal es registrar una lectura física y regresar al libro, no consumir el tiempo del lector en el software. El libro y los días acumulados son protagonistas; competencia y rachas, secundarios. Idioma español (Colombia).

## Dirección visual: biblioteca editorial cálida

Adaptación de la referencia Getharvest de Refero Styles (`DESIGN(1).md`), combinada con la identidad editorial previa de Hábito Lector. Conservar el lienzo crema, las superficies blancas, la calidez tipográfica, las formas suaves y la disciplina de un único acento funcional. No copiar la landing comercial, sus grandes bloques promocionales ni su navegación superior. El verde bosque sustituye al naranja como acento funcional; dorado y lavados cálidos son exclusivamente decorativos.

## Tokens — tema claro

| Token | Valor | Rol |
|---|---|---|
| `canvas` | #FFF8F1 | Lienzo crema de Harvest |
| `surface` | #FFFFFF | Paneles y formularios |
| `primary` | #385C45 | CTA, enlaces, foco y navegación activa |
| `primary-hover` | #2C4936 | Hover de acciones primarias |
| `primary-soft` | #E5EDE3 | Selección y actividad registrada |
| `accent` | #B18C50 | Decoración de logros, nunca texto funcional pequeño |
| `glow` | #FEE3B5 | Lavado decorativo puntual |
| `ink` | #1D1E1C | Texto principal |
| `muted` | #615F5C | Texto secundario |
| `border` | #D9D9D9 | Divisores |
| `control-border` | #8E8B87 | Contorno visible de inputs |
| `danger` | #A33333 | Errores reales y acciones destructivas |

Texto blanco sobre verde bosque, tinta sobre superficies claras. No usar dorado para texto funcional. Usar foco visible, etiquetas y símbolos además del color. Validar contraste durante la implementación.

## Tipografía y ritmo

- Inter (400–700) para interfaz y cuerpo; Lora (400–600) para títulos editoriales. Ambas son fuentes de licencia abierta; utilizar alternativas de sistema si no están disponibles. No incorporar MuotoWeb o Monarch sin licencia.
- Títulos de pantalla 30–34 px; secciones 20–24 px; cuerpo 15–16 px; auxiliar 13–14 px. Reservar la serif para momentos literarios, no para etiquetas y controles.
- Espaciado de interfaz: 8, 12, 16, 24, 32 px. Paneles 20–24 px; regiones 24–32 px. Reducir la escala de espacios promocionales de Harvest para un espacio de trabajo.
- Radios: paneles 20 px, portadas 12–16 px, botones e inputs 16 px, etiquetas redondeadas. Sombras discretas cálidas; no sombras intensas ni gradientes sistemáticos.
- Priorizar portadas reales cuando estén disponibles, con placeholder sin inventar edición; ocultar porcentajes si no se conoce el total. Iconos consistentes con texto en acciones críticas.

## Tailwind CSS v4 — referencia de tokens

Usar un CSS global con `@import "tailwindcss";` y `@theme`; mantener los tokens centralizados. No duplicar componentes con otra biblioteca visual. El siguiente bloque es una guía, no código instalado ni probado.

```css
@import "tailwindcss";

@theme {
  --color-canvas: #fff8f1;
  --color-surface: #ffffff;
  --color-primary: #385c45;
  --color-primary-hover: #2c4936;
  --color-primary-soft: #e5ede3;
  --color-accent: #b18c50;
  --color-glow: #fee3b5;
  --color-ink: #1d1e1c;
  --color-muted: #615f5c;
  --color-border: #d9d9d9;
  --color-control-border: #8e8b87;
  --color-danger: #a33333;
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-serif: "Lora", Georgia, serif;
  --radius-panel: 20px;
  --radius-control: 16px;
  --shadow-paper: 0 2px 12px rgb(88 65 42 / 0.07);
}
```

Utilizar clases semánticas como `bg-canvas`, `bg-primary`, `text-ink`, `rounded-panel`, `rounded-control`. Preferir componentes Angular para patrones recurrentes. Mantener clases completas detectables por Tailwind; evitar construir nombres de clases dinámicamente. No añadir dependencias visuales por defecto.

## Navegación y layout

Barra lateral persistente en PC, aproximadamente 220–240 px, con dos grupos: Mi espacio (Inicio, Biblioteca, Mi actividad, Logros) y Nuestro espacio (En pareja, Duelos, Club de lectura). Configuración al pie. Área de contenido principal flexible con ancho de lectura cómodo. En portátiles estrechos, evitar scroll horizontal mediante reducción de columnas; no diseñar aplicación móvil nativa. Sin tableros recargados de KPIs. Un encabezado y una acción primaria por pantalla. Registrar lectura accesible en Inicio y Biblioteca; panel de registro con foco y retorno a origen.

## Componentes e interacción

- Portada y título de lectura actual; selector explícito de otro libro cuando hay varias lecturas. No inventar porcentaje ni página.
- Botones primarios de texto directo: Registrar lectura, Confirmar lectura, Proponer duelo, Guardar nota privada. Acciones secundarias y destructivas claramente diferenciadas.
- Calendario con marcas neutras para ausencia de datos y símbolos/leyenda para actividad. Mostrar rachas solo si el lector lo desea.
- Formularios con detalles opcionales plegables; fechas permitidas claramente etiquetadas. Confirmar éxito solo después de guardar; al fallar, preservar datos y permitir reintento. Modal/panel no bloquea navegación para recuperación; sí exige confirmación para eliminar datos propios.
- Estado provisional de duelo visible y resultado definitivo de solo lectura. En revisión no mostrar cancelar como supuesto de diseño P-04, no como aprobación adicional.
- Privacidad explícita antes de guardar o compartir. Cuaderno personal separado de publicaciones compartidas.
- Celebraciones breves y no intrusivas, sin confeti obligatorio, contador de urgencia, alarmas de racha o mensajes de culpa. Respetar preferencia de movimiento reducido. Evitar animaciones que retrasen una acción.
- Textos ejemplo: “Registrar lectura”; “Lectura registrada para ayer”; “Sin registro”; “Tus días acumulados siguen aquí”; “Resultado definitivo”. Evitar “Fallaste”, “Tu pareja rompió la racha”, “Debes recuperar páginas”.

## Límites

No crear flujos para exportación, recuperación de cuentas, desvinculación o gestión específica de relecturas; no introducir nuevas mecánicas ni objetivos cuantitativos de rendimiento. No añadir bibliotecas visuales sin necesidad. La dirección se ajustará con el uso; no se ha validado con usuarios ni en navegador. Las decisiones de estilo son propuestas del planificador, no una elección explícita del propietario.

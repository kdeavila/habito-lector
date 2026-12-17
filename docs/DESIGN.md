# Hábito Lector — Diseño (dirección aprobada)

Estado: dirección visual aprobada por el propietario sobre una maqueta (canvas) de Inicio, Registrar lectura y Lectura registrada. Sustituye al `DESIGN.md` anterior. Referencia de origen: Getharvest (Refero), adaptada. Si algo de aquí contradice a `REGLAS.md`, manda `REGLAS.md`. Esta dirección reemplaza lo que `CONTEXT.md` decía sobre "verde bosque" y barra lateral en tonos verdes: ahora es crema + naranja, con barra lateral.

## 1. Idea de diseño

La lectura ocurre fuera de la pantalla; la app es el momento breve de contarla. Cada día lector es un **sello** en una **tarjeta de lectura**, como las fechas selladas de una tarjeta de préstamo de biblioteca. Esa es la firma visual: el libro y los sellos son los protagonistas; lo demás es discreto.

Tono: cálido, tranquilo, sin urgencia ni culpa. Un solo botón primario por pantalla.

## 2. Tokens (Tailwind v4, `@theme`; conserva los nombres existentes)

| Token | Valor | Uso |
|---|---|---|
| `canvas` | #FFF8F1 | Fondo de página |
| `surface` | #FFFFFF | Tarjetas, panel |
| `ink` | #1D1E1C | Texto principal |
| `muted` | #615F5C | Texto secundario |
| `faint` | #777571 | Días futuros y metadatos (≥4,5:1 sobre blanco) |
| `primary` | #FA5D00 | Botón primario, sellos, marcapáginas |
| `primary-hover` | #E05400 | Hover del primario |
| `on-primary` | #1D1E1C | Texto sobre `primary` (el blanco da ~3,2:1 y NO se usa) |
| `primary-text` | #B84400 | Naranja oscuro para texto pequeño, enlaces y eyebrows (~5:1 sobre crema) |
| `glow` | #FEE3B5 | Píldora del ítem de navegación activo |
| `selected` | #FFF3E3 | Fondo de opción seleccionada (junto a borde `primary` 2 px) |
| `hairline` | #EADFD2 | Bordes de barra lateral y panel |
| `card-border` | #EFE4D6 | Borde de tarjetas |
| `border` | #D9D9D9 | Divisores y contornos suaves |
| `control-border` | #8E8B87 | Contorno de inputs y botones secundarios |
| `danger` | #A33333 | Solo errores y acciones destructivas |

Portada placeholder (contenido, no paleta de interfaz): fondo #2F4A3A, lomo #243B2E, filete #E8B06A, texto #FFF8F1 / #F4E9D6.

```css
@import "tailwindcss";
@theme {
  --color-canvas:#fff8f1; --color-surface:#fff; --color-ink:#1d1e1c;
  --color-muted:#615f5c; --color-faint:#777571;
  --color-primary:#fa5d00; --color-primary-hover:#e05400;
  --color-on-primary:#1d1e1c; --color-primary-text:#b84400;
  --color-glow:#fee3b5; --color-selected:#fff3e3;
  --color-hairline:#eadfd2; --color-card-border:#efe4d6;
  --color-border:#d9d9d9; --color-control-border:#8e8b87; --color-danger:#a33333;
  --font-sans:"Inter",ui-sans-serif,system-ui,sans-serif;
  --font-serif:"Lora",Georgia,serif;
  --radius-control:16px; --radius-panel:20px; --radius-nav:12px;
  --shadow-card:0 2px 12px rgb(88 65 42 / .08);
  --shadow-book:0 14px 28px -10px rgb(40 28 16 / .45), 0 2px 4px rgb(0 0 0 / .2);
  --shadow-button:0 1px 4px rgb(0 0 0 / .2);
}
```

**Sombras: neutras y cálidas (marrón). Nunca naranja ni doradas.** Fuentes alojadas localmente con `@fontsource` (Inter 400/500/600, Lora 400/500), sin peticiones externas.

## 3. Tipografía

- Inter para interfaz y cuerpo, `letter-spacing: .015em`.
- Lora (`letter-spacing: 0`) solo para momentos editoriales: saludo, títulos de panel y tarjeta, números grandes, título en la portada.
- Escala: saludo 54 px/1,12 · panel 28 · tarjeta 24 · números grandes 60 · texto de apoyo 18/1,5 · interfaz 15–16 · auxiliar 13–14. Nada de texto funcional bajo 13 px.
- Eyebrow: 13 px, mayúsculas, 600, `primary-text`. Etiqueta de grupo en navegación: 13 px, mayúsculas, 600, `muted`, tracking .08em.

## 4. Forma

Radios: botones, inputs y opciones 16 · tarjetas y paneles 20 · ítems de navegación 12 · sellos y avatares circulares. Foco visible en todo: contorno 2 px `primary`, offset 4 px. Objetivos táctiles ≥44 px.

## 5. Estructura (PC)

- **Barra lateral fija, 248 px**, fondo `canvas`, borde derecho `hairline`. Arriba: icono de libro (`primary-text`) + "Hábito Lector" en Lora 21. Grupos: **Mi espacio** (Inicio, Biblioteca, Mi actividad, Logros) y **Nuestro espacio** (En pareja, Duelos). "Club de lectura" se añade a este grupo cuando exista. Abajo, tras un divisor: Configuración y un botón con avatar de iniciales + nombre que abre un menú con "Cerrar sesión".
- Ítem de navegación: icono de línea 20 px (trazo 1,8, SVG inline) + texto 15/500; activo = fondo `glow`, sin barras laterales de color; hover = ink al 5 %.
- **Contenido:** centrado, `max-width` 1000 px, padding 56 px (32 px bajo 1100 px de ancho), separación vertical 48 px. Sin scroll horizontal hasta 800 px.

## 6. Inicio

Dos bloques, en este orden. Sin tarjetas de KPIs.

1. **Hero** (rejilla 1,2fr / 1fr, gap 48):
   - Izquierda: eyebrow con la fecha ("Viernes 11 de diciembre", `America/Bogota`), saludo en Lora ("Hola, {nombre}." + "Tu libro te espera."), una línea de apoyo, botón primario **Registrar lectura** y enlace "Cambiar libro" (`primary-text`, subrayado).
   - Derecha: el **libro** (250×356, rotado −3°, radio 6 14 14 6, `shadow-book`) con marcapáginas naranja (22×74, muesca en V) asomando por abajo.
   - Portada real si hay URL: misma caja, `object-fit: cover`. Sin URL: portada tipográfica (autor en mayúsculas pequeñas, título en Lora 32, filete dorado). No inventar edición ni datos.
   - Si se conoce la posición: línea muted "Vas en la página N". Si no, omitirla. Nunca porcentaje sin total de páginas.
2. **Tarjeta de lectura** (`surface`, borde `card-border`, radio 20, `shadow-card`, padding 32; rejilla 1,5fr / 1fr, gap 48):
   - Izquierda: título "Tu tarjeta de lectura" (Lora 24) y mes; rejilla de 7 columnas (L M X J V S D, lunes primero) con las **dos semanas más recientes** (la actual y la anterior), `America/Bogota`. Leyenda debajo.
   - Derecha: número grande de **días lectores** (Lora 60) con "días lectores. Tus días acumulados siguen aquí." y, solo si hay pareja vinculada, **días compartidos** con el mismo formato. Todos los números vienen de la API, nunca fijos.

Textos de apoyo (propuestos, reversibles): sin registro hoy → "Tu libro te espera."; ya registrado hoy → "Hoy ya dejaste tu sello."; sin libro en "Leyendo" → "Elige tu primer libro." con botón a Biblioteca. Nunca: "Fallaste", "Tu pareja rompió la racha", "Debes recuperar páginas".

### Sellos (estado de cada día)

Celda circular de 48 px, texto 15/600.

| Estado | Aspecto |
|---|---|
| Leído | Anillo `primary` 2 px + anillo interior fino (`box-shadow: inset 0 0 0 4px #fff, inset 0 0 0 5px #FA5D00`), número en `ink`, rotación estable entre −5° y +5° (derivada del número del día, no aleatoria entre cargas) |
| Sin registro (pasado) | Solo el número en `muted`, sin marca. No es "fallo" |
| Hoy sin registro | Anillo discontinuo `primary-text` 2 px, número en `primary-text`. `aria-label` "Hoy, {día}, sin registro todavía" |
| Futuro | Número en `faint` |

La leyenda no depende del color: forma (sello / discontinuo / sin marca) + texto ("Lectura registrada", "Hoy", "Sin marca = sin registro").

## 7. Panel "Registrar lectura"

Panel lateral derecho de 480 px, `surface`, borde izquierdo `hairline`, a toda la altura. Es modal, con velo claro y foco atrapado. Se abre desde Inicio y Biblioteca. Al abrir: foco al primer control; Esc cierra sin enviar; al cerrar, el foco vuelve al botón que lo abrió.

De arriba abajo:
1. Título "Registrar lectura" (Lora 28) + botón cerrar (44 px, circular, `aria-label="Cerrar"`). Apoyo: "Cuéntalo en unos segundos y vuelve a tu libro."
2. **Libro:** fila con miniatura (48×68), título (Lora 18), autor, enlace "Cambiar". Preselecciona el libro actual; "Cambiar" lista solo libros del lector en estado "Leyendo". Sin selector nativo.
3. **¿Cuándo leíste?** tres opciones (Hoy / Ayer / Anteayer) con fecha ("Vie 11 dic"), alto ≥60 px, radio 16. Seleccionada: borde `primary` 2 px + fondo `selected`, `aria-pressed`. Contorno normal `control-border`. Ventana: hoy, ayer y anteayer en `America/Bogota`; las anteriores a la creación de la cuenta, deshabilitadas. Si cambia el día con el panel abierto, revalidar.
4. **Añadir detalles** (plegable, cerrado por defecto): páginas leídas (≥1 si se indican), última página alcanzada, minutos, comentario con la nota "Solo tú puedes verlo".
5. Al pie: línea "Al confirmar, indicas que leíste al menos una página." (RN-LEC-01), botón primario **Confirmar lectura** a todo el ancho y "Cancelar" como enlace.

Errores: mensaje en `danger` con icono, sobre el botón; se conservan todos los datos y se puede reintentar. El éxito se muestra solo tras guardar.

## 8. Estado "Lectura registrada" (el sello)

Reemplaza el contenido del panel tras guardar: sello grande (168 px, rotado −6°) con el número del día en Lora 60 y el mes abreviado en mayúsculas ("DIC", 13 px, tracking .2em, `primary-text`); título "Lectura registrada para {hoy | ayer | anteayer | fecha}" (Lora 30); "Tu tarjeta suma un día más. Ya llevas {N} días lectores."; botón **Volver a Inicio** (retorna al origen, actualiza la tarjeta y el contador).

Movimiento: el sello "se estampa" (escala 1,15→1 y asentamiento, máx. ~300 ms). Con `prefers-reduced-motion`, aparece sin animación. Sin confeti, sonidos ni contadores de urgencia.

## 9. Ilustración (previsto)

El propietario sustituirá más adelante algunos elementos por SVG propios. Haz **componentes con huecos claros** para ello: portada (hoy tipográfica), sello (hoy CSS) y estados vacíos. No generes ilustraciones ahora; deja la caja, el tamaño y el `aria-label` listos para recibirlas.

## 10. Prohibido

Degradados decorativos, sombras o brillos naranjas, tarjetas con borde lateral de color, mosaicos de KPIs, emojis, segundo color de acento, confeti, alertas de racha, texto blanco sobre naranja, tarjetas dentro de tarjetas, dependencias visuales nuevas. Las demás pantallas heredan tokens y barra lateral; no se rediseñan hasta que se acuerde su diseño.

## Estilos en el código

Los colores, radios, sombras y tamaños de letra salen de los tokens de `@theme`.
Las piezas repetidas (botón, campo, error, encabezado, sello y portada) se definen una sola vez, con clases o componentes.
La composición local, como espaciado y rejillas, puede usar utilidades de Tailwind o CSS del componente.
Los valores propios de contenidos concretos, como portadas y sellos, pueden ser explícitos.

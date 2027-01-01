# Hábito Lector — Diseño (renovación «Claro y bosque»)

Estado: dirección aprobada por el propietario sobre bocetos de alta fidelidad. Sustituye por completo al `DESIGN.md` anterior (crema y naranja). Si algo choca con `REGLAS.md`, manda `REGLAS.md`.

**Jerarquía de fuentes.** Este documento manda sobre las imágenes de `imagenes/` en tokens, contraste, estados, textos y comportamiento. Las imágenes mandan en composición, proporciones y jerarquía visual. Los bocetos usan datos de ejemplo (nombres, cifras, libros): no se copian. Hay desviaciones deliberadas respecto de las imágenes, marcadas en §11.

## 1. Idea

Un espacio de calma para leer: mucho blanco, un verde bosque como protagonista y una gama alegre de colores que **solo viven en los libros, las etiquetas y los paneles tintados**. La biblioteca se siente como un estante vivo, no como un panel de control. Sin urgencia, sin culpa, sin KPIs. El movimiento es suave y siempre opcional.

**Regla de composición (todas las pantallas).** El protagonista es un **objeto** (portada, estantería, sello), el fondo es blanco y hay **como máximo una superficie tintada por pantalla** (el panel `mint`, como «Tu semana»). El color vive en los libros, en los chips de estado y en los puntitos; las superficies son blancas. Los códigos, cifras y listas se resuelven con **tipografía y divisores**, no con recuadros ni tarjetas anidadas.

## 2. Modelo de producto que afecta a la interfaz

Decisiones del propietario. Esta tarea es de diseño, pero los textos dependen de ellas.

- Cada persona tiene su espacio **privado**: libros, estado, progreso, sesiones y notas.
- Al **vincularse** dos personas, sus bibliotecas se **unen**, pero **los libros añadidos independientemente se conservan separados** (cada persona mantiene su progreso). Así, al desvincularse, cada quien se lleva sus libros y su progreso.
- Consecuencia de interfaz: en la biblioteca unida un mismo título puede aparecer dos veces (la copia de cada persona). Decisión pendiente del propietario: cómo distinguirlas (por ejemplo, una etiqueta discreta «Añadido por {Nombre}»); no se implementa hasta decidirlo.
- Las copias derivadas de un mismo origen se muestran como una entrada por lector al revincularse. Si sus metadatos difieren, Biblioteca ofrece «Revisar cambios»: un panel muestra ambas portadas, títulos, autores y totales de páginas. Se elige y confirma una versión completa; el archivo, progreso y sesiones personales no cambian. Se puede decidir después.
- **Archivar es individual**: quien archiva deja de ver el libro; la otra persona lo sigue viendo igual.
- La metadata de un libro (título, autor, portada, total de páginas) **la ve la otra persona** cuando está vinculada, incluso si la editó quien no lo añadió.
- La interfaz obtiene `vinculado` y `nombrePareja` de la API mediante el servicio central existente. Distingue carga, error, sin vínculo y con vínculo: un fallo de consulta no equivale a estar sin vínculo.

Textos que cambian según el estado:

| Lugar | Sin vínculo | Con vínculo |
|---|---|---|
| Título de Biblioteca | «Mi biblioteca» | «Nuestra biblioteca» |
| Subtítulo de Biblioteca | «Tus libros, en un solo estante.» | «Los libros de los dos, en un solo estante.» |
| Sección de Inicio | «Tu estantería» · «N libros» | «Nuestra estantería» · «N libros compartidos» |
| Panel Agregar libro, subtítulo | «Se añadirá a tu biblioteca.» | «{Nombre} también lo verá.» |
| Panel Editar libro, aviso | (sin aviso) | «{Nombre} verá los cambios de título, autor y portada.» |
| Diálogo Archivar, texto | ««{título}» dejará de aparecer en tu biblioteca. No se pierde nada: conserva tu historial y puedes restaurarlo cuando quieras.» | lo mismo, más «{Nombre} lo seguirá viendo igual.» |

Siempre, sin importar el vínculo, en Agregar y Editar libro: «Tu estado, tu progreso y tus notas sobre este libro son solo tuyos.»

## 3. Tokens (Tailwind v4, `@theme`)

Mantén los **nombres** de los tokens existentes cuando el significado sea el mismo, para no reescribir clases; cambia los valores. Añade los nuevos.

| Token | Valor | Uso |
|---|---|---|
| `canvas` | #FFFFFF | Fondo de página (el blanco es el protagonista) |
| `surface` | #FFFFFF | Paneles, diálogos, campos |
| `sage` | #F5F8F3 | Barra lateral y cajas suaves (detalles plegables) |
| `ink` | #1B2420 | Texto principal |
| `ink-soft` | #33423A | Texto de apoyo fuerte, etiquetas de campo |
| `muted` | #5C6B63 | Texto secundario. Es el gris más claro permitido para texto |
| `faint` | #8A9890 | **Solo** elementos deshabilitados (p. ej. días futuros). Nunca texto activo |
| `selection` | #5E9C7F | Anillo de selección (verde claro, ≥3:1 sobre blanco) |
| `primary` | #1E5B43 | Botón primario, enlaces, foco, estados activos |
| `primary-hover` | #174A36 | Hover del primario |
| `on-primary` | #FFFFFF | Texto sobre `primary` |
| `primary-text` | #1E5B43 | Enlaces y eyebrows (mismo valor que `primary`; conserva el nombre) |
| `forest-deep` | #14402F | Texto sobre menta, cifras grandes |
| `mint` | #E6F2EA | Ítem de navegación activo, opción seleccionada, panel tintado |
| `butter` / `butter-ink` | #FFF3CF / #6B4E00 | Panel y chip mantequilla |
| `sky` / `sky-ink` | #E1EEFA / #1F4E7A | Panel y chip cielo |
| `lilac` / `lilac-ink` | #ECE8FA / #44347F | Chip lila |
| `blush` / `blush-ink` | #FDE4EA / #8A2A47 | Avatar, icono de diálogo rosa |
| `hairline` | #E6ECE6 | Divisores suaves y bordes de barra lateral |
| `border` | #D3DDD6 | Bordes decorativos (botones circulares, píldoras de filtro) |
| `control-border` | #7F9087 | **Contorno de inputs y opciones seleccionables** (3,3:1; ver §11) |
| `danger` | #B3392F | Error y acción destructiva |

Migración de nombres antiguos: `canvas` #FFF8F1→#FFFFFF · `primary` #FA5D00→#1E5B43 · `on-primary` #1D1E1C→#FFFFFF · `primary-text` #B84400→#1E5B43 · `glow` y `selected`→`mint` · `hairline` #EADFD2→#E6ECE6 · `card-border`→se elimina (las tarjetas planas no llevan borde) · `border` #D9D9D9→#D3DDD6 · `control-border` #8E8B87→#7F9087 · `ink` #1D1E1C→#1B2420 · `muted` #615F5C→#5C6B63 · `danger` #A33333→#B3392F · `shadow-card` y `shadow-button`→se eliminan.

```css
@import "tailwindcss";
@theme {
  --color-canvas:#fff; --color-surface:#fff; --color-sage:#f5f8f3;
  --color-ink:#1b2420; --color-ink-soft:#33423a; --color-muted:#5c6b63; --color-faint:#8a9890; --color-selection:#5e9c7f;
  --color-primary:#1e5b43; --color-primary-hover:#174a36; --color-on-primary:#fff;
  --color-primary-text:#1e5b43; --color-forest-deep:#14402f; --color-mint:#e6f2ea;
  --color-butter:#fff3cf; --color-butter-ink:#6b4e00;
  --color-sky:#e1eefa; --color-sky-ink:#1f4e7a;
  --color-lilac:#ece8fa; --color-lilac-ink:#44347f;
  --color-blush:#fde4ea; --color-blush-ink:#8a2a47;
  --color-hairline:#e6ece6; --color-border:#d3ddd6; --color-control-border:#7f9087;
  --color-danger:#b3392f;
  --font-sans:"Figtree",ui-sans-serif,system-ui,sans-serif;
  --font-serif:"Fraunces",Georgia,serif;
  --radius-control:16px; --radius-card:20px; --radius-panel:28px; --radius-pill:999px;
  --shadow-cover:0 14px 26px -12px rgb(20 40 30 / .45), 0 2px 4px rgb(20 40 30 / .15);
  --shadow-drawer:-16px 0 48px -12px rgb(20 40 30 / .28);
  --shadow-dialog:0 24px 60px -16px rgb(20 40 30 / .4);
}
```

Velo (scrim) de paneles y diálogos: `rgb(20 36 28 / .42)`.

## 4. Tipografía

**Fraunces** (variable, pesos 400 y 600, con eje `opsz`) para títulos y cifras. **Figtree** (400, 500, 600) para interfaz y cuerpo. Ambas de licencia abierta; alójalas **localmente** con `@fontsource` o `@fontsource-variable` (verifica los nombres de paquete disponibles), sin peticiones externas ni CDN. `letter-spacing: -.01em` en Fraunces.

Escala de tamaños, como tokens `--text-*` en `@theme` (ningún `font-size` en px suelto en los CSS de componentes):

| Token | px / interlineado | Uso |
|---|---|---|
| `display` | 58 / 1.06 | Saludo de Inicio |
| `title` | 52 / 1.08 | Título de pantalla (H1) |
| `title-sm` | 48 / 1.08 | Título largo (p. ej. «Keyner y Camila») |
| `heading` | 34 / 1.1 | Título del libro actual, paneles tintados, sello |
| `panel` | 32 / 1.1 | Título de panel lateral |
| `section` | 26 / 1.15 | Título de sección y de diálogo |
| `card` | 18 / 1.2 | Título de libro y de sesión en listas |
| `numeral` / `numeral-xl` | 64 / 104 | Cifras grandes (días lectores / compartidos) |
| `lead` | 18–19 / 1.5 | Texto bajo el título |
| `body` | 16 / 1.5 | Cuerpo |
| `ui` | 15 | Controles, botones, ítems |
| `small` | 14 | Ayudas, metadatos |
| `caption` | 13 | Eyebrow, etiquetas, chips |

**Eyebrow:** 13 px, mayúsculas, 600, `tracking .12em`, color `primary-text`. El mínimo absoluto de cualquier texto es 12 px («+N» de los puntitos). Serif solo en: H1, saludo, títulos de paneles, diálogos y tarjetas, y cifras. Nada de serif en botones, etiquetas o campos.

## 5. Forma, sombra y espacio

- **Radios:** botones primarios y secundarios, chips y filtros en píldora (`pill`); campos y opciones 16–18; tarjetas 20; paneles tintados, drawer y diálogos 28 (el drawer solo en sus esquinas izquierdas); portadas 3 12 12 3; avatares y sellos circulares.
- **Sombras:** solo tres (`cover`, `drawer`, `dialog`). Todo lo demás es plano, sin bordes ni sombras. Sin degradados decorativos.
- **Espacio:** base 4 px. Valores habituales: 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 56, 72. Padding de página 56×72; separación entre bloques 40; rejillas 24–56.
- **Foco visible:** contorno 2 px `primary`, offset 4 px, en todo lo interactivo. En campos, además, borde `primary` y halo `mint` de 4 px.

## 6. Layout (PC)

- **Barra lateral** de 232 px, fondo `sage`, sin borde. Arriba: icono de libro + «Hábito Lector» (Fraunces 22/600, `forest-deep`). Grupos «Mi espacio» (Inicio, Biblioteca, Mi actividad, Logros) y «Nuestro espacio» (En pareja, Duelos). Abajo: Configuración y el usuario (avatar de iniciales + nombre). Ítem: icono 20 px + texto 15/500, padding 11×16, radio 14; hover `rgb(27 36 32 / .06)`; **activo = fondo `mint` + texto `forest-deep` 600**, sin barras laterales.
- **Contenido:** `max-width` 1160 px centrado, padding 56×72 (32 px bajo 1100 px).
- **Rejilla de libros:** `repeat(N, minmax(0, 1fr))`, gap 44×28; N = 5 desde 1280 px, 4 desde 1024, 3 desde 800, 2 por debajo. Las portadas son **fluidas** (`aspect-ratio: 2/3`, ancho 100 %); nunca ancho fijo.
- Inicio: el hero (libro + panel de semana) pasa a una columna bajo 1000 px. Sin scroll horizontal hasta 800 px.

## 7. Movimiento

Sutil y siempre opcional. Define en estilos globales: `rise` (entrada: opacidad 0→1 y subida 14 px, .7 s `cubic-bezier(.2,.7,.2,1)`, escalonada con `--i` × 80 ms), `pop` (escala .6→1.08→1, .5 s, retraso `--i` × 60 ms + 300 ms) y `lift` (al pasar el cursor, `translateY(-6px) rotate(-1deg)`, .3 s). Se aplican solo a los bloques de primer nivel de una vista **al entrar en ella**, no cada vez que cambian los datos. Todo se anula con `@media (prefers-reduced-motion: reduce)`. Ningún elemento debe empezar oculto en su propio estilo: el estado inicial vive solo en los `@keyframes`. Sin confeti, sonidos ni cuentas atrás.

## 8. Catálogo de componentes

Medición sobre las 11 pantallas renovadas (usos en N de 11 pantallas). Prioridad = construir primero lo que más se repite. Política: **piezas con estructura o comportamiento → componente Angular standalone; piezas de solo estilo (botón, campo) → clases compartidas en `@layer components`**; los elementos nativos (`<button>`, `<input>`) no se envuelven.

| # | Pieza | Forma | Variantes y entradas | Medido |
|---|---|---|---|---|
| 1 | Título serif y **eyebrow** | `PageHeader` + clase `.eyebrow` | `title`, `subtitle`, ranura `actions` con `actionsAlign: 'start'\|'end'`; tamaños `title`/`title-sm` | 11 de 11 |
| 2 | **Botón primario** | clase `.btn .btn-primary` | tamaño `md` (15 px/padding 15×28) y `sm` (14/8×18); `.btn-block`; hover: `primary-hover` + `translateY(-1px)`; `disabled` | 9 de 11 |
| 3 | **Enlace-botón** | clase `.btn-link` | color `primary-text`, subrayado offset 4; variante neutra y variante `danger` | 7 de 11 |
| 4 | **Botón secundario** | clase `.btn-secondary` | pastilla blanca, borde 1.5 `primary`, texto `forest-deep` | 6 de 11 |
| 5 | **Panel tintado** | `TintPanel` | `tone`: mint (butter y sky reservados); radio 28, padding 30–32; **máximo uno por pantalla** | 6 de 11 |
| 6 | **Chip** | `Chip` | `tone`: mint, sky, butter, lilac, blush, neutral, white; ranura de icono (check, punto) | 5 de 11 |
| 7 | **Portada** | `BookCover` (existe; rehacer) | fluida o `widthPx`; `variant`: full, mini (sin texto); paleta por hash; URL real; hueco para SVG | 5 de 11 |
| 8 | **Navegación** y **avatar** | `NavItem`, `Avatar` | avatar: iniciales (primer nombre + último apellido, ignorando «de/del/la»), `tone` pastel, apilado de dos | 5 de 11 |
| 9 | **Botón circular 44 px** | clase `.btn-icon` | cerrar, mes anterior/siguiente; `aria-label` obligatorio | 5 de 11 |
| 10 | **Marca de día** (sello) | `DayMark` (reemplaza `ui/stamp`) | `variant`: `week` (44), `calendar` (48 + puntitos), `big` (sello 196), `progress` (30); `state`: read, none, today, future | 4 de 11, 60 usos |
| 11 | **Opciones tipo tarjeta** | `OptionCards` | Hoy/Ayer/Anteayer, `aria-pressed`, alto ≥64, seleccionada = borde `primary` 2 + fondo `mint` | 2 de 11 |
| 12 | **Fila con divisor** | `ListRow` | título, meta, ranura derecha (chip y acciones) | 2 de 11 |
| 13 | **Campo** | clases `.field .field-label .field-input .field-help .field-error` + `FormError` | etiqueta 14/600 `ink-soft`; input 52 px radio 16 borde `control-border`; `aria-invalid` con borde `danger` | 3 pantallas |
| 14 | **Panel lateral y diálogo** | `Drawer`, `ConfirmDialog` (existen; restilar) | diálogo `tone`: neutral (lila), caution (mantequilla), destructive (rosa + botón `danger`); ranura de icono | 3 de 11 |
| 15 | **Cifra** | `StatBlock` | número (Fraunces `numeral`) + etiqueta; `tone` para paneles tintados | Inicio, Actividad, Pareja |
| 16 | **Píldoras de filtro** | `FilterPills` | seleccionada = relleno `primary` y texto blanco; resto blanco con punto de color | Biblioteca |
| 17 | **Tarjeta de libro** | `BookCard` | portada + título + autor + chip de estado + posición + acción; modo «archivado» (portada desaturada .55, botón Restaurar) | Biblioteca, Archivados |
| 18 | **Estantería** | `Shelf` + `BookSpine` | solo en Inicio: no se comparte | Inicio |
| 19 | **Menú desplegable** | `Menu` | ancho configurable (min/max), ítems con título a dos líneas con puntos suspensivos y línea secundaria, flechas/Esc/foco; lo usan «⋯» de cada libro, «Cambiar libro» y el menú de cuenta | 3 usos |
| 20 | **Tarjeta de logro** | `AchievementCard` | ilustración (asset por archivo) con anillo de progreso (SVG, `pathLength=100`); estados obtenido / pendiente / bloqueado por vínculo | Logros |
| 21 | **Código tipográfico** | `CodeDisplay` | cuatro grupos en Fraunces 38/600 con línea discontinua debajo, sin recuadro; el botón copiar va aparte, en la fila de acciones | En pareja |
| 23 | **Marcador del duelo** | `DuelScoreboard` | dos filas (nombre + siete `DayMark week` + puntaje); `size`: normal (44) o compact (36); solo lectura | Duelos |
| 24 | **Interruptor** | `Switch` | `role="switch"`, encendido/apagado como en §9 Configuración | Configuración |
| 25 | **Sección de ajustes** | `SettingsSection` | dos columnas (título + apoyo / controles) con divisor; sin tarjeta | Configuración |
| 26 | **Barra de guardado** | `SaveBar` | sticky; Descartar + Guardar (único primario); estados guardado y error | Configuración |

## 9. Pantallas

**Inicio.** Encabezado: eyebrow con la fecha (`America/Bogota`, primera letra mayúscula), saludo «Buenas tardes, {primer nombre}.» (según la hora de Bogotá: «Buenos días» hasta las 11:59, «Buenas tardes» hasta las 18:59, «Buenas noches» después), línea de apoyo «Una página basta. El resto lo cuentas aquí.». Si existe un ritual, la línea se reemplaza por «Tu ritual: {frase}» y un enlace para editarlo en Configuración. Hero en dos columnas (1.15fr/1fr): izquierda, portada de 196 px que sube al pasar el cursor, «Lectura actual», título en Fraunces 34, autor, «Vas en la página N.» solo si la API da la posición, botón **Registrar lectura** y enlace «Cambiar libro» (abre un menú anclado al enlace de **300 px de ancho** (mínimo 260, máximo 360) con los libros en «Leyendo»: el título en `ui`/600 hasta **dos líneas** y, si no cabe, puntos suspensivos (`line-clamp: 2`), nunca partido a mitad de palabra; el autor en una línea `small` `muted`; alto máximo 320 con scroll; flechas, Esc y retorno de foco como cualquier menú accesible); derecha, `TintPanel mint` «Tu semana»: siete marcas `week` (L M X J V S D, lunes primero), cifra de **días lectores** («Tus días acumulados siguen aquí.») y, si hay vínculo, un chip butter «N días compartidos». Debajo, **estantería**: `Shelf` con hasta 9 lomos de **altura uniforme** (200 px) y grosor variable (36–52), texto del lomo en Figtree 13/600 (no serif); el libro actual sale 16 px; repisa de 10 px #E8E1D4; enlace «Ver biblioteca».
- **Acompañamiento:** bajo el saludo y el ritual, un chip `sage` muestra una sugerencia privada según RN-HAB-07. La X la oculta durante la sesión de la pestaña; no contiene enlaces ni menciona días.
- Marca `week`: leído = círculo `primary` con número blanco; hoy sin registro = borde discontinuo 2 px `primary`; sin registro = fondo blanco, número `muted`; futuro = solo número `muted`.
- Estados: ya registraste hoy → la línea de apoyo se **reemplaza** por «Hoy ya dejaste tu sello.» (mismo estilo de apoyo; no se añade una línea extra); sin libro en «Leyendo» → «Elige tu próxima lectura.» + botón a Biblioteca; sin libros → «Elige tu primer libro.»; carga discreta; error con «Reintentar».

**Mi actividad — racha individual:** junto a los días lectores, mostrar «Racha actual» y «Mejor racha», visibles por defecto. Con racha inactiva, mostrar «0 días» sin mensajes de pérdida. La preferencia en Configuración oculta estas cifras sin ocultar los días acumulados.

**Biblioteca.** H1 (§2), botón **Agregar libro**. Filtros por mi estado: Todos (seleccionado), Leyendo (punto `primary`), Por leer (punto #5B9BD5), Terminados (#E3B23C), En pausa (#9B8AD6); buscador en píldora «Buscar título o autor». Rejilla de `BookCard` (más una casilla punteada «Agregar un libro» al final). Chips de estado: Leyendo→mint, Por leer→sky, Terminado→butter con check, En pausa→lilac. En «Leyendo» aparece «Página N» y el enlace «Registrar lectura». Enlace final «Ver libros archivados». Menú «⋯» de cada libro (Editar libro, Cambiar mi estado con solo las transiciones válidas, Archivar), accesible por teclado.

**Libros archivados.** Vista aparte que **reemplaza** la rejilla (no se añade debajo): enlace «← Volver a la biblioteca», H1 «Libros archivados», texto «No aparecen en tu biblioteca, pero conservan todo su historial. Restáuralos cuando quieras.», tarjetas con chip «Archivado» y botón secundario **Restaurar**.

**Mi actividad.** H1 + texto «Tu historial de lectura. Un día sin marca no significa que no leíste, solo que no hay registro.»; a la derecha la cifra de días lectores (`actionsAlign: 'start'`). Dos columnas (1.25fr/1fr, gap 56): calendario mensual sobre blanco (navegación con `.btn-icon`, mes en Fraunces 28, marcas `calendar` de 44 px) y a la derecha un `TintPanel mint` con el día seleccionado: sesiones con portada mini, libro, detalles, «Solo tú:» + comentario, **Editar** y «Eliminar». Cada día leído es **siempre un círculo `primary`**; debajo lleva **puntitos de color** (6 px), uno por libro, **máximo tres y un «+N»**; el color es decorativo y nunca el único indicador. Los colores de los puntitos son los del fondo de la portada de cada libro. Rejilla de 7 columnas iguales con aire entre círculos (filas de 56 px): los círculos nunca se tocan. Estados: leído = círculo `primary`; pasado sin registro = círculo `sage` con número `ink-soft`; hoy sin registro = borde discontinuo `primary`; **seleccionado = anillo `selection` (verde claro) de 2 px con separación de 3**, visible también sobre un día leído; **días futuros bloqueados** = sin círculo de fondo, número en `faint`, `aria-disabled="true"`, cursor `not-allowed`, fuera del orden de tabulación y no seleccionables. Leyenda en una sola frase.

**Logros** (se conserva la composición actual aprobada por el propietario; solo se añade el chip). H1 «Logros», apoyo «Pequeños momentos que forman tu historia como lector.» y, arriba a la derecha, un chip `mint` «Has reunido N de 10» (sin barra ni porcentaje). Secciones por categoría —la actual «Progreso lector» y, a continuación, las demás del catálogo de REGLAS.md (conexión y resiliencia)— con rejilla de tres columnas de `AchievementCard`. Tarjeta: **ilustración circular de ~158 px** centrada con **anillo de progreso** (pista `hairline` de 4 px; obtenido = anillo completo `primary` y tarjeta `mint`; pendiente = arco `primary` proporcional al avance y tarjeta `sage`, con la ilustración atenuada: opacidad .55 y saturación .4), título en Fraunces, condición en `small` `muted`, divisor y pie: «Desbloqueado» (`primary`, 600) o «Pendiente» + «2 de 7 días lectores» en `muted`. Los logros de pareja sin vínculo muestran «Con tu pareja» con candado en el pie. Sin porcentajes en texto ni estado «perdido».

**Ilustraciones de logros.** Son assets sustituibles por archivo: no cambies rutas ni nombres. Hoy tienen acentos naranjas del diseño anterior y se regenerarán en la paleta nueva (línea fina `ink` al 60 %, acuarela suave en `primary`, `mint` y `sage`, acentos puntuales de girasol #F2C14E y frambuesa #B93A5F; fondo blanco puro; 1:1; sin texto ni marco, porque el anillo lo pone la interfaz). Se muestran con `mix-blend-mode: multiply` para que el blanco del fondo se funda con el color de la tarjeta.

**En pareja sin vínculo.** Misma gramática que Inicio y Biblioteca: fondo blanco, objetos como protagonistas y **ninguna superficie tintada**. H1 «En pareja» y apoyo «Puedes leer a solas o con otra persona.» **Sin ilustración** (decisión del propietario). Debajo del encabezado, dos columnas separadas por un divisor vertical `hairline` (1.25fr / 1fr, `align-items: stretch`). **Los botones de las dos columnas («Copiar código» y «Aceptar invitación») van en la misma línea**: cada columna termina en una fila de acciones de la misma altura (57 px, mismo tamaño de botón), pegada abajo, con los elementos centrados verticalmente:
- *Invita a tu pareja*: título Fraunces 28 y «Comparte este código. Caduca el {fecha y hora}.» (única información de caducidad). El **código va en tipografía, sin recuadro**: cuatro grupos de cuatro caracteres en Fraunces 38/600, `forest-deep`, `tracking .04em`, separados por 22 px, con una línea discontinua de 2 px (#B7C8BD) debajo, como la línea de una tarjeta de biblioteca. Abajo, el botón primario con icono «Copiar código» (pasa a «Copiado» 2 s con `aria-live="polite"`) y el enlace «Cancelar invitación» (`danger`). **El código se ve siempre que la invitación esté vigente**, también al recargar (la API lo conserva para quien invita; tarea A4.2). Sin invitación: «Genera un código y compártelo con tu pareja.» y botón primario «Generar código de invitación». Caducada: «Tu invitación caducó. Genera uno nuevo cuando quieras.» y botón secundario «Generar código nuevo». Respaldo (vigente sin código disponible, anterior a A4.2): «Invitación vigente», la caducidad y «Generar código nuevo».
- *¿Te invitaron?*: título Fraunces 28, «Escribe el código que te enviaron.», campo «Código de invitación» (placeholder `XXXX-XXXX-XXXX-XXXX`; se normaliza en silencio: mayúsculas, sin guiones ni espacios) y, abajo, el botón secundario **Aceptar invitación**. Error único y genérico bajo el campo (icono y borde `danger`): «Ese código no es válido o ya caducó.» (no distinguir inexistente, usado o vencido).
- Cierre editorial, sin tarjetas, paneles ni iconos: sobre un divisor `hairline`, dos columnas de texto 16/1.6: «**Al vincularse, se une**» (eyebrow `primary-text`): «Su biblioteca. Los libros repetidos siguen siendo libros separados. Los días compartidos, los duelos y las celebraciones.»; «**Siempre es solo tuyo**» (eyebrow `muted`): el estado y el progreso de cada libro, tus sesiones, tus notas, tus rituales y tus pausas. Línea final `muted`: «Si se desvinculan, cada quien conserva su biblioteca con su progreso.»
- Un solo botón primario por estado: «Generar código de invitación» o «Copiar código».

**En pareja con vínculo** (estado obtenido de la API). Bajo la cifra de días compartidos se muestran discretamente la racha compartida actual y la mejor, si el lector tiene activado «Mostrar rachas». Misma estructura que Inicio: eyebrow «En pareja», H1 `display` «Keyner y Camila.» y apoyo «Cada uno conserva sus notas, su ritmo y su pausa.» Hero en dos columnas (1.15fr / 1fr): izquierda, dos `Avatar` de 72 px apilados y la cifra **días compartidos** (`numeral-xl`, `forest-deep`) con «Entre los dos suman N días lectores.»; derecha, **el único `TintPanel` `mint`** de la pantalla: «Esta semana, juntos», siete marcas `week` (rellenas solo si los dos leyeron ese día) y «N días compartidos esta semana.» Debajo, sobre blanco: **Celebración en curso** (eyebrow, título Fraunces 34, «Meta: 15 días compartidos · cuenta desde el {fecha}», botón primario **Proponer celebración** a la derecha), una fila de 15 marcas `progress` de 42 px (cumplidas: círculo `primary` con check; pendientes: círculo con borde `control-border`) y «N de 15 días compartidos. Sin fecha límite; al llegar, los dos eligen cuándo celebrarla.» Después, `ListRow` sobre blanco: **Propuestas** (chip butter «Esperando tu respuesta» con botones Aprobar y Ahora no; chip lila «Esperando a {Nombre}») y **Celebraciones disfrutadas** (chip mint con check). Nunca se muestra qué lee la otra persona ahora: el estado de lectura es privado.

**Duelos** (solo con vínculo; sin vínculo se muestra el estado vacío «Los duelos son de a dos»). H1 «Duelos», apoyo «Una semana, un punto por cada día que lees. Sin premios ni castigos.» y el botón primario **Proponer duelo** arriba a la derecha. Secciones en este orden, todas sobre blanco **salvo el duelo en curso, que es el único `TintPanel` `mint`**:
1. **Duelo en curso** (`TintPanel mint`): eyebrow «Semana del {lunes} al {domingo}», título Fraunces 30 «Duelo en curso», chip blanco «En curso»; dos filas (tú y tu pareja) con el nombre, siete marcas `week` de 44 px (L a D; leída = círculo `primary`, hoy discontinuo, futuro atenuado, sin lectura = círculo blanco) y el puntaje en Fraunces 56 con «pts»; al pie «Un punto por cada día que lees, máximo siete.» y el enlace «Cancelar duelo» (`danger`).
2. **En revisión** (blanco; existe de lunes 00:00 a miércoles 00:00): eyebrow de la semana en `muted`, título «Resultado provisional», chip lila «En revisión», dos filas con marcas de 36 px y puntaje Fraunces 44, y «Se vuelve definitivo el {día} a las 00:00. Hasta entonces, las lecturas que registres dentro de tu ventana pueden cambiar el marcador.» con el enlace «Registrar una lectura pendiente». **No se puede cancelar desde Duelos** (DEC-20). Finalizar el vínculo desde Configuración detiene también la revisión, sin declarar un resultado definitivo (RN-USR-06).
3. **Próximo duelo**, una fila por invitación o duelo aceptado que aún no empieza: enviada → chip butter «Invitación enviada», «{Nombre} aún no responde. La invitación caduca si no acepta antes de que empiece la semana.» y el enlace «Cancelar invitación»; recibida → chip butter «Te invitó {Nombre}», botón secundario «Aceptar» y enlace «Ahora no»; aceptada y sin empezar → chip mint «Aceptado», «Empieza el lunes {n}» y «Cancelar duelo».
4. **Historial**: filas con la semana, el resultado en texto («Victoria de {Nombre}», «Empate», «Victoria compartida» si es 7–7, «Sin actividad registrada» si es 0–0), el marcador en Fraunces 26 y el chip con candado «Resultado definitivo». Texto de apoyo: «Los resultados definitivos no cambian, aunque corrijas tu historial después.» Solo aparecen los duelos finalizados; los rechazados, caducados y cancelados no tienen resultado y no se listan.
Puede coexistir un duelo nuevo con el que está en revisión (RN-DUE-07). Sin cuentas regresivas, sin revancha automática y sin lenguaje de derrota.

**Panel Proponer duelo** (drawer de 480 px, mismo patrón que Registrar lectura): título «Proponer duelo», apoyo «{Nombre} decide si acepta.», «¿Qué semana?» con `OptionCards` (las próximas tres semanas futuras de lunes a domingo, «Empieza el lunes {n}»), un párrafo de reglas («Un punto por cada día que lees, máximo siete; páginas y minutos no suman. Gana quien tenga más puntos. Si {Nombre} no acepta antes de que empiece la semana, la invitación caduca.») y el botón primario **Enviar invitación**. No se ofrece una semana que ya tenga un duelo aceptado o activo.

**Diálogo Cancelar duelo** (tono caution): «¿Cancelar este duelo?» / «Se cancela sin ganador y sin penalización, para los dos. Esto no se puede deshacer.»; botones «Volver» y **Cancelar duelo** (`danger`). Si el duelo aún no empezó o la invitación está pendiente, el título es «¿Cancelar la invitación?» con el texto «La invitación dejará de valer. No hay ninguna penalización.».

**Estados vacíos de Duelos:** sin vínculo → «Los duelos son de a dos» con «Cuando te vincules con tu pareja, podrán proponerse una semana de lectura.» y botón secundario «Ir a En pareja»; vinculados sin duelos → «Todavía no hay un duelo» con «Propón una semana. Cuenta un punto por cada día que lees, y el resultado queda en el historial.» y botón primario «Proponer duelo».

Decisión del propietario pendiente: el duelo muestra las **marcas diarias de ambas personas** durante la semana (aceptado por las dos); si se prefiere mostrar solo el puntaje, se ocultan las marcas de la otra persona.

**Configuración.** H1 «Configuración», apoyo «Solo tú ves esto.» (única información de privacidad de la pantalla). Secciones en dos columnas (a la izquierda, título Fraunces 24 y apoyo `muted` de 15 px, 290 px; a la derecha los controles, máx. 560 px), separadas por divisores `hairline`, **sin tarjetas ni paneles**:
1. **Tu cuenta** — «Así te ve tu pareja cuando estén vinculados.»: Nombre (editable), Correo (solo lectura, campo con fondo `sage`), «Zona horaria: Bogotá (fija).» y el enlace «Cerrar sesión» (neutro).
2. **Tu ritual** — «Lo que haces para empezar a leer. Es privado.»: campos «Cuando…», «En…» y «Y de gusto inmediato (opcional)», y una frase de vista previa en Fraunces 20 `forest-deep` («Leo {cuando}, en {dónde}. Después: {gusto}.»; las partes vacías se omiten).
3. **Tu vínculo** — muestra el estado real y un enlace a En pareja. Con vínculo activo, el botón rojo «Finalizar vínculo» abre el diálogo de confirmación y conserva el comportamiento existente. Sin vínculo, indica «Lees en tu espacio personal.» y ofrece «Ir a En pareja». Distingue carga y error, con opción de reintentar.
4. **Acompañamiento** — «Cómo te acompañamos cuando pasan días sin registros.»: interruptor «Sugerencias para volver a leer», activado por defecto, con «Nunca se lo decimos a tu pareja». Se guarda con la barra de guardado. El interruptor anima su transición y respeta movimiento reducido. «Mostrar rachas» está activado por defecto y se guarda con la misma barra.
5. **Pausa** (diseño futuro; no se muestra actualmente) — «Un descanso sin culpa. Es privada.»: «Una pausa silencia las sugerencias. No borra tu progreso, no frena tus libros y no cancela ningún duelo.» y el botón secundario «Activar pausa». Con la pausa activa, la sección se convierte en el **único `TintPanel` `mint`** de la pantalla: icono de luna, eyebrow «En pausa», «Estás en pausa desde el {fecha}», «Las sugerencias están silenciadas. Tu progreso, tus libros y tus duelos siguen igual.» y botón secundario «Terminar pausa». Se activa y se termina al instante, sin confirmación, y nunca se publica.
**Barra de guardado** pegada al pie del contenido (`sticky`): «Descartar» y el único botón primario «Guardar cambios» (deshabilitado sin cambios). Estados: chip neutro «Cambios pendientes», chip mint «Cambios guardados»; error «No pudimos guardar tus cambios. Lo que escribiste sigue aquí.» con «Reintentar». Aplica a Nombre, Ritual y la preferencia de sugerencias.
`Switch` (`role="switch"`, `aria-checked`): pista de 54×32; apagado = pista blanca con borde de 2 px `control-border` y círculo `control-border`; encendido = pista `primary` y círculo blanco; foco visible.
**Alcance por fases:** se muestran *Tu cuenta*, *Tu ritual*, *Tu vínculo* y la preferencia de sugerencias. La pausa personal conserva soporte en la API, pero no se muestra. Las rachas individual y compartida se muestran de forma discreta y cada lector puede ocultar ambas con el mismo interruptor. Fuera de alcance: recuperar la cuenta, exportar datos y cambiar la zona horaria.

**Panel Registrar lectura** (drawer de 480 px, esquinas izquierdas de 28, `shadow-drawer`, velo detrás; modal con foco atrapado, Esc y clic en el velo cierran, el foco vuelve al origen). Título «Registrar lectura» (`panel`), apoyo «Cuéntalo en unos segundos y vuelve a tu libro.»; fila del libro con portada mini y «Cambiar»; «¿Cuándo leíste?» con `OptionCards` (fechas en Bogotá, ventana hoy/ayer/anteayer); caja `sage` plegable «Añadir detalles» (páginas, última página, minutos, comentario con «Solo tú puedes verlo.»); al pie «Al confirmar, indicas que leíste al menos una página.», botón **Confirmar lectura** a todo el ancho y «Cancelar». Errores y validación como hasta ahora: sobre el botón, sin perder datos.

**Lectura registrada** (sustituye el contenido del drawer tras guardar): sello `big` de 196 px (círculo `primary` de 168, aro exterior de 2 px #BFDCCB, número en Fraunces 68, mes abreviado en mayúsculas 13 px #BFE3CE, rotado −6°) con seis puntos decorativos de colores alrededor (que hacen `pop`); título «Lectura registrada para {hoy|ayer|anteayer}»; «Tu tarjeta suma un día más. Ya llevas {N} días lectores.», o «Esa sesión quedó guardada. Tu día ya estaba sellado.» si el día ya contaba; botón «Volver a Inicio» o «Volver a Biblioteca» según el origen.

**Agregar libro / Editar libro** (drawer): subtítulo y avisos según §2; caja `mint` con ojo y «Tu estado, tu progreso y tus notas sobre este libro son solo tuyos.»; campos Título y Autor; caja `sage` «Más detalles» con chip «Opcionales», Enlace de la portada y Total de páginas, y «Sin portada usamos una de colores. Sin total de páginas no mostramos porcentaje.»; **Guardar libro** y «Cancelar».

**Diálogos** (centrados, 470 px, radio 28, `shadow-dialog`, velo; icono de 52 px en círculo tintado): **¿Archivar este libro?** (lila, icono de archivo; botones Cancelar / **Archivar**), **¿Eliminar esta sesión?** (rosa, icono de papelera; Cancelar / **Eliminar sesión** en `danger`; si es la única sesión del día, el texto pasa a «Ese día dejará de contar como día lector.», si no, «Ese día seguirá sellado porque tienes otra sesión.»), **¿Descartar lo que escribiste?** (mantequilla, icono de lápiz; botones **Seguir editando** como primario y «Descartar» como secundario).

## 10. Portadas y lomos

Sin imagen, la portada es tipográfica y se **elige por hash estable del título** entre seis combinaciones (fondo / motivo / acento): teal #1F6F6B sol #F2C14E · frambuesa #B93A5F arco #FDE4EA · índigo #35407A luna #C9C2F0 · azul #3A76AB estrella #FFE08A · bosque #2C6B4F anillos #8FCFA8 · violeta #7A5CB5 barras #E3D9FA. Motivos con formas CSS planas (círculos, arco, barras), escaladas con `cqw`/%, sin imágenes. Texto: autor en mayúsculas 5 cqw (mínimo 9 px) y título en Fraunces 11.5 cqw, blancos. Lomo vertical, texto legible de abajo hacia arriba. Paleta de lomos: #1F6F6B, #B93A5F, #35407A, #E3B23C (texto #3D2E00), #2C6B4F, #7A5CB5, #3A76AB, #C23D65, #1F7F79. Deja el motivo y el lomo como hueco sustituible por SVG propio.

## 11. Accesibilidad y desviaciones deliberadas de las imágenes

Contrastes calculados (mínimo 4,5:1 en texto, 3:1 en contornos de controles): blanco sobre `primary` ≈7,9 · `muted` sobre blanco ≈6 y sobre `mint` ≈4,9 · textos `-ink` sobre sus pasteles >7 · blanco sobre `danger` ≈6,3.

Desviaciones respecto de los bocetos (este documento manda):
1. **Contornos de campos y opciones sin seleccionar:** los bocetos usan #C9D5CD (≈1,5:1); en la app usa `control-border` #7F9087. Los bordes decorativos (botones circulares, píldoras de filtro) pueden seguir en `border`.
2. **Días futuros y fines de semana de la tira:** los bocetos usan grises claros (#7C8B83, #9AA8A0); usa `muted`.
3. **Lomos y portada azul:** los bocetos usan azul #5B9BD5, rosa #D9577B y aqua #2F9C95 con texto blanco; usa los tonos más oscuros de §10.
4. **Eyebrows:** unifica a 13 px (los bocetos mezclan 12 y 13).
5. **Botones:** sin sombra; el hover eleva 1 px.
6. **Mi actividad:** el calendario sigue lo implementado (círculos de 44 px con más aire), no el boceto: añade el anillo de selección claro y el bloqueo de días futuros de §9.

Además: botones y enlaces siempre `<button>`/`<a>` reales; iconos solo decorativos con `aria-hidden`, o con `aria-label`; los puntitos de color de Mi actividad llevan `aria-hidden` y el día expone un `aria-label` con los libros («10 de diciembre, 2 libros: …»); `aria-pressed` en filtros y opciones; foco atrapado en drawer y diálogo.

## 12. Prohibido

Naranja en cualquier parte (salvo las ilustraciones heredadas de Logros hasta que se regeneren); degradados decorativos; sombras fuera de `cover`, `drawer` y `dialog`; más de una superficie tintada por pantalla; recuadros blancos dentro de paneles de color; tarjetas con borde de color a un lado; tarjetas dentro de tarjetas; más de un botón primario por pantalla; emojis; colores o tamaños de letra sueltos fuera de los tokens (salvo las paletas de portadas y lomos, que son contenido); confeti; alertas de racha; textos de culpa («Fallaste», «Debes recuperar páginas»); dependencias visuales nuevas aparte de las dos fuentes.

## 13. Mapa de imágenes (`imagenes/` en la raíz del repo)

| Archivo | Pantalla o componente |
|---|---|
| `inicio.png` | Inicio (hero, semana y estantería) |
| `biblioteca.png` | Biblioteca |
| `biblioteca-archivados.png` | Vista de libros archivados |
| `mi-actividad.png` | Mi actividad |
| `en-pareja.png` | En pareja, con vínculo |
| `registrar-lectura.png` | Panel Registrar lectura |
| `lectura-registrada.png` | Estado del sello |
| `agregar-libro.png` | Panel Agregar libro (sirve también para Editar) |
| `dialogo-archivar.png` | Diálogo Archivar libro |
| `dialogo-eliminar-sesion.png` | Diálogo Eliminar sesión |
| `dialogo-descartar.png` | Diálogo Descartar cambios |
| `logros.png` | Logros |
| `en-pareja-sin-vinculo.png` | En pareja sin vínculo (código generado) |
| `en-pareja-estados.png` | Estados del panel de invitación y error de código |
| `duelos.png` | Duelos (en curso, revisión, próximo e historial) |
| `duelos-proponer.png` | Panel Proponer duelo |
| `duelos-cancelar.png` | Diálogo Cancelar duelo |
| `duelos-vacios.png` | Estados vacíos de Duelos |
| `configuracion.png` | Configuración |
| `configuracion-estados.png` | Pausa activa, guardado y error |

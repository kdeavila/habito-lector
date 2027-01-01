# Hábito Lector — Reglas de negocio

Fuente funcional única. Actualizada el 2026-12-30 para reflejar el uso individual, el vínculo opcional y el alcance inicial de Configuración. Se conservan los IDs RN para identificar reglas, no para exigir matrices ni informes. P = precisión propuesta; O = asunto abierto. Las decisiones posteriores DEC-20/21 (no cancelar durante revisión, America/Bogota) ya están incorporadas. Leer únicamente el dominio que se implementa y las reglas de permisos/fechas que le afectan.

## Reglas por dominio

### Usuarios y privacidad (USR)

| ID | Regla |
|---|---|
| RN-USR-01 | Cualquier persona puede crear una cuenta independiente; cada lector tiene control exclusivo sobre sus registros personales. La aplicación es plenamente útil sin vínculo. Privacidad no significa registro restringido a dos identidades. |
| RN-USR-02 | El vínculo es opcional y está conformado por exactamente dos lectores, con un máximo de un vínculo activo por persona. Quien genera la invitación consiente al invitar; la aceptación de la otra persona crea el vínculo sin una segunda confirmación del invitante. |
| RN-USR-03 | Solo dentro del vínculo se consultan la biblioteca compartida, los indicadores compartidos y las actividades consensuadas. Esto no concede acceso a sesiones, notas, estados ni progreso individual de la otra persona. Los duelos aceptados comparten exclusivamente puntos y fechas de lectura de su semana. |
| RN-USR-04 | Rituales, notas, estados de pausa y reflexiones personales son privados. Solo se comparte contenido mediante acción explícita de su propietario; el estado de pausa no se publica automáticamente. |
| RN-USR-05 | Cualquiera de los dos lectores puede finalizar el vínculo desde Configuración, sin aprobación de la otra persona y con confirmación explícita de quien lo solicita. Se retira inmediatamente el acceso a la biblioteca y a las actualizaciones de la otra persona; se conservan los libros y la actividad propia según RN-BIB-06. |
| RN-USR-06 | Finalizar el vínculo detiene inmediatamente toda actividad compartida: propuestas, duelos (incluidos los que estén en revisión), celebraciones y club. Se conserva el historial del vínculo sin actualizaciones posteriores; las actividades incompletas quedan detenidas por desvinculación, sin ganador nuevo ni celebración disfrutada ficticia. Los resultados ya definitivos y las celebraciones disfrutadas se conservan. Este cese no requiere acuerdo mutuo y es una excepción expresa a RN-DUE-08 y RN-REC-03. |
| RN-USR-07 | Eliminar la cuenta requiere no tener un vínculo activo; si existe, el usuario debe finalizarlo primero como paso explícito. Después, confirmar el borrado irreversible y volver a verificar su identidad. Se eliminan sus datos personales y su cuenta de autenticación, y se invalidan sus sesiones. No se eliminan los datos propios ni las copias personales de la otra persona. Para esta última se conserva únicamente un historial compartido mínimo sin identificar a la cuenta eliminada: sin nombre, correo, identificadores de cuenta ni detalles personales de lectura. Los textos libres compartidos deben eliminarse o reducirse a descripciones genéricas si pueden identificar a quien eliminó su cuenta. El resultado definitivo puede conservarse sin recalcularlo ni conservar su identidad. |

### Lectura e identidad (LEC)

| ID | Regla |
|---|---|
| RN-LEC-01 | Una sesión válida requiere haber leído al menos una página, identificar el libro y registrar la fecha efectiva. Releer cuenta y no exige avance en la posición del libro. |
| RN-LEC-02 | Una fecha con una o más sesiones válidas de un lector genera exactamente un día lector y un voto de identidad. |
| RN-LEC-03 | Cantidad de páginas, minutos, última página alcanzada y comentarios son opcionales; metas adicionales voluntarias. |
| RN-LEC-04 | El registro se basa en honestidad: sin fotos, pruebas de comprensión ni aprobación de pareja. |
| RN-LEC-05 | Nuevos registros: hoy, ayer y anteayer; nunca fechas futuras. Excluir fechas anteriores a la creación de cuenta es la precisión propuesta P-01. |
| RN-LEC-06 | El propietario puede corregir detalles o eliminar cualquier sesión. Cambiar fecha exige que la original y la nueva estén dentro de la ventana autorizada. |
| RN-LEC-07 | Crear, corregir o eliminar sesiones actualiza indicadores afectados, respetando excepciones históricas de DUE y REC. Eliminar la última sesión válida de una fecha elimina el día lector. |
| RN-LEC-08 | Los votos son días lectores acumulados: no se gastan, transfieren ni pierden por inactividad. |

### Biblioteca (BIB)

| ID | Regla |
|---|---|
| RN-BIB-01 | Cada lector tiene una biblioteca personal. Al vincularse, ambas bibliotecas se muestran juntas y ambos pueden ampliar el catálogo y editar metadatos. Cada libro conserva su propietario; los títulos repetidos siguen como copias separadas. Sin vínculo no hay acceso a la biblioteca de otra persona. |
| RN-BIB-02 | Estado y progreso independientes por lector y libro; pueden leer varios simultáneamente. |
| RN-BIB-03 | Comenzar, pausar, retomar, abandonar o finalizar un libro voluntariamente, sin penalizaciones. |
| RN-BIB-04 | Finalizar un libro es una declaración explícita del lector (P-02, propuesta). Progreso basado en edición y posición conocida, no en días lectores. |
| RN-BIB-05 | Archivar o restaurar afecta solo al lector que ejecuta la acción. Archivar no elimina el libro ni su historial y no lo oculta a la otra persona. |
| RN-BIB-07 | Las copias derivadas de un mismo libro conservan un origen estable. Al volver a vincularse, cada lector ve una entrada de ese origen con su propio estado y actividad. Los libros añadidos de forma independiente no se unen por título. Si las versiones de título, autor, portada o total de páginas difieren, se conservan hasta que una persona elija y confirme una versión completa compartida. La selección no altera archivo, progreso ni sesiones. Una resolución desactualizada se rechaza. |
| RN-BIB-06 | Al desvincularse, cada lector conserva sus libros. Si tiene actividad propia en un libro de la otra persona, conserva una copia personal de sus metadatos con sus sesiones, estado, archivo y progreso; nunca se copian los datos privados de la otra persona. No se fusionan copias por título ni se duplican sesiones o días lectores. |

### Constancia y calendario (CON)

| ID | Regla |
|---|---|
| RN-CON-01 | Racha individual = fechas consecutivas con lectura válida; si hoy aún no hay registro, conserva la continuidad que terminó ayer mientras transcurre hoy. |
| RN-CON-02 | Día compartido = ambos registran lectura en la misma fecha durante su vinculación, independientemente del libro y hora. |
| RN-CON-03 | Racha compartida = fechas consecutivas con día compartido; misma convención del día actual que RN-CON-01. |
| RN-CON-04 | Inactividad no elimina días acumulados, récords ni logros legítimos. La racha individual no depende de la pareja. Las correcciones de errores sí pueden reducir métricas. |
| RN-CON-05 | Calendario muestra actividad registrada real, distingue fechas con y sin registros y permite consultar períodos históricos. Sin registro no equivale a fracaso ni confirma ausencia de lectura. |
| RN-CON-06 | Los lectores pueden ocultar indicadores de racha sin afectar las demás funciones. |
| RN-CON-07 | Fechas, semanas y ventanas se interpretan en `America/Bogota` (DEC-21). No hay cambio de zona configurable en esta versión. |

### Duelos (DUE)

| ID | Regla |
|---|---|
| RN-DUE-01 | Participación voluntaria por invitación aceptada antes de iniciar; las no aceptadas caducan. Sin renovación automática. |
| RN-DUE-02 | Semana de lunes a domingo; condiciones inalterables después de aceptación. |
| RN-DUE-03 | Un punto por día lector en el período, máximo siete por participante. Páginas, minutos, publicaciones y logros no añaden puntos. |
| RN-DUE-04 | Gana quien obtiene más puntos; igualdad positiva es empate (7–7 puede celebrarse como victoria compartida); 0–0 es sin actividad registrada. Sin desempate por volumen. |
| RN-DUE-05 | Resultado provisional durante 48 horas posteriores a finalizar. Solo sesiones y correcciones permitidas lo modifican. La revisión no amplía la ventana de registro de LEC-05/06. |
| RN-DUE-06 | Cierre definitivo inmutable, consultable históricamente; no genera ventajas futuras. |
| RN-DUE-07 | Un único duelo aceptado o activo por pareja y semana. El duelo nuevo puede coexistir con el anterior en revisión. |
| RN-DUE-08 | Cualquiera puede cancelar voluntariamente sin penalización ni ganador por abandono. Una pausa no cancela automáticamente el duelo. La cancelación ordinaria solo se permite antes de iniciar o durante la semana activa; no durante revisión ni después del cierre (DEC-20). Excepción: finalizar el vínculo detiene también los duelos en revisión, según RN-USR-06; no convierte el marcador provisional en resultado definitivo. |

### Logros (LOG)

| ID | Regla |
|---|---|
| RN-LOG-01 | Desbloqueo automático por condiciones predefinidas de identidad, conexión o resiliencia. |
| RN-LOG-02 | Una sola concesión por logro y beneficiario individual o compartido. |
| RN-LOG-03 | Inactividad no revoca logros legítimos. Correcciones de datos erróneos pueden revocarlos si dejan de cumplir condición. |
| RN-LOG-04 | Sin ventajas competitivas, incentivos a velocidad excesiva ni interrupciones deliberadas. |

### Recompensas (REC)

| ID | Regla |
|---|---|
| RN-REC-01 | Proponer recompensas asociadas a hitos individuales, compartidos, cooperativos o literarios. |
| RN-REC-02 | Toda recompensa que implique a ambos requiere aprobación mutua antes de activación. |
| RN-REC-03 | Condiciones conocidas de antemano, sin modificación unilateral de una recompensa activa; cancelación compartida ordinaria por acuerdo mutuo. Excepción: finalizar el vínculo detiene las celebraciones compartidas sin una segunda aprobación, según RN-USR-06. |
| RN-REC-04 | Avance acumulativo sin plazo obligatorio. Los hitos de días lectores empiezan el día calendario siguiente a la aprobación mutua. |
| RN-REC-05 | Desbloqueo al cumplir condición; no caduca por inactividad; celebración en el momento elegido. |
| RN-REC-06 | Correcciones recalculan elegibilidad de recompensas no disfrutadas mientras continúe su seguimiento; las disfrutadas se conservan como experiencias históricas. En las planificadas, conservar el plan aunque el hito quede temporalmente invalidado (P-05). Tras la desvinculación no se recalcula ni se reanuda ninguna celebración compartida; el registro conservado es histórico (RN-USR-06). |
| RN-REC-07 | Participación voluntaria; sin consumo de votos, monedas virtuales, castigos económicos ni afectivos. No condicionar derechos o afecto al rendimiento. |

### Club de lectura (CLU)

| ID | Regla |
|---|---|
| RN-CLU-01 | Conversación literaria general y conversaciones por libro. |
| RN-CLU-02 | Compartir reflexiones, preguntas, frases, reseñas y recomendaciones con independencia del libro actual o actividad diaria. |
| RN-CLU-03 | Notas personales privadas hasta acción explícita de compartir. |
| RN-CLU-04 | Publicaciones pueden vincularse opcionalmente a una página y marcarse como spoiler; contenido oculto inicialmente. |
| RN-CLU-05 | Cada lector puede editar y eliminar exclusivamente publicaciones y notas propias. |
| RN-CLU-06 | Participación voluntaria, sin puntos competitivos ni demostraciones obligatorias de comprensión. |

### Rituales, recuperación y pausas (HAB)

| ID | Regla |
|---|---|
| RN-HAB-01 | Definir y modificar ritual personal que asocia lectura con conducta cotidiana, lugar y recompensa inmediata opcional. |
| RN-HAB-02 | Ante ausencia de registros, ofrecer acompañamiento privado considerando primero posibles lecturas pendientes. No afirmar que no leyó. |
| RN-HAB-03 | Facilitar regreso con una página, ajuste del ritual o cambio de libro; nunca exigir compensación ni aumentar metas por inactividad. |
| RN-HAB-04 | Activar o finalizar pausa en cualquier momento; durante ella suspender acompañamiento motivacional. |
| RN-HAB-05 | Pausa no impide funciones, no elimina progreso ni genera lecturas o rachas ficticias. |
| RN-HAB-06 | Acompañamiento desactivable; sin culpa ni comunicación automática a la pareja sobre recuperación. |
| RN-HAB-07 | Mostrar como máximo una sugerencia discreta en Inicio, sin mencionar días. Sin sesiones: «Una página puede ser el comienzo.» Con historial, después de 3 días completos: «Puedes volver con una página. No hay nada que recuperar.» Después de 7: «Tu próxima lectura te espera cuando quieras.» Después de 14: «Puedes elegir el libro y el momento que te hagan bien.» Se usan fechas de Bogotá, sin contar hoy ni el día del último registro. |
| RN-HAB-08 | La X oculta la sugerencia en la pestaña actual; un nuevo inicio de sesión en esa pestaña la habilita nuevamente. La preferencia desactivada oculta las sugerencias. La pausa permanece disponible en la API, sin control en la interfaz por ahora. |


### Reflexión semanal (REF)

| ID | Regla |
|---|---|
| RN-REF-01 | Una reflexión por lector y semana, editable; todas las preguntas opcionales. |
| RN-REF-02 | Privada por defecto, compartible explícitamente y consultable históricamente. |
| RN-REF-03 | Completar u omitir no genera puntos, logros, penalizaciones ni ventajas. |
| RN-REF-04 | Invitaciones opcionales, desactivables y suspendidas durante pausas. |

## Cálculos y datos imprescindibles

- Una sesión identifica lector (desde sesión autenticada), libro, fecha efectiva y confirmación de al menos una página. Páginas, minutos, posición y comentario son opcionales. Si se indica cantidad, al menos una; no equivale a posición. El día efectivo se almacena como fecha calendario, no se deriva de la hora de creación. Usar hora de servidor para validar hoy en Bogotá.
- D(u) = conjunto de fechas distintas con sesiones válidas del lector. Días acumulados y votos = tamaño de D(u). Día compartido = intersección de D(A) y D(B) dentro de la vinculación; días-persona = suma de ambos conteos en el período. Varias sesiones no multiplican días. Una sesión retrospectiva no debería reemplazar una posición posterior (P-06). No inventar porcentaje si se desconoce el total.
- Racha actual: longitud de secuencia consecutiva terminada hoy si hay registro hoy, o ayer si lo hay ayer; en otro caso cero. Mejor racha = máxima secuencia histórica. Análogo para días compartidos. La inactividad nunca elimina acumulados legítimos.
- Ventana: hoy, ayer y anteayer según Bogotá; cambia a medianoche. Se pueden editar detalles o eliminar sesiones antiguas; cambiar fecha exige que tanto la original como la nueva estén en la ventana. Ejemplo: el 2 de diciembre admite 30 de noviembre, 1 y 2 de diciembre, no 29 de noviembre ni 3 de diciembre.
- Duelo lunes–domingo: revisión desde lunes 00:00 hasta miércoles 00:00 (exclusivo). Un punto por fecha distinta dentro de esa semana. Después del cierre preservar marcador definitivo, aunque se corrija historial personal. Si se implementa cierre bajo demanda sin cron, debe preservar exactamente el resultado al límite, incluso cuando la primera consulta ocurre después: finalizar antes de mutaciones posteriores que lo afecten, aplicar el cierre de forma atómica y evitar recalcular resultados cerrados. No añadir servicios de fondo por defecto.
- Hito de días aprobado el 2 de diciembre: primera fecha elegible 3 de diciembre. Diferenciar días compartidos, días-persona e individuales. Correcciones modifican elegibilidad no disfrutada; conservar celebraciones disfrutadas.
- Libro común y progreso por lector son conceptos distintos. No alterar el progreso de la pareja al editar metadatos. No deducir lectura de la posición; releer cuenta.
- Al finalizar un vínculo, detener el seguimiento y conservar su historial en el estado correspondiente al momento de la separación. Las lecturas o correcciones personales posteriores no actualizan ese historial. Si un duelo ya había alcanzado su frontera de cierre definitivo, conservar el resultado que correspondía a esa frontera aunque aún no se hubiera consultado; los que sigan en revisión se detienen sin resultado definitivo. El borrado posterior de una cuenta aplica la minimización de RN-USR-07 sin recalcular los resultados históricos conservados.

## Estados y permisos

- Libro personal: Por leer, Leyendo, En pausa, Abandonado, Terminado; retomar voluntariamente. No diseñar ciclos de relectura todavía. Conservar historial al retirar (P-03).
- Duelo: Pendiente → Aceptado → En curso → En revisión → Finalizado; Rechazado, Caducado y Cancelado son terminales. Aceptar antes de la semana, no cambiar condiciones aceptadas, no cancelar ordinariamente en revisión. La desvinculación termina los duelos pendientes, aceptados, en curso o en revisión, dejando constancia de ese motivo y sin resultado definitivo. Solo Finalizado contiene resultado definitivo.
- Recompensa: Propuesta → En progreso → Desbloqueada → Planificada (opcional) → Disfrutada. Cancelada termina seguimiento. Desbloqueada puede volver a En progreso por corrección; conservar un plan inválido y señalarlo es propuesta P-05. No condicionar derechos ni afecto.
- Solo el propietario crea, corrige o elimina sus sesiones, notas, reflexiones y ritual. Con vínculo activo, ambos editan metadatos del catálogo compartido y consultan indicadores compartidos; sin vínculo, cada lector accede solo a su biblioteca. Cada autor modifica sus publicaciones. Las operaciones que comprometen a ambos requieren consentimiento de ambos, según las reglas específicas del dominio. Sin acceso a terceros ni exposición de detalles privados; no confiar en IDs de propietario enviados desde el navegador. Pausa privada, no bloquea lectura ni altera cálculo.
- Finalizar el vínculo y eliminar la cuenta propia no requieren permiso de la otra persona. La desvinculación debe separar bibliotecas, retirar permisos y detener actividades como una operación consistente, sin estados parciales que permitan seguir compartiendo. Una vez detenido el vínculo, su historial es de solo lectura; no concede acceso a datos personales actuales de la otra persona.

## Logros y reflexión

Catálogo inicial aceptado como primera base, sujeto a evolución posterior (ver O-05):

| Logro | Condición | Beneficiario |
|---|---|---|
| La primera página | 1 día lector | Individual |
| Pequeñas semillas | 7 días acumulados | Individual |
| El poder de lo pequeño | 30 días acumulados | Individual |
| Una nueva identidad | 100 días acumulados | Individual |
| Primera aventura | Primer libro terminado | Individual |
| Nuestra primera página | Primer día compartido | Pareja |
| Entre Páginas (nombre de insignia provisional) | 10 días compartidos | Pareja |
| Nuestra pequeña biblioteca | Ambos terminan su primer libro | Pareja |
| Más allá de las palabras | Primera reflexión literaria compartida | Individual (propuesto) |
| Volver a comenzar | Retomar tras interrupción registrada | Individual |

Los hitos de conexión se distinguen de la reflexión semanal: responder el cuestionario semanal no concede logro. La definición de la interrupción que desbloquea resiliencia queda pendiente O-05.

Reflexión semanal (preguntas propuestas y todas opcionales): disfrute (mucho/moderado/poco/sin lectura); facilidad de iniciar (natural/necesité recordar/difícil); motivación principal (curiosidad/pareja/gamificación/compromiso/otra); ajuste del ritual (texto libre). No se calculan diagnósticos ni notas psicológicas. No se interpreta como evaluación de la pareja.

## Decisiones menores: resolver solo al implementar el dominio

Las siguientes precisiones ya estaban propuestas; aplicarlas como valores iniciales reversibles cuando no haya contradicción, no como aprobaciones retroactivas: P-01 no crear sesiones anteriores a la cuenta; P-02 finalizar explícitamente; P-03 retirar libros sin borrar historial; P-05 conservar plan de celebración si pierde elegibilidad; P-06 no sobrescribir posición posterior con lectura retrospectiva; P-07 orientación inicial para quien nunca registró. P-04 y P-08 quedan sustituidas por DEC-20/21.

- O-01 alta: registro abierto mediante nombre, correo y contraseña gestionados por Neon Auth; sin lista de correos autorizados ni perfiles públicos. Autorización por propietario y vínculo activo desde el servidor; nunca autoasignar pareja. Configuración comienza por datos de cuenta y vínculo. La edición del nombre debe sincronizarse con la identidad de autenticación; no ofrecer cambios de correo ni recuperación sin definir y verificar su flujo.
- O-02 desvinculación y eliminación de cuenta: consecuencias aprobadas en RN-USR-05/06/07 y RN-BIB-06. Implementar primero la separación segura y después el borrado coordinado con Auth, sin cascadas sobre datos ajenos. Concretar antes del borrado los campos mínimos del historial conservado y comprobar que no permiten identificar a la cuenta eliminada. La revinculación de copias de libros sigue RN-BIB-07; nunca reasignar pareja ni reactivar actividades antiguas automáticamente.
- O-03 detalles de sesiones ajenas privados; solo agregados compartidos, publicaciones explícitas y datos de duelos aceptados según RN-USR-03. Retirar permiso debe dejar de mostrar contenido.
- O-04 identidad de edición, total desconocido, varias lecturas y correcciones de posición: permitir selección explícita de libro actual, no inventar números. Relecturas específicas pospuestas.
- O-05 mantener catálogo, definir interrupción para logro de retorno cuando se implemente. O-06 cadencia inicial aprobada en RN-HAB-07/08; sin recordatorios insistentes ni notificaciones móviles obligatorias.
- O-07 sin objetivos cuantitativos de rendimiento/disponibilidad; conservar integridad, seguridad y accesibilidad. O-08 exportación fuera de alcance.
- O-09 definir elegibilidad de hitos literarios, premios estrictamente individuales, confirmación de celebración y cambio de planes al implementar. O-10 definir mecanismo de invitación y expiración, retiro y concurrencia cuando corresponda; no predecidirlos aquí.
- O-11 zona fija Bogotá; sin selector de zona horaria. Usar localhost no modifica las reglas de fechas ni implica funcionamiento sin conexión.
- O-12 Configuración incluye «Tu cuenta», «Tu ritual», «Tu vínculo» y la preferencia de sugerencias. La pausa personal no se muestra por ahora; las preferencias de reflexión siguen previstas. Sin exportación, tema oscuro, notificaciones, traducciones ni metas diarias por el momento; privacidad y consentimiento son obligatorios.

No detener una funcionalidad por asuntos abiertos de otra. Si una precisión afecta privacidad, pérdida de datos o consentimiento, pedir una decisión breve y no improvisar. Corrección de datos erróneos no equivale a penalizar inactividad.

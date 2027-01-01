# Hábito Lector — Contexto del proyecto

## Propósito
Hábito Lector es una aplicación web para construir y mantener el hábito de leer, a solas o en pareja. Cualquier persona puede crear una cuenta; sus datos son privados por defecto. Busca hacer la lectura más constante y agradable, sin convertirla en una obligación ni en una competencia agresiva.

No pretende ser una red social, Goodreads ni una plataforma empresarial. El foco es una experiencia sencilla, usable principalmente desde PC y plenamente útil sin pareja. «Dos» describe el tamaño del vínculo, no un límite de cuentas.

## Espacio personal y vínculo
- Cada lector conserva su biblioteca personal, estados, sesiones, progreso, notas, rituales y pausas.
- Vincularse es opcional. Cada persona puede pertenecer a un único vínculo activo, de exactamente dos personas.
- Una persona genera una invitación y la otra la acepta; quien invita no debe confirmarla de nuevo.
- Con vínculo, ambas bibliotecas son visibles como una biblioteca compartida. Los títulos repetidos conservan sus copias separadas y la propiedad de los libros no se transfiere.
- Los metadatos de los libros son compartidos y editables por ambos; estados, archivo, progreso, sesiones y notas siguen siendo personales.
- Al desvincularse, cada lector conserva sus libros y una copia personal de los libros de la otra persona en los que tenga actividad propia, conservando únicamente su propio historial y progreso. No se fusionan los títulos repetidos.
- Al volver a vincularse, las copias derivadas del mismo origen se muestran como una entrada por lector; sus datos personales se conservan. Las diferencias de metadatos se revisan y resuelven eligiendo una versión completa. Los libros añadidos independientemente no se fusionan por título.
- Días compartidos, duelos, celebraciones compartidas y club requieren vínculo. Solo se exponen los datos compartidos previstos por sus reglas; nunca se infiere permiso para consultar toda la actividad individual.
- Configuración albergará la gestión del vínculo. Cualquiera puede finalizarlo con confirmación, sin permiso de la otra persona. Toda actividad compartida se detiene, incluidos duelos en revisión y celebraciones; el historial se conserva sin nuevas actualizaciones.
- Eliminar una cuenta requiere primero finalizar cualquier vínculo activo. Se borran sus datos personales y su identidad de autenticación, y se invalidan sus sesiones. Se conservan los datos propios de la otra persona y únicamente un historial compartido mínimo sin identificar a la cuenta eliminada, según `REGLAS.md`.

## Origen
La idea nació cuando dos personas decidieron crear el hábito de leer juntas. Entre los libros iniciales están *Rebelión en la granja*, *Noches blancas*, *El principito*, *Viaje al centro de la Tierra* y *El arte de la guerra*.

## Principios del producto
- La identidad lectora importa más que la cantidad o la velocidad.
- El progreso acumulado importa más que mantener una racha perfecta.
- Las rachas son reales, pero secundarias.
- No castigar los descansos ni la pérdida de una racha.
- Priorizar conexión, resiliencia, disfrute y constancia.
- Mantener la experiencia privada; compartir solo dentro del vínculo y según las reglas de cada función.
- Evitar complejidad que no aporte valor comprobable al producto.

## Experiencia deseada
Interfaz cálida, editorial, minimalista y calmada. La aplicación debe sentirse como un espacio personal para leer, no como un sistema de productividad que exige resultados.

Dirección visual:
- Dirección «Claro y bosque»: fondo blanco, verde bosque y tonos suaves según `DESIGN.md`.
- Fraunces para títulos y cifras; Figtree para interfaz y texto, alojadas localmente.
- Tarjetas de libros con portadas.
- Composición editorial con tipografía y divisores; como máximo una superficie tintada por pantalla, salvo excepciones explícitas de `DESIGN.md`.
- Navegación lateral.
- Evitar exceso de tarjetas, acciones duplicadas, indicadores de presión y gamificación agresiva.

## Alcance conceptual
La aplicación contempla biblioteca personal y compartida, progreso individual, registro de lectura, rachas, logros, duelos literarios, celebraciones, reflexiones privadas y acompañamiento para retomar la lectura. Este alcance conceptual no afirma que todas las funciones estén implementadas.

Configuración incluye «Tu cuenta», «Tu ritual», «Tu vínculo» y la preferencia de sugerencias, sobre blanco y con divisores. El acompañamiento muestra mensajes discretos en Inicio; la pausa personal no se muestra por ahora. El nombre se sincroniza con autenticación y el correo es informativo. La desvinculación está en «Tu vínculo». La eliminación de cuenta queda pendiente y debe respetar los datos e historial de la otra persona.

No se incluyen por ahora exportación, tema oscuro, notificaciones, traducciones, metas diarias ni selector de zona horaria. Las fechas siguen la regla interna `America/Bogota`. El uso actual es en localhost; base de datos y autenticación siguen usando Neon, por lo que no se promete funcionamiento sin conexión.

El alcance inicial debe mantenerse pequeño. No incorporar funcionalidades futuras solo porque sean posibles.

## Documentación vigente
`REGLAS.md` define comportamiento y privacidad; `DESIGN.md`, diseño y textos; `STACK.md`, tecnologías. `DESIGN_OLD.md` es un archivo histórico, no una especificación vigente. El estado de implementación se verifica en el código; no se depende de `WORKING_CONTEXT.md`, retirado del proyecto.

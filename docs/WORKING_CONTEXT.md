# Hábito Lector — Contexto de trabajo y criterios de colaboración

## Estado conocido del trabajo anterior
En una iteración previa se llegó a implementar:
- Dashboard y navegación principal en Angular/Tailwind.
- Biblioteca con operaciones CRUD y filtros.
- Registro de lectura para hoy, ayer y anteayer.
- Cálculo de progreso individual y días de lectura sin duplicar fechas.
- Persistencia en Neon PostgreSQL mediante Drizzle.
- API protegida por autenticación.
- Inicio de sesión, cierre de sesión y persistencia de sesión comprobados manualmente.
- Se trabajó en vinculación de pareja y biblioteca compartida, pero no debe asumirse que esa parte quedó validada por completo.

El usuario posteriormente decidió reiniciar el proyecto y conservar la documentación funcional y visual. Por tanto, este archivo describe decisiones y antecedentes; no afirma que el código anterior siga existiendo ni que el repositorio actual tenga ese estado.

## Forma de trabajo preferida
- Aplicar SDD ligero: definir cada funcionalidad con objetivo, reglas relevantes, tareas necesarias y criterios de aceptación.
- Mantener la especificación proporcional a la funcionalidad.
- Implementar y comprobar el resultado en la interfaz mediante revisión manual cuando corresponda.
- No imponer TDD, spikes extensos, matrices de trazabilidad ni suites de pruebas desproporcionadas.
- No crear documentación adicional por rutina.
- No hacer validaciones técnicas exhaustivas antes de entregar una primera experiencia funcional, salvo que exista un riesgo concreto que lo justifique.

## Qué evitar
- No convertir el proyecto en una arquitectura empresarial.
- No añadir pasos, documentos, pruebas, herramientas o servicios que el usuario no haya pedido y que no sean necesarios.
- No incluir instrucciones de scaffolding, comandos de creación de proyecto o instrucciones dirigidas a agentes en la documentación de producto.
- No asumir que una tecnología funciona o falla sin evidencia.
- No recomendar borrar o rehacer trabajo sin una razón concreta.
- No confundir decisiones preferidas con requisitos inamovibles.

## Criterio para nuevas decisiones
Cuando surja una decisión, priorizar en este orden:
1. Coherencia con la filosofía del producto.
2. Simplicidad y facilidad de mantenimiento.
3. Coste cero o mínimo.
4. Seguridad, privacidad e integridad de datos.
5. Compatibilidad real con el stack y el despliegue.
6. Experiencia de usuario clara y agradable.

Documentar solo decisiones que afecten el comportamiento, el diseño, la arquitectura o el alcance del producto.

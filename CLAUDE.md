# Reglas del repositorio

- Responder siempre en español.
- Este repo es el Project Tracker (sitio estático). No agregar frameworks ni build sin que se pida.
- Los valores que vienen de datos (tareas, actas, respuestas de Claude) nunca se insertan como HTML sin escapar (`esc`) y solo se enlaza a direcciones `https://`.
- Antes de publicar, probar en local (`python -m http.server 8765`) y revisar la consola del navegador.

# Uso del tracker al trabajar en PaguroERP

Las tareas, su guía, su valor y sus evidencias viven en el Centro del proyecto: https://claude.ai/artifact/L8uGujzFm5LLk2AggJrHbS (slug `9af80e5d-4b4a-46fc-b0da-e6ac492d3a65`), colección `tareas` (y `actas` para reuniones).

- **Antes de empezar una tarea**, leer su documento (`tareas/<id>`, por ejemplo `tareas/v101-a2`) y seguir su `guia` (`porque`, `pasos`, `fundamentos`, `entrega`). Si la tarea no está en el tracker, preguntar antes de inventarla.
- **El ID de la tarea va en la rama y en cada commit** del repo del ERP: rama `tarea/<id>-<tema-corto>` y mensaje `[<id>] <qué cambia>`.
- **Al empezar**, cambiar `estado` a `en_curso`. **Al abrir el PR**, agregar el enlace como evidencia. **Solo cuando el PR esté unido y se cumplan los criterios de `entrega`**, cambiar `estado` a `hecha`. Estados: `pendiente`, `en_curso`, `bloqueada`, `hecha`.
- Para escribir: leer primero el documento (`db_get`) y escribir con `db_write` usando su `ifVersion`. `evidencias` se reemplaza completa: agregar al final sin borrar las anteriores. Formato: `{"tipo": "enlace", "nombre": "PR #12 …", "url": "https://…", "asset": null, "fecha": "AAAA-MM-DD"}`.
- No cambiar `presupuesto`, fechas, responsable ni la guía sin que el usuario lo pida: el valor de cada tarea es lo que se le paga al programador.
- Commits y PR, solo cuando se pidan.
